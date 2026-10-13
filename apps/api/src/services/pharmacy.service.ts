import { prisma } from '../config/prisma';
import { Prisma } from '@prisma/client';
import { NotFoundError, ValidationError } from '../errors/app-error';

export class PharmacyService {
  // Criar um novo Lote de Medicamento/Produto
  async createBatch(data: {
    tenantId: string;
    productId: string;
    batchNumber: string;
    quantity: number;
    expiryDate: Date;
  }) {
    if (!Number.isFinite(data.quantity) || data.quantity <= 0 ||
        Number.isNaN(data.expiryDate.getTime())) {
      throw new ValidationError('A quantidade e a validade do lote são inválidas.');
    }

    const quantity = new Prisma.Decimal(data.quantity);
    return await prisma.$transaction(async (tx) => {
      const product = await tx.product.findFirst({
        where: { id: data.productId, tenantId: data.tenantId },
      });

      if (!product) {
        throw new NotFoundError('Produto não encontrado.');
      }

      // 1. Criar o lote
      const batch = await tx.pharmacyBatch.create({
        data: {
          tenantId: data.tenantId,
          productId: data.productId,
          batchNumber: data.batchNumber,
          quantity,
          expiryDate: data.expiryDate,
        },
        include: { product: true },
      });

      // 2. Incrementar o stock geral do produto
      const stockUpdate = await tx.product.updateMany({
        where: { id: data.productId, tenantId: data.tenantId },
        data: { stockQty: { increment: quantity } },
      });
      if (stockUpdate.count !== 1) {
        throw new NotFoundError('Produto não encontrado.');
      }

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
    if (!Number.isInteger(daysThreshold) || daysThreshold < 0 || daysThreshold > 3650) {
      throw new ValidationError('O período de alerta deve estar entre 0 e 3650 dias.');
    }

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