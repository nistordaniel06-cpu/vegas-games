// r36 promotions: event tournaments set up by the admin, daily surprise drops on chosen slots, the most played games,
// and the activity-linked extra wheel spin. Everything is decided and paid by the server; prizes are play money
// (Bonus on the account for slots, play credits for the tables), never shown as a return figure to players.
import { hiddenNames } from './_extras2.js';
import { Fail, now, rand, getDoc, events, round2 } from './_core.js';
import { call, update } from './_db.js';

const DAY = 864e5;
export const dayKey = (t = now()) => new Date(t).toISOString().slice(0, 10);
const nm = (n, u) => String(n || u).slice(0, 16);
const mask = n => { const s = String(n || ''); if (/^Player \d{4}$/.test(s)) return s; return s.length <= 2 ? s[0] + '*' : s.slice(0, 2) + '***' + s.slice(-1); };

// ---------------- event tournaments ----------------
// settings.events: [{ id, name, desc, kind: 'slots'|'tables', games: [slot ids | table games], metric: 'mult'|'net'|'win',
//   start, end (ms), prizes: [€ for place 1, 2, …], minStake (€), on }]
export const METRICS = { mult: 'Best single win (× stake)', win: 'Total winnings', net: 'Net result' };
export function cleanEvents(v, gameIds, tableGames) {
  const list = (Array.isArray(v) ? v : []).map(e => {
    const kind = e.kind === 'tables' ? 'tables' : 'slots', all = kind === 'slots' ? gameIds : tableGames;
    const games = (Array.isArray(e.games) ? e.games : String(e.games || '').split(/[,\s]+/)).map(String).filter(x => all.includes(x));
    const start = Number(new Date(e.start)), end = Number(new Date(e.end));
    if (!String(e.name || '').trim()) throw new Fail('Every tournament needs a name.', 400);
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) throw new Fail(`“${e.name}”: the end must be after the start.`, 400);
    if (end - start > 31 * DAY) throw new Fail(`“${e.name}”: at most 31 days.`, 400);
    if (!games.length) throw new Fail(`“${e.name}”: choose at least one ${kind === 'slots' ? 'slot' : 'table game'}.`, 400);
    const prizes = (Array.isArray(e.prizes) ? e.prizes : String(e.prizes || '').split(/[,\s]+/)).map(Number).filter(x => Number.isFinite(x) && x > 0).slice(0, 20).map(x => Math.round(x * 100) / 100);
    if (!prizes.length) throw new Fail(`“${e.name}”: give at least one prize.`, 400);
    if (prizes.reduce((t, x) => t + x, 0) > 1_000_000) throw new Fail(`“${e.name}”: the prize fund is too large.`, 400);
    const metric = METRICS[e.metric] ? e.metric : kind === 'slots' ? 'mult' : 'net';
    return { id: String(e.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 12) || Math.random().toString(36).slice(2, 10), name: String(e.name).trim().slice(0, 40), desc: String(e.desc || '').slice(0, 300),
      kind, games, metric, start, end, prizes, minStake: Math.max(0.1, Math.min(100, Number(e.minStake) || 0.2)), on: e.on !== false };
  });
  if (list.length > 30) throw new Fail('At most 30 tournaments: remove some old ones first.', 400);
  if (new Set(list.map(e => e.id)).size !== list.length) throw new Fail('Two tournaments have the same id.', 400);
  return list;
}
const live = (e, t = now()) => e.on !== false && t >= e.start && t < e.end;
// one score per player and event: mult = best multiple, win = total won, net = total net
async function score(e, u, name, v) {
  await update('evs', e.id, d => {
    d.s ||= {}; const c = d.s[u] || { v: e.metric === 'mult' ? 0 : 0, n: 0 };
    c.n++; c.name = nm(name, u); c.at = now();
    if (e.metric === 'mult') { if (v > c.v) c.v = v; } else c.v = round2(c.v + v);
    d.s[u] = c;
  }, { create: () => ({ s: {}, paid: {} }) }).catch(() => {});
}
export async function recordEventSlot(s, u, name, game, stake, win) {
  for (const e of (s.events || []).filter(x => x.kind === 'slots' && live(x) && x.games.includes(game))) {
    if (stake < e.minStake) continue;
    const v = e.metric === 'mult' ? Math.round(win / stake * 100) / 100 : e.metric === 'win' ? win : win - stake;
    if (e.metric === 'mult' && !(win > 0)) continue;
    await score(e, u, name, v);
  }
}
// rows: [{ u, net, stake, back, game }] from the live tables (cents)
export async function recordEventTables(s, rows, names) {
  for (const e of (s.events || []).filter(x => x.kind === 'tables' && live(x))) {
    for (const r of rows.filter(x => e.games.includes(x.game))) {
      if (r.stake / 100 < e.minStake) continue;
      const v = e.metric === 'mult' ? (r.back > 0 ? Math.round(r.back / r.stake * 100) / 100 : 0) : e.metric === 'win' ? r.back / 100 : r.net / 100;
      if (e.metric === 'mult' && !v) continue;
      await score(e, r.u, names[r.u], v);
    }
  }
}
const board = d => Object.entries(d?.s || {}).map(([u, x]) => ({ u, ...x })).filter(x => x.v > 0 || x.n > 0).sort((a, b) => b.v - a.v || a.at - b.at);
export async function eventsState(s, u) {
  const t = now(), list = (s.events || []).filter(e => e.on !== false && e.end > t - 14 * DAY).sort((a, b) => a.start - b.start);
  const H = await hiddenNames(); return Promise.all(list.map(async e => {
    const d = (await getDoc('evs', e.id))?.data, b = board(d).filter(x => e.metric !== 'net' || x.v > 0), i = b.findIndex(x => x.u === u);
    const status = t < e.start ? 'upcoming' : t < e.end ? 'live' : 'ended';
    const due = status === 'ended' && i >= 0 && i < e.prizes.length && !d?.paid?.[u] ? e.prizes[i] : 0;
    return { id: e.id, name: e.name, desc: e.desc, kind: e.kind, games: e.games, metric: e.metric, start: e.start, end: e.end, prizes: e.prizes, minStake: e.minStake, status, players: b.length,
      top: b.slice(0, 10).map((x, k) => ({ rank: k + 1, name: H[x.u] || x.name, v: x.v, me: x.u === u })), me: i >= 0 ? { rank: i + 1, v: b[i].v } : null, due, claimed: !!d?.paid?.[u] };
  }));
}
export async function eventClaim(s, u, id, payBonus) {
  const e = (s.events || []).find(x => x.id === id); if (!e || now() < e.end) throw new Fail('This tournament has not ended yet.', 409);
  let prize = 0;
  await update('evs', e.id, d => {
    d.paid ||= {}; if (d.paid[u]) return { abort: true };
    const b = board(d).filter(x => e.metric !== 'net' || x.v > 0), i = b.findIndex(x => x.u === u);
    prize = i >= 0 && i < e.prizes.length ? e.prizes[i] : 0; if (!prize) return { abort: true };
    d.paid[u] = { at: now(), prize, rank: i + 1 };
  });
  if (!prize) throw new Fail('There is no prize to claim.', 409, { code: 'none' });
  await payBonus(u, prize, `Tournament “${e.name}”`);                            // r36.14: table tournaments pay into the account too
  await events([{ kind: 'bonus', username: u, amount: prize, meta: { why: 'Tournament prize', event: e.id, wallet: 'bonus' } }]);
  return { prize, wallet: 'bonus' };
}

// ---------------- daily surprise drops ----------------
// settings.drops: { on, games: [ids], pool (€ per day), chance (1 in N paid spins), prizes: [€ …], minStake }
export const DROP_DEFAULT = { on: false, games: [], pool: 200, chance: 150, prizes: [0.5, 1, 2, 5, 10, 25], minStake: 0.2 };
export function cleanDrops(v, gameIds) {
  const games = (Array.isArray(v?.games) ? v.games : String(v?.games || '').split(/[,\s]+/)).map(String).filter(x => gameIds.includes(x));
  const prizes = (Array.isArray(v?.prizes) ? v.prizes : String(v?.prizes || '').split(/[,\s]+/)).map(Number).filter(x => Number.isFinite(x) && x > 0 && x <= 1000).slice(0, 10);
  const pool = Number(v?.pool), chance = Math.round(Number(v?.chance));
  if (!(pool >= 1 && pool <= 100000)) throw new Fail('Daily pool: between €1 and €100,000.', 400);
  if (!(chance >= 10 && chance <= 100000)) throw new Fail('Chance: one drop in 10 to 100,000 paid spins.', 400);
  if (!prizes.length) throw new Fail('Give at least one prize amount.', 400);
  if (v?.on && !games.length) throw new Fail('Choose at least one slot for the drops.', 400);
  return { on: !!v?.on, games, pool, chance, prizes, minStake: Math.max(0.1, Math.min(100, Number(v?.minStake) || 0.2)) };
}
// one paid spin: maybe a drop, taken from what is left of today's pool (the pool doc moves first, then the account)
export async function tryDrop(s, u, name, game, stake, payBonus) {
  const D = { ...DROP_DEFAULT, ...(s.drops || {}) };
  if (!D.on || !D.games.includes(game) || stake < D.minStake || rand() >= 1 / D.chance) return null;
  const want = D.prizes[Math.floor(rand() * D.prizes.length)];
  let amount = 0;
  await update('drops', dayKey(), d => {
    const left = round2(D.pool - (d.paid || 0)); if (left <= 0) return { abort: true };
    amount = Math.min(want, left); d.paid = round2((d.paid || 0) + amount); d.n = (d.n || 0) + 1;
    d.log = [{ name: mask(name || u), amount, game, at: now() }, ...(d.log || [])].slice(0, 20);
  }, { create: () => ({ paid: 0, n: 0, log: [] }) }).catch(() => { amount = 0; });
  if (!amount) return null;
  await payBonus(u, amount, 'Daily Drop');
  await events([{ kind: 'drop', username: u, game, amount, meta: { day: dayKey() } }]);
  return { amount };
}
export async function dropsState(s) {
  const D = { ...DROP_DEFAULT, ...(s.drops || {}) }; if (!D.on) return { on: false };
  const d = (await getDoc('drops', dayKey()))?.data || {};
  return { on: true, games: D.games, pool: D.pool, left: Math.max(0, round2(D.pool - (d.paid || 0))), n: d.n || 0, prizes: D.prizes, minStake: D.minStake, log: (d.log || []).slice(0, 8), endsAt: Math.floor(now() / DAY) * DAY + DAY };
}

// ---------------- most played (cached 5 min) ----------------
let pop = { at: 0, v: null };
export async function popular() {
  if (pop.v && now() - pop.at < (pop.v.week.length >= 4 ? 300000 : 60000)) return pop.v;   // r36.39: an empty week is checked again after a minute
  try {
    const [wk, td] = await Promise.all([call('report', { from: new Date(now() - 7 * DAY).toISOString() }), call('report', { from: new Date(new Date(now()).setUTCHours(0, 0, 0, 0)).toISOString() })]);
    const today = Object.fromEntries((td.games || []).map(g => [g.game, g.players || 0]));
    pop = { at: now(), v: { week: (wk.games || []).filter(g => g.spins > 0).sort((a, b) => b.spins - a.spins).slice(0, 12).map(g => g.game), today } };
  } catch { pop = { at: now(), v: { week: [], today: {} } }; }
  return pop.v;
}
