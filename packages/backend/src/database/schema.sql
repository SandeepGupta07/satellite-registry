-- Enum types (idempotent)
DO $$ BEGIN
  CREATE TYPE classification_type AS ENUM ('U', 'C', 'S');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE ingestion_status AS ENUM ('PENDING', 'SUCCESS', 'FAILED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE data_source AS ENUM ('CELESTRAK', 'MANUAL');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Core satellites table
CREATE TABLE IF NOT EXISTS satellites (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  norad_cat_id     INTEGER NOT NULL UNIQUE,
  object_id        VARCHAR(32) NOT NULL UNIQUE,
  object_name      VARCHAR(255) NOT NULL,
  epoch            TIMESTAMP NOT NULL,
  orbital_params   JSONB NOT NULL,
  ephemeris_type   INTEGER DEFAULT 0,
  classification_type classification_type NOT NULL DEFAULT 'U',
  element_set_no   INTEGER DEFAULT 999,
  rev_at_epoch     INTEGER,
  source           data_source NOT NULL DEFAULT 'CELESTRAK',
  last_synced_at   TIMESTAMP NOT NULL DEFAULT NOW(),
  version          INTEGER NOT NULL DEFAULT 1,
  created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at       TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Satellites indexes
CREATE INDEX IF NOT EXISTS idx_satellites_norad_cat_id        ON satellites(norad_cat_id);
CREATE INDEX IF NOT EXISTS idx_satellites_object_id           ON satellites(object_id);
CREATE INDEX IF NOT EXISTS idx_satellites_classification_type ON satellites(classification_type);
CREATE INDEX IF NOT EXISTS idx_satellites_epoch               ON satellites(epoch);
CREATE INDEX IF NOT EXISTS idx_satellites_source              ON satellites(source);
CREATE INDEX IF NOT EXISTS idx_satellites_updated_at          ON satellites(updated_at);
CREATE INDEX IF NOT EXISTS idx_satellites_orbital_params      ON satellites USING GIN (orbital_params);
CREATE INDEX IF NOT EXISTS idx_satellites_fts                 ON satellites USING GIN (
  to_tsvector('english', object_name || ' ' || object_id)
);

-- Ingestion logs table
CREATE TABLE IF NOT EXISTS ingestion_logs (
  id                 UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  started_at         TIMESTAMP NOT NULL DEFAULT NOW(),
  completed_at       TIMESTAMP,
  status             ingestion_status NOT NULL DEFAULT 'PENDING',
  records_processed  INTEGER DEFAULT 0,
  records_inserted   INTEGER DEFAULT 0,
  records_updated    INTEGER DEFAULT 0,
  error_message      TEXT,
  created_at         TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ingestion_logs_started_at ON ingestion_logs(started_at);
CREATE INDEX IF NOT EXISTS idx_ingestion_logs_status     ON ingestion_logs(status);

-- Distributed sync lock
CREATE TABLE IF NOT EXISTS sync_locks (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  lock_name    VARCHAR(64) NOT NULL UNIQUE,
  acquired_at  TIMESTAMP NOT NULL DEFAULT NOW(),
  expires_at   TIMESTAMP NOT NULL,
  worker_id    VARCHAR(256) NOT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sync_locks_expires_at ON sync_locks(expires_at);

-- Satellite change events (event sourcing / audit)
CREATE TABLE IF NOT EXISTS satellite_events (
  id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  satellite_id   UUID NOT NULL,
  event_type     VARCHAR(32) NOT NULL,
  previous_state JSONB,
  new_state      JSONB NOT NULL,
  change_reason  VARCHAR(256),
  created_at     TIMESTAMP NOT NULL DEFAULT NOW(),
  FOREIGN KEY (satellite_id) REFERENCES satellites(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_satellite_events_satellite_id ON satellite_events(satellite_id);
CREATE INDEX IF NOT EXISTS idx_satellite_events_event_type   ON satellite_events(event_type);
CREATE INDEX IF NOT EXISTS idx_satellite_events_created_at   ON satellite_events(created_at);
