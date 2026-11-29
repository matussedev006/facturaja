import { CashMovementType, PaymentMethod, Prisma, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors/app-error';

export class CashService {
  async getActiveRegister(userId: string, tenantId: string) {
    return await prisma.cashRegister.findFirst({
      where: {
        userId,
        tenantId,
        status: 'OPEN',
      },
      include: {
        user: { select: { id: true, name: true, email: true } },
        movements: {
          include: { user: { select: { id: true, name: true, email: true } } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });
  }

  async openRegister(userId: string, tenantId: string, openingBalance: number) {
    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
      throw new ValidationError('Fundo de maneio inválido.');
    }

    const activeRegister = await this.getActiveRegister(userId, tenantId);
    if (activeRegister) {
      throw new ConflictError('Já existe um turno de caixa aberto para este operador.');
    }

    try {
      return await prisma.cashRegister.create({
        data: {
          tenantId,
          userId,
          openingBalance: new Prisma.Decimal(openingBalance),
          status: 'OPEN',
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('Já existe um turno de caixa aberto para este operador.');
      }
      throw error;
    }
  }

  async addMovement(
    cashRegisterId: string,
    tenantId: string,
    userId: string,
    role: Role,
    type: 'SUPPLY' | 'BLEED',
    amount: number,
    reason: string
  ) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new ValidationError('O valor da movimentação deve ser maior que zero.');
    }

    return await prisma.$transaction(async (tx) => {
      const register = await tx.cashRegister.findFirst({
        where: {
          id: cashRegisterId,
          tenantId,
          ...(role === Role.CASHIER ? { userId } : {}),
          status: 'OPEN',
        },
      });
      if (!register) {
        const existing = await tx.cashRegister.findFirst({
          where: { id: cashRegisterId, tenantId },
        });
        if (existing && role === Role.CASHIER && existing.userId !== userId) {
          throw new ForbiddenError('Não tem permissão para operar este caixa.');
        }
        throw new NotFoundError('Operação negada: O caixa não existe ou não está aberto.');
      }
      return tx.cashMovement.create({
        data: {
          cashRegisterId,
          userId,
          type,
          amount: new Prisma.Decimal(amount),
          reason,
        },
        include: { user: { select: { id: true, name: true, email: true } } },
      });
    });
  }

  async closeRegister(
    cashRegisterId: string,
    tenantId: string,
    userId: string,
    role: Role,
    physicalCount: number
  ) {
    if (!Number.isFinite(physicalCount) || physicalCount < 0) {
      throw new ValidationError('A contagem física deve ser um valor não negativo.');
    }

    const physicalCountAmount = new Prisma.Decimal(physicalCount);
    return await prisma.$transaction(async (tx) => {
      const register = await tx.cashRegister.findFirst({
        where: {
          id: cashRegisterId,
          tenantId,
          ...(role === Role.CASHIER ? { userId } : {}),
        },
      });

      if (!register) {
        const existing = await tx.cashRegister.findFirst({
          where: { id: cashRegisterId, tenantId },
        });
        if (existing && role === Role.CASHIER && existing.userId !== userId) {
          throw new ForbiddenError('Não tem permissão para fechar este caixa.');
        }
        throw new NotFoundError('Caixa não encontrado ou já se encontra fechado.');
      }
      if (register.status !== 'OPEN') {
        throw new NotFoundError('Caixa não encontrado ou já se encontra fechado.');
      }

      const [salesByMethod, customerPaymentsByMethod, movementsByType] = await Promise.all([
        tx.sale.groupBy({
          by: ['paymentMethod'],
          where: { cashRegisterId, tenantId },
          _sum: { totalAmount: true },
        }),
        tx.customerPayment.groupBy({
          by: ['paymentMethod'],
          where: { cashRegisterId, tenantId },
          _sum: { amount: true },
        }),
        tx.cashMovement.groupBy({
          by: ['type'],
          where: {
            cashRegisterId,
            cashRegister: { is: { tenantId } },
          },
          _sum: { amount: true },
        }),
      ]);

      const paymentTotals: Record<string, Prisma.Decimal> = {};
      for (const method of Object.values(PaymentMethod)) {
        paymentTotals[method] = new Prisma.Decimal(0);
      }
      for (const total of salesByMethod) {
        paymentTotals[total.paymentMethod] = total._sum.totalAmount ?? new Prisma.Decimal(0);
      }

      const customerPaymentTotals: Record<string, Prisma.Decimal> = {};
      for (const method of Object.values(PaymentMethod)) {
        customerPaymentTotals[method] = new Prisma.Decimal(0);
      }
      for (const total of customerPaymentsByMethod) {
        customerPaymentTotals[total.paymentMethod] = total._sum.amount ?? new Prisma.Decimal(0);
      }

      const movementTotals: Record<string, Prisma.Decimal> = {
        SUPPLY: new Prisma.Decimal(0),
        BLEED: new Prisma.Decimal(0),
        SALE_IN: new Prisma.Decimal(0),
      };
      for (const total of movementsByType) {
        movementTotals[total.type] = total._sum.amount ?? new Prisma.Decimal(0);
      }

      const systemBalance = register.openingBalance
        .add(paymentTotals.CASH)
        .add(customerPaymentTotals.CASH)
        .add(movementTotals[CashMovementType.SUPPLY])
        .sub(movementTotals[CashMovementType.BLEED]);
      const discrepancy = physicalCountAmount.sub(systemBalance);

      const updated = await tx.cashRegister.updateMany({
        where: {
          id: cashRegisterId,
          tenantId,
          ...(role === Role.CASHIER ? { userId } : {}),
          status: 'OPEN',
        },
        data: {
          closingBalance: physicalCountAmount,
          systemBalance,
          discrepancy,
          closedByUserId: userId,
          status: 'CLOSED',
          closedAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        throw new NotFoundError('Caixa não encontrado ou já se encontra fechado.');
      }

      const closedRegister = await tx.cashRegister.findFirstOrThrow({
        where: { id: cashRegisterId, tenantId },
        include: {
          user: { select: { id: true, name: true, email: true } },
          closedBy: { select: { id: true, name: true, email: true } },
          movements: {
            include: { user: { select: { id: true, name: true, email: true } } },
            orderBy: { createdAt: 'desc' },
          },
        },
      });
      return {
        ...closedRegister,
        paymentTotals,
        customerPaymentTotals,
      };
    });
  }

  async getHistory(
    tenantId: string,
    filters: { page: number; limit: number; userId?: string }
  ) {
    const where: Prisma.CashRegisterWhereInput = {
      tenantId,
      ...(filters.userId
        ? {
            OR: [
              { userId: filters.userId },
              { closedByUserId: filters.userId },
              { movements: { some: { userId: filters.userId } } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.cashRegister.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true } },
          closedBy: { select: { id: true, name: true, email: true } },
          movements: {
            include: { user: { select: { id: true, name: true, email: true } } },
            orderBy: { createdAt: 'desc' },
          },
        },
        orderBy: { openedAt: 'desc' },
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
      prisma.cashRegister.count({ where }),
    ]);

    return {
      data,
      meta: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  }
}
