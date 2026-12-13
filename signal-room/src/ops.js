import { sendMessage } from './telegram.js';
import { esc, kvGet, kvSet, run } from './util.js';

/** Message Black Rabbit (the operator). Never throws. */
export async function opsSend(env, text) {
  if (!env.OPS_CHAT_ID || !env.BOT_TOKEN) return;
  try {
    await sendMessage(env, env.OPS_CHAT_ID, text);
  } catch (e) {
    console.error('ops message failed', e.message);
  }
}

/** Record an error, and alert the operator at most once an hour for the same error. Never throws. */
export async function reportError(env, where, err) {
  const msg = String(err?.stack || err?.message || err).slice(0, 1500);
  console.error(where, msg);
  try {
    const now = Date.now();
    await kvSet(env, 'last_error', JSON.stringify({ at: now, where, msg: msg.slice(0, 600) }));
    const key = 'err:' + (await shortHash(where + '|' + String(err?.message || err).slice(0, 200)));
    const last = Number(await kvGet(env, key)) || 0;
    if (now - last < 3_600_000) return;
    await kvSet(env, key, now);
    await opsSend(env, `⚠️ <b>Error</b> in <code>${esc(where)}</code>\n<pre>${esc(msg.slice(0, 900))}</pre>`);
  } catch (e) {
    console.error('reportError failed', e.message);
  }
}

export async function cleanupErrorKeys(env) {
  const cutoff = Date.now() - 86_400_000;
  await run(env, "DELETE FROM kv WHERE key LIKE 'err:%' AND CAST(value AS INTEGER) < ?", cutoff);
}

async function shortHash(s) {
  const d = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('');
}
