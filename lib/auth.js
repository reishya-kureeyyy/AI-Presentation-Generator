// Sesi login: JWT (HS256) di cookie HttpOnly + Secure + SameSite=Lax.
import { SignJWT, jwtVerify } from 'jose';
import { q } from './db.js';
import { HttpError } from './http.js';

const COOKIE = 'cvsess';
const MAX_AGE = 60 * 60 * 24 * 30; // 30 hari

function secret() {
  const s = process.env.AUTH_SECRET || '';
  if (s.length < 32) throw Object.assign(new Error('AUTH_SECRET belum diatur (min. 32 karakter).'), { status: 500, expose: true });
  return new TextEncoder().encode(s);
}

function isSecure(req) {
  return (req.headers['x-forwarded-proto'] || '').includes('https') || process.env.VERCEL === '1';
}

export async function startSession(req, res, user) {
  const token = await new SignJWT({ uid: String(user.id) })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE}${isSecure(req) ? '; Secure' : ''}`);
}

export function endSession(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${isSecure(req) ? '; Secure' : ''}`);
}

function readCookie(req) {
  const raw = req.headers.cookie || '';
  for (const part of raw.split(';')) {
    const [k, ...v] = part.trim().split('=');
    if (k === COOKIE) return v.join('=');
  }
  return '';
}

/** User yang sedang login, atau null. */
export async function currentUser(req) {
  const token = readCookie(req);
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ['HS256'] });
    const { rows } = await q(`SELECT ${USER_COLS} FROM users WHERE id = $1`, [payload.uid]);
    const u = rows[0];
    return u && !u.is_blocked ? u : null; // akun diblokir admin = otomatis keluar
  } catch {
    return null;
  }
}

export async function requireUser(req) {
  const u = await currentUser(req);
  if (!u) throw new HttpError(401, 'Silakan masuk terlebih dahulu.');
  return u;
}

/** Batasi percobaan (login/daftar) per kunci: maks `max` dalam `minutes` menit. */
export async function throttle(key, max, minutes) {
  const { rows } = await q(`SELECT COUNT(*)::int AS n FROM auth_attempts WHERE key = $1 AND created_at > now() - ($2 || ' minutes')::interval`, [key, String(minutes)]);
  if (rows[0].n >= max) throw new HttpError(429, 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
}
export async function recordAttempt(key) {
  await q('INSERT INTO auth_attempts (key) VALUES ($1)', [key]);
  if (Math.random() < 0.05) await q(`DELETE FROM auth_attempts WHERE created_at < now() - interval '1 day'`);
}
export async function clearAttempts(key) {
  await q('DELETE FROM auth_attempts WHERE key = $1', [key]);
}

export const USER_COLS = 'id, name, email, default_theme, role, is_blocked, ai_limit, created_at';

/** Email di ADMIN_EMAILS selalu admin (untuk admin pertama); selain itu lihat kolom role. */
export const adminEmails = () => String(process.env.ADMIN_EMAILS || '').toLowerCase().split(/[\s,;]+/).filter(Boolean);
export const isAdmin = (u) => !!u && (u.role === 'admin' || adminEmails().includes(String(u.email).toLowerCase()));

export async function requireAdmin(req) {
  const u = await requireUser(req);
  if (!isAdmin(u)) throw new HttpError(403, 'Halaman ini khusus admin.');
  return u;
}

export const publicUser = (u) => ({ id: String(u.id), name: u.name, email: u.email, defaultTheme: u.default_theme, isAdmin: isAdmin(u) });
