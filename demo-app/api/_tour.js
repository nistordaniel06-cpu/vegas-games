// Weekly tournaments and leaderboards (Monday 00:00 UTC to Sunday 23:59 UTC), one document per week (tour/<YYYY-Www>).
//  · Slots: your best single win as a multiple of the stake, from paid spins of at least €0.20 (one entry per account).
//  · Live tables: chips won, the sum of your results at the live roulette and blackjack tables that week.
// Prizes are play credits for the table games, paid once when the week is over (claim). Rules in short: one account
// per player, only paid spins count (no free spins), and a table result counts after the round settles.
import { hiddenNames } from './_extras2.js';
import { Fail, now, getDoc } from './_core.js';
import { update, getDoc as _g } from './_db.js';
import { withTg } from './_tables.js';
import { give } from './_twallet.js';
import { GAMES } from '../js/data.js';

export const PRIZES = [5000, 2500, 1000];                 // Play credits (cents) for places 1, 2, 3 of each board
export const MIN_STAKE = 0.2, TOP = 20;
const DAY = 864e5;
export function weekKey(t = now()) {
  const d = new Date(Math.floor(t / DAY) * DAY), dow = (d.getUTCDay() + 6) % 7;        // Monday = 0
  const mon = new Date(d.getTime() - dow * DAY), thu = new Date(mon.getTime() + 3 * DAY);
  const y = thu.getUTCFullYear(), j1 = Date.UTC(y, 0, 1), wk = Math.floor((thu.getTime() - j1) / (7 * DAY)) + 1;
  return `${y}-W${String(wk).padStart(2, '0')}`;
}
export const weekEnd = (t = now()) => { const d = Math.floor(t / DAY) * DAY, dow = (new Date(d).getUTCDay() + 6) % 7; return d + (7 - dow) * DAY; };
const blank = () => ({ slots: {}, tables: {}, days: {}, paid: {} });
export const dayKey = (t = now()) => new Date(t).toISOString().slice(0, 10);         // UTC day, same clock as the weekly boards
const nm = (name, u) => String(name || u).slice(0, 16);
export async function recordSlot(u, name, stake, win, at = now(), game = null) {
  if (!(stake >= MIN_STAKE) || !(win > 0)) return;
  const m = Math.round(win / stake * 100) / 100, dk = dayKey(at), daily = game && game === dailyGameId(dk);
  await update('tour', weekKey(at), d => {
    let changed = false;
    const c = d.slots[u]; if (!c || m > c.m) { d.slots[u] = { m, name: nm(name, u), win: Math.round(win * 100) / 100, stake, at }; changed = true; }
    if (daily) { const dd = ((d.dslots ||= {})[dk] ||= {}), e = dd[u]; if (!e || m > e.m) { dd[u] = { m, name: nm(name, u), win: Math.round(win * 100) / 100, stake, at }; changed = true; } }   // r36.38 daily tournament
    if (!changed) return { abort: true };   // r36.57: not a new best = nothing to write (no extra round trip, no clash with other players)
  }, { create: blank }).catch(() => {});
}
// ---------- r36.38: the Daily Tournament on the server (real players only) ----------
// One slot a day (UTC), the same rotation through the lobby the app always showed. Score = best single paid win on that
// slot as a multiple of the stake (stake at least €0.20). Prizes for places 1-3 are Bonus set by the owner (0 = no prize).
const dayNo = d => Math.floor(Date.parse(d + 'T00:00:00Z') / DAY);
export const dailyGameId = (d = dayKey()) => { const n = GAMES.length; return GAMES[((dayNo(d) % n) + n) % n].id; };
const dayAt = d => Date.parse(d + 'T12:00:00Z');
async function dayBoard(d) { const doc = (await _g('tour', weekKey(dayAt(d))))?.data; return { list: board(doc?.dslots?.[d] || {}, 'm'), paid: doc?.dpaid?.[d] || {} }; }
export async function dailyState(u, prizes = [0, 0, 0]) {
  const today = dayKey(), yest = dayKey(now() - DAY), [t, y, H] = await Promise.all([dayBoard(today), dayBoard(yest), hiddenNames()]);
  const i = u ? t.list.findIndex(r => r.u === u) : -1, j = u ? y.list.findIndex(r => r.u === u) : -1;
  const prize = j >= 0 && j < 3 ? Math.max(0, Number(prizes[j]) || 0) : 0;
  return { day: today, game: dailyGameId(today), endsAt: Math.floor(now() / DAY) * DAY + DAY, minStake: MIN_STAKE, prizes, count: t.list.length,
    top: t.list.slice(0, TOP).map((r, k) => pubRow(r, k, u, 'm', H)), me: i >= 0 ? { rank: i + 1, m: t.list[i].m, ...gap(t.list, i, 'm') } : null,
    prev: j >= 0 ? { day: yest, game: dailyGameId(yest), rank: j + 1, m: y.list[j].m, prize, claimed: !!y.paid[u] } : null };
}
/** yesterday's podium prize, once; returns the amount (the caller pays it as Bonus) */
export async function dailyClaim(u, prizes) {
  const yest = dayKey(now() - DAY); let amount = 0, rank = 0;
  const r = await update('tour', weekKey(dayAt(yest)), d => {
    const pd = ((d.dpaid ||= {})[yest] ||= {}); if (pd[u]) return { abort: true };
    const k = board(d.dslots?.[yest] || {}, 'm').findIndex(x => x.u === u); if (k < 0 || k > 2) return { abort: true };
    amount = Math.round(Math.max(0, Number(prizes[k]) || 0) * 100) / 100; rank = k + 1; if (!amount) return { abort: true };
    pd[u] = { at: now(), amount, rank };
  });
  if (!amount || r.abort || r.missing) throw new Fail('There is no prize to collect.', 409);
  return { amount, rank, day: yest };
}
export async function recordTable(rows, names = {}, at = now()) {
  const net = {}; for (const r of rows) net[r.u] = (net[r.u] || 0) + r.net;
  if (!Object.keys(net).length) return;
  await update('tour', weekKey(at), d => { d.days = d.days || {}; const dk = dayKey(at), dd = d.days[dk] = d.days[dk] || {}; for (const [u, n] of Object.entries(net)) { const e = dd[u] || { net: 0 }; dd[u] = { net: e.net + n, name: names[u] ? nm(names[u], u) : (e.name || nm(null, u)) }; const c = d.tables[u] || { net: 0 }; d.tables[u] = { net: c.net + n, name: names[u] ? nm(names[u], u) : (c.name || nm(null, u)) }; } }, { create: blank }).catch(() => {});
}
const board = (m, key) => Object.entries(m).map(([u, v]) => ({ u, ...v })).sort((a, b) => b[key] - a[key]);
const pubRow = (r, i, me, key, H = {}) => ({ rank: i + 1, name: H[r.u] || r.name, [key]: r[key], me: r.u === me });
// r37.19 what separates me from the next place and from the podium (never the other player's name)
const gap = (list, i, key) => { if (i < 0) return null; const up = k => k >= 0 && k < i ? { rank: k + 1, need: Math.round((list[k][key] - list[i][key]) * 100) / 100, at: list[k][key] } : null; return { next: up(i - 1), podium: i > 3 ? up(2) : null }; };
export async function state(u) {
  const H = await hiddenNames(), wk = weekKey(), d = (await _g('tour', wk))?.data || blank();
  const sl = board(d.slots, 'm'), tb = board(d.tables, 'net').filter(r => r.net > 0);
  // the previous week: my place and whether the prize is still waiting
  const pw = weekKey(now() - 7 * DAY), p = (await _g('tour', pw))?.data;
  let prev = null;
  if (p) {
    const place = (list, key) => { const i = list.findIndex(r => r.u === u); return i >= 0 && i < PRIZES.length ? { place: i + 1, prize: PRIZES[i] } : null; };
    const a = place(board(p.slots, 'm'), 'm'), b = place(board(p.tables, 'net').filter(r => r.net > 0), 'net');
    const claimed = !!p.paid[u];
    prev = { week: pw, slots: a, tables: b, claimed, due: claimed ? 0 : (a?.prize || 0) + (b?.prize || 0) };
  }
  const idx = (list) => list.findIndex(r => r.u === u);
  const dl = board(d.days?.[dayKey()] || {}, 'net').filter(r => r.net > 0);
  const daily = { day: dayKey(), endsAt: Math.floor(now() / DAY) * DAY + DAY, top: dl.slice(0, 10).map((r, i) => pubRow(r, i, u, 'net', H)), me: idx(dl) >= 0 ? { rank: idx(dl) + 1, net: dl[idx(dl)].net } : null };
  return { daily, week: wk, endsAt: weekEnd(), prizes: PRIZES, minStake: MIN_STAKE,
    slots: { top: sl.slice(0, TOP).map((r, i) => pubRow(r, i, u, 'm', H)), me: idx(sl) >= 0 ? { rank: idx(sl) + 1, m: sl[idx(sl)].m, ...gap(sl, idx(sl), 'm') } : null, last: sl.length ? sl[Math.min(TOP, sl.length) - 1].m : 0, count: sl.length },
    tables: { top: tb.slice(0, TOP).map((r, i) => pubRow(r, i, u, 'net', H)), me: idx(tb) >= 0 ? { rank: idx(tb) + 1, net: tb[idx(tb)].net, ...gap(tb, idx(tb), 'net') } : null, count: tb.length }, prev };
}
export async function claim(u) {
  const pw = weekKey(now() - 7 * DAY); let due = 0;
  const r = await update('tour', pw, d => {
    if (d.paid[u]) return { abort: true };
    const a = board(d.slots, 'm').findIndex(x => x.u === u), b = board(d.tables, 'net').filter(x => x.net > 0).findIndex(x => x.u === u);
    due = (a >= 0 && a < PRIZES.length ? PRIZES[a] : 0) + (b >= 0 && b < PRIZES.length ? PRIZES[b] : 0);
    if (!due) return { abort: true };
    d.paid[u] = { at: now(), c: due };
  });
  if (!due || r.abort || r.missing) throw new Fail('There is no prize to claim.', 409, { code: 'none' });
  await withTg(u, (g, a) => { give(a, due, 0); });        // r36.14: into the account (play Cash, not withdrawable)
  return { claimed: due };
}
