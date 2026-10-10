import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { Role } from '@prisma/client';
import { validateBody } from '../middlewares/validate.middleware';
import { categorySchema, productSchema } from '../validation/schemas';

const router = Router();
const productController = new ProductController();

router.use(authenticateJWT);

router.post('/categories', authorizeRoles(Role.ADMIN, Role.MANAGER), validateBody(categorySchema), (req, res) => productController.createCategory(req, res));
router.get('/categories', (req, res) => productController.getCategories(req, res));

router.post('/products', authorizeRoles(Role.ADMIN, Role.MANAGER), validateBody(productSchema), (req, res) => productController.createProduct(req, res));
router.get('/products', (req, res) => productController.getProducts(req, res));

export const productRoutes = router;