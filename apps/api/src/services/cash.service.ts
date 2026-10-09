import { prisma } from '../config/prisma';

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
    const activeRegister = await this.getActiveRegister(userId, tenantId);
    if (activeRegister) {
      throw new Error('Já existe um turno de caixa aberto para este operador.');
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
    type: 'SUPPLY' | 'BLEED',
    amount: number,
    reason: string
  ) {
    const register = await prisma.cashRegister.findUnique({
      where: { id: cashRegisterId },
    });

    if (!register || register.status !== 'OPEN') {
      throw new Error('Operação negada: O caixa precisa de estar aberto.');
    }

    return await prisma.cashMovement.create({
      data: {
        cashRegisterId,
        type,
        amount,
        reason,
      },
    });
  }

  // Fecho Cego de Caixa com Apuramento de Divergências
  async closeRegister(cashRegisterId: string, physicalCount: number) {
    const register = await prisma.cashRegister.findUnique({
      where: { id: cashRegisterId },
      include: {
        sales: true,
        movements: true,
      },
    });

    if (!register || register.status !== 'OPEN') {
      throw new Error('Caixa não encontrado ou já se encontra fechado.');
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

    return await prisma.cashRegister.update({
      where: { id: cashRegisterId },
      data: {
        closingBalance: physicalCount,
        systemBalance,
        discrepancy,
        status: 'CLOSED',
        closedAt: new Date(),
      },
    });
  }
}