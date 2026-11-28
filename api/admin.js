// API dashboard admin. Satu function untuk semua sumber data (hemat kuota function Vercel Hobby).
// Pakai query ?r=<sumber>, contoh: GET /api/admin?r=overview&days=30
import bcrypt from 'bcryptjs';
import { q, logEvent } from '../lib/db.js';
import { route, send, body, str, HttpError } from '../lib/http.js';
import { requireAdmin, isAdmin, adminEmails } from '../lib/auth.js';
import { THEME_IDS } from '../lib/themes.js';
import { getSettings, saveSettings } from '../lib/settings.js';
import { photoProvider } from '../lib/photos.js';

const GMAIL = /^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/;
const PER = 20;

const wibToday = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10);
const addDays = (iso, n) => new Date(Date.parse(iso + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const page = (req) => Math.max(1, Math.min(10_000, parseInt(req.query.page, 10) || 1));
const like = (s) => '%' + String(s).replace(/[\\%_]/g, (c) => '\\' + c) + '%';
const idOf = (req) => {
  const id = String(req.query.id || '');
  if (!/^\d{1,18}$/.test(id)) throw new HttpError(404, 'Data tidak ditemukan.');
  return id;
};
const userOut = (u) => ({
  ...u, id: String(u.id), isAdmin: isAdmin(u), lockedAdmin: adminEmails().includes(String(u.email).toLowerCase()),
});

// ---------------------------------------------------------------- Ringkasan & trafik
async function overview(req) {
  const days = [7, 30, 90, 365].includes(+req.query.days) ? +req.query.days : 30;
  const today = wibToday();
  const start = addDays(today, -(days - 1));
  const prevStart = addDays(start, -days);
  const ts = (d) => `(${d}::date::timestamp AT TIME ZONE 'Asia/Jakarta')`;

  const { rows: series } = await q(`
    WITH d AS (SELECT generate_series($1::date, $2::date, interval '1 day')::date AS day)
    SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
           COALESCE(v.views, 0)::int AS views, COALESCE(v.visitors, 0)::int AS visitors,
           COALESCE(s.n, 0)::int AS signups, COALESCE(g.n, 0)::int AS generates, COALESCE(dc.n, 0)::int AS docs
      FROM d
      LEFT JOIN (SELECT day, COUNT(*) AS views, COUNT(DISTINCT visitor) AS visitors FROM page_views
                  WHERE day BETWEEN $1::date AND $2::date GROUP BY day) v ON v.day = d.day
      LEFT JOIN (SELECT (created_at AT TIME ZONE 'Asia/Jakarta')::date AS day, COUNT(*) AS n FROM users
                  WHERE created_at >= ${ts('$1')} GROUP BY 1) s ON s.day = d.day
      LEFT JOIN (SELECT day, SUM(count) AS n FROM ai_usage WHERE day BETWEEN $1::date AND $2::date GROUP BY day) g ON g.day = d.day
      LEFT JOIN (SELECT (created_at AT TIME ZONE 'Asia/Jakarta')::date AS day, COUNT(*) AS n FROM documents
                  WHERE created_at >= ${ts('$1')} GROUP BY 1) dc ON dc.day = d.day
     ORDER BY d.day`, [prevStart, today]);

  const cur = series.filter((r) => r.day >= start);
  const prev = series.filter((r) => r.day < start);
  const sum = (arr, k) => arr.reduce((a, r) => a + r[k], 0);
  const metric = (k) => ({ value: sum(cur, k), prev: sum(prev, k) });

  const [totals, uniq, online, pages, devices, refs, themes, profiles, modes, topUsers, recent] = await Promise.all([
    q(`SELECT (SELECT COUNT(*) FROM users)::int AS users,
              (SELECT COUNT(*) FROM users WHERE is_blocked)::int AS blocked,
              (SELECT COUNT(*) FROM documents)::int AS documents,
              (SELECT COUNT(*) FROM documents WHERE data ? 'aiAt')::int AS generated_docs,
              (SELECT COUNT(*) FROM documents WHERE is_public)::int AS public_docs,
              (SELECT COALESCE(SUM(views), 0) FROM documents)::int AS public_views,
              (SELECT COALESCE(SUM(count), 0) FROM ai_usage)::int AS generates_all`),
    q(`SELECT COUNT(DISTINCT visitor)::int AS visitors, COUNT(DISTINCT user_id)::int AS active_users
         FROM page_views WHERE day BETWEEN $1::date AND $2::date`, [start, today]),
    q(`SELECT (SELECT COUNT(DISTINCT visitor) FROM page_views WHERE created_at > now() - interval '5 minutes')::int AS visitors,
              (SELECT COUNT(*) FROM users WHERE last_seen_at > now() - interval '5 minutes')::int AS users`),
    q(`SELECT path, COUNT(*)::int AS views, COUNT(DISTINCT visitor)::int AS visitors FROM page_views
        WHERE day BETWEEN $1::date AND $2::date GROUP BY path ORDER BY views DESC LIMIT 10`, [start, today]),
    q(`SELECT device, COUNT(DISTINCT visitor)::int AS n FROM page_views
        WHERE day BETWEEN $1::date AND $2::date GROUP BY device ORDER BY n DESC`, [start, today]),
    q(`SELECT referrer, COUNT(DISTINCT visitor)::int AS n FROM page_views
        WHERE day BETWEEN $1::date AND $2::date AND referrer IS NOT NULL GROUP BY referrer ORDER BY n DESC LIMIT 8`, [start, today]),
    q(`SELECT theme, COUNT(*)::int AS n FROM documents GROUP BY theme ORDER BY n DESC`),
    q(`SELECT COALESCE(data->'options'->>'tone', 'profesional') AS profile, COUNT(*)::int AS n FROM documents GROUP BY 1 ORDER BY n DESC`),
    q(`SELECT COALESCE(meta->>'mode', 'template') AS mode, COUNT(*)::int AS n, COUNT(*) FILTER (WHERE meta ? 'error')::int AS failed
         FROM events WHERE type = 'generate' AND created_at >= ${ts('$1')} GROUP BY 1`, [start]),
    q(`SELECT u.id, u.name, u.email, SUM(a.count)::int AS n FROM ai_usage a JOIN users u ON u.id = a.user_id
        WHERE a.day BETWEEN $1::date AND $2::date GROUP BY u.id ORDER BY n DESC LIMIT 5`, [start, today]),
    q(`SELECT e.id, e.type, e.meta, e.created_at, u.name, u.email FROM events e LEFT JOIN users u ON u.id = e.user_id
        ORDER BY e.created_at DESC LIMIT 12`),
  ]);

  return {
    range: { days, start, end: today },
    totals: { ...totals.rows[0], visitors: uniq.rows[0].visitors, activeUsers: uniq.rows[0].active_users },
    online: online.rows[0],
    metrics: { views: metric('views'), visitors: metric('visitors'), signups: metric('signups'), generates: metric('generates'), docs: metric('docs') },
    series: cur,
    pages: pages.rows, devices: devices.rows, referrers: refs.rows, themes: themes.rows, profiles: profiles.rows,
    modes: modes.rows, topUsers: topUsers.rows.map((r) => ({ ...r, id: String(r.id) })),
    recent: recent.rows.map((r) => ({ ...r, id: String(r.id) })),
  };
}

// ---------------------------------------------------------------- Pengguna
const USER_SORT = {
  newest: 'u.created_at DESC', oldest: 'u.created_at ASC', name: 'lower(u.name) ASC',
  seen: 'u.last_seen_at DESC NULLS LAST', docs: 'docs DESC, u.id DESC', generates: 'generates DESC, u.id DESC',
};
const USER_FILTER = {
  all: 'TRUE', blocked: 'u.is_blocked', admin: "u.role = 'admin'",
  active: "u.last_seen_at > now() - interval '7 days'", inactive: "(u.last_seen_at IS NULL OR u.last_seen_at < now() - interval '30 days')",
};

async function listUsers(req) {
  const all = req.query.all === '1';
  const sort = USER_SORT[req.query.sort] || USER_SORT.newest;
  const filter = USER_FILTER[req.query.filter] || USER_FILTER.all;
  const search = str(req.query.q, 100);
  const p = page(req);
  const { rows } = await q(`
    SELECT u.id, u.name, u.email, u.role, u.is_blocked, u.ai_limit, u.created_at, u.last_login_at, u.last_seen_at,
           (SELECT COUNT(*) FROM documents d WHERE d.user_id = u.id)::int AS docs,
           (SELECT COALESCE(SUM(count), 0) FROM ai_usage a WHERE a.user_id = u.id)::int AS generates,
           COUNT(*) OVER ()::int AS total
      FROM users u
     WHERE ${filter} AND ($1 = '' OR u.name ILIKE $2 OR u.email ILIKE $2)
     ORDER BY ${sort} LIMIT $3 OFFSET $4`,
  [search, like(search), all ? 10_000 : PER, all ? 0 : (p - 1) * PER]);
  return { users: rows.map(({ total, ...u }) => userOut(u)), total: rows[0]?.total || 0, page: p, per: PER };
}

async function getUser(req) {
  const id = idOf(req);
  const { rows } = await q(`SELECT id, name, email, role, is_blocked, ai_limit, default_theme, created_at, last_login_at, last_seen_at FROM users WHERE id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'Pengguna tidak ditemukan.');
  const [docs, usage, events, today, s] = await Promise.all([
    q(`SELECT id, title, theme, (data ? 'aiAt') AS generated, left(data->>'prompt', 80) AS position, is_public, updated_at
         FROM documents WHERE user_id = $1 ORDER BY updated_at DESC LIMIT 100`, [id]),
    q(`SELECT COALESCE(SUM(count), 0)::int AS total, COALESCE(SUM(count) FILTER (WHERE day > current_date - 30), 0)::int AS last30 FROM ai_usage WHERE user_id = $1`, [id]),
    q(`SELECT id, type, meta, created_at FROM events WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`, [id]),
    q(`SELECT COALESCE(MAX(count), 0)::int AS n FROM ai_usage WHERE user_id = $1 AND day = (now() AT TIME ZONE 'Asia/Jakarta')::date`, [id]),
    getSettings(),
  ]);
  return {
    user: userOut(rows[0]),
    documents: docs.rows.map((d) => ({ ...d, id: String(d.id) })),
    usage: { ...usage.rows[0], today: today.rows[0].n, limit: rows[0].ai_limit || s.ai_daily_limit },
    events: events.rows.map((e) => ({ ...e, id: String(e.id) })),
  };
}

function readUserInput(b, { creating }) {
  const out = {};
  if (b.name !== undefined || creating) {
    out.name = str(b.name, 80);
    if (out.name.length < 2) throw new HttpError(422, 'Nama minimal 2 karakter.');
  }
  if (b.email !== undefined || creating) {
    out.email = str(b.email, 120).toLowerCase();
    if (!GMAIL.test(out.email)) throw new HttpError(422, 'Email harus alamat Gmail.');
  }
  if (b.role !== undefined) {
    if (!['user', 'admin'].includes(b.role)) throw new HttpError(422, 'Peran tidak dikenal.');
    out.role = b.role;
  }
  if (b.is_blocked !== undefined) out.is_blocked = b.is_blocked === true;
  if (b.ai_limit !== undefined) {
    if (b.ai_limit === null || b.ai_limit === '') out.ai_limit = null;
    else {
      const n = parseInt(b.ai_limit, 10);
      if (!(n >= 1 && n <= 1000)) throw new HttpError(422, 'Batas generate khusus harus 1–1000 (kosongkan untuk ikut pengaturan umum).');
      out.ai_limit = n;
    }
  }
  if ((b.password !== undefined && b.password !== '') || creating) {
    const pw = typeof b.password === 'string' ? b.password : '';
    if (pw.length < 8 || pw.length > 72) throw new HttpError(422, 'Password minimal 8 karakter.');
    out.password = pw;
  }
  return out;
}

async function createUser(req, admin) {
  const v = readUserInput(body(req), { creating: true });
  const hash = await bcrypt.hash(v.password, 10);
  const { rows } = await q(
    `INSERT INTO users (name, email, password_hash, role, ai_limit) VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (email) DO NOTHING RETURNING id, name, email, role, is_blocked, ai_limit, created_at`,
    [v.name, v.email, hash, v.role || 'user', v.ai_limit ?? null]);
  if (!rows[0]) throw new HttpError(409, 'Gmail ini sudah terdaftar.');
  await logEvent('admin.user_create', admin.id, { target: String(rows[0].id), email: v.email });
  return { user: userOut(rows[0]) };
}

async function updateUser(req, admin) {
  const id = idOf(req);
  const v = readUserInput(body(req), { creating: false });
  const self = String(admin.id) === id;
  if (self && v.is_blocked) throw new HttpError(422, 'Kamu tidak bisa memblokir akunmu sendiri.');
  if (self && v.role === 'user') throw new HttpError(422, 'Kamu tidak bisa menurunkan peran akunmu sendiri.');
  const sets = [], vals = [];
  const put = (col, val) => { vals.push(val); sets.push(`${col} = $${vals.length}`); };
  for (const k of ['name', 'email', 'role', 'is_blocked', 'ai_limit']) if (k in v) put(k, v[k]);
  if (v.password) put('password_hash', await bcrypt.hash(v.password, 10));
  if (!sets.length) throw new HttpError(422, 'Tidak ada perubahan.');
  vals.push(id);
  let rows;
  try {
    ({ rows } = await q(`UPDATE users SET ${sets.join(', ')} WHERE id = $${vals.length}
      RETURNING id, name, email, role, is_blocked, ai_limit, created_at, last_login_at, last_seen_at`, vals));
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'Gmail ini sudah dipakai akun lain.');
    throw e;
  }
  if (!rows[0]) throw new HttpError(404, 'Pengguna tidak ditemukan.');
  const changes = Object.keys(v).map((k) => (k === 'password' ? 'password' : k));
  await logEvent('admin.user_update', admin.id, { target: id, email: rows[0].email, changes });
  return { user: userOut(rows[0]) };
}

async function deleteUser(req, admin) {
  const id = idOf(req);
  if (String(admin.id) === id) throw new HttpError(422, 'Kamu tidak bisa menghapus akunmu sendiri.');
  const { rows } = await q('DELETE FROM users WHERE id = $1 RETURNING email', [id]);
  if (!rows[0]) throw new HttpError(404, 'Pengguna tidak ditemukan.');
  await logEvent('admin.user_delete', admin.id, { target: id, email: rows[0].email });
  return { ok: true };
}

// ---------------------------------------------------------------- Dokumen
async function listDocuments(req) {
  const search = str(req.query.q, 100);
  const theme = THEME_IDS.includes(req.query.theme) ? req.query.theme : '';
  const status = req.query.status === 'draft' ? `NOT (d.data ? 'aiAt')` : req.query.status === 'ready' ? `d.data ? 'aiAt'` : req.query.status === 'public' ? 'd.is_public' : 'TRUE';
  const userId = /^\d{1,18}$/.test(String(req.query.user || '')) ? String(req.query.user) : '';
  const p = page(req);
  const { rows } = await q(`
    SELECT d.id, d.title, d.theme, d.created_at, d.updated_at, d.user_id, u.name AS owner_name, u.email AS owner_email,
           (d.data ? 'aiAt') AS generated, COALESCE(d.data->'options'->>'tone', 'profesional') AS profile,
           left(d.data->>'prompt', 80) AS position, NULL AS company, d.is_public, d.public_slug, d.views,
           COALESCE(jsonb_array_length(CASE WHEN jsonb_typeof(d.data->'slides') = 'array' THEN d.data->'slides' END), 0)::int AS page_count,
           COUNT(*) OVER ()::int AS total
      FROM documents d JOIN users u ON u.id = d.user_id
     WHERE ${status} AND ($1 = '' OR d.theme = $1) AND ($2 = '' OR d.user_id::text = $2)
       AND ($3 = '' OR d.title ILIKE $4 OR u.email ILIKE $4 OR u.name ILIKE $4 OR d.data->>'prompt' ILIKE $4)
     ORDER BY d.updated_at DESC LIMIT $5 OFFSET $6`,
  [theme, userId, search, like(search), PER, (p - 1) * PER]);
  return { documents: rows.map(({ total, ...d }) => ({ ...d, id: String(d.id), user_id: String(d.user_id) })), total: rows[0]?.total || 0, page: p, per: PER };
}

async function getDocument(req) {
  const { rows } = await q(`SELECT d.id, d.title, d.theme, d.data, d.created_at, d.updated_at, d.user_id, d.is_public, d.public_slug, d.views, u.name AS owner_name, u.email AS owner_email
    FROM documents d JOIN users u ON u.id = d.user_id WHERE d.id = $1`, [idOf(req)]);
  if (!rows[0]) throw new HttpError(404, 'Dokumen tidak ditemukan.');
  return { document: { ...rows[0], id: String(rows[0].id), user_id: String(rows[0].user_id) } };
}

async function updateDocument(req, admin) {
  const id = idOf(req);
  const b = body(req);
  const sets = [], vals = [];
  if (typeof b.title === 'string') { vals.push(str(b.title, 120) || 'CV Tanpa Judul'); sets.push(`title = $${vals.length}`); }
  if (typeof b.theme === 'string') {
    if (!THEME_IDS.includes(b.theme)) throw new HttpError(422, 'Tema tidak dikenal.');
    vals.push(b.theme); sets.push(`theme = $${vals.length}`);
  }
  if (!sets.length) throw new HttpError(422, 'Tidak ada perubahan.');
  vals.push(id);
  const { rows } = await q(`UPDATE documents SET ${sets.join(', ')}, updated_at = now() WHERE id = $${vals.length} RETURNING id, title, theme`, vals);
  if (!rows[0]) throw new HttpError(404, 'Dokumen tidak ditemukan.');
  await logEvent('admin.doc_update', admin.id, { target: id, title: rows[0].title });
  return { document: { ...rows[0], id: String(rows[0].id) } };
}

async function deleteDocument(req, admin) {
  const id = idOf(req);
  const { rows } = await q('DELETE FROM documents WHERE id = $1 RETURNING title', [id]);
  if (!rows[0]) throw new HttpError(404, 'Dokumen tidak ditemukan.');
  await logEvent('admin.doc_delete', admin.id, { target: id, title: rows[0].title });
  return { ok: true };
}

// ---------------------------------------------------------------- Aktivitas & pengaturan
async function listEvents(req) {
  const type = str(req.query.type, 40);
  const p = page(req);
  // $1 selalu dipakai agar tipe parameternya jelas bagi Postgres
  const cond = type === 'admin' ? `(e.type LIKE 'admin.%' AND $1::text = '')` : `($1::text = '' OR e.type = $1::text)`;
  const { rows } = await q(`
    SELECT e.id, e.type, e.meta, e.created_at, e.user_id, u.name, u.email, COUNT(*) OVER ()::int AS total
      FROM events e LEFT JOIN users u ON u.id = e.user_id
     WHERE ${cond} ORDER BY e.created_at DESC LIMIT $2 OFFSET $3`, [type === 'admin' ? '' : type, PER, (p - 1) * PER]);
  return { events: rows.map(({ total, ...e }) => ({ ...e, id: String(e.id), user_id: e.user_id && String(e.user_id) })), total: rows[0]?.total || 0, page: p, per: PER };
}

async function settingsOut() {
  return {
    settings: await getSettings(true),
    system: {
      gemini: !!(process.env.GEMINI_API_KEY || process.env.OPENAI_API_KEY),
      model: process.env.AI_PROVIDER === 'openai' || (!process.env.GEMINI_API_KEY && process.env.OPENAI_API_KEY) ? `OpenAI · ${process.env.OPENAI_MODEL || 'gpt-5-mini'}` : `Gemini · ${process.env.GEMINI_MODEL || 'gemini-2.5-flash'}`,
      photos: photoProvider(),
      adminEmails: adminEmails().length,
      envLimit: parseInt(process.env.AI_DAILY_LIMIT || '20', 10) || 20,
    },
  };
}

// ---------------------------------------------------------------- Router
const GET = { overview, users: listUsers, user: getUser, documents: listDocuments, document: getDocument, events: listEvents, settings: settingsOut };
const POST = { users: createUser };
const PATCH = { user: updateUser, document: updateDocument };
const DELETE = { user: deleteUser, document: deleteDocument };

const handle = (table) => async (req, res) => {
  const admin = await requireAdmin(req);
  const fn = table[String(req.query.r || '')];
  if (!fn) throw new HttpError(404, 'Sumber data admin tidak dikenal.');
  send(res, 200, await fn(req, admin));
};

export default route({
  GET: handle(GET),
  POST: handle(POST),
  PATCH: handle(PATCH),
  DELETE: handle(DELETE),
  async PUT(req, res) {
    const admin = await requireAdmin(req);
    if (req.query.r !== 'settings') throw new HttpError(404, 'Sumber data admin tidak dikenal.');
    let out;
    try { out = await saveSettings(body(req)); } catch (e) { if (typeof e === 'string') throw new HttpError(422, e); throw e; }
    await logEvent('admin.settings', admin.id, { changes: Object.keys(out.saved) });
    send(res, 200, await settingsOut());
  },
});
