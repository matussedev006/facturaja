import { Request, Response } from 'express';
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
}