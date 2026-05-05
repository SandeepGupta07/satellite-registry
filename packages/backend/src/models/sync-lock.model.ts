import type { SyncLock } from '@satellite-registry/shared';
import { query } from '../database/client.js';

function rowToLock(row: Record<string, unknown>): SyncLock {
  return {
    id: row.id as string,
    lock_name: row.lock_name as string,
    acquired_at: new Date(row.acquired_at as string),
    expires_at: new Date(row.expires_at as string),
    worker_id: row.worker_id as string,
  };
}

export async function acquireLock(
  lockName: string,
  workerId: string,
  ttlMs: number,
): Promise<SyncLock | null> {
  // Remove expired locks first
  await query(`DELETE FROM sync_locks WHERE expires_at < NOW()`);

  try {
    const result = await query(
      `INSERT INTO sync_locks (lock_name, worker_id, expires_at)
       VALUES ($1, $2, NOW() + ($3 || ' milliseconds')::INTERVAL)
       RETURNING *`,
      [lockName, workerId, ttlMs],
    );
    return rowToLock(result.rows[0]);
  } catch {
    // Unique constraint violation: lock already held
    return null;
  }
}

export async function releaseLock(lockName: string, workerId: string): Promise<void> {
  await query(
    `DELETE FROM sync_locks WHERE lock_name = $1 AND worker_id = $2`,
    [lockName, workerId],
  );
}

export async function getLock(lockName: string): Promise<SyncLock | null> {
  const result = await query(
    `SELECT * FROM sync_locks WHERE lock_name = $1 AND expires_at > NOW()`,
    [lockName],
  );
  return result.rows.length ? rowToLock(result.rows[0]) : null;
}
