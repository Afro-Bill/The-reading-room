import { sendMessage } from './telegram.js';
import { addPlan, all, displayName, fmtDate, httpError, one, planLabel, run, DAY } from './util.js';

const SNAPSHOT_FIELDS = ['status', 'expires_at', 'vip', 'plan', 'removed_at', 'warned_for'];
const UNDOABLE = new Set(['renewed', 'set_expiry', 'vip_on', 'vip_off', 'added']);

export function snapshot(m) {
  const s = {};
  for (const f of SNAPSHOT_FIELDS) s[f] = m[f] ?? null;
  return s;
}

export async function addEvent(env, roomId, memberId, type, actor, detail = null, prev = null) {
  const r = await run(
    env,
    'INSERT INTO events (room_id, member_id, type, actor, actor_id, detail, prev_state, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    roomId, memberId, type, actor?.name || String(actor || 'system'), actor?.id ?? null, detail, prev ? JSON.stringify(prev) : null, Date.now(),
  );
  return r.meta.last_row_id;
}

export const getMember = (env, roomId, id) => one(env, 'SELECT * FROM members WHERE room_id = ? AND id = ?', roomId, id);
export const getMemberByTg = (env, roomId, tgId) => one(env, 'SELECT * FROM members WHERE room_id = ? AND tg_id = ?', roomId, tgId);

/** Find a member by Telegram id, or link an imported @username-only row to this id. */
async function findOrLink(env, room, user) {
  let m = await getMemberByTg(env, room.id, user.id);
  if (m || !user.username) return m;
  m = await one(
    env,
    'SELECT * FROM members WHERE room_id = ? AND tg_id IS NULL AND username = ? COLLATE NOCASE ORDER BY id LIMIT 1',
    room.id, user.username,
  );
  if (!m) return null;
  await run(env, 'UPDATE members SET tg_id = ?, updated_at = ? WHERE id = ?', user.id, Date.now(), m.id);
  await addEvent(env, room.id, m.id, 'linked', 'bot', `Matched @${user.username} to Telegram ID ${user.id}`);
  return { ...m, tg_id: user.id };
}

async function refreshNames(env, m, user) {
  const first = user.first_name || null, last = user.last_name || null, uname = user.username || null;
  if (m.first_name === first && m.last_name === last && m.username === uname) return;
  await run(env, 'UPDATE members SET first_name = ?, last_name = ?, username = ?, updated_at = ? WHERE id = ?', first, last, uname, Date.now(), m.id);
}

/** Someone joined the group (added by him, a helper, or through an invite link). */
export async function recordJoin(env, room, user) {
  if (!user || user.is_bot) return;
  if (await isStaff(env, room.id, user.id)) return;
  const now = Date.now();
  const m = await findOrLink(env, room, user);

  if (!m) {
    const expires = addPlan(now, room.default_plan || 'month', null, room);
    const r = await run(
      env,
      `INSERT INTO members (room_id, tg_id, username, first_name, last_name, status, in_group, plan, joined_at, expires_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'active', 1, ?, ?, ?, ?)`,
      room.id, user.id, user.username || null, user.first_name || null, user.last_name || null,
      room.default_plan || 'month', now, expires, now,
    );
    await addEvent(env, room.id, r.meta.last_row_id, 'joined', 'bot', `Paid until ${fmtDate(expires, room)}`);
    return;
  }

  await refreshNames(env, m, user);
  const stillPaid = m.vip || (m.status === 'active' && m.expires_at && m.expires_at > now);
  if (m.in_group && m.status !== 'removed' && m.status !== 'untracked') return; // duplicate update for the same join

  if (stillPaid) {
    await run(env, 'UPDATE members SET in_group = 1, updated_at = ? WHERE id = ?', now, m.id);
    await addEvent(env, room.id, m.id, 'rejoined', 'bot', m.vip ? 'VIP' : `Paid until ${fmtDate(m.expires_at, room)}`);
    return;
  }
  // Removed, expired, or seen without a date: being added means a new paid period starts now.
  const expires = addPlan(now, room.default_plan || 'month', null, room);
  await run(
    env,
    `UPDATE members SET status = 'active', in_group = 1, plan = ?, expires_at = ?, removed_at = NULL, warned_for = NULL, updated_at = ? WHERE id = ?`,
    room.default_plan || 'month', expires, now, m.id,
  );
  await addEvent(env, room.id, m.id, 'joined', 'bot', `New period, paid until ${fmtDate(expires, room)}`, snapshot(m));
}

/** Someone left or was removed by a person (not by us). */
export async function recordLeave(env, room, user, how = 'left') {
  if (!user || user.is_bot) return;
  const m = await getMemberByTg(env, room.id, user.id);
  if (!m || !m.in_group) return;
  await run(env, 'UPDATE members SET in_group = 0, updated_at = ? WHERE id = ?', Date.now(), m.id);
  await addEvent(env, room.id, m.id, 'left', 'bot', how === 'kicked' ? 'Removed by a group admin' : 'Left the group');
}

/** A message from someone already in the group: learn their ID; list them if we have never seen them. */
export async function recordSeen(env, room, user) {
  if (!user || user.is_bot || user.id === 777000 || user.id === 1087968824) return; // Telegram service accounts
  let m = await getMemberByTg(env, room.id, user.id);
  if (m) {
    await refreshNames(env, m, user);
    if (!m.in_group) await run(env, 'UPDATE members SET in_group = 1, updated_at = ? WHERE id = ?', Date.now(), m.id);
    return;
  }
  if (await isStaff(env, room.id, user.id)) return;
  m = await findOrLink(env, room, user);
  if (m) {
    await refreshNames(env, m, user);
    if (!m.in_group) await run(env, 'UPDATE members SET in_group = 1, updated_at = ? WHERE id = ?', Date.now(), m.id);
    return;
  }
  const now = Date.now();
  const r = await run(
    env,
    `INSERT INTO members (room_id, tg_id, username, first_name, last_name, status, in_group, joined_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'untracked', 1, ?, ?)`,
    room.id, user.id, user.username || null, user.first_name || null, user.last_name || null, now, now,
  );
  await addEvent(env, room.id, r.meta.last_row_id, 'seen', 'bot', 'Already in the group — needs an expiry date');
}

export async function isStaff(env, roomId, tgId) {
  return !!(await one(env, 'SELECT 1 AS x FROM staff WHERE room_id = ? AND tg_id = ?', roomId, tgId));
}

/**
 * Renew rules:
 *  - still active: the plan is added on top of the time they have left
 *  - removed / expired / no date: a new period starts now, and he adds them back to the group
 */
export async function renewMember(env, room, m, plan, days, actor) {
  const now = Date.now();
  const active = m.status === 'active' && m.expires_at && m.expires_at > now;
  const base = active ? m.expires_at : now;
  const expires = addPlan(base, plan, days, room);
  await run(
    env,
    `UPDATE members SET status = 'active', plan = ?, expires_at = ?, removed_at = NULL, warned_for = NULL, updated_at = ? WHERE id = ?`,
    plan, expires, now, m.id,
  );
  const detail = `${planLabel(plan, days)} ${active ? 'added to remaining time' : 'from today'} — until ${fmtDate(expires, room)}`;
  const eventId = await addEvent(env, room.id, m.id, 'renewed', actor, detail, snapshot(m));
  return { eventId, expires, needsAdding: !m.in_group };
}

export async function setExpiry(env, room, m, expiresAt, actor) {
  const now = Date.now();
  if (!Number.isFinite(expiresAt) || expiresAt < now - 366 * DAY || expiresAt > now + 3660 * DAY) throw httpError(400, 'That date looks wrong.');
  await run(
    env,
    `UPDATE members SET status = 'active', expires_at = ?, removed_at = NULL, warned_for = NULL, updated_at = ? WHERE id = ?`,
    expiresAt, now, m.id,
  );
  return addEvent(env, room.id, m.id, 'set_expiry', actor, `Expiry set to ${fmtDate(expiresAt, room)}`, snapshot(m));
}

export async function setVip(env, room, m, vip, actor) {
  await run(env, 'UPDATE members SET vip = ?, updated_at = ? WHERE id = ?', vip ? 1 : 0, Date.now(), m.id);
  return addEvent(env, room.id, m.id, vip ? 'vip_on' : 'vip_off', actor, vip ? 'Marked VIP — never removed' : 'VIP removed', snapshot(m));
}

/** Undo a renew, date change, VIP change or manual add — only if nothing has happened to that member since. */
export async function undoEvent(env, room, eventId, actor) {
  const ev = await one(env, 'SELECT * FROM events WHERE id = ? AND room_id = ?', eventId, room.id);
  if (!ev) throw httpError(404, 'Not found.');
  if (ev.undone) throw httpError(409, 'Already undone.');
  if (!UNDOABLE.has(ev.type)) throw httpError(409, 'This kind of entry cannot be undone.');
  const latest = await one(
    env,
    "SELECT id FROM events WHERE member_id = ? AND undone = 0 AND type NOT IN ('undo', 'linked') ORDER BY id DESC LIMIT 1",
    ev.member_id,
  );
  if (!latest || latest.id !== ev.id) throw httpError(409, 'Something else happened to this member since, so this can’t be undone.');
  const m = await getMember(env, room.id, ev.member_id);
  if (!m) throw httpError(404, 'Member not found.');

  if (ev.type === 'added') {
    await run(env, "UPDATE members SET status = 'removed', in_group = 0, removed_at = ?, updated_at = ? WHERE id = ?", Date.now(), Date.now(), m.id);
  } else {
    const p = JSON.parse(ev.prev_state || '{}');
    await run(
      env,
      'UPDATE members SET status = ?, expires_at = ?, vip = ?, plan = ?, removed_at = ?, warned_for = ?, updated_at = ? WHERE id = ?',
      p.status, p.expires_at, p.vip ?? 0, p.plan, p.removed_at, p.warned_for, Date.now(), m.id,
    );
  }
  await run(env, 'UPDATE events SET undone = 1 WHERE id = ?', ev.id);
  await addEvent(env, room.id, m.id, 'undo', actor, `Undid: ${ev.detail || ev.type}`);
  return getMember(env, room.id, m.id);
}

/** Manual add (for someone already in the group or about to be). */
export async function addManual(env, room, input, actor) {
  const now = Date.now();
  const tgId = input.tg_id ? Number(String(input.tg_id).replace(/\D/g, '')) || null : null;
  const username = cleanUsername(input.username);
  const first = (input.name || '').trim() || null;
  if (!tgId && !username && !first) throw httpError(400, 'Give at least a name, @username or Telegram ID.');
  if (tgId && (await getMemberByTg(env, room.id, tgId))) throw httpError(409, 'That Telegram ID is already in the list.');
  if (username && (await one(env, 'SELECT 1 AS x FROM members WHERE room_id = ? AND username = ? COLLATE NOCASE', room.id, username)))
    throw httpError(409, `@${username} is already in the list.`);

  let expires;
  if (input.expires_on) expires = parseDay(input.expires_on);
  else expires = addPlan(now, input.plan || room.default_plan || 'month', input.days, room);
  if (!expires) throw httpError(400, 'That date looks wrong.');

  const r = await run(
    env,
    `INSERT INTO members (room_id, tg_id, username, first_name, note, status, in_group, vip, plan, joined_at, expires_at, updated_at)
     VALUES (?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?)`,
    room.id, tgId, username, first, (input.note || '').trim() || null, input.in_group === false ? 0 : 1, input.vip ? 1 : 0,
    input.plan || null, now, expires, now,
  );
  const id = r.meta.last_row_id;
  const eventId = await addEvent(env, room.id, id, 'added', actor, `Added by hand — until ${fmtDate(expires, room)}`);
  return { id, eventId };
}

/**
 * Bulk import. One person per line, in any order, separated by spaces or commas:
 *   @username  123456789  Name Words  2027-01-31 | 31/01/2027  vip
 */
export function parseImport(text) {
  const rows = [], errors = [];
  for (const [i, raw] of String(text || '').split(/\r?\n/).entries()) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const row = { line: i + 1, name: [], vip: false };
    for (const tok of line.split(/[,;\t]+|\s+/).filter(Boolean)) {
      if (/^@[A-Za-z0-9_]{3,}$/.test(tok)) row.username = tok.slice(1);
      else if (/^\d{5,15}$/.test(tok)) row.tg_id = Number(tok);
      else if (/^vip$/i.test(tok)) row.vip = true;
      else if (parseDay(tok)) row.expires_at = parseDay(tok);
      else row.name.push(tok);
    }
    row.name = row.name.join(' ').trim() || null;
    if (!row.username && !row.tg_id && !row.name) errors.push({ line: i + 1, error: 'No name, @username or ID' });
    else if (!row.expires_at && !row.vip) errors.push({ line: i + 1, error: 'No expiry date (use 2027-01-31 or 31/01/2027)' });
    else rows.push(row);
  }
  return { rows, errors };
}

export async function importMembers(env, room, text, actor) {
  const { rows, errors } = parseImport(text);
  const now = Date.now();
  let added = 0, updated = 0;
  for (const row of rows) {
    let m = row.tg_id ? await getMemberByTg(env, room.id, row.tg_id) : null;
    if (!m && row.username) m = await one(env, 'SELECT * FROM members WHERE room_id = ? AND username = ? COLLATE NOCASE', room.id, row.username);
    const expires = row.expires_at || null;
    if (m) {
      await run(
        env,
        `UPDATE members SET tg_id = COALESCE(tg_id, ?), username = COALESCE(?, username), first_name = COALESCE(first_name, ?),
         status = 'active', vip = MAX(vip, ?), expires_at = COALESCE(?, expires_at), removed_at = NULL, warned_for = NULL, updated_at = ? WHERE id = ?`,
        row.tg_id || null, row.username || null, row.name, row.vip ? 1 : 0, expires, now, m.id,
      );
      await addEvent(env, room.id, m.id, 'imported', actor, `Imported${expires ? ' — until ' + fmtDate(expires, room) : ''}${row.vip ? ' (VIP)' : ''}`, snapshot(m));
      updated++;
    } else {
      const r = await run(
        env,
        `INSERT INTO members (room_id, tg_id, username, first_name, status, in_group, vip, joined_at, expires_at, updated_at)
         VALUES (?, ?, ?, ?, 'active', 1, ?, ?, ?, ?)`,
        room.id, row.tg_id || null, row.username || null, row.name, row.vip ? 1 : 0, now, expires, now,
      );
      await addEvent(env, room.id, r.meta.last_row_id, 'imported', actor, `Imported${expires ? ' — until ' + fmtDate(expires, room) : ''}${row.vip ? ' (VIP)' : ''}`);
      added++;
    }
  }
  return { added, updated, errors };
}

function cleanUsername(u) {
  const s = String(u || '').trim().replace(/^@/, '').replace(/^https?:\/\/t\.me\//i, '');
  return /^[A-Za-z0-9_]{3,32}$/.test(s) ? s : null;
}

/** "2027-01-31", "31/01/2027", "31.01.2027", "31-01-2027" → end of that day (UTC) in ms. Day comes first. */
export function parseDay(s) {
  s = String(s || '').trim();
  let y, mo, d, m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) [, y, mo, d] = m;
  else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) [, d, mo, y] = m;
  else return null;
  y = Number(y); mo = Number(mo); d = Number(d);
  if (y < 100) y += 2000;
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const t = Date.UTC(y, mo - 1, d, 23, 59, 0);
  return new Date(t).getUTCDate() === d ? t : null;
}

/** Tell the owner and helpers who asked for messages. Never throws. */
export async function notifyStaff(env, room, text) {
  const staff = await all(env, 'SELECT tg_id FROM staff WHERE room_id = ? AND notify = 1', room.id);
  let sent = 0;
  for (const s of staff) {
    try {
      await sendMessage(env, s.tg_id, text);
      sent++;
    } catch (e) {
      console.warn('notify failed for', s.tg_id, e.message); // usually: they never pressed Start on the bot
    }
  }
  return sent;
}

export function publicMember(m, room) {
  return {
    id: m.id,
    tg_id: m.tg_id,
    username: m.username,
    name: displayName(m),
    first_name: m.first_name,
    last_name: m.last_name,
    note: m.note,
    status: m.status,
    in_group: !!m.in_group,
    vip: !!m.vip,
    plan: m.plan,
    joined_at: m.joined_at,
    expires_at: m.expires_at,
    removed_at: m.removed_at,
    linked: !!m.tg_id,
  };
}
