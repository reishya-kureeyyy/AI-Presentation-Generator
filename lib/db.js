// Koneksi Postgres (Neon / Vercel Postgres / Postgres lokal) + migrasi otomatis.
import pg from 'pg';

const url = process.env.DATABASE_URL || process.env.POSTGRES_URL || '';
let pool = globalThis.__cvPool;
let migrated = globalThis.__cvMigrated || null;

function getPool() {
  if (!url) throw Object.assign(new Error('DATABASE_URL belum diatur'), { status: 500, expose: true });
  if (!pool) {
    const local = /localhost|127\.0\.0\.1/.test(url);
    pool = new pg.Pool({
      connectionString: url,
      max: 3,
      idleTimeoutMillis: 10_000,
      ssl: local || /sslmode=disable/.test(url) ? false : { rejectUnauthorized: false },
    });
    globalThis.__cvPool = pool;
  }
  return pool;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id            BIGSERIAL PRIMARY KEY,
  name          TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  default_theme TEXT NOT NULL DEFAULT 'minimal',
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS documents (
  id         BIGSERIAL PRIMARY KEY,
  user_id    BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title      TEXT NOT NULL DEFAULT 'Presentasi Tanpa Judul',
  theme      TEXT NOT NULL DEFAULT 'minimal',
  data       JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS documents_user_idx ON documents (user_id, updated_at DESC);
-- Link publik presentasi
ALTER TABLE documents ADD COLUMN IF NOT EXISTS is_public   BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS public_slug TEXT;
ALTER TABLE documents ADD COLUMN IF NOT EXISTS views       INT NOT NULL DEFAULT 0;
CREATE UNIQUE INDEX IF NOT EXISTS documents_slug_idx ON documents (public_slug);
CREATE TABLE IF NOT EXISTS auth_attempts (
  key        TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS auth_attempts_idx ON auth_attempts (key, created_at);
CREATE TABLE IF NOT EXISTS ai_usage (
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day     DATE NOT NULL,
  count   INT NOT NULL DEFAULT 0,
  PRIMARY KEY (user_id, day)
);
-- Admin & statistik
ALTER TABLE users ADD COLUMN IF NOT EXISTS role          TEXT NOT NULL DEFAULT 'user';
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_blocked    BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS ai_limit      INT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_seen_at  TIMESTAMPTZ;
CREATE TABLE IF NOT EXISTS page_views (
  id         BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  day        DATE NOT NULL DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date),
  path       TEXT NOT NULL,
  visitor    TEXT NOT NULL,
  user_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  device     TEXT NOT NULL DEFAULT 'desktop',
  referrer   TEXT
);
CREATE INDEX IF NOT EXISTS page_views_day_idx ON page_views (day);
CREATE TABLE IF NOT EXISTS events (
  id         BIGSERIAL PRIMARY KEY,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  type       TEXT NOT NULL,
  user_id    BIGINT REFERENCES users(id) ON DELETE SET NULL,
  meta       JSONB NOT NULL DEFAULT '{}'::jsonb
);
CREATE INDEX IF NOT EXISTS events_created_idx ON events (created_at DESC);
CREATE INDEX IF NOT EXISTS events_type_idx ON events (type, created_at DESC);
CREATE TABLE IF NOT EXISTS settings (
  key        TEXT PRIMARY KEY,
  value      JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;

/** Jalankan query (tabel dibuat otomatis saat pertama kali dipakai). */
export async function q(text, params = []) {
  const p = getPool();
  if (!migrated) {
    migrated = p.query(SCHEMA).catch((e) => { migrated = null; throw e; });
    globalThis.__cvMigrated = migrated;
  }
  await migrated;
  return p.query(text, params);
}

/** Catat aktivitas (daftar, login, generate, aksi admin). Tidak pernah melempar error. */
export async function logEvent(type, userId = null, meta = {}) {
  try { await q('INSERT INTO events (type, user_id, meta) VALUES ($1, $2, $3::jsonb)', [type, userId, JSON.stringify(meta)]); }
  catch (e) { console.error('logEvent gagal:', e.message); }
}
