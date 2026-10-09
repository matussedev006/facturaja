import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { PharmacyService } from '../services/pharmacy.service';

const pharmacyService = new PharmacyService();

export class PharmacyController {
  async createBatch(req: AuthenticatedRequest, res: Response) {
    try {
      const { productId, batchNumber, quantity, expiryDate } = req.body;

      if (!productId || !batchNumber || quantity === undefined || !expiryDate) {
        return res.status(400).json({ error: 'Produto, número de lote, quantidade e validade são obrigatórios.' });
      }

      const batch = await pharmacyService.createBatch({
        tenantId: req.user!.tenantId,
        productId,
        batchNumber,
        quantity: Number(quantity),
        expiryDate: new Date(expiryDate),
      });

      return res.status(201).json(batch);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getExpiring(req: AuthenticatedRequest, res: Response) {
    try {
      const days = req.query.days ? Number(req.query.days) : 30;
      const batches = await pharmacyService.getExpiringBatches(req.user!.tenantId, days);

      return res.status(200).json({
        thresholdDays: days,
        count: batches.length,
        batches,
      });
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}