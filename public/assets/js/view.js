// Halaman publik /p/<slug>: tonton presentasi tanpa login.
import { api, $, esc } from './common.js';
import { renderDeck, visibleSlides, renderSlide } from './themes.js';
import { fitSlide } from './media.js';

const slug = location.pathname.split('/').filter(Boolean)[1] || new URLSearchParams(location.search).get('s') || '';
let P;
try { ({ portfolio: P } = await api('/api/public?s=' + encodeURIComponent(slug))); }
catch (e) {
  $('#deck').innerHTML = `<div class="empty" style="min-height:60vh"><img src="/assets/img/empty.svg" alt=""><h1 class="dash__title">Tidak ditemukan</h1><p>${esc(e.message)}</p><a class="btn btn--primary btn--sm" href="/">Buat presentasi sendiri</a></div>`;
  $('#present').hidden = true; throw e;
}
const D = P.data || {};
document.title = `${D.title || P.title} · Presentasi`;
$('#vwName').textContent = D.title || P.title;
$('#deck').innerHTML = renderDeck(D, P.theme).map((h) => `<div class="slide-wrap"><div class="scaler">${h}</div></div>`).join('');
document.querySelectorAll('#deck .slide-wrap').forEach((w) => fitSlide(w, w.firstElementChild));

const slides = visibleSlides(D), show = $('#show');
let i = 0, fit;
const draw = () => {
  i = Math.max(0, Math.min(slides.length - 1, i));
  $('#showScaler').innerHTML = renderSlide(D, slides[i], P.theme, i + 1, slides.length);
  $('#showInfo').textContent = `${i + 1} / ${slides.length}`;
  fit ||= fitSlide($('#showStage'), $('#showScaler'), { contain: true }); fit();
};
const close = () => { show.hidden = true; if (document.fullscreenElement) document.exitFullscreen?.(); };
$('#present').addEventListener('click', async () => { i = 0; show.hidden = false; draw(); try { await show.requestFullscreen?.(); } catch {} });
$('#showPrev').addEventListener('click', () => { i--; draw(); });
$('#showNext').addEventListener('click', () => { i++; draw(); });
$('#showStage').addEventListener('click', () => { i++; draw(); });
$('#showClose').addEventListener('click', close);
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) show.hidden = true; else fit?.(); });
document.addEventListener('keydown', (e) => {
  if (show.hidden) return;
  if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); i++; draw(); }
  if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); i--; draw(); }
  if (e.key === 'Escape') close();
});
