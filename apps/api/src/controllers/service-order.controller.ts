import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { ServiceOrderService } from '../services/service-order.service';
import { ServiceOrderStatus } from '@prisma/client';

const serviceOrderService = new ServiceOrderService();

export class ServiceOrderController {
  async create(req: AuthenticatedRequest, res: Response) {
    try {
      const { customerId, title, description, totalAmount, depositAmount, deliveryDate } = req.body;

      if (!customerId || !title || totalAmount === undefined) {
        return res.status(400).json({ error: 'Cliente, título e valor total são obrigatórios.' });
      }

      const order = await serviceOrderService.createServiceOrder({
        tenantId: req.user!.tenantId,
        userId: req.user!.userId,
        customerId,
        title,
        description,
        totalAmount: Number(totalAmount),
        depositAmount: depositAmount ? Number(depositAmount) : 0,
        deliveryDate: deliveryDate ? new Date(deliveryDate) : undefined,
      });

      return res.status(201).json(order);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getAll(req: AuthenticatedRequest, res: Response) {
    try {
      const { status } = req.query;
      const orders = await serviceOrderService.getServiceOrders(
        req.user!.tenantId,
        status as ServiceOrderStatus
      );

      return res.status(200).json(orders);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async updateStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!status || !Object.values(ServiceOrderStatus).includes(status)) {
        return res.status(400).json({ error: 'Estado de Ordem de Serviço inválido.' });
      }

      const order = await serviceOrderService.updateStatus(
        req.user!.tenantId,
        id as string,
        status as ServiceOrderStatus
      );

      return res.status(200).json(order);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}