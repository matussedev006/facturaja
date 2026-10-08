import { Router } from 'express';
import { ProductController } from '../controllers/product.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const productController = new ProductController();

router.use(authenticateJWT);

router.post('/categories', (req, res) => productController.createCategory(req, res));
router.get('/categories', (req, res) => productController.getCategories(req, res));

router.post('/products', (req, res) => productController.createProduct(req, res));
router.get('/products', (req, res) => productController.getProducts(req, res));

export const productRoutes = router;