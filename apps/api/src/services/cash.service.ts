import { prisma } from '../config/prisma';
import { ConflictError, NotFoundError, ValidationError } from '../errors/app-error';

export class CashService {
  // Verifica se o operador já tem um caixa aberto neste turno
  async getActiveRegister(userId: string, tenantId: string) {
    return await prisma.cashRegister.findFirst({
      where: {
        userId,
        tenantId,
        status: 'OPEN',
      },
      include: {
        movements: true,
      },
    });
  }

  // Abertura de Caixa com Fundo de Maneio
  async openRegister(userId: string, tenantId: string, openingBalance: number) {
    if (!Number.isFinite(openingBalance) || openingBalance < 0) {
      throw new ValidationError('Fundo de maneio inválido.');
    }

    const activeRegister = await this.getActiveRegister(userId, tenantId);
    if (activeRegister) {
      throw new ConflictError('Já existe um turno de caixa aberto para este operador.');
    }

    return await prisma.cashRegister.create({
      data: {
        tenantId,
        userId,
        openingBalance,
        status: 'OPEN',
      },
    });
  }

  // Registo de Suprimentos (Entradas) e Sangrias (Saídas)
  async addMovement(
    cashRegisterId: string,
    tenantId: string,
    type: 'SUPPLY' | 'BLEED',
    amount: number,
    reason: string
  ) {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new ValidationError('O valor da movimentação deve ser maior que zero.');
    }

    return await prisma.$transaction(async (tx) => {
      const register = await tx.cashRegister.findFirst({
        where: { id: cashRegisterId, tenantId, status: 'OPEN' },
      });
      if (!register) {
        throw new NotFoundError('Operação negada: O caixa não existe ou não está aberto.');
      }
      return tx.cashMovement.create({
        data: { cashRegisterId, type, amount, reason },
      });
    });
  }

  // Fecho Cego de Caixa com Apuramento de Divergências
  async closeRegister(cashRegisterId: string, tenantId: string, physicalCount: number) {
    if (!Number.isFinite(physicalCount) || physicalCount < 0) {
      throw new ValidationError('A contagem física deve ser um valor não negativo.');
    }

    const register = await prisma.cashRegister.findFirst({
      where: { id: cashRegisterId, tenantId },
      include: {
        sales: true,
        movements: true,
      },
    });

    if (!register || register.status !== 'OPEN') {
      throw new NotFoundError('Caixa não encontrado ou já se encontra fechado.');
    }

    // Apenas vendas em dinheiro afetam o saldo físico da gaveta
    const totalCashSales = register.sales
      .filter((sale) => sale.paymentMethod === 'CASH')
      .reduce((acc, sale) => acc + Number(sale.totalAmount), 0);

    // Totais de vendas por outro método (apenas para relatório)
    const totalDigitalSales = register.sales
      .filter((sale) => sale.paymentMethod !== 'CASH')
      .reduce((acc, sale) => acc + Number(sale.totalAmount), 0);

    // Soma de Suprimentos (+) e Sangrias (-)
    const totalSupplies = register.movements
      .filter((m) => m.type === 'SUPPLY')
      .reduce((acc, m) => acc + Number(m.amount), 0);

    const totalBleeds = register.movements
      .filter((m) => m.type === 'BLEED')
      .reduce((acc, m) => acc + Number(m.amount), 0);

    // Saldo teórico da gaveta = Fundo Inicial + Vendas em Cash + Suprimentos - Sangrias
    const systemBalance =
      Number(register.openingBalance) + totalCashSales + totalSupplies - totalBleeds;

    // Divergência = Contagem Física do Operador - Saldo Teórico da Gaveta
    const discrepancy = physicalCount - systemBalance;

    const updated = await prisma.cashRegister.updateMany({
      where: { id: cashRegisterId, tenantId, status: 'OPEN' },
      data: {
        closingBalance: physicalCount,
        systemBalance,
        discrepancy,
        status: 'CLOSED',
        closedAt: new Date(),
      },
    });

    if (updated.count !== 1) {
      throw new NotFoundError('Caixa não encontrado ou já se encontra fechado.');
    }

    return await prisma.cashRegister.findFirstOrThrow({
      where: { id: cashRegisterId, tenantId },
    });
  }
}