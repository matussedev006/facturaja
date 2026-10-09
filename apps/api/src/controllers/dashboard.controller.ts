import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { DashboardService } from '../services/dashboard.service';

const dashboardService = new DashboardService();

export class DashboardController {
  async getSummary(req: AuthenticatedRequest, res: Response) {
    try {
      const summary = await dashboardService.getExecutiveSummary(req.user!.tenantId);
      return res.status(200).json(summary);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}