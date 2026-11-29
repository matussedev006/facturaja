import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomInt } from 'crypto';
import { BusinessType } from '@prisma/client';
import { prisma } from '../config/prisma';
import { getJwtSecret } from '../config/security';
import { ConflictError, ForbiddenError, NotFoundError, ServiceUnavailableError, UnauthorizedError, ValidationError } from '../errors/app-error';
import { MailService } from './mail.service';

const mailService = new MailService();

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
    const verificationCode = randomInt(100000, 1000000).toString();
    const codeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    try {
      const result = await prisma.$transaction(async (tx) => {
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
            emailVerified: false,
            verificationCode,
            codeExpiresAt,
          },
        });

        return { tenant, user };
      });

      await mailService.sendVerificationCode(data.adminEmail, verificationCode, data.adminName);

      return {
        tenant: result.tenant,
        user: {
          id: result.user.id,
          name: result.user.name,
          email: result.user.email,
          role: result.user.role,
          emailVerified: false,
        },
        message: 'Empresa registada com sucesso. Enviámos um código de confirmação de 6 dígitos para o seu e-mail.',
      };
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
        throw new ConflictError('O NUIT da empresa ou o e-mail já está em uso.');
      }
      throw error;
    }
  }

  async verifyAccount(email: string, code: string) {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { tenant: true },
    });

    if (!user) {
      throw new ValidationError('Código de confirmação inválido ou expirado.');
    }

    if (user.emailVerified) {
      return { message: 'A sua conta já se encontra confirmada. Pode iniciar sessão.' };
    }

    if (!user.verificationCode || user.verificationCode !== code) {
      throw new ValidationError('Código de confirmação inválido.');
    }

    if (!user.codeExpiresAt || user.codeExpiresAt < new Date()) {
      throw new ValidationError('O código de confirmação expirou. Solicite um novo código.');
    }

    const verifiedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        verificationCode: null,
        codeExpiresAt: null,
      },
      include: { tenant: true },
    });

    const payload: { userId: string; tenantId: string; role: string; businessType: string } = {
      userId: verifiedUser.id,
      tenantId: verifiedUser.tenantId,
      role: verifiedUser.role,
      businessType: verifiedUser.tenant.businessType,
    };
    const token = jwt.sign(payload, getJwtSecret(), { expiresIn: '8h' });

    return {
      message: 'Conta confirmada com sucesso.',
      token,
      user: {
        id: verifiedUser.id,
        name: verifiedUser.name,
        email: verifiedUser.email,
        role: verifiedUser.role,
      },
      tenant: {
        id: verifiedUser.tenant.id,
        name: verifiedUser.tenant.name,
        nuit: verifiedUser.tenant.nuit,
        businessType: verifiedUser.tenant.businessType,
      },
    };
  }

  async resendVerification(email: string) {
    const user = await prisma.user.findUnique({
      where: { email },
    });

    if (!user || user.emailVerified) {
      return { message: 'Se existir uma conta pendente para este e-mail, enviámos um novo código.' };
    }

    const verificationCode = randomInt(100000, 1000000).toString();
    const codeExpiresAt = new Date(Date.now() + 15 * 60 * 1000);

    await prisma.user.update({
      where: { id: user.id },
      data: { verificationCode, codeExpiresAt },
    });

    const sent = await mailService.sendVerificationCode(user.email, verificationCode, user.name);
    if (!sent) {
      throw new ServiceUnavailableError('Não foi possível enviar o código de confirmação neste momento. Tente novamente.');
    }

    return { message: 'Enviámos um novo código de confirmação para o seu e-mail.' };
  }

  async login(email: string, password: string) {
    const user = await prisma.user.findUnique({
      where: { email },
      include: { tenant: true },
    });

    if (!user || !user.isActive) throw new UnauthorizedError('Credenciais inválidas.');

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) throw new UnauthorizedError('Credenciais inválidas.');

    if (user.role !== 'SUPERADMIN' && user.tenant.planStatus !== 'ACTIVE') {
      throw new ForbiddenError('A empresa encontra-se suspensa. Contacte o suporte da FacturaJá.');
    }

    if (!user.emailVerified) {
      throw new UnauthorizedError('A sua conta ainda não foi confirmada. Introduza o código de 6 dígitos enviado para o seu e-mail.');
    }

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
        plan: user.tenant.plan,
        planStatus: user.tenant.planStatus,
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
        tenant: {
          select: {
            name: true,
            nuit: true,
            businessType: true,
            phone: true,
            address: true,
            plan: true,
            planStatus: true,
          },
        },
      },
    });
    if (!user) throw new NotFoundError('Utilizador não encontrado.');
    return {
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      tenant: user.tenant,
    };
  }

  async updateProfile(userId: string, tenantId: string, name: string) {
    const updated = await prisma.user.updateMany({
      where: { id: userId, tenantId, isActive: true },
      data: { name },
    });
    if (updated.count !== 1) throw new NotFoundError('Utilizador não encontrado.');

    return prisma.user.findFirstOrThrow({
      where: { id: userId, tenantId },
      select: { id: true, name: true, email: true, role: true },
    });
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