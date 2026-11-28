// POST /api/generate  { action: 'outline' | 'slides' | 'rewrite', ... }
import { q, logEvent } from '../lib/db.js';
import { getSettings } from '../lib/settings.js';
import { route, send, body, HttpError } from '../lib/http.js';
import { requireUser } from '../lib/auth.js';
import { makeOutline, makeSlides, rewriteSlide } from '../lib/ai.js';

async function useQuota(u, limit) {
  const { rows } = await q(
    `INSERT INTO ai_usage (user_id, day, count) VALUES ($1, (now() AT TIME ZONE 'Asia/Jakarta')::date, 1)
     ON CONFLICT (user_id, day) DO UPDATE SET count = ai_usage.count + 1 RETURNING count`, [u.id]);
  if (rows[0].count > limit) {
    await q(`UPDATE ai_usage SET count = count - 1 WHERE user_id = $1 AND day = (now() AT TIME ZONE 'Asia/Jakarta')::date`, [u.id]);
    throw new HttpError(429, `Batas bantuan AI hari ini (${limit}x) sudah habis. Coba lagi besok, atau edit slide secara manual.`);
  }
  return Math.max(0, limit - rows[0].count);
}

export default route({
  async POST(req, res) {
    const u = await requireUser(req);
    const b = body(req);
    const action = String(b.action || '');
    if (!['outline', 'slides', 'rewrite'].includes(action)) throw new HttpError(422, 'Aksi tidak dikenal.');
    const opts = b.options && typeof b.options === 'object' ? b.options : {};

    // validasi sebelum memakai kuota
    if (action === 'outline') {
      const input = String(b.input || '').trim();
      if (input.length < 3) throw new HttpError(422, 'Tulis topik atau tempel teksmu dulu.');
      if (input.length > 20000) throw new HttpError(422, 'Teks terlalu panjang (maks 20.000 karakter).');
    }
    if (action === 'slides' && !(Array.isArray(b.outline?.slides) && b.outline.slides.length)) throw new HttpError(422, 'Kerangka masih kosong.');
    if (action === 'rewrite' && !(b.slide && typeof b.slide === 'object')) throw new HttpError(422, 'Slide tidak ditemukan.');

    const settings = await getSettings();
    const remaining = await useQuota(u, u.ai_limit > 0 ? u.ai_limit : settings.ai_daily_limit);
    const ai = settings.ai_enabled;
    let out;
    if (action === 'outline') out = await makeOutline(String(b.input), opts, { ai });
    if (action === 'slides') out = await makeSlides(b.outline, opts, { ai });
    if (action === 'rewrite') out = await rewriteSlide(b.slide, b.instruction, opts, b.title, { ai });
    const { error, ...rest } = out;
    await logEvent('generate', u.id, { action, mode: rest.mode, provider: rest.provider || null, topic: String(b.input || b.title || b.outline?.title || '').slice(0, 80), ...(error ? { error: String(error).slice(0, 200) } : {}) });
    send(res, 200, { ...rest, remaining });
  },
});
