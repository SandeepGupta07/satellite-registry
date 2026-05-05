/**
 * Seed the database from the on-orbit.csv in the workspace root.
 * Run: pnpm --filter backend run seed
 */
import { readFileSync } from 'fs';
import { resolve } from 'path';
import { Pool, PoolClient } from 'pg';
import pino from 'pino';

const logger = pino({ level: 'info' });

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT || '5432', 10),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD || undefined,
  database: process.env.DB_NAME || 'satellite_registry',
  max: 5,
});

function parseScientific(val: string): number {
  return parseFloat((val || '0').replace(/E/i, 'e')) || 0;
}

function parseCSV(text: string): Record<string, string>[] {
  const lines = text.trim().split('\n');
  const headers = lines[0].split(',').map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(',').map((v) => v.trim());
    const record: Record<string, string> = {};
    headers.forEach((h, i) => { record[h] = values[i] ?? ''; });
    return record;
  });
}

async function upsertRow(client: PoolClient, row: Record<string, string>): Promise<'insert' | 'update' | 'skip'> {
  const norad = parseInt(row.NORAD_CAT_ID, 10);
  const epoch = new Date(row.EPOCH);
  if (isNaN(norad) || isNaN(epoch.getTime())) return 'skip';

  const orbital = {
    mean_motion:      parseFloat(row.MEAN_MOTION) || 0,
    eccentricity:     parseFloat(row.ECCENTRICITY) || 0,
    inclination:      parseFloat(row.INCLINATION) || 0,
    ra_of_asc_node:   parseFloat(row.RA_OF_ASC_NODE) || 0,
    arg_of_pericenter:parseFloat(row.ARG_OF_PERICENTER) || 0,
    mean_anomaly:     parseFloat(row.MEAN_ANOMALY) || 0,
    bstar:            parseScientific(row.BSTAR),
    mean_motion_dot:  parseScientific(row.MEAN_MOTION_DOT),
    mean_motion_ddot: parseScientific(row.MEAN_MOTION_DDOT),
  };

  const cls = ['U', 'C', 'S'].includes(row.CLASSIFICATION_TYPE?.trim()) ? row.CLASSIFICATION_TYPE.trim() : 'U';

  // Use a savepoint so one bad row doesn't abort the batch transaction
  await client.query('SAVEPOINT sp');
  try {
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
         last_synced_at      = NOW(),
         version             = satellites.version + 1,
         updated_at          = NOW()
       RETURNING (xmax = 0) AS is_insert`,
      [
        norad,
        (row.OBJECT_ID || '').trim(),
        (row.OBJECT_NAME || 'UNKNOWN').trim(),
        epoch.toISOString(),
        JSON.stringify(orbital),
        parseInt(row.EPHEMERIS_TYPE || '0', 10) || 0,
        cls,
        parseInt(row.ELEMENT_SET_NO || '999', 10) || 999,
        parseInt(row.REV_AT_EPOCH || '0', 10) || 0,
      ],
    );
    await client.query('RELEASE SAVEPOINT sp');
    return result.rows[0]?.is_insert ? 'insert' : 'update';
  } catch {
    await client.query('ROLLBACK TO SAVEPOINT sp');
    await client.query('RELEASE SAVEPOINT sp');
    return 'skip';
  }
}

async function seed() {
  const csvPath = resolve(process.cwd(), '../../on-orbit.csv');
  logger.info({ path: csvPath }, 'Reading CSV...');

  const text = readFileSync(csvPath, 'utf-8');
  const records = parseCSV(text);
  logger.info({ total: records.length }, 'Parsed records — starting import');

  // Create an ingestion log entry
  const logClient = await pool.connect();
  const logResult = await logClient.query(
    `INSERT INTO ingestion_logs (status, records_processed) VALUES ('PENDING', $1) RETURNING id`,
    [records.length],
  );
  const logId = logResult.rows[0].id as string;
  logClient.release();

  let inserted = 0;
  let updated = 0;
  let skipped = 0;
  const BATCH = 500;

  // Process in separate transactions per batch
  for (let i = 0; i < records.length; i += BATCH) {
    const batch = records.slice(i, i + BATCH);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const row of batch) {
        const result = await upsertRow(client, row);
        if (result === 'insert') inserted++;
        else if (result === 'update') updated++;
        else skipped++;
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      skipped += batch.length;
      logger.warn({ err, batchStart: i }, 'Batch rolled back');
    } finally {
      client.release();
    }

    const processed = Math.min(i + BATCH, records.length);
    logger.info({ processed, total: records.length, inserted, updated, skipped }, 'Progress');
  }

  // Update ingestion log
  const finalClient = await pool.connect();
  await finalClient.query(
    `UPDATE ingestion_logs
     SET status = 'SUCCESS', completed_at = NOW(),
         records_inserted = $2, records_updated = $3
     WHERE id = $1`,
    [logId, inserted, updated],
  );
  finalClient.release();

  await pool.end();
  logger.info({ inserted, updated, skipped, total: inserted + updated + skipped }, 'Seed complete ✓');
}

seed().catch((err) => {
  logger.error(err);
  process.exit(1);
});
