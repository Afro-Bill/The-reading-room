// Signal Room dashboard. by Black Rabbit.
// Plain JavaScript, no build step. All text from the server is inserted with textContent.

const $app = document.getElementById('app');

// Let views pass null for optional parts (e.g. no banner) without the browser printing "null".
const nativeReplace = Element.prototype.replaceChildren;
Element.prototype.replaceChildren = function (...kids) { return nativeReplace.apply(this, kids.flat().filter((k) => k != null && k !== false)); };
const S = { me: null, room: null, rooms: [], plans: {}, summary: null, filter: 'active', q: '', poll: null };

if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => {});

// ---------- tiny DOM helper ----------
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'html') el.innerHTML = v; // only ever used with our own static markup
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  return el;
}
const svgNS = 'http://www.w3.org/2000/svg';
function s(tag, attrs) {
  const el = document.createElementNS(svgNS, tag);
  for (const [k, v] of Object.entries(attrs || {})) el.setAttribute(k, v);
  return el;
}

// ---------- API ----------
async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    method: opts.method || (opts.body ? 'POST' : 'GET'),
    headers: opts.body ? { 'content-type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    showLogin();
    throw new Error(data.error || 'Please sign in.');
  }
  if (!res.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}
const roomApi = (path, opts) => api(`/rooms/${S.room.id}${path}`, opts);

// ---------- time & text ----------
const isTest = () => !!S.summary?.room?.test_mode;
const DAY = () => (isTest() ? 4000 : 86400000);

function fmtDate(t) {
  if (!t) return '—';
  const d = new Date(t);
  if (isTest()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtWhen(t) {
  const d = new Date(t);
  const diff = Date.now() - t;
  if (diff < 60_000) return 'just now';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)} min ago`;
  if (diff < 86_400_000 && d.getDate() === new Date().getDate()) return 'today ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' }) + ' ' + d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}
/** "12 days left", "today", "3 days ago" — in test mode shows minutes/seconds. */
function left(m) {
  if (m.vip) return { text: 'VIP', cls: '' };
  if (m.status === 'untracked') return { text: 'needs date', cls: 'soon' };
  if (m.status === 'removed') return { text: 'removed', cls: 'over' };
  if (!m.expires_at) return { text: '—', cls: '' };
  const ms = m.expires_at - Date.now();
  if (isTest()) {
    const sec = Math.round(ms / 1000);
    if (sec <= 0) return { text: 'expired', cls: 'over' };
    return { text: sec >= 60 ? `${Math.floor(sec / 60)}m ${sec % 60}s` : `${sec}s`, cls: sec < 12 ? 'soon' : '' };
  }
  const days = Math.ceil(ms / 86400000);
  if (ms <= 0) return { text: 'expired', cls: 'over' };
  if (days <= 1) return { text: 'today', cls: 'soon' };
  return { text: `${days} days`, cls: days <= 7 ? 'soon' : '' };
}
const EV = {
  joined: 'Joined', rejoined: 'Back in the group', added: 'Added by hand', imported: 'Imported', seen: 'Spotted in the group',
  renewed: 'Renewed', set_expiry: 'Date changed', removed: 'Removed', expired: 'Expired', left: 'Left', vip_on: 'Made VIP',
  vip_off: 'VIP removed', undo: 'Undo', linked: 'Linked', invite: 'Invite link', staff: 'Access', service: 'Service',
};
const UNDOABLE = new Set(['renewed', 'set_expiry', 'vip_on', 'vip_off', 'added']);

// ---------- toast ----------
let toastTimer;
function toast(msg, opts = {}) {
  document.querySelector('.toast')?.remove();
  clearTimeout(toastTimer);
  const t = h('div', { class: 'toast' + (opts.error ? ' err' : ''), role: 'status' }, h('span', {}, msg));
  if (opts.undo) {
    t.append(
      h('button', {
        onclick: async () => {
          t.remove();
          try {
            await roomApi(`/events/${opts.undo}/undo`, { body: {} });
            toast('Undone');
            closeSheet();
            refresh();
          } catch (e) {
            toast(e.message, { error: true });
          }
        },
      }, 'Undo'),
    );
  }
  document.body.append(t);
  toastTimer = setTimeout(() => t.remove(), opts.undo ? 8000 : 3500);
}
const fail = (e) => toast(e.message || String(e), { error: true });

// ---------- sheet ----------
function openSheet(...content) {
  closeSheet();
  const sheet = h('div', { class: 'sheet', role: 'dialog', 'aria-modal': 'true' }, h('div', { class: 'grab' }), h('button', { class: 'close', 'aria-label': 'Close', onclick: closeSheet }, '×'), ...content);
  const scrim = h('div', { class: 'scrim', onclick: (e) => e.target === scrim && closeSheet() }, sheet);
  document.body.append(scrim);
  document.body.style.overflow = 'hidden';
  return sheet;
}
function closeSheet() {
  document.querySelector('.scrim')?.remove();
  document.body.style.overflow = '';
}

// ---------- icons ----------
const ICON = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 10.5 12 3l9 7.5V21h-6v-6H9v6H3z"/></svg>',
  members: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5"/><path d="M16 4.8a3.3 3.3 0 0 1 0 6.4M18 14.8c2 .7 3.2 2.4 3.6 5.2"/></svg>',
  signals: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 17l5-6 4 3 7-9"/><path d="M15 5h4v4"/><path d="M3 21h18"/></svg>',
  more: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  tg: '<svg class="tg-icon" viewBox="0 0 24 24" fill="currentColor"><path d="M21.9 4.3 18.7 19.4c-.2 1-.9 1.3-1.7.8l-4.8-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2L6.5 13.2 1.8 11.7c-1-.3-1-1 .2-1.5L20.6 3c.9-.3 1.6.2 1.3 1.3z"/></svg>',
};

// ---------- login ----------
function showLogin() {
  clearInterval(S.poll);
  const status = h('p', { class: 'hint', style: 'min-height:22px;margin-top:18px' });
  const btn = h('button', { class: 'btn gold', html: ICON.tg + '<span>Sign in with Telegram</span>' });
  btn.onclick = async () => {
    btn.disabled = true;
    try {
      const { nonce, link } = await api('/login/start', { body: {} });
      window.open(link, '_blank') || (location.href = link);
      status.replaceChildren(h('span', { class: 'spinner' }), '  Tap ', h('b', {}, 'Start'), ' in Telegram, then come back here.');
      const until = Date.now() + 10 * 60_000;
      S.poll = setInterval(async () => {
        if (Date.now() > until) {
          clearInterval(S.poll);
          status.textContent = 'Timed out. Try again.';
          btn.disabled = false;
          return;
        }
        const r = await fetch('/api/login/poll?nonce=' + nonce).then((r) => r.json()).catch(() => ({}));
        if (r.status === 'ok') {
          clearInterval(S.poll);
          boot();
        } else if (r.status === 'expired') {
          clearInterval(S.poll);
          status.textContent = 'That attempt expired. Try again.';
          btn.disabled = false;
        }
      }, 2000);
    } catch (e) {
      status.textContent = e.message;
      btn.disabled = false;
    }
  };
  $app.replaceChildren(
    h('div', { class: 'login' },
      h('img', { class: 'logo', src: '/icons/icon-192.png', alt: '' }),
      h('h1', {}, 'Signal Room'),
      h('p', {}, 'Members, renewals and your signal log. Only the owner and his helpers can get in.'),
      btn,
      status,
      h('div', { class: 'byline' }, 'by ', h('b', {}, 'Black Rabbit')),
    ),
  );
}

// ---------- shell ----------
async function boot() {
  try {
    const me = await api('/me');
    S.me = me.user;
    S.rooms = me.rooms;
    S.plans = me.plans;
    const saved = Number(localStorage.getItem('room'));
    S.room = me.rooms.find((r) => r.id === saved) || me.rooms[0];
    if (!location.hash) location.hash = '#/home';
    route();
  } catch (e) {
    if (!/sign in/i.test(e.message)) $app.replaceChildren(h('div', { class: 'login' }, h('p', {}, e.message), h('button', { class: 'btn', onclick: boot }, 'Try again')));
  }
}

window.addEventListener('hashchange', route);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && S.room && refresh());

function shell(tab, ...content) {
  const r = S.summary?.room || S.room;
  const top = h('header', { class: 'top' },
    h('h1', {}, h('span', { class: 'mark' }, '◆'), r.name),
    r.test_mode ? h('span', { class: 'pill test', title: 'A month lasts 2 minutes' }, 'Test mode') : null,
    S.rooms.length > 1 ? h('button', { class: 'btn small ghost', onclick: pickRoom }, 'Switch') : null,
  );
  const banner = r.status === 'paused'
    ? h('div', { class: 'banner' }, '⏸ Service paused. Nobody is being removed while it’s paused, and changes are switched off. Contact Black Rabbit to switch it back on.')
    : null;
  const tabs = h('nav', { class: 'tabs' },
    ...[['home', 'Home'], ['members', 'Members'], ['signals', 'Signals'], ['more', 'More']].map(([k, label]) =>
      h('a', { href: '#/' + k, class: tab === k ? 'on' : '', html: ICON[k] + `<span>${label}</span>` })),
  );
  $app.replaceChildren(top, banner, h('main', {}, ...content), tabs);
}

function pickRoom() {
  openSheet(h('h3', {}, 'Rooms'), h('div', { class: 'list', style: 'margin-top:14px' },
    ...S.rooms.map((r) => h('button', { class: 'row', onclick: () => { S.room = r; localStorage.setItem('room', r.id); closeSheet(); route(); } },
      h('div', { class: 'main' }, h('div', { class: 'name' }, r.name), h('div', { class: 'meta' }, r.role))))));
}

let current = null;
function route() {
  if (!S.room) return;
  const [, page] = location.hash.split('/');
  current = page || 'home';
  ({ home: Home, members: Members, signals: Signals, more: More, history: History }[current] || Home)();
}
const refresh = () => route();

// ---------- Home ----------
async function Home() {
  if (!S.summary) shell('home', h('div', { class: 'loading' }, h('span', { class: 'spinner' })));
  let d;
  try {
    d = await roomApi('/summary');
  } catch (e) {
    return fail(e);
  }
  S.summary = d;
  if (current !== 'home') return;
  const c = d.counts;
  const goto = (filter) => () => { S.filter = filter; location.hash = '#/members'; };
  const tiles = h('div', { class: 'tiles' },
    h('button', { class: 'tile hero', onclick: goto('active') }, h('div', { class: 'label' }, 'Active members'), h('div', { class: 'value' }, c.active), h('div', { class: 'sub' }, `${c.vip} VIP · ${c.joined_month} joined or renewed this month`)),
    h('button', { class: 'tile' + (c.expiring ? ' alert' : ''), onclick: goto('expiring') }, h('div', { class: 'label' }, 'Expiring this week'), h('div', { class: 'value' }, c.expiring)),
    h('button', { class: 'tile', onclick: goto('removed') }, h('div', { class: 'label' }, 'Removed this month'), h('div', { class: 'value' }, c.removed_month), h('div', { class: 'sub' }, `${c.removed_total} removed in total`)),
    c.attention
      ? h('button', { class: 'tile alert', onclick: goto('attention') }, h('div', { class: 'label' }, 'Needs a look'), h('div', { class: 'value' }, c.attention), h('div', { class: 'sub' }, 'No date yet, or not linked'))
      : null,
  );

  const exp = d.expiring.length
    ? h('div', { class: 'list' }, ...d.expiring.map(memberRow))
    : h('div', { class: 'list' }, h('div', { class: 'empty' }, 'Nobody expires in the next 7 days.'));

  const recent = h('div', { class: 'list' }, ...(d.recent.length ? d.recent.map(eventRow) : [h('div', { class: 'empty' }, 'Nothing yet. Add someone to the group and they’ll show up here.')]));
  const lr = d.last_run;
  const linkNote = !d.room.linked ? h('div', { class: 'banner' }, 'The bot isn’t linked to your group yet. Black Rabbit will send you a /link code to post in the group.') : null;

  shell('home',
    linkNote,
    tiles,
    h('h2', {}, 'Expiring this week'),
    exp,
    h('h2', {}, 'Latest activity'),
    recent,
    h('p', { class: 'hint', style: 'text-align:center;margin-top:14px' }, lr ? `Last automatic check: ${fmtWhen(lr.at)}` : 'Checks run every hour.'),
    h('div', { class: 'byline' }, 'by ', h('b', {}, 'Black Rabbit')),
  );
}

function memberRow(m) {
  const l = left(m);
  const meta = [m.username ? '@' + m.username : null, m.status === 'active' && !m.vip && m.expires_at ? 'until ' + fmtDate(m.expires_at) : null, !m.linked ? 'not linked' : null, m.status === 'active' && !m.in_group ? 'not in group' : null].filter(Boolean).join(' · ');
  return h('button', { class: 'row', onclick: () => openMember(m.id) },
    h('div', { class: 'main' }, h('div', { class: 'name' }, m.name, m.vip ? h('span', { class: 'pill vip', style: 'margin-left:8px' }, 'VIP') : null), h('div', { class: 'meta' }, meta || ' ')),
    h('div', { class: 'right' }, h('div', { class: 'days ' + l.cls }, l.text)),
  );
}

function eventRow(e, withUndo) {
  const canUndo = withUndo && UNDOABLE.has(e.type) && !e.undone;
  return h('div', { class: 'ev' + (e.undone ? ' undone' : '') },
    h('div', { class: 'dot ' + e.type }),
    h('div', { class: 'body' },
      h('div', {}, h('b', {}, EV[e.type] || e.type), e.member_name ? ' — ' + e.member_name : ''),
      e.detail ? h('div', { class: 'hint' }, e.detail) : null,
      h('div', { class: 'when' }, fmtWhen(e.created_at), ' · ', e.actor === 'bot' ? 'automatic' : e.actor),
    ),
    canUndo ? h('button', { class: 'btn small ghost', onclick: async () => {
      try { await roomApi(`/events/${e.id}/undo`, { body: {} }); toast('Undone'); refresh(); } catch (err) { fail(err); }
    } }, 'Undo') : null,
  );
}

// ---------- Members ----------
let searchTimer;
async function Members() {
  if (!S.summary) S.summary = await roomApi('/summary').catch(() => null);
  const input = h('input', { type: 'search', placeholder: 'Search name, @username or number', value: S.q, autocomplete: 'off', enterkeyhint: 'search' });
  const list = h('div', { class: 'list' }, h('div', { class: 'loading' }, h('span', { class: 'spinner' })));
  const filters = [['active', 'Active'], ['expiring', 'Expiring'], ['removed', 'Removed'], ['vip', 'VIP'], ['attention', 'Needs a look'], ['all', 'All']];
  const chips = h('div', { class: 'chips' }, ...filters.map(([k, label]) => h('button', { class: 'chip' + (S.filter === k ? ' on' : ''), onclick: () => { S.filter = k; Members(); } }, label)));
  const count = h('p', { class: 'hint', style: 'margin:10px 2px 0' });

  async function load() {
    try {
      const d = await roomApi(`/members?filter=${S.filter}&q=${encodeURIComponent(S.q)}`);
      list.replaceChildren(...(d.members.length ? d.members.map(memberRow) : [h('div', { class: 'empty' }, S.q ? 'No match.' : 'Nobody here.')]));
      count.textContent = d.members.length === 300 ? 'Showing the first 300 — search to narrow down.' : `${d.members.length} ${d.members.length === 1 ? 'person' : 'people'}`;
    } catch (e) { fail(e); }
  }
  input.addEventListener('input', () => {
    S.q = input.value.trim();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(load, 200);
  });
  shell('members', h('div', { class: 'search' }, input, chips), list, count, h('button', { class: 'fab', 'aria-label': 'Add member', onclick: openAdd }, '+'));
  load();
}

async function openMember(id) {
  const sheet = openSheet(h('div', { class: 'loading' }, h('span', { class: 'spinner' })));
  let d;
  try { d = await roomApi(`/members/${id}`); } catch (e) { closeSheet(); return fail(e); }
  const m = d.member;
  const l = left(m);
  const active = m.status === 'active' && m.expires_at > Date.now();

  const after = async (res, msg) => {
    toast(msg, { undo: res.event_id });
    if (res.needs_adding) {
      openMember(id).then(() => {});
    } else closeSheet();
    refresh();
  };

  const plans = h('div', { class: 'plans' },
    ...['week', 'month', 'quarter'].map((p) => h('button', { class: 'btn' + (p === 'month' ? ' gold' : ''), onclick: async () => {
      try { const r = await roomApi(`/members/${id}/renew`, { body: { plan: p } }); after(r, `Renewed ${m.name} — ${S.plans[p].label}`); } catch (e) { fail(e); }
    } }, S.plans[p].label)),
    h('button', { class: 'btn', onclick: () => {
      const n = prompt('How many days?', '14');
      if (!n) return;
      roomApi(`/members/${id}/renew`, { body: { plan: 'custom', days: Number(n) } }).then((r) => after(r, `Renewed ${m.name} — ${n} days`)).catch(fail);
    } }, 'Custom days'),
  );

  const date = h('input', { type: 'date', value: m.expires_at ? new Date(m.expires_at).toISOString().slice(0, 10) : '' });
  const note = h('input', { type: 'text', value: m.note || '', placeholder: 'Phone number or a note' });

  const inviteBox = h('div');
  const invite = h('button', { class: 'btn block', onclick: async () => {
    try {
      const { link } = await roomApi(`/members/${id}/invite`, { body: {} });
      inviteBox.replaceChildren(
        h('div', { class: 'field' }, h('span', {}, 'One-time invite link (valid 7 days)'), h('input', { type: 'text', value: link, readonly: true, onclick: (e) => e.target.select() })),
        h('div', { class: 'btn-row' },
          h('button', { class: 'btn gold', onclick: () => navigator.share ? navigator.share({ text: link }).catch(() => {}) : navigator.clipboard.writeText(link).then(() => toast('Copied')) }, navigator.share ? 'Share link' : 'Copy link'),
          h('button', { class: 'btn', onclick: () => navigator.clipboard.writeText(link).then(() => toast('Copied')) }, 'Copy')),
      );
    } catch (e) { fail(e); }
  } }, 'Get a one-time invite link');

  sheet.replaceChildren(
    h('div', { class: 'grab' }), h('button', { class: 'close', 'aria-label': 'Close', onclick: closeSheet }, '×'),
    h('h3', {}, m.name),
    h('div', { class: 'hint' }, [m.username ? '@' + m.username : null, m.tg_id ? 'ID ' + m.tg_id : 'Telegram ID not known yet'].filter(Boolean).join(' · ')),
    h('div', { class: 'big-expiry ' }, m.vip ? 'VIP — never removed' : m.status === 'untracked' ? 'No date yet' : m.status === 'removed' ? 'Removed' : 'Until ' + fmtDate(m.expires_at)),
    h('div', { class: 'days ' + l.cls, style: 'font-weight:700' }, m.status === 'active' && !m.vip ? l.text + (l.cls === 'over' ? '' : ' left') : m.removed_at ? 'on ' + fmtDate(m.removed_at) : ''),
    !m.linked ? h('div', { class: 'banner', style: 'margin:12px 0 0' }, 'The bot doesn’t know this person’s Telegram ID yet, so it can’t remove them automatically. It learns it as soon as they post in the group or rejoin.') : null,

    h('h2', {}, 'Renew'),
    h('p', { class: 'hint', style: 'margin:-4px 0 10px' }, active ? 'Adds on top of the time they have left.' : 'Starts a new period from today. Then add them back to the group.'),
    plans,
    (!m.in_group && m.status === 'active') ? h('div', { style: 'margin-top:14px' }, h('p', { class: 'hint' }, 'Not in the group right now. Add them in Telegram, or send them a link:'), invite, inviteBox) : null,

    h('h2', {}, 'Options'),
    h('div', { class: 'btn-row' },
      h('button', { class: 'btn' + (m.vip ? ' gold' : ''), onclick: async () => {
        try { const r = await roomApi(`/members/${id}/vip`, { body: { vip: !m.vip } }); toast(m.vip ? 'VIP removed' : `${m.name} is VIP — never removed`, { undo: r.event_id }); closeSheet(); refresh(); } catch (e) { fail(e); }
      } }, m.vip ? '★ VIP' : '☆ Make VIP'),
    ),
    h('label', { class: 'field' }, h('span', {}, 'Set exact expiry date'), h('div', { class: 'btn-row', style: 'flex-wrap:nowrap' }, date, h('button', { class: 'btn', onclick: async () => {
      if (!date.value) return;
      try { const r = await roomApi(`/members/${id}/expiry`, { body: { date: date.value } }); toast('Date saved', { undo: r.event_id }); closeSheet(); refresh(); } catch (e) { fail(e); }
    } }, 'Save'))),
    h('label', { class: 'field' }, h('span', {}, 'Note / phone'), h('div', { class: 'btn-row', style: 'flex-wrap:nowrap' }, note, h('button', { class: 'btn', onclick: async () => {
      try { await roomApi(`/members/${id}/edit`, { body: { note: note.value } }); toast('Saved'); } catch (e) { fail(e); }
    } }, 'Save'))),

    h('h2', {}, 'History'),
    h('div', { class: 'list' }, ...(d.history.length ? d.history.map((e) => eventRow({ ...e, member_name: null }, true)) : [h('div', { class: 'empty' }, 'No history.')])),
  );
}

function openAdd() {
  const mode = { v: 'one' };
  const body = h('div');
  const seg = h('div', { class: 'seg', style: 'margin:14px 0 4px' });
  const draw = () => {
    seg.replaceChildren(
      h('button', { class: mode.v === 'one' ? 'on' : '', onclick: () => { mode.v = 'one'; draw(); } }, 'One person'),
      h('button', { class: mode.v === 'bulk' ? 'on' : '', onclick: () => { mode.v = 'bulk'; draw(); } }, 'Import a list'),
    );
    body.replaceChildren(mode.v === 'one' ? addOneForm() : importForm());
  };
  openSheet(h('h3', {}, 'Add members'), h('p', { class: 'hint' }, 'For people already in the group. New people the bot sees joining are added automatically.'), seg, body);
  draw();
}

function addOneForm() {
  const f = {
    name: h('input', { type: 'text', placeholder: 'e.g. John Smith' }),
    username: h('input', { type: 'text', placeholder: '@username', autocapitalize: 'off' }),
    tg_id: h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Telegram ID (if you have it)' }),
    note: h('input', { type: 'text', placeholder: 'Phone or note (optional)' }),
    date: h('input', { type: 'date' }),
    vip: h('input', { type: 'checkbox' }),
  };
  let plan = 'month';
  const planSeg = h('div', { class: 'seg' });
  const drawPlan = () => planSeg.replaceChildren(...[['week', '1 week'], ['month', '1 month'], ['quarter', '3 months'], ['date', 'Date']].map(([k, l]) =>
    h('button', { class: plan === k ? 'on' : '', onclick: () => { plan = k; drawPlan(); f.date.parentElement.hidden = k !== 'date'; } }, l)));
  drawPlan();
  const dateField = h('label', { class: 'field', hidden: true }, h('span', {}, 'Paid until'), f.date);
  return h('div', {},
    h('label', { class: 'field' }, h('span', {}, 'Name'), f.name),
    h('label', { class: 'field' }, h('span', {}, 'Username'), f.username),
    h('label', { class: 'field' }, h('span', {}, 'Telegram ID'), f.tg_id),
    h('label', { class: 'field' }, h('span', {}, 'Note'), f.note),
    h('div', { class: 'field' }, h('span', {}, 'Paid for'), planSeg),
    dateField,
    h('label', { class: 'field', style: 'display:flex;gap:10px;align-items:center' }, f.vip, h('b', {}, 'VIP — never removed')),
    h('p', { class: 'hint' }, 'Without a Telegram ID, the bot links them by @username the first time they post in the group.'),
    h('button', { class: 'btn gold block', style: 'margin-top:8px', onclick: async () => {
      try {
        const r = await roomApi('/members', { body: {
          name: f.name.value, username: f.username.value, tg_id: f.tg_id.value, note: f.note.value, vip: f.vip.checked,
          plan: plan === 'date' ? null : plan, expires_on: plan === 'date' ? f.date.value : null,
        } });
        toast(`Added ${r.member.name}`, { undo: r.event_id });
        closeSheet();
        refresh();
      } catch (e) { fail(e); }
    } }, 'Add member'),
  );
}

function importForm() {
  const ta = h('textarea', { placeholder: '@john 2027-01-31\nMary Jones @maryj 15/02/2027\n123456789 Peter 2027-03-01\n@bigclient vip', spellcheck: 'false', autocapitalize: 'off' });
  const out = h('div');
  return h('div', {},
    h('p', { class: 'hint' }, 'One person per line: a name, @username and/or Telegram ID, then the date they’ve paid until (31/01/2027 or 2027-01-31 — day first). Write “vip” for people who never expire.'),
    h('label', { class: 'field' }, h('span', {}, 'List'), ta),
    h('button', { class: 'btn gold block', onclick: async () => {
      try {
        const r = await roomApi('/members/import', { body: { text: ta.value } });
        out.replaceChildren(
          h('p', {}, h('b', {}, `${r.added} added, ${r.updated} updated.`)),
          ...r.errors.map((e) => h('div', { class: 'hint', style: 'color:var(--warn)' }, `Line ${e.line}: ${e.error}`)),
        );
        if (!r.errors.length) { toast(`${r.added + r.updated} imported`); closeSheet(); }
        refresh();
      } catch (e) { fail(e); }
    } }, 'Import'),
    out,
  );
}

// ---------- Signals ----------
async function Signals() {
  if (!S.summary) S.summary = await roomApi('/summary').catch(() => null);
  shell('signals', h('div', { class: 'loading' }, h('span', { class: 'spinner' })));
  let d;
  try { d = await roomApi('/signals'); } catch (e) { return fail(e); }
  if (current !== 'signals') return;
  const a = d.stats.all, m30 = d.stats.last30;
  const fmtPts = (v) => (v > 0 ? '+' : '') + (Math.round(v * 10) / 10).toLocaleString();
  const tiles = h('div', { class: 'tiles' },
    h('div', { class: 'tile hero' }, h('div', { class: 'label' }, 'Win rate'), h('div', { class: 'value' }, a.win_rate == null ? '—' : a.win_rate + '%'), h('div', { class: 'sub' }, `${a.wins} wins · ${a.losses} losses · ${a.be} break-even`)),
    h('div', { class: 'tile' }, h('div', { class: 'label' }, 'Net points'), h('div', { class: 'value', style: `color:${a.net_points >= 0 ? 'var(--good)' : 'var(--bad)'}` }, fmtPts(a.net_points))),
    h('div', { class: 'tile' }, h('div', { class: 'label' }, 'Last 30 days'), h('div', { class: 'value' }, m30.win_rate == null ? '—' : m30.win_rate + '%'), h('div', { class: 'sub' }, `${m30.total} signals · ${fmtPts(m30.net_points)} pts`)),
    d.stats.streak ? h('div', { class: 'tile' }, h('div', { class: 'label' }, 'Current streak'), h('div', { class: 'value' }, d.stats.streak.count), h('div', { class: 'sub' }, d.stats.streak.type === 'win' ? 'wins in a row' : 'losses in a row')) : null,
  );

  const list = h('div', { class: 'list' }, ...(d.items.length ? d.items.map((sg) => signalRow(sg)) : [h('div', { class: 'empty' }, 'No signals logged yet. Tap + after each trade closes.')]));
  shell('signals',
    tiles,
    h('h2', {}, 'Cumulative points'),
    d.chart.length >= 2 ? chart(d.chart) : h('div', { class: 'list' }, h('div', { class: 'empty' }, 'The chart appears after two signals.')),
    d.chart.length >= 2 ? tableView(d.items) : null,
    h('h2', {}, 'Log'),
    list,
    h('p', { class: 'hint', style: 'text-align:center;margin-top:12px' }, 'Entries can’t be deleted or edited. Corrections are added openly, and the original stays visible.'),
    h('button', { class: 'fab', 'aria-label': 'Log a signal', onclick: () => openSignalForm() }, '+'),
  );
}

function signalRow(sg) {
  const corr = sg.history.length
    ? h('div', { class: 'corr' }, `Corrected: ${sg.correction_reason}. Was `, h('s', {}, `${sg.history[0].result.toUpperCase()} ${sg.history[0].points > 0 ? '+' : ''}${sg.history[0].points}`))
    : null;
  return h('button', { class: 'row sig', onclick: () => openSignal(sg) },
    h('div', { class: 'res ' + sg.result }, sg.result === 'be' ? 'B/E' : sg.result.toUpperCase()),
    h('div', { class: 'main' }, h('div', { class: 'name' }, `${sg.instrument} · ${sg.direction === 'buy' ? 'Buy' : 'Sell'}`), h('div', { class: 'meta' }, fmtWhen(sg.posted_at), sg.note ? ' · ' + sg.note : ''), corr),
    h('div', { class: 'pts ' + (sg.points > 0 ? 'pos' : sg.points < 0 ? 'neg' : '') }, (sg.points > 0 ? '+' : '') + sg.points),
  );
}

function openSignal(sg) {
  const versions = [sg, ...sg.history];
  openSheet(
    h('h3', {}, `${sg.instrument} ${sg.direction === 'buy' ? 'Buy' : 'Sell'}`),
    h('div', { class: 'hint' }, 'Posted ', new Date(sg.posted_at).toLocaleString()),
    h('h2', {}, versions.length > 1 ? 'Versions (newest first)' : 'Entry'),
    h('div', { class: 'list' }, ...versions.map((v, i) => h('div', { class: 'ev' },
      h('div', { class: 'dot ' + (v.result === 'win' ? 'renewed' : v.result === 'loss' ? 'removed' : '') }),
      h('div', { class: 'body' },
        h('div', {}, h('b', {}, `${v.result === 'be' ? 'Break-even' : v.result.toUpperCase()} ${v.points > 0 ? '+' : ''}${v.points} pts`), i > 0 ? h('span', { class: 'hint' }, ' (replaced)') : ''),
        v.correction_reason ? h('div', { class: 'corr' }, 'Correction: ' + v.correction_reason) : null,
        v.note ? h('div', { class: 'hint' }, v.note) : null,
        h('div', { class: 'when' }, new Date(v.created_at).toLocaleString(), ' · ', v.created_by),
      )))),
    h('button', { class: 'btn block', style: 'margin-top:16px', onclick: () => openSignalForm(sg) }, 'Add a correction'),
  );
}

function openSignalForm(correcting) {
  const st = {
    direction: correcting?.direction || 'buy',
    result: correcting?.result || 'win',
  };
  const instrument = h('input', { type: 'text', value: correcting?.instrument || 'NAS100', autocapitalize: 'characters' });
  const points = h('input', { type: 'number', inputmode: 'decimal', step: 'any', placeholder: 'e.g. 45', value: correcting ? Math.abs(correcting.points) : '' });
  const note = h('input', { type: 'text', placeholder: 'Optional, e.g. entry 18250, TP1 hit' });
  const reason = h('input', { type: 'text', placeholder: 'e.g. TP2 was hit, not TP1' });
  const dirSeg = h('div', { class: 'seg' });
  const resSeg = h('div', { class: 'seg' });
  const draw = () => {
    dirSeg.replaceChildren(...[['buy', 'Buy'], ['sell', 'Sell']].map(([k, l]) => h('button', { class: st.direction === k ? 'on' : '', onclick: () => { st.direction = k; draw(); } }, l)));
    resSeg.replaceChildren(...[['win', 'Win'], ['loss', 'Loss'], ['be', 'Break-even']].map(([k, l]) => h('button', { class: (st.result === k ? 'on ' : '') + k, onclick: () => { st.result = k; draw(); } }, l)));
  };
  draw();
  openSheet(
    h('h3', {}, correcting ? 'Correct an entry' : 'Log a signal'),
    correcting ? h('p', { class: 'hint' }, 'The original stays in the log with your reason next to it.') : null,
    h('label', { class: 'field' }, h('span', {}, 'Instrument'), instrument),
    h('div', { class: 'field' }, h('span', {}, 'Direction'), dirSeg),
    h('div', { class: 'field' }, h('span', {}, 'Result'), resSeg),
    h('label', { class: 'field' }, h('span', {}, 'Points'), points),
    h('label', { class: 'field' }, h('span', {}, 'Note'), note),
    correcting ? h('label', { class: 'field' }, h('span', {}, 'Why the correction (shown publicly)'), reason) : null,
    h('button', { class: 'btn gold block', style: 'margin-top:6px', onclick: async () => {
      const body = { instrument: instrument.value, direction: st.direction, result: st.result, points: Number(points.value || 0), note: note.value || (correcting ? correcting.note : '') };
      try {
        if (correcting) await roomApi(`/signals/${correcting.id}/correct`, { body: { ...body, reason: reason.value } });
        else await roomApi('/signals', { body });
        toast(correcting ? 'Correction added' : 'Signal logged');
        closeSheet();
        Signals();
      } catch (e) { fail(e); }
    } }, correcting ? 'Add correction' : 'Save to log'),
  );
}

/** Single-series line: cumulative points over time. Crosshair + tooltip; zero line; recessive grid. */
function chart(points) {
  const wrap = h('div', { class: 'chart-wrap' });
  const W = 600, H = 200, padL = 44, padR = 14, padT = 12, padB = 22;
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', role: 'img', 'aria-label': `Cumulative points, now ${points[points.length - 1].v}` });
  const vs = points.map((p) => p.v);
  let lo = Math.min(0, ...vs), hi = Math.max(0, ...vs);
  if (hi === lo) hi = lo + 1;
  const pad = (hi - lo) * 0.08; lo -= pad; hi += pad;
  const x = (i) => padL + (i / (points.length - 1)) * (W - padL - padR);
  const y = (v) => padT + (1 - (v - lo) / (hi - lo)) * (H - padT - padB);

  for (const t of niceTicks(lo, hi, 4)) {
    svg.append(s('line', { x1: padL, x2: W - padR, y1: y(t), y2: y(t), stroke: t === 0 ? '#3a3a42' : '#202026', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' }));
    const lab = s('text', { x: padL - 8, y: y(t) + 4, 'text-anchor': 'end', fill: '#8f8b83', 'font-size': 11 });
    lab.textContent = t.toLocaleString();
    svg.append(lab);
  }
  const d = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join('');
  svg.append(s('path', { d, fill: 'none', stroke: '#cfa53a', 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke' }));
  const first = s('text', { x: padL, y: H - 5, fill: '#8f8b83', 'font-size': 11 });
  first.textContent = new Date(points[0].t).toLocaleDateString([], { day: 'numeric', month: 'short' });
  const last = s('text', { x: W - padR, y: H - 5, fill: '#8f8b83', 'font-size': 11, 'text-anchor': 'end' });
  last.textContent = new Date(points[points.length - 1].t).toLocaleDateString([], { day: 'numeric', month: 'short' });
  svg.append(first, last);

  const hair = s('line', { y1: padT, y2: H - padB, stroke: '#5d5a54', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', visibility: 'hidden' });
  const dot = s('circle', { r: 4.5, fill: '#e3bf5a', stroke: '#141418', 'stroke-width': 2, visibility: 'hidden' });
  svg.append(hair, dot);
  const tip = h('div', { class: 'chart-tip', hidden: true });
  wrap.append(svg, tip);

  const show = (clientX) => {
    const r = svg.getBoundingClientRect();
    const sx = ((clientX - r.left) / r.width) * W;
    const i = Math.max(0, Math.min(points.length - 1, Math.round(((sx - padL) / (W - padL - padR)) * (points.length - 1))));
    const p = points[i];
    hair.setAttribute('x1', x(i)); hair.setAttribute('x2', x(i)); hair.setAttribute('visibility', 'visible');
    dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(p.v)); dot.setAttribute('visibility', 'visible');
    const prev = i ? points[i - 1].v : 0;
    const delta = Math.round((p.v - prev) * 100) / 100;
    tip.replaceChildren(h('b', {}, `${p.v > 0 ? '+' : ''}${p.v.toLocaleString()} pts`), `Signal ${i + 1}: ${delta > 0 ? '+' : ''}${delta} · ${new Date(p.t).toLocaleDateString([], { day: 'numeric', month: 'short' })}`);
    tip.hidden = false;
    const px = (x(i) / W) * r.width + 8;
    tip.style.left = Math.max(60, Math.min(r.width - 50, px)) + 'px';
    tip.style.top = ((y(p.v) / H) * r.height + 12) + 'px';
  };
  const hide = () => { hair.setAttribute('visibility', 'hidden'); dot.setAttribute('visibility', 'hidden'); tip.hidden = true; };
  svg.addEventListener('pointermove', (e) => show(e.clientX));
  svg.addEventListener('pointerdown', (e) => show(e.clientX));
  svg.addEventListener('pointerleave', hide);
  return wrap;
}

function niceTicks(lo, hi, n) {
  const raw = (hi - lo) / n;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) || raw;
  const out = [];
  for (let t = Math.ceil(lo / step) * step; t <= hi; t += step) out.push(Math.round(t * 1000) / 1000 || 0);
  return out;
}

function tableView(items) {
  let cum = 0;
  const rows = [...items].reverse().map((sg, i) => {
    cum += sg.points;
    return h('tr', {}, h('td', {}, new Date(sg.posted_at).toLocaleDateString()), h('td', {}, sg.result.toUpperCase()), h('td', {}, sg.points), h('td', {}, Math.round(cum * 100) / 100));
  });
  return h('details', { class: 'table-view' }, h('summary', {}, 'Show as table'),
    h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Date'), h('th', {}, 'Result'), h('th', {}, 'Points'), h('th', {}, 'Running total'))), h('tbody', {}, ...rows)));
}

// ---------- More ----------
async function More() {
  if (!S.summary) S.summary = await roomApi('/summary').catch(() => null);
  const r = S.summary?.room || {};
  const owner = S.summary?.role === 'owner';
  const staffBox = h('div', { class: 'list' }, h('div', { class: 'loading' }, h('span', { class: 'spinner' })));

  const loadStaff = async () => {
    try {
      const d = await roomApi('/staff');
      staffBox.replaceChildren(...d.staff.map((st) => h('div', { class: 'row', style: 'cursor:default' },
        h('div', { class: 'main' }, h('div', { class: 'name' }, st.name || 'ID ' + st.tg_id, st.tg_id === d.me ? ' (you)' : ''), h('div', { class: 'meta' }, `${st.role} · ID ${st.tg_id} · ${st.notify ? 'gets alerts' : 'no alerts'}`)),
        (owner || st.tg_id === d.me) ? h('button', { class: 'btn small ghost', onclick: async () => { try { await roomApi(`/staff/${st.tg_id}`, { body: { notify: !st.notify } }); loadStaff(); } catch (e) { fail(e); } } }, st.notify ? 'Mute' : 'Alerts on') : null,
        owner && st.role !== 'owner' ? h('button', { class: 'btn small ghost danger', onclick: async () => {
          if (!confirm(`Remove dashboard access for ${st.name || st.tg_id}?`)) return;
          try { await roomApi(`/staff/${st.tg_id}`, { method: 'DELETE' }); loadStaff(); } catch (e) { fail(e); }
        } }, 'Remove') : null)));
    } catch (e) { fail(e); }
  };

  const helperId = h('input', { type: 'text', inputmode: 'numeric', placeholder: 'Their Telegram ID' });
  const helperName = h('input', { type: 'text', placeholder: 'Name' });
  const planSel = h('select', {}, ...['week', 'month', 'quarter'].map((p) => h('option', { value: p, selected: r.default_plan === p }, S.plans[p]?.label || p)));
  const warnSel = h('select', {}, ...[1, 2, 3, 5, 7].map((n) => h('option', { value: n, selected: r.warn_days === n }, `${n} day${n > 1 ? 's' : ''} before`)));

  shell('more',
    h('h2', {}, 'Activity'),
    h('a', { class: 'btn block', href: '#/history' }, 'Full history — added, renewed, removed'),
    h('h2', {}, 'Dashboard access'),
    staffBox,
    owner ? h('div', {},
      h('p', { class: 'hint', style: 'margin-top:12px' }, 'To add a helper: they message the bot, it replies with their Telegram ID. Enter it here.'),
      h('div', { class: 'btn-row', style: 'flex-wrap:nowrap' }, helperName, helperId),
      h('button', { class: 'btn block', style: 'margin-top:8px', onclick: async () => {
        try { await roomApi('/staff', { body: { tg_id: helperId.value, name: helperName.value, notify: false } }); helperId.value = helperName.value = ''; toast('Helper added'); loadStaff(); } catch (e) { fail(e); }
      } }, 'Add helper'),
    ) : null,
    owner ? h('div', {},
      h('h2', {}, 'Settings'),
      h('label', { class: 'field' }, h('span', {}, 'New joiners get'), planSel),
      h('label', { class: 'field' }, h('span', {}, 'Warn me'), warnSel),
      h('button', { class: 'btn block', onclick: async () => {
        try { await roomApi('/settings', { body: { default_plan: planSel.value, warn_days: Number(warnSel.value) } }); S.summary = null; toast('Saved'); } catch (e) { fail(e); }
      } }, 'Save settings'),
    ) : null,
    h('h2', {}, 'Your data'),
    h('a', { class: 'btn block', href: `/api/rooms/${S.room.id}/members.csv`, download: true }, 'Download member list (CSV)'),
    h('h2', {}, 'Install on your phone'),
    h('p', { class: 'hint' }, 'iPhone: open this page in Safari, tap Share, then “Add to Home Screen”. Android: open in Chrome, tap ⋮, then “Install app” or “Add to Home screen”.'),
    h('h2', {}, 'Account'),
    h('p', { class: 'hint' }, `Signed in as ${S.me.name}.`),
    h('button', { class: 'btn block danger', onclick: async () => { await api('/logout', { body: {} }).catch(() => {}); S.summary = null; showLogin(); } }, 'Sign out'),
    h('div', { class: 'byline' }, 'by ', h('b', {}, 'Black Rabbit')),
  );
  loadStaff();
}

async function History() {
  shell('more', h('div', { class: 'loading' }, h('span', { class: 'spinner' })));
  const list = h('div', { class: 'list' });
  let before = '';
  const more = h('button', { class: 'btn block', style: 'margin-top:10px' }, 'Load more');
  const load = async () => {
    try {
      const d = await roomApi('/events' + (before ? '?before=' + before : ''));
      list.append(...d.events.map((e) => eventRow(e, true)));
      if (d.events.length) before = d.events[d.events.length - 1].id;
      more.hidden = d.events.length < 60;
      if (!list.children.length) list.append(h('div', { class: 'empty' }, 'Nothing yet.'));
    } catch (e) { fail(e); }
  };
  more.onclick = load;
  await load();
  if (current !== 'history') return;
  shell('more', h('a', { href: '#/more', class: 'hint' }, '‹ Back'), h('h2', {}, 'History'), list, more);
}

// ---------- start ----------
boot();
// Keep the test-mode countdown and lists fresh while the demo runs.
setInterval(() => { if (isTest() && document.visibilityState === 'visible' && !document.querySelector('.scrim') && current === 'home') refresh(); }, 10_000);
