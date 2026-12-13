import { addEvent, notifyStaff } from './members.js';
import { cleanupErrorKeys, opsSend, reportError } from './ops.js';
import { isGoneError, isRightsError, tg } from './telegram.js';
import { all, dayMs, displayName, esc, fmtDate, isoDay, kvGet, kvSet, one, run } from './util.js';

/**
 * Two schedules:
 *  - hourly ("0 * * * *"): live rooms, plus the daily jobs at DAILY_HOUR_UTC
 *  - every minute ("* * * * *"): rooms in test mode only, so the demo month (2 minutes) runs on time
 */
export async function runScheduled(event, env) {
  const minutely = event.cron === '* * * * *';
  const rooms = await all(env, 'SELECT * FROM rooms WHERE chat_id IS NOT NULL AND test_mode = ?', minutely ? 1 : 0);
  if (minutely && rooms.length === 0) return;

  let budget = Math.max(1, Number(env.MAX_REMOVALS_PER_RUN) || 15);
  const summary = [];
  for (const room of rooms) {
    if (room.status !== 'active') continue;
    try {
      const r = await processRoom(env, room, budget);
      budget -= r.removed;
      summary.push(r);
      await kvSet(env, `last_run:${room.id}`, JSON.stringify({ at: Date.now(), ...r }));
    } catch (e) {
      await reportError(env, `cron room ${room.id}`, e);
    }
  }
  if (!minutely) {
    await kvSet(env, 'last_cron', Date.now());
    const hour = new Date(event.scheduledTime || Date.now()).getUTCHours();
    if (hour === (Number(env.DAILY_HOUR_UTC) || 7)) await runDaily(env);
  }
  return summary;
}

export async function processRoom(env, room, budget) {
  const now = Date.now();
  const result = { room: room.id, warned: 0, removed: 0, expiredOffline: 0, unlinked: 0, more: false, error: null };

  // 1) A few days ahead: tell him who is about to expire (each person once per expiry date).
  const warnUntil = now + room.warn_days * dayMs(room);
  const soon = await all(
    env,
    `SELECT * FROM members WHERE room_id = ? AND status = 'active' AND vip = 0 AND expires_at > ? AND expires_at <= ?
     AND (warned_for IS NULL OR warned_for != expires_at) ORDER BY expires_at LIMIT 50`,
    room.id, now, warnUntil,
  );
  if (soon.length) {
    const lines = soon.map((m) => `• ${esc(displayName(m))}${m.username ? ' @' + esc(m.username) : ''} — ${fmtDate(m.expires_at, room)}`);
    await notifyStaff(env, room, `⏳ <b>Expiring soon</b> in ${esc(room.name)}\n\n${lines.join('\n')}\n\nRenew anyone who has paid in the dashboard.`);
    await env.DB.batch(soon.map((m) => env.DB.prepare('UPDATE members SET warned_for = expires_at WHERE id = ?').bind(m.id)));
    result.warned = soon.length;
  }

  // 2) People past expiry who are no longer in the group: just mark them removed, no Telegram call needed.
  const offline = await all(
    env,
    `SELECT * FROM members WHERE room_id = ? AND status = 'active' AND vip = 0 AND expires_at <= ? AND in_group = 0 LIMIT 200`,
    room.id, now,
  );
  for (const m of offline) {
    await run(env, "UPDATE members SET status = 'removed', removed_at = ?, updated_at = ? WHERE id = ?", now, now, m.id);
    await addEvent(env, room.id, m.id, 'expired', 'bot', 'Expired while not in the group');
  }
  result.expiredOffline = offline.length;

  // 3) Remove people past expiry, in batches to stay inside the free plan's limits.
  if (budget > 0) {
    const due = await all(
      env,
      `SELECT * FROM members WHERE room_id = ? AND status = 'active' AND vip = 0 AND expires_at <= ? AND in_group = 1 AND tg_id IS NOT NULL
       ORDER BY expires_at LIMIT ?`,
      room.id, now, budget + 1,
    );
    if (due.length > budget) {
      result.more = true;
      due.length = budget;
    }
    const removedNames = [];
    for (const m of due) {
      const outcome = await removeMember(env, room, m);
      if (outcome === 'removed') {
        result.removed++;
        removedNames.push(m);
      } else if (outcome === 'stop') {
        result.error = 'The bot is missing admin rights in the group';
        break;
      } else if (outcome === 'rate') {
        result.more = true;
        break;
      }
    }
    if (removedNames.length) {
      const lines = removedNames.map((m) => `• ${esc(displayName(m))}${m.username ? ' @' + esc(m.username) : ''}`);
      await notifyStaff(
        env, room,
        `🚪 <b>Removed ${removedNames.length}</b> from ${esc(room.name)} (membership ended)\n\n${lines.join('\n')}\n\nThey can join again: renew them in the dashboard, then add them back.`,
      );
    }
  }

  // 4) Expired but we never learned their Telegram ID — we can't remove them; the dashboard flags them.
  const u = await one(
    env,
    `SELECT COUNT(*) AS n FROM members WHERE room_id = ? AND status = 'active' AND vip = 0 AND expires_at <= ? AND tg_id IS NULL`,
    room.id, now,
  );
  result.unlinked = u?.n || 0;
  return result;
}

/** Remove = ban then unban straight away, so he can add them back later. */
async function removeMember(env, room, m) {
  const now = Date.now();
  // Mark first so the "left" update Telegram sends us is recognised as our own removal.
  await run(env, "UPDATE members SET status = 'removed', in_group = 0, removed_at = ?, updated_at = ? WHERE id = ?", now, now, m.id);
  try {
    // Ban for 2 minutes (Telegram treats under 30 seconds as forever), then lift it at once.
    await tg(env, 'banChatMember', { chat_id: room.chat_id, user_id: m.tg_id, until_date: Math.floor(now / 1000) + 120, revoke_messages: false });
    // If lifting the ban fails, the 2-minute ban simply runs out on its own.
    await tg(env, 'unbanChatMember', { chat_id: room.chat_id, user_id: m.tg_id, only_if_banned: true }).catch((e) => console.warn('unban', e.message));
    await addEvent(env, room.id, m.id, 'removed', 'bot', `Membership ended ${fmtDate(m.expires_at, room)}`);
    return 'removed';
  } catch (e) {
    if (isGoneError(e)) {
      await addEvent(env, room.id, m.id, 'expired', 'bot', 'Expired — was already out of the group');
      return 'removed';
    }
    // Put them back the way they were; we'll try again next run.
    await run(env, "UPDATE members SET status = 'active', in_group = 1, removed_at = NULL WHERE id = ?", m.id);
    if (e.code === 429) return 'rate';
    if (isRightsError(e)) {
      const key = `rights_alert:${room.id}`;
      const last = Number(await kvGet(env, key)) || 0;
      if (Date.now() - last > 6 * 3_600_000) {
        await kvSet(env, key, Date.now());
        await notifyStaff(env, room, `⚠️ I couldn't remove expired members from ${esc(room.name)}: I need to be an admin with “Ban users” permission. Please check the group's admin settings.`);
        await opsSend(env, `⚠️ Room <b>${esc(room.name)}</b> (#${room.id}): bot lacks rights — ${esc(e.description)}`);
      }
      return 'stop';
    }
    await reportError(env, `remove member ${m.id} room ${room.id}`, e);
    return 'error';
  }
}

/** Once a day: the operator heartbeat, service fee reminders, housekeeping. */
export async function runDaily(env) {
  const today = isoDay(Date.now());
  if ((await kvGet(env, 'daily_done')) === today) return;
  await kvSet(env, 'daily_done', today);

  await billing(env, today);
  await heartbeat(env);
  await run(env, 'DELETE FROM login_requests WHERE created_at < ?', Date.now() - 86_400_000);
  await cleanupErrorKeys(env);
}

/** Late payment: reminders from the due date, about 5 days' grace, then the service pauses. Members are never removed because of this. */
async function billing(env, today) {
  const now = Date.now();
  const rooms = await all(env, 'SELECT * FROM rooms WHERE paid_until IS NOT NULL');
  for (const room of rooms) {
    const graceEnd = room.paid_until + room.grace_days * 86_400_000;
    if (room.status === 'active' && now > graceEnd) {
      await run(env, "UPDATE rooms SET status = 'paused', pause_reason = 'billing' WHERE id = ?", room.id);
      await notifyOwner(env, room, `⏸ Your ${esc(env.BRAND || 'Signal Room')} service is paused because the monthly fee is unpaid. Nobody has been removed from your group, and nothing will be removed while it's paused. Message Black Rabbit to switch it back on.`);
      await opsSend(env, `⏸ Paused <b>${esc(room.name)}</b> (#${room.id}) for non-payment. Fee was due ${isoDay(room.paid_until)}.`);
    } else if (room.status === 'active' && now > room.paid_until - 86_400_000 && room.bill_notice_day !== today) {
      await run(env, 'UPDATE rooms SET bill_notice_day = ? WHERE id = ?', today, room.id);
      const overdue = now > room.paid_until;
      await notifyOwner(
        env, room,
        overdue
          ? `🔔 Friendly reminder: your ${esc(env.BRAND || 'Signal Room')} fee${room.monthly_fee ? ' (' + esc(room.monthly_fee) + ')' : ''} was due on ${isoDay(room.paid_until)}. The service keeps running until ${isoDay(graceEnd)}, then pauses. Your members are never removed because of this.`
          : `🔔 Your ${esc(env.BRAND || 'Signal Room')} fee${room.monthly_fee ? ' (' + esc(room.monthly_fee) + ')' : ''} is due on ${isoDay(room.paid_until)}. Thank you!`,
      );
    }
  }
}

async function notifyOwner(env, room, text) {
  const owners = await all(env, "SELECT tg_id FROM staff WHERE room_id = ? AND role = 'owner'", room.id);
  for (const o of owners) {
    try {
      await tg(env, 'sendMessage', { chat_id: o.tg_id, text, parse_mode: 'HTML' });
    } catch (e) {
      console.warn('owner notice failed', e.message);
    }
  }
}

async function heartbeat(env) {
  const rooms = await all(env, 'SELECT * FROM rooms ORDER BY id');
  const dayAgo = Date.now() - 86_400_000;
  const lines = [];
  for (const r of rooms) {
    const c = await one(
      env,
      `SELECT
        (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'active') AS active,
        (SELECT COUNT(*) FROM events WHERE room_id = ?1 AND type IN ('removed','expired') AND created_at > ?2) AS removed,
        (SELECT COUNT(*) FROM events WHERE room_id = ?1 AND type IN ('joined','renewed') AND created_at > ?2) AS joined`,
      r.id, dayAgo,
    );
    const flag = r.status !== 'active' ? ` ⏸ ${r.pause_reason || 'paused'}` : !r.chat_id ? ' (not linked)' : '';
    const paid = r.paid_until ? ` · paid to ${isoDay(r.paid_until)}` : '';
    lines.push(`• <b>${esc(r.name)}</b>${flag}: ${c.active} active, +${c.joined} joined/renewed, −${c.removed} removed${paid}`);
  }
  const lastErr = JSON.parse((await kvGet(env, 'last_error')) || 'null');
  const errLine = lastErr && lastErr.at > dayAgo ? `\n\n⚠️ Last error: ${esc(lastErr.where)} at ${new Date(lastErr.at).toISOString().slice(11, 16)} UTC` : '\n\nNo errors in the last 24h.';
  await opsSend(env, `🐇 <b>I'm alive</b> — ${esc(env.BRAND || 'Signal Room')}\n\n${lines.join('\n') || 'No rooms yet.'}${errLine}`);
}
