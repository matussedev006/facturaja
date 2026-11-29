import { Router } from 'express';
import { Role } from '@prisma/client';
import { UserController } from '../controllers/user.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { validateBody, validateParams } from '../middlewares/validate.middleware';
import { idParamsSchema, passwordResetSchema, userCreateSchema, userUpdateSchema } from '../validation/schemas';

const router = Router();
const userController = new UserController();

router.use(authenticateJWT);
router.post(
  '/',
  authorizeRoles(Role.ADMIN),
  validateBody(userCreateSchema),
  (req, res) => userController.create(req, res)
);
router.get('/operators', authorizeRoles(Role.ADMIN, Role.MANAGER), (req, res) => userController.getOperators(req, res));
router.get('/', authorizeRoles(Role.ADMIN), (req, res) => userController.getAll(req, res));
router.patch(
  '/:id',
  authorizeRoles(Role.ADMIN),
  validateParams(idParamsSchema),
  validateBody(userUpdateSchema),
  (req, res) => userController.update(req, res)
);
router.patch(
  '/:id/password',
  authorizeRoles(Role.ADMIN),
  validateParams(idParamsSchema),
  validateBody(passwordResetSchema),
  (req, res) => userController.resetPassword(req, res)
);

export const userRoutes = router;
