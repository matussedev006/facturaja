import { prisma } from '../config/prisma';

export class PharmacyService {
  // Criar um novo Lote de Medicamento/Produto
  async createBatch(data: {
    tenantId: string;
    productId: string;
    batchNumber: string;
    quantity: number;
    expiryDate: Date;
  }) {
    const product = await prisma.product.findFirst({
      where: { id: data.productId, tenantId: data.tenantId },
    });

    if (!product) {
      throw new Error('Produto não encontrado.');
    }

    return await prisma.$transaction(async (tx) => {
      // 1. Criar o lote
      const batch = await tx.pharmacyBatch.create({
        data: {
          tenantId: data.tenantId,
          productId: data.productId,
          batchNumber: data.batchNumber,
          quantity: data.quantity,
          expiryDate: data.expiryDate,
        },
        include: { product: true },
      });

      // 2. Incrementar o stock geral do produto
      await tx.product.update({
        where: { id: data.productId },
        data: { stockQty: { increment: data.quantity } },
      });

      return batch;
    });
  }

  // Listar lotes ativos de um produto
  async getProductBatches(tenantId: string, productId: string) {
    return await prisma.pharmacyBatch.findMany({
      where: { tenantId, productId, quantity: { gt: 0 } },
      orderBy: { expiryDate: 'asc' }, // Primeiro os que vencem mais cedo (FEFO)
    });
  }

  // ALERTAS: Buscar lotes que vencem nos próximos N dias
  async getExpiringBatches(tenantId: string, daysThreshold: number = 30) {
    const today = new Date();
    const limitDate = new Date();
    limitDate.setDate(today.getDate() + daysThreshold);

    return await prisma.pharmacyBatch.findMany({
      where: {
        tenantId,
        quantity: { gt: 0 },
        expiryDate: {
          gte: today,
          lte: limitDate,
        },
      },
      include: { product: true },
      orderBy: { expiryDate: 'asc' },
    });
  }
}