import { prisma } from '../config/prisma';
import { LoanStatus, Prisma } from '@prisma/client';
import { NotFoundError, ValidationError } from '../errors/app-error';

export class LoanService {
  // Criar Novo Empréstimo
  async createLoan(data: {
    tenantId: string;
    customerId: string;
    principal: number;
    interestRate: number;
    collateral?: string;
    dueDate: Date;
  }) {
    if (!Number.isFinite(data.principal) || data.principal <= 0 ||
        !Number.isFinite(data.interestRate) || data.interestRate < 0 ||
        Number.isNaN(data.dueDate.getTime())) {
      throw new ValidationError('Os dados do empréstimo são inválidos.');
    }

    const customer = await prisma.customer.findFirst({
      where: { id: data.customerId, tenantId: data.tenantId },
    });

    if (!customer) {
      throw new NotFoundError('Cliente não encontrado.');
    }

    const principal = new Prisma.Decimal(data.principal);
    const interestRate = new Prisma.Decimal(data.interestRate);
    const totalAmount = principal
      .add(principal.mul(interestRate).div(100))
      .toDecimalPlaces(2);

    return await prisma.loan.create({
      data: {
        tenantId: data.tenantId,
        customerId: data.customerId,
        principal,
        interestRate,
        totalAmount,
        collateral: data.collateral,
        dueDate: data.dueDate,
        status: LoanStatus.PENDING,
      },
      include: { customer: true },
    });
  }

  // Listar Empréstimos do Tenant
  async getLoans(tenantId: string, page: number, limit: number, status?: LoanStatus) {
    const where = {
        tenantId,
        ...(status ? { status } : {}),
      };
    const [data, total] = await Promise.all([
      prisma.loan.findMany({
        where,
        include: { customer: true },
        orderBy: { dueDate: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.loan.count({ where }),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // ALERTAS: Buscar empréstimos que vencem nos próximos 'daysThreshold' dias
  async getUpcomingAlerts(tenantId: string, daysThreshold: number = 7) {
    if (!Number.isInteger(daysThreshold) || daysThreshold < 0 || daysThreshold > 3650) {
      throw new ValidationError('O período de alerta deve estar entre 0 e 3650 dias.');
    }

    const today = new Date();
    const limitDate = new Date();
    limitDate.setDate(today.getDate() + daysThreshold);

    return await prisma.loan.findMany({
      where: {
        tenantId,
        status: LoanStatus.ACTIVE,
        dueDate: {
          gte: today,
          lte: limitDate,
        },
      },
      include: { customer: true },
      orderBy: { dueDate: 'asc' },
    });
  }

  // Atualizar Estado do Empréstimo (Aprovar, Liquidar ou Declarar Incumprimento)
  async updateStatus(tenantId: string, loanId: string, status: LoanStatus) {
    const loan = await prisma.loan.findFirst({
      where: { id: loanId, tenantId },
    });

    if (!loan) {
      throw new NotFoundError('Empréstimo não encontrado.');
    }

    return await prisma.loan.update({
      where: { id: loanId },
      data: { status },
      include: { customer: true },
    });
  }
}