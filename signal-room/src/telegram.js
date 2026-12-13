import { kvGet, kvSet } from './util.js';

/** Call a Telegram Bot API method. Throws an Error with .code and .description on failure. */
export async function tg(env, method, body = {}) {
  const base = env.TG_API || 'https://api.telegram.org';
  const res = await fetch(`${base}/bot${env.BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({ ok: false, error_code: res.status, description: `HTTP ${res.status}` }));
  if (!data.ok) {
    const e = new Error(`Telegram ${method}: ${data.description || 'failed'}`);
    e.code = data.error_code;
    e.description = data.description || '';
    e.retryAfter = data.parameters?.retry_after;
    throw e;
  }
  return data.result;
}

export async function sendMessage(env, chatId, text, extra = {}) {
  return tg(env, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    link_preview_options: { is_disabled: true },
    ...extra,
  });
}

/** Errors that mean the bot itself cannot act in the group (not the member's fault). */
export function isRightsError(e) {
  return /not enough rights|CHAT_ADMIN_REQUIRED|need administrator rights|chat not found|bot was kicked|bot is not a member|have no rights/i.test(e?.description || e?.message || '');
}

/** Errors that mean the member is already gone, so removal is effectively done. */
export function isGoneError(e) {
  return /user not found|PARTICIPANT_ID_INVALID|USER_NOT_PARTICIPANT|user is not a member|USER_ID_INVALID/i.test(e?.description || e?.message || '');
}

export async function botInfo(env) {
  const cached = await kvGet(env, 'bot');
  if (cached) return JSON.parse(cached);
  const me = await tg(env, 'getMe');
  const info = { id: me.id, username: me.username, name: me.first_name };
  await kvSet(env, 'bot', JSON.stringify(info));
  return info;
}

export const MEMBER_STATUSES = ['creator', 'administrator', 'member'];
export function isInChat(cm) {
  if (!cm) return false;
  if (MEMBER_STATUSES.includes(cm.status)) return true;
  return cm.status === 'restricted' && cm.is_member === true;
}
