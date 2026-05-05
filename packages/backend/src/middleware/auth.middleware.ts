import { Request, Response, NextFunction } from 'express';
import { formatErrorResponse, ERROR_CODES, HTTP_STATUS } from '@satellite-registry/shared';

const ADMIN_TOKEN = process.env.ADMIN_API_TOKEN || 'dev-admin-token';

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(HTTP_STATUS.UNAUTHORIZED).json(
      formatErrorResponse(ERROR_CODES.AUTH_ERROR, 'Missing or invalid Authorization header', HTTP_STATUS.UNAUTHORIZED, req.id),
    );
    return;
  }

  const token = authHeader.slice(7);
  if (token !== ADMIN_TOKEN) {
    res.status(HTTP_STATUS.FORBIDDEN).json(
      formatErrorResponse(ERROR_CODES.AUTH_ERROR, 'Invalid token', HTTP_STATUS.FORBIDDEN, req.id),
    );
    return;
  }

  next();
}
