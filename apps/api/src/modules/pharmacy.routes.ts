import { Router } from 'express';
import { PharmacyController } from '../controllers/pharmacy.controller';
import { authenticateJWT, authorizeRoles, requireBusinessType } from '../middlewares/auth.middleware';
import { BusinessType, Role } from '@prisma/client';
import { validateBody, validateQuery } from '../middlewares/validate.middleware';
import { pharmacyBatchSchema, thresholdQuerySchema } from '../validation/schemas';

const router = Router();
const pharmacyController = new PharmacyController();

router.use(authenticateJWT);
router.use(requireBusinessType(BusinessType.PHARMACY));
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER, Role.CASHIER));

router.post('/batches', validateBody(pharmacyBatchSchema), (req, res) => pharmacyController.createBatch(req, res));
router.get('/expiring-alerts', validateQuery(thresholdQuerySchema), (req, res) => pharmacyController.getExpiring(req, res));

export const pharmacyRoutes = router;