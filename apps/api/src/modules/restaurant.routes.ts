import { Router } from 'express';
import { RestaurantController } from '../controllers/restaurant.controller';
import { authenticateJWT, authorizeRoles, requireBusinessType } from '../middlewares/auth.middleware';
import { BusinessType, Role } from '@prisma/client';
import { validateBody } from '../middlewares/validate.middleware';
import { checkoutSchema, restaurantOrderSchema, restaurantTableSchema, tableStatusSchema } from '../validation/schemas';

const router = Router();
const restaurantController = new RestaurantController();

router.use(authenticateJWT);
router.use(requireBusinessType(BusinessType.RESTAURANT));

router.post('/tables', authorizeRoles(Role.ADMIN, Role.MANAGER), validateBody(restaurantTableSchema), (req, res) => restaurantController.createTable(req, res));
router.get('/tables', (req, res) => restaurantController.getTables(req, res));
router.patch('/tables/:tableId/status', authorizeRoles(Role.ADMIN, Role.MANAGER, Role.ATTENDANT), validateBody(tableStatusSchema), (req, res) => restaurantController.updateTableStatus(req, res));
router.post('/tables/:tableId/checkout', authorizeRoles(Role.ADMIN, Role.MANAGER, Role.CASHIER), validateBody(checkoutSchema), (req, res) => restaurantController.checkout(req, res));

// Lançamento de Pedidos e Consulta de Conta
router.post('/tables/:tableId/orders', authorizeRoles(Role.ADMIN, Role.MANAGER, Role.ATTENDANT), validateBody(restaurantOrderSchema), (req, res) => restaurantController.addItem(req, res));
router.get('/tables/:tableId/orders', (req, res) => restaurantController.getTableOrders(req, res));

export const restaurantRoutes = router;