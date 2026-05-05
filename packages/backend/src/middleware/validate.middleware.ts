import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { formatErrorResponse, ERROR_CODES, HTTP_STATUS } from '@satellite-registry/shared';

type Target = 'body' | 'query';

export function validate(schema: ZodSchema, target: Target = 'body') {
  return (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[target]);
    if (!result.success) {
      const messages = (result.error as ZodError).errors
        .map((e) => `${e.path.join('.')}: ${e.message}`)
        .join('; ');
      res.status(HTTP_STATUS.BAD_REQUEST).json(
        formatErrorResponse(ERROR_CODES.VALIDATION_ERROR, messages, HTTP_STATUS.BAD_REQUEST, req.id),
      );
      return;
    }
    // Attach coerced/parsed data back so routes get typed values
    if (target === 'query') {
      req.query = result.data as typeof req.query;
    } else {
      req.body = result.data;
    }
    next();
  };
}
