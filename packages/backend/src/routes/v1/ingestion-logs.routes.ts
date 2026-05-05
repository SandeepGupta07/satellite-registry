import { Router, Request, Response } from 'express';
import pino from 'pino';
import { z } from 'zod';
import { formatErrorResponse, ERROR_CODES, HTTP_STATUS, PAGINATION } from '@satellite-registry/shared';
import { validate } from '../../middleware/validate.middleware.js';
import * as IngestionLogService from '../../services/ingestion-log.service.js';

const router = Router();
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const LogQuerySchema = z.object({
  page: z.string().transform(Number).pipe(z.number().int().positive()).default('1'),
  pageSize: z.string().transform(Number).pipe(z.number().int().positive().max(100)).default('20'),
  status: z.enum(['PENDING', 'SUCCESS', 'FAILED']).optional(),
});

// GET /ingestion-logs
router.get('/', validate(LogQuerySchema, 'query'), async (req: Request, res: Response) => {
  try {
    const { page, pageSize, status } = req.query as any;
    const result = await IngestionLogService.listLogs(page, pageSize, status);
    res.json(result);
  } catch (err) {
    logger.error({ err, requestId: req.id }, 'Failed to list ingestion logs');
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
      formatErrorResponse(ERROR_CODES.DB_ERROR, 'Failed to fetch ingestion logs', HTTP_STATUS.INTERNAL_SERVER_ERROR, req.id),
    );
  }
});

export default router;
