-- Ejecuta esto en Supabase: SQL Editor > New query > Run

CREATE TABLE IF NOT EXISTS authorization_codes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT
);

CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value JSONB
);

CREATE INDEX IF NOT EXISTS idx_authorization_codes_time
  ON authorization_codes (time DESC);

ALTER TABLE authorization_codes ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_state ENABLE ROW LEVEL SECURITY;
