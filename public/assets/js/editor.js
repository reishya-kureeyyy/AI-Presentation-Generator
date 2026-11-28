// Editor presentasi: edit langsung di slide, layout, foto, catatan, AI tulis ulang, tema, ekspor.
import { api, $, $$, esc, toast, busy, getMe } from './common.js';
import { THEMES, THEME_IDS, themeById, LAYOUTS, IMG_LAYOUTS, MAX_SLIDES, newSlide, renderSlide, visibleSlides, uid, artFor } from './themes.js';
import { themeCard } from './gallery.js';
import { compressImage, fitSlide } from './media.js';

const params = new URLSearchParams(location.search);
const id = params.get('id');
const me = await getMe();
if (!me) { location.replace('/masuk?next=' + encodeURIComponent(location.pathname + location.search)); throw new Error('belum masuk'); }
if (!id) { location.replace('/app'); throw new Error('tanpa id'); }

let doc;
try { ({ document: doc } = await api('/api/documents/' + id)); }
catch (e) { toast(e.message, 'error'); setTimeout(() => location.replace('/app'), 1500); throw e; }

const D = doc.data || {};
D.slides ||= [];
D.options ||= {};
let theme = THEME_IDS.includes(doc.theme) ? doc.theme : THEME_IDS[0];
let cur = D.slides.find((s) => !s.hidden)?.id || D.slides[0]?.id;
const MAX_BYTES = 3_800_000;
const slideById = (sid) => D.slides.find((s) => s.id === sid);
const idxOf = (sid) => D.slides.findIndex((s) => s.id === sid);
const current = () => slideById(cur) || D.slides[0];
const label = (s) => s.title || s.quote?.text || LAYOUTS[s.layout]?.label || 'Slide';

// ---------------------------------------------------------------- path util
const getP = (o, p) => p.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
function setP(o, p, v) {
  const ks = p.split('.');
  ks.slice(0, -1).forEach((k, i) => { if (o[k] == null) o[k] = /^\d+$/.test(ks[i + 1]) ? [] : {}; o = o[k]; });
  o[ks.at(-1)] = v;
}

// ---------------------------------------------------------------- riwayat (urungkan)
const hist = [];
function snap() { hist.push(JSON.stringify({ slides: D.slides, cur })); if (hist.length > 30) hist.shift(); $('#undo').disabled = false; }
function undo() {
  const h = hist.pop(); if (!h) return;
  const o = JSON.parse(h); D.slides = o.slides; cur = o.cur;
  $('#undo').disabled = !hist.length;
  refreshAll(); save(); toast('Diurungkan');
}
$('#undo').addEventListener('click', undo);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.target.closest('[contenteditable],input,textarea') && hist.length) { e.preventDefault(); undo(); }
});

// ---------------------------------------------------------------- render
let stageFit;
function drawStage() {
  const vis = visibleSlides(D);
  const s = current();
  if (!s) { $('#stageScaler').innerHTML = ''; return; }
  const n = s.hidden ? 0 : vis.indexOf(s) + 1;
  $('#stageScaler').innerHTML = renderSlide(D, s, theme, n || '–', vis.length, { edit: true });
  $('#stageInfo').textContent = `${s.hidden ? 'Disembunyikan' : `${n} / ${vis.length}`} · ${LAYOUTS[s.layout].label}`;
  stageFit ||= fitSlide($('#stage'), $('#stageScaler'));
  stageFit();
}
function railItem(s, i) {
  const vis = visibleSlides(D); const n = vis.indexOf(s) + 1;
  return `<li class="rail__it${s.id === cur ? ' is-on' : ''}${s.hidden ? ' is-hidden' : ''}" data-id="${s.id}">
    <span class="rail__n">${s.hidden ? '–' : n}</span>
    <button type="button" class="rail__thumb" data-go="${s.id}" aria-label="Slide ${i + 1}: ${esc(label(s))}"><div class="slide-wrap"><div class="scaler">${renderSlide(D, s, theme, n || 1, vis.length)}</div></div></button>
    <span class="rail__tools">
      <button type="button" data-up="${s.id}" title="Naikkan" ${i === 0 ? 'disabled' : ''}>↑</button>
      <button type="button" data-down="${s.id}" title="Turunkan" ${i === D.slides.length - 1 ? 'disabled' : ''}>↓</button>
      <button type="button" data-dup="${s.id}" title="Duplikat">⧉</button>
      <button type="button" data-hide="${s.id}" title="${s.hidden ? 'Tampilkan' : 'Sembunyikan'}">${s.hidden ? '◌' : '◉'}</button>
      <button type="button" data-del="${s.id}" title="Hapus">✕</button>
    </span></li>`;
}
function drawRail() {
  $('#rail').innerHTML = D.slides.map(railItem).join('');
  $$('#rail .slide-wrap').forEach((w) => fitSlide(w, w.firstElementChild));
}
let thumbT;
function refreshThumb(sid = cur) {
  clearTimeout(thumbT);
  thumbT = setTimeout(() => {
    const li = $(`#rail [data-id="${sid}"]`); const s = slideById(sid);
    if (!li || !s) return drawRail();
    const vis = visibleSlides(D);
    li.querySelector('.scaler').innerHTML = renderSlide(D, s, theme, vis.indexOf(s) + 1 || 1, vis.length);
  }, 300);
}
function refreshAll() { drawRail(); drawStage(); drawPanel(); meter(); }
function select(sid) {
  cur = sid;
  $$('#rail .rail__it').forEach((li) => li.classList.toggle('is-on', li.dataset.id === sid));
  $(`#rail [data-id="${sid}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  drawStage(); drawPanel();
}
function step(d) { const i = idxOf(cur); const j = Math.max(0, Math.min(D.slides.length - 1, i + d)); select(D.slides[j].id); }
$('#prev').addEventListener('click', () => step(-1));
$('#next').addEventListener('click', () => step(1));
function meter() {
  const n = new Blob([JSON.stringify(D)]).size;
  const el = $('#sizeMeter'); if (!el) return;
  el.textContent = `Ukuran: ${(n / 1e6).toFixed(2).replace('.', ',')} MB / 3,8 MB`;
  el.classList.toggle('is-warn', n > MAX_BYTES * 0.85);
}

// ---------------------------------------------------------------- simpan otomatis
let sT, saving = false, dirty = false;
const state = (t) => ($('#saveState').textContent = t);
function save() { dirty = true; state('Menyimpan…'); clearTimeout(sT); sT = setTimeout(flush, 900); }
async function flush() {
  if (saving) { sT = setTimeout(flush, 400); return; }
  saving = true; dirty = false;
  try {
    D.title = $('#title').value; D.footer = D.footerCustom ? D.footer : D.title;
    const r = await api('/api/documents/' + id, { method: 'PUT', body: { title: $('#title').value, theme, data: D } });
    Object.assign(doc, r.document);
    state(dirty ? 'Menyimpan…' : 'Tersimpan ✓');
  } catch (e) { state('Gagal menyimpan'); toast(e.message, 'error'); if (e.status === 401) location.href = '/masuk'; }
  finally { saving = false; }
}
window.addEventListener('beforeunload', (e) => { if (dirty || saving) { flush(); e.preventDefault(); } });
$('#title').addEventListener('input', (e) => { D.title = e.target.value; if (!D.footerCustom) { D.footer = D.title; drawStage(); drawRail(); } save(); });

// ---------------------------------------------------------------- edit langsung di slide
const stage = $('#stage');
const MULTI = new Set(['body', 'quote.text']);
stage.addEventListener('input', (e) => {
  const el = e.target.closest('[data-edit]'); if (!el) return;
  const s = current(); const p = el.dataset.edit;
  setP(s, p, MULTI.has(p) ? el.innerText.replace(/\n{3,}/g, '\n\n').trim() : el.innerText.replace(/\s*\n\s*/g, ' ').trim());
  if (p === 'title') { const t = $(`#rail [data-id="${s.id}"] .rail__thumb`); if (t) t.setAttribute('aria-label', label(s)); }
  refreshThumb(); save();
});
stage.addEventListener('paste', (e) => {
  if (!e.target.closest('[data-edit]')) return;
  e.preventDefault();
  document.execCommand('insertText', false, (e.clipboardData || window.clipboardData).getData('text/plain'));
});
function focusEdit(path, atEnd = true) {
  const el = stage.querySelector(`[data-edit="${path}"]`); if (!el) return;
  el.focus();
  const r = document.createRange(); r.selectNodeContents(el); r.collapse(!atEnd ? true : false);
  const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
}
stage.addEventListener('keydown', (e) => {
  const el = e.target.closest('[data-edit]'); if (!el) return;
  const p = el.dataset.edit, s = current();
  const m = p.match(/^(.*bullets)\.(\d+)$/);
  if (e.key === 'Enter' && !e.shiftKey) {
    if (m) {
      e.preventDefault();
      const list = getP(s, m[1]); const i = +m[2];
      const max = m[1] === 'bullets' ? (s.layout === 'agenda' ? 8 : 6) : 5;
      if (list.length >= max) return toast(`Maksimal ${max} poin agar tetap terbaca. Tambah slide baru untuk sisanya.`);
      snap(); list.splice(i + 1, 0, ''); drawStage(); refreshThumb(); save();
      focusEdit(`${m[1]}.${i + 1}`);
      return;
    }
    if (!MULTI.has(p)) { e.preventDefault(); el.blur(); }
  }
  if (e.key === 'Backspace' && m && el.innerText.trim() === '') {
    const list = getP(s, m[1]); const i = +m[2];
    if (list.length <= 1) return;
    e.preventDefault(); snap(); list.splice(i, 1); drawStage(); refreshThumb(); save();
    focusEdit(`${m[1]}.${Math.max(0, i - 1)}`);
  }
});

// ---------------------------------------------------------------- aksi rail
$('#rail').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const ds = b.dataset;
  if (ds.go) return select(ds.go);
  const i = idxOf(ds.up || ds.down || ds.dup || ds.hide || ds.del);
  if (i < 0) return;
  snap();
  if (ds.up && i > 0) [D.slides[i - 1], D.slides[i]] = [D.slides[i], D.slides[i - 1]];
  if (ds.down && i < D.slides.length - 1) [D.slides[i + 1], D.slides[i]] = [D.slides[i], D.slides[i + 1]];
  if (ds.dup) {
    if (D.slides.length >= MAX_SLIDES) { hist.pop(); return toast(`Maksimal ${MAX_SLIDES} slide.`, 'error'); }
    const c = { ...JSON.parse(JSON.stringify(D.slides[i])), id: uid() }; D.slides.splice(i + 1, 0, c); cur = c.id;
  }
  if (ds.hide) D.slides[i].hidden = !D.slides[i].hidden;
  if (ds.del) {
    if (D.slides.length <= 1) { hist.pop(); return toast('Presentasi minimal punya 1 slide.', 'error'); }
    D.slides.splice(i, 1);
    if (cur === ds.del) cur = (D.slides[i] || D.slides[i - 1]).id;
    toast('Slide dihapus — klik ↶ untuk mengurungkan');
  }
  refreshAll(); save();
});

// ---------------------------------------------------------------- tambah slide
$('#addSlide').addEventListener('click', () => {
  if (D.slides.length >= MAX_SLIDES) return toast(`Maksimal ${MAX_SLIDES} slide.`, 'error');
  const body = openModal('Tambah slide', `<div class="types">${Object.entries(LAYOUTS).map(([k, v]) => `<button type="button" class="type" data-l="${k}"><span>${v.icon}</span><b>${esc(v.label)}</b><small>${esc(v.hint)}</small></button>`).join('')}</div>
    <div class="ai-new"><label class="flabel" for="aiNew">…atau minta AI membuatkan slide</label><div class="ai-new__row"><input class="input" id="aiNew" maxlength="200" placeholder="mis. slide tentang 3 kesalahan umum pemula"><button type="button" class="btn btn--primary btn--sm" id="aiNewBtn">✨ Buat</button></div></div>`);
  body.addEventListener('click', (e) => {
    const b = e.target.closest('[data-l]'); if (!b) return;
    insertSlide(newSlide(b.dataset.l, { title: b.dataset.l === 'closing' ? 'Terima Kasih!' : '' }));
    closeModal();
  });
  $('#aiNewBtn').addEventListener('click', async (e) => {
    const ins = $('#aiNew').value.trim(); if (!ins) return $('#aiNew').focus();
    const btn = e.currentTarget; busy(btn, true);
    try {
      const r = await api('/api/generate', { method: 'POST', body: { action: 'rewrite', slide: { layout: 'bullets', title: ins }, instruction: `Buat slide baru untuk presentasi ini: ${ins}`, options: D.options, title: $('#title').value } });
      if (r.mode !== 'ai') { toast(r.note || 'AI belum aktif.', 'error'); busy(btn, false); return; }
      insertSlide({ ...r.slide, id: uid() }); closeModal(); fillImages([cur]);
      toast('Slide dibuat AI ✓', 'ok');
    } catch (er) { toast(er.message, 'error'); busy(btn, false); }
  });
});
function insertSlide(s) {
  snap();
  const i = idxOf(cur);
  D.slides.splice(i + 1, 0, s); cur = s.id;
  refreshAll(); save();
  setTimeout(() => { $(`#rail [data-id="${s.id}"]`)?.scrollIntoView({ block: 'nearest' }); focusEdit('title'); }, 60);
}

// ---------------------------------------------------------------- konversi layout
function pointsOf(s) {
  const p = [];
  (s.bullets || []).forEach((b) => b && p.push({ h: b, t: '' }));
  (s.items || []).forEach((x) => (x.heading || x.text) && p.push({ h: x.heading || '', t: x.text || '' }));
  (s.steps || []).forEach((x) => (x.title || x.text) && p.push({ h: x.title || '', t: x.text || '' }));
  (s.stats || []).forEach((x) => (x.label || x.value) && p.push({ h: x.label || '', t: x.value || '' }));
  for (const k of ['left', 'right']) (s[k]?.bullets || []).forEach((b) => b && p.push({ h: b, t: '' }));
  if (!p.length && s.body) s.body.split(/(?<=[.!?])\s+/).forEach((x) => x && p.push({ h: x, t: '' }));
  return p;
}
function convert(s, to) {
  const p = pointsOf(s);
  const keep = { id: s.id, layout: to, title: s.title, notes: s.notes, image: s.image, imageQuery: s.imageQuery, imageSide: s.imageSide, hidden: s.hidden };
  const o = newSlide(to, keep);
  const txt = (x) => [x.h, x.t].filter(Boolean).join(' — ');
  if (['bullets', 'agenda'].includes(to) && p.length) o.bullets = p.slice(0, to === 'agenda' ? 8 : 6).map(txt);
  if (to === 'text') o.body = s.body || p.map(txt).join(' ');
  if (to === 'cards' && p.length) o.items = p.slice(0, 4).map((x, i) => ({ icon: s.items?.[i]?.icon || ['💡', '🚀', '🎯', '✅'][i], heading: x.h, text: x.t }));
  if (to === 'timeline' && p.length) o.steps = p.slice(0, 5).map((x) => ({ title: x.h, text: x.t }));
  if (to === 'stats' && p.length) o.stats = p.slice(0, 4).map((x) => ({ value: /\d/.test(x.t) ? x.t : '', label: x.h }));
  if (to === 'twocol' && p.length) { const h = Math.ceil(p.length / 2); o.left.bullets = p.slice(0, Math.min(h, 5)).map(txt); o.right.bullets = p.slice(h, h + 5).map(txt); }
  if (to === 'quote') o.quote = { text: s.quote?.text || s.subtitle || p[0]?.h || '', author: s.quote?.author || '' };
  if (['title', 'section', 'closing'].includes(to)) { o.subtitle = s.subtitle || p[0]?.h || ''; if (to === 'title') o.kicker = s.kicker || ''; }
  if (to === 'image' || to === 'closing') o.body = s.body || '';
  if (to === 'stats') o.body = s.body || '';
  return o;
}

// ---------------------------------------------------------------- panel slide
const CNT = { bullets: ['bullets', 6, 'poin'], agenda: ['bullets', 8, 'topik'], cards: ['items', 4, 'kartu'], stats: ['stats', 4, 'angka'], timeline: ['steps', 5, 'tahap'] };
const QUICK = ['Lebih singkat', 'Lebih detail', 'Tambah contoh nyata', 'Bahasa lebih santai', 'Lebih meyakinkan', 'Ubah jadi kartu'];
function drawPanel() {
  const s = current(); if (!s) return;
  const L = s.layout, c = CNT[L];
  const img = s.image;
  const n = c ? (s[c[0]] || []).length : 0;
  $('#pnlSlide').innerHTML = `
    <div class="field"><label for="pLayout">Jenis slide</label><select class="input" id="pLayout">${Object.entries(LAYOUTS).map(([k, v]) => `<option value="${k}" ${k === L ? 'selected' : ''}>${v.icon}  ${esc(v.label)}</option>`).join('')}</select></div>
    ${c ? `<div class="field"><label>Jumlah ${c[2]}</label><div class="stepper"><button type="button" class="btn btn--soft btn--xs" data-cnt="-1" ${n <= 1 ? 'disabled' : ''}>−</button><b>${n}</b><button type="button" class="btn btn--soft btn--xs" data-cnt="1" ${n >= c[1] ? 'disabled' : ''}>+</button><span class="muted small">maks ${c[1]}</span></div></div>` : ''}
    ${L === 'twocol' ? `<div class="field"><label>Jumlah poin per kolom</label>${['left', 'right'].map((k) => `<div class="stepper"><span class="small" style="width:3.2rem">${k === 'left' ? 'Kiri' : 'Kanan'}</span><button type="button" class="btn btn--soft btn--xs" data-col="${k}" data-d="-1">−</button><b>${(s[k]?.bullets || []).length}</b><button type="button" class="btn btn--soft btn--xs" data-col="${k}" data-d="1">+</button></div>`).join('')}</div>` : ''}
    ${IMG_LAYOUTS.includes(L) ? `<div class="field"><label>Gambar</label>
      <div class="img-pick"><div class="img-pick__prev"${img?.src ? ` style="background-image:url('${esc(img.src)}')"` : ''}>${img?.src ? '' : '＋'}</div>
      <div class="img-pick__act"><button type="button" class="btn btn--soft btn--xs" id="pImg">${img?.src ? 'Ganti' : 'Pilih gambar'}</button>${img?.src ? '<button type="button" class="btn btn--danger btn--xs" id="pImgDel">Hapus</button>' : ''}</div></div>
      ${img?.credit ? `<div class="field__hint">Foto: ${img.link ? `<a href="${esc(img.link)}" target="_blank" rel="noopener">${esc(img.credit)}</a>` : esc(img.credit)} / ${esc(img.provider || 'bank foto')}</div>` : ''}
      ${['bullets', 'text'].includes(L) && img?.src ? `<label class="check"><input type="checkbox" id="pLeft" ${s.imageSide === 'left' ? 'checked' : ''}> Gambar di kiri</label>` : ''}</div>` : ''}
    <div class="field"><label for="pNotes">Catatan pembicara <span class="opt">(ikut ke PPT)</span></label><textarea id="pNotes" rows="4" maxlength="2000" placeholder="Apa yang akan kamu ucapkan di slide ini…">${esc(s.notes || '')}</textarea></div>
    <div class="ai-box">
      <div class="flabel">✨ Tulis ulang dengan AI</div>
      <div class="ai-box__chips">${QUICK.map((q) => `<button type="button" class="chip chip--btn" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <div class="ai-new__row"><input class="input" id="aiIns" maxlength="300" placeholder="Perintah sendiri, mis. tambahkan data pendukung"><button type="button" class="btn btn--primary btn--sm" id="aiGo">Tulis ulang</button></div>
    </div>
    <p class="field__hint size-meter" id="sizeMeter"></p>`;
  meter();
}
const pnl = $('#pnlSlide');
pnl.addEventListener('change', (e) => {
  const s = current();
  if (e.target.id === 'pLayout') {
    snap(); const o = convert(s, e.target.value); D.slides[idxOf(s.id)] = o;
    refreshAll(); save();
    if (IMG_LAYOUTS.includes(o.layout) && !o.image && o.imageQuery) fillImages([o.id]);
  }
  if (e.target.id === 'pLeft') { s.imageSide = e.target.checked ? 'left' : 'right'; drawStage(); refreshThumb(); save(); }
});
pnl.addEventListener('input', (e) => { if (e.target.id === 'pNotes') { current().notes = e.target.value; save(); } });
pnl.addEventListener('click', async (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const s = current();
  if (b.dataset.cnt) {
    const [k, max] = CNT[s.layout]; const list = (s[k] ||= []);
    snap();
    if (+b.dataset.cnt > 0 && list.length < max) list.push(k === 'bullets' ? '' : k === 'items' ? { icon: ['💡', '🚀', '🎯', '✅'][list.length] || '•' } : {});
    if (+b.dataset.cnt < 0 && list.length > 1) list.pop();
    drawStage(); drawPanel(); refreshThumb(); save();
  }
  if (b.dataset.col) {
    const col = (s[b.dataset.col] ||= { heading: '', bullets: [] }); col.bullets ||= [];
    snap();
    if (+b.dataset.d > 0 && col.bullets.length < 5) col.bullets.push('');
    if (+b.dataset.d < 0 && col.bullets.length > 1) col.bullets.pop();
    drawStage(); drawPanel(); refreshThumb(); save();
  }
  if (b.id === 'pImg') pickImage();
  if (b.id === 'pImgDel') { snap(); delete s.image; s.noImage = true; drawStage(); drawPanel(); refreshThumb(); save(); }
  if (b.dataset.q) { $('#aiIns').value = b.dataset.q; rewrite(b.dataset.q, b); }
  if (b.id === 'aiGo') rewrite($('#aiIns').value.trim(), b);
});
pnl.addEventListener('keydown', (e) => { if (e.target.id === 'aiIns' && e.key === 'Enter') { e.preventDefault(); $('#aiGo').click(); } });

async function rewrite(instruction, btn) {
  const s = current();
  busy(btn, true);
  try {
    const { image, id: sid, hidden, ...plain } = s;
    const r = await api('/api/generate', { method: 'POST', body: { action: 'rewrite', slide: plain, instruction, options: D.options, title: $('#title').value } });
    if (r.mode !== 'ai') { toast(r.note || 'AI belum aktif.', 'error'); return; }
    snap();
    const ns = { ...r.slide, id: sid, hidden, image: IMG_LAYOUTS.includes(r.slide.layout) ? image : undefined };
    D.slides[idxOf(sid)] = ns;
    refreshAll(); await flush();
    if (IMG_LAYOUTS.includes(ns.layout) && !ns.image && ns.imageQuery) fillImages([ns.id]);
    toast(`Slide ditulis ulang ✓ (sisa bantuan AI hari ini: ${r.remaining})`, 'ok');
  } catch (er) { toast(er.message, 'error'); }
  finally { busy(btn, false); }
}

// ---------------------------------------------------------------- gambar
const usedImgs = () => new Set(D.slides.map((s) => s.image?.src).filter(Boolean));
async function searchImages(q) { return api('/api/images?' + new URLSearchParams({ q, n: 12 })); }
/** Isi foto otomatis untuk slide yang punya imageQuery (sesudah AI membuat presentasi). */
async function fillImages(ids) {
  const targets = D.slides.filter((s) => (!ids || ids.includes(s.id)) && IMG_LAYOUTS.includes(s.layout) && !s.image && !s.noImage && s.imageQuery);
  if (!targets.length) return;
  state('Mencari foto…');
  let filled = 0, noKey = false, lastProv = '';
  for (const s of targets) {
    try {
      const r = await searchImages(s.imageQuery);
      if (!r.provider) { noKey = true; break; }
      lastProv = r.provider;
      const used = usedImgs();
      const pick = r.images.find((x) => !used.has(x.src)) || r.images[0];
      if (pick) { s.image = imgFrom(pick); trackPick(pick); filled++; refreshThumb(s.id); if (s.id === cur) { drawStage(); drawPanel(); } }
    } catch (e) { if (e.status === 429) { toast(e.message, 'error'); break; } }
  }
  if (filled) { drawRail(); save(); toast(`${filled} foto ditambahkan dari ${lastProv || 'bank foto'}`, 'ok'); }
  else state('Tersimpan ✓');
  if (noKey && !ids) toast('Foto otomatis belum aktif (admin perlu mengisi UNSPLASH_ACCESS_KEY). Kamu tetap bisa unggah gambar sendiri.');
}

// Simpan hanya data yang perlu; Unsplash wajib diberi tahu saat foto dipilih.
const imgFrom = (x) => ({ src: x.src, credit: x.credit, link: x.link, provider: x.provider || 'Pexels', alt: x.alt });
const trackPick = (x) => { if (x.track) api('/api/images', { method: 'POST', body: { track: x.track } }).catch(() => {}); };

function pickImage() {
  const s = current();
  const body = openModal('Pilih gambar', `
    <div class="seg seg--full" role="tablist"><button type="button" data-it="search" aria-selected="true">🔎 Cari foto</button><button type="button" data-it="upload" aria-selected="false">⇪ Unggah</button><button type="button" data-it="art" aria-selected="false">✦ Ilustrasi</button></div>
    <div id="itBody" style="margin-top:.8rem"></div>`);
  const tab = (t) => {
    body.querySelectorAll('[data-it]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.it === t)));
    const box = $('#itBody');
    if (t === 'search') {
      box.innerHTML = `<form class="ai-new__row" id="imgForm"><input class="input" id="imgQ" maxlength="80" value="${esc(s.imageQuery || s.title || '')}" placeholder="Kata kunci (lebih baik bahasa Inggris)"><button class="btn btn--primary btn--sm">Cari</button></form>
        <div class="img-grid" id="imgGrid"><p class="muted small">Ketik kata kunci lalu Cari.</p></div>
        <p class="field__hint" id="imgSrcHint">Foto gratis dari bank foto. Nama fotografer otomatis dicantumkan.</p>`;
      const run = async () => {
        const q = $('#imgQ').value.trim(); if (!q) return;
        $('#imgGrid').innerHTML = '<p class="muted small">Mencari…</p>';
        try {
          const r = await searchImages(q);
          if (!r.provider) { $('#imgGrid').innerHTML = `<p class="muted small">${esc(r.note)}</p>`; return; }
          const home = r.provider === 'Unsplash' ? 'https://unsplash.com/?utm_source=produkai_slides&utm_medium=referral' : 'https://www.pexels.com';
          $('#imgSrcHint').innerHTML = `Foto gratis dari <a href="${home}" target="_blank" rel="noopener">${esc(r.provider)}</a>. Nama fotografer otomatis dicantumkan.`;
          $('#imgGrid').innerHTML = r.images.map((x, i) => `<button type="button" class="img-grid__it" data-i="${i}" title="${esc(x.alt || '')}"><img src="${esc(x.thumb)}" alt="${esc(x.alt || '')}" loading="lazy"><span>${esc(x.credit)}</span></button>`).join('') || '<p class="muted small">Tidak ada hasil. Coba kata kunci lain (bahasa Inggris).</p>';
          $('#imgGrid').onclick = (e) => {
            const it = e.target.closest('[data-i]'); if (!it) return;
            const x = r.images[+it.dataset.i];
            snap(); s.image = imgFrom(x); trackPick(x); s.imageQuery = q; delete s.noImage;
            closeModal(); drawStage(); drawPanel(); refreshThumb(); save();
          };
        } catch (er) { $('#imgGrid').innerHTML = `<p class="muted small">${esc(er.message)}</p>`; }
      };
      $('#imgForm').addEventListener('submit', (e) => { e.preventDefault(); run(); });
      if ($('#imgQ').value) run();
    }
    if (t === 'upload') {
      box.innerHTML = `<label class="drop"><input type="file" accept="image/*" hidden id="imgFile"><b>Pilih gambar dari perangkat</b><span class="muted small">JPG/PNG, otomatis dikecilkan</span></label>`;
      $('#imgFile').addEventListener('change', async (e) => {
        const f = e.target.files[0]; if (!f) return;
        try {
          const url = await compressImage(f, 1400, 0.8);
          if (new Blob([JSON.stringify(D)]).size + url.length > MAX_BYTES) return toast('Presentasi sudah terlalu besar. Pakai foto dari pencarian atau hapus beberapa gambar unggahan.', 'error');
          snap(); s.image = { src: url }; delete s.noImage; closeModal(); drawStage(); drawPanel(); refreshThumb(); save();
        } catch { toast('Gagal membaca gambar.', 'error'); }
      });
    }
    if (t === 'art') {
      const seeds = Array.from({ length: 6 }, (_, i) => `${s.title || 'slide'}-${i}-${Date.now() % 997}`);
      box.innerHTML = `<div class="img-grid">${seeds.map((sd, i) => `<button type="button" class="img-grid__it" data-a="${i}"><img src="${esc(artFor(sd, themeById(theme)))}" alt=""></button>`).join('')}</div><p class="field__hint">Ilustrasi abstrak berwarna tema — ringan dan tanpa hak cipta.</p>`;
      box.querySelector('.img-grid').onclick = (e) => {
        const it = e.target.closest('[data-a]'); if (!it) return;
        snap(); s.image = { src: artFor(seeds[+it.dataset.a], themeById(theme)) }; delete s.noImage; closeModal(); drawStage(); drawPanel(); refreshThumb(); save();
      };
    }
  };
  body.querySelectorAll('[data-it]').forEach((b) => b.addEventListener('click', () => tab(b.dataset.it)));
  tab('search');
}

// ---------------------------------------------------------------- panel tema & presentasi
function drawThemes() {
  const box = $('#themeList');
  const first = visibleSlides(D)[0] || D.slides[0];
  box.innerHTML = THEMES.map((t) => themeCard(t, { active: t.id === theme, isDefault: t.id === me.defaultTheme })).join('');
  box.querySelectorAll('.tcard').forEach((c) => { c.classList.add('is-in'); const sc = c.querySelector('.scaler'); sc.innerHTML = renderSlide(D, first, c.dataset.theme, 1, 1); fitSlide(c.querySelector('.tcard__thumb'), sc); });
  $('#asDefault').checked = theme === me.defaultTheme;
}
$('#themeList').addEventListener('click', (e) => {
  const c = e.target.closest('.tcard'); if (!c) return;
  theme = c.dataset.theme;
  $$('#themeList .tcard').forEach((x) => { x.classList.toggle('is-active', x === c); x.setAttribute('aria-pressed', x === c); });
  $('#asDefault').checked = theme === me.defaultTheme;
  drawRail(); drawStage(); save(); toast('Tema: ' + themeById(theme).name);
});
$('#asDefault').addEventListener('change', async (e) => {
  if (!e.target.checked) { e.target.checked = theme === me.defaultTheme; return; }
  try { const r = await api('/api/auth/me', { method: 'PATCH', body: { defaultTheme: theme } }); me.defaultTheme = r.user.defaultTheme; toast('Disimpan sebagai tema default', 'ok'); }
  catch (er) { toast(er.message, 'error'); e.target.checked = false; }
});
function drawDeck() {
  const o = D.options || {};
  $('#pnlDeck').innerHTML = `
    <div class="field"><label for="dFooter">Teks kaki slide</label><input id="dFooter" maxlength="80" value="${esc(D.footer ?? D.title ?? '')}"><div class="field__hint">Tampil di bawah setiap slide. Kosongkan untuk menyembunyikan.</div></div>
    <dl class="kv"><dt>Jumlah slide</dt><dd>${D.slides.length} (${visibleSlides(D).length} tampil)</dd><dt>Bahasa</dt><dd>${o.lang === 'en' ? 'English' : 'Indonesia'}</dd><dt>Gaya</dt><dd>${esc(o.tone || 'profesional')}</dd></dl>
    ${D.prompt ? `<div class="field"><label>Prompt awal</label><div class="prompt-view">${esc(D.prompt.slice(0, 600))}${D.prompt.length > 600 ? '…' : ''}</div></div>` : ''}
    <button type="button" class="btn btn--soft btn--sm" id="dImgs">🔎 Cari foto untuk slide tanpa gambar</button>`;
  $('#dFooter').addEventListener('input', (e) => { D.footer = e.target.value; D.footerCustom = true; drawStage(); refreshThumb(); save(); });
  $('#dImgs').addEventListener('click', () => {
    D.slides.forEach((s) => { if (IMG_LAYOUTS.includes(s.layout) && !s.image && !s.imageQuery) s.imageQuery = s.title; delete s.noImage; });
    fillImages();
  });
}
$$('.sed__panel [data-tab]').forEach((b) => b.addEventListener('click', () => {
  $$('.sed__panel [data-tab]').forEach((x) => x.setAttribute('aria-selected', String(x === b)));
  $('#pnlSlide').hidden = b.dataset.tab !== 'slide'; $('#pnlTheme').hidden = b.dataset.tab !== 'theme'; $('#pnlDeck').hidden = b.dataset.tab !== 'deck';
  if (b.dataset.tab === 'theme') drawThemes();
  if (b.dataset.tab === 'deck') drawDeck();
}));

// ---------------------------------------------------------------- modal
const modal = $('#modal');
function openModal(title, html) { $('#modalTitle').textContent = title; $('#modalBody').innerHTML = html; modal.hidden = false; requestAnimationFrame(() => modal.classList.add('is-in')); return $('#modalBody'); }
function closeModal() { modal.classList.remove('is-in'); setTimeout(() => { modal.hidden = true; $('#modalBody').innerHTML = ''; }, 220); }
modal.addEventListener('click', (e) => { if (e.target === modal || e.target.closest('[data-close]')) closeModal(); });

// ---------------------------------------------------------------- ekspor & bagikan
const fileBase = () => ($('#title').value || 'Presentasi').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '_').slice(0, 60) || 'Presentasi';
const need = () => { if (!visibleSlides(D).length) { toast('Belum ada slide yang tampil.', 'error'); return false; } return true; };
$('#pdf').addEventListener('click', () => {
  if (!need()) return;
  const vis = visibleSlides(D);
  $('#printRoot').innerHTML = vis.map((s, i) => renderSlide(D, s, theme, i + 1, vis.length)).join('');
  const old = document.title; document.title = fileBase();
  window.addEventListener('afterprint', () => { document.title = old; $('#printRoot').innerHTML = ''; }, { once: true });
  toast('Pilih “Simpan sebagai PDF”. Aktifkan “Grafis latar belakang” bila ada.');
  const imgs = [...$('#printRoot').querySelectorAll('img')];
  Promise.all([document.fonts.ready, ...imgs.map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; })))]).then(() => setTimeout(() => window.print(), 150));
});
$('#ppt').addEventListener('click', async (e) => {
  if (!need()) return;
  const btn = e.currentTarget; busy(btn, true);
  try { await flush(); const { exportPptx } = await import('./pptx.js'); await exportPptx(D, theme, fileBase()); toast('File PPT diunduh ✓', 'ok'); }
  catch (er) { console.error(er); toast('Gagal membuat PPT: ' + er.message, 'error'); }
  finally { busy(btn, false); }
});
$('#share').addEventListener('click', () => {
  const draw = () => {
    const url = doc.public_slug ? `${location.origin}/p/${doc.public_slug}` : '';
    const body = openModal('Bagikan presentasi', `
      <label class="switch"><input type="checkbox" id="pubOn" ${doc.is_public ? 'checked' : ''}><span></span><div><b>Publikasikan sebagai link</b><div class="field__hint">Siapa pun yang punya link bisa melihat & menonton presentasi (tanpa login).</div></div></label>
      ${doc.is_public && url ? `<div class="share-box"><input class="input" id="pubUrl" readonly value="${esc(url)}"><button type="button" class="btn btn--primary btn--sm" id="pubCopy">Salin link</button><a class="btn btn--soft btn--sm" href="${esc(url)}" target="_blank" rel="noopener">Buka ↗</a></div><p class="field__hint">Dilihat ${doc.views || 0} kali.</p>` : ''}`);
    body.querySelector('#pubOn').addEventListener('change', async (ev) => {
      ev.target.disabled = true;
      try { await flush(); const r = await api('/api/documents/' + id, { method: 'PUT', body: { isPublic: ev.target.checked } }); Object.assign(doc, r.document); toast(doc.is_public ? 'Presentasi dipublikasikan ✓' : 'Link publik dimatikan', 'ok'); draw(); }
      catch (er) { toast(er.message, 'error'); ev.target.checked = !ev.target.checked; ev.target.disabled = false; }
    });
    body.querySelector('#pubCopy')?.addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); } catch { $('#pubUrl').select(); document.execCommand('copy'); } toast('Link disalin', 'ok'); });
  };
  draw();
});

// ---------------------------------------------------------------- mode presentasi
const show = $('#show');
let si = 0, sFit;
function drawShow() {
  const vis = visibleSlides(D); si = Math.max(0, Math.min(vis.length - 1, si));
  $('#showScaler').innerHTML = renderSlide(D, vis[si], theme, si + 1, vis.length);
  $('#showInfo').textContent = `${si + 1} / ${vis.length}`;
  $('#showNotes').textContent = vis[si].notes || 'Tidak ada catatan untuk slide ini.';
  sFit ||= fitSlide($('#showStage'), $('#showScaler'), { contain: true }); sFit();
}
$('#present').addEventListener('click', async () => { if (!need()) return; si = Math.max(0, visibleSlides(D).findIndex((s) => s.id === cur)); show.hidden = false; drawShow(); try { await show.requestFullscreen?.(); } catch {} });
const closeShow = () => { show.hidden = true; if (document.fullscreenElement) document.exitFullscreen?.(); };
$('#showPrev').addEventListener('click', () => { si--; drawShow(); });
$('#showNext').addEventListener('click', () => { si++; drawShow(); });
$('#showStage').addEventListener('click', () => { si++; drawShow(); });
$('#showClose').addEventListener('click', closeShow);
$('#showNoteBtn').addEventListener('click', () => { $('#showNotes').hidden = !$('#showNotes').hidden; sFit?.(); });
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !show.hidden) show.hidden = true; else sFit?.(); });
document.addEventListener('keydown', (e) => {
  if (show.hidden) { if (e.key === 'Escape' && !modal.hidden) closeModal(); return; }
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); si++; drawShow(); }
  if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); si--; drawShow(); }
  if (e.key.toLowerCase() === 'n') $('#showNoteBtn').click();
  if (e.key === 'Escape') closeShow();
});

// ---------------------------------------------------------------- mulai
$('#title').value = doc.title;
document.title = doc.title + ' — Produk AI Slides';
refreshAll();
state('Tersimpan ✓');
if (params.get('img')) { history.replaceState(null, '', '/editor?id=' + id); fillImages(); }
