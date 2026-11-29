import bcrypt from 'bcryptjs';
import { BusinessType, Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors/app-error';

const isUniqueViolation = (error: unknown) =>
  error !== null && typeof error === 'object' && 'code' in error && error.code === 'P2002';

export class UserService {
  async createUser(
    tenantId: string,
    actorRole: Role,
    businessType: BusinessType,
    data: { name: string; email: string; password: string; role: Role }
  ) {
    if (actorRole !== Role.ADMIN) {
      throw new ForbiddenError('Apenas o administrador pode registar funcionários.');
    }
    if (data.role === Role.ADMIN) {
      throw new ForbiddenError('Não é permitido criar outro administrador por esta operação.');
    }
    if (data.role === Role.ATTENDANT && businessType !== BusinessType.RESTAURANT) {
      throw new ValidationError('O cargo de atendente só está disponível para empresas de restauração.');
    }
    const password = await bcrypt.hash(data.password, 10);
    try {
      return await prisma.user.create({
        data: {
          tenantId,
          name: data.name,
          email: data.email,
          password,
          role: data.role,
          emailVerified: true,
        },
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      });
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError('Este e-mail já está em uso.');
      throw error;
    }
  }

  async getUsers(tenantId: string) {
    return prisma.user.findMany({
      where: { tenantId },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getOperators(tenantId: string) {
    return prisma.user.findMany({
      where: { tenantId },
      select: { id: true, name: true, email: true, role: true },
      orderBy: { name: 'asc' },
    });
  }

  async updateUser(
    tenantId: string,
    actorId: string,
    actorRole: Role,
    userId: string,
    data: { name?: string; role?: Role; isActive?: boolean }
  ) {
    if (actorRole !== Role.ADMIN) {
      throw new ForbiddenError('Apenas o administrador pode gerir funcionários.');
    }
    if (actorId === userId && (data.isActive === false || (data.role !== undefined && data.role !== Role.ADMIN))) {
      throw new ValidationError('Não pode desactivar a sua conta nem alterar o seu próprio cargo.');
    }
    if (data.role === Role.ATTENDANT && actorRole === Role.ADMIN) {
      const tenant = await prisma.tenant.findUnique({
        where: { id: tenantId },
        select: { businessType: true },
      });
      if (tenant?.businessType !== BusinessType.RESTAURANT) {
        throw new ValidationError('O cargo de atendente só está disponível para empresas de restauração.');
      }
    }

    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId} FOR UPDATE`;
      const target = await tx.user.findFirst({
        where: { id: userId, tenantId },
        select: { id: true, role: true, isActive: true },
      });
      if (!target) throw new NotFoundError('Utilizador não encontrado.');

      const removingAdmin =
        target.role === Role.ADMIN && target.isActive &&
        (data.role !== undefined && data.role !== Role.ADMIN || data.isActive === false);
      if (removingAdmin) {
        const activeAdmins = await tx.user.count({
          where: { tenantId, role: Role.ADMIN, isActive: true },
        });
        if (activeAdmins <= 1) {
          throw new ValidationError('Não é possível desactivar ou alterar o último administrador activo.');
        }
      }

      try {
        const updated = await tx.user.updateMany({
          where: { id: userId, tenantId },
          data,
        });
        if (updated.count !== 1) throw new NotFoundError('Utilizador não encontrado.');
      } catch (error) {
        if (isUniqueViolation(error)) throw new ConflictError('Este e-mail já está em uso.');
        throw error;
      }
      return tx.user.findFirst({
        where: { id: userId, tenantId },
        select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true },
      });
    });
  }

  async resetPassword(tenantId: string, userId: string, passwordInput: string) {
    const password = await bcrypt.hash(passwordInput, 10);
    const updated = await prisma.user.updateMany({
      where: { id: userId, tenantId },
      data: { password },
    });
    if (updated.count !== 1) throw new NotFoundError('Utilizador não encontrado.');
    return { message: 'Palavra-passe redefinida com sucesso.' };
  }
}
