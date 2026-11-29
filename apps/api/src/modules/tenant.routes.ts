import { Role } from '@prisma/client';
import { Router } from 'express';
import { TenantController } from '../controllers/tenant.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { validateBody } from '../middlewares/validate.middleware';
import { tenantProfileSchema } from '../validation/schemas';

const router = Router();
const tenantController = new TenantController();

router.use(authenticateJWT, authorizeRoles(Role.ADMIN));
router.patch('/profile', validateBody(tenantProfileSchema), (req, res) => tenantController.updateProfile(req, res));

export const tenantRoutes = router;
