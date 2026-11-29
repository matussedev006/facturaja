import { Role } from '@prisma/client';
import { Router } from 'express';
import { AdminController } from '../controllers/admin.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { validateBody, validateParams, validateQuery } from '../middlewares/validate.middleware';
import {
  adminFeedbackQuerySchema,
  adminTenantQuerySchema,
  adminTenantStatusSchema,
  idParamsSchema,
} from '../validation/schemas';

const router = Router();
const adminController = new AdminController();

router.use(authenticateJWT, authorizeRoles(Role.SUPERADMIN));
router.get('/overview', (req, res) => adminController.getOverview(req, res));
router.get('/companies', validateQuery(adminTenantQuerySchema), (req, res) => adminController.getCompanies(req, res));
router.patch(
  '/companies/:id/status',
  validateParams(idParamsSchema),
  validateBody(adminTenantStatusSchema),
  (req, res) => adminController.updateCompanyStatus(req, res)
);
router.get('/feedback', validateQuery(adminFeedbackQuerySchema), (req, res) => adminController.getFeedback(req, res));
router.patch(
  '/feedback/:id/read',
  validateParams(idParamsSchema),
  (req, res) => adminController.markFeedbackAsRead(req, res)
);

export const adminRoutes = router;
