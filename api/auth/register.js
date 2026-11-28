import bcrypt from 'bcryptjs';
import { q, logEvent } from '../../lib/db.js';
import { getSettings } from '../../lib/settings.js';
import { route, send, body, str, clientIp, HttpError } from '../../lib/http.js';
import { startSession, throttle, recordAttempt, publicUser } from '../../lib/auth.js';

export default route({
  async POST(req, res) {
    if (!(await getSettings()).registration_open) throw new HttpError(403, 'Pendaftaran akun baru sedang ditutup sementara.');
    const b = body(req);
    const name = str(b.name, 80);
    const email = str(b.email, 120).toLowerCase();
    const password = typeof b.password === 'string' ? b.password : '';
    if (name.length < 2) throw new HttpError(422, 'Nama minimal 2 karakter.');
    if (!/^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/.test(email)) throw new HttpError(422, 'Username harus alamat Gmail (contoh: nama@gmail.com).');
    if (password.length < 8 || password.length > 72) throw new HttpError(422, 'Password minimal 8 karakter.');
    const key = 'reg:' + clientIp(req);
    await throttle(key, 10, 60);
    await recordAttempt(key);
    const hash = await bcrypt.hash(password, 10);
    const { rows } = await q(
      `INSERT INTO users (name, email, password_hash, last_login_at, last_seen_at) VALUES ($1, $2, $3, now(), now())
       ON CONFLICT (email) DO NOTHING RETURNING id, name, email, default_theme, role`,
      [name, email, hash]
    );
    if (!rows[0]) throw new HttpError(409, 'Gmail ini sudah terdaftar. Silakan masuk.');
    await logEvent('register', rows[0].id);
    await startSession(req, res, rows[0]);
    send(res, 201, { user: publicUser(rows[0]) });
  },
});
