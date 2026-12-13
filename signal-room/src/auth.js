import { botInfo } from './telegram.js';
import { b64url, b64urlDecode, hmac, httpError, json, one, randomToken, run, safeEqual } from './util.js';

const COOKIE = 'sr_session';
const SESSION_DAYS = 30;

/**
 * Sign-in with Telegram through the bot. Works inside an installed home-screen app on Android and iPhone,
 * where pop-up login widgets don't:
 *   1. the app asks for a one-time code and opens t.me/<bot>?start=login_<code>
 *   2. he taps Start; the bot checks he is the owner or a helper and approves the code
 *   3. the app, polling, receives its session cookie
 */
export async function loginStart(env) {
  const nonce = randomToken(16);
  await run(env, 'INSERT INTO login_requests (nonce, created_at) VALUES (?, ?)', nonce, Date.now());
  const bot = await botInfo(env);
  return json({ nonce, link: `https://t.me/${bot.username}?start=login_${nonce}`, app_link: `tg://resolve?domain=${bot.username}&start=login_${nonce}` });
}

export async function loginPoll(env, url) {
  const nonce = url.searchParams.get('nonce') || '';
  const req = await one(env, 'SELECT * FROM login_requests WHERE nonce = ?', nonce);
  if (!req || Date.now() - req.created_at > 10 * 60_000) return json({ status: 'expired' });
  if (!req.approved_at) return json({ status: 'waiting' });
  await run(env, 'DELETE FROM login_requests WHERE nonce = ?', nonce); // one use only
  const cookie = await makeSession(env, { id: req.tg_id, name: req.name });
  return json({ status: 'ok' }, 200, { 'set-cookie': cookie });
}

export function logout() {
  return json({ ok: true }, 200, { 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` });
}

async function makeSession(env, user) {
  if (!env.SESSION_SECRET) throw new Error('SESSION_SECRET is not set');
  const payload = b64url(new TextEncoder().encode(JSON.stringify({ id: user.id, name: user.name, exp: Date.now() + SESSION_DAYS * 86_400_000 })));
  const sig = await hmac(env.SESSION_SECRET, payload);
  return `${COOKIE}=${payload}.${sig}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`;
}

/** The signed-in staff member, or a 401. Access is re-checked against the staff list on every request. */
export async function requireUser(env, req) {
  const raw = (req.headers.get('cookie') || '').split(/;\s*/).find((c) => c.startsWith(COOKIE + '='));
  if (!raw) throw httpError(401, 'Please sign in.');
  const [payload, sig] = raw.slice(COOKIE.length + 1).split('.');
  if (!payload || !sig || !safeEqual(sig, await hmac(env.SESSION_SECRET, payload))) throw httpError(401, 'Please sign in.');
  let user;
  try {
    user = JSON.parse(new TextDecoder().decode(Uint8Array.from(b64urlDecode(payload), (c) => c.charCodeAt(0))));
  } catch {
    throw httpError(401, 'Please sign in.');
  }
  if (!user.exp || user.exp < Date.now()) throw httpError(401, 'Your session ended. Please sign in again.');
  return user;
}

/** Staff row for this user in this room (owner or helper), or a 403. */
export async function requireStaff(env, user, roomId) {
  const s = await one(env, 'SELECT * FROM staff WHERE room_id = ? AND tg_id = ?', roomId, user.id);
  if (!s) throw httpError(403, 'You don’t have access to this room.');
  return s;
}

export function requireAdmin(env, req) {
  const auth = req.headers.get('authorization') || '';
  const key = auth.replace(/^Bearer\s+/i, '');
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 16 || !safeEqual(key, env.ADMIN_KEY)) throw httpError(401, 'Wrong admin key.');
}
