import { Prisma, Role, TenantPlanStatus } from '@prisma/client';
import { prisma } from '../config/prisma';
import { NotFoundError } from '../errors/app-error';

export class AdminService {
  async getOverview() {
    const [companyCount, activeCompanyCount, suspendedCompanyCount, activeUserCount, sales, unreadFeedback] =
      await Promise.all([
        prisma.tenant.count(),
        prisma.tenant.count({ where: { planStatus: TenantPlanStatus.ACTIVE } }),
        prisma.tenant.count({ where: { planStatus: TenantPlanStatus.SUSPENDED } }),
        prisma.user.count({
          where: {
            isActive: true,
            role: { not: Role.SUPERADMIN },
            tenant: { is: { planStatus: TenantPlanStatus.ACTIVE } },
          },
        }),
        prisma.sale.aggregate({
          _count: { _all: true },
          _sum: { totalAmount: true },
        }),
        prisma.feedback.count({ where: { isRead: false } }),
      ]);

    return {
      companies: {
        total: companyCount,
        active: activeCompanyCount,
        suspended: suspendedCompanyCount,
      },
      activeUsers: activeUserCount,
      sales: {
        count: sales._count._all,
        totalAmount: sales._sum.totalAmount?.toString() ?? '0.00',
      },
      unreadFeedback,
    };
  }

  async getCompanies(
    filters: { page: number; limit: number; status?: TenantPlanStatus }
  ) {
    const where: Prisma.TenantWhereInput = filters.status ? { planStatus: filters.status } : {};
    const [data, total] = await Promise.all([
      prisma.tenant.findMany({
        where,
        select: {
          id: true,
          name: true,
          nuit: true,
          businessType: true,
          plan: true,
          planStatus: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
      prisma.tenant.count({ where }),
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

  async updateCompanyStatus(tenantId: string, status: TenantPlanStatus) {
    const updated = await prisma.tenant.updateMany({
      where: { id: tenantId },
      data: { planStatus: status },
    });
    if (updated.count !== 1) throw new NotFoundError('Empresa não encontrada.');

    return prisma.tenant.findFirstOrThrow({
      where: { id: tenantId },
      select: {
        id: true,
        name: true,
        nuit: true,
        plan: true,
        planStatus: true,
      },
    });
  }

  async getFeedback(
    filters: { page: number; limit: number; unreadOnly: boolean }
  ) {
    const where: Prisma.FeedbackWhereInput = filters.unreadOnly ? { isRead: false } : {};
    const [data, total] = await Promise.all([
      prisma.feedback.findMany({
        where,
        include: {
          user: { select: { id: true, name: true, email: true, role: true } },
          tenant: { select: { id: true, name: true, nuit: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
      prisma.feedback.count({ where }),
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

  async markFeedbackAsRead(feedbackId: string) {
    const updated = await prisma.feedback.updateMany({
      where: { id: feedbackId },
      data: { isRead: true },
    });
    if (updated.count !== 1) throw new NotFoundError('Feedback não encontrado.');

    return prisma.feedback.findUniqueOrThrow({
      where: { id: feedbackId },
      select: { id: true, isRead: true },
    });
  }
}
