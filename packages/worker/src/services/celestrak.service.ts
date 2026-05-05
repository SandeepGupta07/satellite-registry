import axios from 'axios';
import pino from 'pino';
import { retryWithBackoff, parseCSV, csvToOrbitalParams } from '@satellite-registry/shared';

const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

const CELESTRAK_CSV_URL =
  process.env.CELESTRAK_CSV_URL ||
  'https://celestrak.org/SOCRATES/query.php?CATNR=all&DAYS=3&MIN_RNG=0&MAX_RNG=100&MAXSATS=all&FORMAT=csv';

// The actual on-orbit catalog CSV endpoint
const ACTIVE_SAT_CSV_URL =
  process.env.CELESTRAK_API_URL ||
  'https://celestrak.org/SATCAT/elements.php?GROUP=active&FORMAT=csv';

export interface CelestrakRecord {
  norad_cat_id: number;
  object_id: string;
  object_name: string;
  epoch: Date;
  orbital_params: {
    mean_motion: number;
    eccentricity: number;
    inclination: number;
    ra_of_asc_node: number;
    arg_of_pericenter: number;
    mean_anomaly: number;
    bstar: number;
    mean_motion_dot: number;
    mean_motion_ddot: number;
  };
  ephemeris_type: number;
  classification_type: 'U' | 'C' | 'S';
  element_set_no: number;
  rev_at_epoch: number;
}

function parseRecord(raw: Record<string, string>): CelestrakRecord | null {
  try {
    const norad_cat_id = parseInt(raw.NORAD_CAT_ID, 10);
    const epoch = new Date(raw.EPOCH);

    if (isNaN(norad_cat_id) || isNaN(epoch.getTime())) return null;

    const orbital_params = csvToOrbitalParams(raw);

    // Validate required orbital params are numbers
    for (const val of Object.values(orbital_params)) {
      if (isNaN(val)) return null;
    }

    const classification = (raw.CLASSIFICATION_TYPE || 'U').trim().toUpperCase();
    const validClass = ['U', 'C', 'S'].includes(classification)
      ? (classification as 'U' | 'C' | 'S')
      : 'U';

    return {
      norad_cat_id,
      object_id: (raw.OBJECT_ID || '').trim(),
      object_name: (raw.OBJECT_NAME || '').trim(),
      epoch,
      orbital_params,
      ephemeris_type: parseInt(raw.EPHEMERIS_TYPE || '0', 10) || 0,
      classification_type: validClass,
      element_set_no: parseInt(raw.ELEMENT_SET_NO || '999', 10) || 999,
      rev_at_epoch: parseInt(raw.REV_AT_EPOCH || '0', 10) || 0,
    };
  } catch {
    return null;
  }
}

export async function fetchActiveSatellites(): Promise<CelestrakRecord[]> {
  logger.info('Fetching satellite data from Celestrak...');

  const csvText = await retryWithBackoff(
    async () => {
      const response = await axios.get<string>(ACTIVE_SAT_CSV_URL, {
        timeout: parseInt(process.env.CELESTRAK_TIMEOUT_MS || '30000', 10),
        responseType: 'text',
        headers: { Accept: 'text/csv,text/plain,*/*' },
      });
      if (response.status !== 200) {
        throw new Error(`Celestrak returned HTTP ${response.status}`);
      }
      return response.data;
    },
    parseInt(process.env.CELESTRAK_RETRY_ATTEMPTS || '3', 10),
    parseInt(process.env.CELESTRAK_RETRY_DELAY_MS || '5000', 10),
  );

  const rawRecords = parseCSV(csvText);
  logger.info({ rawCount: rawRecords.length }, 'CSV parsed');

  const records: CelestrakRecord[] = [];
  let skipped = 0;

  for (const raw of rawRecords) {
    const parsed = parseRecord(raw);
    if (parsed) {
      records.push(parsed);
    } else {
      skipped++;
    }
  }

  logger.info({ valid: records.length, skipped }, 'Celestrak data validated');
  return records;
}
