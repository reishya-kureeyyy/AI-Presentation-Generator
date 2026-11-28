// Kartu tema + thumbnail mini (render slide asli, diskalakan).
import { renderSlide, SAMPLE, THEMES } from './themes.js';
import { esc } from './common.js';
import { fitSlide } from './media.js';

export function themeCard(t, { active = false, isDefault = false, d = 0 } = {}) {
  return `<button type="button" class="tcard fade-up${active ? ' is-active' : ''}" style="--d:${d}" data-theme="${t.id}" aria-pressed="${active}" title="${esc(t.desc)}">
    <div class="tcard__thumb tcard__thumb--wide"><div class="scaler"></div><span class="tcard__check">✓</span>${isDefault ? '<span class="pill tcard__default">Default</span>' : ''}</div>
    <div class="tcard__body"><div class="tcard__name"><span class="tcard__sw">${t.sw.map((c) => `<i style="background:${c}"></i>`).join('')}</span>${esc(t.name)}</div><div class="tcard__desc">${esc(t.desc)}</div></div></button>`;
}

/** Isi thumbnail kartu tema dengan slide (default: slide judul contoh). */
export function mountThumbs(root, data = SAMPLE, slide = null) {
  const d = data && data.slides?.length ? data : SAMPLE;
  const s = slide || d.slides.find((x) => !x.hidden) || SAMPLE.slides[0];
  root.querySelectorAll('.tcard').forEach((c) => {
    const sc = c.querySelector('.scaler');
    sc.innerHTML = renderSlide(d, s, c.dataset.theme, 1, 1);
    fitSlide(c.querySelector('.tcard__thumb'), sc);
  });
}
export { THEMES };
