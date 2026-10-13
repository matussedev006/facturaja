import bcrypt from 'bcryptjs';
import { Role } from '@prisma/client';
import { prisma } from '../config/prisma';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../errors/app-error';

const isUniqueViolation = (error: unknown) =>
  error !== null && typeof error === 'object' && 'code' in error && error.code === 'P2002';

export class UserService {
  async createUser(
    tenantId: string,
    actorRole: Role,
    data: { name: string; email: string; password: string; role: Role }
  ) {
    if (actorRole !== Role.ADMIN && actorRole !== Role.MANAGER) {
      throw new ForbiddenError('Não tem permissão para criar utilizadores.');
    }
    if (actorRole === Role.MANAGER && data.role !== Role.CASHIER && data.role !== Role.ATTENDANT) {
      throw new ForbiddenError('Um gerente só pode criar caixas ou atendentes.');
    }
    if (data.role === Role.ADMIN) {
      throw new ForbiddenError('Não é permitido criar outro administrador por esta operação.');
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

  async updateUser(
    tenantId: string,
    actorId: string,
    actorRole: Role,
    userId: string,
    data: { name?: string; role?: Role; isActive?: boolean }
  ) {
    if (actorRole !== Role.ADMIN && actorRole !== Role.MANAGER) {
      throw new ForbiddenError('Não tem permissão para alterar utilizadores.');
    }
    if (actorId === userId && data.isActive === false) {
      throw new ValidationError('Não pode desactivar a sua própria conta.');
    }

    return prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM tenants WHERE id = ${tenantId} FOR UPDATE`;
      const target = await tx.user.findFirst({
        where: { id: userId, tenantId },
        select: { id: true, role: true, isActive: true },
      });
      if (!target) throw new NotFoundError('Utilizador não encontrado.');

      if (actorRole === Role.MANAGER) {
        const targetIsManageable = target.role === Role.CASHIER || target.role === Role.ATTENDANT;
        const requestedRoleIsManageable =
          data.role === undefined || data.role === Role.CASHIER || data.role === Role.ATTENDANT;
        if (!targetIsManageable || !requestedRoleIsManageable) {
          throw new ForbiddenError('Um gerente só pode gerir caixas e atendentes.');
        }
      }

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
        await tx.user.updateMany({
          where: { id: userId, tenantId },
          data,
        });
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
