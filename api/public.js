// GET /api/public?s=<slug> — presentasi yang dipublikasikan pemiliknya (tanpa login).
import { q } from '../lib/db.js';
import { route, send, HttpError } from '../lib/http.js';

export default route({
  async GET(req, res) {
    const slug = String(req.query?.s || '');
    if (!/^[a-z0-9-]{3,60}$/.test(slug)) throw new HttpError(404, 'Presentasi tidak ditemukan.');
    const { rows } = await q(
      `UPDATE documents SET views = views + 1 WHERE public_slug = $1 AND is_public RETURNING title, theme, data, updated_at`, [slug]);
    if (!rows[0]) throw new HttpError(404, 'Presentasi tidak ditemukan atau belum dipublikasikan.');
    res.setHeader('X-Robots-Tag', 'noindex');
    send(res, 200, { portfolio: rows[0] });
  },
});
