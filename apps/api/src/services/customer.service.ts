import { prisma } from '../config/prisma';
import { PaymentMethod, Prisma, Role } from '@prisma/client';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors/app-error';

export class CustomerService {
  async createCustomer(tenantId: string, data: { name: string; phone?: string; email?: string; nuit?: string }) {
    return await prisma.customer.create({
      data: {
        tenantId,
        name: data.name,
        phone: data.phone,
        email: data.email,
        nuit: data.nuit,
      },
    });
  }

  async getCustomers(tenantId: string, page: number, limit: number, search?: string) {
    const where = {
      tenantId,
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { nuit: { contains: search, mode: 'insensitive' as const } },
              { phone: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.customer.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.customer.count({ where }),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async updateCustomer(
    tenantId: string,
    customerId: string,
    data: { name?: string; phone?: string | null; nuit?: string | null; creditLimit?: number }
  ) {
    const updated = await prisma.customer.updateMany({
      where: { id: customerId, tenantId },
      data: {
        ...data,
        ...(data.creditLimit !== undefined
          ? { creditLimit: new Prisma.Decimal(data.creditLimit) }
          : {}),
      },
    });
    if (updated.count !== 1) throw new NotFoundError('Cliente não encontrado.');
    return prisma.customer.findFirst({ where: { id: customerId, tenantId } });
  }

  async receivePayment(
    tenantId: string,
    userId: string,
    role: Role,
    customerId: string,
    amount: number,
    paymentMethod: PaymentMethod,
    cashRegisterId: string
  ) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new ValidationError('O valor do pagamento deve ser maior que zero.');
    }

    const paymentAmount = new Prisma.Decimal(amount);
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
        const existingRegister = await tx.cashRegister.findFirst({
          where: { id: cashRegisterId, tenantId },
        });
        if (existingRegister && role === Role.CASHIER && existingRegister.userId !== userId) {
          throw new ForbiddenError('Não tem permissão para operar este caixa.');
        }
        throw new NotFoundError('Caixa inválido ou encontra-se fechado.');
      }

      const customer = await tx.customer.findFirst({
        where: { id: customerId, tenantId },
      });
      if (!customer) {
        throw new NotFoundError('Cliente não encontrado.');
      }
      if (paymentAmount.gt(customer.balance)) {
        throw new ValidationError('O pagamento não pode ser superior ao saldo devedor.');
      }

      const balanceUpdate = await tx.customer.updateMany({
        where: {
          id: customerId,
          tenantId,
          balance: { gte: paymentAmount },
        },
        data: { balance: { decrement: paymentAmount } },
      });
      if (balanceUpdate.count !== 1) {
        throw new ValidationError('O pagamento não pode ser superior ao saldo devedor.');
      }

      return tx.customerPayment.create({
        data: {
          tenantId,
          customerId,
          cashRegisterId,
          userId,
          amount: paymentAmount,
          paymentMethod,
        },
      });
    });
  }
}