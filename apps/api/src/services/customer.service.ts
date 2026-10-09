import { prisma } from '../config/prisma';

export class CustomerService {
  async createCustomer(tenantId: string, data: { name: string; phone?: string; email?: string; nuit?: string }) {
    return await prisma.customer.create({
      data: {
        tenantId,
        name: data.name,
        phone: data.phone,
        email: data.email,
        nuit: data.nuit,
      },
    });
  }

  async getCustomers(tenantId: string) {
    return await prisma.customer.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
  }
}