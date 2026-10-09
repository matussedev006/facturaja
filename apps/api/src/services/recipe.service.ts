import { prisma } from '../config/prisma';

export class RecipeService {
  // Associar ou atualizar ingredientes da ficha técnica de um produto composto
  async setRecipe(
    tenantId: string,
    productId: string,
    ingredients: { rawMaterialId: string; quantity: number }[]
  ) {
    // 1. Confirmar se o produto pertence ao tenant
    const product = await prisma.product.findFirst({
      where: { id: productId, tenantId },
    });

    if (!product) {
      throw new Error('Produto final não encontrado.');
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