import { prisma } from '../config/prisma';
import { PaymentMethod } from '@prisma/client';
import { NotFoundError, ValidationError } from '../errors/app-error';

interface SaleItemInput {
  productId: string;
  quantity: number;
  unitPrice?: number;
}

export class SaleService {
  async processSale(
    userId: string,
    tenantId: string,
    cashRegisterId: string,
    items: SaleItemInput[],
    paymentMethod: PaymentMethod
  ) {
    if (!items || items.length === 0) {
      throw new ValidationError('A venda precisa de conter pelo menos um item.');
    }

    if (items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      throw new ValidationError('Todas as quantidades devem ser maiores que zero.');
    }

    return await prisma.$transaction(async (tx) => {
      const register = await tx.cashRegister.findFirst({
        where: { id: cashRegisterId, tenantId, userId, status: 'OPEN' },
      });

      if (!register) {
        throw new NotFoundError('Caixa inválido ou encontra-se fechado.');
      }

      const lines = [];
      for (const item of items) {
        const product = await tx.product.findFirst({
          where: { id: item.productId, tenantId, isActive: true },
          include: { recipes: true },
        });
        if (!product) {
          throw new NotFoundError(`Produto não encontrado: ${item.productId}`);
        }
        lines.push({
          item,
          product,
          unitPrice: Number(product.price),
        });
      }

      const totalAmount = lines.reduce(
        (sum, line) => sum + line.item.quantity * line.unitPrice,
        0
      );

      const sale = await tx.sale.create({
        data: {
          tenantId,
          cashRegisterId,
          userId,
          totalAmount,
          paymentMethod,
          items: {
            create: lines.map(({ item, unitPrice }) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice,
              total: item.quantity * unitPrice,
            })),
          },
        },
        include: {
          items: true,
        },
      });

      for (const { item, product } of lines) {
        if (product.recipes && product.recipes.length > 0) {
          for (const recipe of product.recipes) {
            const rawMaterial = await tx.product.findFirst({
              where: { id: recipe.rawMaterialId, tenantId, isActive: true },
            });

            if (!rawMaterial) {
              throw new NotFoundError(`Matéria-prima não encontrada (ID: ${recipe.rawMaterialId}).`);
            }

            const totalRawNeeded = Number(recipe.quantity) * item.quantity;

            const stockUpdate = await tx.product.updateMany({
              where: {
                id: recipe.rawMaterialId,
                tenantId,
                isActive: true,
                stockQty: { gte: totalRawNeeded },
              },
              data: {
                stockQty: { decrement: totalRawNeeded },
              },
            });
            if (stockUpdate.count !== 1) {
              throw new ValidationError(
                `Stock insuficiente da matéria-prima "${rawMaterial.name}" para produzir "${product.name}".`
              );
            }
          }
        } else {
          const stockUpdate = await tx.product.updateMany({
            where: {
              id: item.productId,
              tenantId,
              isActive: true,
              stockQty: { gte: item.quantity },
            },
            data: {
              stockQty: { decrement: item.quantity },
            },
          });
          if (stockUpdate.count !== 1) {
            throw new ValidationError(`Stock insuficiente para o produto "${product.name}".`);
          }
        }
      }

      return sale;
    });
  }

  // Histórico e Filtros de Vendas
  async getSalesHistory(
    tenantId: string,
    filters: {
      startDate?: string;
      endDate?: string;
      userId?: string;
      paymentMethod?: PaymentMethod;
      cashRegisterId?: string;
    }
  ) {
    const whereClause: any = { tenantId };

    if (filters.userId) whereClause.userId = filters.userId;
    if (filters.cashRegisterId) whereClause.cashRegisterId = filters.cashRegisterId;
    if (filters.paymentMethod) whereClause.paymentMethod = filters.paymentMethod;

    if (filters.startDate || filters.endDate) {
      whereClause.createdAt = {};
      if (filters.startDate) whereClause.createdAt.gte = new Date(filters.startDate);
      if (filters.endDate) whereClause.createdAt.lte = new Date(filters.endDate);
    }

    return await prisma.sale.findMany({
      where: whereClause,
      include: {
        user: { select: { id: true, name: true, email: true } },
        items: {
          include: {
            product: { select: { id: true, name: true, barcode: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}