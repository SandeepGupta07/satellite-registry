import cron from 'node-cron';
import pino from 'pino';
import { runIngestion } from './services/ingestion.service.js';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

// Default: 12:00 AM UTC daily. Overridable for testing.
const SCHEDULE = process.env.WORKER_SYNC_SCHEDULE || '0 0 * * *';

export function startScheduler(): void {
  if (!cron.validate(SCHEDULE)) {
    throw new Error(`Invalid cron schedule: "${SCHEDULE}"`);
  }

  logger.info({ schedule: SCHEDULE }, 'Cron scheduler starting');

  cron.schedule(SCHEDULE, async () => {
    logger.info('Cron fired — starting ingestion run');
    try {
      await runIngestion();
    } catch (err) {
      logger.error({ err }, 'Unhandled error in scheduled ingestion');
    }
  }, {
    timezone: 'UTC',
  });

  logger.info('Scheduler active. Next run: next midnight UTC');
}
