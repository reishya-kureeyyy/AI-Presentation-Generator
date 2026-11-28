import { api, $, $$, busy, getMe, site } from './common.js';
import { THEME_IDS } from './themes.js';

const params = new URLSearchParams(location.search);
const theme = THEME_IDS.includes(params.get('theme')) ? params.get('theme') : null;
let mode = params.get('mode') === 'daftar' || location.pathname === '/daftar' ? 'daftar' : 'masuk';

async function afterAuth(user) {
  if (theme) {
    try {
      await api('/api/auth/me', { method: 'PATCH', body: { defaultTheme: theme } });
      return (location.href = '/buat');
    } catch {}
  }
  const next = params.get('next');
  location.href = next && /^\/[a-z]/.test(next) ? next : '/app';
}

const me = await getMe();
if (me) afterAuth(me);

function setMode(m) {
  mode = m;
  $$('.tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
  $$('[data-only="daftar"]').forEach((e) => (e.hidden = m !== 'daftar'));
  $('#title').textContent = m === 'daftar' ? 'Buat akun baru' : 'Selamat datang kembali';
  $('#lead').textContent = m === 'daftar' ? 'Gratis. Cukup nama, Gmail, dan password.' : 'Masuk untuk melanjutkan dokumenmu.';
  $('#submit').textContent = m === 'daftar' ? 'Daftar & Mulai' : 'Masuk';
  $('#password').autocomplete = m === 'daftar' ? 'new-password' : 'current-password';
  $('#err').hidden = true;
  history.replaceState(null, '', (m === 'daftar' ? '/daftar' : '/masuk') + (theme ? '?theme=' + theme : ''));
}
$$('.tabs button').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
setMode(mode);

// Pendaftaran bisa ditutup admin
let regOpen = true;
site.then((s) => {
  regOpen = s.registrationOpen !== false;
  if (!regOpen) {
    const n = document.createElement('div');
    n.className = 'alert alert--info'; n.dataset.only = 'daftar';
    n.textContent = 'Pendaftaran akun baru sedang ditutup sementara. Yang sudah punya akun tetap bisa masuk.';
    n.hidden = mode !== 'daftar';
    $('#form').prepend(n);
  }
});

$('#togglePw').addEventListener('click', () => {
  const i = $('#password'); i.type = i.type === 'password' ? 'text' : 'password';
});

function fieldErr(id, msg) {
  const f = $('#' + id).closest('.field');
  f.classList.toggle('is-invalid', !!msg);
}

$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('#name').value.trim();
  const email = $('#email').value.trim().toLowerCase();
  const password = $('#password').value;
  const err = $('#err');
  err.hidden = true;
  ['name', 'email', 'password'].forEach((i) => fieldErr(i, ''));
  let msg = '';
  if (mode === 'daftar' && name.length < 2) { msg = 'Isi nama minimal 2 karakter.'; fieldErr('name', 1); }
  else if (!/^[a-z0-9._%+-]+@(gmail|googlemail)\.com$/.test(email)) { msg = 'Username harus alamat Gmail, contoh: nama@gmail.com'; fieldErr('email', 1); }
  else if (password.length < (mode === 'daftar' ? 8 : 1)) { msg = mode === 'daftar' ? 'Password minimal 8 karakter.' : 'Isi password.'; fieldErr('password', 1); }
  if (msg) { err.textContent = msg; err.hidden = false; return; }
  const btn = $('#submit');
  busy(btn, true);
  try {
    const { user } = await api(mode === 'daftar' ? '/api/auth/register' : '/api/auth/login', { method: 'POST', body: { name, email, password } });
    await afterAuth(user);
  } catch (ex) {
    err.textContent = ex.message; err.hidden = false;
    busy(btn, false);
  }
});
