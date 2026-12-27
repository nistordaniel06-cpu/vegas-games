// Live multiplayer tables: European roulette and Blackjack, many players on the same table and the same round.
// One document per table (mpt/<id>). The server decides every result (secure RNG), keeps the shoe and the ball
// number hidden until they are public, and moves play credits with the same atomic write as the poker tables:
// the table document and the wallets change together (put_many), and every wallet movement carries a unique id
// that is applied once, so a double tap, a retry or two tabs can never charge or pay twice.
// The table advances when someone calls the API (a bet, an action, or the ~1 s refresh of every open client):
// closing bets, spinning, settling, dealing, dealer play, timeouts and the next round are applied then.
import { afterAnswer, seatKey, pubLog, Fail, now, randHex, rand, events, getDoc, settings, note } from './_core.js';
import { call, Conflict, apart, update } from './_db.js';
import { decks, shuffle, bjValue, tenValue, isNatural, betInfo, rlSettle, RL, BJ, RED } from '../js/tables/core.js';
import { rint, tgOf } from './_tables.js';
import { take, poolIn, poolPay, balC } from './_twallet.js';
import { recordTable } from './_tour.js';
import { GAMES2, AWAY_MS, here } from './_mp2.js';
import { drawStrikes, rlSettleStrike, pairSide, p3Side, behindBack } from '../js/tables/core2.js';

// ---------- tables (admin control comes with the Admin update) ----------
export const LIVE = {
  roulette: [
    { id: 'rl1', game: 'roulette', name: 'Vegas Roulette', min: 100, maxTotal: 50000, betSec: 25 },
    { id: 'rl2', game: 'roulette', name: 'High Stakes Roulette', min: 1000, maxTotal: 500000, betSec: 25 },
    { id: 'rl3', game: 'roulette', name: 'Speed Roulette', min: 100, maxTotal: 50000, betSec: 12, spinMs: 5000, resMs: 3000, speed: 'speed' },
    { id: 'rl4', game: 'roulette', name: 'Auto Roulette', min: 100, maxTotal: 50000, betSec: 10, spinMs: 4000, resMs: 2500, speed: 'auto' },
    { id: 'rl5', game: 'roulette', name: 'Vegas Strike Roulette', min: 100, maxTotal: 50000, betSec: 20, strike: true }
  ],
  blackjack: [
    { id: 'bj1', game: 'blackjack', name: 'Vegas 21', min: 100, max: 50000, betSec: 15, turnSec: 15, seats: 9 },   // r36.66: 9 seats (was 7)
    { id: 'bj2', game: 'blackjack', name: 'High Stakes 21', min: 1000, max: 500000, betSec: 15, turnSec: 15, seats: 9 },
    { id: 'bu1', game: 'bju', name: 'Vegas 21 Unlimited', min: 100, max: 50000, betSec: 15, turnSec: 10 }
  ],
  baccarat: [
    { id: 'ba1', game: 'baccarat', name: 'Vegas Baccarat', min: 100, max: 100000, betSec: 15 },
    { id: 'ba2', game: 'baccarat', name: 'Baccarat No Commission', min: 100, max: 100000, betSec: 15, nc: true },
    { id: 'ba3', game: 'baccarat', name: 'Lightning Baccarat', min: 100, max: 50000, betSec: 15, lightning: true }   // r36.57
  ],
  holdem: [{ id: 'ch1', game: 'holdem', name: "Casino Hold'em", min: 100, max: 25000, betSec: 15 }],
  wheel: [{ id: 'wh1', game: 'wheel', name: 'Vegas Wheel Live', min: 100, max: 50000, betSec: 15 }]
};
const BASE_TABLES = () => [...LIVE.roulette, ...LIVE.blackjack, ...LIVE.baccarat, ...LIVE.holdem, ...LIVE.wheel];
// the route each table opens in the player app (#/table/<route>?live=<id>)
export const ROUTE = { roulette: 'roulette', blackjack: 'blackjack', bju: 'blackjack', baccarat: 'baccarat', holdem: 'holdem', wheel: 'wheel' };
export const famOf = game => game === 'bju' ? 'blackjack' : game;   // r37.15: the game a live table belongs to, for hiding it
export const cfgOf = id => BASE_TABLES().find(t => t.id === id);
// admin overrides (cfg/live): { <id>: { on, min, max } } — cached 5 s; a closed table refuses new bets and seats
let lc = { at: 0, v: {} };
export const dropLive = () => { lc = { at: 0, v: {} }; };
export async function liveOverrides() { if (now() - lc.at > 5000) { lc = { at: now(), v: (await getDoc('cfg', 'live'))?.data || {} }; } return lc.v; }
// private tables: pv + 5 characters, created by a player and shared by code; the table document keeps its own config
export const PV_TTL = 12 * 36e5, PV_STAKES = { low: [100, 50000, 500000], high: [1000, 500000, 5000000] };
const PV_ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
export const isPv = id => /^pv[a-z0-9]{5}$/.test(String(id));
async function pvCfg(id) {
  const T = (await getDoc('mpt', id))?.data; if (!T?.cfg?.private) return null;
  if (now() - T.cfg.createdAt > PV_TTL) return null;
  const h = (await liveOverrides())._hide || [];   // r37.15: hidden with its game, or with the whole live casino
  return { ...T.cfg, on: !h.includes('all') && !h.includes(famOf(T.cfg.game)) };
}
// r37.24 timetable of a table, Romanian time: [{ d: [0…6] (0 = Monday), f: minutes, t: minutes, m: 'open' | 'closed', min, max }]. A stretch may
// pass midnight; it belongs to the day on which it begins. The first one that fits now counts.
const roNow = (at = now()) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(at).map(x => [x.type, x.value])); return { d: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday), m: +p.hour * 60 + +p.minute }; };
export function schedNow(L, at) { if (!L?.length) return null; const { d, m } = roNow(at), y = (d + 6) % 7; return L.find(r => r.f < r.t ? r.d.includes(d) && m >= r.f && m < r.t : r.d.includes(d) && m >= r.f || r.d.includes(y) && m < r.t) || null; }
export function cleanSched(id, L) {
  if (!cfgOf(id)) throw new Fail('Unknown table.', 404); if (!Array.isArray(L) || L.length > 6) throw new Fail('At most 6 stretches for one table.');
  return L.map(r => { const d = [...new Set((r.d || []).map(Number))].filter(x => x >= 0 && x <= 6).sort(), f = Math.round(Number(r.f)), t = Math.round(Number(r.t)), m = r.m === 'closed' ? 'closed' : 'open', o = { d, f, t, m }; if (!d.length) throw new Fail('Choose at least one day.'); if (!(f >= 0 && f < 1440 && t >= 0 && t < 1440) || f === t) throw new Fail('Choose two different hours.');
    if (m === 'open') { const min = Math.round(Number(r.min) || 0), max = Math.round(Number(r.max) || 0); if (min) { if (min < 100 || min % 100) throw new Fail('Limits are whole euros.'); o.min = min; } if (max) { if (max < 100 || max % 100 || max > 5_000_000) throw new Fail('Limits are whole euros.'); o.max = max; } if (min && max && max < min) throw new Fail('The maximum must be at least the minimum.'); } return o; });
}
export async function effCfg(id) {
  if (isPv(id)) return pvCfg(id);
  const b = cfgOf(id); if (!b) return null; const all = await liveOverrides(), o = all[id] || {}, h = all._hide || [];
  const own = o.on !== false, c = { ...b, own, on: own && !h.includes('all') && !h.includes(famOf(b.game)) }, lim = x => { if (x.min >= 100) c.min = x.min; if (x.max >= 100) { if (b.game === 'roulette') c.maxTotal = x.max; else c.max = x.max; } }; lim(o);
  const r = schedNow(all._sched?.[id]); if (r) { c.sched = r; c.on = r.m === 'open' && !h.includes('all') && !h.includes(famOf(b.game)); if (r.m === 'open') lim(r); }   // r37.24 the table's timetable is stronger than its switch
  return c;
}
/** r37.21 for Admin → Risk now: the open round of every live table with bets in it */
export async function riskTables() {
  const K = await import('./_risk.js'); return Promise.all(BASE_TABLES().map(async b => { const T = (await getDoc('mpt', b.id))?.data, c = await effCfg(b.id); if (T) T.cfg = c; const R = T?.round, on = R && now() < (R.end || 0) + 20000, r = on ? K.tableRisk(b.game, T) : null; return { id: b.id, name: b.name, game: famOf(b.game), phase: on ? R.phase : null, players: r ? Object.keys(R.bets || {}).length : 0, ...(r || { staked: 0, pay: 0, on: '' }) }; }));
}
export async function adminLive() {
  const ov = await liveOverrides();
  return Promise.all(BASE_TABLES().map(async b => {
    const c = await effCfg(b.id), T = (await getDoc('mpt', b.id))?.data, at = now();
    // r36.68 for the admin's live view: what is staked in the round that is open now (cents), the seats and the time left
    const R0 = T?.round, R = R0 && at < (R0.end || 0) + 20000 ? R0 : null,   // a round nobody is watching any more is not "now"
      sum = v => typeof v === 'number' ? v : Array.isArray(v) ? v.reduce((t, x) => t + (Number(x?.c ?? x?.bet) || 0), 0) : v && typeof v === 'object' ? Object.values(v).reduce((t, x) => t + (Number(x) || 0), 0) : 0;
    const staked = !R ? 0 : (R.hands && Object.keys(R.hands).length ? Object.values(R.hands).reduce((t, hs) => t + sum(hs), 0) : Object.values(R.bets || {}).reduce((t, v) => t + sum(v), 0))
      + Object.values(R.side || {}).reduce((t, v) => t + sum(v), 0) + sum(R.ins || {}) + Object.values(R.behind || {}).reduce((t, v) => t + (Number(v?.c) || 0), 0);
    return { staked, bettors: R ? Object.keys(R.hands && Object.keys(R.hands).length ? R.hands : R.bets || {}).length : 0, seats: b.game === 'blackjack' ? (T?.seats?.length || c.seats || null) : null, left: R && R.end > at ? R.end - at : 0, roundId: R?.id || null,
      chat: (T?.chat || []).slice(-20).map(m => ({ id: m.id, at: m.at, u: m.u, name: m.name, t: m.t, del: !!m.del })),
      id: b.id, game: b.game, name: b.name, on: c.own, hid: c.own && !c.on && !c.sched, open: c.on, sched: ov._sched?.[b.id] || [], ruleNow: c.sched || null, base: { min: ov[b.id]?.min || b.min, max: ov[b.id]?.max || (b.game === 'roulette' ? b.maxTotal : b.max) }, min: c.min, max: b.game === 'roulette' ? c.maxTotal : c.max, round: T?.lastNo || 0, phase: T?.round?.phase || null,
      players: !T ? [] : b.game !== 'blackjack' ? Object.entries(T.players || {}).filter(([, p]) => here(p, at)).map(([u]) => u) : T.seats.filter((x, i) => x && !(seatOff(x, at) && !T.round?.hands?.[i])).map(x => x.u),
      // r37.18 for the admin: seat, last sign of life and stake of each player
      who: !T ? [] : b.game === 'blackjack' ? T.seats.map((x, i) => x && { u: x.u, seat: i + 1, ago: at - (x.seen || 0), bet: R0?.bets?.[i] || 0 }).filter(Boolean) : Object.entries(T.players || {}).filter(([x, p]) => here(p, at) || R0?.bets?.[x]).map(([x, p]) => ({ u: x, ago: at - (p.seen || 0), bet: sum(R0?.bets?.[x] || 0) })) };
  }));
}
export function cleanLive(v) {
  const out = {};
  for (const b of BASE_TABLES()) {
    const x = v?.[b.id]; if (!x) continue;
    const min = Math.round(Number(x.min)), max = Math.round(Number(x.max));
    if (!(min >= 100 && min % 100 === 0) || !(max >= min && max % 100 === 0 && max <= 5_000_000)) throw new Fail(`Limits for ${b.name}: whole euros, max at least the min.`, 400);
    out[b.id] = { on: x.on !== false, min, max };
  }
  return out;
}
export const SPIN_MS = 7000, RL_RESULT_MS = 6000, BJ_RESULT_MS = 8000, CLOSE_GRACE = 400, FIRST_BET_MIN_MS = 8000, SEAT_MS = 30000, BACK_MS = 8000, LOG = 12, HIST = 30;
const REACTIONS = ['👍', '👏', '🔥', '😮', '😂', '🍀'];
const pushHist = (g, row) => { g.hist = [row, ...(g.hist || [])].slice(0, HIST); };

// ---------- blank tables ----------
const newRlRound = (T, at) => ({ no: (T.lastNo = (T.lastNo || 0) + 1), id: 'RL-' + randHex(4).toUpperCase(), phase: 'bet', end: at + T.cfg.betSec * 1000, bets: {}, n: null, results: {} });
const blank = cfg => GAMES2[cfg.game] ? GAMES2[cfg.game].blank(cfg) : cfg.game === 'roulette'
  ? { id: cfg.id, cfg, rev: 1, lastNo: 0, round: null, hist: [], players: {}, log: [] }
  : { id: cfg.id, cfg, rev: 1, lastNo: 0, round: null, shoe: null, seats: Array(cfg.seats).fill(null), log: [] };
const say = (T, p) => { T.log = [...T.log, { at: now(), ...p }].slice(-LOG); };

// ================= Roulette =================
function rlTick(T, at, o) {
  if (!T.round) { T.round = newRlRound(T, at); o.changed = true; }
  for (let guard = 0; guard < 4; guard++) {
    const R = T.round;
    if (R.phase === 'bet' && at >= R.end) {
      if (!Object.keys(R.bets).length) { R.end = at + T.cfg.betSec * 1000; o.changed = true; break; }       // nobody bet: wait for the first chip
      R.n = rint(37); if (T.cfg.strike) R.strikes = drawStrikes(rand);
      R.phase = 'spin'; R.end = at + (T.cfg.spinMs || SPIN_MS); o.changed = true; break;
    } else if (R.phase === 'spin' && at >= R.end) {
      for (const [u, bets] of Object.entries(R.bets)) {
        const staked = bets.reduce((t, b) => t + b.c, 0), r = T.cfg.strike ? rlSettleStrike(bets, R.n, R.strikes || []) : rlSettle(bets, R.n);
        R.results[u] = { staked, back: r.back, lines: r.lines };
        if (r.back > 0) o.pay.push({ u, c: r.back, tid: `RP-${R.id}-${u}`, why: 'roulette' });
        o.hist.push({ u, row: { game: 'roulette', id: R.id, at, stake: staked, back: r.back, net: r.back - staked, detail: { n: R.n, live: T.id } } });
        o.ev.push({ kind: 'table', username: u, game: 'roulette', stake: staked / 100, win: r.back / 100, meta: { round: R.id, table: T.id, n: R.n, wallet: 'account', live: true } });
      }
      T.hist = [R.n, ...(T.hist || [])].slice(0, 100); R.phase = 'result'; R.end = at + (T.cfg.resMs || RL_RESULT_MS); o.changed = true; break;
    } else if (R.phase === 'result' && at >= R.end) {
      T.round = newRlRound(T, at); o.changed = true;
      for (const u of Object.keys(T.players)) if (!here(T.players[u], at)) delete T.players[u];
    } else break;
  }
}
function rlView(T, u, at) {
  const R = T.round, mine = R.bets[u] || [], pub = R.phase !== 'bet';
  const totals = Object.entries(R.bets).map(([x, bets]) => ({ x, t: bets.reduce((a, b) => a + b.c, 0) }));
  const names = Object.fromEntries(Object.entries(T.players).map(([x, p]) => [x, p]));
  const players = Object.entries(T.players).filter(([x, p]) => here(p, at) || (!p.gone && R.bets[x])).slice(0, 40)
    .map(([x, p]) => ({ x, name: p.name, av: p.av, pic: p.pic, bet: totals.find(t => t.x === x)?.t || 0, me: x === u, back: R.phase === 'result' ? (R.results[x]?.back ?? null) : null }));
  // r36.12: the other players' chips on the table, as [bet key, player index, cents] (the index points into players)
  const others = [];
  players.forEach((pl, i) => { if (pl.me) return; for (const b of R.bets[pl.x] || []) if (others.length < 400) others.push([b.k, i, b.c]); });
  players.forEach(pl => delete pl.x);
  const res = R.phase === 'result' ? R.results[u] || null : null;
  return { game: 'roulette', on: T.cfg.on !== false, id: T.id, name: T.cfg.name, min: T.cfg.min, maxTotal: T.cfg.maxTotal, rev: T.rev, round: R.no, roundId: R.id, phase: R.phase,
    left: Math.max(0, R.end - at), phaseMs: R.phase === 'bet' ? T.cfg.betSec * 1000 : R.phase === 'spin' ? (T.cfg.spinMs || SPIN_MS) : (T.cfg.resMs || RL_RESULT_MS), n: pub ? R.n : null,
    spinElapsed: R.phase === 'spin' ? (T.cfg.spinMs || SPIN_MS) - Math.max(0, R.end - at) : 0, hist: (T.hist || []).slice(0, 20), stats: rlStats(T.hist || []), players, count: players.length, others,
    speed: T.cfg.speed || 'normal', strike: !!T.cfg.strike, strikes: pub && T.cfg.strike ? R.strikes || [] : null,
    mine: mine.map(b => ({ k: b.k, c: b.c })), staked: mine.reduce((t, b) => t + b.c, 0), result: res, log: pubLog(T.log.slice(-8)), names: undefined };
}
// table statistics over the last 100 spins (no prediction: every spin is independent, as the rules say)
export function rlStats(h) {
  const n = h.length; if (!n) return null;
  const cnt = Array(37).fill(0); h.forEach(x => cnt[x]++);
  const by = [...cnt.keys()].sort((a, b) => cnt[b] - cnt[a] || a - b), red = h.filter(x => RED.has(x)).length, zero = cnt[0];
  return { n, hot: by.slice(0, 5).map(x => [x, cnt[x]]), cold: by.slice(-5).reverse().map(x => [x, cnt[x]]), red, black: n - red - zero, zero,
    even: h.filter(x => x && x % 2 === 0).length, odd: h.filter(x => x % 2 === 1).length, low: h.filter(x => x >= 1 && x <= 18).length, high: h.filter(x => x >= 19).length };
}
export async function rlBet(u, prof, id, b) {
  const rid = String(b.rid || randHex(6)).replace(/[^a-z0-9-]/gi, '').slice(0, 24);
  const r = await mutate(id, 'roulette', (T, at) => {
    const R = T.round; if (R.phase !== 'bet' || at >= R.end - CLOSE_GRACE) throw new Fail('Bets are closed for this spin.', 409, { code: 'closed_bets' });
    const m = new Map();
    for (const x of Array.isArray(b.bets) ? b.bets.slice(0, 200) : []) {
      const c = Math.round(Number(x?.c)); if (!betInfo(x?.k) || !Number.isFinite(c) || c < 100 || c % 100) throw new Fail('Bad bet.', 400, { code: 'bad_bet' });
      m.set(x.k, (m.get(x.k) || 0) + c);
    }
    const bets = [...m].map(([k, c]) => ({ k, c })), total = bets.reduce((t, x) => t + x.c, 0), old = (R.bets[u] || []).reduce((t, x) => t + x.c, 0);
    if (total && total < T.cfg.min) throw new Fail(`Minimum total bet €${T.cfg.min / 100}.`, 400, { code: 'limits' });
    if (total > T.cfg.maxTotal) throw new Fail(`Maximum total bet €${T.cfg.maxTotal / 100} per spin.`, 400, { code: 'limits' });
    if (total === old && JSON.stringify(bets) === JSON.stringify(R.bets[u] || [])) return;
    if (total) { R.bets[u] = bets; R.end = Math.max(R.end, Object.keys(R.bets).length === 1 && !old ? at + FIRST_BET_MIN_MS : R.end); } else delete R.bets[u];
    T.players[u] = { ...(T.players[u] || {}), name: prof.name, av: prof.av, pic: prof.pic, seen: at, gone: 0 };
    const d = total - old, out = { changed: true };
    if (d > 0) out.charge = [{ u, c: d, tid: 'RB-' + rid }]; else if (d < 0) out.pay = [{ u, c: -d, tid: 'RR-' + rid, why: 'unbet' }];
    return out;
  });
  return r;
}

// ================= Blackjack =================
const newBjRound = (T, at) => ({ no: (T.lastNo = (T.lastNo || 0) + 1), id: 'BJ-' + randHex(4).toUpperCase(), phase: 'bet', end: at + T.cfg.betSec * 1000, bets: {}, side: {}, sideRes: {}, behind: {}, hands: {}, dealer: [], turn: -1, hi: 0, deadline: 0, turnNo: 0, results: {} });
function draw(T) { return T.shoe.cards.pop(); }
const total = h => bjValue(h.cards).total;
function startShoe(T) { if (!T.shoe || T.shoe.cards.length < BJ.decks * 52 * (1 - BJ.reshuffleAt)) T.shoe = { id: randHex(4), cards: shuffle(decks(BJ.decks), rint) }; }
function bjDeal(T, at, o) {
  const R = T.round, seats = Object.keys(R.bets).map(Number).sort((a, b) => a - b);
  for (const s of seats) R.hands[s] = [{ cards: [], bet: R.bets[s], done: false, doubled: false, split: false }];
  for (let pass = 0; pass < 2; pass++) { for (const s of seats) R.hands[s][0].cards.push(draw(T)); R.dealer.push(draw(T)); }
  const up = R.dealer[0], dNat = isNatural(R.dealer, false);
  for (const s of seats) if (isNatural(R.hands[s][0].cards, false)) R.hands[s][0].done = true;
  // r36: side bets are settled on the first cards (Pair: the seat's two cards; Poker 3: those two + the dealer's up card)
  for (const [sk, sb] of Object.entries(R.side || {})) {
    const s = Number(sk), seat = T.seats[s], h = R.hands[s]?.[0]; if (!seat || !h) continue;
    const pr = sb.pair ? pairSide(h.cards[0], h.cards[1]) : null, p3 = sb.p3 ? p3Side([h.cards[0], h.cards[1], up]) : null;
    const r = { pair: sb.pair ? (pr ? sb.pair * (pr.pays + 1) : 0) : null, p3: sb.p3 ? (p3 ? sb.p3 * (p3.pays + 1) : 0) : null, pk: pr?.kind || null, p3k: p3?.kind || null };
    R.sideRes[s] = r; const back = (r.pair || 0) + (r.p3 || 0);
    if (back) o.pay.push({ u: seat.u, c: back, tid: `BX-${R.id}-${s}`, why: 'side' });
  }
  // Bet Behind on a seat that did not play this round: the stake goes back
  for (const [u, x] of Object.entries(R.behind || {})) if (!R.hands[x.s]) { o.pay.push({ u, c: x.c, tid: `BHR-${R.id}-${u}`, why: 'unbet' }); delete R.behind[u]; }
  // r36.69 insurance: the dealer shows an Ace, so every seat is first asked (INS_MS) whether it insures: half its bet,
  // paid 2:1 if the dealer has Blackjack. The dealer's second card is looked at only after the answers.
  // r36.75: the cards are dealt one by one on the screens (about a third of a second each), so the first clock
  // (insurance or the first player's turn) starts when the last card has landed
  const dealMs = (seats.length * 2 + 2) * 340 + 600;
  if (up[0] === 'A') { R.phase = 'ins'; R.ins = {}; R.insRes = {}; R.end = at + INS_MS + dealMs; return; }
  R.phase = 'play'; R.peeked = up[0] === 'A' || tenValue(up);
  if (R.peeked && dNat) { for (const s of seats) R.hands[s].forEach(h => { h.done = true; }); }
  bjAdvance(T, at, o);
  if (R.phase === 'play' && R.turn >= 0) R.deadline += dealMs;
}
const INS_MS = 10000;
// insurance closes: the dealer looks at the hidden card. Blackjack: insurance gets its stake back plus 2:1 and the round
// ends; no Blackjack: the insurance stakes are lost and the hands are played as usual.
function bjInsEnd(T, at, o) {
  const R = T.round, dNat = isNatural(R.dealer, false);
  for (const [sk, c] of Object.entries(R.ins || {})) {
    const s = Number(sk), seat = T.seats[s]; if (!c) continue;
    R.insRes[s] = dNat ? c * 3 : 0;
    if (dNat && seat) o.pay.push({ u: seat.u, c: c * 3, tid: `BI-${R.id}-${s}`, why: 'insurance' });
  }
  R.phase = 'play'; R.peeked = true;
  if (dNat) for (const hs of Object.values(R.hands)) hs.forEach(h => { h.done = true; });
  bjAdvance(T, at, o);
}
// next seat/hand that still needs a decision; when none is left the dealer plays and the round settles
function bjAdvance(T, at, o) {
  const R = T.round;
  for (const s of Object.keys(R.hands).map(Number).sort((a, b) => a - b)) {
    const hs = R.hands[s];
    for (let i = 0; i < hs.length; i++) {
      const h = hs[i]; if (h.done) continue;
      if (h.cards.length === 1) { h.cards.push(draw(T)); if (h.split && h.cards[0][0] === 'A') { h.done = true; continue; } }
      if (total(h) >= 21) { h.done = true; continue; }
      if (R.turn !== s || R.hi !== i) { R.turn = s; R.hi = i; R.turnNo++; R.deadline = at + T.cfg.turnSec * 1000; }
      return;
    }
  }
  R.turn = -1; bjSettle(T, at, o);
}
function bjSettle(T, at, o) {
  const R = T.round, all = Object.values(R.hands).flat();
  if (all.some(h => !h.surr && total(h) <= 21 && !isNatural(h.cards, h.split)) && !(R.peeked && isNatural(R.dealer, false))) while (bjValue(R.dealer).total < 17) R.dealer.push(draw(T));
  const d = bjValue(R.dealer).total, dNat = isNatural(R.dealer, false);
  for (const [sk, hs] of Object.entries(R.hands)) {
    const s = Number(sk), seat = T.seats[s]; let back = 0, staked = 0;
    for (const h of hs) {
      const t = total(h), nat = isNatural(h.cards, h.split); let res, ret;
      if (h.surr) { res = 'surrender'; ret = h.bet / 2; } else if (t > 21) { res = 'bust'; ret = 0; } else if (nat && !dNat) { res = 'blackjack'; ret = h.bet * 5 / 2; } else if (dNat && !nat) { res = 'lose'; ret = 0; }
      else if (nat && dNat) { res = 'push'; ret = h.bet; } else if (d > 21 || t > d) { res = 'win'; ret = h.bet * 2; } else if (t === d) { res = 'push'; ret = h.bet; } else { res = 'lose'; ret = 0; }
      h.res = res; h.back = ret; h.done = true; back += ret; staked += h.bet;
    }
    R.results[s] = { back, staked };
    if (!seat) continue;
    if (back > 0) o.pay.push({ u: seat.u, c: back, tid: `BP-${R.id}-${s}`, why: 'blackjack' });
    const sb = R.side?.[s] || {}, sr = R.sideRes?.[s] || {}, iStake = R.ins?.[s] || 0, iBack = R.insRes?.[s] || 0, sStake = (sb.pair || 0) + (sb.p3 || 0) + iStake, sBack = (sr.pair || 0) + (sr.p3 || 0) + iBack;
    o.hist.push({ u: seat.u, row: { game: 'blackjack', id: R.id, at, stake: staked + sStake, back: back + sBack, net: back + sBack - staked - sStake, detail: { dealer: R.dealer, hands: hs.map(h => ({ cards: h.cards, bet: h.bet, result: h.res })), side: R.sideRes?.[s] || null, ...(iStake ? { insurance: { bet: iStake, back: iBack } } : {}), live: T.id } } });
    o.ev.push({ kind: 'table', username: seat.u, game: 'blackjack', stake: (staked + sStake) / 100, win: (back + sBack) / 100, meta: { round: R.id, table: T.id, wallet: 'account', live: true } });
  }
  for (const [u, x] of Object.entries(R.behind || {})) {              // Bet Behind follows the seat's first hand at its original stake
    const h = R.hands[x.s]?.[0]; const back = h ? behindBack(x.c, h.res) : x.c; x.back = back; x.res = h?.res || 'push';
    if (back > 0) o.pay.push({ u, c: back, tid: `BHP-${R.id}-${u}`, why: 'blackjack' });
    o.hist.push({ u, row: { game: 'blackjack', id: R.id + '-BB', at, stake: x.c, back, net: back - x.c, detail: { dealer: R.dealer, behind: x.s + 1, hands: h ? [{ cards: h.cards, bet: x.c, result: x.res }] : [], live: T.id } } });
    o.ev.push({ kind: 'table', username: u, game: 'blackjack', stake: x.c / 100, win: back / 100, meta: { round: R.id, table: T.id, wallet: 'account', live: true, behind: true } });
  }
  T.res = [d > 21 ? 'B' : String(d), ...(T.res || [])].slice(0, 20);
  R.phase = 'result'; R.end = at + BJ_RESULT_MS; o.changed = true;
}
// r37.17 seats of players who left. `gone` = the moment the app said goodbye (closing or reloading the page leaves 8 s to come
// back; leaving through the app counts at once). A seat that takes part in the round stays until the round is over.
const isGone = (x, at) => !!x.gone && at - x.gone > BACK_MS;
const seatOff = (x, at) => !!x.leaving || isGone(x, at) || at - (x.seen || 0) > SEAT_MS;
// bets placed behind a seat that becomes free go back to their owners (once: the number of this write is part of the payment's id)
function behindBackAll(T, s, pay) { const R = T.round; for (const [u, x] of Object.entries(R.behind || {})) if (x.s === s && x.back === undefined) { pay.push({ u, c: x.c, tid: `BHL-${R.id}-${u}-${T.rev || 0}`, why: 'unbet' }); delete R.behind[u]; } }
function bjFree(T, at, o) {
  const R = T.round;
  T.seats.forEach((x, i) => { if (x && seatOff(x, at) && !R.bets[i] && !R.hands[i]) { if (R.phase === 'bet') behindBackAll(T, i, o.pay); T.seats[i] = null; o.changed = true; } });
}
function bjTick(T, at, o) {
  if (!T.round) { startShoe(T); T.round = newBjRound(T, at); o.changed = true; }
  bjFree(T, at, o);
  for (let guard = 0; guard < 12; guard++) {
    const R = T.round;
    if (R.phase === 'bet' && at >= R.end) {
      if (!Object.keys(R.bets).length) {
        R.end = at + T.cfg.betSec * 1000; o.changed = true; break;
      }
      bjDeal(T, at, o); o.changed = true; break;
    } else if (R.phase === 'ins' && at >= R.end) { bjInsEnd(T, at, o); o.changed = true;
    } else if (R.phase === 'play' && (at >= R.deadline || (T.seats[R.turn] && isGone(T.seats[R.turn], at)))) {   // a player who left stands at once: the table does not wait
      const s = R.turn, seat = T.seats[s], hs = R.hands[s];
      if (hs) { hs[R.hi].done = true; if (seat) { seat.timeouts = (seat.timeouts || 0) + 1; say(T, { k: 'timeout', s }); } }
      bjAdvance(T, at, o); o.changed = true;
    } else if (R.phase === 'result' && at >= R.end) {
      T.seats.forEach((s, i) => { if (s && (s.leaving || (s.timeouts || 0) >= 3 || seatOff(s, at))) T.seats[i] = null; });
      startShoe(T); T.round = newBjRound(T, at); o.changed = true;
    } else break;
  }
}
function bjOptions(T, s) {
  const R = T.round; if (R.phase !== 'play' || R.turn !== s) return null;
  const h = R.hands[s][R.hi]; if (!h || h.done) return null;
  const o = ['hit', 'stand'];
  if (h.cards.length === 2 && !(h.split && h.cards[0][0] === 'A')) o.push('double');
  if (R.hands[s].length === 1 && h.cards.length === 2 && h.cards[0][0] === h.cards[1][0]) o.push('split');
  if (R.hands[s].length === 1 && h.cards.length === 2 && !h.split) o.push('surrender');   // r36.72 late surrender: first decision only
  return o;
}
function bjView(T, u, at) {
  const R = T.round, me = T.seats.findIndex(s => s && s.u === u), hidden = R.phase === 'play' || R.phase === 'ins';
  const seats = T.seats.map((s, i) => s && { name: s.name, av: s.av, pic: s.pic, me: i === me, away: !!s.gone || at - s.seen > AWAY_MS, bet: R.phase === 'bet' ? (R.bets[i] || 0) : (R.hands[i] ? R.hands[i].reduce((t, h) => t + h.bet, 0) : 0),
    hands: (R.hands[i] || []).map(h => ({ cards: h.cards, bet: h.bet, total: total(h), soft: bjValue(h.cards).soft, done: h.done, doubled: h.doubled, res: R.phase === 'result' ? h.res : null, back: R.phase === 'result' ? h.back : null })),
    turn: R.phase === 'play' && R.turn === i, hi: R.turn === i ? R.hi : 0, ins: R.ins?.[i] ? R.ins[i] : 0, result: R.phase === 'result' ? R.results[i] || null : null });
  return { game: 'blackjack', on: T.cfg.on !== false, id: T.id, name: T.cfg.name, min: T.cfg.min, max: T.cfg.max, rev: T.rev, round: R.no, roundId: R.id, phase: R.phase, left: Math.max(0, (R.phase === 'play' ? R.deadline : R.end) - at),
    phaseMs: R.phase === 'bet' ? T.cfg.betSec * 1000 : R.phase === 'ins' ? INS_MS : R.phase === 'play' ? T.cfg.turnSec * 1000 : BJ_RESULT_MS, turnNo: R.turnNo,
    // insurance: `ask` while my seat still has to answer (cost = half my bet); `bet` what I insured; `back` once the dealer looked
    ins: me >= 0 && R.ins && R.hands[me] ? { ask: R.phase === 'ins' && R.ins[me] === undefined, cost: Math.floor(R.hands[me][0].bet / 2), bet: R.ins[me] || 0, back: R.phase === 'ins' ? null : (R.insRes?.[me] ?? null) } : null,
    dealer: hidden ? [R.dealer[0], null] : R.dealer, dealerTotal: R.dealer.length ? bjValue(hidden ? [R.dealer[0]] : R.dealer).total : 0, seats, me, options: me >= 0 ? bjOptions(T, me) : null,
    myBet: me >= 0 && R.phase === 'bet' ? R.bets[me] || 0 : 0, mySide: me >= 0 ? R.side?.[me] || {} : {}, sideRes: me >= 0 ? R.sideRes?.[me] || null : null,
    behind: Object.values(R.behind || {}).reduce((m, x) => { m[x.s] = (m[x.s] || 0) + x.c; return m; }, {}), myBehind: R.behind?.[u] ? { s: R.behind[u].s, c: R.behind[u].c, back: R.behind[u].back ?? null, res: R.phase === 'result' ? R.behind[u].res : null } : null,
    log: pubLog(T.log.slice(-8)), chat: chatView(T, u) };
}
const seatOf = (T, u) => T.seats.findIndex(s => s && s.u === u);
export async function bjSit(u, prof, id, b) {
  return mutate(id, 'blackjack', (T, at) => {
    if (seatOf(T, u) >= 0) return;
    if (leftAs(T, u, b.sid)) return;                                 // the player already left the table: a late "sit" must not take a seat
    const s = Number(b.seat); if (!(s >= 0 && s < T.seats.length) || T.seats[s]) throw new Fail('This seat is taken.', 409, { code: 'taken' });
    T.seats[s] = { u, name: prof.name, av: prof.av, pic: prof.pic, seen: at, timeouts: 0, leaving: false }; say(T, { k: 'join', s, name: prof.name });
    return { changed: true };
  });
}
export async function bjBet(u, id, b) {
  const rid = String(b.rid || randHex(6)).replace(/[^a-z0-9-]/gi, '').slice(0, 24);
  return mutate(id, 'blackjack', (T, at) => {
    const s = seatOf(T, u); if (s < 0) throw new Fail('Take a seat first.', 403, { code: 'no_seat' });
    const R = T.round; if (R.phase !== 'bet' || at >= R.end - CLOSE_GRACE) throw new Fail('Bets are closed for this round.', 409, { code: 'closed_bets' });
    const c = Math.round(Number(b.bet)); if (!Number.isFinite(c) || c < 0 || c % 100) throw new Fail('Stakes are whole euros.', 400, { code: 'bad_stake' });
    if (c && (c < T.cfg.min || c > T.cfg.max)) throw new Fail(`Stake between €${T.cfg.min / 100} and €${T.cfg.max / 100}.`, 400, { code: 'limits' });
    const side = {}; for (const k of ['pair', 'p3']) { const v = Math.round(Number(b.side?.[k] ?? R.side?.[s]?.[k] ?? 0)); if (!Number.isFinite(v) || v < 0 || v % 100) throw new Fail('Stakes are whole euros.', 400, { code: 'bad_stake' }); if (v && c) side[k] = v; }
    if ((side.pair || 0) > c || (side.p3 || 0) > c) throw new Fail('A side bet can be at most your main bet.', 400, { code: 'limits' });
    const oldSide = R.side?.[s] || {}, old = (R.bets[s] || 0) + (oldSide.pair || 0) + (oldSide.p3 || 0), now2 = c + (side.pair || 0) + (side.p3 || 0);
    if (now2 === old && c === (R.bets[s] || 0)) return;
    R.side = R.side || {};
    if (c) { if (!R.bets[s] && Object.keys(R.bets).length === 0) R.end = Math.max(R.end, at + FIRST_BET_MIN_MS); R.bets[s] = c; if (side.pair || side.p3) R.side[s] = side; else delete R.side[s]; } else { delete R.bets[s]; delete R.side[s]; }
    T.seats[s].timeouts = 0; T.seats[s].seen = at;
    const d = now2 - old, out = { changed: true };
    if (d > 0) out.charge = [{ u, c: d, tid: 'BB-' + rid }]; else out.pay = [{ u, c: -d, tid: 'BR-' + rid, why: 'unbet' }];
    return out;
  });
}
export async function bjAct(u, id, b) {
  const rid = String(b.rid || randHex(6)).replace(/[^a-z0-9-]/gi, '').slice(0, 24);
  return mutate(id, 'blackjack', (T, at) => {
    const s = seatOf(T, u), R = T.round;
    // the same decision sent twice must name the current round and turn; a stale one is ignored
    if (s < 0 || R.phase !== 'play' || R.turn !== s || R.id !== b.round || Number(b.turn) !== R.turnNo) return;
    const opts = bjOptions(T, s), act = String(b.act); if (!opts || !opts.includes(act)) throw new Fail('That is not possible now.', 400, { code: 'bad_action' });
    const hs = R.hands[s], h = hs[R.hi], out = { changed: true, charge: [], pay: [] }, o = { pay: [], hist: [], ev: [], changed: false };
    if (act === 'hit') { h.cards.push(draw(T)); if (total(h) >= 21) h.done = true; }
    else if (act === 'stand') h.done = true;
    else if (act === 'surrender') { h.surr = true; h.done = true; }
    else if (act === 'double') { out.charge.push({ u, c: h.bet, tid: 'BD-' + rid }); h.bet *= 2; h.doubled = true; h.cards.push(draw(T)); h.done = true; }
    else if (act === 'split') {
      out.charge.push({ u, c: h.bet, tid: 'BS-' + rid });
      const [a, c2] = h.cards; hs.splice(0, 1, { cards: [a], bet: h.bet, done: false, doubled: false, split: true }, { cards: [c2], bet: h.bet, done: false, doubled: false, split: true }); R.hi = 0;
    }
    T.seats[s].timeouts = 0; T.seats[s].seen = at;
    bjAdvance(T, at, o); out.pay.push(...o.pay); out.hist = o.hist; out.ev = o.ev;
    return out;
  });
}
// r36.69 insurance answer (only while it is offered): take = half the seat's bet is charged; when every seat that plays
// has answered, the dealer looks at once instead of waiting for the clock
export async function bjIns(u, id, b) {
  const rid = String(b.rid || randHex(6)).replace(/[^a-z0-9-]/gi, '').slice(0, 24);
  return mutate(id, 'blackjack', (T, at) => {
    const s = seatOf(T, u), R = T.round;
    if (s < 0 || R.phase !== 'ins' || R.id !== b.round || !R.hands[s] || R.ins[s] !== undefined) return;   // late or repeated answers change nothing
    const c = b.take ? Math.floor(R.hands[s][0].bet / 2) : 0, out = { changed: true, charge: [], pay: [] }, o = { pay: [], hist: [], ev: [], changed: false };
    R.ins[s] = c; if (c) out.charge.push({ u, c, tid: 'BIB-' + rid });
    T.seats[s].timeouts = 0; T.seats[s].seen = at;
    if (Object.keys(R.hands).every(k => R.ins[k] !== undefined)) bjInsEnd(T, at, o);
    out.pay.push(...o.pay); out.hist = o.hist; out.ev = o.ev;
    return out;
  });
}
export async function bjInsPack(u, id, b) { return pack(u, await bjIns(u, id, b)); }
// Bet Behind: any player (seated elsewhere or not seated) backs one seat's hand; 0 takes the bet back
export async function bjBehind(u, prof, id, b) {
  const rid = String(b.rid || randHex(6)).replace(/[^a-z0-9-]/gi, '').slice(0, 24);
  return mutate(id, 'blackjack', (T, at) => {
    const R = T.round; if (R.phase !== 'bet' || at >= R.end - CLOSE_GRACE) throw new Fail('Bets are closed for this round.', 409, { code: 'closed_bets' });
    const s = Number(b.seat), c = Math.round(Number(b.bet)); R.behind = R.behind || {};
    if (!(s >= 0 && s < T.seats.length) || !T.seats[s] || T.seats[s].u === u) throw new Fail('Choose a seat with another player.', 400, { code: 'bad_seat' });
    if (!Number.isFinite(c) || c < 0 || c % 100) throw new Fail('Stakes are whole euros.', 400, { code: 'bad_stake' });
    if (c && (c < T.cfg.min || c > T.cfg.max)) throw new Fail(`Stake between €${T.cfg.min / 100} and €${T.cfg.max / 100}.`, 400, { code: 'limits' });
    const old = R.behind[u]?.c || 0; if (c === old && R.behind[u]?.s === s) return;
    if (c) R.behind[u] = { s, c, name: prof.name }; else delete R.behind[u];
    T.players = T.players || {}; T.players[u] = { name: prof.name, av: prof.av, pic: prof.pic, seen: at };
    const d = c - old, out = { changed: true };
    if (d > 0) out.charge = [{ u, c: d, tid: 'BHB-' + rid }]; else if (d < 0) out.pay = [{ u, c: -d, tid: 'BHR-' + rid, why: 'unbet' }];
    return out;
  });
}
// r37.17 the app tells the table that the player goes away. soft = the page is closed or reloaded (8 s to come back).
// Blackjack: before the cards the bet goes back and the seat is free; with cards on the table the hand stands on its turn.
// Other games: the name disappears at once; bets already on the table are played and paid as usual.
// sid = one visit: requests of a visit that has ended cannot put the player back at the table.
const leftAs = (T, u, sid) => !!sid && (T.left || []).some(x => x.u === u && x.s === sid);
const cleanSid = v => String(v || '').replace(/[^a-z0-9]/gi, '').slice(0, 20);
const dueOf = (T, u, at) => { const R = T.round; if (!R || R.phase === 'result') return null; const s = T.cfg.game === 'blackjack' ? T.seats.findIndex(x => x && x.u === u) : -1;
  return R.bets?.[u] || R.behind?.[u] || (s >= 0 && (R.hands[s] || R.bets[s])) ? Math.max(0, (R.phase === 'play' ? R.deadline : R.end) - at) : null; };
export async function leaveTable(u, id, b) {
  const cfg = await effCfg(id); if (!cfg) throw new Fail('This table does not exist.', 404);
  const sid = cleanSid(b.sid), r = await mutate(id, cfg.game, (T, at) => {
    const R = T.round, out = { changed: true, pay: [], hist: [], ev: [] };
    if (sid && !b.soft) T.left = [...(T.left || []).filter(x => at - x.at < 60000), { u, s: sid, at }].slice(-60);
    if (T.players?.[u]) { if (b.soft) T.players[u].seen = Math.min(T.players[u].seen, at - AWAY_MS + BACK_MS); else if (R?.bets?.[u] || R?.behind?.[u]) T.players[u].gone = at; else delete T.players[u]; }
    const s = cfg.game === 'blackjack' ? seatOf(T, u) : -1; if (s < 0) return out;
    if (b.soft) { T.seats[s].gone = at; return out; }
    if (R.phase === 'bet') { const c = (R.bets[s] || 0) + (R.side?.[s]?.pair || 0) + (R.side?.[s]?.p3 || 0); if (c) out.pay.push({ u, c, tid: `BL-${R.id}-${s}-${T.rev || 0}`, why: 'unbet' }); delete R.bets[s]; delete R.side?.[s]; behindBackAll(T, s, out.pay); T.seats[s] = null; }
    else { T.seats[s].gone = at - BACK_MS - 1; T.seats[s].leaving = true; const o = { pay: [], hist: [], ev: [], changed: false }; bjTick(T, at, o); out.pay.push(...o.pay); out.hist = o.hist; out.ev = o.ev; }
    return out;
  }, { view: true });
  return { ok: true, due: dueOf(r.T, u, r.at), ...(await wallet(u)) };
}
// the round of a player who left with a bet on the table goes on; his app asks for it when it is due
export async function pokeTable(u, id) {
  const cfg = await effCfg(id); if (!cfg) throw new Fail('This table does not exist.', 404);
  const r = await mutate(id, cfg.game, () => {}, { view: true }); return { ok: true, due: dueOf(r.T, u, r.at), ...(await wallet(u)) };
}
export async function bjLeave(u, id) {
  return mutate(id, 'blackjack', (T, at) => {
    const s = seatOf(T, u); if (s < 0) return;
    const R = T.round, out = { changed: true, pay: [], hist: [], ev: [] };
    if (R.phase === 'bet') { const back = (R.bets[s] || 0) + (R.side?.[s]?.pair || 0) + (R.side?.[s]?.p3 || 0); if (back) out.pay.push({ u, c: back, tid: `BL-${R.id}-${s}-${T.rev || 0}`, why: 'unbet' }); delete R.bets[s]; delete R.side?.[s]; behindBackAll(T, s, out.pay); T.seats[s] = null; }
    else {
      T.seats[s].leaving = true;                                    // a hand in play is finished by standing; the seat is freed after the round
      if (R.phase === 'ins' && R.hands[s] && R.ins[s] === undefined) { R.ins[s] = 0; if (Object.keys(R.hands).every(k => R.ins[k] !== undefined)) { const o = { pay: [], hist: [], ev: [], changed: false }; bjInsEnd(T, at, o); out.pay.push(...o.pay); out.hist = o.hist; out.ev = o.ev; } }   // leaving while insurance is offered = no insurance
      if (R.phase === 'play' && R.hands[s]) { R.hands[s].forEach(h => { h.done = true; }); const o = { pay: [], hist: [], ev: [], changed: false }; bjAdvance(T, at, o); out.pay.push(...o.pay); out.hist = o.hist; out.ev = o.ev; }
    }
    return out;
  }, { view: true });
}

// ================= shared =================
function tick(T, at) {
  const o = { changed: false, pay: [], hist: [], ev: [] };
  if (GAMES2[T.cfg.game]) GAMES2[T.cfg.game].tick(T, at, o); else if (T.cfg.game === 'roulette') rlTick(T, at, o); else bjTick(T, at, o);
  if (T.players) for (const u of Object.keys(T.players)) if (!here(T.players[u], at) && !T.round?.bets?.[u] && !T.round?.results?.[u] && !T.round?.behind?.[u]) delete T.players[u];
  return o;
}
const viewOf = (T, u, at) => GAMES2[T.cfg.game] ? GAMES2[T.cfg.game].view(T, u, at) : T.cfg.game === 'roulette' ? rlView(T, u, at) : bjView(T, u, at);
// one atomic step: tick → fn → write table + wallets together (all or nothing) → events
async function mutate(id, game, fn, opts = {}) {
  const cfg = await effCfg(id); if (!cfg || cfg.game !== game) throw new Fail('This table does not exist.', 404);
  const closed = cfg.on === false;
  for (let attempt = 0; attempt < 14; attempt++) {
    const d = await getDoc('mpt', id), at = now();
    const T = structuredClone(d ? d.data : blank(cfg)); T.cfg = cfg;
    if (Array.isArray(T.seats) && cfg.seats > T.seats.length) T.seats = [...T.seats, ...Array(cfg.seats - T.seats.length).fill(null)];   // r36.66: a stored 7-seat table grows to 9 (players keep their seats)
    const tk = tick(T, at); if (closed && !opts.view && (!T.round || ['bet', 'result'].includes(T.round.phase))) throw new Fail('This table is closed right now.', 403, { code: 'closed' });
    const out = (await fn(T, at)) || {};
    const pay = [...tk.pay, ...(out.pay || [])], charge = out.charge || [], hist = [...tk.hist, ...(out.hist || [])], ev = [...tk.ev, ...(out.ev || [])];
    const changed = tk.changed || out.changed || pay.length || charge.length;
    if (!changed) return { T, at };
    T.rev = (T.rev || 0) + 1;
    const users = [...new Set([...pay, ...charge, ...hist].map(x => x.u))];
    const tgs = await Promise.all(users.map(x => getDoc('tg', x))), pls = await Promise.all(users.map(x => getDoc('player', x)));
    const docs = [d ? { col: 'mpt', id, data: T, if_version: d.version } : { col: 'mpt', id, data: T, create: true }];
    users.forEach((who, k) => {
      // r36.14: stakes come from the account balance, payouts go back to it (a player who only had old play-credit bets gets nothing)
      const g = tgOf(tgs[k]?.data), a = pls[k] ? structuredClone(pls[k].data) : null; g.px = g.px || [];
      let touched = false;
      for (const c of charge.filter(x => x.u === who)) {
        if (g.px.includes(c.tid)) continue;
        if (!a) throw new Fail('Please sign in again.', 401, { code: 'auth' });
        poolIn(g, c.c, take(a, c.c)); g.ipOn = true; touched = true;
        g.px = [...g.px, c.tid].slice(-300);
      }
      for (const p of pay.filter(x => x.u === who)) { if (g.px.includes(p.tid)) continue; if (a && g.ipOn) { poolPay(g, a, p.c); touched = true; } g.px = [...g.px, p.tid].slice(-300); }
      for (const h of hist.filter(x => x.u === who)) if (!(g.hist || []).some(r => r.id === h.row.id)) pushHist(g, h.row);
      docs.push(tgs[k] ? { col: 'tg', id: who, data: g, if_version: tgs[k].version } : { col: 'tg', id: who, data: g, create: true });
      if (touched) docs.push({ col: 'player', id: who, data: a, if_version: pls[k].version });
    });
    try { await call('put_many', { docs }); } catch (e) { if (e instanceof Conflict) { await apart(attempt); continue; } throw e; }
    if (game === 'blackjack' && d?.data.seats?.every(Boolean) && T.seats.some(x => !x)) await afterAnswer(import('./_seatwait.js').then(W => W.seatFree(id, cfg.name, false, T)).catch(e => console.error('seat', e.message)));   // r37.23
    const rows = [...ev];
    for (const c of charge) rows.push({ kind: 'mp_in', username: c.u, amount: c.c / 100, meta: { table: id, tid: c.tid, cents: c.c, wallet: 'account' } });
    if (rows.length) await events(rows);
    if (charge.length) await import('./_risk.js').then(async K => { if (await K.riskOn()) await K.riskWatch(id, cfg.name, T.round?.id, K.tableRisk(cfg.game, T)); }).catch(() => {});   // r37.21
    if (hist.length && !cfg.private) await import('./_promo.js').then(async PR => PR.recordEventTables(await settings(), hist.map(h => ({ u: h.u, net: h.row.net, stake: h.row.stake, back: h.row.back, game: h.row.game })), Object.fromEntries([...Object.entries(T.players || {}).map(([x, p]) => [x, p.name]), ...(T.seats || []).filter(Boolean).map(x => [x.u, x.name])]))).catch(() => {});
    if (hist.length && !cfg.private) await recordTable(hist.map(h => ({ u: h.u, net: h.row.net })), Object.fromEntries([...Object.entries(T.players || {}).map(([x, p]) => [x, p.name]), ...(T.seats || []).filter(Boolean).map(x => [x.u, x.name])]));
    return { T, at };
  }
  throw new Fail('The table is busy, please try again.', 503);
}
const wallet = async u => ({ demo: balC((await getDoc('player', u))?.data || {}) });   // the account balance in cents
const pack = async (u, r) => ({ table: viewOf(r.T, u, r.at), ...(await wallet(u)) });

export async function lobby(u) {
  const rows = await Promise.all(BASE_TABLES().map(async b => {
    const c = await effCfg(b.id), T = (await getDoc('mpt', c.id))?.data, at = now();
    const players = !T ? 0 : c.game !== 'blackjack' ? Object.values(T.players || {}).filter(p => here(p, at)).length : T.seats.filter((x, i) => x && !(seatOff(x, at) && !T.round?.hands?.[i])).length;
    // r36: what the lobby card shows — recent results, the phase and the time left (a table that nobody polled opens a new round at once)
    const R = T?.round, open = !R || at >= R.end, phase = !R ? 'bet' : open ? (R.phase === 'result' ? 'bet' : R.phase) : R.phase;
    const last = !T ? [] : GAMES2[c.game] ? GAMES2[c.game].lobby(T, at).last : c.game === 'roulette' ? (T.hist || []).slice(0, 12) : (T.res || []).slice(0, 12);
    return { id: c.id, on: c.on, game: c.game, route: ROUTE[c.game], name: c.name, min: c.min, max: c.game === 'roulette' ? c.maxTotal : c.max, seats: c.seats || null, players,
      speed: c.speed || 'normal', strike: !!c.strike, nc: !!c.nc, lt: !!c.lightning, last, phase, left: R && !open ? R.end - at : null,
      mine: !!T && (c.game === 'blackjack' ? T.seats.some(s => s?.u === u && !seatOff(s, at)) : here(T.players?.[u], at)) };
  }));
  return { tables: rows };
}
// r37.15: a table that was hidden while a round was open: nobody can watch it any more, so the round is finished here (called by
// the Home page's list and by the scheduled job). The same step the players' screens make; it pays each result once.
// r37.17: every table, not only hidden ones — a player may leave with a bet on the table and nobody else watching.
export async function settleClosed(priv = false) {
  let n = 0;
  for (const b of BASE_TABLES()) {
    n += await settleOne(b.id, b.game).catch(e => { console.error('settle', b.id, e.message); return 0; });
  }
  if (priv) for (const d of (await call('list', { col: 'mpt', q: 'pv', limit: 40 }))?.rows || []) if (now() - (d.data?.cfg?.createdAt || 0) < PV_TTL) n += await settleOne(d.id, d.data.cfg.game).catch(() => 0);
  return n;
}
async function settleOne(id, game) {
  let n = 0;
  for (let i = 0; i < 6; i++) {
    const T = (await getDoc('mpt', id))?.data, R = T?.round, at = now(); if (!R) break;
    const due = R.phase !== 'result' && at >= (R.phase === 'play' ? R.deadline : R.end || 0) + 1500 && Object.keys({ ...R.bets, ...R.hands, ...R.behind }).length;
    const empty = game === 'blackjack' && T.seats.some((x, k) => x && seatOff(x, at) && !R.bets[k] && (!R.hands[k] || (R.phase === 'result' && at >= R.end)));
    if (!due && !empty) break;
    await mutate(id, game, () => {}, { view: true }); n++;
  }
  return n;
}
export async function state(u, prof, id, sid) {
  const cfg = await effCfg(id); if (!cfg) throw new Fail('This table does not exist.', 404); let came = null;
  const r = await mutate(id, cfg.game, (T, at) => {
    came = null; if (cfg.private && cfg.owner !== u && !(T.guests || {})[u]) { T.guests = { ...(T.guests || {}), [u]: at }; came = here(T.players?.[cfg.owner], at) || (T.seats || []).some(x => x?.u === cfg.owner && !seatOff(x, at)) ? null : prof.name; return { changed: true }; }
    if (leftAs(T, u, cleanSid(sid))) return;                          // a refresh that was still on its way when the player left
    if (cfg.game !== 'blackjack') { T.players = T.players || {}; const p = T.players[u]; if (!p || p.gone || at - p.seen > 5000) { T.players[u] = { ...(p || {}), name: prof.name, av: prof.av, pic: prof.pic, seen: at, gone: 0 }; return { changed: true }; } }
    else { const s = seatOf(T, u); if (s >= 0 && (T.seats[s].gone || at - T.seats[s].seen > 5000) && !T.seats[s].leaving) { T.seats[s].seen = at; T.seats[s].gone = 0; return { changed: true }; } }
  }, { view: true });
  if (came) await tellOwner(cfg, came).catch(e => console.error('private table', e.message));
  return pack(u, r);
}
// r37.18: somebody came to a private table while its owner is away: a message in the inbox, and a notification when they are on (once per guest)
async function tellOwner(cfg, name) {
  const text = `${name} joined your private table. Your friends are waiting for you.`;
  await update('player', cfg.owner, a => { note(a, text); });
  const send = import('./_push.js').then(P => P.notifyUser(cfg.owner, { title: 'A friend is at your table', body: text, url: `/#/table/${ROUTE[cfg.game]}?live=${cfg.id}`, tag: 'pv-' + cfg.id })).catch(() => {});
  await Promise.race([send, new Promise(r => setTimeout(r, 2500))]);
}
export async function react(u, prof, id, emoji) {
  const cfg = await effCfg(id); if (!cfg) throw new Fail('This table does not exist.', 404);
  if (!REACTIONS.includes(emoji)) throw new Fail('Unknown reaction.', 400);
  const r = await mutate(id, cfg.game, (T, at) => {
    const last = [...T.log].reverse().find(l => l.u === u && l.k === 'react');
    if (last && at - last.at < 2000) return;                                    // one reaction every two seconds per player
    say(T, { k: 'react', u, name: prof.name, e: emoji }); return { changed: true };
  });
  return pack(u, r);
}
// ================= r36.75 table chat =================
// Quick phrases and short typed messages, seen by everyone at the table. Words from the blocked list, links, e-mail
// addresses and phone numbers are hidden with ***. One message every 2.5 s and at most 8 a minute per player.
// The admin sees every table's chat (Table games → Live now) and can remove a message.
export const CHAT_PHRASES = ['Good luck!', 'Nice hand!', 'GG', 'Wow!', 'Thanks!', 'Unlucky…', "Let's go!", 'Hi all!'];
const BAD = ['fuck', 'fucking', 'fucked', 'fucker', 'fck', 'shitty', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'nigger', 'nigga', 'faggot', 'retard', 'bastard', 'asshole', 'motherfucker',
  'pula', 'pizda', 'muie', 'futu', 'fut', 'futut', 'futui', 'futuți', 'futu-ti', 'curva', 'curve', 'coaie', 'cacat', 'căcat', 'sugi', 'sugeti', 'bulangiu', 'poponar', 'handicapat', 'idiot', 'prost', 'proasta', 'tarfa', 'târfă', 'jeg', 'jegos', 'labagiu', 'mortii', 'morții', 'mata', 'măta'];
const fold = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[@4]/g, 'a').replace(/[3]/g, 'e').replace(/[1!|]/g, 'i').replace(/[0]/g, 'o').replace(/[$5]/g, 's');
const BADF = BAD.map(fold).map(w => w.replace(/[^a-z]/g, '')), SAFE = new Set(['prost', 'proasta', 'idiot']);   // short or common words: whole word only
export function chatClean(raw) {
  let t = String(raw || '').replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
  t = t.replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '***')   // e-mails first, so the domain part is not left half-hidden
    .replace(/\b(?:https?:\/\/|www\.)\S+|\b[\w.-]+\.(?:com|ro|net|org|io|gg|xyz|me|ly|bet|casino|link)\b\S*/gi, '***').replace(/(?:\+?\d[\s.-]?){7,}/g, '***');
  t = t.split(/(\s+)/).map(w => { const f = fold(w).replace(/[^a-z]/g, ''); return f && BADF.some(b => f === b || (b.length >= 5 && !SAFE.has(b) && f.includes(b))) ? '*'.repeat(Math.min(w.length, 6)) : w; }).join('');
  return t;
}
export async function chat(u, prof, id, b) {
  const cfg = await effCfg(id); if (!cfg) throw new Fail('This table does not exist.', 404);
  const ph = Number.isInteger(b.p) ? CHAT_PHRASES[b.p] : null, txt = ph || chatClean(b.text);
  if (!txt || !txt.replace(/[*\s.]/g, '')) throw new Fail('Write a message first.', 400, { code: 'empty' });
  const r = await mutate(id, cfg.game, (T, at) => {
    T.chat = T.chat || [];
    const mine = T.chat.filter(m => m.u === u && at - m.at < 60000);
    if (mine.length && at - mine[mine.length - 1].at < 2500) throw new Fail('Wait a moment before your next message.', 429, { code: 'slow' });
    if (mine.length >= 8) throw new Fail('Too many messages. Wait a minute.', 429, { code: 'slow' });
    T.chat = [...T.chat, { id: randHex(4), at, u, name: prof.name, t: txt, q: !!ph, s: Array.isArray(T.seats) ? T.seats.findIndex(x => x && x.u === u) : -1 }].slice(-40);
    return { changed: true };
  }, { view: true });
  return pack(u, r);
}
export async function chatDelete(id, mid) {
  const cfg = await effCfg(id); if (!cfg) throw new Fail('This table does not exist.', 404);
  let found = null;
  await mutate(id, cfg.game, T => { const m = (T.chat || []).find(x => x.id === mid); if (!m || m.del) return; found = { ...m }; m.del = true; m.t = ''; return { changed: true }; }, { view: true });
  return found;
}
// what a player sees: the last 30 messages, removed ones as "removed", without user names
const chatView = (T, u) => (T.chat || []).slice(-30).map(m => ({ id: m.id, at: m.at, name: m.name, t: m.del ? '' : m.t, del: !!m.del, me: m.u === u, p: seatKey(m.u), q: !!m.q, s: m.s ?? -1 }));

// r36: one entry point for the actions of the new tables (bet, decide, pick, act) — see _mp2.js
export async function mpAct(u, prof, id, act, b) {
  const cfg = await effCfg(id); const G = cfg && GAMES2[cfg.game]; const fn = G?.acts?.[act];
  if (!fn) throw new Fail('Unknown action.', 404);
  return pack(u, await mutate(id, cfg.game, (T, at) => fn(T, at, u, prof, b)));
}
export async function bjBehindPack(u, prof, id, b) { return pack(u, await bjBehind(u, prof, id, b)); }
export async function rlBetPack(u, prof, id, b) { return pack(u, await rlBet(u, prof, id, b)); }
export async function bjSitPack(u, prof, id, b) { return pack(u, await bjSit(u, prof, id, b)); }
export async function bjBetPack(u, id, b) { return pack(u, await bjBet(u, id, b)); }
export async function bjActPack(u, id, b) { return pack(u, await bjAct(u, id, b)); }
export async function bjLeavePack(u, id) { return pack(u, await bjLeave(u, id)); }
export { RL };

// ---------- private tables ----------
// A player opens a private table (roulette or blackjack), gets a 5-character code and shares it. Everyone with the code can join.
// Private rounds use the same engine and the same server RNG, but they do not count for the public leaderboards or the weekly
// tournament (so friends cannot pass chips to each other for a prize). The table closes 12 hours after it was opened.
export async function pvCreate(u, prof, b) {
  { const h = (await liveOverrides())._hide || []; if (h.includes('all') || h.includes(b.game)) throw new Fail('This game is closed right now.', 403, { code: 'closed' }); }
  const game = b.game === 'blackjack' ? 'blackjack' : b.game === 'roulette' ? 'roulette' : null; if (!game) throw new Fail('Choose roulette or blackjack.', 400);
  const [min, max] = PV_STAKES[b.stakes === 'high' ? 'high' : 'low'].slice(0, 2), maxRl = PV_STAKES[b.stakes === 'high' ? 'high' : 'low'][2];
  const mine = (await getDoc('mpown', u))?.data;
  if (mine && now() - mine.at < 60000) throw new Fail('Please wait a minute before opening another private table.', 429, { code: 'wait' });
  for (let k = 0; k < 6; k++) {
    const id = 'pv' + Array.from({ length: 5 }, () => PV_ABC[Math.floor(rand() * PV_ABC.length)]).join('');
    if (await getDoc('mpt', id)) continue;
    const at = now(), name = `${prof.name}'s table`.slice(0, 30);
    const cfg = game === 'roulette' ? { id, game, name, min, maxTotal: maxRl, betSec: 25, private: true, owner: u, createdAt: at }
      : { id, game, name, min, max: min * 500, betSec: 15, turnSec: 15, seats: 5, private: true, owner: u, createdAt: at };
    const docs = [{ col: 'mpt', id, data: blank(cfg), create: true }, mine ? { col: 'mpown', id: u, data: { at }, if_version: (await getDoc('mpown', u)).version } : { col: 'mpown', id: u, data: { at }, create: true }];
    try { await call('put_many', { docs }); } catch (e) { if (e instanceof Conflict) { await apart(attempt); continue; } throw e; }
    return { id, game, name, expiresAt: at + PV_TTL };
  }
  throw new Fail('Could not open a table, please try again.', 503);
}
export async function pvJoin(code) {
  const id = 'pv' + String(code || '').toLowerCase().replace(/[^a-z0-9]/g, '').replace(/^pv/, '').slice(0, 5);
  const c = isPv(id) && await pvCfg(id); if (!c?.on) throw new Fail('No table with this code (it may have closed).', 404, { code: 'nocode' });
  return { id, game: c.game, name: c.name };
}
