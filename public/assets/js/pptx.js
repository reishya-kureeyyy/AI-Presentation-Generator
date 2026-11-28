// Ekspor PowerPoint (.pptx) yang bisa diedit: teks asli, bentuk, dan gambar — bukan screenshot.
// Geometri sama dengan slide web: 1280×720 px = 13,333×7,5 inci (1 inci = 96 px). Ukuran huruf: px × 0,75 = pt.
import { themeById, visibleSlides, LAYOUTS, pad2, titleScale } from './themes.js';
import { cropTo } from './media.js';

let libPromise;
function loadLib() {
  if (window.PptxGenJS) return Promise.resolve(window.PptxGenJS);
  libPromise ||= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '/assets/vendor/pptxgen.bundle.js';
    s.onload = () => (window.PptxGenJS ? resolve(window.PptxGenJS) : reject(new Error('Pustaka PPT tidak termuat')));
    s.onerror = () => reject(new Error('Pustaka PPT gagal dimuat (cek koneksi)'));
    document.head.appendChild(s);
  });
  return libPromise;
}

const IN = (px) => +(px / 96).toFixed(3);
const PT = (px) => +(px * 0.75).toFixed(1);
const hex = (c) => String(c).replace('#', '').toUpperCase();
const has = (s) => String(s ?? '').trim() !== '';
// Campur dua warna (t = porsi warna a), untuk efek "transparan" pada teks.
const mix = (a, b, t) => { const p = (h) => [0, 2, 4].map((i) => parseInt(String(h).replace('#', '').slice(i, i + 2), 16)); const A = p(a), Bc = p(b); return A.map((v, i) => Math.round(v * t + Bc[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); };
const paras = (s) => String(s || '').split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);

export async function exportPptx(D, themeId, fileName = 'Presentasi') {
  const PptxGenJS = await loadLib();
  const t = themeById(themeId);
  const c = { ...t.c, at: t.c.at || t.c.acc };
  const pages = visibleSlides(D);
  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13,333 × 7,5 inci
  pptx.author = 'Produk AI Slides';
  pptx.title = fileName.replace(/_/g, ' ');
  pptx.company = 'Dibuat dengan Produk AI · Slides';

  // Semua gambar → JPEG/PNG (SVG tidak didukung semua versi PowerPoint)
  // dan dipotong pas ke kotaknya (tidak mengandalkan fitur crop aplikasi presentasi).
  const imgCache = new Map();
  const ras = async (src, w, h) => {
    if (!src) return null;
    const k = `${w}x${h}|${src.length}|${src.slice(-64)}`;
    if (!imgCache.has(k)) {
      let data = await cropTo(src, w, h, { gray: !!t.gray }).catch(() => null);
      if (!data && /^https:/.test(src)) data = await cropTo('/api/images?proxy=' + encodeURIComponent(src), w, h, { gray: !!t.gray }).catch(() => null);
      imgCache.set(k, data);
    }
    return imgCache.get(k);
  };

  const HF = t.hf, BF = t.bf;
  const up = (s) => (t.upper ? String(s).toUpperCase() : String(s));
  const R = IN(t.id === 'pastel' ? 22 : t.id === 'sunset' ? 18 : ['mono', 'luxury', 'swiss', 'brutal'].includes(t.id) ? 0 : 12);

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i], n = i + 1, total = pages.length;
    const s = pptx.addSlide();
    s.background = { color: hex(c.bg) };

    // ---------- helper gambar ----------
    const text = (str, x, y, w, h, o = {}) => s.addText(str, {
      x: IN(x), y: IN(y), w: IN(w), h: IN(h), margin: 0, valign: o.valign || 'top', align: o.align || 'left',
      fontFace: o.font || BF, fontSize: PT(o.size || 17), color: hex(o.color || c.ink), bold: !!o.bold, italic: !!o.italic,
      lineSpacingMultiple: o.lh || 1.3, charSpacing: o.cs, fit: o.fit === false ? undefined : 'shrink', paraSpaceAfter: o.psa,
    });
    const box = (x, y, w, h, fill, o = {}) => s.addShape(o.round === false || R === 0 ? pptx.ShapeType.rect : pptx.ShapeType.roundRect, {
      x: IN(x), y: IN(y), w: IN(w), h: IN(h), rectRadius: o.round === false ? undefined : (o.r ?? R),
      fill: fill ? { color: hex(fill), transparency: o.tr || 0 } : { type: 'none' },
      line: o.line ? { color: hex(o.line), width: o.lw || 1 } : { type: 'none' },
    });
    const rect = (x, y, w, h, fill, o = {}) => box(x, y, w, h, fill, { ...o, round: false });
    const oval = (x, y, w, h, fill, tr = 0) => s.addShape(pptx.ShapeType.ellipse, { x: IN(x), y: IN(y), w: IN(w), h: IN(h), fill: { color: hex(fill), transparency: tr }, line: { type: 'none' } });
    const line = (x, y, w, color, lw = 1) => s.addShape(pptx.ShapeType.line, { x: IN(x), y: IN(y), w: IN(w), h: 0, line: { color: hex(color), width: lw } });
    const shadowed = (x, y, w, h, fill) => {
      if (t.id === 'brutal') { rect(x + 6, y + 6, w, h, c.ink); rect(x, y, w, h, fill, { line: c.ink, lw: 2.25 }); }
      else if (t.shadow) { box(x + 6, y + 6, w, h, c.acc2); box(x, y, w, h, fill, { line: c.line, lw: 2 }); }
      else box(x, y, w, h, fill);
    };
    const image = async (src, x, y, w, h, o = {}) => {
      const data = await ras(src, w, h);
      if (!data) { box(x, y, w, h, c.sf, { line: c.line }); text('Gambar', x, y, w, h, { align: 'center', valign: 'middle', color: c.mut, size: 14 }); return; }
      if (t.shadow || t.id === 'brutal') rect(x + 6, y + 6, w, h, t.id === 'brutal' ? c.ink : c.acc2);
      s.addImage({ data, x: IN(x), y: IN(y), w: IN(w), h: IN(h), rounding: !!o.circle });
    };
    const photoAt = async (x, y, w, h) => {
      const photo = await ras(p.image?.src, w, h);
      if (photo) {
        if (t.shadow) box(x + 8, y + 8, w, h, c.acc);
        s.addImage({ data: photo, x: IN(x), y: IN(y), w: IN(w), h: IN(h), rounding: t.ps === 'circle' });
        if (t.id === 'brutal') rect(x, y, w, h, null, { line: c.ink, lw: 3 });
      } else {
        if (t.ps === 'circle') oval(x, y, w, h, c.sf); else box(x, y, w, h, c.sf);
        text('★', x, y, w, h, { font: HF, size: Math.min(96, w / 3), color: c.at, align: 'center', valign: 'middle' });
      }
    };

    // ---------- dekorasi ----------
    const deco = () => {
      const cover = ['title', 'section', 'closing'].includes(p.layout);
      switch (t.deco) {
        case 'rule': line(80, 30, 1120, c.ink, 0.75); line(80, 658, 1120, c.line, 0.75); break;
        case 'glow': oval(980, -220, 560, 560, c.acc, 90); oval(-200, 480, 480, 480, c.acc2, 91); break;
        case 'frame': rect(22, 22, 1236, 676, null, { line: c.ink, lw: 3 }); rect(1138, 22, 120, 44, c.acc2, { line: c.ink, lw: 3 }); break;
        case 'blobs': oval(1000, -160, 420, 420, c.acc2, 55); oval(-120, 580, 300, 300, c.acc, 82); break;
        case 'pixels': [[0, 0, c.acc], [20, 0, c.acc2], [0, 20, c.acc2], [40, 20, c.acc], [20, 40, c.acc]].forEach(([dx, dy, col]) => rect(1196 + dx, 44 + dy, 16, 16, col));
          for (let x = 0; x < 1280; x += 40) { rect(x, 710, 20, 10, c.acc); rect(x + 20, 710, 20, 10, c.acc2); } break;
        case 'bigindex': text(pad2(n), 760, 400, 470, 380, { font: 'Anton', size: 300, color: mix(c.ink, c.bg, 0.07), align: 'right', fit: false }); break;
        case 'arch': box(1000, 460, 360, 460, c.acc, { r: 1.875, tr: 86 }); box(1130, 550, 200, 260, c.acc2, { r: 1.04, tr: 84 }); break;
        case 'sidebar': if (!(t.cs === 'band' && p.layout === 'title' && p.image?.src)) { rect(0, 0, 24, 720, c.acc); rect(24, 0, 8, 120, c.acc2); } break;
        case 'frame-thin': rect(26, 26, 1228, 668, null, { line: c.acc, lw: 0.75 }); rect(34, 34, 1212, 652, null, { line: c.acc2, lw: 0.5 }); break;
        case 'grid': for (let x = 80; x < 1280; x += 80) s.addShape(pptx.ShapeType.line, { x: IN(x), y: 0, w: 0, h: 7.5, line: { color: hex(c.line), width: 0.5 } });
          for (let y = 80; y < 720; y += 80) line(0, y, 1280, c.line, 0.5);
          rect(0, 0, 1280, 30, c.sf); [['FF5F57', 16], ['FEBC2E', 32], ['28C840', 48]].forEach(([col, x]) => oval(x, 10, 10, 10, col)); break;
        case 'gradient': if (p.layout === 'title' && p.image?.src) { rect(760, 0, 520, 720, c.acc); rect(760, 480, 520, 240, c.acc2, { tr: 40 }); } else { rect(0, 0, 640, 12, c.acc); rect(640, 0, 640, 12, c.acc2); oval(1050, 520, 380, 380, c.acc2, 80); } break;
        case 'double-rule': line(56, 28, 1168, c.acc, 1.5); line(56, 33, 1168, c.acc, 0.75); line(56, 692, 1168, c.acc, 0.75); line(56, 697, 1168, c.acc, 1.5); break;
        case 'swiss': rect(0, 0, 56, 56, c.acc); line(80, 658, 1120, c.ink, 1.5); break;
        case 'dots': for (let y = 10; y < 260; y += 22) for (let x = 950; x < 1280; x += 22) oval(x, y, 6, 6, c.acc2, 65);
          for (let y = 530; y < 720; y += 22) for (let x = 10; x < 260; x += 22) oval(x, y, 6, 6, c.acc, 70); break;
      }
    };
    deco();

    // ---------- judul halaman ----------
    const header = () => {
      const kick = pad2(n);
      const title = up(p.title || '');
      const tsz = (t.hs === 'plain' ? 52 : 44) * (t.id === 'editorial' ? 1.18 : t.id === 'luxury' ? 1.12 : t.id === 'mono' ? 1.15 : t.id === 'brutal' ? 0.9 : t.id === 'terminal' ? 0.86 : 1) * titleScale(p.title);
      const estW = Math.min(1120, title.length * tsz * (t.id === 'terminal' || t.id === 'brutal' ? 0.66 : 0.56) + 40);
      const K = { font: BF, size: 13, color: c.at, bold: true, cs: 2.5 };
      switch (t.hs) {
        case 'number':
          line(80, 48, 1120, c.ink, 1.5);
          text(kick, 80, 66, 110, 46, { ...K, font: HF, size: 30, cs: 0, bold: t.hw >= 700 });
          text(title, 80 + Math.max(60, kick.length * 18 + 22), 62, 1000, 60, { font: HF, size: tsz, bold: t.hw >= 700 });
          break;
        case 'pill': box(80, 56, Math.max(46, kick.length * 11 + 28), 26, c.acc, { r: 0.135 }); text(kick, 80, 56, Math.max(46, kick.length * 11 + 28), 26, { ...K, color: c.on, align: 'center', valign: 'middle', size: 12 });
          text(title, 80, 90, 1120, 64, { font: HF, size: tsz, bold: t.hw >= 700 }); break;
        case 'tag': rect(80, 56, Math.max(46, kick.length * 11 + 24), 26, c.acc2); text(kick, 80, 56, Math.max(46, kick.length * 11 + 24), 26, { ...K, color: c.on, align: 'center', valign: 'middle', size: 12 });
          text(title, 80, 90, 1120, 64, { font: HF, size: tsz, bold: t.hw >= 700 }); break;
        case 'block': text(kick, 80, 58, 600, 20, { ...K, color: c.ink });
          rect(86, 92, estW, 62, c.ink); rect(80, 86, estW, 62, c.acc);
          text(title, 96, 86, estW - 20, 62, { font: HF, size: tsz, valign: 'middle', color: c.ink }); break;
        case 'bar': rect(80, 56, 6, 96, c.acc2); text(kick, 108, 58, 600, 20, { ...K, color: c.acc2 }); text(title, 108, 84, 1090, 64, { font: HF, size: tsz, bold: t.hw >= 700 }); break;
        case 'center': text(kick, 80, 58, 1120, 20, { ...K, align: 'center' }); text(title, 80, 84, 1120, 64, { font: HF, size: tsz, align: 'center' }); line(580, 152, 120, c.acc, 0.75); break;
        case 'prompt': text(`$ cd ~/${kick}`, 80, 58, 900, 20, { ...K, color: c.mut, cs: 0 }); text(`> ${title}_`, 80, 84, 1120, 64, { font: HF, size: tsz, bold: true }); break;
        case 'plain': text(kick, 80, 58, 600, 20, { ...K, color: c.mut }); text(title, 80, 82, 1120, 76, { font: HF, size: tsz }); break;
        default: text(kick, 80, 58, 600, 20, K); text(title, 80, 84, 1120, 64, { font: HF, size: tsz, bold: t.hw >= 700 }); rect(80, 154, 72, 4, c.acc);
      }
    };
    const footer = () => {
      text(String(D.footer ?? D.title ?? '').toUpperCase(), 80, 672, 760, 18, { size: 12, color: c.mut, cs: 1.5 });
      text(`${pad2(n)} / ${pad2(total)}`, 880, 672, 320, 18, { size: 12, color: c.mut, align: 'right', cs: 1.5 });
    };

    // ---------- isi ----------
    const X = 80, Y = 176, BW = 1120, BH = 456;
    const HS = t.id === 'editorial' ? 1.18 : t.id === 'luxury' ? 1.12 : t.id === 'mono' ? 1.15 : t.id === 'brutal' ? 0.9 : t.id === 'terminal' ? 0.86 : 1;
    const strong = ['mono', 'luxury'].includes(t.id) ? c.ink : c.at;
    const L = LAYOUTS[p.layout] ? p.layout : 'bullets';
    if (p.notes) s.addNotes(String(p.notes));
    const bullets = (arr, x, y, w, size = 27, gap = 22, max = 6) => {
      let yy = y;
      (arr || []).filter(has).slice(0, max).forEach((b) => {
        const lines = Math.max(1, Math.ceil((b.length * size * 0.5) / (w - 38)));
        const h = lines * size * 1.38;
        if (t.id === 'terminal') text('>', x, yy, 24, size * 1.38, { size, color: c.acc, bold: true });
        else s.addShape(['brutal', 'swiss'].includes(t.id) ? pptx.ShapeType.rect : pptx.ShapeType.diamond, { x: IN(x + 3), y: IN(yy + size * 0.42), w: IN(14), h: IN(14), fill: { color: hex(c.acc) }, line: { type: 'none' } });
        text(b, x + 38, yy, w - 38, h, { size, lh: 1.25 });
        yy += h + gap;
      });
      return yy;
    };

    if (L === 'title') {
      const hasImg = !!p.image?.src;
      const block = (x, y, w, align = 'left', big = 76) => {
        let yy = y;
        if (has(p.kicker)) { text(up(p.kicker), x, yy, w, 22, { size: 14, color: c.at, bold: true, cs: 3.5, align }); yy += 36; }
        const ns = big * HS;
        const lines = Math.min(4, Math.max(1, Math.ceil((String(p.title || '').length * ns * 0.55) / w)));
        text(up(p.title || ''), x, yy, w, ns * 1.08 * lines, { font: HF, size: ns, bold: t.hw >= 700, align, lh: 1 }); yy += ns * 1.08 * lines + 14;
        if (has(p.subtitle)) { text(p.subtitle, x, yy, Math.min(w, 640), 84, { size: 19, color: c.mut, align, lh: 1.3 }); yy += 92; }
        if (has(p.meta)) text(p.meta, x, yy, w, 24, { size: 16, color: c.mut, align, cs: 1 });
      };
      if (t.cs === 'center') { if (hasImg) await photoAt(556, 70, 168, 168); block(140, hasImg ? 262 : 200, 1000, 'center', 64); }
      else if (t.cs === 'band') { if (hasImg) { rect(0, 0, 460, 720, c.acc); oval(74, 204, 312, 312, c.acc2); await photoAt(80, 210, 300, 300); block(540, 190, 640); } else block(140, 200, 1000); }
      else if (t.cs === 'bigtype') {
        if (hasImg) await photoAt(970, 64, 230, 290);
        if (has(p.kicker)) text(up(p.kicker), 80, 72, 600, 22, { size: 14, color: c.at, bold: true, cs: 3.5 });
        const ns = 112 * HS, w = hasImg ? 860 : 1100, lines = Math.min(3, Math.max(1, Math.ceil((String(p.title || '').length * ns * 0.5) / w)));
        text(up(p.title || ''), 80, 520 - ns * lines, w, ns * lines, { font: HF, size: ns, bold: t.hw >= 700, valign: 'bottom', lh: 0.95 });
        if (has(p.subtitle)) text(p.subtitle, 80, 540, 760, 60, { size: 19, color: c.mut });
        if (has(p.meta)) text(p.meta, 80, 612, 800, 24, { size: 16, color: c.mut });
      } else {
        const left = t.cs === 'split-left';
        if (hasImg) await photoAt(left ? 96 : 764, 150, 420, 420);
        block(hasImg && left ? 588 : 96, 170, hasImg ? 600 : 1000);
      }
      continue;
    }
    if (L === 'section') {
      text(pad2(n), 120, 170, 400, 130, { font: HF, size: 120, color: c.at, bold: t.hw >= 700 });
      text(up(p.title || ''), 120, 320, 1000, 150, { font: HF, size: 64 * HS, bold: t.hw >= 700, lh: 1.05 });
      if (has(p.subtitle)) text(p.subtitle, 120, 480, 820, 70, { size: 22, color: c.mut });
      continue;
    }
    if (L === 'closing') {
      text(up(p.title || ''), 140, 220, 1000, 120, { font: HF, size: 88 * HS, bold: t.hw >= 700, align: 'center', valign: 'middle' });
      if (has(p.subtitle)) text(p.subtitle, 140, 360, 1000, 44, { size: 28, bold: true, color: c.at, align: 'center' });
      if (has(p.body)) text(p.body, 140, 420, 1000, 60, { size: 19, color: c.mut, align: 'center' });
      continue;
    }

    if (L !== 'quote') header();
    footer();

    if (L === 'agenda') {
      const it = (p.bullets || []).filter(has).slice(0, 8), two = it.length > 5;
      it.forEach((b, k) => {
        const col = two ? k % 2 : 0, row = two ? Math.floor(k / 2) : k, x = X + col * 588, y = Y + row * 70, w = two ? 532 : BW;
        text(pad2(k + 1), x, y, 60, 56, { font: HF, size: 30, color: c.at, bold: t.hw >= 700, valign: 'middle' });
        text(b, x + 66, y, w - 66, 56, { size: 26, bold: true, valign: 'middle' });
        line(x, y + 60, w, c.line, 0.75);
      });
    }
    if (L === 'bullets' || L === 'text') {
      const hasImg = !!p.image?.src, left = p.imageSide === 'left';
      const tx = hasImg && left ? X + 532 : X, tw = hasImg ? BW - 532 : BW;
      if (L === 'bullets') bullets(p.bullets, tx, Y + 6, tw, hasImg ? 23 : 27, 22);
      else text(paras(p.body).join('\n\n'), tx, Y, tw, BH, { size: 21, lh: 1.45, psa: 10 });
      if (hasImg) await image(p.image.src, left ? X : X + BW - 480, Y - 6, 480, BH + 6);
    }
    if (L === 'twocol') {
      for (const [k, x] of [['left', X], ['right', X + 590]]) {
        shadowed(x, Y, 530, 330, c.sf);
        text(up(p[k]?.heading || ''), x + 32, Y + 28, 466, 40, { font: HF, size: 28 * HS, color: c.at, bold: t.hw >= 700 });
        bullets(p[k]?.bullets, x + 32, Y + 86, 466, 19, 16, 5);
      }
      text('VS', X + 530, Y + 140, 60, 40, { font: HF, size: 22, color: c.mut, align: 'center', bold: true });
    }
    if (L === 'cards') {
      const it = (p.items || []).slice(0, 4), m = Math.max(1, it.length), g = 22;
      const w = m === 1 ? 640 : (BW - g * (m - 1)) / m;
      it.forEach((x, k) => {
        const x0 = X + k * (w + g);
        shadowed(x0, Y, w, 260, c.sf);
        text(x.icon || '•', x0 + 28, Y + 26, 60, 50, { size: 40 });
        text(up(x.heading || ''), x0 + 28, Y + 92, w - 56, 40, { font: HF, size: 25 * HS, bold: t.hw >= 700 });
        text(x.text || '', x0 + 28, Y + 138, w - 56, 110, { size: 17, color: c.mut });
      });
    }
    if (L === 'stats') {
      const it = (p.stats || []).slice(0, 4), m = Math.max(1, it.length), g = 24;
      const w = m === 1 ? 520 : (BW - g * (m - 1)) / m;
      it.forEach((x, k) => {
        const x0 = X + k * (w + g), y0 = Y + 30;
        shadowed(x0, y0, w, 270, c.sf); rect(x0, y0, w, 6, c.acc);
        text(x.value || '', x0 + 30, y0 + 100, w - 60, 84, { font: HF, size: 68 * HS, color: strong, bold: t.hw >= 700, valign: 'bottom' });
        text(x.label || '', x0 + 30, y0 + 196, w - 60, 56, { size: 19, bold: true });
      });
      if (has(p.body)) text(p.body, X, Y + 322, BW, 26, { size: 15, color: c.mut });
    }
    if (L === 'timeline') {
      const it = (p.steps || []).slice(0, 5), m = Math.max(1, it.length), g = 22;
      const w = (BW - g * (m - 1)) / m;
      line(X + 28, Y + 30 + 27, BW - 56, c.line, 2.25);
      it.forEach((x, k) => {
        const x0 = X + k * (w + g), y0 = Y + 30;
        if (['brutal', 'swiss'].includes(t.id)) rect(x0, y0, 56, 56, c.acc); else oval(x0, y0, 56, 56, c.acc);
        text(String(k + 1), x0, y0, 56, 56, { font: HF, size: 24, color: c.on, align: 'center', valign: 'middle', bold: true });
        text(up(x.title || ''), x0, y0 + 80, w, 36, { font: HF, size: 24 * HS, bold: t.hw >= 700 });
        text(x.text || '', x0, y0 + 122, w, 90, { size: 17, color: c.mut });
      });
    }
    if (L === 'quote') {
      const hasImg = !!p.image?.src, w = hasImg ? 640 : 1040;
      rect(X, 200, 8, 300, c.acc);
      text(p.quote?.text || '', X + 44, 200, w, 230, { font: ['brutal', 'terminal', 'mono'].includes(t.id) ? HF : HF, size: (['brutal', 'terminal', 'mono'].includes(t.id) ? 32 : 38) * HS, lh: 1.3, valign: 'middle' });
      if (has(p.quote?.author)) text(p.quote.author, X + 44, 450, w, 30, { size: 19, color: c.mut, bold: true });
      if (hasImg) await image(p.image.src, X + BW - 420, Y - 6, 420, BH + 6);
    }
    if (L === 'image') {
      const src = p.image?.src;
      if (src) await image(src, X, Y - 6, BW, BH - 30); else box(X, Y - 6, BW, BH - 30, c.sf);
      if (has(p.body)) text(p.body, X, Y + BH - 26, BW, 26, { size: 17, color: c.mut });
    }
    if (p.image?.credit && IMG_CREDIT.includes(L)) text(`Foto: ${p.image.credit} / ${p.image.provider || 'Pexels'}`, 760, 700, 440, 14, { size: 10, color: c.mut, align: 'right' });
  }

  await pptx.writeFile({ fileName: fileName + '.pptx' });
}
const IMG_CREDIT = ['bullets', 'text', 'quote', 'image'];
