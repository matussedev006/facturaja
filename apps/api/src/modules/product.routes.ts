import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { Role } from '@prisma/client';
import { validateBody, validateParams } from '../middlewares/validate.middleware';
import {
  categorySchema,
  categoryUpdateSchema,
  idParamsSchema,
  productQuerySchema,
  productSchema,
  productUpdateSchema,
  stockMovementSchema,
  stockMovementQuerySchema,
} from '../validation/schemas';
import { validateQuery } from '../middlewares/validate.middleware';

const router = Router();
const productController = new ProductController();

router.use(authenticateJWT);

router.post('/categories', authorizeRoles(Role.ADMIN, Role.MANAGER), validateBody(categorySchema), (req, res) => productController.createCategory(req, res));
router.get('/categories', (req, res) => productController.getCategories(req, res));
router.patch('/categories/:id', authorizeRoles(Role.ADMIN, Role.MANAGER), validateParams(idParamsSchema), validateBody(categoryUpdateSchema), (req, res) => productController.updateCategory(req, res));

router.post('/products', authorizeRoles(Role.ADMIN, Role.MANAGER), validateBody(productSchema), (req, res) => productController.createProduct(req, res));
router.get('/products', validateQuery(productQuerySchema), (req, res) => productController.getProducts(req, res));
router.get('/stock-movements', authorizeRoles(Role.ADMIN), validateQuery(stockMovementQuerySchema), (req, res) => productController.getStockMovements(req, res));
router.patch('/products/:id', authorizeRoles(Role.ADMIN, Role.MANAGER), validateParams(idParamsSchema), validateBody(productUpdateSchema), (req, res) => productController.updateProduct(req, res));
router.post('/products/:id/stock', authorizeRoles(Role.ADMIN, Role.MANAGER), validateParams(idParamsSchema), validateBody(stockMovementSchema), (req, res) => productController.recordStockMovement(req, res));

export const productRoutes = router;