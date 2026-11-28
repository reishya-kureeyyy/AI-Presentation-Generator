// Pencatat kunjungan halaman (statistik admin) + pengaturan publik (pengumuman, status pendaftaran).
// POST /api/site  { path, ref }  →  { announcement, registrationOpen }
import crypto from 'node:crypto';
import { q } from '../lib/db.js';
import { route, send, body, clientIp } from '../lib/http.js';
import { currentUser } from '../lib/auth.js';
import { getSettings } from '../lib/settings.js';

const BOT = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|headless|lighthouse|curl|wget|python|axios|node-fetch/i;
// Halaman yang dicatat; /editor?id=… disatukan menjadi /editor.
const PATHS = new Set(['/', '/masuk', '/daftar', '/auth', '/app', '/dokumen', '/buat', '/create', '/editor', '/p', '/404']);

function cleanPath(p) {
  let s = String(p || '/').split(/[?#]/)[0].toLowerCase().replace(/\.html$/, '').replace(/\/index$/, '/');
  if (s.length > 1) s = s.replace(/\/+$/, '');
  if (s === '/auth') s = '/masuk';
  if (s === '/dokumen') s = '/app';
  if (s.startsWith('/p/')) s = '/p';
  if (s === '/create') s = '/buat';
  return PATHS.has(s) ? s : '/404';
}

function device(ua) {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return 'tablet';
  if (/mobi|iphone|android/i.test(ua)) return 'mobile';
  return 'desktop';
}

function refHost(ref, host) {
  try {
    const h = new URL(String(ref)).host.toLowerCase().replace(/^www\./, '');
    return h && h !== String(host || '').toLowerCase().replace(/^www\./, '') ? h.slice(0, 100) : null;
  } catch { return null; }
}

export default route({
  async POST(req, res) {
    const s = await getSettings();
    const pub = { announcement: s.announcement, registrationOpen: s.registration_open };
    const ua = String(req.headers['user-agent'] || '');
    const b = body(req);
    if (!ua || BOT.test(ua) || req.headers['x-purpose'] === 'preview') return send(res, 200, pub);

    const u = await currentUser(req).catch(() => null);
    const day = new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // tanggal WIB
    // Pengenal pengunjung anonim: hash harian (IP + browser), tidak menyimpan IP asli.
    const visitor = crypto.createHash('sha256').update([clientIp(req), ua, day, process.env.AUTH_SECRET || ''].join('|')).digest('hex').slice(0, 20);
    const host = req.headers['x-forwarded-host'] || req.headers.host;
    await q('INSERT INTO page_views (path, visitor, user_id, device, referrer) VALUES ($1, $2, $3, $4, $5)',
      [cleanPath(b.path), visitor, u ? u.id : null, device(ua), refHost(b.ref, host)]);
    if (u) await q(`UPDATE users SET last_seen_at = now() WHERE id = $1 AND (last_seen_at IS NULL OR last_seen_at < now() - interval '2 minutes')`, [u.id]);
    if (Math.random() < 0.01) await q(`DELETE FROM page_views WHERE created_at < now() - interval '400 days'`);
    send(res, 200, pub);
  },
});
