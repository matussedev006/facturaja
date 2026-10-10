import { Router } from 'express';
import { CustomerController } from '../controllers/customer.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { Role } from '@prisma/client';
import { validateBody } from '../middlewares/validate.middleware';
import { customerSchema } from '../validation/schemas';

const router = Router();
const customerController = new CustomerController();

router.use(authenticateJWT);
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER, Role.CASHIER));

router.post('/', validateBody(customerSchema), (req, res) => customerController.create(req, res));
router.get('/', (req, res) => customerController.getAll(req, res));

export const customerRoutes = router;