// Mesin render presentasi: 15 tema × 12 layout, slide 16:9 (1280×720 px = 13,333×7,5 inci).
// Tema = DATA (warna, font, gaya) sehingga tampilan web, PDF, dan PPT konsisten.

export const W = 1280, H = 720;

// ---------------------------------------------------------------- Tema
// cs = gaya sampul, hs = gaya judul, deco = dekorasi latar, ps = bentuk foto
export const THEMES = [
  { id: 'minimal', name: 'Minimal Putih', desc: 'Bersih, banyak ruang kosong, aksen biru', sw: ['#FFFFFF', '#2563EB', '#111827'],
    c: { bg: '#FFFFFF', sf: '#F4F5F7', ink: '#111827', mut: '#6B7280', acc: '#2563EB', acc2: '#93C5FD', on: '#FFFFFF', line: '#E5E7EB' },
    hf: 'Inter', hw: 700, bf: 'Inter', cs: 'split-right', hs: 'underline', deco: 'none', ps: 'circle' },
  { id: 'editorial', name: 'Editorial', desc: 'Gaya majalah: serif besar di kertas krem', sw: ['#F5F0E6', '#B5452A', '#1D1B16'],
    c: { bg: '#F5F0E6', sf: '#EBE3D3', ink: '#1D1B16', mut: '#6E6656', acc: '#B5452A', acc2: '#D9A441', on: '#FFFFFF', line: '#D8CDB8' },
    hf: 'Instrument Serif', hw: 400, bf: 'Inter', cs: 'bigtype', hs: 'number', deco: 'rule', ps: 'square' },
  { id: 'midnight', name: 'Midnight Neon', desc: 'Gelap elegan dengan cahaya sian & magenta', sw: ['#0D0F1A', '#22D3EE', '#E879F9'],
    c: { bg: '#0D0F1A', sf: '#171A2B', ink: '#F1F5F9', mut: '#94A3B8', acc: '#22D3EE', acc2: '#E879F9', on: '#0D0F1A', line: '#262A40' },
    hf: 'Outfit', hw: 700, bf: 'Outfit', cs: 'center', hs: 'pill', deco: 'glow', ps: 'circle' },
  { id: 'brutal', name: 'Brutalist', desc: 'Garis tebal, kuning mencolok, huruf mesin ketik', sw: ['#F2F2F2', '#FFD400', '#0A0A0A'],
    c: { bg: '#F2F2F2', sf: '#FFFFFF', ink: '#0A0A0A', mut: '#404040', acc: '#FFD400', acc2: '#FF5A36', on: '#0A0A0A', line: '#0A0A0A', at: '#0A0A0A' },
    hf: 'Archivo Black', hw: 400, bf: 'JetBrains Mono', cs: 'split-left', hs: 'block', deco: 'frame', ps: 'square', upper: true },
  { id: 'pastel', name: 'Pastel Lembut', desc: 'Ungu-merah muda, sudut membulat, ceria', sw: ['#FDF2F8', '#A855F7', '#F9A8D4'],
    c: { bg: '#FDF2F8', sf: '#FFFFFF', ink: '#3B2A4A', mut: '#8A7898', acc: '#A855F7', acc2: '#F9A8D4', on: '#FFFFFF', line: '#F3D9EA' },
    hf: 'Bricolage Grotesque', hw: 700, bf: 'Outfit', cs: 'split-right', hs: 'pill', deco: 'blobs', ps: 'arch' },
  { id: 'produkai', name: 'Produk AI', desc: 'Krem & hijau khas Produk AI, judul pixel', sw: ['#FBF5ED', '#6BAF5D', '#4B7A41'],
    c: { bg: '#FBF5ED', sf: '#FFFFFF', ink: '#2B2A26', mut: '#7B756B', acc: '#6BAF5D', acc2: '#4B7A41', on: '#FFFFFF', line: '#EADFCF' },
    hf: 'Pixelify Sans', hw: 700, bf: 'Inter', cs: 'split-right', hs: 'tag', deco: 'pixels', ps: 'rounded' },
  { id: 'mono', name: 'Monokrom Bold', desc: 'Hitam-putih, huruf kapital raksasa', sw: ['#0A0A0A', '#FAFAFA', '#737373'],
    c: { bg: '#0A0A0A', sf: '#1A1A1A', ink: '#FAFAFA', mut: '#A3A3A3', acc: '#FAFAFA', acc2: '#737373', on: '#0A0A0A', line: '#2A2A2A' },
    hf: 'Anton', hw: 400, bf: 'Work Sans', cs: 'bigtype', hs: 'plain', deco: 'bigindex', ps: 'square', upper: true, gray: true },
  { id: 'terracotta', name: 'Terracotta', desc: 'Warna tanah liat & zaitun, hangat', sw: ['#EFE6DA', '#C2562E', '#6B7A3A'],
    c: { bg: '#EFE6DA', sf: '#F7F1E8', ink: '#3A2A20', mut: '#8A7462', acc: '#C2562E', acc2: '#6B7A3A', on: '#FFFFFF', line: '#DDCFBD' },
    hf: 'Young Serif', hw: 400, bf: 'Work Sans', cs: 'split-left', hs: 'underline', deco: 'arch', ps: 'arch' },
  { id: 'corporate', name: 'Korporat Navy', desc: 'Profesional: panel navy & aksen toska', sw: ['#0B2545', '#13A89E', '#FFFFFF'],
    c: { bg: '#FFFFFF', sf: '#F1F5F9', ink: '#0B2545', mut: '#5B6B82', acc: '#0B2545', acc2: '#13A89E', on: '#FFFFFF', line: '#E2E8F0' },
    hf: 'Montserrat', hw: 800, bf: 'Inter', cs: 'band', hs: 'bar', deco: 'sidebar', ps: 'circle' },
  { id: 'luxury', name: 'Luxury Gold', desc: 'Hitam & emas, bingkai tipis, mewah', sw: ['#111111', '#C9A24A', '#F5F1E6'],
    c: { bg: '#111111', sf: '#1B1B1B', ink: '#F5F1E6', mut: '#A39E90', acc: '#C9A24A', acc2: '#8C6F2E', on: '#111111', line: '#3A3326' },
    hf: 'Italiana', hw: 400, bf: 'Lora', cs: 'center', hs: 'center', deco: 'frame-thin', ps: 'circle', upper: true },
  { id: 'terminal', name: 'Terminal', desc: 'Nuansa kode: hijau neon di layar gelap', sw: ['#0B1210', '#39FF88', '#22D3EE'],
    c: { bg: '#0B1210', sf: '#111C18', ink: '#D1FAE5', mut: '#6FBF97', acc: '#39FF88', acc2: '#22D3EE', on: '#0B1210', line: '#1E3A2F' },
    hf: 'JetBrains Mono', hw: 700, bf: 'JetBrains Mono', cs: 'split-left', hs: 'prompt', deco: 'grid', ps: 'square' },
  { id: 'sunset', name: 'Sunset', desc: 'Gradasi oranye ke pink, energik', sw: ['#FFF7ED', '#F97316', '#EC4899'],
    c: { bg: '#FFF7ED', sf: '#FFFFFF', ink: '#431407', mut: '#9A5B3B', acc: '#F97316', acc2: '#EC4899', on: '#FFFFFF', line: '#FED7AA' },
    hf: 'Poppins', hw: 700, bf: 'Poppins', cs: 'split-right', hs: 'pill', deco: 'gradient', ps: 'circle' },
  { id: 'academic', name: 'Klasik Akademik', desc: 'Merah marun & serif klasik, formal', sw: ['#FFFFFF', '#7A1F2B', '#B08D57'],
    c: { bg: '#FFFFFF', sf: '#F8F5F0', ink: '#1F1A17', mut: '#6B625A', acc: '#7A1F2B', acc2: '#B08D57', on: '#FFFFFF', line: '#E7DFD3' },
    hf: 'Libre Baskerville', hw: 400, bf: 'Lora', cs: 'center', hs: 'underline', deco: 'double-rule', ps: 'rounded' },
  { id: 'swiss', name: 'Swiss Grid', desc: 'Grid ketat, merah tegas, nomor besar', sw: ['#FFFFFF', '#E30613', '#111111'],
    c: { bg: '#FFFFFF', sf: '#F2F2F2', ink: '#111111', mut: '#6B6B6B', acc: '#E30613', acc2: '#111111', on: '#FFFFFF', line: '#DDDDDD' },
    hf: 'Instrument Sans', hw: 700, bf: 'Inter', cs: 'bigtype', hs: 'number', deco: 'swiss', ps: 'square' },
  { id: 'retro', name: 'Retro Pop', desc: 'Polkadot, bayangan tebal, merah-biru', sw: ['#FFF4D6', '#EF4444', '#2563EB'],
    c: { bg: '#FFF4D6', sf: '#FFFFFF', ink: '#1E1B4B', mut: '#6B5E9E', acc: '#EF4444', acc2: '#2563EB', on: '#FFFFFF', line: '#1E1B4B' },
    hf: 'Gloock', hw: 400, bf: 'Outfit', cs: 'split-left', hs: 'tag', deco: 'dots', ps: 'rounded', shadow: true },
];
export const THEME_IDS = THEMES.map((t) => t.id);
export const themeById = (id) => THEMES.find((t) => t.id === id) || THEMES[0];


// ---------------------------------------------------------------- Layout
export const LAYOUTS = {
  title:    { label: 'Judul', icon: '★', hint: 'Slide pembuka: judul, subjudul, gambar.' },
  agenda:   { label: 'Agenda', icon: '☰', hint: 'Daftar bernomor isi presentasi.' },
  section:  { label: 'Bagian', icon: '§', hint: 'Pemisah antar bagian.' },
  bullets:  { label: 'Poin-poin', icon: '•', hint: 'Judul + 3–6 poin, bisa dengan gambar.' },
  text:     { label: 'Teks', icon: '¶', hint: 'Paragraf penjelasan + gambar.' },
  twocol:   { label: 'Dua Kolom', icon: '⇆', hint: 'Bandingkan dua hal.' },
  cards:    { label: 'Kartu', icon: '▦', hint: '2–4 kartu dengan ikon.' },
  stats:    { label: 'Angka', icon: '#', hint: '2–4 angka besar.' },
  timeline: { label: 'Linimasa / Langkah', icon: '→', hint: '3–5 tahap berurutan.' },
  quote:    { label: 'Kutipan', icon: '❝', hint: 'Kutipan besar + sumber.' },
  image:    { label: 'Gambar Penuh', icon: '▣', hint: 'Satu gambar besar + keterangan.' },
  closing:  { label: 'Penutup', icon: '✓', hint: 'Terima kasih / ajakan / kontak.' },
};
export const LAYOUT_IDS = Object.keys(LAYOUTS);
export const MAX_SLIDES = 40;
export const IMG_LAYOUTS = ['title', 'bullets', 'text', 'quote', 'image'];

export const uid = () => Math.random().toString(36).slice(2, 9);
export function newSlide(layout = 'bullets', base = {}) {
  const s = { id: uid(), layout, title: '' };
  if (['bullets', 'agenda'].includes(layout)) s.bullets = ['', '', ''];
  if (layout === 'twocol') { s.left = { heading: '', bullets: ['', ''] }; s.right = { heading: '', bullets: ['', ''] }; }
  if (layout === 'cards') s.items = [{ icon: '💡' }, { icon: '🚀' }, { icon: '🎯' }];
  if (layout === 'stats') s.stats = [{}, {}, {}];
  if (layout === 'timeline') s.steps = [{}, {}, {}];
  if (layout === 'quote') s.quote = { text: '', author: '' };
  return { ...s, ...base };
}

// ---------------------------------------------------------------- Util
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const has = (s) => String(s ?? '').trim() !== '';
const paras = (s) => String(s || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
export const pad2 = (n) => String(n).padStart(2, '0');
export const titleScale = (t = '') => { const n = String(t).length; return n > 62 ? 0.62 : n > 50 ? 0.72 : n > 38 ? 0.84 : 1; };
export const visibleSlides = (D) => (D.slides || []).filter((s) => s && !s.hidden && LAYOUTS[s.layout]);
const imgSrc = (im) => (im && typeof im === 'object' ? im.src : im) || '';

// Ilustrasi cadangan (tanpa API gambar): bentuk abstrak berwarna tema, unik per kata kunci.
export function artFor(seed = '', t = THEMES[0]) {
  let h = 0; for (const ch of String(seed)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const c = t.c, cx = 200 + (h % 400), cy = 120 + ((h >> 3) % 260), r = 120 + ((h >> 6) % 120);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600"><rect width="800" height="600" fill="${c.sf}"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="${c.acc}" opacity=".85"/><rect x="${(h >> 4) % 360}" y="${300 + ((h >> 5) % 160)}" width="${260 + ((h >> 7) % 160)}" height="${120 + ((h >> 8) % 100)}" rx="24" fill="${c.acc2}" opacity=".8"/>
    <circle cx="${700 - ((h >> 9) % 200)}" cy="${470 - ((h >> 2) % 120)}" r="${40 + (h % 50)}" fill="${c.ink}" opacity=".12"/></svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

// ---------------------------------------------------------------- Render
// e(path) → atribut untuk edit langsung (contenteditable) di editor
function mk(edit) {
  return (path, cls = '') => (edit ? ` data-edit="${path}" contenteditable="true" spellcheck="false"${cls ? ` data-ph="${esc(cls)}"` : ''}` : '');
}
const credit = (im) => (im && im.credit ? `<span class="credit">Foto: ${esc(im.credit)}${im.provider ? ' / ' + esc(im.provider) : ''}</span>` : '');
function picture(s, t, cls = 'pic') {
  const src = imgSrc(s.image) || (s.image === null ? '' : '');
  if (!src) return '';
  return `<div class="${cls}"><img src="${esc(src)}" alt="${esc(s.image?.alt || '')}">${credit(s.image)}</div>`;
}

function head(s, n, e) {
  return `<header class="sl__h"><span class="sl__k">${pad2(n)}</span><h2${e('title', 'Judul slide')} style="--tl:${titleScale(s.title)}">${esc(s.title || '')}</h2></header>`;
}
const list = (arr, base, e, max = 6) => (arr || []).slice(0, max).map((b, i) => `<li><span${e(`${base}.${i}`, 'Tulis poin…')}>${esc(b || '')}</span></li>`).join('');

const R = {
  title(D, s, t, e) {
    const src = imgSrc(s.image);
    return `<div class="cv${src ? '' : ' cv--noimg'}">
      <div class="cv__txt">
        <div class="cv__kick"${e('kicker', 'Label kecil')}>${esc(s.kicker || '')}</div>
        <h1 class="cv__name"${e('title', 'Judul presentasi')}>${esc(s.title || '')}</h1>
        <p class="cv__tag"${e('subtitle', 'Subjudul')}>${esc(s.subtitle || '')}</p>
        <div class="cv__by"${e('meta', 'Nama · tanggal')}>${esc(s.meta || '')}</div>
      </div>
      ${src ? `<div class="cv__ph"><div class="ph">${`<img src="${esc(src)}" alt="">`}${credit(s.image)}</div></div>` : ''}
    </div>`;
  },
  section(D, s, t, e, n) {
    return `<div class="sec"><b class="sec__n">${pad2(n)}</b><h2${e('title', 'Judul bagian')}>${esc(s.title || '')}</h2><p${e('subtitle', 'Keterangan singkat')}>${esc(s.subtitle || '')}</p></div>`;
  },
  agenda(D, s, t, e) {
    const b = s.bullets || [];
    return `<ol class="ag${b.length > 5 ? ' ag--2' : ''}">${b.slice(0, 8).map((x, i) => `<li><b>${pad2(i + 1)}</b><span${e(`bullets.${i}`, 'Topik…')}>${esc(x || '')}</span></li>`).join('')}</ol>`;
  },
  bullets(D, s, t, e) {
    const pic = picture(s, t, 'pic bl__img');
    return `<div class="bl${pic ? ' bl--img' : ''}${s.imageSide === 'left' ? ' bl--left' : ''}"><ul class="bl__list">${list(s.bullets, 'bullets', e)}</ul>${pic}</div>`;
  },
  text(D, s, t, e) {
    const pic = picture(s, t, 'pic bl__img');
    return `<div class="bl${pic ? ' bl--img' : ''}${s.imageSide === 'left' ? ' bl--left' : ''}"><div class="tx"${e('body', 'Tulis paragraf…')}>${paras(s.body).map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`).join('') || (e('x') ? '' : '')}</div>${pic}</div>`;
  },
  twocol(D, s, t, e) {
    const col = (k) => `<div class="tc__col card"><h3${e(`${k}.heading`, 'Judul kolom')}>${esc(s[k]?.heading || '')}</h3><ul class="bl__list bl__list--sm">${list(s[k]?.bullets, `${k}.bullets`, e, 5)}</ul></div>`;
    return `<div class="tc">${col('left')}<div class="tc__vs">vs</div>${col('right')}</div>`;
  },
  cards(D, s, t, e) {
    const it = (s.items || []).slice(0, 4);
    return `<div class="cd cd--${Math.max(1, it.length)}">${it.map((x, i) => `<div class="card"><span class="cd__ic"${e(`items.${i}.icon`, '💡')}>${esc(x.icon || '•')}</span><h3${e(`items.${i}.heading`, 'Judul')}>${esc(x.heading || '')}</h3><p${e(`items.${i}.text`, 'Penjelasan singkat…')}>${esc(x.text || '')}</p></div>`).join('')}</div>`;
  },
  stats(D, s, t, e) {
    const it = (s.stats || []).slice(0, 4);
    return `<div class="st st--${Math.max(1, it.length)}">${it.map((x, i) => `<div><b${e(`stats.${i}.value`, '00')}>${esc(x.value || '')}</b><span${e(`stats.${i}.label`, 'Keterangan')}>${esc(x.label || '')}</span></div>`).join('')}</div>
      <p class="st__note"${e('body', 'Catatan / sumber data (opsional)')}>${esc(s.body || '')}</p>`;
  },
  timeline(D, s, t, e) {
    const it = (s.steps || []).slice(0, 5);
    return `<ol class="tm tm--${Math.max(1, it.length)}">${it.map((x, i) => `<li><span class="tm__dot">${i + 1}</span><h3${e(`steps.${i}.title`, 'Tahap')}>${esc(x.title || '')}</h3><p${e(`steps.${i}.text`, 'Penjelasan…')}>${esc(x.text || '')}</p></li>`).join('')}</ol>`;
  },
  quote(D, s, t, e) {
    const pic = picture(s, t, 'pic qt__img');
    return `<div class="qt${pic ? ' qt--img' : ''}"><blockquote><p${e('quote.text', 'Tulis kutipan…')}>${esc(s.quote?.text || '')}</p><footer${e('quote.author', '— Sumber')}>${esc(s.quote?.author || '')}</footer></blockquote>${pic}</div>`;
  },
  image(D, s, t, e) {
    const src = imgSrc(s.image) || artFor(s.title, t);
    return `<figure class="im"><div class="pic im__img"><img src="${esc(src)}" alt="">${credit(s.image)}</div><figcaption${e('body', 'Keterangan gambar')}>${esc(s.body || '')}</figcaption></figure>`;
  },
  closing(D, s, t, e) {
    return `<div class="cl"><h1${e('title', 'Terima kasih!')}>${esc(s.title || '')}</h1><p class="cl__sub"${e('subtitle', 'Ajakan / pertanyaan?')}>${esc(s.subtitle || '')}</p><p class="cl__body"${e('body', 'Kontak: email · website')}>${esc(s.body || '')}</p></div>`;
  },
};

const NO_HEAD = ['title', 'section', 'closing'];
/** Render satu slide. opt.edit = true → teks bisa diedit langsung. */
export function renderSlide(D, s, themeId, n = 1, total = 1, opt = {}) {
  const t = themeById(themeId);
  const e = mk(!!opt.edit);
  const L = R[s.layout] ? s.layout : 'bullets';
  const body = R[L](D, s, t, e, n);
  const idx = t.deco === 'bigindex' ? `<b class="sl__idx">${pad2(n)}</b>` : '';
  const footer = NO_HEAD.includes(L) ? '' : `<footer class="sl__f"><span>${esc(D.footer ?? D.title ?? '')}</span><span>${pad2(n)} / ${pad2(total)}</span></footer>`;
  return `<section class="sl sl--${L} ${L === 'title' || L === 'closing' || L === 'section' ? 'sl--cover ' : ''}t-${t.id} cs-${t.cs} hs-${t.hs} d-${t.deco} ps-${t.ps}${t.upper ? ' is-up' : ''}${t.gray ? ' is-gray' : ''}${t.shadow ? ' is-shadow' : ''}" data-slide="${esc(s.id)}">
    <div class="sl__deco" aria-hidden="true"><i></i><i></i><i></i></div>${idx}
    ${NO_HEAD.includes(L) ? '' : head(s, n, e)}
    <div class="sl__b">${body}</div>${footer}
  </section>`;
}
export function renderDeck(D, themeId) {
  const v = visibleSlides(D);
  return v.map((s, i) => renderSlide(D, s, themeId, i + 1, v.length));
}

// ---------------------------------------------------------------- Contoh (galeri tema & thumbnail)
export const SAMPLE = {
  v: 1, title: 'Strategi Pemasaran Digital untuk UMKM', footer: 'Strategi Pemasaran Digital untuk UMKM',
  slides: [
    { id: 'x1', layout: 'title', kicker: 'Presentasi · 2026', title: 'Strategi Pemasaran Digital untuk UMKM', subtitle: 'Cara sederhana menjangkau lebih banyak pelanggan dengan biaya terjangkau', meta: 'Tim Produk AI' },
    { id: 'x2', layout: 'agenda', title: 'Agenda', bullets: ['Kenapa harus digital?', 'Kenali pelanggan', 'Kanal yang tepat', 'Konten yang menjual', 'Mengukur hasil'] },
    { id: 'x3', layout: 'bullets', title: 'Kenapa UMKM Harus Go Digital?', bullets: ['Pelanggan mencari produk lewat HP setiap hari', 'Biaya promosi jauh lebih murah dari media cetak', 'Bisa menjangkau pembeli di luar kota', 'Hasil promosi bisa diukur dengan jelas'] },
    { id: 'x4', layout: 'stats', title: 'Peluang dalam Angka', stats: [{ value: '3×', label: 'Jangkauan lebih luas' }, { value: '60%', label: 'Biaya promosi lebih hemat' }, { value: '24/7', label: 'Toko selalu buka' }], body: 'Ilustrasi — sesuaikan dengan data usahamu.' },
    { id: 'x5', layout: 'cards', title: 'Tiga Kanal Utama', items: [{ icon: '📱', heading: 'Media Sosial', text: 'Bangun kedekatan lewat konten harian.' }, { icon: '🛒', heading: 'Marketplace', text: 'Tangkap pembeli yang siap membeli.' }, { icon: '💬', heading: 'WhatsApp', text: 'Layani dan tawarkan ulang secara personal.' }] },
    { id: 'x6', layout: 'timeline', title: 'Langkah Memulai', steps: [{ title: 'Riset', text: 'Kenali siapa pembelimu.' }, { title: 'Rencana', text: 'Pilih kanal & jadwal konten.' }, { title: 'Eksekusi', text: 'Posting rutin dan konsisten.' }, { title: 'Evaluasi', text: 'Cek angka tiap minggu.' }] },
    { id: 'x7', layout: 'twocol', title: 'Organik vs Iklan Berbayar', left: { heading: 'Organik', bullets: ['Gratis, butuh konsistensi', 'Membangun kepercayaan'] }, right: { heading: 'Iklan', bullets: ['Cepat menjangkau target', 'Perlu anggaran & pengujian'] } },
    { id: 'x8', layout: 'quote', title: 'Kutipan', quote: { text: 'Pelanggan tidak membeli produk, mereka membeli cerita yang membuat mereka percaya.', author: 'Prinsip pemasaran' } },
    { id: 'x9', layout: 'closing', title: 'Terima Kasih!', subtitle: 'Ada pertanyaan?', body: 'halo@produkai.my.id · produkai.my.id' },
  ],
};
