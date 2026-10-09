import { prisma } from '../config/prisma';
import { ServiceOrderStatus } from '@prisma/client';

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
    const customer = await prisma.customer.findFirst({
      where: { id: data.customerId, tenantId: data.tenantId },
    });

    if (!customer) {
      throw new Error('Cliente não encontrado.');
    }

    return await prisma.serviceOrder.create({
      data: {
        tenantId: data.tenantId,
        userId: data.userId,
        customerId: data.customerId,
        title: data.title,
        description: data.description,
        totalAmount: data.totalAmount,
        depositAmount: data.depositAmount || 0,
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
  async getServiceOrders(tenantId: string, status?: ServiceOrderStatus) {
    return await prisma.serviceOrder.findMany({
      where: {
        tenantId,
        ...(status ? { status } : {}),
      },
      include: {
        customer: true,
        user: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  // Atualizar Estado da Ordem de Serviço
  async updateStatus(tenantId: string, serviceOrderId: string, status: ServiceOrderStatus) {
    const order = await prisma.serviceOrder.findFirst({
      where: { id: serviceOrderId, tenantId },
    });

    if (!order) {
      throw new Error('Ordem de Serviço não encontrada.');
    }

    return await prisma.serviceOrder.update({
      where: { id: serviceOrderId },
      data: { status },
      include: { customer: true },
    });
  }
}