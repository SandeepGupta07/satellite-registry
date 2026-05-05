import { Pool, PoolClient } from 'pg';
import pino from 'pino';
import { fetchActiveSatellites } from './celestrak.service.js';
import { acquireLock, releaseLock, WORKER_ID } from './lock.service.js';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const BATCH_SIZE = 500;

let pool: Pool | null = null;

function getPool(): Pool {
  if (!pool) {
    pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432', 10),
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      database: process.env.DB_NAME || 'satellite_registry',
      max: 10,
    });
  }
  return pool;
}

async function createLog(client: PoolClient): Promise<string> {
  const result = await client.query(
    `INSERT INTO ingestion_logs (status) VALUES ('PENDING') RETURNING id`,
  );
  return result.rows[0].id as string;
}

async function updateLog(
  client: PoolClient,
  id: string,
  status: 'SUCCESS' | 'FAILED',
  processed: number,
  inserted: number,
  updated: number,
  errorMessage?: string,
): Promise<void> {
  await client.query(
    `UPDATE ingestion_logs
     SET status = $2, completed_at = NOW(),
         records_processed = $3, records_inserted = $4,
         records_updated = $5, error_message = $6
     WHERE id = $1`,
    [id, status, processed, inserted, updated, errorMessage ?? null],
  );
}

async function upsertBatch(
  client: PoolClient,
  batch: Awaited<ReturnType<typeof fetchActiveSatellites>>,
): Promise<{ inserted: number; updated: number }> {
  let inserted = 0;
  let updated = 0;

  for (const rec of batch) {
    const result = await client.query(
      `INSERT INTO satellites
         (norad_cat_id, object_id, object_name, epoch, orbital_params,
          ephemeris_type, classification_type, element_set_no, rev_at_epoch,
          source, last_synced_at, version)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'CELESTRAK',NOW(),1)
       ON CONFLICT (norad_cat_id) DO UPDATE SET
         object_name         = EXCLUDED.object_name,
         epoch               = EXCLUDED.epoch,
         orbital_params      = EXCLUDED.orbital_params,
         ephemeris_type      = EXCLUDED.ephemeris_type,
         classification_type = EXCLUDED.classification_type,
         element_set_no      = EXCLUDED.element_set_no,
         rev_at_epoch        = EXCLUDED.rev_at_epoch,
         last_synced_at      = NOW(),
         version             = satellites.version + 1,
         updated_at          = NOW()
       WHERE satellites.epoch < EXCLUDED.epoch
          OR satellites.last_synced_at < NOW() - INTERVAL '23 hours'
       RETURNING (xmax = 0) AS is_insert`,
      [
        rec.norad_cat_id,
        rec.object_id,
        rec.object_name,
        rec.epoch.toISOString(),
        JSON.stringify(rec.orbital_params),
        rec.ephemeris_type,
        rec.classification_type,
        rec.element_set_no,
        rec.rev_at_epoch,
      ],
    );

    if (result.rows.length > 0) {
      if (result.rows[0].is_insert) inserted++;
      else updated++;
    }
  }

  return { inserted, updated };
}

export async function runIngestion(): Promise<void> {
  logger.info({ workerId: WORKER_ID }, 'Ingestion triggered');

  const lockAcquired = await acquireLock();
  if (!lockAcquired) {
    logger.warn('Another worker holds the sync lock — skipping this run');
    return;
  }

  const db = getPool();
  const client = await db.connect();
  let logId: string | null = null;
  let totalInserted = 0;
  let totalUpdated = 0;

  try {
    await client.query('BEGIN');
    logId = await createLog(client);
    await client.query('COMMIT');

    // Fetch outside transaction to avoid long-running TX during network I/O
    const records = await fetchActiveSatellites();
    logger.info({ count: records.length }, 'Fetched satellite records');

    // Process in batches, each in its own transaction
    for (let i = 0; i < records.length; i += BATCH_SIZE) {
      const batch = records.slice(i, i + BATCH_SIZE);
      const batchClient = await db.connect();
      try {
        await batchClient.query('BEGIN');
        const { inserted, updated } = await upsertBatch(batchClient, batch);
        await batchClient.query('COMMIT');
        totalInserted += inserted;
        totalUpdated += updated;
        logger.info({ batchStart: i, batchSize: batch.length, inserted, updated }, 'Batch upserted');
      } catch (batchErr) {
        await batchClient.query('ROLLBACK');
        logger.error({ err: batchErr, batchStart: i }, 'Batch failed — rolling back batch, continuing');
      } finally {
        batchClient.release();
      }
    }

    // Mark log as success
    const finalClient = await db.connect();
    try {
      await finalClient.query('BEGIN');
      await updateLog(finalClient, logId!, 'SUCCESS', records.length, totalInserted, totalUpdated);
      await finalClient.query('COMMIT');
    } finally {
      finalClient.release();
    }

    logger.info({ totalInserted, totalUpdated, total: records.length }, 'Ingestion completed successfully');
  } catch (err) {
    logger.error({ err }, 'Ingestion failed');

    if (logId) {
      const errClient = await db.connect();
      try {
        await errClient.query('BEGIN');
        await updateLog(errClient, logId, 'FAILED', 0, 0, 0, String(err));
        await errClient.query('COMMIT');
      } catch (logErr) {
        logger.error({ logErr }, 'Failed to write error to ingestion_logs');
      } finally {
        errClient.release();
      }
    }
  } finally {
    client.release();
    await releaseLock();
  }
}
