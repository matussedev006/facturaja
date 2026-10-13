import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validateBody } from '../middlewares/validate.middleware';
import { loginSchema, registerTenantSchema } from '../validation/schemas';
import { rateLimit } from 'express-rate-limit';
import { authenticateJWT } from '../middlewares/auth.middleware';
import { changePasswordSchema } from '../validation/schemas';

const router = Router();
const authController = new AuthController();
const authRateLimitOptions = {
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Demasiados pedidos. Tente novamente mais tarde.' },
};
const loginRateLimit = rateLimit(authRateLimitOptions);
const registerRateLimit = rateLimit(authRateLimitOptions);

router.post('/register', registerRateLimit, validateBody(registerTenantSchema), (req, res) => authController.registerTenant(req, res));
router.post('/login', loginRateLimit, validateBody(loginSchema), (req, res) => authController.login(req, res));
router.get('/me', authenticateJWT, (req, res) => authController.me(req, res));
router.post('/change-password', authenticateJWT, validateBody(changePasswordSchema), (req, res) => authController.changePassword(req, res));

export const authRoutes = router;