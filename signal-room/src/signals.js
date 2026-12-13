import { all, httpError, one, run } from './util.js';

const DIRECTIONS = new Set(['buy', 'sell']);
const RESULTS = new Set(['win', 'loss', 'be']);

function validate(input) {
  const direction = String(input.direction || '').toLowerCase();
  const result = String(input.result || '').toLowerCase();
  const points = Number(input.points ?? 0);
  const instrument = String(input.instrument || 'NAS100').trim().toUpperCase().slice(0, 20) || 'NAS100';
  if (!DIRECTIONS.has(direction)) throw httpError(400, 'Choose Buy or Sell.');
  if (!RESULTS.has(result)) throw httpError(400, 'Choose Win, Loss or Break-even.');
  if (!Number.isFinite(points) || Math.abs(points) > 100000) throw httpError(400, 'Points must be a number.');
  // Keep the sign honest: a loss is never positive, a win never negative.
  const signed = result === 'loss' ? -Math.abs(points) : result === 'win' ? Math.abs(points) : points;
  return { direction, result, points: signed, instrument, note: String(input.note || '').trim().slice(0, 500) || null };
}

export async function addSignal(env, room, input, user) {
  const s = validate(input);
  const r = await run(
    env,
    'INSERT INTO signals (room_id, instrument, direction, result, points, note, created_by, created_by_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    room.id, s.instrument, s.direction, s.result, s.points, s.note, user.name, user.id, Date.now(),
  );
  return r.meta.last_row_id;
}

/** A correction is a new row pointing at the latest version; the original stays visible. */
export async function correctSignal(env, room, id, input, user) {
  const old = await one(env, 'SELECT * FROM signals WHERE id = ? AND room_id = ?', id, room.id);
  if (!old) throw httpError(404, 'Signal not found.');
  if (await one(env, 'SELECT id FROM signals WHERE corrects_id = ?', id)) throw httpError(409, 'This entry was already corrected — correct the newest version.');
  const reason = String(input.reason || '').trim().slice(0, 300);
  if (!reason) throw httpError(400, 'Say why it is being corrected — this shows publicly in the log.');
  const s = validate({ instrument: old.instrument, direction: old.direction, ...input });
  const r = await run(
    env,
    `INSERT INTO signals (room_id, instrument, direction, result, points, note, corrects_id, correction_reason, created_by, created_by_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    room.id, s.instrument, s.direction, s.result, s.points, s.note ?? old.note, id, reason, user.name, user.id, Date.now(),
  );
  return r.meta.last_row_id;
}

/** Current version of each signal (with its earlier versions attached) plus stats and chart points. */
export async function listSignals(env, room) {
  const rows = await all(env, 'SELECT * FROM signals WHERE room_id = ? ORDER BY id', room.id);
  const byId = new Map(rows.map((r) => [r.id, r]));
  const corrected = new Set(rows.filter((r) => r.corrects_id).map((r) => r.corrects_id));

  const items = [];
  for (const r of rows) {
    if (corrected.has(r.id)) continue;
    const history = [];
    let cur = r;
    while (cur.corrects_id && byId.has(cur.corrects_id)) {
      cur = byId.get(cur.corrects_id);
      history.push(cur);
    }
    const root = history.length ? history[history.length - 1] : r;
    items.push({ ...r, posted_at: root.created_at, history });
  }
  items.sort((a, b) => a.posted_at - b.posted_at || a.id - b.id);

  const stats = computeStats(items, Date.now() - 30 * 86_400_000);
  let cum = 0;
  const chart = items.map((s) => ({ t: s.posted_at, v: Math.round((cum += s.points) * 100) / 100 }));
  return { items: items.reverse(), stats, chart, corrections: rows.length - items.length };
}

function computeStats(items, since30) {
  const make = (list) => {
    const wins = list.filter((s) => s.result === 'win');
    const losses = list.filter((s) => s.result === 'loss');
    const decided = wins.length + losses.length;
    const sum = (l) => l.reduce((a, s) => a + s.points, 0);
    return {
      total: list.length,
      wins: wins.length,
      losses: losses.length,
      be: list.length - decided,
      win_rate: decided ? Math.round((wins.length / decided) * 1000) / 10 : null,
      net_points: Math.round(sum(list) * 100) / 100,
      avg_win: wins.length ? Math.round((sum(wins) / wins.length) * 10) / 10 : null,
      avg_loss: losses.length ? Math.round((sum(losses) / losses.length) * 10) / 10 : null,
    };
  };
  let streak = 0, streakType = null;
  for (let i = items.length - 1; i >= 0; i--) {
    const r = items[i].result;
    if (r === 'be') continue;
    if (!streakType) streakType = r;
    if (r !== streakType) break;
    streak++;
  }
  return { all: make(items), last30: make(items.filter((s) => s.posted_at >= since30)), streak: streakType ? { type: streakType, count: streak } : null };
}
