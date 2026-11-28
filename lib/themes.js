// Daftar id tema & layout (harus sama dengan public/assets/js/themes.js) + pembersih data presentasi.
export const THEME_IDS = ['minimal', 'editorial', 'midnight', 'brutal', 'pastel', 'produkai', 'mono', 'terracotta', 'corporate', 'luxury', 'terminal', 'sunset', 'academic', 'swiss', 'retro'];
export const DEFAULT_THEME = 'minimal';
export const LAYOUT_IDS = ['title', 'agenda', 'section', 'bullets', 'text', 'twocol', 'cards', 'stats', 'timeline', 'quote', 'image', 'closing'];
export const MAX_SLIDES = 40;
export const MAX_DATA = 3_800_000; // batas body Vercel ±4,5 MB

const DATA_IMG = /^data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,]/i;
const REMOTE_IMG = /^https:\/\/(images\.pexels\.com|images\.unsplash\.com)\//;

function cleanImage(im) {
  if (!im) return undefined;
  const o = typeof im === 'string' ? { src: im } : im;
  if (typeof o.src !== 'string' || !(DATA_IMG.test(o.src) || REMOTE_IMG.test(o.src))) return undefined;
  const out = { src: o.src };
  for (const k of ['credit', 'provider', 'alt']) if (typeof o[k] === 'string' && o[k]) out[k] = o[k].slice(0, 120);
  if (typeof o.link === 'string' && /^https:\/\/((www\.)?pexels\.com|unsplash\.com)\//.test(o.link)) out.link = o.link.slice(0, 300);
  return out;
}

/** Bersihkan data presentasi: layout dikenal, gambar hanya data:image / Pexels / Unsplash, string dibatasi. */
export function sanitize(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) d = {};
  const walk = (v, key) => {
    if (key === 'image') return cleanImage(v);
    if (Array.isArray(v)) return v.slice(0, 40).map((x) => walk(x));
    if (v && typeof v === 'object') {
      const o = {};
      for (const [k, x] of Object.entries(v)) {
        if (k === '__proto__' || k === 'constructor') continue;
        const w = walk(x, k);
        if (w !== undefined) o[k] = w;
      }
      return o;
    }
    if (typeof v === 'string') return v.slice(0, key === 'prompt' ? 20000 : 4000);
    return v;
  };
  const out = walk(d);
  out.slides = (Array.isArray(out.slides) ? out.slides : [])
    .filter((s) => s && typeof s === 'object' && LAYOUT_IDS.includes(s.layout))
    .slice(0, MAX_SLIDES)
    .map((s) => ({ ...s, id: String(s.id || Math.random().toString(36).slice(2, 9)).slice(0, 20) }));
  return out;
}

export function slugify(s) {
  return String(s || '').toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'presentasi';
}
