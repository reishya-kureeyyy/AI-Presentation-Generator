import crypto from 'node:crypto';
import { q } from '../../lib/db.js';
import { route, send, body, str, HttpError } from '../../lib/http.js';
import { requireUser } from '../../lib/auth.js';
import { THEME_IDS, MAX_DATA, sanitize, slugify } from '../../lib/themes.js';

function docId(req) {
  const id = String(req.query?.id || '');
  if (!/^\d{1,18}$/.test(id)) throw new HttpError(404, 'Presentasi tidak ditemukan.');
  return id;
}
const COLS = 'id, title, theme, is_public, public_slug, views, updated_at';

export default route({
  async GET(req, res) {
    const u = await requireUser(req);
    const { rows } = await q(`SELECT ${COLS}, data, created_at FROM documents WHERE id = $1 AND user_id = $2`, [docId(req), u.id]);
    if (!rows[0]) throw new HttpError(404, 'Presentasi tidak ditemukan.');
    send(res, 200, { document: { ...rows[0], id: String(rows[0].id) } });
  },
  async PUT(req, res) {
    const u = await requireUser(req);
    const id = docId(req);
    const b = body(req);
    const sets = [], vals = [];
    const put = (sql, v) => { vals.push(v); sets.push(sql.replace('?', `$${vals.length}`)); };
    if (typeof b.title === 'string') put('title = ?', str(b.title, 120) || 'Presentasi Tanpa Judul');
    if (typeof b.theme === 'string') {
      if (!THEME_IDS.includes(b.theme)) throw new HttpError(422, 'Tema tidak dikenal.');
      put('theme = ?', b.theme);
    }
    if (b.data && typeof b.data === 'object') {
      const clean = sanitize(b.data); delete clean.aiAt;
      const json = JSON.stringify(clean);
      if (json.length > MAX_DATA) throw new HttpError(413, 'Presentasi terlalu besar. Kurangi atau kecilkan gambar yang diunggah.');
      // aiAt hanya diisi server saat dibuat; pertahankan nilai lama.
      put("data = ?::jsonb || CASE WHEN data ? 'aiAt' THEN jsonb_build_object('aiAt', data->'aiAt') ELSE '{}'::jsonb END", json);
    }
    if (typeof b.isPublic === 'boolean') {
      put('is_public = ?', b.isPublic);
      if (b.isPublic) {
        // Buat alamat publik sekali saja, mis. nadia-putri-k3x9
        const { rows: cur } = await q('SELECT public_slug, title, data->\'profile\'->>\'name\' AS name FROM documents WHERE id = $1 AND user_id = $2', [id, u.id]);
        if (!cur[0]) throw new HttpError(404, 'Presentasi tidak ditemukan.');
        if (!cur[0].public_slug) put('public_slug = ?', `${slugify(cur[0].name || cur[0].title)}-${crypto.randomBytes(3).toString('hex')}`);
      }
    }
    if (!sets.length) throw new HttpError(422, 'Tidak ada perubahan.');
    vals.push(id, u.id);
    const { rows } = await q(
      `UPDATE documents SET ${sets.join(', ')}, updated_at = now() WHERE id = $${vals.length - 1} AND user_id = $${vals.length} RETURNING ${COLS}`, vals);
    if (!rows[0]) throw new HttpError(404, 'Presentasi tidak ditemukan.');
    send(res, 200, { document: { ...rows[0], id: String(rows[0].id) } });
  },
  async DELETE(req, res) {
    const u = await requireUser(req);
    const { rowCount } = await q('DELETE FROM documents WHERE id = $1 AND user_id = $2', [docId(req), u.id]);
    if (!rowCount) throw new HttpError(404, 'Presentasi tidak ditemukan.');
    send(res, 200, { ok: true });
  },
});
