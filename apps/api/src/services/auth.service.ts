import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';

export class AuthService {
  async registerTenant(data: {
    tenantName: string;
    nuit: string;
    phone: string;
    businessType: any;
    adminName: string;
    adminEmail: string;
    adminPassword: string;
  }) {
    const existingTenant = await prisma.tenant.findUnique({ where: { nuit: data.nuit } });
    if (existingTenant) throw new Error('Já existe uma empresa registada com este NUIT.');

    const existingUser = await prisma.user.findUnique({ where: { email: data.adminEmail } });
    if (existingUser) throw new Error('Este e-mail já está em uso.');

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

    if (!user || !user.isActive) throw new Error('Credenciais inválidas ou conta inativa.');

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) throw new Error('Credenciais inválidas.');

    const payload: { userId: string; tenantId: string; role: string; businessType: string } = {
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role,
      businessType: user.tenant.businessType,
    };

    const token = jwt.sign(payload, process.env.JWT_SECRET || 'fallback_secret', {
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