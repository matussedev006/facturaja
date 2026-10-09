import { prisma } from "../config/prisma";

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
    return await prisma.product.create({
      data: {
        tenantId,
        categoryId: data.categoryId,
        name: data.name,
        barcode: data.barcode,
        price: data.price,
        costPrice: data.costPrice || 0,
        stockQty: data.stockQty,
        minStock: data.minStock || 5,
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
