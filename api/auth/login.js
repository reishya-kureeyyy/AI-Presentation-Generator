import bcrypt from 'bcryptjs';
import { q, logEvent } from '../../lib/db.js';
import { route, send, body, str, clientIp, HttpError } from '../../lib/http.js';
import { startSession, throttle, recordAttempt, clearAttempts, publicUser } from '../../lib/auth.js';

// Hash dummy agar waktu respons sama walau email tidak terdaftar.
const DUMMY = bcrypt.hashSync('dummy-password-tidak-dipakai', 10);

export default route({
  async POST(req, res) {
    const b = body(req);
    const email = str(b.email, 120).toLowerCase();
    const password = typeof b.password === 'string' ? b.password.slice(0, 72) : '';
    if (!email || !password) throw new HttpError(422, 'Isi Gmail dan password.');
    const key = 'login:' + clientIp(req) + ':' + email;
    await throttle(key, 8, 15);
    const { rows } = await q('SELECT id, name, email, password_hash, default_theme, role, is_blocked FROM users WHERE email = $1', [email]);
    const u = rows[0];
    const ok = await bcrypt.compare(password, u ? u.password_hash : DUMMY);
    if (!u || !ok) {
      await recordAttempt(key);
      throw new HttpError(401, 'Gmail atau password salah.');
    }
    if (u.is_blocked) throw new HttpError(403, 'Akun ini dinonaktifkan. Hubungi admin.');
    await clearAttempts(key);
    await q('UPDATE users SET last_login_at = now(), last_seen_at = now() WHERE id = $1', [u.id]);
    await logEvent('login', u.id);
    await startSession(req, res, u);
    send(res, 200, { user: publicUser(u) });
  },
});
