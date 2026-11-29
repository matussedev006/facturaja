import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { UserService } from '../services/user.service';

const userService = new UserService();

export class UserController {
  async create(req: AuthenticatedRequest, res: Response) {
    const user = await userService.createUser(
      req.user!.tenantId,
      req.user!.role,
      req.user!.businessType,
      req.body
    );
    return res.status(201).json(user);
  }

  async getAll(req: AuthenticatedRequest, res: Response) {
    const users = await userService.getUsers(req.user!.tenantId);
    return res.status(200).json(users);
  }

  async getOperators(req: AuthenticatedRequest, res: Response) {
    const users = await userService.getOperators(req.user!.tenantId);
    return res.status(200).json(users);
  }

  async update(req: AuthenticatedRequest, res: Response) {
    const user = await userService.updateUser(
      req.user!.tenantId,
      req.user!.userId,
      req.user!.role,
      req.params.id as string,
      req.body
    );
    return res.status(200).json(user);
  }

  async resetPassword(req: AuthenticatedRequest, res: Response) {
    const result = await userService.resetPassword(
      req.user!.tenantId,
      req.params.id as string,
      req.body.password
    );
    return res.status(200).json(result);
  }
}
