import { Response } from 'express';
import { AuthenticatedRequest } from '../middlewares/auth.middleware';
import { RecipeService } from '../services/recipe.service';

const recipeService = new RecipeService();

export class RecipeController {
  async setRecipe(req: AuthenticatedRequest, res: Response) {
    try {
      const { productId, ingredients } = req.body;

      if (!productId || !ingredients || !Array.isArray(ingredients)) {
        return res.status(400).json({ error: 'Indique o produto final e os insumos da ficha técnica.' });
      }

      const result = await recipeService.setRecipe(req.user!.tenantId, productId, ingredients);
      return res.status(201).json({ message: 'Ficha Técnica configurada com sucesso.', result });
    } catch (error) {
      throw error;
    }
  }

  async getRecipe(req: AuthenticatedRequest, res: Response) {
    try {
      const { productId } = req.params;
      const recipe = await recipeService.getRecipe(req.user!.tenantId, productId as string);
      return res.status(200).json(recipe);
    } catch (error) {
      throw error;
    }
  }
}