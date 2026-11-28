import { q } from '../../lib/db.js';
import { route, send, body, str, HttpError } from '../../lib/http.js';
import { currentUser, requireUser, publicUser } from '../../lib/auth.js';
import { THEME_IDS } from '../../lib/themes.js';

export default route({
  async GET(req, res) {
    const u = await currentUser(req);
    send(res, 200, { user: u ? publicUser(u) : null });
  },
  // Simpan tema default akun
  async PATCH(req, res) {
    const u = await requireUser(req);
    const b = body(req);
    const theme = str(b.defaultTheme, 30);
    if (!THEME_IDS.includes(theme)) throw new HttpError(422, 'Tema tidak dikenal.');
    await q('UPDATE users SET default_theme = $1 WHERE id = $2', [theme, u.id]);
    send(res, 200, { user: publicUser({ ...u, default_theme: theme }) });
  },
});
