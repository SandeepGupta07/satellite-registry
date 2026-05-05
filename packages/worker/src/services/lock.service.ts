import { Pool } from 'pg';
import pino from 'pino';
import { generateWorkerId } from '@satellite-registry/shared';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'satellite_registry',
      max: 5,
    });
  }
  return pool;
}

export const WORKER_ID = generateWorkerId();
const LOCK_NAME = process.env.SYNC_LOCK_NAME || 'ingestion_24h';
const LOCK_TTL_MS = parseInt(process.env.SYNC_LOCK_TIMEOUT_MS || String(25 * 60 * 60 * 1000), 10);

export async function acquireLock(): Promise<boolean> {
  const db = getPool();
  const client = await db.connect();
  try {
    // Clean up expired locks
    await client.query(`DELETE FROM sync_locks WHERE expires_at < NOW()`);

    const result = await client.query(
      `INSERT INTO sync_locks (lock_name, worker_id, expires_at)
       VALUES ($1, $2, NOW() + ($3 || ' milliseconds')::INTERVAL)
       ON CONFLICT (lock_name) DO NOTHING
       RETURNING id`,
      [LOCK_NAME, WORKER_ID, LOCK_TTL_MS],
    );

    const acquired = result.rowCount !== null && result.rowCount > 0;
    logger.info({ acquired, workerId: WORKER_ID, lockName: LOCK_NAME }, 'Lock acquisition attempt');
    return acquired;
  } finally {
    client.release();
  }
}

export async function releaseLock(): Promise<void> {
  const db = getPool();
  await db.query(`DELETE FROM sync_locks WHERE lock_name = $1 AND worker_id = $2`, [LOCK_NAME, WORKER_ID]);
  logger.info({ workerId: WORKER_ID }, 'Lock released');
}
