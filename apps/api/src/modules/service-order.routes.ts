import { Router } from 'express';
import { ServiceOrderController } from '../controllers/service-order.controller';
import { authenticateJWT, authorizeRoles, requireBusinessType } from '../middlewares/auth.middleware';
import { BusinessType, Role } from '@prisma/client';
import { validateBody, validateQuery } from '../middlewares/validate.middleware';
import { serviceOrderQuerySchema, serviceOrderSchema, serviceOrderStatusSchema } from '../validation/schemas';

const router = Router();
const serviceOrderController = new ServiceOrderController();

router.use(authenticateJWT);
router.use(requireBusinessType(BusinessType.SERVICES));
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER, Role.CASHIER));

router.post('/', validateBody(serviceOrderSchema), (req, res) => serviceOrderController.create(req, res));
router.get('/', validateQuery(serviceOrderQuerySchema), (req, res) => serviceOrderController.getAll(req, res));
router.patch('/:id/status', validateBody(serviceOrderStatusSchema), (req, res) => serviceOrderController.updateStatus(req, res));

export const serviceOrderRoutes = router;