import { prisma } from '../config/prisma';
import { ServiceOrderStatus, LoanStatus } from '@prisma/client';

export class DashboardService {
  async getExecutiveSummary(tenantId: string) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    // 1. Total de vendas de hoje
    const salesToday = await prisma.sale.aggregate({
      where: {
        tenantId,
        createdAt: { gte: today },
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    // 2. Produtos com stock crítico (stockQty <= minStock)
    const lowStockProducts = await prisma.product.findMany({
      where: {
        tenantId,
        isService: false,
      },
    });
    const criticalStock = lowStockProducts.filter(
      (p) => Number(p.stockQty) <= Number(p.minStock || 0)
    );

    // 3. Ordens de Serviço Ativas/Pendentes
    const activeServiceOrdersCount = await prisma.serviceOrder.count({
      where: {
        tenantId,
        status: { in: [ServiceOrderStatus.PENDING, ServiceOrderStatus.IN_PROGRESS] },
      },
    });

    // 4. Empréstimos Ativos (Capital a recuperar)
    const activeLoans = await prisma.loan.aggregate({
      where: {
        tenantId,
        status: LoanStatus.ACTIVE,
      },
      _sum: { totalAmount: true },
      _count: { id: true },
    });

    return {
      sales: {
        todayTotal: salesToday._sum.totalAmount || 0,
        todayCount: salesToday._count.id,
      },
      stock: {
        criticalCount: criticalStock.length,
        criticalItems: criticalStock.map((p) => ({
          id: p.id,
          name: p.name,
          currentStock: p.stockQty,
          minStock: p.minStock,
        })),
      },
      serviceOrders: {
        activeCount: activeServiceOrdersCount,
      },
      loans: {
        activeCount: activeLoans._count.id,
        totalCapitalToRecover: activeLoans._sum.totalAmount || 0,
      },
    };
  }
}