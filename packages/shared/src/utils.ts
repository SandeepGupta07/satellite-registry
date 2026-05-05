import { randomUUID } from 'crypto';

/**
 * Generate a unique request ID for tracing
 */
export function generateRequestId(): string {
  return randomUUID();
}

/**
 * Generate a unique worker ID for lock acquisition
 */
export function generateWorkerId(): string {
  return `${process.env.HOSTNAME || 'worker'}-${randomUUID().slice(0, 8)}`;
}

/**
 * Format error response
 */
export function formatErrorResponse(
  error: string,
  message: string,
  statusCode: number,
  requestId?: string,
) {
  return {
    error,
    message,
    statusCode,
    timestamp: new Date().toISOString(),
    requestId: requestId || generateRequestId(),
  };
}

/**
 * Parse CSV data string
 */
export function parseCSV(data: string): Record<string, string>[] {
  const lines = data.trim().split('\n');
  if (lines.length === 0) return [];

  const headers = lines[0].split(',').map((h) => h.trim());
  const records: Record<string, string>[] = [];

  for (let i = 1; i < lines.length; i++) {
    const values = lines[i].split(',').map((v) => v.trim());
    const record: Record<string, string> = {};

    for (let j = 0; j < headers.length; j++) {
      record[headers[j]] = values[j] || '';
    }

    records.push(record);
  }

  return records;
}

/**
 * Convert CSV record to orbital parameters
 */
export function csvToOrbitalParams(record: Record<string, string>) {
  const parseScientificNotation = (val: string): number => {
    return parseFloat(val.replace('E', 'e'));
  };

  return {
    mean_motion: parseFloat(record.MEAN_MOTION),
    eccentricity: parseFloat(record.ECCENTRICITY),
    inclination: parseFloat(record.INCLINATION),
    ra_of_asc_node: parseFloat(record.RA_OF_ASC_NODE),
    arg_of_pericenter: parseFloat(record.ARG_OF_PERICENTER),
    mean_anomaly: parseFloat(record.MEAN_ANOMALY),
    bstar: parseScientificNotation(record.BSTAR),
    mean_motion_dot: parseScientificNotation(record.MEAN_MOTION_DOT),
    mean_motion_ddot: parseScientificNotation(record.MEAN_MOTION_DDOT),
  };
}

/**
 * Retry logic with exponential backoff
 */
export async function retryWithBackoff<T>(
  fn: () => Promise<T>,
  maxAttempts: number = 3,
  initialDelayMs: number = 1000,
): Promise<T> {
  let lastError: Error | null = null;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      if (attempt < maxAttempts) {
        const delayMs = initialDelayMs * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError || new Error('Max retry attempts exceeded');
}

/**
 * Delay execution (for testing/debugging)
 */
export function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Check if value is null or undefined
 */
export function isNullish(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}

/**
 * Safe JSON parse
 */
export function safeJsonParse<T>(json: string, fallback: T): T {
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
}
