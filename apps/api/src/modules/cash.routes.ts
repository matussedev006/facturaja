import { Router } from 'express';
import { CashController } from '../controllers/cash.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const cashController = new CashController();

// Todas as rotas de caixa exigem token JWT válido
router.use(authenticateJWT);

router.get('/status', (req, res) => cashController.getStatus(req, res));
router.post('/open', (req, res) => cashController.open(req, res));
router.post('/movement', (req, res) => cashController.addMovement(req, res));
router.post('/close', (req, res) => cashController.close(req, res));

export const cashRoutes = router;