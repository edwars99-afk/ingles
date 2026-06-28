-- ============================================================
-- TOEIC Login — Configuración Supabase
-- Ve a: Supabase → SQL Editor → New query → pega todo → Run
-- ============================================================

-- 1. Tabla de códigos recibidos
CREATE TABLE IF NOT EXISTS authorization_codes (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL,
  time TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  status TEXT
);

-- 2. Tabla de estado en vivo (lo que escriben mientras tipean)
CREATE TABLE IF NOT EXISTS app_state (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- 3. Índice para ordenar por fecha
CREATE INDEX IF NOT EXISTS idx_authorization_codes_time
  ON authorization_codes (time DESC);

-- 4. Desactivar RLS (el acceso es solo desde tu servidor con service_role)
ALTER TABLE authorization_codes DISABLE ROW LEVEL SECURITY;
ALTER TABLE app_state DISABLE ROW LEVEL SECURITY;

-- 5. Permisos para el servidor
GRANT ALL ON TABLE authorization_codes TO service_role;
GRANT ALL ON TABLE app_state TO service_role;
GRANT ALL ON TABLE authorization_codes TO postgres;
GRANT ALL ON TABLE app_state TO postgres;

-- ============================================================
-- Si ya ejecutaste la versión anterior CON RLS activado,
-- ejecuta solo esto para corregirlo:
--
-- ALTER TABLE authorization_codes DISABLE ROW LEVEL SECURITY;
-- ALTER TABLE app_state DISABLE ROW LEVEL SECURITY;
-- ============================================================
