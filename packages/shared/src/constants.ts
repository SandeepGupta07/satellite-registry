// Environment variables with defaults
export const ENV = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  LOG_LEVEL: process.env.LOG_LEVEL || 'info',
  
  // Database
  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: parseInt(process.env.DB_PORT || '5432', 10),
  DB_USER: process.env.DB_USER || 'postgres',
  DB_PASSWORD: process.env.DB_PASSWORD || 'postgres',
  DB_NAME: process.env.DB_NAME || 'satellite_registry',
  DB_MAX_CONNECTIONS: parseInt(process.env.DB_MAX_CONNECTIONS || '20', 10),
  
  // API
  API_PORT: parseInt(process.env.API_PORT || '3001', 10),
  API_HOST: process.env.API_HOST || '0.0.0.0',
  
  // Frontend
  FRONTEND_PORT: parseInt(process.env.FRONTEND_PORT || '3000', 10),
  
  // Worker
  WORKER_SYNC_SCHEDULE: process.env.WORKER_SYNC_SCHEDULE || '0 0 * * *', // 12 AM UTC daily
  SYNC_LOCK_TIMEOUT_MS: 25 * 60 * 60 * 1000, // 25 hours
  SYNC_LOCK_NAME: 'ingestion_24h',
  
  // Celestrak
  CELESTRAK_API_URL: process.env.CELESTRAK_API_URL || 'https://celestrak.org/API/active/satellite/JSON',
  CELESTRAK_TIMEOUT_MS: 30000,
  CELESTRAK_RETRY_ATTEMPTS: 3,
  CELESTRAK_RETRY_DELAY_MS: 5000,
  
  // Feature flags
  ENABLE_EVENT_DRIVEN: process.env.ENABLE_EVENT_DRIVEN === 'true' || false,
};

// HTTP status codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
};

// Error codes for consistent error handling
export const ERROR_CODES = {
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  NOT_FOUND: 'NOT_FOUND',
  DUPLICATE_RECORD: 'DUPLICATE_RECORD',
  DB_ERROR: 'DB_ERROR',
  EXTERNAL_API_ERROR: 'EXTERNAL_API_ERROR',
  AUTH_ERROR: 'AUTH_ERROR',
  INTERNAL_ERROR: 'INTERNAL_ERROR',
  LOCK_ACQUISITION_FAILED: 'LOCK_ACQUISITION_FAILED',
  SYNC_IN_PROGRESS: 'SYNC_IN_PROGRESS',
};

// Classification levels
export const CLASSIFICATION_TYPES = {
  UNCLASSIFIED: 'U',
  CLASSIFIED: 'C',
  SECRET: 'S',
} as const;

// Pagination defaults and limits
export const PAGINATION = {
  DEFAULT_PAGE: 1,
  DEFAULT_PAGE_SIZE: 50,
  MAX_PAGE_SIZE: 500,
  MIN_PAGE_SIZE: 1,
};

// Ingestion status
export const INGESTION_STATUS = {
  PENDING: 'PENDING',
  SUCCESS: 'SUCCESS',
  FAILED: 'FAILED',
} as const;

// Database query timeout (ms)
export const DB_QUERY_TIMEOUT_MS = 30000;
