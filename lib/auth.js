// Shared-password sign-in with a signed session cookie.
// APP_PASSWORD: everyone on the sales team. ADMIN_PASSWORD (optional): may also
// change the team rulebook and the Claude settings. With no APP_PASSWORD the app
// runs open, for local use.
import crypto from 'node:crypto';

const APP = process.env.APP_PASSWORD || '';
const ADMIN = process.env.ADMIN_PASSWORD || '';
const SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const COOKIE = 'dd_session';
const DAYS = 14;
export const authEnabled = !!APP;

const b64 = (s) => Buffer.from(s).toString('base64url');
const sign = (v) => crypto.createHmac('sha256', SECRET).update(v).digest('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };

function readCookie(req) {
  const m = (req.headers.cookie || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!m) return null;
  const [v, s] = m.slice(COOKIE.length + 1).split('.');
  if (!v || !s || !same(sign(v), s)) return null;
  try { const d = JSON.parse(Buffer.from(v, 'base64url').toString()); return d.exp > Date.now() ? d : null; } catch { return null; }
}

export function currentUser(req) {
  if (!authEnabled) return { name: 'Local user', role: 'admin' };
  return readCookie(req);
}

export function login(req, res) {
  const { name, password } = req.body || {};
  const who = String(name || '').trim().slice(0, 60);
  if (!authEnabled) return res.json({ name: 'Local user', role: 'admin' });
  let role = null;
  if (ADMIN && same(password || '', ADMIN)) role = 'admin';
  else if (same(password || '', APP)) role = 'rep';
  if (!who || !role) return setTimeout(() => res.status(401).json({ error: 'Wrong name or password.' }), 800);
  const v = b64(JSON.stringify({ name: who, role, exp: Date.now() + DAYS * 864e5 }));
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie', `${COOKIE}=${v}.${sign(v)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${DAYS * 86400}${secure ? '; Secure' : ''}`);
  res.json({ name: who, role });
}

export function logout(req, res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
  res.json({ ok: true });
}

export function requireUser(req, res, next) {
  const u = currentUser(req);
  if (!u) return res.status(401).json({ error: 'Sign in first.' });
  req.user = u; next();
}
export function requireAdmin(req, res, next) {
  if (req.user && req.user.role === 'admin') return next();
  res.status(403).json({ error: 'Only admins can change this (Settings, the team rulebook, the Rampart knowledge). Sign in with the admin password.' });
}
