// Helper HTTP untuk Vercel Functions (Node runtime).

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
    this.expose = true;
  }
}

export function send(res, status, data) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

/** Body JSON (Vercel sudah mem-parsing; dev-server juga). */
export function body(req) {
  const b = req.body;
  if (b && typeof b === 'object') return b;
  if (typeof b === 'string' && b) {
    try { return JSON.parse(b); } catch { throw new HttpError(400, 'Format data tidak valid.'); }
  }
  return {};
}

/** Tolak request yang mengubah data dari situs lain (perlindungan CSRF). */
export function sameOrigin(req) {
  if (req.method === 'GET' || req.method === 'HEAD') return;
  const origin = req.headers.origin;
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  if (origin) {
    let h;
    try { h = new URL(origin).host; } catch { h = ''; }
    if (h !== host) throw new HttpError(403, 'Permintaan ditolak.');
  }
  const ct = String(req.headers['content-type'] || '');
  if (!ct.includes('application/json')) throw new HttpError(415, 'Gunakan JSON.');
}

/**
 * Bungkus handler: metode yang diizinkan, CSRF, dan error rapi.
 * @param {Record<string, Function>} methods
 */
export function route(methods) {
  return async (req, res) => {
    try {
      const fn = methods[req.method];
      if (!fn) {
        res.setHeader('Allow', Object.keys(methods).join(', '));
        throw new HttpError(405, 'Metode tidak diizinkan.');
      }
      sameOrigin(req);
      await fn(req, res);
    } catch (e) {
      const status = e.status || 500;
      if (status >= 500) console.error(e);
      send(res, status, { error: e.expose ? e.message : 'Terjadi kesalahan di server. Coba lagi.' });
    }
  };
}

export function clientIp(req) {
  return String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '0.0.0.0';
}

export const str = (v, max = 500) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
