import { prisma } from '../config/prisma';
import { Prisma, ServiceOrderStatus } from '@prisma/client';
import { NotFoundError, ValidationError } from '../errors/app-error';

export class ServiceOrderService {
  // Criar nova Ordem de Serviço
  async createServiceOrder(data: {
    tenantId: string;
    userId: string;
    customerId: string;
    title: string;
    description?: string;
    totalAmount: number;
    depositAmount?: number;
    deliveryDate?: Date;
  }) {
    if (!Number.isFinite(data.totalAmount) || data.totalAmount < 0 ||
        !Number.isFinite(data.depositAmount ?? 0) || (data.depositAmount ?? 0) < 0 ||
        (data.deliveryDate && Number.isNaN(data.deliveryDate.getTime()))) {
      throw new ValidationError('Os valores e a data da ordem de serviço são inválidos.');
    }

    const customer = await prisma.customer.findFirst({
      where: { id: data.customerId, tenantId: data.tenantId },
    });

    if (!customer) {
      throw new NotFoundError('Cliente não encontrado.');
    }

    const totalAmount = new Prisma.Decimal(data.totalAmount);
    const depositAmount = new Prisma.Decimal(data.depositAmount ?? 0);
    return await prisma.serviceOrder.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        customerId: data.customerId,
        title: data.title,
        description: data.description,
        totalAmount,
        depositAmount,
        deliveryDate: data.deliveryDate,
        status: ServiceOrderStatus.PENDING,
      },
      include: {
        customer: true,
        user: { select: { id: true, name: true, email: true } },
      },
    });
  }

  // Listar todas as Ordens de Serviço do Tenant
  async getServiceOrders(tenantId: string, page: number, limit: number, status?: ServiceOrderStatus) {
    const where = {
        tenantId,
        ...(status ? { status } : {}),
      };
    const [data, total] = await Promise.all([
      prisma.serviceOrder.findMany({
        where,
        include: {
          customer: true,
          user: { select: { id: true, name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.serviceOrder.count({ where }),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // Atualizar Estado da Ordem de Serviço
  async updateStatus(tenantId: string, serviceOrderId: string, status: ServiceOrderStatus) {
    const order = await prisma.serviceOrder.findFirst({
      where: { id: serviceOrderId, tenantId },
    });

    if (!order) {
      throw new NotFoundError('Ordem de Serviço não encontrada.');
    }

    return await prisma.serviceOrder.update({
      where: { id: serviceOrderId },
      data: { status },
      include: { customer: true },
    });
  }
}