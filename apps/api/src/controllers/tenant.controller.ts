import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { TenantService } from '../services/tenant.service';

const tenantService = new TenantService();

export class TenantController {
  async updateProfile(req: AuthenticatedRequest, res: Response) {
    const tenant = await tenantService.updateProfile(req.user!.tenantId, req.body);
    return res.status(200).json(tenant);
  }
}
