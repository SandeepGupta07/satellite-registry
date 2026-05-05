import { Router } from 'express';
import satellitesRouter from './satellites.routes.js';
import ingestionLogsRouter from './ingestion-logs.routes.js';

const router = Router();

router.use('/satellites', satellitesRouter);
router.use('/ingestion-logs', ingestionLogsRouter);

export default router;
