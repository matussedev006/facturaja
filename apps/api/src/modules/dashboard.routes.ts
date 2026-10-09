import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const dashboardController = new DashboardController();

router.use(authenticateJWT);

router.get('/summary', (req, res) => dashboardController.getSummary(req, res));

export const dashboardRoutes = router;