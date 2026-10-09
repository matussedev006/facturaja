import { Router } from 'express';
import { ServiceOrderController } from '../controllers/service-order.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const serviceOrderController = new ServiceOrderController();

router.use(authenticateJWT);

router.post('/', (req, res) => serviceOrderController.create(req, res));
router.get('/', (req, res) => serviceOrderController.getAll(req, res));
router.patch('/:id/status', (req, res) => serviceOrderController.updateStatus(req, res));

export const serviceOrderRoutes = router;