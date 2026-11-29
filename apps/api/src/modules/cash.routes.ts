import { Router } from 'express';
import { CashController } from '../controllers/cash.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { validateBody, validateQuery } from '../middlewares/validate.middleware';
import { cashHistoryQuerySchema, cashMovementSchema, closeCashSchema, openCashSchema } from '../validation/schemas';
import { Role } from '@prisma/client';

const router = Router();
const cashController = new CashController();

// Todas as rotas de caixa exigem token JWT válido
router.use(authenticateJWT);
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER, Role.CASHIER));

router.get('/status', (req, res) => cashController.getStatus(req, res));
router.get('/history', authorizeRoles(Role.ADMIN), validateQuery(cashHistoryQuerySchema), (req, res) => cashController.getHistory(req, res));
router.post('/open', validateBody(openCashSchema), (req, res) => cashController.open(req, res));
router.post('/movement', validateBody(cashMovementSchema), (req, res) => cashController.addMovement(req, res));
router.post('/close', validateBody(closeCashSchema), (req, res) => cashController.close(req, res));

export const cashRoutes = router;