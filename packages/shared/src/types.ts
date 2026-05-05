// Satellite orbital parameters
export interface OrbitalParameters {
  mean_motion: number; // revolutions per day
  eccentricity: number; // 0-1, orbital shape
  inclination: number; // degrees, 0-180
  ra_of_asc_node: number; // right ascension of ascending node, degrees
  arg_of_pericenter: number; // argument of pericenter, degrees
  mean_anomaly: number; // mean anomaly, degrees
  bstar: number; // ballistic coefficient
  mean_motion_dot: number; // first derivative of mean motion
  mean_motion_ddot: number; // second derivative of mean motion
}

// Core satellite record
export interface Satellite {
  id: string; // UUID
  norad_cat_id: number; // UNIQUE - primary key from Celestrak
  object_id: string; // UNIQUE - international designation (e.g., "1958-002B")
  object_name: string;
  epoch: Date; // time of orbital elements
  orbital_params: OrbitalParameters;
  ephemeris_type: number;
  classification_type: 'U' | 'C' | 'S'; // Unclassified, Classified, Secret
  element_set_no: number;
  rev_at_epoch: number; // revolutions at epoch
  source: 'CELESTRAK' | 'MANUAL'; // data origin
  last_synced_at: Date; // when this record was last updated from source
  version: number; // optimistic locking
  created_at: Date;
  updated_at: Date;
}

// API response for paginated results
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

// Ingestion log for audit trail
export interface IngestionLog {
  id: string;
  started_at: Date;
  completed_at: Date | null;
  status: 'PENDING' | 'SUCCESS' | 'FAILED';
  records_processed: number;
  records_inserted: number;
  records_updated: number;
  error_message: string | null;
  created_at: Date;
}

// Health check response
export interface HealthResponse {
  status: 'healthy' | 'degraded' | 'unhealthy';
  lastSyncAt: Date | null;
  recordCount: number;
  dbConnected: boolean;
  timestamp: Date;
}

// Sync lock for distributed scheduling
export interface SyncLock {
  id: string;
  lock_name: string;
  acquired_at: Date;
  expires_at: Date;
  worker_id: string;
}
