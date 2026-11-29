import { prisma } from '../config/prisma';
import { BusinessType, PaymentMethod, Prisma, ProductPurpose, Role } from '@prisma/client';
import { ForbiddenError, NotFoundError, ValidationError } from '../errors/app-error';

interface SaleItemInput {
  productId: string;
  quantity: number;
}

export class SaleService {
  async processSale(
    userId: string,
    tenantId: string,
    cashRegisterId: string,
    items: SaleItemInput[],
    paymentMethod: PaymentMethod,
    customerId: string | undefined,
    discount: number | undefined,
    role: Role,
    businessType: BusinessType
  ) {
    if (!items || items.length === 0) {
      throw new ValidationError('A venda precisa de conter pelo menos um item.');
    }

    if (items.some((item) => !Number.isFinite(item.quantity) || item.quantity <= 0)) {
      throw new ValidationError('Todas as quantidades devem ser maiores que zero.');
    }

    const discountAmount = new Prisma.Decimal(discount ?? 0);
    if (
      discountAmount.gt(0) &&
      role !== Role.ADMIN &&
      role !== Role.MANAGER
    ) {
      throw new ForbiddenError('Apenas administradores e gestores podem aplicar descontos.');
    }

    if (paymentMethod === PaymentMethod.CREDIT_ACCOUNT && !customerId) {
      throw new ValidationError('O cliente é obrigatório para vendas a crédito.');
    }

    return await prisma.$transaction(async (tx) => {
      const register = await tx.cashRegister.findFirst({
        where: {
          id: cashRegisterId,
          tenantId,
          ...(role === Role.CASHIER ? { userId } : {}),
          status: 'OPEN',
        },
      });

      if (!register) {
        throw new NotFoundError('Caixa inválido ou encontra-se fechado.');
      }

      const lines: {
        item: SaleItemInput;
        quantity: Prisma.Decimal;
        product: Prisma.ProductGetPayload<{ include: { recipes: true } }>;
        unitPrice: Prisma.Decimal;
      }[] = [];
      for (const item of items) {
        const product = await tx.product.findFirst({
          where: { id: item.productId, tenantId, isActive: true },
          include: { recipes: true },
        });
        if (!product) {
          throw new NotFoundError(`Produto não encontrado: ${item.productId}`);
        }
        if (businessType === BusinessType.RETAIL && product.purpose === ProductPurpose.RAW_MATERIAL) {
          throw new ValidationError(`A matéria-prima "${product.name}" não pode ser vendida directamente. Registe um produto final para venda.`);
        }
        lines.push({
          item,
          quantity: new Prisma.Decimal(item.quantity),
          product,
          unitPrice: product.price,
        });
      }

      const subtotal = lines.reduce(
        (sum, line) => sum.add(line.unitPrice.mul(line.quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)),
        new Prisma.Decimal(0)
      );
      if (discountAmount.gt(subtotal)) {
        throw new ValidationError('O desconto não pode ser superior ao subtotal.');
      }
      const totalAmount = subtotal.sub(discountAmount);

      let customer = null;
      if (customerId) {
        customer = await tx.customer.findFirst({
          where: { id: customerId, tenantId },
        });
        if (!customer) {
          throw new NotFoundError('Cliente não encontrado.');
        }
      }

      if (paymentMethod === PaymentMethod.CREDIT_ACCOUNT && customer) {
        const balanceUpdate = await tx.customer.updateMany({
          where: {
            id: customerId,
            tenantId,
            balance: { lte: customer.creditLimit.sub(totalAmount) },
          },
          data: { balance: { increment: totalAmount } },
        });
        if (balanceUpdate.count !== 1) {
          throw new ValidationError('Limite de crédito excedido.');
        }
      }

      const sale = await tx.sale.create({
        data: {
          tenantId,
          cashRegisterId,
          userId,
          customerId,
          totalAmount,
          discount: discountAmount,
          paymentMethod,
        },
      });

      for (const { item, quantity, product } of lines) {
        const saleItem = await tx.saleItem.create({
          data: {
            saleId: sale.id,
            productId: item.productId,
            quantity,
            unitPrice: product.price,
            total: product.price.mul(quantity).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP),
          },
        });

        if (product.isService) {
          continue;
        }

        if (businessType === BusinessType.PHARMACY) {
          const today = new Date();
          today.setHours(0, 0, 0, 0);
          const batches = await tx.pharmacyBatch.findMany({
            where: {
              tenantId,
              productId: product.id,
              quantity: { gt: 0 },
              expiryDate: { gte: today },
            },
            orderBy: [{ expiryDate: 'asc' }, { id: 'asc' }],
          });

          let remaining = quantity;
          const batchAllocations: { batchId: string; quantity: Prisma.Decimal }[] = [];
          for (const batch of batches) {
            if (remaining.lte(0)) {
              break;
            }

            const quantityToDeduct = batch.quantity.lt(remaining) ? batch.quantity : remaining;
            const batchUpdate = await tx.pharmacyBatch.updateMany({
              where: {
                id: batch.id,
                tenantId,
                productId: product.id,
                quantity: { gte: quantityToDeduct },
                expiryDate: { gte: today },
              },
              data: { quantity: { decrement: quantityToDeduct } },
            });
            if (batchUpdate.count === 1) {
              batchAllocations.push({ batchId: batch.id, quantity: quantityToDeduct });
              remaining = remaining.sub(quantityToDeduct);
            }
          }

          if (remaining.gt(0)) {
            throw new ValidationError(`Lotes válidos insuficientes para o produto "${product.name}".`);
          }

          const stockUpdate = await tx.product.updateMany({
            where: {
              id: product.id,
              tenantId,
              isActive: true,
              stockQty: { gte: quantity },
            },
            data: { stockQty: { decrement: quantity } },
          });
          if (stockUpdate.count !== 1) {
            throw new ValidationError(`Stock insuficiente para o produto "${product.name}".`);
          }

          await tx.saleItemBatch.createMany({
            data: batchAllocations.map((allocation) => ({
              saleItemId: saleItem.id,
              batchId: allocation.batchId,
              quantity: allocation.quantity,
            })),
          });
          continue;
        }

        if (product.recipes && product.recipes.length > 0) {
          for (const recipe of product.recipes) {
            const rawMaterial = await tx.product.findFirst({
              where: {
                id: recipe.rawMaterialId,
                tenantId,
                isActive: true,
                purpose: ProductPurpose.RAW_MATERIAL,
              },
            });

            if (!rawMaterial) {
              throw new NotFoundError(`Matéria-prima não encontrada (ID: ${recipe.rawMaterialId}).`);
            }

            const totalRawNeeded = recipe.quantity.mul(quantity);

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
              stockQty: { gte: quantity },
            },
            data: {
              stockQty: { decrement: quantity },
            },
          });
          if (stockUpdate.count !== 1) {
            throw new ValidationError(`Stock insuficiente para o produto "${product.name}".`);
          }
        }
      }

      return await tx.sale.findUniqueOrThrow({
        where: { id: sale.id },
        include: { items: { include: { batches: true } } },
      });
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
      page: number;
      limit: number;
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

    const [data, total] = await Promise.all([
      prisma.sale.findMany({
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
        skip: (filters.page - 1) * filters.limit,
        take: filters.limit,
      }),
      prisma.sale.count({ where: whereClause }),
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
}