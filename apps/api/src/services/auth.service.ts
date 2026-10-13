import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { BusinessType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { getJwtSecret } from '../config/security';
import { ConflictError, NotFoundError, UnauthorizedError, ValidationError } from '../errors/app-error';

export class AuthService {
  async registerTenant(data: {
    tenantName: string;
    nuit: string;
    phone: string;
    businessType: BusinessType;
    adminName: string;
    adminEmail: string;
    adminPassword: string;
  }) {
    const existingTenant = await prisma.tenant.findUnique({ where: { nuit: data.nuit } });
    if (existingTenant) throw new ConflictError('Já existe uma empresa registada com este NUIT.');

    const existingUser = await prisma.user.findUnique({ where: { email: data.adminEmail } });
    if (existingUser) throw new ConflictError('Este e-mail já está em uso.');

    const hashedPassword = await bcrypt.hash(data.adminPassword, 10);

    try {
      return await prisma.$transaction(async (tx) => {
        const tenant = await tx.tenant.create({
          data: {
            name: data.tenantName,
            nuit: data.nuit,
            phone: data.phone,
            businessType: data.businessType,
            hasTableService: data.businessType === 'RESTAURANT',
          },
        });

        const user = await tx.user.create({
          data: {
            tenantId: tenant.id,
            name: data.adminName,
            email: data.adminEmail,
            password: hashedPassword,
            role: 'ADMIN',
          },
        });

        return { tenant, user };
      });
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
        throw new ConflictError('O NUIT da empresa ou o e-mail já está em uso.');
      }
      throw error;
    }
  }

  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { tenant: true },
    });

    if (!user || !user.isActive) throw new UnauthorizedError('Credenciais inválidas.');

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) throw new UnauthorizedError('Credenciais inválidas.');

    const payload: { userId: string; tenantId: string; role: string; businessType: string } = {
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role,
      businessType: user.tenant.businessType,
    };

    const token = jwt.sign(payload, getJwtSecret(), {
      expiresIn: '8h',
    });

    return {
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      },
      tenant: {
        id: user.tenant.id,
        name: user.tenant.name,
        nuit: user.tenant.nuit,
        businessType: user.tenant.businessType,
      },
    };
  }

  async getMe(userId: string, tenantId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, tenantId, isActive: true },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        tenant: { select: { name: true, nuit: true, businessType: true } },
      },
    });
    if (!user) throw new NotFoundError('Utilizador não encontrado.');
    return {
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      tenant: user.tenant,
    };
  }

  async changePassword(userId: string, tenantId: string, currentPassword: string, newPassword: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, tenantId, isActive: true },
      select: { id: true, password: true },
    });
    if (!user) throw new NotFoundError('Utilizador não encontrado.');
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new ValidationError('A palavra-passe actual está incorrecta.');
    }
    const password = await bcrypt.hash(newPassword, 10);
    await prisma.user.updateMany({
      where: { id: userId, tenantId, isActive: true },
      data: { password },
    });
    return { message: 'Palavra-passe alterada com sucesso.' };
  }
}