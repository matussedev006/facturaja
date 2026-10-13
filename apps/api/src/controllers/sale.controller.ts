import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { SaleService } from '../services/sale.service';

const saleService = new SaleService();

export class SaleController {
  async createSale(req: AuthenticatedRequest, res: Response) {
    try {
      const { cashRegisterId, items, paymentMethod, customerId, discount } = req.body;

      if (!cashRegisterId || !items || !paymentMethod) {
        return res.status(400).json({
          error: 'Dados em falta: cashRegisterId, items e paymentMethod são obrigatórios.',
        });
      }

      const sale = await saleService.processSale(
        req.user!.userId,
        req.user!.tenantId,
        cashRegisterId,
        items,
        paymentMethod,
        customerId,
        discount,
        req.user!.role,
        req.user!.businessType
      );

      return res.status(201).json(sale);
    } catch (error) {
      throw error;
    }
  }

  async getSales(req: AuthenticatedRequest, res: Response) {
    try {
      const { startDate, endDate, userId, paymentMethod, cashRegisterId } = req.query;

      const sales = await saleService.getSalesHistory(req.user!.tenantId, {
        page: Number(req.query.page ?? 1),
        limit: Number(req.query.limit ?? 20),
        startDate: startDate as string,
        endDate: endDate as string,
        userId: userId as string,
        paymentMethod: paymentMethod as any,
        cashRegisterId: cashRegisterId as string,
      });

      return res.status(200).json(sales);
    } catch (error) {
      throw error;
    }
  }
}