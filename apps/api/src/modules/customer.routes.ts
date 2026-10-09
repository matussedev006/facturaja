import { Router } from 'express';
import { CustomerController } from '../controllers/customer.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const customerController = new CustomerController();

router.use(authenticateJWT);

router.post('/', (req, res) => customerController.create(req, res));
router.get('/', (req, res) => customerController.getAll(req, res));

export const customerRoutes = router;