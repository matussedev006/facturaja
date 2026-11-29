import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';
import { validateBody } from '../middlewares/validate.middleware';
import { changePasswordSchema, loginSchema, profileNameSchema, registerTenantSchema, resendVerificationSchema, verifyAccountSchema } from '../validation/schemas';
import { rateLimit } from 'express-rate-limit';
import { authenticateJWT } from '../middlewares/auth.middleware';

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
const verifyRateLimit = rateLimit(authRateLimitOptions);

router.post('/register', registerRateLimit, validateBody(registerTenantSchema), (req, res) => authController.registerTenant(req, res));
router.post('/login', loginRateLimit, validateBody(loginSchema), (req, res) => authController.login(req, res));
router.post('/verify', verifyRateLimit, validateBody(verifyAccountSchema), (req, res) => authController.verify(req, res));
router.post('/resend-verification', verifyRateLimit, validateBody(resendVerificationSchema), (req, res) => authController.resendVerification(req, res));
router.get('/me', authenticateJWT, (req, res) => authController.me(req, res));
router.patch('/profile', authenticateJWT, validateBody(profileNameSchema), (req, res) => authController.updateProfile(req, res));
router.post('/change-password', authenticateJWT, validateBody(changePasswordSchema), (req, res) => authController.changePassword(req, res));

export const authRoutes = router;