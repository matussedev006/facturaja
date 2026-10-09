import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { LoanService } from '../services/loan.service';
import { LoanStatus } from '@prisma/client';

const loanService = new LoanService();

export class LoanController {
  async create(req: AuthenticatedRequest, res: Response) {
    try {
      const { customerId, principal, interestRate, collateral, dueDate } = req.body;

      if (!customerId || principal === undefined || interestRate === undefined || !dueDate) {
        return res.status(400).json({ error: 'Cliente, montante, taxa de juro e data de vencimento são obrigatórios.' });
      }

      const loan = await loanService.createLoan({
        tenantId: req.user!.tenantId,
        customerId,
        principal: Number(principal),
        interestRate: Number(interestRate),
        collateral,
        dueDate: new Date(dueDate),
      });

      return res.status(201).json(loan);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getAll(req: AuthenticatedRequest, res: Response) {
    try {
      const { status } = req.query;
      const loans = await loanService.getLoans(
        req.user!.tenantId,
        status as LoanStatus
      );

      return res.status(200).json(loans);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async updateStatus(req: AuthenticatedRequest, res: Response) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      if (!status || !Object.values(LoanStatus).includes(status)) {
        return res.status(400).json({ error: 'Estado de empréstimo inválido.' });
      }

      const loan = await loanService.updateStatus(
        req.user!.tenantId,
        id as string,
        status as LoanStatus
      );

      return res.status(200).json(loan);
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }

  async getAlerts(req: AuthenticatedRequest, res: Response) {
    try {
      const days = req.query.days ? Number(req.query.days) : 7;
      const alerts = await loanService.getUpcomingAlerts(req.user!.tenantId, days);

      return res.status(200).json({
        thresholdDays: days,
        count: alerts.length,
        alerts,
      });
    } catch (error: any) {
      return res.status(400).json({ error: error.message });
    }
  }
}