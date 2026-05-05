import { PoolClient } from 'pg';
import type { Satellite } from '@satellite-registry/shared';
import type { CreateSatelliteInput, SatelliteSearchParams, AdvancedFilterParams } from '@satellite-registry/shared';
import { getPool, query, transaction } from '../database/client.js';

export interface SatelliteRow extends Omit<Satellite, 'epoch' | 'last_synced_at' | 'created_at' | 'updated_at'> {
  epoch: string;
  last_synced_at: string;
  created_at: string;
  updated_at: string;
}

export interface FindAllResult {
  rows: Satellite[];
  total: number;
}

function rowToSatellite(row: Record<string, unknown>): Satellite {
  return {
    id: row.id as string,
    norad_cat_id: row.norad_cat_id as number,
    object_id: row.object_id as string,
    object_name: row.object_name as string,
    epoch: new Date(row.epoch as string),
    orbital_params: typeof row.orbital_params === 'string'
      ? JSON.parse(row.orbital_params)
      : row.orbital_params as Satellite['orbital_params'],
    ephemeris_type: row.ephemeris_type as number,
    classification_type: row.classification_type as Satellite['classification_type'],
    element_set_no: row.element_set_no as number,
    rev_at_epoch: row.rev_at_epoch as number,
    source: row.source as Satellite['source'],
    last_synced_at: new Date(row.last_synced_at as string),
    version: row.version as number,
    created_at: new Date(row.created_at as string),
    updated_at: new Date(row.updated_at as string),
  };
}

export async function findAll(params: SatelliteSearchParams): Promise<FindAllResult> {
  const { page, pageSize, search, sortBy, sortOrder, classificationFilter } = params;
  const offset = (page - 1) * pageSize;

  const conditions: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (search) {
    conditions.push(`(
      to_tsvector('english', object_name || ' ' || object_id) @@ plainto_tsquery('english', $${idx})
      OR object_name ILIKE $${idx + 1}
      OR object_id ILIKE $${idx + 1}
    )`);
    values.push(search, `%${search}%`);
    idx += 2;
  }

  if (classificationFilter) {
    conditions.push(`classification_type = $${idx}`);
    values.push(classificationFilter);
    idx++;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  // Map sortBy field to actual column
  const sortColumn = sortBy === 'inclination' || sortBy === 'mean_motion'
    ? `(orbital_params->>'${sortBy}')::numeric`
    : sortBy;

  const dataValues = [...values, pageSize, offset];
  const countValues = [...values];

  const [dataResult, countResult] = await Promise.all([
    query(
      `SELECT * FROM satellites ${where} ORDER BY ${sortColumn} ${sortOrder} LIMIT $${idx} OFFSET $${idx + 1}`,
      dataValues,
    ),
    query(`SELECT COUNT(*)::int AS total FROM satellites ${where}`, countValues),
  ]);

  return {
    rows: dataResult.rows.map(rowToSatellite),
    total: countResult.rows[0].total,
  };
}

export async function findById(id: string): Promise<Satellite | null> {
  const result = await query('SELECT * FROM satellites WHERE id = $1', [id]);
  return result.rows.length ? rowToSatellite(result.rows[0]) : null;
}

export async function findByNoradId(noradCatId: number): Promise<Satellite | null> {
  const result = await query('SELECT * FROM satellites WHERE norad_cat_id = $1', [noradCatId]);
  return result.rows.length ? rowToSatellite(result.rows[0]) : null;
}

export async function findAdvanced(params: AdvancedFilterParams): Promise<FindAllResult> {
  const { page, pageSize, inclinationMin, inclinationMax, meanMotionMin, meanMotionMax, epochAfter, epochBefore } = params;
  const offset = (page - 1) * pageSize;

  const conditions: string[] = [];
  const values: unknown[] = [];
  let idx = 1;

  if (inclinationMin !== undefined) {
    conditions.push(`(orbital_params->>'inclination')::numeric >= $${idx++}`);
    values.push(inclinationMin);
  }
  if (inclinationMax !== undefined) {
    conditions.push(`(orbital_params->>'inclination')::numeric <= $${idx++}`);
    values.push(inclinationMax);
  }
  if (meanMotionMin !== undefined) {
    conditions.push(`(orbital_params->>'mean_motion')::numeric >= $${idx++}`);
    values.push(meanMotionMin);
  }
  if (meanMotionMax !== undefined) {
    conditions.push(`(orbital_params->>'mean_motion')::numeric <= $${idx++}`);
    values.push(meanMotionMax);
  }
  if (epochAfter) {
    conditions.push(`epoch >= $${idx++}`);
    values.push(epochAfter);
  }
  if (epochBefore) {
    conditions.push(`epoch <= $${idx++}`);
    values.push(epochBefore);
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const dataValues = [...values, pageSize, offset];

  const [dataResult, countResult] = await Promise.all([
    query(`SELECT * FROM satellites ${where} ORDER BY updated_at DESC LIMIT $${idx} OFFSET $${idx + 1}`, dataValues),
    query(`SELECT COUNT(*)::int AS total FROM satellites ${where}`, values),
  ]);

  return {
    rows: dataResult.rows.map(rowToSatellite),
    total: countResult.rows[0].total,
  };
}

export async function create(input: CreateSatelliteInput): Promise<Satellite> {
  return transaction(async (client: PoolClient) => {
    const result = await client.query(
      `INSERT INTO satellites
        (norad_cat_id, object_id, object_name, epoch, orbital_params,
         ephemeris_type, classification_type, element_set_no, rev_at_epoch,
         source, last_synced_at, version)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'MANUAL',NOW(),1)
       RETURNING *`,
      [
        input.norad_cat_id,
        input.object_id,
        input.object_name,
        input.epoch,
        JSON.stringify(input.orbital_params),
        input.ephemeris_type,
        input.classification_type,
        input.element_set_no,
        input.rev_at_epoch,
      ],
    );

    const satellite = rowToSatellite(result.rows[0]);

    await client.query(
      `INSERT INTO satellite_events (satellite_id, event_type, previous_state, new_state, change_reason)
       VALUES ($1, 'CREATED', NULL, $2, 'Manual injection via API')`,
      [satellite.id, JSON.stringify(satellite)],
    );

    return satellite;
  });
}

export interface UpsertInput {
  norad_cat_id: number;
  object_id: string;
  object_name: string;
  epoch: Date;
  orbital_params: Satellite['orbital_params'];
  ephemeris_type: number;
  classification_type: 'U' | 'C' | 'S';
  element_set_no: number;
  rev_at_epoch: number;
}

export async function upsertBatch(
  records: UpsertInput[],
  client: PoolClient,
): Promise<{ inserted: number; updated: number }> {
  let inserted = 0;
  let updated = 0;

  for (const rec of records) {
    const result = await client.query(
      `INSERT INTO satellites
         (norad_cat_id, object_id, object_name, epoch, orbital_params,
          ephemeris_type, classification_type, element_set_no, rev_at_epoch,
          source, last_synced_at, version)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'CELESTRAK',NOW(),1)
       ON CONFLICT (norad_cat_id) DO UPDATE SET
         object_name       = EXCLUDED.object_name,
         epoch             = EXCLUDED.epoch,
         orbital_params    = EXCLUDED.orbital_params,
         ephemeris_type    = EXCLUDED.ephemeris_type,
         classification_type = EXCLUDED.classification_type,
         element_set_no    = EXCLUDED.element_set_no,
         rev_at_epoch      = EXCLUDED.rev_at_epoch,
         last_synced_at    = NOW(),
         version           = satellites.version + 1,
         updated_at        = NOW()
       WHERE satellites.epoch < EXCLUDED.epoch OR satellites.last_synced_at < NOW() - INTERVAL '23 hours'
       RETURNING (xmax = 0) AS is_insert`,
      [
        rec.norad_cat_id,
        rec.object_id,
        rec.object_name,
        rec.epoch,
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

export async function getTotalCount(): Promise<number> {
  const result = await query('SELECT COUNT(*)::int AS total FROM satellites');
  return result.rows[0].total;
}
