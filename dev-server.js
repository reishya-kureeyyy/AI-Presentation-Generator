// Server lokal untuk development: meniru Vercel (static + /api/* functions).
// Jalankan: npm run dev  → http://localhost:3000
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// Muat .env (tanpa dependensi tambahan)
const envFile = path.join(ROOT, '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
const PUB = path.join(ROOT, 'public');
const PORT = Number(process.env.PORT || 3000);
const vercel = JSON.parse(fs.readFileSync(path.join(ROOT, 'vercel.json'), 'utf8'));
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.woff': 'font/woff', '.txt': 'text/plain; charset=utf-8', '.json': 'application/json', '.ico': 'image/x-icon', '.webp': 'image/webp' };

function findApi(p) {
  const parts = p.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  let dir = path.join(ROOT, 'api');
  const query = {};
  for (let i = 0; i < parts.length; i++) {
    const last = i === parts.length - 1;
    const seg = parts[i];
    if (last) {
      if (fs.existsSync(path.join(dir, seg + '.js'))) return { file: path.join(dir, seg + '.js'), query };
      if (fs.existsSync(path.join(dir, seg, 'index.js'))) return { file: path.join(dir, seg, 'index.js'), query };
    } else if (fs.existsSync(path.join(dir, seg))) { dir = path.join(dir, seg); continue; }
    const dyn = fs.existsSync(dir) && fs.readdirSync(dir).find((f) => /^\[.+\](\.js)?$/.test(f));
    if (!dyn) return null;
    query[dyn.replace(/^\[|\](\.js)?$/g, '')] = decodeURIComponent(seg);
    if (last && dyn.endsWith('.js')) return { file: path.join(dir, dyn), query };
    dir = path.join(dir, dyn);
  }
  if (!parts.length && fs.existsSync(path.join(dir, 'index.js'))) return { file: path.join(dir, 'index.js'), query };
  return null;
}

function sendStatic(res, file, status = 200) {
  res.writeHead(status, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
  fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  let p = decodeURIComponent(url.pathname);
  for (const h of vercel.headers || []) {
    const re = new RegExp('^' + h.source.replace('(.*)', '.*') + '$');
    if (re.test(p)) for (const { key, value } of h.headers) res.setHeader(key, value);
  }
  if (p.startsWith('/api/')) {
    const hit = findApi(p);
    if (!hit) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"error":"Not found"}'); }
    let raw = '';
    for await (const c of req) {
      raw += c;
      if (raw.length > 4.5e6) { res.writeHead(413, { 'Content-Type': 'application/json' }); return res.end('{"error":"Data terlalu besar (maks 4,5 MB seperti di Vercel)."}'); }
    }
    req.query = { ...Object.fromEntries(url.searchParams), ...hit.query };
    if (raw && String(req.headers['content-type'] || '').includes('json')) { try { req.body = JSON.parse(raw); } catch { req.body = raw; } } else req.body = raw;
    try {
      const mod = await import(pathToFileURL(hit.file).href);
      await mod.default(req, res);
    } catch (e) { console.error(e); if (!res.headersSent) { res.writeHead(500); res.end('{"error":"dev server error"}'); } }
    return;
  }
  for (const r of vercel.rewrites || []) {
    // dukung pola sederhana "/p/:slug"
    const re = new RegExp('^' + r.source.replace(/:[a-z]+/gi, '[^/]+') + '$');
    if (re.test(p)) { p = r.destination; break; }
  }
  if (p.includes('..')) { res.writeHead(400); return res.end(); }
  const cands = p.endsWith('/') ? [p + 'index.html'] : [p, p + '.html'];
  for (const c of cands) {
    const f = path.join(PUB, c);
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return sendStatic(res, f);
  }
  const nf = path.join(PUB, '404.html');
  if (fs.existsSync(nf)) return sendStatic(res, nf, 404);
  res.writeHead(404); res.end('Not found');
}).listen(PORT, () => console.log(`▶ Produk AI Slides: http://localhost:${PORT}`));
