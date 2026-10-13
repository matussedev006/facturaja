import { Router } from 'express';
import { CustomerController } from '../controllers/customer.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { Role } from '@prisma/client';
import { validateBody, validateParams } from '../middlewares/validate.middleware';
import { customerIdParamsSchema, customerPaymentSchema, customerQuerySchema, customerSchema, customerUpdateSchema } from '../validation/schemas';
import { validateQuery } from '../middlewares/validate.middleware';

const router = Router();
const customerController = new CustomerController();

router.use(authenticateJWT);
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER, Role.CASHIER));

router.post('/', validateBody(customerSchema), (req, res) => customerController.create(req, res));
router.get('/', validateQuery(customerQuerySchema), (req, res) => customerController.getAll(req, res));
router.patch('/:id', validateParams(customerIdParamsSchema), validateBody(customerUpdateSchema), (req, res) => customerController.update(req, res));
router.post('/:id/payments', validateParams(customerIdParamsSchema), validateBody(customerPaymentSchema), (req, res) => customerController.receivePayment(req, res));

export const customerRoutes = router;