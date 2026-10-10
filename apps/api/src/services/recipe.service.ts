import { prisma } from '../config/prisma';
import { NotFoundError, ValidationError } from '../errors/app-error';

export class RecipeService {
  // Associar ou atualizar ingredientes da ficha técnica de um produto composto
  async setRecipe(
    tenantId: string,
    productId: string,
    ingredients: { rawMaterialId: string; quantity: number }[]
  ) {
    if (ingredients.some((ingredient) => !Number.isFinite(ingredient.quantity) || ingredient.quantity <= 0)) {
      throw new ValidationError('As quantidades dos ingredientes devem ser maiores que zero.');
    }

    // 1. Confirmar se o produto pertence ao tenant
    const product = await prisma.product.findFirst({
      where: { id: productId, tenantId },
    });

    if (!product) {
      throw new NotFoundError('Produto final não encontrado.');
    }

    const rawMaterialIds = [...new Set(ingredients.map((ingredient) => ingredient.rawMaterialId))];
    const rawMaterials = await prisma.product.findMany({
      where: { id: { in: rawMaterialIds }, tenantId, isActive: true },
      select: { id: true },
    });
    if (rawMaterials.length !== rawMaterialIds.length) {
      throw new NotFoundError('Uma ou mais matérias-primas não pertencem a esta empresa ou estão inativas.');
    }

    // 2. Atualizar atomicamente a Ficha Técnica
    return await prisma.$transaction(async (tx) => {
      // Elimina ingredientes antigos para sobrescrever a receita
      await tx.recipeIngredient.deleteMany({
        where: { productId },
      });

      // Regista os novos componentes da Ficha Técnica
      const createdIngredients = await tx.recipeIngredient.createMany({
        data: ingredients.map((ing) => ({
          productId,
          rawMaterialId: ing.rawMaterialId,
          quantity: ing.quantity,
        })),
      });

      return createdIngredients;
    });
  }

  // Obter a Ficha Técnica com os detalhes das matérias-primas
  async getRecipe(tenantId: string, productId: string) {
    return await prisma.recipeIngredient.findMany({
      where: {
        product: { id: productId, tenantId },
      },
      include: {
        product: { select: { name: true } },
      },
    });
  }
}