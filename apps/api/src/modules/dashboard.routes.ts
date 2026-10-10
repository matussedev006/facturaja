import { Router } from 'express';
import { DashboardController } from '../controllers/dashboard.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { Role } from '@prisma/client';

const router = Router();
const dashboardController = new DashboardController();

router.use(authenticateJWT);
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER));

router.get('/summary', (req, res) => dashboardController.getSummary(req, res));

export const dashboardRoutes = router;