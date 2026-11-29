import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { FeedbackService } from '../services/feedback.service';

const feedbackService = new FeedbackService();

export class FeedbackController {
  async create(req: AuthenticatedRequest, res: Response) {
    const feedback = await feedbackService.create(
      req.user!.tenantId,
      req.user!.userId,
      req.body
    );
    return res.status(201).json(feedback);
  }
}
