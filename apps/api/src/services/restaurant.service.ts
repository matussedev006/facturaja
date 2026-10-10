import { prisma } from '../config/prisma';
import { TableStatus } from '@prisma/client';
import { ConflictError, NotFoundError, ValidationError } from '../errors/app-error';

export class RestaurantService {
  // Criar / Registar Mesa
  async createTable(tenantId: string, number: number, name?: string) {
    if (!Number.isInteger(number) || number <= 0) {
      throw new ValidationError('O número da mesa deve ser um inteiro positivo.');
    }

    const existingTable = await prisma.restaurantTable.findFirst({
      where: { tenantId, number },
    });

    if (existingTable) {
      throw new ConflictError(`A Mesa ${number} já se encontra registada.`);
    }

    return await prisma.restaurantTable.create({
      data: {
        tenantId,
        number,
        name: name || `Mesa ${number}`,
        status: 'FREE',
      },
    });
  }

  // Listar todas as mesas do Tenant com o estado atual
  async getTables(tenantId: string) {
    return await prisma.restaurantTable.findMany({
      where: { tenantId },
      orderBy: { number: 'asc' },
    });
  }

  // Atualizar estado da mesa
  async updateTableStatus(tenantId: string, tableId: string, status: TableStatus) {
    const table = await prisma.restaurantTable.findFirst({
      where: { id: tableId, tenantId },
    });

    if (!table) {
      throw new NotFoundError('Mesa não encontrada.');
    }

    return await prisma.restaurantTable.update({
      where: { id: tableId },
      data: { status },
    });
  }

  // Lançar / Adicionar item à comanda da mesa
  async addItemToTable(tenantId: string, tableId: string, productId: string, quantity: number) {
    if (!Number.isFinite(quantity) || quantity <= 0) {
      throw new ValidationError('A quantidade deve ser maior que zero.');
    }

    const table = await prisma.restaurantTable.findFirst({
      where: { id: tableId, tenantId },
    });

    if (!table) {
      throw new NotFoundError('Mesa não encontrada.');
    }

    const product = await prisma.product.findFirst({
      where: { id: productId, tenantId, isActive: true },
    });

    if (!product) {
      throw new NotFoundError('Produto não encontrado.');
    }

    // Se a mesa estiver FREE, passa automaticamente para OCCUPIED ao lançar pedido
    if (table.status === 'FREE') {
      await prisma.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'OCCUPIED' },
      });
    }

    // Criar o item de pedido associado à mesa
    return await prisma.orderItem.create({
      data: {
        tenantId,
        tableId,
        productId,
        quantity,
        unitPrice: product.price,
        totalPrice: Number(product.price) * quantity,
        status: 'PENDING',
      },
      include: {
        product: true,
      },
    });
  }

  // Obter a conta / consumo atual da mesa
  async getTableOrders(tenantId: string, tableId: string) {
    const table = await prisma.restaurantTable.findFirst({
      where: { id: tableId, tenantId },
    });

    if (!table) {
      throw new NotFoundError('Mesa não encontrada.');
    }

    const items = await prisma.orderItem.findMany({
      where: { tableId, tenantId, status: { not: 'CANCELLED' } },
      include: { product: true },
      orderBy: { createdAt: 'asc' },
    });

    const total = items.reduce((acc, item) => acc + Number(item.totalPrice), 0);

    return {
      table,
      items,
      total,
    };
  }

  // Fechar conta da mesa e emitir venda no caixa
  async checkoutTable(
    tenantId: string,
    userId: string,
    tableId: string,
    cashRegisterId: string,
    paymentMethod: 'CASH' | 'MPESA' | 'EMOLA' | 'POS_CARD' | 'BANK_TRANSFER' | 'CREDIT_ACCOUNT'
  ) {
    return await prisma.$transaction(async (tx) => {
      // 1. Verificar se a mesa existe
      const table = await tx.restaurantTable.findFirst({
        where: { id: tableId, tenantId },
      });

      if (!table) {
        throw new NotFoundError('Mesa não encontrada.');
      }

      const cashRegister = await tx.cashRegister.findFirst({
        where: { id: cashRegisterId, tenantId, status: 'OPEN' },
      });
      if (!cashRegister) {
        throw new NotFoundError('Caixa não encontrado ou não está aberto.');
      }

      // 2. Buscar itens pendentes/pedidos da mesa
      const orderItems = await tx.orderItem.findMany({
        where: { tableId, tenantId, status: { not: 'CANCELLED' } },
        include: { product: { include: { recipes: true } } },
      });

      if (orderItems.length === 0) {
        throw new ValidationError('Não existem itens ativos na conta desta mesa.');
      }

      // 3. Calcular total
      const totalAmount = orderItems.reduce(
        (acc, item) => acc + Number(item.totalPrice),
        0
      );

      // 4. Criar a venda formal no caixa
      const sale = await tx.sale.create({
        data: {
          tenantId,
          userId,
          cashRegisterId,
          totalAmount,
          paymentMethod,
          items: {
            create: orderItems.map((item) => ({
              productId: item.productId,
              quantity: item.quantity,
              unitPrice: item.unitPrice,
              total: item.totalPrice,
            })),
          },
        },
        include: { items: true },
      });

      // 5. Processar abates de stock e ficha técnica
      for (const item of orderItems) {
        const qtySold = Number(item.quantity);
        if (!Number.isFinite(qtySold) || qtySold <= 0 || item.product.tenantId !== tenantId) {
          throw new ValidationError('A comanda contém um item inválido.');
        }

        if (item.product.recipes && item.product.recipes.length > 0) {
          for (const recipe of item.product.recipes) {
            const rawMaterialDeduction = Number(recipe.quantity) * qtySold;
            const rawMaterial = await tx.product.findFirst({
              where: { id: recipe.rawMaterialId, tenantId, isActive: true },
            });
            if (!rawMaterial) {
              throw new NotFoundError('Matéria-prima não encontrada.');
            }
            const stockUpdate = await tx.product.updateMany({
              where: {
                id: recipe.rawMaterialId,
                tenantId,
                isActive: true,
                stockQty: { gte: rawMaterialDeduction },
              },
              data: { stockQty: { decrement: rawMaterialDeduction } },
            });
            if (stockUpdate.count !== 1) {
              throw new ValidationError(`Stock insuficiente da matéria-prima "${rawMaterial.name}".`);
            }
          }
        } else {
          const stockUpdate = await tx.product.updateMany({
            where: {
              id: item.productId,
              tenantId,
              isActive: true,
              stockQty: { gte: qtySold },
            },
            data: { stockQty: { decrement: qtySold } },
          });
          if (stockUpdate.count !== 1) {
            throw new ValidationError(`Stock insuficiente para "${item.product.name}".`);
          }
        }
      }

      // 6. Eliminar/limpar os itens de pedido da mesa e libertar a mesa
      await tx.orderItem.deleteMany({ where: { tableId, tenantId } });
      await tx.restaurantTable.update({
        where: { id: tableId },
        data: { status: 'FREE' },
      });

      return sale;
    });
  }
}