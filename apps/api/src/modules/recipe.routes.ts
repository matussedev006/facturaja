import { Router } from 'express';
import { RecipeController } from '../controllers/recipe.controller';
import { authenticateJWT, authorizeRoles } from '../middlewares/auth.middleware';
import { Role } from '@prisma/client';
import { validateBody } from '../middlewares/validate.middleware';
import { recipeSchema } from '../validation/schemas';

const router = Router();
const recipeController = new RecipeController();

router.use(authenticateJWT);
router.use(authorizeRoles(Role.ADMIN, Role.MANAGER));

router.post('/', validateBody(recipeSchema), (req, res) => recipeController.setRecipe(req, res));
router.get('/:productId', (req, res) => recipeController.getRecipe(req, res));

export const recipeRoutes = router;