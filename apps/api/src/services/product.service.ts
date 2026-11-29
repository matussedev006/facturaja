import { BusinessType, Prisma, ProductPurpose, ProductUnit, StockMovementType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors/app-error';

export class ProductService {
  // Categoria
  async createCategory(tenantId: string, name: string) {
    return await prisma.category.create({
      data: { tenantId, name },
    });
  }

  async getCategories(tenantId: string) {
    return await prisma.category.findMany({
      where: { tenantId },
      include: { _count: { select: { products: true } } },
    });
  }

  async updateCategory(tenantId: string, categoryId: string, name: string) {
    const updated = await prisma.category.updateMany({
      where: { id: categoryId, tenantId },
      data: { name },
    });
    if (updated.count !== 1) throw new NotFoundError('Categoria não encontrada.');
    return prisma.category.findFirst({ where: { id: categoryId, tenantId } });
  }

  // Produto
  async createProduct(
    tenantId: string,
    data: {
      categoryId: string;
      name: string;
      barcode?: string;
      price: number;
      costPrice?: number;
      stockQty: number;
      minStock?: number;
      isService?: boolean;
      purpose?: ProductPurpose;
      unit?: ProductUnit;
    },
  ) {
    const price = new Prisma.Decimal(data.price);
    const stockQty = new Prisma.Decimal(data.stockQty);
    const costPrice = data.costPrice === undefined ? new Prisma.Decimal(0) : new Prisma.Decimal(data.costPrice);
    const minStock = data.minStock === undefined ? new Prisma.Decimal(5) : new Prisma.Decimal(data.minStock);
    const purpose = data.purpose ?? ProductPurpose.RESALE;
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { businessType: true },
    });
    if (!tenant) throw new NotFoundError('Empresa não encontrada.');
    if (purpose !== ProductPurpose.RESALE && tenant.businessType !== BusinessType.RETAIL) {
      throw new ForbiddenError('A classificação de produto final ou matéria-prima está disponível apenas para empresas de retalho.');
    }

    if (
      !price.isFinite() ||
      price.lt(0) ||
      (purpose !== ProductPurpose.RAW_MATERIAL && price.lte(0)) ||
      !stockQty.isFinite() ||
      stockQty.lt(0) ||
      !costPrice.isFinite() ||
      costPrice.lt(0) ||
      !minStock.isFinite() ||
      minStock.lt(0) ||
      (data.isService && purpose !== ProductPurpose.RESALE)
    ) {
      throw new ValidationError('Os valores do produto são inválidos.');
    }

    const category = await prisma.category.findFirst({
      where: { id: data.categoryId, tenantId },
    });
    if (!category) {
      throw new NotFoundError("Categoria não encontrada.");
    }

    return await prisma.product.create({
      data: {
        tenantId,
        categoryId: data.categoryId,
        name: data.name,
        barcode: data.barcode,
        price,
        costPrice,
        stockQty,
        minStock,
        isService: data.isService ?? false,
        purpose,
        unit: data.unit ?? ProductUnit.UNIT,
      },
    });
  }

  async getProducts(
    tenantId: string,
    page: number,
    limit: number,
    search?: string,
    excludePurpose?: ProductPurpose,
  ) {
    const where = {
      tenantId,
      isActive: true,
      ...(excludePurpose ? { purpose: { not: excludePurpose } } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' as const } },
              { barcode: { contains: search, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: { category: true },
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.product.count({ where }),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getStockMovements(
    tenantId: string,
    filters: { page: number; limit: number; userId?: string }
  ) {
    const where: Prisma.StockMovementWhereInput = {
      tenantId,
      ...(filters.userId ? { userId: filters.userId } : {}),
    };
    const [data, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where,
        include: {
          product: { select: { id: true, name: true, unit: true } },
          user: { select: { id: true, name: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
      prisma.stockMovement.count({ where }),
    ]);

    return {
      data,
      meta: {
        page: filters.page,
        limit: filters.limit,
        total,
        totalPages: Math.ceil(total / filters.limit),
      },
    };
  }

  async updateProduct(
    tenantId: string,
    productId: string,
    data: {
      name?: string;
      barcode?: string | null;
      price?: number;
      costPrice?: number | null;
      minStock?: number | null;
      categoryId?: string;
      isActive?: boolean;
      isService?: boolean;
      purpose?: ProductPurpose;
      unit?: ProductUnit;
    }
  ) {
    const existing = await prisma.product.findFirst({
      where: { id: productId, tenantId },
      select: {
        purpose: true,
        price: true,
        isService: true,
        unit: true,
        stockQty: true,
        _count: { select: { stockMovements: true, saleItems: true } },
        tenant: { select: { businessType: true } },
      },
    });
    if (!existing) throw new NotFoundError('Produto não encontrado.');

    const purpose = data.purpose ?? existing.purpose;
    const isService = data.isService ?? existing.isService;
    const price = data.price === undefined ? existing.price : new Prisma.Decimal(data.price);
    if (purpose !== ProductPurpose.RESALE && existing.tenant.businessType !== BusinessType.RETAIL) {
      throw new ForbiddenError('A classificação de produto final ou matéria-prima está disponível apenas para empresas de retalho.');
    }
    if (
      !price.isFinite() ||
      price.lt(0) ||
      (purpose !== ProductPurpose.RAW_MATERIAL && price.lte(0)) ||
      (isService && purpose !== ProductPurpose.RESALE)
    ) {
      throw new ValidationError('Os valores do produto são inválidos.');
    }

    if (
      (data.purpose && data.purpose !== existing.purpose) ||
      (data.unit && data.unit !== existing.unit)
    ) {
      const recipeLink = await prisma.recipeIngredient.findFirst({
        where: { OR: [{ productId }, { rawMaterialId: productId }] },
        select: { id: true },
      });
      if (recipeLink) {
        throw new ValidationError('Não é possível alterar a classificação ou unidade de um produto associado a uma ficha técnica.');
      }
    }
    if (
      data.unit &&
      data.unit !== existing.unit &&
      (existing.stockQty.gt(0) || existing._count.stockMovements > 0 || existing._count.saleItems > 0)
    ) {
      throw new ValidationError('Não é possível alterar a unidade depois de registar stock ou vendas. Crie um produto com a unidade correcta.');
    }

    if (data.categoryId) {
      const category = await prisma.category.findFirst({
        where: { id: data.categoryId, tenantId },
        select: { id: true },
      });
      if (!category) throw new NotFoundError('Categoria não encontrada.');
    }
    const updateData: Prisma.ProductUpdateManyMutationInput = {
      ...data,
      ...(data.price !== undefined ? { price: new Prisma.Decimal(data.price) } : {}),
      ...(data.costPrice !== undefined
        ? { costPrice: data.costPrice === null ? null : new Prisma.Decimal(data.costPrice) }
        : {}),
      ...(data.minStock !== undefined
        ? { minStock: data.minStock === null ? null : new Prisma.Decimal(data.minStock) }
        : {}),
    };
    const updated = await prisma.product.updateMany({
      where: { id: productId, tenantId },
      data: updateData,
    });
    if (updated.count !== 1) throw new NotFoundError('Produto não encontrado.');
    return prisma.product.findFirst({
      where: { id: productId, tenantId },
      include: { category: true },
    });
  }

  async recordStockMovement(
    tenantId: string,
    userId: string,
    productId: string,
    type: StockMovementType,
    quantity: number,
    reason: string
  ) {
    const amount = new Prisma.Decimal(quantity);
    if (
      !amount.isFinite() ||
      amount.isZero() ||
      ((type === StockMovementType.ENTRY || type === StockMovementType.EXIT) && amount.isNegative())
    ) {
      throw new ValidationError('A quantidade do movimento de stock é inválida.');
    }

    const stockChange = type === StockMovementType.EXIT ? amount.negated() : amount;
    const changeAmount = stockChange.abs();
    return prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: productId, tenantId },
        select: { id: true },
      });
      if (!product) throw new NotFoundError('Produto não encontrado.');

      const decreasesStock = stockChange.isNegative();
      const updated = await tx.product.updateMany({
        where: {
          id: productId,
          tenantId,
          ...(decreasesStock ? { stockQty: { gte: changeAmount } } : {}),
        },
        data: decreasesStock
          ? { stockQty: { decrement: changeAmount } }
          : { stockQty: { increment: changeAmount } },
      });
      if (updated.count !== 1) {
        throw new ValidationError('O movimento não pode deixar o stock abaixo de zero.');
      }

      return tx.stockMovement.create({
        data: { tenantId, productId, userId, type, quantity: amount, reason },
      });
    });
  }
}
