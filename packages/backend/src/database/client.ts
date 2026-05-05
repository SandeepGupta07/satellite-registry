import { Pool, PoolClient, QueryResult } from 'pg';
import pino from 'pino';
import { ENV, DB_QUERY_TIMEOUT_MS } from '@satellite-registry/shared';

const logger = pino({ level: ENV.LOG_LEVEL });

let pool: Pool | null = null;

/**
 * Get or create database connection pool
 */
export function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      host: ENV.DB_HOST,
      port: ENV.DB_PORT,
      user: ENV.DB_USER,
      // Empty string falls back to undefined so pg uses OS peer auth (Homebrew default)
      password: ENV.DB_PASSWORD || undefined,
      database: ENV.DB_NAME,
      max: ENV.DB_MAX_CONNECTIONS,
      idleTimeoutMillis: 30000,
      connectionTimeoutMillis: 10000,
    });

    pool.on('error', (error) => {
      logger.error('Unexpected error in pool:', error);
    });

    logger.info('Database pool initialized', {
      host: ENV.DB_HOST,
      port: ENV.DB_PORT,
      database: ENV.DB_NAME,
      maxConnections: ENV.DB_MAX_CONNECTIONS,
    });
  }

  return pool;
}

/**
 * Execute a query with timeout
 */
export async function query(
  text: string,
  values?: unknown[],
): Promise<QueryResult> {
  const client = await getPool().connect();
  try {
    logger.debug({ query: text, values }, 'Executing query');

    // Set statement timeout
    await client.query(`SET statement_timeout = ${DB_QUERY_TIMEOUT_MS}`);

    const result = await client.query(text, values);
    return result;
  } catch (error) {
    logger.error({ query: text, values, error }, 'Query failed');
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Execute a transaction
 */
export async function transaction<T>(
  callback: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    logger.debug('Transaction started');

    const result = await callback(client);

    await client.query('COMMIT');
    logger.debug('Transaction committed');

    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    logger.error('Transaction rolled back:', error);
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Close database pool
 */
export async function closePool(): Promise<void> {
  if (pool) {
    await pool.end();
    pool = null;
    logger.info('Database pool closed');
  }
}

/**
 * Check if database is connected
 */
export async function isDatabaseConnected(): Promise<boolean> {
  try {
    const result = await query('SELECT 1');
    return !!result.rows.length;
  } catch {
    return false;
  }
}
