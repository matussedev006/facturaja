import { prisma } from "../config/prisma";
import { NotFoundError, ValidationError } from "../errors/app-error";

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
      },
    });
  }

  async getProducts(tenantId: string) {
    return await prisma.product.findMany({
      where: { tenantId, isActive: true },
      include: { category: true },
      orderBy: { name: "asc" },
    });
  }
}
