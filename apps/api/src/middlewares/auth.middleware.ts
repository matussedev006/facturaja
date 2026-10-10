import { BusinessType, Role } from '@prisma/client';
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/prisma';
import { getJwtSecret } from '../config/security';
import { UnauthorizedError } from '../errors/app-error';

export interface UserPayload {
  userId: string;
  tenantId: string;
  role: Role;
  businessType: BusinessType;
}

export interface AuthenticatedRequest extends Request {
  user?: UserPayload;
}

export const authenticateJWT = async (
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token de autenticação não fornecido ou inválido.' });
  }

  try {
    const decoded = jwt.verify(authHeader.slice(7), getJwtSecret());
    if (typeof decoded === 'string' || typeof decoded.userId !== 'string') {
      throw new UnauthorizedError('Token inválido ou expirado.');
    }

    const user = await prisma.user.findUnique({
      where: { id: decoded.userId },
      select: {
        id: true,
        tenantId: true,
        role: true,
        isActive: true,
        tenant: { select: { businessType: true } },
      },
    });

    if (!user || !user.isActive) {
      throw new UnauthorizedError('A conta está inativa ou não existe.');
    }

    req.user = {
      userId: user.id,
      tenantId: user.tenantId,
      role: user.role,
      businessType: user.tenant.businessType,
    };
    return next();
  } catch (error) {
    if (error instanceof UnauthorizedError || error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: 'Token inválido ou expirado.' });
    }
    return next(error);
  }
};

export const authorizeRoles = (...roles: Role[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Acesso negado: Permissões insuficientes.' });
    }
    return next();
  };
};

export const requireBusinessType = (...businessTypes: BusinessType[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.user || !businessTypes.includes(req.user.businessType)) {
      return res.status(403).json({ error: 'Este módulo não está disponível para a sua empresa.' });
    }
    return next();
  };
};
