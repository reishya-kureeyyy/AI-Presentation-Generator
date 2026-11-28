// Dashboard admin: ringkasan trafik, kelola pengguna & dokumen, log aktivitas, pengaturan.
import { api, $, $$, esc, toast, busy, getMe, logout, timeAgo } from './common.js';
import { THEMES, themeById, renderSlide, visibleSlides } from './themes.js';
import { fitSlide } from './media.js';

const me = await getMe();
if (!me) { location.replace('/masuk?next=/admin'); throw new Error('belum masuk'); }
$('#hello').innerHTML = `Hai, <b>${esc(me.name.split(' ')[0])}</b>`;
$('#logout').addEventListener('click', logout);
if (!me.isAdmin) { $('#denied').hidden = false; throw new Error('bukan admin'); }
$('#adm').hidden = false;

// ================================================================ Utilitas
const C1 = '#5C964F', C2 = '#3D7FC1'; // hijau brand & biru — lolos uji kontras & buta warna
const nf = new Intl.NumberFormat('id-ID');
const num = (n) => nf.format(n || 0);
const PROFILES = { profesional: 'Profesional', santai: 'Santai', edukatif: 'Edukatif', persuasif: 'Persuasif', kreatif: 'Kreatif' };
const PAGES = { '/': 'Beranda', '/masuk': 'Masuk / Daftar', '/daftar': 'Daftar', '/app': 'Presentasi Saya', '/buat': 'Halaman Buat', '/editor': 'Editor', '/p': 'Link publik presentasi', '/404': 'Halaman 404' };
const DEVICES = { desktop: 'Desktop', mobile: 'HP', tablet: 'Tablet' };
const fmtDate = (iso, opt = { day: 'numeric', month: 'short', year: 'numeric' }) => (iso ? new Date(iso).toLocaleDateString('id-ID', opt) : '—');
const fmtDT = (iso) => (iso ? new Date(iso).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—');
const dayLabel = (d) => new Date(d + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short' });
const ago = (iso) => (iso ? timeAgo(iso) : 'belum pernah');
const csvCell = (v) => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };

const SETTING_LABEL = { registration_open: 'pendaftaran', ai_enabled: 'AI', ai_daily_limit: 'batas generate', max_docs_per_user: 'batas presentasi', announcement: 'pengumuman' };
function eventText(e) {
  const m = e.meta || {};
  switch (e.type) {
    case 'register': return 'Mendaftar akun baru';
    case 'login': return 'Masuk';
    case 'generate': return `${{ outline: 'Buat kerangka', slides: 'Buat presentasi', rewrite: 'Tulis ulang slide' }[m.action] || 'AI'} ${m.mode === 'ai' ? `(${m.provider || 'AI'})` : '(mode template)'}${m.topic ? ` — ${m.topic}` : ''}${m.error ? ` (AI gagal: ${String(m.error).slice(0, 90)})` : ''}`;
    case 'admin.user_create': return `Menambah pengguna ${m.email || ''}`;
    case 'admin.user_update': return `Mengubah ${m.email || 'pengguna'} (${(m.changes || []).map((c) => ({ is_blocked: 'status', ai_limit: 'batas generate', role: 'peran', name: 'nama', email: 'email', password: 'password' }[c] || c)).join(', ')})`;
    case 'admin.user_delete': return `Menghapus pengguna ${m.email || ''}`;
    case 'admin.doc_update': return `Mengubah dokumen “${m.title || ''}”`;
    case 'admin.doc_delete': return `Menghapus dokumen “${m.title || ''}”`;
    case 'admin.settings': return `Mengubah pengaturan (${(m.changes || []).map((c) => SETTING_LABEL[c] || c).join(', ')})`;
    default: return e.type;
  }
}
const eventIcon = (t) => (t === 'register' ? '✦' : t === 'login' ? '→' : t === 'generate' ? '✎' : t.startsWith('admin') ? '⚙' : '•');

function pager(total, page, per, onGo) {
  const pages = Math.max(1, Math.ceil(total / per));
  const wrap = document.createElement('div');
  wrap.className = 'pager';
  wrap.innerHTML = `<span class="muted">${num(total)} data · hal. ${page}/${pages}</span>
    <button type="button" class="btn btn--soft btn--xs" data-go="${page - 1}" ${page <= 1 ? 'disabled' : ''}>‹ Sebelumnya</button>
    <button type="button" class="btn btn--soft btn--xs" data-go="${page + 1}" ${page >= pages ? 'disabled' : ''}>Berikutnya ›</button>`;
  wrap.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) onGo(+b.dataset.go); });
  return wrap;
}

function debounce(fn, ms = 300) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }

// ---------------- Modal & konfirmasi
const modal = $('#modal');
function openModal(title, html) {
  $('#modalTitle').textContent = title;
  $('#modalBody').innerHTML = html;
  modal.hidden = false; requestAnimationFrame(() => modal.classList.add('is-in'));
  return $('#modalBody');
}
function closeModal() { modal.classList.remove('is-in'); setTimeout(() => { modal.hidden = true; $('#modalBody').innerHTML = ''; }, 220); }
modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); });

const cf = $('#confirm');
function confirmBox(title, msg, { ok = 'Ya, lanjutkan', danger = true } = {}) {
  $('#cfTitle').textContent = title; $('#cfMsg').textContent = msg;
  const okBtn = $('#cfOk'); okBtn.textContent = ok; okBtn.className = 'btn btn--sm ' + (danger ? 'btn--danger-solid' : 'btn--primary');
  cf.hidden = false; requestAnimationFrame(() => cf.classList.add('is-in'));
  return new Promise((resolve) => {
    const done = (v) => { cf.classList.remove('is-in'); setTimeout(() => (cf.hidden = true), 200); cf.removeEventListener('click', h); resolve(v); };
    const h = (e) => { const b = e.target.closest('[data-cf]'); if (b) done(b.dataset.cf === '1'); else if (e.target === cf) done(false); };
    cf.addEventListener('click', h);
  });
}
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!cf.hidden) cf.querySelector('[data-cf="0"]').click(); else if (!modal.hidden) closeModal();
});

// ================================================================ Grafik (SVG ringan)
const tip = $('#tip');
function showTip(html, x, y) {
  tip.innerHTML = html; tip.hidden = false;
  const r = tip.getBoundingClientRect();
  let left = x + 14, top = y - r.height - 10;
  if (left + r.width > innerWidth - 8) left = x - r.width - 14;
  if (top < 8) top = y + 16;
  tip.style.left = left + 'px'; tip.style.top = top + 'px';
}
const hideTip = () => (tip.hidden = true);

function niceMax(v) {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v)); const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
const xTicks = (n) => { const k = Math.min(n, 6); return [...new Set(Array.from({ length: k }, (_, i) => Math.round((i * (n - 1)) / Math.max(1, k - 1))))]; };

/** Grafik garis multi-seri dengan crosshair + tooltip. */
function lineChart(el, labels, series, { h = 220 } = {}) {
  const W = Math.max(320, el.clientWidth || 640), H = h, L = 40, R = 12, T = 12, B = 26;
  const max = niceMax(Math.max(1, ...series.flatMap((s) => s.values)));
  const n = labels.length;
  const x = (i) => L + (n === 1 ? (W - L - R) / 2 : (i * (W - L - R)) / (n - 1));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const grid = [0, 0.25, 0.5, 0.75, 1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${y(max * f)}" y2="${y(max * f)}" class="cg"/><text x="${L - 6}" y="${y(max * f) + 3.5}" class="ct" text-anchor="end">${num(Math.round(max * f))}</text>`).join('');
  const xl = xTicks(n).map((i) => `<text x="${x(i)}" y="${H - 8}" class="ct" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(dayLabel(labels[i]))}</text>`).join('');
  const paths = series.map((s, si) => {
    const d = s.values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join('');
    const area = si === 0 ? `<path d="${d}L${x(n - 1)},${y(0)}L${x(0)},${y(0)}Z" fill="${s.color}" opacity=".08"/>` : '';
    return `${area}<path d="${d}" fill="none" stroke="${s.color}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
  }).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(series.map((s) => s.name).join(' dan '))} per hari">${grid}${xl}${paths}
    <line class="cx" x1="0" x2="0" y1="${T}" y2="${H - B}" visibility="hidden"/>${series.map((s) => `<circle class="cd" r="4.5" fill="${s.color}" stroke="#fff" stroke-width="2" visibility="hidden"/>`).join('')}
    <rect x="${L}" y="${T}" width="${W - L - R}" height="${H - T - B}" fill="transparent" class="hit"/></svg>`;
  const svg = el.querySelector('svg'), cx = svg.querySelector('.cx'), dots = [...svg.querySelectorAll('.cd')];
  const move = (ev) => {
    const r = svg.getBoundingClientRect(); const px = ((ev.clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(n - 1, Math.round(((px - L) / (W - L - R)) * (n - 1))));
    cx.setAttribute('x1', x(i)); cx.setAttribute('x2', x(i)); cx.setAttribute('visibility', 'visible');
    dots.forEach((d, si) => { d.setAttribute('cx', x(i)); d.setAttribute('cy', y(series[si].values[i])); d.setAttribute('visibility', 'visible'); });
    showTip(`<div class="tt-h">${esc(fmtDate(labels[i] + 'T00:00:00', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))}</div>${series.map((s) => `<div class="tt-r"><i style="background:${s.color}"></i><b>${num(s.values[i])}</b><span>${esc(s.name)}</span></div>`).join('')}`, ev.clientX, ev.clientY);
  };
  const leave = () => { cx.setAttribute('visibility', 'hidden'); dots.forEach((d) => d.setAttribute('visibility', 'hidden')); hideTip(); };
  svg.querySelector('.hit').addEventListener('pointermove', move);
  svg.querySelector('.hit').addEventListener('pointerleave', leave);
}

/** Grafik batang satu seri, tooltip per batang. */
function barChart(el, labels, values, { color = C1, name = '', h = 150 } = {}) {
  const W = Math.max(260, el.clientWidth || 400), H = h, L = 30, R = 6, T = 10, B = 22;
  const max = niceMax(Math.max(1, ...values)); const n = values.length;
  const slot = (W - L - R) / n, bw = Math.max(1, slot - Math.min(6, Math.max(2, slot * 0.25)));
  const y = (v) => T + (H - T - B) * (1 - v / max);
  const grid = [0, 0.5, 1].map((f) => `<line x1="${L}" x2="${W - R}" y1="${y(max * f)}" y2="${y(max * f)}" class="cg"/><text x="${L - 5}" y="${y(max * f) + 3.5}" class="ct" text-anchor="end">${num(Math.round(max * f))}</text>`).join('');
  const bars = values.map((v, i) => {
    const bx = L + i * slot + (slot - bw) / 2, by = y(v), bh = y(0) - by, r = Math.min(4, bw / 2, bh);
    const shape = v > 0 ? `<path d="M${bx},${y(0)}V${by + r}Q${bx},${by} ${bx + r},${by}H${bx + bw - r}Q${bx + bw},${by} ${bx + bw},${by + r}V${y(0)}Z" fill="${color}" class="bar"/>` : '';
    return `<g data-i="${i}">${shape}<rect x="${L + i * slot}" y="${T}" width="${slot}" height="${H - T - B}" fill="transparent"/></g>`;
  }).join('');
  const xl = xTicks(n).map((i) => `<text x="${L + i * slot + slot / 2}" y="${H - 6}" class="ct" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}">${esc(dayLabel(labels[i]))}</text>`).join('');
  el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" role="img" aria-label="${esc(name)} per hari">${grid}${bars}${xl}</svg>`;
  el.querySelector('svg').addEventListener('pointermove', (ev) => {
    const g = ev.target.closest('g[data-i]'); if (!g) return hideTip();
    const i = +g.dataset.i;
    el.querySelectorAll('.bar').forEach((b) => b.classList.remove('is-hover')); g.querySelector('.bar')?.classList.add('is-hover');
    showTip(`<div class="tt-h">${esc(fmtDate(labels[i] + 'T00:00:00', { weekday: 'short', day: 'numeric', month: 'short' }))}</div><div class="tt-r"><i style="background:${color}"></i><b>${num(values[i])}</b><span>${esc(name)}</span></div>`, ev.clientX, ev.clientY);
  });
  el.querySelector('svg').addEventListener('pointerleave', () => { hideTip(); el.querySelectorAll('.bar').forEach((b) => b.classList.remove('is-hover')); });
}

/** Daftar batang horizontal (HTML). */
function hbars(items, { empty = 'Belum ada data.', color = C1 } = {}) {
  if (!items.length) return `<p class="muted small">${empty}</p>`;
  const max = Math.max(1, ...items.map((i) => i.value));
  const total = items.reduce((a, i) => a + i.value, 0) || 1;
  return `<ul class="hb">${items.map((i) => `<li><div class="hb__t"><span>${esc(i.label)}</span><b>${num(i.value)}${i.pct ? ` <em>${Math.round((i.value / total) * 100)}%</em>` : ''}</b></div>
    <div class="hb__bar"><i style="width:${(i.value / max) * 100}%;background:${color}"></i></div></li>`).join('')}</ul>`;
}

// ================================================================ Ringkasan
let days = 30, lastOv = null;
function delta(m) {
  if (!m.prev && !m.value) return '<span class="delta">—</span>';
  if (!m.prev) return '<span class="delta up">baru</span>';
  const p = Math.round(((m.value - m.prev) / m.prev) * 100);
  return `<span class="delta ${p > 0 ? 'up' : p < 0 ? 'down' : ''}" title="dibanding ${days} hari sebelumnya">${p > 0 ? '▲' : p < 0 ? '▼' : '='} ${Math.abs(p)}%</span>`;
}
const tile = (label, m, hint = '') => `<div class="stat"><div class="stat__l">${label}</div><div class="stat__v">${num(m.value)}</div><div class="stat__f">${delta(m)}<span class="muted">${hint}</span></div></div>`;

async function loadOverview() {
  const box = $('#ovBody');
  box.classList.add('is-loading');
  try {
    const o = (lastOv = await api('/api/admin?r=overview&days=' + days));
    const m = o.metrics, t = o.totals;
    const gm = Object.fromEntries(o.modes.map((x) => [x.mode, x]));
    const failed = o.modes.reduce((a, x) => a + x.failed, 0);
    box.innerHTML = `
      <div class="live"><span class="live__dot"></span><b>${num(o.online.visitors)}</b> pengunjung &amp; <b>${num(o.online.users)}</b> pengguna online (5 menit terakhir)
        <span class="muted">· ${esc(fmtDate(o.range.start + 'T00:00:00'))} – ${esc(fmtDate(o.range.end + 'T00:00:00'))}</span></div>
      <div class="stats">
        ${tile('Kunjungan halaman', m.views)}${tile('Pengunjung unik', m.visitors, ' harian')}${tile('Pendaftar baru', m.signups)}
        ${tile('Permintaan AI', m.generates)}${tile('Presentasi dibuat', m.docs)}
      </div>
      <div class="card card--chart">
        <div class="card__h"><h3>Trafik harian</h3><div class="legend"><span><i style="background:${C1}"></i>Kunjungan</span><span><i style="background:${C2}"></i>Pengunjung unik</span></div></div>
        <div id="chTraffic" class="chart"></div>
        <details class="tview"><summary>Lihat sebagai tabel</summary><div class="tscroll"><table class="tbl tbl--mini"><thead><tr><th>Tanggal</th><th>Kunjungan</th><th>Pengunjung</th><th>Pendaftar</th><th>AI</th><th>Presentasi</th></tr></thead>
          <tbody>${[...o.series].reverse().map((r) => `<tr><td>${esc(dayLabel(r.day))}</td><td>${num(r.views)}</td><td>${num(r.visitors)}</td><td>${num(r.signups)}</td><td>${num(r.generates)}</td><td>${num(r.docs)}</td></tr>`).join('')}</tbody></table></div></details>
      </div>
      <div class="grid-2">
        <div class="card"><div class="card__h"><h3>Pendaftar baru per hari</h3></div><div id="chSignups" class="chart"></div></div>
        <div class="card"><div class="card__h"><h3>Permintaan AI per hari</h3></div><div id="chGen" class="chart"></div></div>
      </div>
      <div class="grid-3">
        <div class="card"><div class="card__h"><h3>Total</h3></div>
          <dl class="kv"><dt>Pengguna</dt><dd>${num(t.users)}${t.blocked ? ` <span class="pill pill--warn">${num(t.blocked)} diblokir</span>` : ''}</dd>
          <dt>Pengguna aktif (periode ini)</dt><dd>${num(t.activeUsers)}</dd><dt>Presentasi</dt><dd>${num(t.documents)}</dd>
          <dt>Presentasi dibuat AI</dt><dd>${num(t.generated_docs)}</dd><dt>Presentasi publik</dt><dd>${num(t.public_docs)} <span class="muted">(${num(t.public_views)}× dilihat)</span></dd><dt>Bantuan AI sepanjang waktu</dt><dd>${num(t.generates_all)}</dd>
          <dt>Pengunjung unik (periode ini)</dt><dd>${num(t.visitors)}</dd></dl></div>
        <div class="card"><div class="card__h"><h3>Halaman teratas</h3></div>${hbars(o.pages.map((p) => ({ label: PAGES[p.path] || p.path, value: p.views })))}</div>
        <div class="card"><div class="card__h"><h3>Perangkat pengunjung</h3></div>${hbars(o.devices.map((d) => ({ label: DEVICES[d.device] || d.device, value: d.n, pct: 1 })), { color: C2 })}
          <div class="card__h" style="margin-top:1rem"><h3>Sumber rujukan</h3></div>${hbars(o.referrers.map((r) => ({ label: r.referrer, value: r.n })), { empty: 'Belum ada (kebanyakan kunjungan langsung).', color: C2 })}</div>
        <div class="card"><div class="card__h"><h3>Tema terpopuler</h3></div>${hbars(o.themes.slice(0, 8).map((x) => ({ label: themeById(x.theme).name, value: x.n })))}</div>
        <div class="card"><div class="card__h"><h3>Gaya presentasi</h3></div>${hbars(o.profiles.map((x) => ({ label: PROFILES[x.profile] || x.profile, value: x.n, pct: 1 })), { color: C2 })}
          <div class="card__h" style="margin-top:1rem"><h3>Mode AI (periode ini)</h3></div>
          <dl class="kv"><dt>Dengan AI (Gemini)</dt><dd>${num(gm.ai?.n)}</dd><dt>Mode template</dt><dd>${num(gm.template?.n)}</dd>
          <dt>AI gagal → template</dt><dd>${failed ? `<span class="pill pill--warn">${num(failed)}</span>` : '0'}</dd></dl></div>
        <div class="card"><div class="card__h"><h3>Pengguna paling aktif</h3></div>
          ${o.topUsers.length ? `<ol class="rank">${o.topUsers.map((u) => `<li><button type="button" class="linkish" data-user="${u.id}">${esc(u.name)}</button><span class="muted">${esc(u.email)}</span><b>${num(u.n)}×</b></li>`).join('')}</ol>` : '<p class="muted small">Belum ada generate pada periode ini.</p>'}</div>
      </div>
      <div class="card"><div class="card__h"><h3>Aktivitas terbaru</h3><button type="button" class="btn btn--soft btn--xs" data-goto="events">Lihat semua →</button></div>${eventsList(o.recent)}</div>`;
    drawOverviewCharts();
  } catch (e) {
    box.innerHTML = `<div class="empty">${esc(e.message)} <button class="btn btn--soft btn--sm" type="button" id="ovRetry">Coba lagi</button></div>`;
    $('#ovRetry')?.addEventListener('click', loadOverview);
  } finally { box.classList.remove('is-loading'); }
}
function drawOverviewCharts() {
  if (!lastOv || $('#tab-overview').hidden || !$('#chTraffic')) return;
  const s = lastOv.series, labels = s.map((r) => r.day);
  lineChart($('#chTraffic'), labels, [{ name: 'Kunjungan', color: C1, values: s.map((r) => r.views) }, { name: 'Pengunjung unik', color: C2, values: s.map((r) => r.visitors) }]);
  barChart($('#chSignups'), labels, s.map((r) => r.signups), { name: 'Pendaftar baru', color: C1 });
  barChart($('#chGen'), labels, s.map((r) => r.generates), { name: 'Permintaan AI', color: C2 });
}
addEventListener('resize', debounce(drawOverviewCharts, 200));

$('#range').addEventListener('click', (e) => {
  const b = e.target.closest('[data-days]'); if (!b) return;
  days = +b.dataset.days;
  $$('#range button').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  loadOverview();
});
$('#refresh').addEventListener('click', loadOverview);
$('#ovBody').addEventListener('click', (e) => {
  const u = e.target.closest('[data-user]'); if (u) return openUser(u.dataset.user);
  const g = e.target.closest('[data-goto]'); if (g) setTab(g.dataset.goto);
});

function eventsList(list) {
  if (!list.length) return '<p class="muted small">Belum ada aktivitas.</p>';
  return `<ul class="evs">${list.map((e) => `<li class="ev ev--${esc(e.type.split('.')[0])}"><span class="ev__ic">${eventIcon(e.type)}</span>
    <div class="ev__b"><div>${e.name ? `<b>${esc(e.name)}</b> · ` : ''}${esc(eventText(e))}</div><div class="muted">${e.email ? esc(e.email) + ' · ' : ''}${esc(fmtDT(e.created_at))}</div></div></li>`).join('')}</ul>`;
}

// ================================================================ Pengguna
const U = { page: 1, q: '', filter: 'all', sort: 'newest' };
async function loadUsers() {
  const box = $('#uList');
  box.classList.add('is-loading');
  try {
    const qs = new URLSearchParams({ r: 'users', page: U.page, q: U.q, filter: U.filter, sort: U.sort });
    const { users, total, page, per } = await api('/api/admin?' + qs);
    if (!users.length) { box.innerHTML = '<div class="empty">Tidak ada pengguna yang cocok.</div>'; return; }
    box.innerHTML = `<div class="tscroll"><table class="tbl"><thead><tr><th>Pengguna</th><th>Peran / Status</th><th class="r">Presentasi</th><th class="r">Permintaan AI</th><th>Terakhir aktif</th><th>Terdaftar</th><th></th></tr></thead><tbody>
      ${users.map((u) => `<tr data-user="${u.id}" class="${u.is_blocked ? 'is-dim' : ''}">
        <td><div class="who"><span class="avatar">${esc(initials(u.name))}</span><div><b>${esc(u.name)}</b>${String(u.id) === String(me.id) ? ' <span class="pill">Kamu</span>' : ''}<div class="muted">${esc(u.email)}</div></div></div></td>
        <td>${u.isAdmin ? '<span class="pill pill--admin">Admin</span> ' : ''}${u.is_blocked ? '<span class="pill pill--bad">Diblokir</span>' : '<span class="pill">Aktif</span>'}${u.ai_limit ? ` <span class="pill pill--info" title="Batas generate khusus">${u.ai_limit}/hari</span>` : ''}</td>
        <td class="r">${num(u.docs)}</td><td class="r">${num(u.generates)}</td>
        <td>${esc(ago(u.last_seen_at || u.last_login_at))}</td><td>${esc(fmtDate(u.created_at))}</td>
        <td class="r"><button type="button" class="btn btn--ghost btn--xs" data-open="${u.id}">Kelola</button></td></tr>`).join('')}
      </tbody></table></div>`;
    box.append(pager(total, page, per, (p) => { U.page = p; loadUsers(); }));
  } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  finally { box.classList.remove('is-loading'); }
}
const initials = (n) => String(n || '?').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
$('#uQ').addEventListener('input', debounce((e) => { U.q = e.target.value.trim(); U.page = 1; loadUsers(); }));
$('#uFilter').addEventListener('change', (e) => { U.filter = e.target.value; U.page = 1; loadUsers(); });
$('#uSort').addEventListener('change', (e) => { U.sort = e.target.value; U.page = 1; loadUsers(); });
$('#uList').addEventListener('click', (e) => { const r = e.target.closest('[data-user]'); if (r) openUser(r.dataset.user); });

$('#addUser').addEventListener('click', () => {
  const body = openModal('Tambah pengguna', `<form id="fNew" class="form-grid" novalidate>
    <div class="field"><label for="nName">Nama</label><input id="nName" maxlength="80" required></div>
    <div class="field"><label for="nEmail">Gmail</label><input id="nEmail" type="email" maxlength="120" placeholder="nama@gmail.com" required></div>
    <div class="field"><label for="nPw">Password awal</label><input id="nPw" type="text" minlength="8" maxlength="72" placeholder="Minimal 8 karakter" required>
      <div class="field__hint">Berikan ke pengguna, minta ia menggantinya nanti.</div></div>
    <div class="field"><label for="nRole">Peran</label><select id="nRole" class="input"><option value="user">Pengguna</option><option value="admin">Admin</option></select></div>
    <div class="alert alert--error" id="nErr" hidden></div>
    <div class="form-actions"><button type="button" class="btn btn--soft btn--sm" data-close>Batal</button><button class="btn btn--primary btn--sm" id="nSave">Simpan</button></div></form>`);
  $('#nPw', body).value = Math.random().toString(36).slice(2, 8) + Math.random().toString(36).slice(2, 6).toUpperCase();
  $('#fNew', body).addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = $('#nSave'); busy(btn, true); $('#nErr').hidden = true;
    try {
      await api('/api/admin?r=users', { method: 'POST', body: { name: $('#nName').value, email: $('#nEmail').value, password: $('#nPw').value, role: $('#nRole').value } });
      toast('Pengguna ditambahkan', 'ok'); closeModal(); U.page = 1; loadUsers();
    } catch (er) { $('#nErr').textContent = er.message; $('#nErr').hidden = false; busy(btn, false); }
  });
});

$('#exportUsers').addEventListener('click', async (e) => {
  const btn = e.currentTarget; busy(btn, true);
  try {
    const qs = new URLSearchParams({ r: 'users', all: '1', q: U.q, filter: U.filter, sort: U.sort });
    const { users } = await api('/api/admin?' + qs);
    const head = ['ID', 'Nama', 'Gmail', 'Peran', 'Status', 'Batas generate khusus', 'Dokumen', 'Generate', 'Terdaftar', 'Login terakhir', 'Terakhir aktif'];
    const rows = users.map((u) => [u.id, u.name, u.email, u.isAdmin ? 'admin' : 'user', u.is_blocked ? 'diblokir' : 'aktif', u.ai_limit || '', u.docs, u.generates, u.created_at, u.last_login_at || '', u.last_seen_at || '']);
    const csv = '﻿' + [head, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `pengguna-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(`${num(users.length)} pengguna diekspor`, 'ok');
  } catch (er) { toast(er.message, 'error'); } finally { busy(btn, false); }
});

async function openUser(id) {
  const body = openModal('Kelola pengguna', '<div class="empty">Memuat…</div>');
  let d;
  try { d = await api('/api/admin?r=user&id=' + id); } catch (e) { body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const u = d.user, self = String(u.id) === String(me.id);
  $('#modalTitle').textContent = u.name;
  body.innerHTML = `
    <div class="ud">
      <div class="ud__stats">
        <div><b>${num(d.documents.length)}</b><span>Presentasi</span></div><div><b>${num(d.usage.total)}</b><span>Generate total</span></div>
        <div><b>${num(d.usage.today)}/${num(d.usage.limit)}</b><span>Generate hari ini</span></div><div><b>${esc(ago(u.last_seen_at))}</b><span>Terakhir aktif</span></div>
      </div>
      <p class="muted small">Terdaftar ${esc(fmtDT(u.created_at))} · Login terakhir ${esc(fmtDT(u.last_login_at))}${u.lockedAdmin ? ' · <b>Admin utama</b> (diatur lewat ADMIN_EMAILS)' : ''}</p>
      <form id="fUser" class="form-grid form-grid--2" novalidate>
        <div class="field"><label for="uName">Nama</label><input id="uName" maxlength="80" value="${esc(u.name)}"></div>
        <div class="field"><label for="uEmail">Gmail</label><input id="uEmail" type="email" maxlength="120" value="${esc(u.email)}"></div>
        <div class="field"><label for="uRole">Peran</label><select id="uRole" class="input" ${self || u.lockedAdmin ? 'disabled' : ''}>
          <option value="user" ${u.role !== 'admin' ? 'selected' : ''}>Pengguna</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Admin</option></select>
          ${u.lockedAdmin ? '<div class="field__hint">Selalu admin karena tercantum di ADMIN_EMAILS.</div>' : self ? '<div class="field__hint">Tidak bisa mengubah peran sendiri.</div>' : ''}</div>
        <div class="field"><label for="uLimit">Batas generate per hari <span class="opt">(opsional)</span></label><input id="uLimit" type="number" min="1" max="1000" value="${u.ai_limit ?? ''}" placeholder="Ikut pengaturan umum">
          <div class="field__hint">Kosongkan untuk memakai batas umum.</div></div>
        <div class="field"><label for="uPw">Reset password <span class="opt">(opsional)</span></label><input id="uPw" type="text" maxlength="72" placeholder="Isi untuk mengganti password"></div>
        <div class="field"><label>Status akun</label><label class="switch"><input type="checkbox" id="uBlocked" ${u.is_blocked ? 'checked' : ''} ${self ? 'disabled' : ''}><span></span>Blokir akun (tidak bisa masuk)</label></div>
        <div class="alert alert--error" id="uErr" hidden style="grid-column:1/-1"></div>
        <div class="form-actions" style="grid-column:1/-1">
          ${self ? '' : '<button type="button" class="btn btn--danger btn--sm" id="uDel" style="margin-right:auto">Hapus pengguna</button>'}
          <button type="button" class="btn btn--soft btn--sm" data-close>Tutup</button><button class="btn btn--primary btn--sm" id="uSave">Simpan perubahan</button></div>
      </form>
      <h3 class="ud__h">Dokumen (${num(d.documents.length)})</h3>
      ${d.documents.length ? `<ul class="mini-docs">${d.documents.map((x) => `<li><div><b>${esc(x.title)}</b><span class="muted">${esc(themeById(x.theme).name)}${x.position ? ' · ' + esc(x.position) : ''} · ${esc(timeAgo(x.updated_at))}</span></div>
        ${x.generated ? '<span class="pill">Siap</span>' : '<span class="pill pill--warn">Draf</span>'}<button type="button" class="btn btn--ghost btn--xs" data-doc="${x.id}">Lihat</button></li>`).join('')}</ul>` : '<p class="muted small">Belum punya dokumen.</p>'}
      <h3 class="ud__h">Aktivitas terakhir</h3>${eventsList(d.events.map((e) => ({ ...e, name: '', email: '' })))}
    </div>`;

  $('#fUser').addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = $('#uSave'); busy(btn, true); $('#uErr').hidden = true;
    const patch = {};
    if ($('#uName').value.trim() !== u.name) patch.name = $('#uName').value;
    if ($('#uEmail').value.trim().toLowerCase() !== u.email) patch.email = $('#uEmail').value;
    if (!$('#uRole').disabled && $('#uRole').value !== (u.role === 'admin' ? 'admin' : 'user')) patch.role = $('#uRole').value;
    if (!$('#uBlocked').disabled && $('#uBlocked').checked !== u.is_blocked) patch.is_blocked = $('#uBlocked').checked;
    const lim = $('#uLimit').value.trim();
    if ((lim || null) != (u.ai_limit ?? null)) patch.ai_limit = lim || null;
    if ($('#uPw').value) patch.password = $('#uPw').value;
    if (!Object.keys(patch).length) { busy(btn, false); return toast('Tidak ada perubahan.'); }
    if (patch.is_blocked && !(await confirmBox('Blokir pengguna?', `${u.name} akan langsung keluar dan tidak bisa masuk sampai blokir dibuka.`, { ok: 'Blokir' }))) { busy(btn, false); return; }
    try {
      await api('/api/admin?r=user&id=' + u.id, { method: 'PATCH', body: patch });
      toast('Perubahan disimpan', 'ok'); closeModal(); loadUsers();
    } catch (er) { $('#uErr').textContent = er.message; $('#uErr').hidden = false; busy(btn, false); }
  });
  $('#uDel')?.addEventListener('click', async () => {
    if (!(await confirmBox('Hapus pengguna ini?', `Akun ${u.email} beserta ${d.documents.length} dokumennya akan dihapus permanen. Tindakan ini tidak bisa dibatalkan.`, { ok: 'Hapus permanen' }))) return;
    try { await api('/api/admin?r=user&id=' + u.id, { method: 'DELETE' }); toast('Pengguna dihapus', 'ok'); closeModal(); loadUsers(); }
    catch (er) { toast(er.message, 'error'); }
  });
  body.querySelectorAll('[data-doc]').forEach((b) => b.addEventListener('click', () => openDoc(b.dataset.doc)));
}

// ================================================================ Dokumen
const D = { page: 1, q: '', theme: '', status: '', user: '', userLabel: '' };
$('#dTheme').insertAdjacentHTML('beforeend', THEMES.map((t) => `<option value="${t.id}">${esc(t.name)}</option>`).join(''));
async function loadDocs() {
  const box = $('#dList');
  box.classList.add('is-loading');
  const chip = $('#dUserChip');
  chip.hidden = !D.user;
  if (D.user) chip.innerHTML = `Milik: <b>${esc(D.userLabel)}</b> <button type="button" class="linkish" id="dUserClear">hapus filter ×</button>`;
  try {
    const qs = new URLSearchParams({ r: 'documents', page: D.page, q: D.q, theme: D.theme, status: D.status, user: D.user });
    const { documents, total, page, per } = await api('/api/admin?' + qs);
    if (!documents.length) { box.innerHTML = '<div class="empty">Tidak ada dokumen yang cocok.</div>'; return; }
    box.innerHTML = `<div class="tscroll"><table class="tbl"><thead><tr><th>Dokumen</th><th>Pemilik</th><th>Tema</th><th>Status</th><th>Diubah</th><th></th></tr></thead><tbody>
      ${documents.map((x) => `<tr><td><b>${esc(x.title)}</b><div class="muted">${esc(PROFILES[x.profile] || '')} · ${num(x.page_count)} slide${x.position ? ' · ' + esc(x.position) : ''}</div></td>
        <td><button type="button" class="linkish" data-owner="${x.user_id}" data-label="${esc(x.owner_name)}">${esc(x.owner_name)}</button><div class="muted">${esc(x.owner_email)}</div></td>
        <td><span class="tcard__sw">${themeById(x.theme).sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span> ${esc(themeById(x.theme).name)}</td>
        <td>${x.is_public ? `<a class="pill pill--info" href="/p/${esc(x.public_slug)}" target="_blank" rel="noopener">Publik ↗ ${num(x.views)}×</a>` : x.generated ? '<span class="pill">Dirapikan AI</span>' : '<span class="pill pill--warn">Draf</span>'}</td>
        <td>${esc(timeAgo(x.updated_at))}</td>
        <td class="r nowrap"><button type="button" class="btn btn--ghost btn--xs" data-doc="${x.id}">Lihat</button> <button type="button" class="btn btn--danger btn--xs" data-del="${x.id}" data-title="${esc(x.title)}" title="Hapus">🗑</button></td></tr>`).join('')}
      </tbody></table></div>`;
    box.append(pager(total, page, per, (p) => { D.page = p; loadDocs(); }));
  } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  finally { box.classList.remove('is-loading'); }
}
$('#dQ').addEventListener('input', debounce((e) => { D.q = e.target.value.trim(); D.page = 1; loadDocs(); }));
$('#dTheme').addEventListener('change', (e) => { D.theme = e.target.value; D.page = 1; loadDocs(); });
$('#dStatus').addEventListener('change', (e) => { D.status = e.target.value; D.page = 1; loadDocs(); });
$('#dUserChip').addEventListener('click', (e) => { if (e.target.id === 'dUserClear') { D.user = ''; D.page = 1; loadDocs(); } });
$('#dList').addEventListener('click', async (e) => {
  const o = e.target.closest('[data-owner]'); if (o) { D.user = o.dataset.owner; D.userLabel = o.dataset.label; D.page = 1; return loadDocs(); }
  const v = e.target.closest('[data-doc]'); if (v) return openDoc(v.dataset.doc);
  const del = e.target.closest('[data-del]');
  if (del) {
    if (!(await confirmBox('Hapus dokumen?', `“${del.dataset.title}” akan dihapus permanen dari akun pemiliknya.`, { ok: 'Hapus' }))) return;
    try { await api('/api/admin?r=document&id=' + del.dataset.del, { method: 'DELETE' }); toast('Dokumen dihapus', 'ok'); loadDocs(); }
    catch (er) { toast(er.message, 'error'); }
  }
});

async function openDoc(id) {
  const body = openModal('Dokumen', '<div class="empty">Memuat…</div>');
  let doc;
  try { ({ document: doc } = await api('/api/admin?r=document&id=' + id)); } catch (e) { body.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const data = doc.data || {};
  $('#modalTitle').textContent = doc.title;
  body.innerHTML = `
    <p class="muted small">Milik <b>${esc(doc.owner_name)}</b> (${esc(doc.owner_email)}) · dibuat ${esc(fmtDT(doc.created_at))} · diubah ${esc(fmtDT(doc.updated_at))}</p>
    <form id="fDoc" class="form-grid form-grid--doc">
      <div class="field"><label for="docTitle">Judul</label><input id="docTitle" maxlength="120" value="${esc(doc.title)}"></div>
      <div class="field"><label for="docTheme">Tema</label><select id="docTheme" class="input">${THEMES.map((t) => `<option value="${t.id}" ${t.id === doc.theme ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></div>
      <button class="btn btn--primary btn--sm" id="docSave">Simpan</button>
    </form>
    <div class="stage-nav" style="justify-content:center;margin:.6rem 0"><button type="button" class="btn btn--soft btn--xs" id="pvPrev">‹</button><span id="pvInfo"></span><button type="button" class="btn btn--soft btn--xs" id="pvNext">›</button></div>
    <div class="slide-wrap" id="pvWrap"><div class="scaler" id="pvScaler"></div></div>`;
  const vis = visibleSlides(data);
  let pv = 0, fit;
  const draw = () => {
    const theme = $('#docTheme').value;
    if (!vis.length) { $('#pvScaler').innerHTML = '<p class="muted" style="padding:2rem">Belum ada slide.</p>'; return; }
    pv = (pv + vis.length) % vis.length;
    $('#pvScaler').innerHTML = renderSlide(data, vis[pv], theme, pv + 1, vis.length);
    $('#pvInfo').textContent = `${pv + 1} / ${vis.length}`;
    fit ||= fitSlide($('#pvWrap'), $('#pvScaler')); fit();
  };
  requestAnimationFrame(draw);
  $('#pvPrev').addEventListener('click', () => { pv--; draw(); });
  $('#pvNext').addEventListener('click', () => { pv++; draw(); });
  $('#docTheme').addEventListener('change', draw);
  $('#fDoc').addEventListener('submit', async (e) => {
    e.preventDefault(); const btn = $('#docSave'); busy(btn, true);
    try {
      await api('/api/admin?r=document&id=' + doc.id, { method: 'PATCH', body: { title: $('#docTitle').value, theme: $('#docTheme').value } });
      toast('Dokumen disimpan', 'ok'); $('#modalTitle').textContent = $('#docTitle').value;
      if (!$('#tab-documents').hidden) loadDocs();
    } catch (er) { toast(er.message, 'error'); } finally { busy(btn, false); }
  });
}

// ================================================================ Aktivitas
const E = { page: 1, type: '' };
async function loadEvents() {
  const box = $('#eList');
  box.classList.add('is-loading');
  try {
    const { events, total, page, per } = await api('/api/admin?' + new URLSearchParams({ r: 'events', page: E.page, type: E.type }));
    box.innerHTML = `<div class="card">${eventsList(events)}</div>`;
    if (total) box.append(pager(total, page, per, (p) => { E.page = p; loadEvents(); }));
  } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
  finally { box.classList.remove('is-loading'); }
}
$('#eType').addEventListener('change', (e) => { E.type = e.target.value; E.page = 1; loadEvents(); });

// ================================================================ Pengaturan
async function loadSettings() {
  const box = $('#sBody');
  try {
    const { settings: s, system } = await api('/api/admin?r=settings');
    box.innerHTML = `
      <div class="grid-2 grid-2--settings">
        <form class="card" id="fSet" novalidate>
          <div class="card__h"><h3>Fitur &amp; batas</h3></div>
          <div class="form-grid">
            <label class="switch"><input type="checkbox" id="sReg" ${s.registration_open ? 'checked' : ''}><span></span><div><b>Pendaftaran akun baru dibuka</b><div class="field__hint">Matikan untuk sementara menutup pendaftaran. Akun lama tetap bisa masuk.</div></div></label>
            <label class="switch"><input type="checkbox" id="sAi" ${s.ai_enabled ? 'checked' : ''}><span></span><div><b>Bantuan AI aktif</b><div class="field__hint">Matikan untuk menghemat kuota API: kerangka & slide dibuat dengan template otomatis.</div></div></label>
            <div class="grid2">
              <div class="field"><label for="sLimit">Batas permintaan AI per akun per hari</label><input id="sLimit" type="number" min="1" max="1000" value="${s.ai_daily_limit}"><div class="field__hint">Bisa diatur khusus per pengguna di menu Pengguna.</div></div>
              <div class="field"><label for="sDocs">Maksimal presentasi per akun</label><input id="sDocs" type="number" min="1" max="500" value="${s.max_docs_per_user}"></div>
            </div>
            <div class="field"><label for="sAnn">Pengumuman di situs <span class="opt">(opsional)</span></label><textarea id="sAnn" rows="2" maxlength="280" placeholder="mis. Fitur baru: tema Ocean Blue sudah tersedia!">${esc(s.announcement)}</textarea>
              <div class="field__hint">Tampil sebagai pita hijau di atas semua halaman. Kosongkan untuk menyembunyikan. <span id="sAnnN"></span></div></div>
            <div class="form-actions"><button class="btn btn--primary btn--sm" id="sSave">Simpan pengaturan</button></div>
          </div>
        </form>
        <div class="card">
          <div class="card__h"><h3>Status sistem</h3></div>
          <dl class="kv">
            <dt>API key AI</dt><dd>${system.gemini ? '<span class="pill">✓ Terpasang</span>' : '<span class="pill pill--warn">Belum diisi</span>'}</dd>
            <dt>Model AI</dt><dd><code>${esc(system.model)}</code></dd>
            <dt>Foto otomatis</dt><dd>${system.photos ? `<span class="pill">✓ ${system.photos === 'unsplash' ? 'Unsplash' : 'Pexels'}</span>` : '<span class="pill pill--warn">UNSPLASH_ACCESS_KEY belum diisi</span>'}</dd>
            <dt>Admin utama (ADMIN_EMAILS)</dt><dd>${num(system.adminEmails)} email</dd>
            <dt>AI_DAILY_LIMIT di Vercel</dt><dd>${num(system.envLimit)} (dipakai sampai diubah di sini)</dd>
          </dl>
          <p class="muted small" style="margin-top:.8rem">Perubahan pengaturan berlaku untuk semua pengunjung paling lambat 15 detik. API key dan admin utama diatur lewat Environment Variables di Vercel.</p>
        </div>
      </div>`;
    const cnt = () => ($('#sAnnN').textContent = `${$('#sAnn').value.length}/280`);
    $('#sAnn').addEventListener('input', cnt); cnt();
    $('#fSet').addEventListener('submit', async (e) => {
      e.preventDefault(); const btn = $('#sSave'); busy(btn, true);
      try {
        await api('/api/admin?r=settings', { method: 'PUT', body: {
          registration_open: $('#sReg').checked, ai_enabled: $('#sAi').checked,
          ai_daily_limit: $('#sLimit').value, max_docs_per_user: $('#sDocs').value, announcement: $('#sAnn').value,
        } });
        toast('Pengaturan disimpan', 'ok');
      } catch (er) { toast(er.message, 'error'); } finally { busy(btn, false); }
    });
  } catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}

// ================================================================ Tab
const loaded = {};
const LOADERS = { overview: loadOverview, users: loadUsers, documents: loadDocs, events: loadEvents, settings: loadSettings };
function setTab(t) {
  if (!LOADERS[t]) t = 'overview';
  $$('.adm__nav button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === t)));
  $$('.adm__tab').forEach((s) => (s.hidden = s.id !== 'tab-' + t));
  history.replaceState(null, '', '#' + t);
  if (!loaded[t] || t === 'events') { loaded[t] = true; LOADERS[t](); } else if (t === 'overview') drawOverviewCharts();
}
$$('.adm__nav button').forEach((b) => b.addEventListener('click', () => setTab(b.dataset.tab)));
setTab(location.hash.slice(1) || 'overview');
