import { route, send } from '../../lib/http.js';
import { endSession } from '../../lib/auth.js';

export default route({
  async POST(req, res) {
    endSession(req, res);
    send(res, 200, { ok: true });
  },
});
