import { prisma } from '../config/prisma';
import { PaymentMethod } from '@prisma/client';

interface SaleItemInput {
  productId: string;
  quantity: number;
  unitPrice: number;
}

export class SaleService {
  async processSale(
    userId: string,
    tenantId: string,
    cashRegisterId: string,
    items: SaleItemInput[],
    paymentMethod: PaymentMethod
  ) {
    // 1. Validar se o caixa existe, pertence ao tenant/utilizador e está aberto
    const register = await prisma.cashRegister.findFirst({
      where: {
        id: cashRegisterId,
        userId,
        tenantId,
        status: 'OPEN',
      },
    });

    if (!register) {
      throw new Error('Caixa inválido ou encontra-se fechado.');
    }

    if (!items || items.length === 0) {
      throw new Error('A venda precisa de conter pelo menos um item.');
    }

    // Calcular o valor total da venda
    const totalAmount = items.reduce(
      (acc, item) => acc + item.quantity * item.unitPrice,
      0
    );

    // 2. Transação Atómica na Base de Dados
    return await prisma.$transaction(async (tx) => {
      // A. Criar o registo da Venda e os seus itens
      const sale = await tx.sale.create({
        data: {
          tenantId,
          cashRegisterId,
          userId,
          totalAmount,
          paymentMethod,
          items: {
            create: items.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              total: item.quantity * item.unitPrice,
            })),
          },
        },
        include: {
          items: true,
        },
      });

      // B. Validar e abater o stock para cada produto e as suas matérias-primas (Ficha Técnica)
      for (const item of items) {
        const product = await tx.product.findUnique({
          where: { id: item.productId },
          include: { recipes: true },
        });

        if (!product) {
          throw new Error(`Produto não encontrado: ${item.productId}`);
        }

        // SE O PRODUTO TIVER FICHA TÉCNICA (Produção Rápida / Padaria)
        if (product.recipes && product.recipes.length > 0) {
          for (const recipe of product.recipes) {
            const rawMaterial = await tx.product.findUnique({
              where: { id: recipe.rawMaterialId },
            });

            if (!rawMaterial) {
              throw new Error(`Matéria-prima não encontrada (ID: ${recipe.rawMaterialId}).`);
            }

            const totalRawNeeded = Number(recipe.quantity) * item.quantity;

            if (Number(rawMaterial.stockQty) < totalRawNeeded) {
              throw new Error(
                `Stock insuficiente da matéria-prima "${rawMaterial.name}" para produzir "${product.name}". Necessário: ${totalRawNeeded}, Disponível: ${rawMaterial.stockQty}`
              );
            }

            // Abate a matéria-prima
            await tx.product.update({
              where: { id: recipe.rawMaterialId },
              data: {
                stockQty: { decrement: totalRawNeeded },
              },
            });
          }
        } else {
          // SE FOR UM PRODUTO SIMPLES (Revenda direta)
          if (Number(product.stockQty) < item.quantity) {
            throw new Error(
              `Stock insuficiente para o produto "${product.name}". Disponível: ${product.stockQty}`
            );
          }

          await tx.product.update({
            where: { id: item.productId },
            data: {
              stockQty: { decrement: item.quantity },
            },
          });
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