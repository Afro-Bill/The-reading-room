import { requireAdmin } from './auth.js';
import { processRoom } from './cron.js';
import { addEvent } from './members.js';
import { opsSend } from './ops.js';
import { botInfo, tg } from './telegram.js';
import { addMonths, all, esc, httpError, json, kvGet, kvSet, one, randomCode, run, isoDay } from './util.js';

/** Black Rabbit's private controls. Every call needs `Authorization: Bearer <ADMIN_KEY>`. */
export async function handleAdmin(req, env, url) {
  requireAdmin(env, req);
  const path = url.pathname.replace(/^\/api\/admin/, '');
  const method = req.method;
  const body = method === 'GET' ? {} : await req.json().catch(() => ({}));

  if (path === '/overview' && method === 'GET') return json(await overview(env, url));

  if (path === '/setup' && method === 'POST') {
    // Connect the bot to this server: webhook (with the updates we need) and its command menu.
    await run(env, "DELETE FROM kv WHERE key = 'bot'"); // refresh cached bot info
    const me = await botInfo(env);
    const hook = `${url.origin}/telegram`;
    await tg(env, 'setWebhook', {
      url: hook,
      secret_token: env.WEBHOOK_SECRET,
      allowed_updates: ['message', 'chat_member', 'my_chat_member'],
      drop_pending_updates: false,
      max_connections: 20,
    });
    await tg(env, 'setMyCommands', { commands: [{ command: 'start', description: 'Get your Telegram ID / alerts' }], scope: { type: 'all_private_chats' } });
    await tg(env, 'setMyDescription', { description: 'Manages memberships for a private signal room. by Black Rabbit' }).catch(() => {});
    return json({ ok: true, bot: me, webhook: hook });
  }

  if (path === '/test-alert' && method === 'POST') {
    await opsSend(env, `🐇 Test alert from ${esc(env.BRAND || 'Signal Room')} — alerts reach you.`);
    return json({ ok: true, sent_to: env.OPS_CHAT_ID ? 'OPS_CHAT_ID' : null });
  }

  if (path === '/rooms' && method === 'POST') {
    const name = String(body.name || '').trim();
    const ownerId = Number(String(body.owner_tg_id || '').replace(/\D/g, ''));
    if (!name || !ownerId) throw httpError(400, 'Room name and the owner’s Telegram ID are required.');
    const code = randomCode(8);
    const now = Date.now();
    const r = await run(
      env,
      `INSERT INTO rooms (name, link_code, test_mode, monthly_fee, paid_until, created_at) VALUES (?, ?, ?, ?, ?, ?)`,
      name, code, body.test_mode ? 1 : 0, body.monthly_fee || null, body.paid_until ? Date.parse(body.paid_until) || null : null, now,
    );
    const roomId = r.meta.last_row_id;
    await run(env, "INSERT INTO staff (room_id, tg_id, name, role, notify, added_at) VALUES (?, ?, ?, 'owner', 1, ?)", roomId, ownerId, body.owner_name || null, now);
    return json({ ok: true, id: roomId, link_code: code });
  }

  const rm = path.match(/^\/rooms\/(\d+)$/);
  if (rm && method === 'POST') {
    const room = await one(env, 'SELECT * FROM rooms WHERE id = ?', Number(rm[1]));
    if (!room) throw httpError(404, 'Room not found.');
    return json(await roomAction(env, room, body));
  }

  throw httpError(404, 'Not found.');
}

async function roomAction(env, room, body) {
  const ops = { name: 'Black Rabbit' };
  switch (body.action) {
    case 'pause':
      await run(env, "UPDATE rooms SET status = 'paused', pause_reason = 'manual' WHERE id = ?", room.id);
      await addEvent(env, room.id, null, 'service', ops, 'Service paused');
      return { ok: true };
    case 'resume':
      await run(env, "UPDATE rooms SET status = 'active', pause_reason = NULL WHERE id = ?", room.id);
      await addEvent(env, room.id, null, 'service', ops, 'Service resumed');
      return { ok: true };
    case 'test_on':
    case 'test_off':
      await run(env, 'UPDATE rooms SET test_mode = ? WHERE id = ?', body.action === 'test_on' ? 1 : 0, room.id);
      return { ok: true };
    case 'mark_paid': {
      // One more month of service; un-pause if it was paused for non-payment.
      const months = Math.max(1, Math.min(12, Number(body.months) || 1));
      // Keep the same billing date if they're paying on time or a little late; restart it if it lapsed long ago.
      const base = room.paid_until && room.paid_until > Date.now() - 40 * 86_400_000 ? room.paid_until : Date.now();
      const until = addMonths(base, months);
      await run(env, 'UPDATE rooms SET paid_until = ?, bill_notice_day = NULL WHERE id = ?', until, room.id);
      if (room.status === 'paused' && room.pause_reason === 'billing') {
        await run(env, "UPDATE rooms SET status = 'active', pause_reason = NULL WHERE id = ?", room.id);
      }
      return { ok: true, paid_until: isoDay(until) };
    }
    case 'set_billing': {
      const paid = body.paid_until ? Date.parse(body.paid_until) : null;
      await run(
        env, 'UPDATE rooms SET paid_until = ?, monthly_fee = ?, grace_days = ? WHERE id = ?',
        Number.isFinite(paid) ? paid : null, body.monthly_fee ?? room.monthly_fee, Math.max(0, Number(body.grace_days ?? room.grace_days) || 5), room.id,
      );
      return { ok: true };
    }
    case 'rename':
      if (!String(body.name || '').trim()) throw httpError(400, 'Name required.');
      await run(env, 'UPDATE rooms SET name = ? WHERE id = ?', String(body.name).trim(), room.id);
      return { ok: true };
    case 'new_link_code': {
      const code = randomCode(8);
      await run(env, 'UPDATE rooms SET link_code = ? WHERE id = ?', code, room.id);
      return { ok: true, link_code: code };
    }
    case 'set_owner': {
      const id = Number(String(body.owner_tg_id || '').replace(/\D/g, ''));
      if (!id) throw httpError(400, 'Telegram ID required.');
      await run(env, "UPDATE staff SET role = 'helper' WHERE room_id = ? AND role = 'owner'", room.id);
      await run(
        env,
        "INSERT INTO staff (room_id, tg_id, name, role, notify, added_at) VALUES (?, ?, ?, 'owner', 1, ?) ON CONFLICT(room_id, tg_id) DO UPDATE SET role = 'owner'",
        room.id, id, body.owner_name || null, Date.now(),
      );
      return { ok: true };
    }
    case 'run_check': {
      if (!room.chat_id) throw httpError(400, 'Room is not linked to a group yet.');
      if (room.status !== 'active') throw httpError(400, 'Room is paused.');
      const r = await processRoom(env, room, Math.max(1, Number(env.MAX_REMOVALS_PER_RUN) || 15));
      await kvSet(env, `last_run:${room.id}`, JSON.stringify({ at: Date.now(), ...r, manual: true }));
      return { ok: true, result: r };
    }
    default:
      throw httpError(400, 'Unknown action.');
  }
}

async function overview(env, url) {
  const now = Date.now();
  const rooms = await all(env, 'SELECT * FROM rooms ORDER BY id');
  const out = [];
  for (const r of rooms) {
    const c = await one(
      env,
      `SELECT
        (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'active') AS active,
        (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'removed') AS removed,
        (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'active' AND vip = 0 AND expires_at <= ?2) AS overdue,
        (SELECT COUNT(*) FROM signals WHERE room_id = ?1) AS signals,
        (SELECT MAX(created_at) FROM events WHERE room_id = ?1) AS last_event`,
      r.id, now,
    );
    const owner = await one(env, "SELECT tg_id, name FROM staff WHERE room_id = ? AND role = 'owner'", r.id);
    const helpers = await one(env, "SELECT COUNT(*) AS n FROM staff WHERE room_id = ? AND role = 'helper'", r.id);
    out.push({
      ...r,
      owner,
      helpers: helpers.n,
      counts: c,
      last_run: JSON.parse((await kvGet(env, `last_run:${r.id}`)) || 'null'),
    });
  }
  let webhook = null, bot = null;
  if (url.searchParams.get('telegram') !== '0') {
    try {
      bot = await botInfo(env);
      const w = await tg(env, 'getWebhookInfo');
      webhook = { url: w.url, pending: w.pending_update_count, last_error: w.last_error_message || null, last_error_at: w.last_error_date ? w.last_error_date * 1000 : null, allowed_updates: w.allowed_updates };
    } catch (e) {
      webhook = { error: e.message };
    }
  }
  return {
    now,
    rooms: out,
    last_cron: Number(await kvGet(env, 'last_cron')) || null,
    last_error: JSON.parse((await kvGet(env, 'last_error')) || 'null'),
    bot,
    webhook,
    config: {
      ops_chat: !!env.OPS_CHAT_ID,
      session_secret: !!env.SESSION_SECRET,
      webhook_secret: !!env.WEBHOOK_SECRET,
      max_removals: Number(env.MAX_REMOVALS_PER_RUN) || 15,
      daily_hour_utc: Number(env.DAILY_HOUR_UTC) || 7,
    },
  };
}
