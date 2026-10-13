import { Prisma, StockMovementType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { NotFoundError, ValidationError } from '../errors/app-error';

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
    },
  ) {
    if (!Number.isFinite(data.price) || data.price <= 0 ||
        !Number.isFinite(data.stockQty) || data.stockQty < 0 ||
        (data.costPrice !== undefined && (!Number.isFinite(data.costPrice) || data.costPrice < 0)) ||
        (data.minStock !== undefined && (!Number.isFinite(data.minStock) || data.minStock < 0))) {
      throw new ValidationError("Os valores do produto são inválidos.");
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
        price: data.price,
        costPrice: data.costPrice || 0,
        stockQty: data.stockQty,
        minStock: data.minStock ?? 5,
        isService: data.isService ?? false,
      },
    });
  }

  async getProducts(tenantId: string, page: number, limit: number, search?: string) {
    const where = {
      tenantId,
      isActive: true,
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
    }
  ) {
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
    return prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: productId, tenantId },
        select: { id: true },
      });
      if (!product) throw new NotFoundError('Produto não encontrado.');

      const decreasesStock = type === StockMovementType.ADJUSTMENT && amount.isNegative();
      const adjustment = decreasesStock ? amount.negated() : amount;
      const updated = await tx.product.updateMany({
        where: {
          id: productId,
          tenantId,
          ...(decreasesStock ? { stockQty: { gte: adjustment } } : {}),
        },
        data: decreasesStock
          ? { stockQty: { decrement: adjustment } }
          : { stockQty: { increment: amount } },
      });
      if (updated.count !== 1) {
        throw new ValidationError('O ajuste não pode deixar o stock abaixo de zero.');
      }

      return tx.stockMovement.create({
        data: { tenantId, productId, userId, type, quantity: amount, reason },
      });
    });
  }
}
