import { prisma } from '../config/prisma';
import { BusinessType, Prisma, ProductUnit, ServiceOrderStatus, LoanStatus } from '@prisma/client';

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

    const [criticalStockCountRows, criticalItems] = await Promise.all([
      prisma.$queryRaw<Array<{ count: bigint }>>`
        SELECT COUNT(*)::bigint AS "count"
        FROM "products"
        WHERE "tenant_id" = ${tenantId}
          AND "is_service" = false
          AND "stock_qty" <= "min_stock"
      `,
      prisma.$queryRaw<Array<{
        id: string;
        name: string;
        currentStock: Prisma.Decimal;
        minStock: Prisma.Decimal | null;
        unit: ProductUnit;
      }>>`
        SELECT
          "id",
          "name",
          "stock_qty" AS "currentStock",
          "min_stock" AS "minStock",
          "unit"
        FROM "products"
        WHERE "tenant_id" = ${tenantId}
          AND "is_service" = false
          AND "stock_qty" <= "min_stock"
        ORDER BY "stock_qty" ASC, "min_stock" ASC, "name" ASC
        LIMIT 20
      `,
    ]);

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
    const openRestaurantTablesCount = await prisma.restaurantTable.count({
      where: {
        tenantId,
        orders: { some: { status: { notIn: ['CANCELLED', 'PAID'] } } },
      },
    });
    const tenant = await prisma.tenant.findUniqueOrThrow({
      where: { id: tenantId },
      select: { businessType: true },
    });

    return {
      sales: {
        todayTotal: salesToday._sum.totalAmount ?? new Prisma.Decimal(0),
        todayCount: salesToday._count.id,
      },
      stock: {
        criticalCount: Number(criticalStockCountRows[0].count),
        criticalItems: criticalItems.map((p) => ({
          id: p.id,
          name: p.name,
          currentStock: p.currentStock,
          minStock: p.minStock,
          unit: p.unit,
        })),
      },
      serviceOrders: {
        activeCount: activeServiceOrdersCount,
      },
      loans: {
        activeCount: activeLoans._count.id,
        totalCapitalToRecover: activeLoans._sum.totalAmount ?? new Prisma.Decimal(0),
      },
      restaurant: {
        openTableCount: tenant.businessType === BusinessType.RESTAURANT ? openRestaurantTablesCount : 0,
      },
    };
  }

  async getSalesTrend(tenantId: string, days: number) {
    const dailySales = await prisma.$queryRaw<Array<{
      date: string;
      total: Prisma.Decimal;
      count: bigint;
    }>>`
      WITH date_series AS (
        SELECT generate_series(
          CURRENT_DATE - (${days}::int - 1),
          CURRENT_DATE,
          INTERVAL '1 day'
        )::date AS day
      ),
      daily_sales AS (
        SELECT
          DATE("created_at") AS day,
          SUM("total_amount") AS total,
          COUNT(*) AS count
        FROM "sales"
        WHERE "tenant_id" = ${tenantId}
          AND "created_at" >= CURRENT_DATE - (${days}::int - 1)
          AND "created_at" < CURRENT_DATE + INTERVAL '1 day'
        GROUP BY DATE("created_at")
      )
      SELECT
        TO_CHAR(date_series.day, 'YYYY-MM-DD') AS "date",
        COALESCE(daily_sales.total, 0)::numeric AS "total",
        COALESCE(daily_sales.count, 0)::bigint AS "count"
      FROM date_series
      LEFT JOIN daily_sales ON daily_sales.day = date_series.day
      ORDER BY date_series.day ASC
    `;

    return {
      days,
      data: dailySales.map((day) => ({
        ...day,
        count: Number(day.count),
      })),
    };
  }
}