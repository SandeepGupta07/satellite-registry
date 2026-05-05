import { Pool } from 'pg';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fileURLToPath } from 'url';
import pino from 'pino';

const __dirname = join(fileURLToPath(import.meta.url), '..');
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

export async function initializeDatabase(): Promise<void> {
  const pool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    user: process.env.DB_USER || 'postgres',
    // Empty string = use OS peer auth (Homebrew postgres default)
    password: process.env.DB_PASSWORD || undefined,
    database: process.env.DB_NAME || 'satellite_registry',
  });

  try {
    const client = await pool.connect();
    try {
      const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
      await client.query(schema);
      logger.info('Database schema initialized');
    } finally {
      client.release();
    }
  } finally {
    await pool.end();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  initializeDatabase().catch((err) => {
    logger.error({ err, message: err?.message, code: err?.code }, 'Failed to initialize database');
    process.exit(1);
  });
}
