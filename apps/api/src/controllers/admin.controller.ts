import { Response } from 'express';
import { TenantPlanStatus } from '@prisma/client';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { AdminService } from '../services/admin.service';

const adminService = new AdminService();

export class AdminController {
  async getOverview(_req: AuthenticatedRequest, res: Response) {
    const overview = await adminService.getOverview();
    return res.status(200).json(overview);
  }

  async getCompanies(req: AuthenticatedRequest, res: Response) {
    const companies = await adminService.getCompanies({
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
      status: req.query.status as TenantPlanStatus | undefined,
    });
    return res.status(200).json(companies);
  }

  async updateCompanyStatus(req: AuthenticatedRequest, res: Response) {
    const company = await adminService.updateCompanyStatus(
      req.params.id as string,
      req.body.status
    );
    return res.status(200).json(company);
  }

  async getFeedback(req: AuthenticatedRequest, res: Response) {
    const feedback = await adminService.getFeedback({
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
      unreadOnly: req.query.filter === 'unread',
    });
    return res.status(200).json(feedback);
  }

  async markFeedbackAsRead(req: AuthenticatedRequest, res: Response) {
    const feedback = await adminService.markFeedbackAsRead(req.params.id as string);
    return res.status(200).json(feedback);
  }
}
