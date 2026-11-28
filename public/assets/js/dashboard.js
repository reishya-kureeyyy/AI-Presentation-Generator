import { api, $, $$, esc, toast, fadeUp, busy, getMe, logout, timeAgo } from './common.js';
import { THEMES, themeById, renderSlide } from './themes.js';
import { themeCard, mountThumbs } from './gallery.js';
import { fitSlide } from './media.js';

let me = await getMe();
if (!me) { location.replace('/masuk?next=/app'); throw new Error('belum masuk'); }
$('#hello').innerHTML = `Hai, <b>${esc(me.name.split(' ')[0])}</b>`;
if (me.isAdmin) $('#logout').insertAdjacentHTML('beforebegin', '<a class="btn btn--soft btn--sm" href="/admin">Admin</a>');
$('#logout').addEventListener('click', logout);
$('#quick').addEventListener('submit', (e) => { e.preventDefault(); const q = $('#quickQ').value.trim(); location.href = '/buat' + (q ? '?q=' + encodeURIComponent(q) : ''); });

async function loadDocs() {
  const box = $('#docs');
  try {
    const { documents } = await api('/api/documents');
    const newCard = `<a class="doc doc--new fade-up" href="/buat"><span class="plus">+</span>Buat presentasi baru</a>`;
    if (!documents.length) {
      box.innerHTML = newCard + `<div class="empty fade-up" style="--d:1"><img src="/assets/img/empty.svg" alt=""><span>Belum ada presentasi.<br>Tulis topik di atas, AI yang menyusun!</span></div>`;
    } else {
      box.innerHTML = newCard + documents.map((d, i) => `
        <article class="doc fade-up" style="--d:${(i + 1) % 6}" data-id="${d.id}">
          <a class="tcard__thumb tcard__thumb--wide" href="/editor?id=${d.id}" aria-label="Buka ${esc(d.title)}"><div class="scaler"></div></a>
          <div class="doc__body">
            <div class="doc__title" title="${esc(d.title)}">${esc(d.title)}</div>
            <div class="doc__meta">${esc(themeById(d.theme).name)} · ${d.page_count} slide</div>
            <div class="doc__meta">${d.is_public ? `<span class="pill pill--info" title="Dilihat ${d.views} kali">Publik · ${d.views}×</span>` : d.generated ? '<span class="pill">Dibuat AI</span>' : '<span class="pill pill--warn">Draf</span>'} ${esc(timeAgo(d.updated_at))}</div>
            <div class="doc__actions">
              <a class="btn btn--ghost btn--xs" href="/editor?id=${d.id}">Buka</a>
              ${d.is_public && d.public_slug ? `<a class="btn btn--soft btn--xs" href="/p/${esc(d.public_slug)}" target="_blank" rel="noopener" title="Buka link publik">↗</a>` : ''}
              <button class="btn btn--soft btn--xs" data-act="dup" type="button" title="Duplikat">⧉</button>
              <button class="btn btn--danger btn--xs" data-act="del" type="button" title="Hapus">🗑</button>
            </div>
          </div>
        </article>`).join('');
      documents.forEach((d) => {
        const el = box.querySelector(`[data-id="${d.id}"]`);
        const sc = el.querySelector('.scaler');
        const data = d.data || {};
        const first = (data.slides || [])[0] || { id: 'x', layout: 'title', title: d.title };
        sc.innerHTML = renderSlide(data, first, d.theme, 1, 1);
        fitSlide(el.querySelector('.tcard__thumb'), sc);
      });
    }
    fadeUp(box);
  } catch (e) {
    if (e.status === 401) return location.replace('/masuk?next=/app');
    box.innerHTML = `<div class="empty">${esc(e.message)} <button class="btn btn--soft btn--sm" onclick="location.reload()">Muat ulang</button></div>`;
  }
}
$('#docs').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]'); if (!b) return;
  const id = b.closest('.doc').dataset.id;
  if (b.dataset.act === 'del') {
    if (!confirm('Hapus presentasi ini? Link publiknya juga ikut mati. Tindakan tidak bisa dibatalkan.')) return;
    busy(b, true);
    try { await api('/api/documents/' + id, { method: 'DELETE' }); toast('Presentasi dihapus'); loadDocs(); } catch (er) { toast(er.message, 'error'); busy(b, false); }
  }
  if (b.dataset.act === 'dup') {
    busy(b, true);
    try {
      const { document: d } = await api('/api/documents/' + id);
      await api('/api/documents', { method: 'POST', body: { title: d.title + ' (salinan)', theme: d.theme, data: d.data } });
      toast('Presentasi diduplikat', 'ok'); loadDocs();
    } catch (er) { toast(er.message, 'error'); busy(b, false); }
  }
});

function renderThemes() {
  const box = $('#themes');
  box.innerHTML = THEMES.map((t, i) => themeCard(t, { active: t.id === me.defaultTheme, isDefault: t.id === me.defaultTheme, d: i % 6 })).join('');
  mountThumbs(box);
  fadeUp(box);
}
$('#themes').addEventListener('click', async (e) => {
  const c = e.target.closest('.tcard'); if (!c || c.dataset.theme === me.defaultTheme) return;
  try {
    ({ user: me } = await api('/api/auth/me', { method: 'PATCH', body: { defaultTheme: c.dataset.theme } }));
    $$('#themes .tcard').forEach((x) => {
      const on = x.dataset.theme === me.defaultTheme;
      x.classList.toggle('is-active', on); x.setAttribute('aria-pressed', on);
      x.querySelector('.tcard__default')?.remove();
      if (on) x.querySelector('.tcard__thumb').insertAdjacentHTML('beforeend', '<span class="pill tcard__default">Default</span>');
    });
    toast('Tema default disimpan: ' + themeById(me.defaultTheme).name, 'ok');
  } catch (er) { toast(er.message, 'error'); }
});
loadDocs();
renderThemes();
if (new URLSearchParams(location.search).get('new')) location.replace('/buat');
