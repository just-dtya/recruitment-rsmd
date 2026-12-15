import type { RequestHandler } from 'express';
import { sendError } from '../lib/http.js';

export const notFoundHandler: RequestHandler = (req, res) => {
  sendError(res, 404, 'ROUTE_NOT_FOUND', `Rute ${req.method} ${req.originalUrl} tidak ditemukan.`);
};
