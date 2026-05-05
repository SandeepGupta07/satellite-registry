import { z } from 'zod';
import type { Satellite, OrbitalParameters } from './types.js';

// Orbital parameters validation
export const OrbitalParametersSchema = z.object({
  mean_motion: z.number().positive('mean_motion must be positive'),
  eccentricity: z.number().min(0).max(1, 'eccentricity must be 0-1'),
  inclination: z.number().min(0).max(180, 'inclination must be 0-180'),
  ra_of_asc_node: z.number().min(0).max(360, 'ra_of_asc_node must be 0-360'),
  arg_of_pericenter: z.number().min(0).max(360, 'arg_of_pericenter must be 0-360'),
  mean_anomaly: z.number().min(0).max(360, 'mean_anomaly must be 0-360'),
  bstar: z.number(),
  mean_motion_dot: z.number(),
  mean_motion_ddot: z.number(),
}) satisfies z.ZodType<OrbitalParameters>;

// Satellite creation/update validation (for manual injection)
export const CreateSatelliteSchema = z.object({
  norad_cat_id: z.number().int().positive('norad_cat_id must be a positive integer'),
  object_id: z.string().min(1, 'object_id is required'),
  object_name: z.string().min(1, 'object_name is required'),
  epoch: z.string().datetime('epoch must be ISO 8601 format'),
  orbital_params: OrbitalParametersSchema,
  classification_type: z.enum(['U', 'C', 'S']).default('U'),
  ephemeris_type: z.number().int().default(0),
  element_set_no: z.number().int().default(999),
  rev_at_epoch: z.number().int().nonnegative(),
});

export type CreateSatelliteInput = z.infer<typeof CreateSatelliteSchema>;

// Query parameters validation
export const SatelliteSearchSchema = z.object({
  page: z.string().transform(Number).pipe(z.number().int().positive()).default('1'),
  pageSize: z.string().transform(Number).pipe(z.number().int().positive().max(500)).default('50'),
  sortBy: z.enum(['object_name', 'epoch', 'inclination', 'mean_motion']).default('object_name'),
  sortOrder: z.enum(['ASC', 'DESC']).default('ASC'),
  search: z.string().optional(),
  classificationFilter: z.enum(['U', 'C', 'S']).optional(),
});

export type SatelliteSearchParams = z.infer<typeof SatelliteSearchSchema>;

// Advanced filter schema
export const AdvancedFilterSchema = z.object({
  page: z.string().transform(Number).pipe(z.number().int().positive()).default('1'),
  pageSize: z.string().transform(Number).pipe(z.number().int().positive().max(500)).default('50'),
  inclinationMin: z.string().transform(Number).pipe(z.number().min(0).max(180)).optional(),
  inclinationMax: z.string().transform(Number).pipe(z.number().min(0).max(180)).optional(),
  meanMotionMin: z.string().transform(Number).pipe(z.number().positive()).optional(),
  meanMotionMax: z.string().transform(Number).pipe(z.number().positive()).optional(),
  epochAfter: z.string().datetime().optional(),
  epochBefore: z.string().datetime().optional(),
});

export type AdvancedFilterParams = z.infer<typeof AdvancedFilterSchema>;

// Error response schema
export const ErrorResponseSchema = z.object({
  error: z.string(),
  message: z.string(),
  statusCode: z.number().int(),
  timestamp: z.string().datetime(),
  requestId: z.string().optional(),
});
