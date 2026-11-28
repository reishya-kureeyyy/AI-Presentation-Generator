// AI pembuat presentasi: kerangka → slide lengkap → tulis ulang per slide.
// Penyedia: Google Gemini (default) atau OpenAI. Tanpa API key → template cadangan.

export const LAYOUTS = ['title', 'agenda', 'section', 'bullets', 'text', 'twocol', 'cards', 'stats', 'timeline', 'quote', 'image', 'closing'];
const TONES = { profesional: 'profesional dan meyakinkan', santai: 'santai, ramah, dan mudah dicerna', edukatif: 'edukatif seperti guru yang menjelaskan', persuasif: 'persuasif untuk meyakinkan audiens', kreatif: 'kreatif dan penuh energi' };
const LANGS = { id: 'Bahasa Indonesia', en: 'English' };

// ---------------------------------------------------------------- util teks
const S = (v, n = 300) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
const has = (s) => S(s) !== '';
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
function cut(s, n) {
  s = S(s, 2000);
  if (s.length <= n) return s;
  const c = s.slice(0, n), end = Math.max(c.lastIndexOf('. '), c.lastIndexOf('! '), c.lastIndexOf('? '));
  if (end > n * 0.55) return c.slice(0, end + 1);
  const sp = c.lastIndexOf(' ');
  return (sp > n * 0.6 ? c.slice(0, sp) : c).replace(/[,;:\s]+$/, '') + '…';
}
const arr = (v, max, fn) => (Array.isArray(v) ? v : []).slice(0, max).map(fn).filter((x) => x !== null && x !== undefined);

export function readOptions(o = {}) {
  const count = Math.max(4, Math.min(20, parseInt(o.count, 10) || 8));
  return {
    count,
    lang: LANGS[o.lang] ? o.lang : 'id',
    tone: TONES[o.tone] ? o.tone : 'profesional',
    audience: S(o.audience, 120),
    mode: o.mode === 'text' ? 'text' : 'topic',
    images: o.images !== false,
  };
}

// ---------------------------------------------------------------- penyedia AI
export const aiProvider = () => {
  const p = String(process.env.AI_PROVIDER || '').toLowerCase();
  if (p === 'openai' && process.env.OPENAI_API_KEY) return 'openai';
  if (p === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.OPENAI_API_KEY) return 'openai';
  return null;
};

async function llmJSON(prompt, { timeout = 55_000 } = {}) {
  const provider = aiProvider();
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  try {
    let text = '';
    if (provider === 'gemini') {
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const base = process.env.GEMINI_API_BASE || 'https://generativelanguage.googleapis.com';
      const cfg = { temperature: 0.7, responseMimeType: 'application/json' };
      if (/2\.5-flash/.test(model)) cfg.thinkingConfig = { thinkingBudget: 0 }; // lebih cepat
      const r = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
        body: JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: cfg }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error?.message || `Gemini HTTP ${r.status}`);
      text = j?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
    } else if (provider === 'openai') {
      const base = process.env.OPENAI_API_BASE || 'https://api.openai.com';
      const r = await fetch(`${base}/v1/chat/completions`, {
        method: 'POST', signal: ctrl.signal,
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || 'gpt-5-mini',
          response_format: { type: 'json_object' },
          messages: [{ role: 'system', content: 'Kamu penulis presentasi profesional. Selalu jawab dengan satu objek JSON yang valid.' }, { role: 'user', content: prompt }],
        }),
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j?.error?.message || `OpenAI HTTP ${r.status}`);
      text = j?.choices?.[0]?.message?.content || '';
    } else throw new Error('Tidak ada API key AI');
    return JSON.parse(String(text).replace(/^```(?:json)?\s*|\s*```$/g, ''));
  } finally { clearTimeout(timer); }
}

// ---------------------------------------------------------------- normalisasi
function normOutline(o, opt) {
  const slides = arr(o?.slides, opt.count, (s) => {
    const title = cut(s?.title, 90);
    if (!title) return null;
    return { title, layout: LAYOUTS.includes(s?.layout) ? s.layout : 'bullets', points: arr(s?.points, 6, (p) => cut(p, 140) || null) };
  });
  return { title: cut(o?.title, 120) || slides[0]?.title || 'Presentasi', slides };
}

/** Satu slide dari AI → bentuk aman yang dipakai editor. */
export function normSlide(s, i = 0) {
  if (!s || typeof s !== 'object') return null;
  const layout = LAYOUTS.includes(s.layout) ? s.layout : 'bullets';
  const o = { layout, title: cut(s.title, 110) };
  const bl = (v, max = 6, n = 150) => arr(v, max, (b) => cut(b, n) || null);
  switch (layout) {
    case 'title': o.kicker = cut(s.kicker, 40); o.subtitle = cut(s.subtitle, 180); o.meta = cut(s.meta, 80); break;
    case 'section': o.subtitle = cut(s.subtitle, 160); break;
    case 'agenda': o.bullets = bl(s.bullets, 8, 80); break;
    case 'bullets': o.bullets = bl(s.bullets, 6, 150); break;
    case 'text': o.body = cut(s.body, 700); break;
    case 'twocol': for (const k of ['left', 'right']) o[k] = { heading: cut(s[k]?.heading, 50), bullets: bl(s[k]?.bullets, 5, 110) }; break;
    case 'cards': o.items = arr(s.items, 4, (x) => ({ icon: S(x?.icon, 4) || '•', heading: cut(x?.heading, 50), text: cut(x?.text, 130) })); break;
    case 'stats': o.stats = arr(s.stats, 4, (x) => ({ value: cut(x?.value, 12), label: cut(x?.label, 60) })); o.body = cut(s.body, 160); break;
    case 'timeline': o.steps = arr(s.steps, 5, (x) => ({ title: cut(x?.title, 40), text: cut(x?.text, 110) })); break;
    case 'quote': o.quote = { text: cut(s.quote?.text ?? s.body, 220), author: cut(s.quote?.author, 70) }; break;
    case 'image': o.body = cut(s.body, 160); break;
    case 'closing': o.subtitle = cut(s.subtitle, 120); o.body = cut(s.body, 160); break;
  }
  if (has(s.imageQuery) && ['title', 'bullets', 'text', 'quote', 'image'].includes(layout)) o.imageQuery = S(s.imageQuery, 60);
  if (has(s.notes)) o.notes = cut(s.notes, 900);
  return o;
}
const normSlides = (list, max) => arr(list, max, (s, i) => normSlide(s, i));

// ---------------------------------------------------------------- template cadangan (tanpa AI)
function chunksFromText(text, count) {
  const blocks = String(text).split(/\n\s*\n|\n(?=#+\s)|\n(?=\d+[.)]\s)/).map((b) => b.trim()).filter(Boolean);
  const out = blocks.map((b) => {
    const lines = b.split('\n').map((l) => l.replace(/^[#\-*•\d.)\s]+/, '').trim()).filter(Boolean);
    let title = lines[0] || '';
    let rest = lines.slice(1);
    if (title.length > 80 || rest.length === 0) {
      const sents = b.replace(/\n/g, ' ').split(/(?<=[.!?])\s+/).filter(Boolean);
      title = sents[0].replace(/[.!?]$/, '');
      rest = sents.slice(1);
    }
    const points = rest.flatMap((l) => l.split(/(?<=[.!?])\s+/)).map((x) => x.trim()).filter(Boolean).slice(0, 5);
    return { title: cut(cap(title), 80), points: points.map((p) => cut(cap(p), 140)) };
  });
  return out.slice(0, Math.max(1, count - 2));
}
export function templateOutline(input, opt) {
  const topic = S(input, 120) || 'Presentasi';
  if (opt.mode === 'text' && S(input, 50000).length > 60) {
    const parts = chunksFromText(input, opt.count);
    const title = cut(parts[0]?.title || 'Presentasi', 90);
    return { title, slides: [{ title, layout: 'title', points: [] }, ...parts.map((p) => ({ ...p, layout: 'bullets' })), { title: 'Terima Kasih', layout: 'closing', points: [] }].slice(0, opt.count) };
  }
  const en = opt.lang === 'en';
  const mid = Math.max(1, opt.count - 5);
  const core = Array.from({ length: mid }, (_, i) => ({ title: en ? `Key Point ${i + 1}` : `Poin Penting ${i + 1}`, layout: 'bullets', points: [en ? `Explain an important aspect of ${topic}` : `Jelaskan aspek penting tentang ${topic}`, en ? 'Add an example or data' : 'Tambahkan contoh atau data pendukung'] }));
  return {
    title: cap(topic),
    slides: [
      { title: cap(topic), layout: 'title', points: [] },
      { title: 'Agenda', layout: 'agenda', points: [] },
      { title: en ? 'Background' : 'Latar Belakang', layout: 'bullets', points: [en ? `Why ${topic} matters` : `Mengapa ${topic} penting`, en ? 'Current situation' : 'Kondisi saat ini'] },
      ...core,
      { title: en ? 'Conclusion' : 'Kesimpulan', layout: 'bullets', points: [en ? 'Key takeaways' : 'Ringkasan poin utama', en ? 'Next steps' : 'Langkah selanjutnya'] },
      { title: en ? 'Thank You' : 'Terima Kasih', layout: 'closing', points: [] },
    ].slice(0, opt.count),
  };
}
export function templateSlides(outline, opt) {
  const titles = outline.slides.filter((s) => !['title', 'agenda', 'closing'].includes(s.layout)).map((s) => s.title);
  const en = opt.lang === 'en';
  return outline.slides.map((s, i) => {
    if (s.layout === 'title' || i === 0) return { layout: 'title', kicker: en ? 'Presentation' : 'Presentasi', title: outline.title, subtitle: s.points?.[0] || '', meta: '' };
    if (s.layout === 'agenda') return { layout: 'agenda', title: s.title, bullets: titles.slice(0, 8) };
    if (s.layout === 'closing') return { layout: 'closing', title: s.title || (en ? 'Thank You' : 'Terima Kasih'), subtitle: en ? 'Any questions?' : 'Ada pertanyaan?', body: '' };
    return { layout: 'bullets', title: s.title, bullets: (s.points?.length ? s.points : [en ? 'Write your point here' : 'Tulis poinmu di sini']).map((p) => cut(p, 150)), imageQuery: opt.images && i % 2 === 0 ? S(s.title, 40) : undefined };
  }).map((s) => normSlide(s));
}

// ---------------------------------------------------------------- prompt
const rules = (opt) => `Bahasa: ${LANGS[opt.lang]}. Gaya: ${TONES[opt.tone]}.${opt.audience ? ` Audiens: ${opt.audience}.` : ''}
Aturan: jangan mengarang statistik, kutipan tokoh, atau data spesifik yang tidak bisa dipertanggungjawabkan — bila memakai angka, tandai sebagai perkiraan/ilustrasi di "body" slide angka, atau gunakan layout lain. Teks singkat dan padat (gaya slide, bukan esai). Tanpa markdown, tanpa emoji kecuali "icon" di kartu.`;

function outlinePrompt(input, opt) {
  return `Buat KERANGKA presentasi berisi tepat ${opt.count} slide.
${opt.mode === 'text' ? `Ubah TEKS/CATATAN berikut menjadi presentasi (pertahankan isi & faktanya):\n"""${S(input, 20000)}"""` : `Topik / permintaan: """${S(input, 2000)}"""`}
${rules(opt)}
Slide pertama = layout "title", slide terakhir = layout "closing". Pilih layout yang paling cocok untuk tiap slide dari: ${LAYOUTS.join(', ')} (variasikan; jangan semua "bullets").
Jawab JSON: {"title": "judul presentasi", "slides": [{"title": "judul slide", "layout": "...", "points": ["2-4 poin isi singkat"]}]}`;
}

function slidesPrompt(outline, opt) {
  return `Kembangkan kerangka berikut menjadi ${outline.slides.length} slide presentasi LENGKAP, urutan & judul sama, layout boleh disesuaikan bila lebih cocok.
KERANGKA: ${JSON.stringify(outline)}
${rules(opt)}
Bentuk tiap slide (isi hanya bidang yang sesuai layout-nya):
- title: {"layout":"title","kicker":"label kecil mis. Presentasi · 2026","title":"...","subtitle":"1 kalimat","meta":"(kosongkan)"}
- agenda: {"layout":"agenda","title":"Agenda","bullets":["3-6 topik"]}
- section: {"layout":"section","title":"...","subtitle":"..."}
- bullets: {"layout":"bullets","title":"...","bullets":["3-5 poin, maks 15 kata"]}
- text: {"layout":"text","title":"...","body":"1-2 paragraf pendek"}
- twocol: {"layout":"twocol","title":"...","left":{"heading":"...","bullets":["2-4"]},"right":{"heading":"...","bullets":["2-4"]}}
- cards: {"layout":"cards","title":"...","items":[{"icon":"1 emoji","heading":"...","text":"1 kalimat"}]} (3-4 item)
- stats: {"layout":"stats","title":"...","stats":[{"value":"angka singkat","label":"..."}],"body":"sumber atau keterangan 'ilustrasi'"} (2-4)
- timeline: {"layout":"timeline","title":"...","steps":[{"title":"...","text":"1 kalimat"}]} (3-5)
- quote: {"layout":"quote","title":"...","quote":{"text":"...","author":"..."}} (hanya kutipan umum/peribahasa atau dari teks pengguna)
- image: {"layout":"image","title":"...","body":"keterangan"}
- closing: {"layout":"closing","title":"Terima kasih","subtitle":"ajakan/pertanyaan","body":""}
Untuk tiap slide tambahkan "notes" (catatan pembicara 2-4 kalimat)${opt.images ? ' dan, untuk slide title/bullets/text/quote/image yang cocok diberi foto, "imageQuery": 2-4 kata kunci BAHASA INGGRIS untuk mencari foto stok (mis. "small business laptop")' : ''}.
Jawab JSON: {"title":"...","slides":[...]}`;
}

function rewritePrompt(slide, instruction, opt, deckTitle) {
  return `Tulis ulang SATU slide dari presentasi "${S(deckTitle, 120)}".
Slide saat ini (JSON): ${JSON.stringify(slide)}
Permintaan pengguna: """${S(instruction, 300) || 'Perbaiki dan perjelas isinya.'}"""
${rules(opt)}
Pertahankan "layout" kecuali pengguna meminta bentuk lain (layout tersedia: ${LAYOUTS.join(', ')}). Sertakan "notes" yang diperbarui.
Jawab JSON berupa satu objek slide dengan bidang yang sama seperti contoh.`;
}

// ---------------------------------------------------------------- API utama
async function withAI(fn, fallback) {
  if (!aiProvider()) return { ...fallback(), mode: 'template' };
  try { return { ...(await fn()), mode: 'ai', provider: aiProvider() }; }
  catch (e) {
    console.error('AI gagal:', e.message);
    return { ...fallback(), mode: 'template', error: e.message, note: 'AI sedang tidak tersedia, kerangka dibuat dengan template otomatis.' };
  }
}

export async function makeOutline(input, rawOpt, { ai = true } = {}) {
  const opt = readOptions(rawOpt);
  const fb = () => ({ outline: templateOutline(input, opt) });
  if (!ai) return { ...fb(), mode: 'template' };
  return withAI(async () => {
    const o = normOutline(await llmJSON(outlinePrompt(input, opt)), opt);
    if (o.slides.length < 2) throw new Error('Kerangka dari AI terlalu pendek');
    return { outline: o };
  }, fb);
}

export async function makeSlides(outlineIn, rawOpt, { ai = true } = {}) {
  const opt = readOptions(rawOpt);
  const outline = normOutline(outlineIn, { ...opt, count: 20 });
  if (!outline.slides.length) throw new Error('Kerangka kosong');
  const fb = () => ({ title: outline.title, slides: templateSlides(outline, opt) });
  if (!ai) return { ...fb(), mode: 'template' };
  return withAI(async () => {
    const r = await llmJSON(slidesPrompt(outline, opt), { timeout: 57_000 });
    const slides = normSlides(r?.slides, 20);
    if (slides.length < 2) throw new Error('Slide dari AI kosong');
    if (!opt.images) slides.forEach((s) => delete s.imageQuery);
    return { title: cut(r.title, 120) || outline.title, slides };
  }, fb);
}

export async function rewriteSlide(slide, instruction, rawOpt, deckTitle, { ai = true } = {}) {
  const opt = readOptions(rawOpt);
  const clean = normSlide(slide) || normSlide({ layout: 'bullets', title: 'Slide' });
  const fb = () => ({ slide: clean });
  if (!ai) return { ...fb(), mode: 'template', note: 'Bantuan AI sedang dimatikan admin.' };
  return withAI(async () => {
    const s = normSlide(await llmJSON(rewritePrompt(clean, instruction, opt, deckTitle)));
    if (!s) throw new Error('Jawaban AI tidak sesuai');
    return { slide: s };
  }, () => ({ ...fb(), note: 'AI belum aktif — slide tidak berubah. Pasang GEMINI_API_KEY atau OPENAI_API_KEY.' }));
}
