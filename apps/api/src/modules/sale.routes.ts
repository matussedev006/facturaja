import { Router } from 'express';
import { SaleController } from '../controllers/sale.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const saleController = new SaleController();

router.use(authenticateJWT);

router.post('/', (req, res) => saleController.createSale(req, res));
router.get('/', (req, res) => saleController.getSales(req, res));

export const saleRoutes = router;