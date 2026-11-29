import { BusinessType, ProductPurpose } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors/app-error';

export class RecipeService {
  // Associar ou atualizar ingredientes da ficha técnica de um produto composto
  async setRecipe(
    tenantId: string,
    productId: string,
    ingredients: { rawMaterialId: string; quantity: number }[]
  ) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { businessType: true },
    });
    if (!tenant) throw new NotFoundError('Empresa não encontrada.');
    if (tenant.businessType !== BusinessType.RETAIL) {
      throw new ForbiddenError('As fichas técnicas estão disponíveis apenas para empresas de retalho.');
    }

    if (ingredients.some((ingredient) => !Number.isFinite(ingredient.quantity) || ingredient.quantity <= 0)) {
      throw new ValidationError('As quantidades dos insumos devem ser maiores que zero.');
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, tenantId },
      select: { id: true, purpose: true, isService: true },
    });
    if (!product) {
      throw new NotFoundError('Produto não encontrado.');
    }
    if (product.purpose !== ProductPurpose.FINISHED || product.isService) {
      throw new ValidationError('A ficha técnica só pode ser criada para um produto final produzido pela empresa.');
    }

    const rawMaterialIds = [...new Set(ingredients.map((ingredient) => ingredient.rawMaterialId))];
    const rawMaterials = await prisma.product.findMany({
      where: { id: { in: rawMaterialIds }, tenantId, isActive: true },
      select: { id: true, purpose: true, isService: true },
    });
    if (rawMaterials.length !== rawMaterialIds.length) {
      throw new NotFoundError('Uma ou mais matérias-primas não pertencem a esta empresa ou estão inativas.');
    }
    if (rawMaterials.some((material) => material.purpose !== ProductPurpose.RAW_MATERIAL || material.isService)) {
      throw new ValidationError('Seleccione apenas produtos registados como insumos ou matérias-primas.');
    }

    return await prisma.$transaction(async (tx) => {
      await tx.recipeIngredient.deleteMany({
        where: { productId },
      });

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
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { businessType: true },
    });
    if (!tenant) throw new NotFoundError('Empresa não encontrada.');
    if (tenant.businessType !== BusinessType.RETAIL) {
      throw new ForbiddenError('As fichas técnicas estão disponíveis apenas para empresas de retalho.');
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, tenantId, purpose: ProductPurpose.FINISHED, isService: false },
      select: { id: true },
    });
    if (!product) throw new NotFoundError('Produto final não encontrado.');

    return await prisma.recipeIngredient.findMany({
      where: {
        productId: product.id,
      },
      include: {
        product: { select: { name: true } },
      },
    });
  }
}