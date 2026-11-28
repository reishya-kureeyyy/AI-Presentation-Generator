// Pengaturan aplikasi yang bisa diubah dari dashboard admin (disimpan di tabel settings).
import { q } from './db.js';

export const DEFAULTS = () => ({
  ai_daily_limit: Math.max(1, parseInt(process.env.AI_DAILY_LIMIT || '20', 10) || 20),
  max_docs_per_user: 50,
  registration_open: true,
  ai_enabled: true,
  announcement: '',
});

// Validasi tiap kunci: kembalikan nilai bersih atau lempar pesan error.
export const RULES = {
  ai_daily_limit: (v) => { const n = parseInt(v, 10); if (!(n >= 1 && n <= 1000)) throw 'Batas generate harus 1–1000.'; return n; },
  max_docs_per_user: (v) => { const n = parseInt(v, 10); if (!(n >= 1 && n <= 500)) throw 'Batas dokumen harus 1–500.'; return n; },
  registration_open: (v) => v === true || v === 'true',
  ai_enabled: (v) => v === true || v === 'true',
  announcement: (v) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, 280),
};

let cache = globalThis.__cvSettings || null;
const TTL = 15_000; // instance lain ikut berubah paling lambat 15 detik

export async function getSettings(fresh = false) {
  if (!fresh && cache && Date.now() - cache.at < TTL) return cache.value;
  const { rows } = await q('SELECT key, value FROM settings');
  const value = DEFAULTS();
  for (const r of rows) if (r.key in RULES) value[r.key] = r.value;
  cache = globalThis.__cvSettings = { at: Date.now(), value };
  return value;
}

export async function saveSettings(patch) {
  const clean = {};
  for (const [k, v] of Object.entries(patch || {})) if (k in RULES) clean[k] = RULES[k](v);
  for (const [k, v] of Object.entries(clean)) {
    await q(`INSERT INTO settings (key, value, updated_at) VALUES ($1, $2::jsonb, now())
             ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = now()`, [k, JSON.stringify(v)]);
  }
  cache = globalThis.__cvSettings = null;
  return { saved: clean, settings: await getSettings(true) };
}
