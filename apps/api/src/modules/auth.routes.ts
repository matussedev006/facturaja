import { Router } from 'express';
import { AuthController } from '../controllers/auth.controller';

const router = Router();
const authController = new AuthController();

router.post('/register', (req, res) => authController.registerTenant(req, res));
router.post('/login', (req, res) => authController.login(req, res));

export const authRoutes = router;