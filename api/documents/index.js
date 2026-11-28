import { q } from '../../lib/db.js';
import { route, send, body, str, HttpError } from '../../lib/http.js';
import { requireUser } from '../../lib/auth.js';
import { THEME_IDS, MAX_DATA, sanitize } from '../../lib/themes.js';
import { getSettings } from '../../lib/settings.js';

// Daftar ringan: hanya profil, foto, dan halaman sampul (tanpa gambar proyek) untuk thumbnail.
const LIGHT = `jsonb_build_object(
  'title', d.data->'title', 'footer', d.data->'footer',
  'slides', COALESCE((SELECT jsonb_agg(e) FROM (SELECT e FROM jsonb_array_elements(
      CASE WHEN jsonb_typeof(d.data->'slides') = 'array' THEN d.data->'slides' ELSE '[]'::jsonb END) e
    WHERE NOT COALESCE((e->>'hidden')::boolean, false) LIMIT 1) x), '[]'::jsonb))`;

export default route({
  async GET(req, res) {
    const u = await requireUser(req);
    const { rows } = await q(
      `SELECT d.id, d.title, d.theme, d.is_public, d.public_slug, d.views, d.created_at, d.updated_at, ${LIGHT} AS data,
              COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof(d.data->'slides') = 'array' THEN d.data->'slides' END), 0)::int AS page_count,
              (d.data ? 'aiAt') AS generated
         FROM documents d WHERE d.user_id = $1 ORDER BY d.updated_at DESC LIMIT 500`, [u.id]);
    send(res, 200, { documents: rows.map((r) => ({ ...r, id: String(r.id) })) });
  },
  async POST(req, res) {
    const u = await requireUser(req);
    const b = body(req);
    const { rows: c } = await q('SELECT COUNT(*)::int AS n FROM documents WHERE user_id = $1', [u.id]);
    const max = (await getSettings()).max_docs_per_user;
    if (c[0].n >= max) throw new HttpError(422, `Maksimal ${max} presentasi per akun. Hapus yang lama terlebih dahulu.`);
    const theme = THEME_IDS.includes(b.theme) ? b.theme : THEME_IDS.includes(u.default_theme) ? u.default_theme : THEME_IDS[0];
    const data = sanitize(b.data && typeof b.data === 'object' ? b.data : {});
    // Tandai "dibuat AI" hanya jika server memang baru saja membuat slide dengan AI untuk pengguna ini.
    const claimsAI = Boolean(data.aiAt); delete data.aiAt;
    if (claimsAI) {
      const { rows: ev } = await q(`SELECT 1 FROM events WHERE user_id = $1 AND type = 'generate' AND meta->>'action' = 'slides' AND meta->>'mode' = 'ai' AND created_at > now() - interval '30 minutes' LIMIT 1`, [u.id]);
      if (ev.length) data.aiAt = new Date().toISOString();
    }
    const json = JSON.stringify(data);
    if (json.length > MAX_DATA) throw new HttpError(413, 'Presentasi terlalu besar. Kurangi atau kecilkan gambar yang diunggah.');
    const { rows } = await q(
      'INSERT INTO documents (user_id, title, theme, data) VALUES ($1, $2, $3, $4::jsonb) RETURNING id, title, theme, updated_at',
      [u.id, str(b.title, 120) || str(data.title, 120) || 'Presentasi Baru', theme, json]);
    send(res, 201, { document: { ...rows[0], id: String(rows[0].id) } });
  },
});
