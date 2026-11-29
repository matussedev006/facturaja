import { Request, Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { AuthService } from '../services/auth.service';

const authService = new AuthService();

export class AuthController {
  async registerTenant(req: Request, res: Response) {
    try {
      const result = await authService.registerTenant(req.body);
      return res.status(201).json(result);
    } catch (error) {
      throw error;
    }
  }

  async login(req: Request, res: Response) {
    try {
      const { email, password } = req.body;
      const result = await authService.login(email, password);
      return res.status(200).json(result);
    } catch (error) {
      throw error;
    }
  }

  async verify(req: Request, res: Response) {
    try {
      const { email, code } = req.body;
      const result = await authService.verifyAccount(email, code);
      return res.status(200).json(result);
    } catch (error) {
      throw error;
    }
  }

  async resendVerification(req: Request, res: Response) {
    try {
      const { email } = req.body;
      const result = await authService.resendVerification(email);
      return res.status(200).json(result);
    } catch (error) {
      throw error;
    }
  }

  async me(req: AuthenticatedRequest, res: Response) {
    const result = await authService.getMe(req.user!.userId, req.user!.tenantId);
    return res.status(200).json(result);
  }

  async updateProfile(req: AuthenticatedRequest, res: Response) {
    const user = await authService.updateProfile(req.user!.userId, req.user!.tenantId, req.body.name);
    return res.status(200).json(user);
  }

  async changePassword(req: AuthenticatedRequest, res: Response) {
    const { currentPassword, newPassword } = req.body;
    const result = await authService.changePassword(
      req.user!.userId,
      req.user!.tenantId,
      currentPassword,
      newPassword
    );
    return res.status(200).json(result);
  }
}