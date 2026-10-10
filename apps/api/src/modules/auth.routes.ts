import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validateBody } from '../middlewares/validate.middleware';
import { loginSchema, registerTenantSchema } from '../validation/schemas';

const router = Router();
const authController = new AuthController();

router.post('/register', validateBody(registerTenantSchema), (req, res) => authController.registerTenant(req, res));
router.post('/login', validateBody(loginSchema), (req, res) => authController.login(req, res));

export const authRoutes = router;