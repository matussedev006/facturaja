import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { BusinessType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { getJwtSecret } from '../config/security';
import { ConflictError, UnauthorizedError } from '../errors/app-error';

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
        businessType: user.tenant.businessType,
      },
    };
  }
}