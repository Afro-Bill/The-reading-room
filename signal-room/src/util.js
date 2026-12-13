export const DAY = 86_400_000;
export const TEST_DAY = 4_000; // in test mode a day is 4 seconds, so a 30-day month is 2 minutes

export const PLANS = {
  week:    { label: '1 week',   days: 7 },
  month:   { label: '1 month',  days: 30, months: 1 },
  quarter: { label: '3 months', days: 90, months: 3 },
};

export function dayMs(room) {
  return room && room.test_mode ? TEST_DAY : DAY;
}

export function planLabel(plan, days) {
  if (plan === 'custom') return `${days} day${days == 1 ? '' : 's'}`;
  return PLANS[plan]?.label || plan;
}

/** Add one plan period to a time. Live rooms use calendar months; test mode scales days down. */
export function addPlan(fromMs, plan, customDays, room) {
  const p = PLANS[plan];
  const days = plan === 'custom' ? Number(customDays) : p?.days;
  if (!days || days < 1 || days > 3660) throw httpError(400, 'Choose a plan or a number of days (1–3660).');
  if (room?.test_mode) return fromMs + days * TEST_DAY;
  if (p?.months) return addMonths(fromMs, p.months);
  return fromMs + days * DAY;
}

export function addMonths(ms, n) {
  const d = new Date(ms);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + n);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d.getTime();
}

export function isoDay(ms) {
  return new Date(ms).toISOString().slice(0, 10);
}

export function fmtDate(ms, room) {
  if (room?.test_mode) return new Date(ms).toISOString().slice(11, 19) + ' UTC';
  return new Date(ms).toUTCString().slice(5, 16); // "14 Jan 2027"
}

export function displayName(m) {
  const n = [m.first_name, m.last_name].filter(Boolean).join(' ').trim();
  if (n) return n;
  if (m.username) return '@' + m.username;
  if (m.tg_id) return 'ID ' + m.tg_id;
  return 'Unknown';
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
}

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...headers },
  });
}

export function httpError(status, message) {
  const e = new Error(message);
  e.status = status;
  return e;
}

export function randomToken(bytes = 16) {
  const a = crypto.getRandomValues(new Uint8Array(bytes));
  return [...a].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function randomCode(len = 8) {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = crypto.getRandomValues(new Uint8Array(len));
  return [...a].map((b) => alphabet[b % alphabet.length]).join('');
}

const enc = new TextEncoder();

export async function hmac(secret, data) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(data));
  return b64url(new Uint8Array(sig));
}

export function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64urlDecode(str) {
  const s = str.replace(/-/g, '+').replace(/_/g, '/');
  return atob(s + '='.repeat((4 - (s.length % 4)) % 4));
}

/** Constant-time string comparison. */
export function safeEqual(a, b) {
  a = String(a ?? '');
  b = String(b ?? '');
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

// --- tiny D1 helpers ---
export const one = (env, sql, ...args) => env.DB.prepare(sql).bind(...args).first();
export const all = async (env, sql, ...args) => (await env.DB.prepare(sql).bind(...args).all()).results;
export const run = (env, sql, ...args) => env.DB.prepare(sql).bind(...args).run();

export async function kvGet(env, key) {
  const r = await one(env, 'SELECT value FROM kv WHERE key = ?', key);
  return r ? r.value : null;
}
export async function kvSet(env, key, value) {
  await run(env, 'INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value', key, String(value));
}
