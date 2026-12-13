import { recordJoin, recordLeave, recordSeen, addEvent } from './members.js';
import { opsSend, reportError } from './ops.js';
import { botInfo, isInChat, sendMessage, tg } from './telegram.js';
import { esc, json, one, run, safeEqual } from './util.js';

/** Telegram webhook. Always answers 200 so Telegram doesn't resend; errors go to the operator. */
export async function handleTelegram(req, env) {
  if (!env.WEBHOOK_SECRET || !safeEqual(req.headers.get('x-telegram-bot-api-secret-token'), env.WEBHOOK_SECRET)) {
    return new Response('forbidden', { status: 403 });
  }
  let update;
  try {
    update = await req.json();
  } catch {
    return json({ ok: true });
  }
  try {
    await route(env, update);
  } catch (e) {
    await reportError(env, 'telegram update', e);
  }
  return json({ ok: true });
}

async function route(env, u) {
  if (u.chat_member) return onChatMember(env, u.chat_member);
  if (u.my_chat_member) return onMyChatMember(env, u.my_chat_member);
  const msg = u.message;
  if (!msg) return;
  if (msg.chat.type === 'private') return onPrivate(env, msg);
  if (msg.chat.type === 'group' || msg.chat.type === 'supergroup') return onGroupMessage(env, msg);
}

const roomByChat = (env, chatId) => one(env, 'SELECT * FROM rooms WHERE chat_id = ?', chatId);

async function onChatMember(env, cm) {
  const room = await roomByChat(env, cm.chat.id);
  if (!room) return;
  const user = cm.new_chat_member?.user;
  const wasIn = isInChat(cm.old_chat_member);
  const nowIn = isInChat(cm.new_chat_member);
  if (!wasIn && nowIn) return recordJoin(env, room, user);
  if (wasIn && !nowIn) return recordLeave(env, room, user, cm.new_chat_member.status === 'kicked' ? 'kicked' : 'left');
}

async function onGroupMessage(env, msg) {
  const text = (msg.text || '').trim();
  if (/^\/link(@\w+)?\s+/i.test(text)) return linkGroup(env, msg, text.split(/\s+/)[1]);

  const room = await roomByChat(env, msg.chat.id);
  if (!room) return;
  if (msg.migrate_to_chat_id) {
    // The group was upgraded to a supergroup and got a new id.
    await run(env, 'UPDATE rooms SET chat_id = ? WHERE id = ?', msg.migrate_to_chat_id, room.id);
    return;
  }
  if (msg.new_chat_members) {
    for (const user of msg.new_chat_members) await recordJoin(env, room, user);
    return;
  }
  if (msg.left_chat_member) return recordLeave(env, room, msg.left_chat_member, msg.from?.id !== msg.left_chat_member.id ? 'kicked' : 'left');
  if (msg.from && !msg.sender_chat) return recordSeen(env, room, msg.from);
}

/** /link CODE — sent inside the group to connect it to a room created on the admin screen. */
async function linkGroup(env, msg, code) {
  const room = code ? await one(env, 'SELECT * FROM rooms WHERE link_code = ?', code.toUpperCase()) : null;
  if (!room) {
    await sendMessage(env, msg.chat.id, 'That link code is not valid.');
    return;
  }
  const taken = await roomByChat(env, msg.chat.id);
  if (taken && taken.id !== room.id) {
    await sendMessage(env, msg.chat.id, 'This group is already linked to another room.');
    return;
  }
  await run(env, 'UPDATE rooms SET chat_id = ?, chat_title = ?, link_code = NULL WHERE id = ?', msg.chat.id, msg.chat.title || null, room.id);
  await addEvent(env, room.id, null, 'linked', 'bot', `Linked to group “${msg.chat.title || msg.chat.id}”`);

  let rights = '';
  try {
    const me = await botInfo(env);
    const cm = await tg(env, 'getChatMember', { chat_id: msg.chat.id, user_id: me.id });
    const missing = [];
    if (cm.status !== 'administrator') missing.push('make me an admin');
    else {
      if (!cm.can_restrict_members) missing.push('turn on “Ban users”');
      if (!cm.can_invite_users) missing.push('turn on “Invite users via link”');
    }
    rights = missing.length ? `\n\n⚠️ Before I can work: ${missing.join(', ')}.` : '\n\nAdmin rights look good.';
  } catch (e) {
    rights = '';
  }
  await sendMessage(
    env, msg.chat.id,
    `✅ Linked to <b>${esc(room.name)}</b>.\n\nFrom now on I note everyone who joins and give them a month. People already here: I'll list them as they post, or you can import them in the dashboard.${rights}`,
  );
  await opsSend(env, `🔗 Room <b>${esc(room.name)}</b> (#${room.id}) linked to group ${esc(msg.chat.title || '')} <code>${msg.chat.id}</code>`);
}

/** The bot itself was added to / removed from / demoted in a group. */
async function onMyChatMember(env, cm) {
  if (cm.chat.type === 'private') return;
  const room = await roomByChat(env, cm.chat.id);
  const status = cm.new_chat_member?.status;
  const name = room ? `room <b>${esc(room.name)}</b>` : 'an unlinked group';
  if (status === 'left' || status === 'kicked') {
    await opsSend(env, `⚠️ Bot was removed from ${name}: ${esc(cm.chat.title || '')} <code>${cm.chat.id}</code>`);
  } else if (status === 'administrator' && !cm.new_chat_member.can_restrict_members) {
    await opsSend(env, `⚠️ Bot is admin in ${name} but without “Ban users”: ${esc(cm.chat.title || '')} <code>${cm.chat.id}</code>`);
  } else if (!room) {
    await opsSend(env, `ℹ️ Bot added to ${esc(cm.chat.title || '')} <code>${cm.chat.id}</code> (status: ${esc(status)}). Send /link CODE in the group to connect it.`);
  }
}

async function onPrivate(env, msg) {
  const text = (msg.text || '').trim();
  const from = msg.from;
  const startArg = text.match(/^\/start(?:@\w+)?\s+(\S+)/)?.[1];

  if (startArg && startArg.startsWith('login_')) return approveLogin(env, msg, startArg.slice(6));

  const staff = await one(env, 'SELECT s.role, r.name FROM staff s JOIN rooms r ON r.id = s.room_id WHERE s.tg_id = ? LIMIT 1', from.id);
  if (staff) {
    await sendMessage(
      env, msg.chat.id,
      `Hi ${esc(from.first_name || '')}! You're ${staff.role === 'owner' ? 'the owner' : 'a helper'} of <b>${esc(staff.name)}</b>.\n\nI'll message you here a few days before members expire and when I remove someone. Open the dashboard to renew members.`,
    );
  } else {
    await sendMessage(env, msg.chat.id, `Hi! Your Telegram ID is <code>${from.id}</code>.\n\nIf you help run a room, send this number to the owner so they can give you dashboard access.`);
  }
}

async function approveLogin(env, msg, nonce) {
  const from = msg.from;
  const req = await one(env, 'SELECT * FROM login_requests WHERE nonce = ?', nonce);
  if (!req || req.approved_at || Date.now() - req.created_at > 10 * 60_000) {
    await sendMessage(env, msg.chat.id, 'That sign-in link has expired. Go back to the app and tap “Sign in with Telegram” again.');
    return;
  }
  const isStaff = await one(env, 'SELECT 1 AS x FROM staff WHERE tg_id = ? LIMIT 1', from.id);
  if (!isStaff) {
    await sendMessage(env, msg.chat.id, `This Telegram account doesn't have access to the dashboard.\n\nYour Telegram ID is <code>${from.id}</code> — the room owner can add you as a helper.`);
    return;
  }
  const name = [from.first_name, from.last_name].filter(Boolean).join(' ') || from.username || String(from.id);
  await run(env, 'UPDATE login_requests SET tg_id = ?, name = ?, approved_at = ? WHERE nonce = ? AND approved_at IS NULL', from.id, name, Date.now(), nonce);
  await sendMessage(env, msg.chat.id, '✅ You’re signed in. Go back to the app.');
}
