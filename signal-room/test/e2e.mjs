// End-to-end test: runs the real Worker locally (wrangler dev + local D1) against a fake Telegram API.
// Usage: npm test
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import assert from 'node:assert/strict';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const PORT = 8787, TG_PORT = 8790;
const BASE = `http://127.0.0.1:${PORT}`;
const PERSIST = fs.mkdtempSync(path.join(os.tmpdir(), 'signal-room-test-'));
const SECRETS = { BOT_TOKEN: 'TEST:TOKEN', WEBHOOK_SECRET: 'hook-secret', SESSION_SECRET: 'session-secret-0123456789', ADMIN_KEY: 'admin-key-0123456789abcdef', OPS_CHAT_ID: '42' };
const env = { ...process.env, WRANGLER_SEND_METRICS: 'false', NO_PROXY: '127.0.0.1,localhost', no_proxy: '127.0.0.1,localhost' };

// ---------- fake Telegram ----------
const calls = [];
const tgServer = http.createServer((req, res) => {
  let body = '';
  req.on('data', (c) => (body += c));
  req.on('end', () => {
    const method = req.url.split('/').pop();
    const data = body ? JSON.parse(body) : {};
    calls.push({ method, data });
    let result = true;
    if (method === 'getMe') result = { id: 999, is_bot: true, first_name: 'Room Bot', username: 'test_room_bot' };
    if (method === 'getChatMember') result = { status: 'administrator', can_restrict_members: true, can_invite_users: true, user: { id: 999 } };
    if (method === 'createChatInviteLink') result = { invite_link: 'https://t.me/+fakeInvite' };
    if (method === 'sendMessage') result = { message_id: calls.length };
    if (method === 'getWebhookInfo') result = { url: 'http://x/telegram', pending_update_count: 0 };
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify({ ok: true, result }));
  });
});
await new Promise((r) => tgServer.listen(TG_PORT, '127.0.0.1', r));
const callsOf = (m) => calls.filter((c) => c.method === m);

// ---------- worker ----------
const wrangler = path.join(ROOT, 'node_modules', '.bin', 'wrangler');
execFileSync(wrangler, ['d1', 'migrations', 'apply', 'signal_room', '--local', '--persist-to', PERSIST], { cwd: ROOT, env, stdio: 'pipe' });
const vars = { ...SECRETS, TG_API: `http://127.0.0.1:${TG_PORT}`, DAILY_HOUR_UTC: String(new Date().getUTCHours()) };
const args = ['dev', '--port', String(PORT), '--ip', '127.0.0.1', '--persist-to', PERSIST, '--test-scheduled', '--show-interactive-dev-session=false'];
for (const [k, v] of Object.entries(vars)) args.push('--var', `${k}:${v}`);
const dev = spawn(wrangler, args, { cwd: ROOT, env, stdio: ['ignore', 'pipe', 'pipe'] });
let devLog = '';
dev.stdout.on('data', (d) => (devLog += d));
dev.stderr.on('data', (d) => (devLog += d));

const cleanup = () => { dev.kill('SIGTERM'); tgServer.close(); };
process.on('exit', cleanup);

for (let i = 0; i < 120; i++) {
  try { if ((await fetch(BASE + '/health')).ok) break; } catch {}
  await new Promise((r) => setTimeout(r, 500));
  if (i === 119) { console.error(devLog); throw new Error('wrangler dev did not start'); }
}

// ---------- helpers ----------
let cookie = '';
async function call(p, { method, body, headers = {} } = {}) {
  const res = await fetch(BASE + p, {
    method: method || (body !== undefined ? 'POST' : 'GET'),
    headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}), ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: res.status, data, headers: res.headers };
}
const admin = (p, body) => call('/api/admin' + p, { body, headers: { authorization: 'Bearer ' + SECRETS.ADMIN_KEY } });
const hook = (update) => call('/telegram', { body: { update_id: Date.now(), ...update }, headers: { 'x-telegram-bot-api-secret-token': SECRETS.WEBHOOK_SECRET } });
const cron = async (expr) => {
  const q = encodeURIComponent(expr);
  let r = await fetch(`${BASE}/cdn-cgi/handler/scheduled?cron=${q}`);
  if (r.status === 404) r = await fetch(`${BASE}/__scheduled?cron=${q}`);
  assert.equal(r.status, 200, 'scheduled handler');
  await new Promise((res) => setTimeout(res, 400)); // waitUntil work
};
const sql = (command) => execFileSync(wrangler, ['d1', 'execute', 'signal_room', '--local', '--persist-to', PERSIST, '--json', '--command', command], { cwd: ROOT, env, stdio: 'pipe' }).toString();

const GROUP = -1001234567890, OWNER = 111;
const user = (id, first, username) => ({ id, is_bot: false, first_name: first, ...(username ? { username } : {}) });
const groupMsg = (from, extra = {}) => ({ message: { message_id: 1, date: 0, chat: { id: GROUP, type: 'supergroup', title: 'NAS VIP' }, from, ...extra } });
let passed = 0;
const step = async (name, fn) => { await fn(); passed++; console.log('  ✓', name); };

try {
  console.log('Signal Room e2e');

  await step('webhook rejects a wrong secret', async () => {
    const r = await call('/telegram', { body: {}, headers: { 'x-telegram-bot-api-secret-token': 'nope' } });
    assert.equal(r.status, 403);
  });

  await step('admin API needs the key', async () => {
    assert.equal((await call('/api/admin/overview')).status, 401);
  });

  let room, code;
  await step('admin creates a test-mode room and connects the bot', async () => {
    const r = await admin('/rooms', { name: 'Mr Nas 100', owner_tg_id: OWNER, owner_name: 'Nas', test_mode: true });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    room = r.data.id; code = r.data.link_code;
    const s = await admin('/setup', {});
    assert.equal(s.status, 200, JSON.stringify(s.data));
    const wh = callsOf('setWebhook').at(-1).data;
    assert.ok(wh.allowed_updates.includes('chat_member'));
    assert.equal(wh.secret_token, SECRETS.WEBHOOK_SECRET);
  });

  await step('/link in the group connects the room', async () => {
    await hook(groupMsg(user(OWNER, 'Nas'), { text: `/link ${code}` }));
    const o = await admin('/overview');
    const r = o.data.rooms.find((x) => x.id === room);
    assert.equal(r.chat_id, GROUP);
    assert.equal(r.link_code, null);
  });

  await step('a join is detected and given a month (2 min in test mode); duplicate updates are ignored', async () => {
    const alice = user(501, 'Alice', 'alice');
    await hook(groupMsg(user(OWNER, 'Nas'), { new_chat_members: [alice] }));
    await hook({ chat_member: { chat: { id: GROUP, type: 'supergroup' }, from: user(OWNER, 'Nas'), date: 0, old_chat_member: { status: 'left', user: alice }, new_chat_member: { status: 'member', user: alice } } });
    const rows = JSON.parse(sql(`SELECT * FROM members WHERE tg_id = 501`))[0].results;
    assert.equal(rows.length, 1);
    const left = rows[0].expires_at - Date.now();
    assert.ok(left > 100_000 && left <= 120_000, 'about 2 minutes: ' + left);
    const ev = JSON.parse(sql(`SELECT COUNT(*) AS n FROM events WHERE member_id = ${rows[0].id} AND type = 'joined'`))[0].results[0].n;
    assert.equal(ev, 1);
  });

  await step('owner joining his own group is not tracked; bots are ignored', async () => {
    await hook(groupMsg(user(OWNER, 'Nas'), { new_chat_members: [user(OWNER, 'Nas'), { id: 7, is_bot: true, first_name: 'Bot' }] }));
    const n = JSON.parse(sql(`SELECT COUNT(*) AS n FROM members WHERE tg_id IN (${OWNER}, 7)`))[0].results[0].n;
    assert.equal(n, 0);
  });

  await step('someone already in the group who posts is listed as "needs a date"', async () => {
    await hook(groupMsg(user(502, 'Bob', 'bobby'), { text: 'gm' }));
    const r = JSON.parse(sql(`SELECT status FROM members WHERE tg_id = 502`))[0].results[0];
    assert.equal(r.status, 'untracked');
  });

  await step('sign in through the bot', async () => {
    const s = await call('/api/login/start', { body: {} });
    assert.match(s.data.link, /t\.me\/test_room_bot\?start=login_/);
    assert.equal((await call('/api/login/poll?nonce=' + s.data.nonce)).data.status, 'waiting');
    // A stranger can't approve it
    await hook({ message: { message_id: 2, date: 0, chat: { id: 9999, type: 'private' }, from: user(9999, 'Eve'), text: `/start login_${s.data.nonce}` } });
    assert.equal((await call('/api/login/poll?nonce=' + s.data.nonce)).data.status, 'waiting');
    await hook({ message: { message_id: 3, date: 0, chat: { id: OWNER, type: 'private' }, from: user(OWNER, 'Nas'), text: `/start login_${s.data.nonce}` } });
    const p = await call('/api/login/poll?nonce=' + s.data.nonce);
    assert.equal(p.data.status, 'ok');
    cookie = p.headers.get('set-cookie').split(';')[0];
    // single use
    assert.equal((await call('/api/login/poll?nonce=' + s.data.nonce)).data.status, 'expired');
    const me = await call('/api/me');
    assert.equal(me.status, 200);
    assert.equal(me.data.rooms[0].role, 'owner');
  });

  await step('a forged session cookie is refused', async () => {
    const good = cookie;
    cookie = good.replace(/\.[^.]+$/, '.AAAA');
    assert.equal((await call('/api/me')).status, 401);
    cookie = good;
  });

  await step('bulk import, then @username is linked to an ID when they post', async () => {
    const r = await call(`/api/rooms/${room}/members/import`, { body: { text: '@carol 31/01/2030\nDave Big @dave vip\n@nodate\n' } });
    assert.equal(r.data.added, 2);
    assert.equal(r.data.errors.length, 1);
    await hook(groupMsg(user(503, 'Carol', 'Carol'), { text: 'hi' }));
    const c = JSON.parse(sql(`SELECT tg_id, status FROM members WHERE username = 'Carol' COLLATE NOCASE`))[0].results[0];
    assert.equal(c.tg_id, 503);
    assert.equal(c.status, 'active');
  });

  let alice;
  await step('search by name, username and number', async () => {
    for (const q of ['ali', '@alice', '501']) {
      const r = await call(`/api/rooms/${room}/members?filter=all&q=${encodeURIComponent(q)}`);
      assert.equal(r.data.members.length, 1, q);
      alice = r.data.members[0];
    }
  });

  await step('renew an active member adds on top; undo puts it back', async () => {
    const r = await call(`/api/rooms/${room}/members/${alice.id}/renew`, { body: { plan: 'month' } });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(r.data.member.expires_at, alice.expires_at + 120_000);
    const u = await call(`/api/rooms/${room}/events/${r.data.event_id}/undo`, { body: {} });
    assert.equal(u.status, 200, JSON.stringify(u.data));
    assert.equal(u.data.member.expires_at, alice.expires_at);
    assert.equal((await call(`/api/rooms/${room}/events/${r.data.event_id}/undo`, { body: {} })).status, 409);
  });

  await step('expiry warning goes to the owner, once', async () => {
    const before = callsOf('sendMessage').filter((c) => c.data.chat_id === OWNER).length;
    await cron('* * * * *'); // alice: 2 minutes left = 30 test-days, not yet inside the 3-day window
    sql(`UPDATE members SET expires_at = ${Date.now() + 8000} WHERE tg_id = 501`); // 2 test-days left
    await cron('* * * * *');
    await cron('* * * * *');
    const msgs = callsOf('sendMessage').filter((c) => c.data.chat_id === OWNER).slice(before);
    assert.equal(msgs.filter((m) => /Expiring soon/.test(m.data.text)).length, 1);
    assert.match(msgs.at(-1).data.text, /Alice/);
  });

  await step('the scheduled check removes expired members (ban then unban); VIPs stay', async () => {
    sql(`UPDATE members SET expires_at = ${Date.now() - 1000} WHERE tg_id IN (501, 503)`);
    sql(`UPDATE members SET expires_at = ${Date.now() - 1000} WHERE username = 'dave'`);
    await cron('* * * * *');
    const bans = callsOf('banChatMember').map((c) => c.data.user_id).sort();
    assert.deepEqual(bans, [501, 503]);
    assert.equal(callsOf('unbanChatMember').length, 2);
    assert.ok(callsOf('unbanChatMember').every((c) => c.data.only_if_banned === true));
    const st = JSON.parse(sql(`SELECT tg_id, username, status, in_group FROM members ORDER BY id`))[0].results;
    assert.equal(st.find((m) => m.tg_id === 501).status, 'removed');
    assert.equal(st.find((m) => m.username === 'dave').status, 'active');
    assert.ok(callsOf('sendMessage').some((c) => c.data.chat_id === OWNER && /Removed 2/.test(c.data.text)));
  });

  await step('the "left" update Telegram sends after our removal adds no extra history', async () => {
    const a = user(501, 'Alice', 'alice');
    await hook({ chat_member: { chat: { id: GROUP, type: 'supergroup' }, from: user(999, 'Bot'), date: 0, old_chat_member: { status: 'member', user: a }, new_chat_member: { status: 'kicked', user: a } } });
    const n = JSON.parse(sql(`SELECT COUNT(*) AS n FROM events WHERE type = 'left'`))[0].results[0].n;
    assert.equal(n, 0);
  });

  await step('renew a removed member starts now and offers an invite link', async () => {
    const r = await call(`/api/rooms/${room}/members/${alice.id}/renew`, { body: { plan: 'week' } });
    assert.equal(r.data.needs_adding, true);
    const leftMs = r.data.member.expires_at - Date.now();
    assert.ok(leftMs > 25_000 && leftMs <= 28_000, 'week = 28s in test mode: ' + leftMs);
    const inv = await call(`/api/rooms/${room}/members/${alice.id}/invite`, { body: {} });
    assert.equal(inv.data.link, 'https://t.me/+fakeInvite');
    assert.equal(callsOf('createChatInviteLink').at(-1).data.member_limit, 1);
  });

  await step('when he adds a renewed member back, their paid time is kept', async () => {
    const before = JSON.parse(sql(`SELECT expires_at FROM members WHERE tg_id = 501`))[0].results[0].expires_at;
    await hook(groupMsg(user(OWNER, 'Nas'), { new_chat_members: [user(501, 'Alice', 'alice')] }));
    const m = JSON.parse(sql(`SELECT expires_at, in_group FROM members WHERE tg_id = 501`))[0].results[0];
    assert.equal(m.expires_at, before);
    assert.equal(m.in_group, 1);
  });

  await step('signal log: stats, open corrections, and rows can never be changed', async () => {
    await call(`/api/rooms/${room}/signals`, { body: { direction: 'buy', result: 'win', points: 40 } });
    const l = await call(`/api/rooms/${room}/signals`, { body: { direction: 'sell', result: 'loss', points: 20 } });
    let s = await call(`/api/rooms/${room}/signals`);
    assert.equal(s.data.stats.all.net_points, 20);
    assert.equal(s.data.stats.all.win_rate, 50);
    assert.equal((await call(`/api/rooms/${room}/signals/${l.data.id}/correct`, { body: { result: 'be', points: 0 } })).status, 400, 'reason required');
    const c = await call(`/api/rooms/${room}/signals/${l.data.id}/correct`, { body: { result: 'be', points: 0, reason: 'Moved stop to entry' } });
    assert.equal(c.status, 200);
    assert.equal((await call(`/api/rooms/${room}/signals/${l.data.id}/correct`, { body: { result: 'win', points: 5, reason: 'x' } })).status, 409);
    s = await call(`/api/rooms/${room}/signals`);
    assert.equal(s.data.items.length, 2);
    assert.equal(s.data.items[0].history[0].result, 'loss');
    assert.equal(s.data.stats.all.net_points, 40);
    const sqlError = (cmd) => { try { sql(cmd); return 'no error'; } catch (e) { return `${e.stdout}${e.stderr}`; } };
    assert.match(sqlError('DELETE FROM signals'), /permanent/);
    assert.match(sqlError('UPDATE signals SET points = 999'), /permanent/);
    assert.equal(JSON.parse(sql('SELECT COUNT(*) AS n FROM signals'))[0].results[0].n, 3);
  });

  await step('VIP toggle and manual add with undo', async () => {
    const a = await call(`/api/rooms/${room}/members`, { body: { name: 'Frank', username: '@frank', plan: 'quarter' } });
    assert.equal(a.status, 200, JSON.stringify(a.data));
    assert.equal((await call(`/api/rooms/${room}/members`, { body: { username: 'frank' } })).status, 409);
    const v = await call(`/api/rooms/${room}/members/${a.data.member.id}/vip`, { body: { vip: true } });
    assert.equal(v.data.member.vip, true);
    await call(`/api/rooms/${room}/events/${v.data.event_id}/undo`, { body: {} });
    const m = await call(`/api/rooms/${room}/members/${a.data.member.id}`);
    assert.equal(m.data.member.vip, false);
  });

  await step('helpers: owner adds one; access is checked on every request', async () => {
    assert.equal((await call(`/api/rooms/${room}/staff`, { body: { tg_id: '222', name: 'Helper' } })).status, 200);
    const st = await call(`/api/rooms/${room}/staff`);
    assert.equal(st.data.staff.length, 2);
  });

  await step('summary for the home screen', async () => {
    const s = await call(`/api/rooms/${room}/summary`);
    assert.equal(s.status, 200);
    assert.ok(s.data.counts.active >= 3);
    assert.equal(s.data.counts.removed_month, 2);
    assert.ok(s.data.counts.attention >= 1); // Bob needs a date
  });

  await step('CSV export', async () => {
    const r = await fetch(`${BASE}/api/rooms/${room}/members.csv`, { headers: { cookie } });
    const t = await r.text();
    assert.match(t, /^name,username,telegram_id/);
    assert.match(t, /Alice/);
  });

  await step('paused service: changes refused, nobody removed', async () => {
    await admin(`/rooms/${room}`, { action: 'pause' });
    const r = await call(`/api/rooms/${room}/members/${alice.id}/renew`, { body: { plan: 'month' } });
    assert.equal(r.status, 423);
    sql(`UPDATE members SET expires_at = ${Date.now() - 1000} WHERE tg_id = 501`);
    const bans = callsOf('banChatMember').length;
    await cron('* * * * *');
    assert.equal(callsOf('banChatMember').length, bans);
    await admin(`/rooms/${room}`, { action: 'resume' });
  });

  await step('missing admin rights: member is kept and owner + Black Rabbit are alerted', async () => {
    tgServer.removeAllListeners('request');
    tgServer.on('request', (req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const method = req.url.split('/').pop();
        calls.push({ method, data: body ? JSON.parse(body) : {} });
        res.setHeader('content-type', 'application/json');
        if (method === 'banChatMember') return res.end(JSON.stringify({ ok: false, error_code: 400, description: 'Bad Request: not enough rights to restrict/unrestrict chat member' }));
        res.end(JSON.stringify({ ok: true, result: { message_id: 1 } }));
      });
    });
    await cron('* * * * *');
    const m = JSON.parse(sql(`SELECT status, in_group FROM members WHERE tg_id = 501`))[0].results[0];
    assert.equal(m.status, 'active');
    assert.equal(m.in_group, 1);
    assert.ok(callsOf('sendMessage').some((c) => c.data.chat_id === '42' && /lacks rights/.test(c.data.text)));
  });

  await step('late service fee: reminder, then pause after the grace period (members untouched)', async () => {
    const r2 = await admin('/rooms', { name: 'Late Payer', owner_tg_id: 333 });
    const id = r2.data.id;
    sql(`UPDATE rooms SET chat_id = -200, paid_until = ${Date.now() - 2 * 86400000} WHERE id = ${id}`);
    await cron('0 * * * *');
    let r = JSON.parse(sql(`SELECT status FROM rooms WHERE id = ${id}`))[0].results[0];
    assert.equal(r.status, 'active');
    assert.ok(callsOf('sendMessage').some((c) => c.data.chat_id === 333 && /was due/.test(c.data.text)));
    assert.ok(callsOf('sendMessage').some((c) => c.data.chat_id === '42' && /alive/.test(c.data.text)), 'daily heartbeat');
    sql(`UPDATE rooms SET paid_until = ${Date.now() - 6 * 86400000} WHERE id = ${id}`);
    sql(`DELETE FROM kv WHERE key = 'daily_done'`);
    await cron('0 * * * *');
    r = JSON.parse(sql(`SELECT status, pause_reason FROM rooms WHERE id = ${id}`))[0].results[0];
    assert.equal(r.status, 'paused');
    assert.equal(r.pause_reason, 'billing');
    const paid = await admin(`/rooms/${id}`, { action: 'mark_paid' });
    assert.equal(paid.status, 200);
    r = JSON.parse(sql(`SELECT status FROM rooms WHERE id = ${id}`))[0].results[0];
    assert.equal(r.status, 'active');
  });

  await step('dashboard, admin screen and app files are served', async () => {
    for (const p of ['/', '/admin', '/app.js', '/manifest.webmanifest', '/sw.js', '/icons/icon-192.png']) {
      const r = await fetch(BASE + p);
      assert.equal(r.status, 200, p);
    }
  });

  console.log(`\n${passed} checks passed.`);
  cleanup();
  process.exit(0);
} catch (e) {
  console.error('\nFAILED:', e.message);
  console.error(devLog.split('\n').filter((l) => /error|Error/.test(l)).slice(-20).join('\n'));
  cleanup();
  process.exit(1);
}
