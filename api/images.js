// GET /api/images?q=kata+kunci  → foto stok dari Pexels (perlu PEXELS_API_KEY)
// GET /api/images?proxy=<url>     → ambil gambar Pexels lewat server (untuk ekspor PPT bila CORS gagal)
import { route, send, HttpError } from '../lib/http.js';
import { requireUser } from '../lib/auth.js';

const cache = globalThis.__imgCache || (globalThis.__imgCache = new Map());
const ALLOWED = /^https:\/\/images\.pexels\.com\//;

export default route({
  async GET(req, res) {
    await requireUser(req);
    const proxy = String(req.query.proxy || '');
    if (proxy) {
      if (!ALLOWED.test(proxy)) throw new HttpError(400, 'Sumber gambar tidak diizinkan.');
      const r = await fetch(proxy);
      if (!r.ok) throw new HttpError(502, 'Gambar tidak bisa diambil.');
      const buf = Buffer.from(await r.arrayBuffer());
      res.setHeader('Content-Type', r.headers.get('content-type') || 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.statusCode = 200;
      return res.end(buf);
    }
    const qs = String(req.query.q || '').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (!qs) throw new HttpError(422, 'Kata kunci kosong.');
    const key = process.env.PEXELS_API_KEY;
    if (!key) return send(res, 200, { images: [], provider: null, note: 'PEXELS_API_KEY belum diisi — pakai unggah gambar atau ilustrasi otomatis.' });
    const per = Math.max(1, Math.min(15, parseInt(req.query.n, 10) || 8));
    const ck = `${qs.toLowerCase()}|${per}`;
    const hit = cache.get(ck);
    if (hit && Date.now() - hit.at < 6 * 3600e3) return send(res, 200, hit.data);
    const base = process.env.PEXELS_API_BASE || 'https://api.pexels.com';
    const r = await fetch(`${base}/v1/search?query=${encodeURIComponent(qs)}&per_page=${per}&orientation=landscape`, { headers: { Authorization: key } });
    if (r.status === 429) throw new HttpError(429, 'Batas pencarian foto Pexels tercapai. Coba lagi nanti.');
    if (!r.ok) throw new HttpError(502, 'Pencarian foto gagal.');
    const j = await r.json();
    const data = {
      provider: 'Pexels',
      images: (j.photos || []).map((p) => ({
        src: p.src?.large || p.src?.medium, thumb: p.src?.medium || p.src?.small,
        alt: String(p.alt || '').slice(0, 120), credit: String(p.photographer || '').slice(0, 60), link: p.url, provider: 'Pexels',
      })).filter((x) => x.src && ALLOWED.test(x.src)),
    };
    cache.set(ck, { at: Date.now(), data });
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    send(res, 200, data);
  },
});
