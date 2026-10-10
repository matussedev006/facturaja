import { Router } from 'express';
import { SaleController } from '../controllers/sale.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { Role } from '@prisma/client';
import { validateBody, validateQuery } from '../middlewares/validate.middleware';
import { saleQuerySchema, saleSchema } from '../validation/schemas';

const router = Router();
const saleController = new SaleController();

router.use(authenticateJWT);

router.post('/', authorizeRoles(Role.ADMIN, Role.MANAGER, Role.CASHIER), validateBody(saleSchema), (req, res) => saleController.createSale(req, res));
router.get('/', authorizeRoles(Role.ADMIN, Role.MANAGER), validateQuery(saleQuerySchema), (req, res) => saleController.getSales(req, res));

export const saleRoutes = router;