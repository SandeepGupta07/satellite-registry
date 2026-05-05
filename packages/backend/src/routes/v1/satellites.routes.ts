import { Router, Request, Response } from 'express';
import pino from 'pino';
import {
  CreateSatelliteSchema,
  SatelliteSearchSchema,
  AdvancedFilterSchema,
  formatErrorResponse,
  ERROR_CODES,
  HTTP_STATUS,
} from '@satellite-registry/shared';
import { validate } from '../../middleware/validate.middleware.js';
import { requireAuth } from '../../middleware/auth.middleware.js';
import * as SatelliteService from '../../services/satellite.service.js';

const router = Router();
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

// GET /satellites — paginated list with search & sort
router.get('/', validate(SatelliteSearchSchema, 'query'), async (req: Request, res: Response) => {
  try {
    const result = await SatelliteService.listSatellites(req.query as any);
    res.json(result);
  } catch (err) {
    logger.error({ err, requestId: req.id }, 'Failed to list satellites');
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
      formatErrorResponse(ERROR_CODES.DB_ERROR, 'Failed to fetch satellites', HTTP_STATUS.INTERNAL_SERVER_ERROR, req.id),
    );
  }
});

// GET /satellites/search/advanced — filter by orbital parameters
router.get('/search/advanced', validate(AdvancedFilterSchema, 'query'), async (req: Request, res: Response) => {
  try {
    const result = await SatelliteService.advancedSearch(req.query as any);
    res.json(result);
  } catch (err) {
    logger.error({ err, requestId: req.id }, 'Advanced search failed');
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
      formatErrorResponse(ERROR_CODES.DB_ERROR, 'Advanced search failed', HTTP_STATUS.INTERNAL_SERVER_ERROR, req.id),
    );
  }
});

// GET /satellites/:id — single satellite by UUID
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const satellite = await SatelliteService.getSatelliteById(req.params.id);
    if (!satellite) {
      res.status(HTTP_STATUS.NOT_FOUND).json(
        formatErrorResponse(ERROR_CODES.NOT_FOUND, 'Satellite not found', HTTP_STATUS.NOT_FOUND, req.id),
      );
      return;
    }
    res.json(satellite);
  } catch (err) {
    logger.error({ err, requestId: req.id }, 'Failed to get satellite');
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
      formatErrorResponse(ERROR_CODES.DB_ERROR, 'Failed to fetch satellite', HTTP_STATUS.INTERNAL_SERVER_ERROR, req.id),
    );
  }
});

// POST /satellites — manual injection (admin only)
router.post('/', requireAuth, validate(CreateSatelliteSchema, 'body'), async (req: Request, res: Response) => {
  try {
    const satellite = await SatelliteService.injectSatellite(req.body);
    res.status(HTTP_STATUS.CREATED).json(satellite);
  } catch (err: any) {
    if (err?.code === '23505') {
      res.status(HTTP_STATUS.CONFLICT).json(
        formatErrorResponse(ERROR_CODES.DUPLICATE_RECORD, 'Satellite with this NORAD ID or Object ID already exists', HTTP_STATUS.CONFLICT, req.id),
      );
      return;
    }
    logger.error({ err, requestId: req.id }, 'Failed to inject satellite');
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
      formatErrorResponse(ERROR_CODES.DB_ERROR, 'Failed to inject satellite', HTTP_STATUS.INTERNAL_SERVER_ERROR, req.id),
    );
  }
});

export default router;
