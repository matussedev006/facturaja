import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { DashboardService } from '../services/dashboard.service';

const dashboardService = new DashboardService();

export class DashboardController {
  async getSummary(req: AuthenticatedRequest, res: Response) {
    try {
      const summary = await dashboardService.getExecutiveSummary(req.user!.tenantId);
      return res.status(200).json(summary);
    } catch (error) {
      throw error;
    }
  }

  async getSalesTrend(req: AuthenticatedRequest, res: Response) {
    try {
      const days = Number(req.query.days ?? 14);
      const trend = await dashboardService.getSalesTrend(req.user!.tenantId, days);
      return res.status(200).json(trend);
    } catch (error) {
      throw error;
    }
  }
}