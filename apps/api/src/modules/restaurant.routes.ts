import { Router } from 'express';
import { RestaurantController } from '../controllers/restaurant.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const restaurantController = new RestaurantController();

router.use(authenticateJWT);

router.post('/tables', (req, res) => restaurantController.createTable(req, res));
router.get('/tables', (req, res) => restaurantController.getTables(req, res));
router.patch('/tables/:tableId/status', (req, res) => restaurantController.updateTableStatus(req, res));
router.post('/tables/:tableId/checkout', (req, res) => restaurantController.checkout(req, res));

// Lançamento de Pedidos e Consulta de Conta
router.post('/tables/:tableId/orders', (req, res) => restaurantController.addItem(req, res));
router.get('/tables/:tableId/orders', (req, res) => restaurantController.getTableOrders(req, res));

export const restaurantRoutes = router;