// Halaman Buat: prompt → kerangka (bisa diedit) → tema → presentasi lengkap.
import { api, $, $$, esc, toast, getMe } from './common.js';
import { THEMES, LAYOUTS, renderSlide, uid } from './themes.js';
import { themeCard } from './gallery.js';
import { fitSlide } from './media.js';

const me = await getMe();
if (!me) { location.replace('/masuk?next=/buat'); throw new Error('belum masuk'); }
$('#hello').innerHTML = `Hai, <b>${esc(me.name.split(' ')[0])}</b>`;

const EXAMPLES = ['Strategi pemasaran digital untuk UMKM kuliner', 'Pentingnya literasi keuangan untuk mahasiswa', 'Laporan kinerja penjualan kuartal 3', 'Pengenalan AI untuk guru sekolah', 'Pitch deck aplikasi pesan antar sayur', 'Tips menjaga kesehatan mental di tempat kerja'];
const st = { mode: 'topic', outline: null, theme: me.defaultTheme || 'minimal' };
try { Object.assign(st, JSON.parse(sessionStorage.getItem('slides-draft') || '{}')); } catch {}
const saveDraft = () => { try { sessionStorage.setItem('slides-draft', JSON.stringify({ mode: st.mode, outline: st.outline, input: $('#input').value, opts: opts() })); } catch {} };

// ---- Langkah 1
$('#oCount').innerHTML = Array.from({ length: 16 }, (_, i) => i + 5).map((n) => `<option value="${n}" ${n === 8 ? 'selected' : ''}>${n} slide</option>`).join('');
$('#examples').innerHTML = EXAMPLES.map((x) => `<button type="button" class="chip chip--btn">${esc(x)}</button>`).join('');
$('#examples').addEventListener('click', (e) => { const b = e.target.closest('.chip'); if (!b) return; setMode('topic'); $('#input').value = b.textContent; count(); $('#input').focus(); });
const opts = () => ({ count: +$('#oCount').value, lang: $('#oLang').value, tone: $('#oTone').value, audience: $('#oAud').value.trim(), images: $('#oImg').checked, mode: st.mode });
function setMode(m) {
  st.mode = m;
  $$('[data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
  const ta = $('#input');
  ta.rows = m === 'text' ? 10 : 4;
  ta.placeholder = m === 'text' ? 'Tempel catatan, artikel, atau materi di sini — AI mengubahnya menjadi slide…' : 'mis. Strategi pemasaran digital untuk UMKM kuliner';
  $('#examples').hidden = m === 'text';
  count();
}
const count = () => ($('#count').textContent = `${$('#input').value.length.toLocaleString('id-ID')} / ${st.mode === 'text' ? '20.000' : '2.000'}`);
$$('[data-mode]').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#input').addEventListener('input', count);

// ---- Langkah navigasi
function go(n) {
  $$('.wiz__pane').forEach((p) => (p.hidden = p.id !== 's' + n));
  $$('.wiz__steps li').forEach((li) => { li.classList.toggle('is-on', +li.dataset.s === n); li.classList.toggle('is-done', +li.dataset.s < n); });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (n === 2) drawOutline();
  if (n === 3) drawThemes();
}
$$('[data-back]').forEach((b) => b.addEventListener('click', () => go(+b.dataset.back)));

// ---- Busy overlay
let msgT;
function busy(on, title = '', msgs = []) {
  $('#busy').hidden = !on; clearInterval(msgT);
  if (!on) return;
  $('#busyTitle').textContent = title;
  let i = 0; $('#busyMsg').textContent = msgs[0] || '';
  msgT = setInterval(() => { i = (i + 1) % msgs.length; $('#busyMsg').textContent = msgs[i]; }, 2600);
}

$('#toOutline').addEventListener('click', async () => {
  const input = $('#input').value.trim();
  if (input.length < 3) { $('#input').focus(); return toast('Tulis topik atau tempel teksmu dulu.', 'error'); }
  if (st.mode === 'topic' && input.length > 2000) return toast('Topik terlalu panjang — pakai mode "Dari teks / catatan".', 'error');
  busy(true, 'Menyusun kerangka…', ['Membaca permintaanmu', 'Menentukan alur cerita', 'Memilih jenis slide yang pas']);
  try {
    const r = await api('/api/generate', { method: 'POST', body: { action: 'outline', input, options: opts() } });
    st.outline = { ...r.outline, slides: r.outline.slides.map((s) => ({ ...s, id: uid() })) };
    if (r.note) toast(r.note, 'error'); else if (r.mode === 'template') toast('Mode template (AI belum aktif). Silakan lengkapi kerangkanya.');
    saveDraft(); go(2);
  } catch (e) { toast(e.message, 'error'); }
  finally { busy(false); }
});

// ---- Langkah 2: kerangka
const LAYOUT_OPTS = Object.entries(LAYOUTS).map(([k, v]) => `<option value="${k}">${v.icon} ${esc(v.label)}</option>`).join('');
function drawOutline() {
  const o = st.outline;
  $('#deckTitle').value = o.title || '';
  $('#outline').innerHTML = o.slides.map((s, i) => `<li class="ol__it" data-id="${s.id}">
    <div class="ol__n">${i + 1}</div>
    <div class="ol__body">
      <div class="ol__row"><input class="ol__t" data-k="title" maxlength="110" value="${esc(s.title)}" placeholder="Judul slide" aria-label="Judul slide ${i + 1}">
        <select class="input ol__l" data-k="layout" aria-label="Jenis slide">${LAYOUT_OPTS.replace(`value="${s.layout}"`, `value="${s.layout}" selected`)}</select></div>
      <textarea data-k="points" rows="${Math.max(2, (s.points || []).length)}" placeholder="Poin isi (satu per baris, opsional)" aria-label="Poin slide ${i + 1}">${esc((s.points || []).join('\n'))}</textarea>
    </div>
    <div class="ol__tools"><button type="button" data-up ${i === 0 ? 'disabled' : ''} aria-label="Naikkan">↑</button><button type="button" data-down ${i === o.slides.length - 1 ? 'disabled' : ''} aria-label="Turunkan">↓</button><button type="button" data-del aria-label="Hapus">✕</button></div>
  </li>`).join('');
}
$('#deckTitle').addEventListener('input', (e) => { st.outline.title = e.target.value; saveDraft(); });
$('#outline').addEventListener('input', (e) => {
  const li = e.target.closest('.ol__it'); const s = st.outline.slides.find((x) => x.id === li.dataset.id);
  const k = e.target.dataset.k;
  if (k === 'points') s.points = e.target.value.split('\n').map((x) => x.trim()).filter(Boolean); else s[k] = e.target.value;
  saveDraft();
});
$('#outline').addEventListener('change', (e) => { if (e.target.dataset.k === 'layout') e.target.dispatchEvent(new Event('input', { bubbles: true })); });
$('#outline').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  const arr = st.outline.slides, i = arr.findIndex((x) => x.id === b.closest('.ol__it').dataset.id);
  if ('del' in b.dataset) { if (arr.length <= 2) return toast('Minimal 2 slide.', 'error'); arr.splice(i, 1); }
  if ('up' in b.dataset && i > 0) [arr[i - 1], arr[i]] = [arr[i], arr[i - 1]];
  if ('down' in b.dataset && i < arr.length - 1) [arr[i + 1], arr[i]] = [arr[i], arr[i + 1]];
  saveDraft(); drawOutline();
});
$('#addOutline').addEventListener('click', () => {
  if (st.outline.slides.length >= 20) return toast('Maksimal 20 slide saat membuat. Tambah lagi nanti di editor.', 'error');
  const last = st.outline.slides.at(-1);
  const item = { id: uid(), title: '', layout: 'bullets', points: [] };
  if (last?.layout === 'closing') st.outline.slides.splice(st.outline.slides.length - 1, 0, item); else st.outline.slides.push(item);
  saveDraft(); drawOutline();
  $(`#outline [data-id="${item.id}"] .ol__t`).focus();
});
$('#toTheme').addEventListener('click', () => {
  st.outline.slides = st.outline.slides.filter((s) => s.title.trim());
  if (st.outline.slides.length < 2) return toast('Isi minimal 2 judul slide.', 'error');
  go(3);
});

// ---- Langkah 3: tema
function drawThemes() {
  const box = $('#themes');
  const o = st.outline;
  const sample = { title: o.title, footer: o.title };
  const first = { id: 't', layout: 'title', kicker: opts().lang === 'en' ? 'Presentation' : 'Presentasi', title: o.title || o.slides[0]?.title, subtitle: o.slides[0]?.points?.[0] || '' };
  box.innerHTML = THEMES.map((t, i) => themeCard(t, { active: t.id === st.theme, isDefault: t.id === me.defaultTheme, d: i % 6 })).join('');
  box.querySelectorAll('.tcard').forEach((c) => {
    c.classList.add('is-in');
    const sc = c.querySelector('.scaler');
    sc.innerHTML = renderSlide(sample, first, c.dataset.theme, 1, 1);
    fitSlide(c.querySelector('.tcard__thumb'), sc);
  });
}
$('#themes').addEventListener('click', (e) => {
  const c = e.target.closest('.tcard'); if (!c) return;
  st.theme = c.dataset.theme;
  $$('#themes .tcard').forEach((x) => { x.classList.toggle('is-active', x === c); x.setAttribute('aria-pressed', x === c); });
});

$('#build').addEventListener('click', async () => {
  const o = opts();
  busy(true, 'Membuat presentasi…', ['Menulis isi tiap slide', 'Menyusun poin dan angka', 'Menyiapkan catatan pembicara', 'Memilih kata kunci gambar', 'Hampir selesai…']);
  try {
    const outline = { title: st.outline.title, slides: st.outline.slides.map(({ id, ...s }) => s) };
    const r = await api('/api/generate', { method: 'POST', body: { action: 'slides', outline, options: o } });
    const data = {
      v: 1, title: r.title || outline.title, footer: r.title || outline.title,
      prompt: $('#input').value.trim().slice(0, 20000), options: o,
      slides: r.slides.map((s) => ({ ...s, id: uid() })),
      ...(r.mode === 'ai' ? { aiAt: new Date().toISOString() } : {}),
    };
    const { document: d } = await api('/api/documents', { method: 'POST', body: { title: data.title, theme: st.theme, data } });
    sessionStorage.removeItem('slides-draft');
    location.href = `/editor?id=${d.id}${o.images ? '&img=1' : ''}`;
  } catch (e) { busy(false); toast(e.message, 'error'); }
});

// ---- Mulai (pulihkan draf bila ada)
if (st.input) $('#input').value = st.input;
if (st.opts) { for (const [k, id] of [['count', 'oCount'], ['lang', 'oLang'], ['tone', 'oTone'], ['audience', 'oAud']]) if (st.opts[k] != null) $('#' + id).value = st.opts[k]; $('#oImg').checked = st.opts.images !== false; }
setMode(st.mode || 'topic');
const qp = new URLSearchParams(location.search).get('q');
if (qp) { $('#input').value = qp.slice(0, 2000); count(); }
if (st.outline && new URLSearchParams(location.search).get('step') === '2') go(2);
