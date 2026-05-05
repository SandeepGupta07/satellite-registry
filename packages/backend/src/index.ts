import express, { Application, Request, Response, NextFunction } from 'express';
import pino from 'pino';
import { ENV, formatErrorResponse, ERROR_CODES, HTTP_STATUS } from '@satellite-registry/shared';
import { initializeDatabase } from './database/init.js';
import { isDatabaseConnected } from './database/client.js';
import { requestIdMiddleware } from './middleware/request-id.middleware.js';
import { corsMiddleware } from './middleware/cors.middleware.js';
import apiRouter from './routes/index.js';
import * as SatelliteService from './services/satellite.service.js';
import * as IngestionLogService from './services/ingestion-log.service.js';

declare global {
  namespace Express {
    interface Request {
      id: string;
    }
  }
}

const logger = pino({ level: ENV.LOG_LEVEL });
const app: Application = express();

// ── Global middleware ──────────────────────────────────────────────────────────
app.use(corsMiddleware);
app.use(express.json());
app.use(requestIdMiddleware);

// ── Health check ───────────────────────────────────────────────────────────────
app.get('/api/health', async (req: Request, res: Response) => {
  try {
    const dbConnected = await isDatabaseConnected();
    const [recordCount, lastSync] = dbConnected
      ? await Promise.all([SatelliteService.getTotalCount(), IngestionLogService.getLatestSync()])
      : [0, null];

    res.json({
      status: dbConnected ? 'healthy' : 'degraded',
      lastSyncAt: lastSync?.completed_at ?? null,
      recordCount,
      dbConnected,
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
      formatErrorResponse(ERROR_CODES.INTERNAL_ERROR, 'Health check failed', HTTP_STATUS.INTERNAL_SERVER_ERROR, req.id),
    );
  }
});

// ── Versioned API routes ───────────────────────────────────────────────────────
app.use('/api', apiRouter);

// ── 404 handler ───────────────────────────────────────────────────────────────
app.use((req: Request, res: Response) => {
  res.status(HTTP_STATUS.NOT_FOUND).json(
    formatErrorResponse(ERROR_CODES.NOT_FOUND, `Route ${req.method} ${req.path} not found`, HTTP_STATUS.NOT_FOUND, req.id),
  );
});

// ── Global error handler ───────────────────────────────────────────────────────
app.use((err: unknown, req: Request, res: Response, _next: NextFunction) => {
  logger.error({ err, requestId: req.id }, 'Unhandled error');
  res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json(
    formatErrorResponse(
      ERROR_CODES.INTERNAL_ERROR,
      err instanceof Error ? err.message : 'Internal server error',
      HTTP_STATUS.INTERNAL_SERVER_ERROR,
      req.id,
    ),
  );
});

async function connectWithRetry(maxAttempts = 10, delayMs = 2000): Promise<void> {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await initializeDatabase();
      logger.info('Database ready');
      return;
    } catch (err: any) {
      const msg = err?.message ?? String(err);
      if (attempt === maxAttempts) {
        logger.error({ err: msg }, 'Could not connect to database after %d attempts — API will run in degraded mode', maxAttempts);
        return;
      }
      logger.warn({ attempt, maxAttempts, reason: msg }, 'DB not ready, retrying in %dms...', delayMs);
      await new Promise((r) => setTimeout(r, delayMs));
    }
  }
}

export async function startServer(): Promise<void> {
  // Start HTTP server immediately so the process stays alive and health checks work
  await new Promise<void>((resolve) => {
    app.listen(ENV.API_PORT, ENV.API_HOST, () => {
      logger.info({ port: ENV.API_PORT }, 'HTTP server listening');
      resolve();
    });
  });

  // Connect to DB in the background — routes will return 500 until ready
  connectWithRetry().catch((err) => logger.error({ err }, 'DB init error'));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startServer().catch((err) => {
    logger.error('Fatal startup error:', err);
    process.exit(1);
  });
}

export default app;
