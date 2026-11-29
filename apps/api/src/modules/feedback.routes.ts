import { Role } from '@prisma/client';
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { FeedbackController } from '../controllers/feedback.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import { feedbackCreateSchema } from '../validation/schemas';

const router = Router();
const feedbackController = new FeedbackController();
const feedbackRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Enviou feedback demasiadas vezes. Tente novamente mais tarde.' },
});

router.post(
  '/',
  authenticateJWT,
  authorizeRoles(Role.ADMIN, Role.MANAGER, Role.CASHIER, Role.ATTENDANT),
  feedbackRateLimit,
  validateBody(feedbackCreateSchema),
  (req, res) => feedbackController.create(req, res)
);

export const feedbackRoutes = router;
