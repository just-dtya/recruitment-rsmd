import { Prisma } from '@prisma/client';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { isProduction } from '../config/env.js';
import { AppError } from '../lib/errors.js';
import { sendError } from '../lib/http.js';
import { logger } from '../lib/logger.js';

export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (res.headersSent) {
    return;
  }

  if (error instanceof SyntaxError && 'body' in error) {
    sendError(res, 400, 'INVALID_JSON', 'Format JSON tidak valid.');
    return;
  }

  if (error instanceof ZodError) {
    sendError(res, 422, 'VALIDATION_ERROR', 'Data yang dikirim tidak valid.', {
      fields: error.issues.map((issue) => ({
        path: issue.path.join('.'),
        message: issue.message,
      })),
    });
    return;
  }

  if (error instanceof AppError) {
    sendError(res, error.statusCode, error.code, error.message, error.details);
    return;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      sendError(res, 409, 'DUPLICATE_DATA', 'Data dengan nilai unik tersebut sudah ada.');
      return;
    }
    if (error.code === 'P2025') {
      sendError(res, 404, 'NOT_FOUND', 'Sumber daya tidak ditemukan.');
      return;
    }
  }

  logger.error(
    {
      err: error,
      requestId: req.id,
      method: req.method,
      url: req.originalUrl,
    },
    'Unhandled request error',
  );

  sendError(
    res,
    500,
    'INTERNAL_ERROR',
    isProduction ? 'Terjadi kesalahan pada server.' : (error as Error).message,
  );
};
