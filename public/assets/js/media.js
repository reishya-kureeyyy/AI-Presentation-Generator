// Utilitas gambar & penskalaan slide.
import { W, H } from './themes.js';

/** Kecilkan gambar ke sisi terpanjang `max` px, simpan sebagai JPEG (PNG bila transparan & kecil). */
export async function compressImage(file, max = 1400, quality = 0.8) {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * s)); c.height = Math.max(1, Math.round(bmp.height * s));
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return c.toDataURL('image/jpeg', quality);
}

/** Skala slide 1280×720 agar pas di wadah. contain = muat penuh (mode presentasi). */
export function fitSlide(wrap, scaler, { contain = false } = {}) {
  const apply = () => {
    const w = wrap.clientWidth || W, h = wrap.clientHeight || H;
    const s = contain ? Math.min(w / W, h / H) : w / W;
    scaler.style.width = W + 'px';
    scaler.style.transform = `scale(${s})`;
    if (contain) { scaler.style.left = (w - W * s) / 2 + 'px'; scaler.style.top = (h - H * s) / 2 + 'px'; }
  };
  apply();
  if (!wrap.__ro) { wrap.__ro = new ResizeObserver(apply); wrap.__ro.observe(wrap); }
  return apply;
}

/** Ubah gambar apa pun (termasuk SVG) menjadi PNG/JPEG data URL — untuk PPT. */
export function rasterize(src, { max = 1600, type = 'image/jpeg', quality = 0.88, fill = '#ffffff' } = {}) {
  return new Promise((resolve, reject) => {
    if (!src) return resolve(null);
    if (/^data:image\/(jpeg|jpg|png)/i.test(src)) return resolve(src);
    const im = new Image();
    im.onload = () => {
      const w0 = im.naturalWidth || 800, h0 = im.naturalHeight || 600;
      const s = Math.min(1, max / Math.max(w0, h0));
      const c = document.createElement('canvas');
      c.width = Math.round(w0 * s); c.height = Math.round(h0 * s);
      const g = c.getContext('2d');
      if (fill) { g.fillStyle = fill; g.fillRect(0, 0, c.width, c.height); }
      g.drawImage(im, 0, 0, c.width, c.height);
      resolve(c.toDataURL(type, quality));
    };
    im.onerror = () => reject(new Error('Gambar tidak bisa dibaca'));
    im.src = src;
  });
}

/** Potong gambar ke rasio w:h (tengah) — agar tidak gepeng di aplikasi yang mengabaikan "crop". */
export function cropTo(src, w, h, { max = 1600, quality = 0.88, gray = false } = {}) {
  return new Promise((resolve, reject) => {
    const im = new Image();
    if (/^https?:/.test(src)) im.crossOrigin = 'anonymous';
    im.onload = () => {
      const iw = im.naturalWidth, ih = im.naturalHeight, r = w / h;
      let sw = iw, sh = iw / r;
      if (sh > ih) { sh = ih; sw = ih * r; }
      const sx = (iw - sw) / 2, sy = (ih - sh) / 2;
      const scale = Math.min(1, max / Math.max(sw, sh));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(sw * scale)); c.height = Math.max(1, Math.round(sh * scale));
      const g = c.getContext('2d'); g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
      if (gray) g.filter = 'grayscale(1) contrast(1.05)';
      g.drawImage(im, sx, sy, sw, sh, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', quality));
    };
    im.onerror = () => reject(new Error('Gambar tidak bisa dibaca'));
    im.src = src;
  });
}
