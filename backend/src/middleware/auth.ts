import type { RequestHandler } from 'express';
import { ForbiddenError, UnauthorizedError } from '../lib/errors.js';
import { findAuthUser, toAuthUser } from '../modules/auth/auth.service.js';

export const requireAuth: RequestHandler = async (req, _res, next) => {
  try {
    const userId = req.session?.userId;
    if (!userId) {
      throw new UnauthorizedError();
    }

    const user = await findAuthUser(userId);
    if (!user) {
      req.session.destroy(() => undefined);
      throw new UnauthorizedError('Sesi tidak valid. Silakan masuk kembali.');
    }

    req.user = toAuthUser(user);
    return next();
  } catch (error) {
    return next(error);
  }
};

export function requireRole(...roles: string[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }

    const allowed = req.user.roles.some((role) => roles.includes(role));
    if (!allowed) {
      return next(new ForbiddenError());
    }

    return next();
  };
}

export function requirePermission(...permissions: string[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) {
      return next(new UnauthorizedError());
    }

    const allowed = permissions.some((permission) =>
      req.user?.permissions.includes(permission),
    );
    if (!allowed) {
      return next(new ForbiddenError());
    }

    return next();
  };
}
