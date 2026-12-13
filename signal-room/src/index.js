// Signal Room — membership manager for paid Telegram signal rooms. by Black Rabbit.
import { handleAdmin } from './admin.js';
import { handleApi } from './api.js';
import { handleTelegram } from './bot.js';
import { runScheduled } from './cron.js';
import { reportError } from './ops.js';
import { json } from './util.js';

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    try {
      if (url.pathname === '/telegram' && req.method === 'POST') return await handleTelegram(req, env);
      if (url.pathname === '/health') return json({ ok: true, time: Date.now() });
      if (url.pathname.startsWith('/api/admin/')) return await handleAdmin(req, env, url);
      if (url.pathname.startsWith('/api/')) {
        if (req.method !== 'GET' && !sameOrigin(req, url)) return json({ error: 'Bad origin.' }, 403);
        return await handleApi(req, env, url);
      }
      return env.ASSETS.fetch(req);
    } catch (e) {
      if (e.status) return json({ error: e.message }, e.status);
      ctx.waitUntil(reportError(env, `${req.method} ${url.pathname}`, e));
      return json({ error: 'Something went wrong. Black Rabbit has been alerted.' }, 500);
    }
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil(runScheduled(event, env).catch((e) => reportError(env, `cron ${event.cron}`, e)));
  },
};

/** Basic CSRF protection for cookie-authenticated writes. */
function sameOrigin(req, url) {
  const origin = req.headers.get('origin');
  return !origin || origin === url.origin;
}
