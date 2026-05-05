import pino from 'pino';
import { startScheduler } from './scheduler.js';
import { runIngestion } from './services/ingestion.service.js';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

export async function startWorker(): Promise<void> {
  logger.info('Worker starting...');

  // If RUN_IMMEDIATELY=true, run ingestion once on startup (useful for dev/testing)
  if (process.env.RUN_IMMEDIATELY === 'true') {
    logger.info('RUN_IMMEDIATELY=true — running ingestion now');
    await runIngestion();
  }

  startScheduler();
  logger.info('Worker ready');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  startWorker().catch((err) => {
    logger.error('Fatal worker error:', err);
    process.exit(1);
  });
}
