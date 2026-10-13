import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { validateQuery } from '../middlewares/validate.middleware';
import { dashboardSalesTrendQuerySchema } from '../validation/schemas';
import { Role } from '@prisma/client';

const router = Router();
const dashboardController = new DashboardController();

router.use(authenticateJWT);
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER));

router.get('/summary', (req, res) => dashboardController.getSummary(req, res));
router.get('/sales-trend', validateQuery(dashboardSalesTrendQuerySchema), (req, res) => dashboardController.getSalesTrend(req, res));

export const dashboardRoutes = router;