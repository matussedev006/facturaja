import { prisma } from '../config/prisma';
import { NotFoundError } from '../errors/app-error';

export class TenantService {
  async updateProfile(
    tenantId: string,
    data: { name: string; phone: string; address: string | null }
  ) {
    const updated = await prisma.tenant.updateMany({
      where: { id: tenantId },
      data,
    });
    if (updated.count !== 1) throw new NotFoundError('Empresa não encontrada.');

    return prisma.tenant.findFirstOrThrow({
      where: { id: tenantId },
      select: { id: true, name: true, nuit: true, phone: true, address: true, businessType: true },
    });
  }
}
