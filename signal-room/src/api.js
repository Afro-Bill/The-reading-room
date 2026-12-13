import { loginPoll, loginStart, logout, requireStaff, requireUser } from './auth.js';
import {
  addEvent, addManual, getMember, importMembers, publicMember, renewMember, setExpiry, setVip, undoEvent, parseDay,
} from './members.js';
import { addSignal, correctSignal, listSignals } from './signals.js';
import { tg } from './telegram.js';
import { all, dayMs, displayName, httpError, json, kvGet, one, PLANS, run } from './util.js';

export async function handleApi(req, env, url) {
  const path = url.pathname.replace(/^\/api/, '');
  const method = req.method;

  if (path === '/login/start' && method === 'POST') return loginStart(env);
  if (path === '/login/poll' && method === 'GET') return loginPoll(env, url);
  if (path === '/logout' && method === 'POST') return logout();

  const user = await requireUser(env, req);

  if (path === '/me' && method === 'GET') {
    const rooms = await all(
      env,
      'SELECT r.id, r.name, r.status, r.pause_reason, r.test_mode, r.chat_title, s.role FROM staff s JOIN rooms r ON r.id = s.room_id WHERE s.tg_id = ? ORDER BY r.id',
      user.id,
    );
    if (!rooms.length) throw httpError(403, 'Your access has been removed.');
    return json({ user: { id: user.id, name: user.name }, rooms, plans: PLANS });
  }

  // Everything below works on one room: /api/rooms/:roomId/...
  const m = path.match(/^\/rooms\/(\d+)(\/.*)?$/);
  if (!m) throw httpError(404, 'Not found.');
  const room = await one(env, 'SELECT * FROM rooms WHERE id = ?', Number(m[1]));
  if (!room) throw httpError(404, 'Room not found.');
  const staff = await requireStaff(env, user, room.id);
  const actor = { id: user.id, name: user.name };
  const sub = m[2] || '/';
  const body = method === 'GET' ? {} : await req.json().catch(() => ({}));

  const writing = method !== 'GET' && !(sub === '/signals' || sub.startsWith('/signals/'));
  if (writing && room.status !== 'active') {
    throw httpError(423, 'The service is paused, so changes are switched off. Nobody is being removed. Contact Black Rabbit.');
  }

  // ---- summary for Home ----
  if (sub === '/summary' && method === 'GET') return json(await summary(env, room, staff));

  // ---- members ----
  if (sub === '/members' && method === 'GET') return json(await listMembers(env, room, url));
  if (sub === '/members.csv' && method === 'GET') return exportCsv(env, room);
  if (sub === '/members' && method === 'POST') {
    const r = await addManual(env, room, body, actor);
    return json({ member: publicMember(await getMember(env, room.id, r.id), room), event_id: r.eventId });
  }
  if (sub === '/members/import' && method === 'POST') return json(await importMembers(env, room, body.text, actor));

  const mm = sub.match(/^\/members\/(\d+)(\/[a-z-]+)?$/);
  if (mm) {
    const member = await getMember(env, room.id, Number(mm[1]));
    if (!member) throw httpError(404, 'Member not found.');
    const action = mm[2] || '';

    if (action === '' && method === 'GET') {
      const history = await all(env, 'SELECT * FROM events WHERE member_id = ? ORDER BY id DESC LIMIT 50', member.id);
      return json({ member: publicMember(member, room), history });
    }
    if (action === '/renew' && method === 'POST') {
      const r = await renewMember(env, room, member, body.plan, body.days, actor);
      return json({ member: publicMember(await getMember(env, room.id, member.id), room), event_id: r.eventId, needs_adding: r.needsAdding });
    }
    if (action === '/expiry' && method === 'POST') {
      const eventId = await setExpiry(env, room, member, parseDay(body.date), actor);
      return json({ member: publicMember(await getMember(env, room.id, member.id), room), event_id: eventId });
    }
    if (action === '/vip' && method === 'POST') {
      const eventId = await setVip(env, room, member, !!body.vip, actor);
      return json({ member: publicMember(await getMember(env, room.id, member.id), room), event_id: eventId });
    }
    if (action === '/edit' && method === 'POST') {
      const note = body.note === undefined ? member.note : String(body.note || '').trim().slice(0, 200) || null;
      const first = body.name === undefined ? member.first_name : String(body.name || '').trim().slice(0, 80) || member.first_name;
      await run(env, 'UPDATE members SET note = ?, first_name = ?, updated_at = ? WHERE id = ?', note, first, Date.now(), member.id);
      return json({ member: publicMember(await getMember(env, room.id, member.id), room) });
    }
    if (action === '/invite' && method === 'POST') {
      // A single-use invite link he can send to someone who has just paid.
      const link = await tg(env, 'createChatInviteLink', {
        chat_id: room.chat_id,
        name: `Renewal ${displayName(member)}`.slice(0, 32),
        member_limit: 1,
        expire_date: Math.floor(Date.now() / 1000) + 7 * 86400,
      });
      await addEvent(env, room.id, member.id, 'invite', actor, 'Created a one-time invite link');
      return json({ link: link.invite_link });
    }
  }

  // ---- history & undo ----
  if (sub === '/events' && method === 'GET') {
    const before = Number(url.searchParams.get('before')) || Number.MAX_SAFE_INTEGER;
    const rows = await all(
      env,
      `SELECT e.*, m.first_name, m.last_name, m.username, m.tg_id FROM events e LEFT JOIN members m ON m.id = e.member_id
       WHERE e.room_id = ? AND e.id < ? ORDER BY e.id DESC LIMIT 60`,
      room.id, before,
    );
    return json({ events: rows.map((e) => ({ ...e, prev_state: undefined, member_name: e.member_id ? displayName(e) : null })) });
  }
  const um = sub.match(/^\/events\/(\d+)\/undo$/);
  if (um && method === 'POST') {
    const member = await undoEvent(env, room, Number(um[1]), actor);
    return json({ member: publicMember(member, room) });
  }

  // ---- signals ----
  if (sub === '/signals' && method === 'GET') return json(await listSignals(env, room));
  if (sub === '/signals' && method === 'POST') return json({ id: await addSignal(env, room, body, actor) });
  const sm = sub.match(/^\/signals\/(\d+)\/correct$/);
  if (sm && method === 'POST') return json({ id: await correctSignal(env, room, Number(sm[1]), body, actor) });

  // ---- helpers (owner only) ----
  if (sub === '/staff' && method === 'GET') {
    return json({ staff: await all(env, 'SELECT tg_id, name, role, notify, added_at FROM staff WHERE room_id = ? ORDER BY role DESC, added_at', room.id), me: user.id, role: staff.role });
  }
  if (sub === '/staff' && method === 'POST') {
    if (staff.role !== 'owner') throw httpError(403, 'Only the owner can add helpers.');
    const tgId = Number(String(body.tg_id || '').replace(/\D/g, ''));
    if (!tgId) throw httpError(400, 'Enter the helper’s Telegram ID (they get it by messaging the bot).');
    await run(
      env,
      "INSERT INTO staff (room_id, tg_id, name, role, notify, added_at) VALUES (?, ?, ?, 'helper', ?, ?) ON CONFLICT DO NOTHING",
      room.id, tgId, String(body.name || '').trim().slice(0, 60) || null, body.notify ? 1 : 0, Date.now(),
    );
    await addEvent(env, room.id, null, 'staff', actor, `Gave dashboard access to ${body.name || tgId}`);
    return json({ ok: true });
  }
  const st = sub.match(/^\/staff\/(\d+)$/);
  if (st && method === 'DELETE') {
    if (staff.role !== 'owner') throw httpError(403, 'Only the owner can remove helpers.');
    await run(env, "DELETE FROM staff WHERE room_id = ? AND tg_id = ? AND role != 'owner'", room.id, Number(st[1]));
    await addEvent(env, room.id, null, 'staff', actor, `Removed dashboard access for ${st[1]}`);
    return json({ ok: true });
  }
  if (st && method === 'POST') {
    // Change who gets messages. Anyone can change their own; the owner can change anyone's.
    if (staff.role !== 'owner' && Number(st[1]) !== user.id) throw httpError(403, 'Only the owner can change this.');
    await run(env, 'UPDATE staff SET notify = ? WHERE room_id = ? AND tg_id = ?', body.notify ? 1 : 0, room.id, Number(st[1]));
    return json({ ok: true });
  }

  // ---- room settings (owner only) ----
  if (sub === '/settings' && method === 'POST') {
    if (staff.role !== 'owner') throw httpError(403, 'Only the owner can change settings.');
    const plan = PLANS[body.default_plan] ? body.default_plan : room.default_plan;
    const warn = Math.min(14, Math.max(1, Number(body.warn_days) || room.warn_days));
    await run(env, 'UPDATE rooms SET default_plan = ?, warn_days = ? WHERE id = ?', plan, warn, room.id);
    return json({ ok: true });
  }

  throw httpError(404, 'Not found.');
}

async function summary(env, room, staff) {
  const now = Date.now();
  const week = now + 7 * dayMs(room);
  const monthStart = Date.UTC(new Date(now).getUTCFullYear(), new Date(now).getUTCMonth(), 1);
  const c = await one(
    env,
    `SELECT
      (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'active') AS active,
      (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'active' AND vip = 1) AS vip,
      (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'active' AND vip = 0 AND expires_at > ?2 AND expires_at <= ?3) AS expiring,
      (SELECT COUNT(*) FROM events WHERE room_id = ?1 AND type IN ('removed','expired') AND undone = 0 AND created_at >= ?4) AS removed_month,
      (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'removed') AS removed_total,
      (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND (status = 'untracked' OR (status = 'active' AND vip = 0 AND tg_id IS NULL AND expires_at <= ?2))) AS attention,
      (SELECT COUNT(*) FROM members WHERE room_id = ?1 AND status = 'active' AND tg_id IS NULL) AS unlinked,
      (SELECT COUNT(*) FROM events WHERE room_id = ?1 AND type IN ('joined','renewed','added') AND undone = 0 AND created_at >= ?4) AS joined_month`,
    room.id, now, week, monthStart,
  );
  const expiring = await all(
    env,
    `SELECT * FROM members WHERE room_id = ? AND status = 'active' AND vip = 0 AND expires_at > ? AND expires_at <= ? ORDER BY expires_at LIMIT 30`,
    room.id, now, week,
  );
  const recent = await all(
    env,
    `SELECT e.id, e.type, e.actor, e.detail, e.created_at, e.undone, e.member_id, m.first_name, m.last_name, m.username, m.tg_id
     FROM events e LEFT JOIN members m ON m.id = e.member_id WHERE e.room_id = ? ORDER BY e.id DESC LIMIT 8`,
    room.id,
  );
  const lastRun = JSON.parse((await kvGet(env, `last_run:${room.id}`)) || 'null');
  return {
    room: {
      id: room.id, name: room.name, status: room.status, pause_reason: room.pause_reason, test_mode: !!room.test_mode,
      linked: !!room.chat_id, chat_title: room.chat_title, default_plan: room.default_plan, warn_days: room.warn_days,
    },
    role: staff.role,
    counts: c,
    expiring: expiring.map((m) => publicMember(m, room)),
    recent: recent.map((e) => ({ ...e, member_name: e.member_id ? displayName(e) : null })),
    last_run: lastRun,
    now,
  };
}

async function listMembers(env, room, url) {
  const now = Date.now();
  const q = (url.searchParams.get('q') || '').trim().replace(/^@/, '');
  const filter = url.searchParams.get('filter') || 'active';
  const where = ['room_id = ?'];
  const args = [room.id];
  switch (filter) {
    case 'active': where.push("status = 'active'"); break;
    case 'expiring': where.push("status = 'active' AND vip = 0 AND expires_at > ? AND expires_at <= ?"); args.push(now, now + 7 * dayMs(room)); break;
    case 'removed': where.push("status = 'removed'"); break;
    case 'vip': where.push("vip = 1 AND status != 'removed'"); break;
    case 'attention': where.push("(status = 'untracked' OR (status = 'active' AND tg_id IS NULL))"); break;
    default: break; // all
  }
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (c) => '\\' + c)}%`;
    where.push(
      "(first_name LIKE ? ESCAPE '\\' OR last_name LIKE ? ESCAPE '\\' OR (COALESCE(first_name,'') || ' ' || COALESCE(last_name,'')) LIKE ? ESCAPE '\\' OR username LIKE ? ESCAPE '\\' OR note LIKE ? ESCAPE '\\' OR CAST(tg_id AS TEXT) LIKE ? ESCAPE '\\')",
    );
    args.push(like, like, like, like, like, like);
  }
  const order = filter === 'removed' ? 'removed_at DESC' : "CASE WHEN status = 'untracked' THEN 0 ELSE 1 END, vip, expires_at IS NULL, expires_at";
  const rows = await all(env, `SELECT * FROM members WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 300`, ...args);
  return { members: rows.map((m) => publicMember(m, room)), now };
}

async function exportCsv(env, room) {
  const rows = await all(env, 'SELECT * FROM members WHERE room_id = ? ORDER BY id', room.id);
  const cell = (v) => {
    const s = v == null ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const iso = (t) => (t ? new Date(t).toISOString().slice(0, 10) : '');
  const lines = [['name', 'username', 'telegram_id', 'status', 'vip', 'in_group', 'expires', 'joined', 'note'].join(',')];
  for (const m of rows) {
    lines.push([displayName(m), m.username ? '@' + m.username : '', m.tg_id, m.status, m.vip ? 'yes' : '', m.in_group ? 'yes' : 'no', iso(m.expires_at), iso(m.joined_at), m.note].map(cell).join(','));
  }
  return new Response(lines.join('\n'), {
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="members-${new Date().toISOString().slice(0, 10)}.csv"`,
      'cache-control': 'no-store',
    },
  });
}
