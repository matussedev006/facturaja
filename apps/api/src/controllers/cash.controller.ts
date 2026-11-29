import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { CashService } from '../services/cash.service';

const cashService = new CashService();

export class CashController {
  async getStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const active = await cashService.getActiveRegister(
        req.user!.userId,
        req.user!.tenantId
      );
      return res.status(200).json({ isOpen: !!active, register: active });
    } catch (error) {
      throw error;
    }
  }

  async getHistory(req: AuthenticatedRequest, res: Response) {
    const history = await cashService.getHistory(req.user!.tenantId, {
      page: Number(req.query.page ?? 1),
      limit: Number(req.query.limit ?? 20),
      userId: req.query.userId as string | undefined,
    });
    return res.status(200).json(history);
  }

  async open(req: AuthenticatedRequest, res: Response) {
    try {
      const { openingBalance } = req.body;
      if (openingBalance === undefined || openingBalance < 0) {
        return res.status(400).json({ error: 'Fundo de maneio inválido.' });
      }

      const register = await cashService.openRegister(
        req.user!.userId,
        req.user!.tenantId,
        Number(openingBalance)
      );
      return res.status(201).json(register);
    } catch (error) {
      throw error;
    }
  }

  async addMovement(req: AuthenticatedRequest, res: Response) {
    try {
      const { cashRegisterId, type, amount, reason } = req.body;
      if (!cashRegisterId || !type || !amount || !reason) {
        return res.status(400).json({ error: 'Dados incompletos para a movimentação de caixa.' });
      }

      const movement = await cashService.addMovement(
        cashRegisterId,
        req.user!.tenantId,
        req.user!.userId,
        req.user!.role,
        type,
        Number(amount),
        reason
      );
      return res.status(201).json(movement);
    } catch (error) {
      throw error;
    }
  }

  async close(req: AuthenticatedRequest, res: Response) {
    try {
      const { cashRegisterId, physicalCount } = req.body;
      if (!cashRegisterId || physicalCount === undefined) {
        return res.status(400).json({ error: 'Informe o ID do caixa e o valor contado fisicamente.' });
      }

      const closedRegister = await cashService.closeRegister(
        cashRegisterId,
        req.user!.tenantId,
        req.user!.userId,
        req.user!.role,
        Number(physicalCount)
      );
      return res.status(200).json(closedRegister);
    } catch (error) {
      throw error;
    }
  }
}