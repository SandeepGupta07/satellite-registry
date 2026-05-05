import type { IngestionLog } from '@satellite-registry/shared';
import { query } from '../database/client.js';

function rowToLog(row: Record<string, unknown>): IngestionLog {
  return {
    id: row.id as string,
    started_at: new Date(row.started_at as string),
    completed_at: row.completed_at ? new Date(row.completed_at as string) : null,
    status: row.status as IngestionLog['status'],
    records_processed: row.records_processed as number,
    records_inserted: row.records_inserted as number,
    records_updated: row.records_updated as number,
    error_message: row.error_message as string | null,
    created_at: new Date(row.created_at as string),
  };
}

export async function createLog(): Promise<IngestionLog> {
  const result = await query(
    `INSERT INTO ingestion_logs (status) VALUES ('PENDING') RETURNING *`,
  );
  return rowToLog(result.rows[0]);
}

export async function updateLog(
  id: string,
  patch: {
    status: 'SUCCESS' | 'FAILED';
    records_processed: number;
    records_inserted: number;
    records_updated: number;
    error_message?: string;
  },
): Promise<IngestionLog> {
  const result = await query(
    `UPDATE ingestion_logs
     SET status = $2, completed_at = NOW(),
         records_processed = $3, records_inserted = $4,
         records_updated = $5, error_message = $6
     WHERE id = $1
     RETURNING *`,
    [id, patch.status, patch.records_processed, patch.records_inserted, patch.records_updated, patch.error_message ?? null],
  );
  return rowToLog(result.rows[0]);
}

export async function findLogs(
  page: number,
  pageSize: number,
  status?: string,
): Promise<{ rows: IngestionLog[]; total: number }> {
  const offset = (page - 1) * pageSize;
  const conditions: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (status) {
    conditions.push(`status = $${idx++}`);
    values.push(status);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [dataResult, countResult] = await Promise.all([
    query(
      `SELECT * FROM ingestion_logs ${where} ORDER BY started_at DESC LIMIT $${idx} OFFSET $${idx + 1}`,
      [...values, pageSize, offset],
    ),
    query(`SELECT COUNT(*)::int AS total FROM ingestion_logs ${where}`, values),
  ]);

  return {
    rows: dataResult.rows.map(rowToLog),
    total: countResult.rows[0].total,
  };
}

export async function getLatestSuccessful(): Promise<IngestionLog | null> {
  const result = await query(
    `SELECT * FROM ingestion_logs WHERE status = 'SUCCESS' ORDER BY completed_at DESC LIMIT 1`,
  );
  return result.rows.length ? rowToLog(result.rows[0]) : null;
}
