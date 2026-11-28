// Utilitas bersama: API, toast, fade-up, skala pratinjau A4.
document.documentElement.classList.add('js');

export async function api(path, { method = 'GET', body } = {}) {
  // Server menolak request pengubah data tanpa JSON (perlindungan CSRF), jadi DELETE pun kirim {}
  if (body === undefined && method !== 'GET') body = {};
  const opt = { method, headers: {}, credentials: 'same-origin' };
  if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
  let r;
  try { r = await fetch(path, opt); } catch { throw Object.assign(new Error('Koneksi terputus. Periksa internet kamu.'), { status: 0 }); }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || `Terjadi kesalahan (${r.status}).`), { status: r.status });
  return j;
}

export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function toast(msg, type = '') {
  let st = $('.toast-stack');
  if (!st) { st = document.createElement('div'); st.className = 'toast-stack'; st.setAttribute('role', 'status'); document.body.appendChild(st); }
  const t = document.createElement('div');
  t.className = 'toast' + (type ? ' toast--' + type : '');
  t.textContent = msg;
  st.appendChild(t);
  requestAnimationFrame(() => t.classList.add('is-in'));
  setTimeout(() => { t.classList.remove('is-in'); setTimeout(() => t.remove(), 300); }, type === 'error' ? 4500 : 2600);
}

let io;
export function fadeUp(root = document) {
  const els = $$('.fade-up:not(.is-in)', root);
  if (!('IntersectionObserver' in window)) return els.forEach((e) => e.classList.add('is-in'));
  io ||= new IntersectionObserver((ents) => ents.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -5% 0px' });
  els.forEach((e) => io.observe(e));
}

/** Skalakan elemen A4 (794px) agar pas dengan lebar wadah. */
export function fitScale(wrap, scaler, base = 794) {
  const apply = () => {
    const w = wrap.clientWidth || base;
    const s = Math.min(1, w / base);
    scaler.style.width = base + 'px';
    scaler.style.transform = `scale(${s})`;
    wrap.style.height = scaler.firstElementChild ? scaler.firstElementChild.offsetHeight * s + 'px' : '';
  };
  apply();
  if (!wrap.__ro) { wrap.__ro = new ResizeObserver(apply); wrap.__ro.observe(wrap); }
  return apply;
}

export function busy(btn, on) { if (!btn) return; btn.setAttribute('aria-busy', on ? 'true' : 'false'); btn.disabled = !!on; }

export async function getMe() {
  try { return (await api('/api/auth/me')).user; } catch { return null; }
}

export async function logout() {
  try { await api('/api/auth/logout', { method: 'POST', body: {} }); } catch {}
  location.href = '/';
}

export const timeAgo = (iso) => {
  const s = (Date.now() - new Date(iso)) / 1000;
  if (s < 60) return 'baru saja';
  if (s < 3600) return Math.floor(s / 60) + ' menit lalu';
  if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
  if (s < 86400 * 30) return Math.floor(s / 86400) + ' hari lalu';
  return new Date(iso).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

/** Tampilkan nama user / tombol masuk di navbar. */
export async function initNav() {
  const me = await getMe();
  const cta = $('.nav__cta');
  if (cta && me) {
    cta.innerHTML = `<span class="nav__user">Hai, <b>${esc(me.name.split(' ')[0])}</b></span>${me.isAdmin ? '<a class="btn btn--soft btn--sm" href="/admin">Admin</a>' : ''}<a class="btn btn--primary btn--sm" href="/app">Presentasi Saya</a>`;
  }
  return me;
}

/**
 * Catat kunjungan (statistik admin) sekaligus ambil pengaturan publik.
 * `site` = Promise<{ announcement, registrationOpen }>.
 */
export const site = (async () => {
  const fallback = { announcement: '', registrationOpen: true };
  if (location.pathname.startsWith('/admin')) return fallback;
  try {
    const r = await fetch('/api/site', {
      method: 'POST', keepalive: true, credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: document.querySelector('[data-page]')?.dataset.page || location.pathname, ref: document.referrer }),
    });
    return r.ok ? await r.json() : fallback;
  } catch { return fallback; }
})();

// Banner pengumuman dari admin (bisa ditutup; muncul lagi bila isinya berubah)
site.then(({ announcement }) => {
  const shell = $('.shell');
  if (!announcement || !shell) return;
  let closed = '';
  try { closed = sessionStorage.getItem('slides-ann') || ''; } catch {}
  if (closed === announcement) return;
  const bar = document.createElement('div');
  bar.className = 'announce';
  bar.setAttribute('role', 'status');
  const txt = document.createElement('span');
  txt.textContent = announcement;
  const x = document.createElement('button');
  x.type = 'button'; x.setAttribute('aria-label', 'Tutup pengumuman'); x.textContent = '×';
  x.addEventListener('click', () => { bar.remove(); try { sessionStorage.setItem('slides-ann', announcement); } catch {} });
  bar.append(txt, x);
  shell.prepend(bar);
});

$$('[data-year]').forEach((e) => (e.textContent = new Date().getFullYear()));
fadeUp();
