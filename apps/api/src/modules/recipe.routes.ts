import { Router } from 'express';
import { RecipeController } from '../controllers/recipe.controller';
import { authenticateJWT } from '../middlewares/auth.middleware';

const router = Router();
const recipeController = new RecipeController();

router.use(authenticateJWT);

router.post('/', (req, res) => recipeController.setRecipe(req, res));
router.get('/:productId', (req, res) => recipeController.getRecipe(req, res));

export const recipeRoutes = router;