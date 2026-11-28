// GET  /api/images?q=kata+kunci  → foto stok dari Pexels (PEXELS_API_KEY) atau Unsplash (UNSPLASH_ACCESS_KEY)
// GET  /api/images?proxy=<url>     → ambil gambar lewat server (untuk ekspor PPT bila CORS gagal)
// POST /api/images {track}         → lapor "download" ke Unsplash saat foto dipilih (wajib menurut pedoman API Unsplash)
import { route, send, body, HttpError } from '../lib/http.js';
import { requireUser } from '../lib/auth.js';
import { photoProvider } from '../lib/photos.js';

const cache = globalThis.__imgCache || (globalThis.__imgCache = new Map());
const ALLOWED = /^https:\/\/(images\.pexels\.com|images\.unsplash\.com)\//;
const UTM = 'utm_source=produkai_slides&utm_medium=referral';

async function searchPexels(q, per) {
  const base = process.env.PEXELS_API_BASE || 'https://api.pexels.com';
  const r = await fetch(`${base}/v1/search?query=${encodeURIComponent(q)}&per_page=${per}&orientation=landscape`, { headers: { Authorization: process.env.PEXELS_API_KEY } });
  if (r.status === 429) throw new HttpError(429, 'Batas pencarian foto Pexels tercapai. Coba lagi nanti.');
  if (!r.ok) throw new HttpError(502, 'Pencarian foto gagal.');
  const j = await r.json();
  return (j.photos || []).map((p) => ({
    src: p.src?.large || p.src?.medium, thumb: p.src?.medium || p.src?.small,
    alt: String(p.alt || '').slice(0, 120), credit: String(p.photographer || '').slice(0, 60), link: p.url, provider: 'Pexels',
  }));
}

async function searchUnsplash(q, per) {
  const base = process.env.UNSPLASH_API_BASE || 'https://api.unsplash.com';
  const r = await fetch(`${base}/search/photos?query=${encodeURIComponent(q)}&per_page=${per}&orientation=landscape&content_filter=high`, {
    headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}`, 'Accept-Version': 'v1' },
  });
  if (r.status === 403 || r.status === 429) throw new HttpError(429, 'Batas pencarian foto Unsplash per jam tercapai. Coba lagi nanti.');
  if (!r.ok) throw new HttpError(502, 'Pencarian foto gagal.');
  const j = await r.json();
  return (j.results || []).map((p) => ({
    src: p.urls?.regular, thumb: p.urls?.small,
    alt: String(p.alt_description || p.description || '').slice(0, 120),
    credit: String(p.user?.name || '').slice(0, 60),
    link: p.user?.links?.html ? `${p.user.links.html}?${UTM}` : `https://unsplash.com/?${UTM}`,
    provider: 'Unsplash',
    track: p.links?.download_location,
  }));
}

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
    const prov = photoProvider();
    if (!prov) return send(res, 200, { images: [], provider: null, note: 'Foto otomatis belum aktif (UNSPLASH_ACCESS_KEY / PEXELS_API_KEY belum diisi). Pakai unggah gambar atau ilustrasi.' });
    const per = Math.max(1, Math.min(15, parseInt(req.query.n, 10) || 8));
    const ck = `${prov}|${qs.toLowerCase()}|${per}`;
    const hit = cache.get(ck);
    if (hit && Date.now() - hit.at < 6 * 3600e3) return send(res, 200, hit.data);
    const list = prov === 'unsplash' ? await searchUnsplash(qs, per) : await searchPexels(qs, per);
    const data = { provider: prov === 'unsplash' ? 'Unsplash' : 'Pexels', images: list.filter((x) => x.src && ALLOWED.test(x.src)) };
    cache.set(ck, { at: Date.now(), data });
    if (cache.size > 300) cache.delete(cache.keys().next().value);
    send(res, 200, data);
  },

  async POST(req, res) {
    await requireUser(req);
    const t = String(body(req).track || '');
    const base = process.env.UNSPLASH_API_BASE || 'https://api.unsplash.com';
    if (!t.startsWith(`${base}/photos/`) || !process.env.UNSPLASH_ACCESS_KEY) throw new HttpError(400, 'Permintaan tidak valid.');
    const r = await fetch(t, { headers: { Authorization: `Client-ID ${process.env.UNSPLASH_ACCESS_KEY}`, 'Accept-Version': 'v1' } }).catch(() => null);
    send(res, 200, { ok: !!r?.ok });
  },
});
