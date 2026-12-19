// r36.51 Instant games (Vegas Games originals): Rocket Rush (crash), Gem Mines (mines), Gold Drop (plinko).
// The mechanics are the well-known instant-game formats; names, art, multiplier tables and code are our own.
// The server decides everything (crypto RNG) and keeps what is still hidden (crash point, bomb places) in the
// player's table doc tg/<username>; the browser only sends choices. Money: integer cents, from the account
// balance (Cash, then Bonus), moved together with the round in one atomic write (withTg).
// House edge 3% on every game (return 97%). The return is never shown to players.
import { Fail, now, randHex, events, getDoc } from './_core.js';
import { withTg, tableSettings, rint, defaultInstant } from './_tables.js';
import { take, give, balC } from './_twallet.js';

export const EDGE = 0.97;
export const GROW = 0.08;                     // Rocket Rush: multiplier = e^(0.08 · seconds) → x2 after ~8.7 s
export const CRASH_MAX = 10000;               // the rocket never flies past x10,000
const HIST = 30;

// ---------- Gold Drop (plinko): our own multiplier tables, symmetric, each returns ~97% ----------
const sym = h => [...h, ...h.slice(0, -1).reverse()];
export const PLINKO = {
  8: { low: sym([5.8, 2.7, 1.5, 0.76, 0.35]), med: sym([13, 3.7, 1.6, 0.5, 0.25]), high: sym([29, 5, 1.4, 0.23, 0.08]) },
  12: { low: sym([10, 5, 3.5, 2.1, 1.2, 0.6, 0.34]), med: sym([33, 10, 5.7, 2.8, 1.1, 0.3, 0.13]), high: sym([170, 20, 8.5, 2.8, 0.6, 0.1, 0.05]) },
  16: { low: sym([16, 9, 6.6, 4.5, 2.9, 1.7, 0.95, 0.5, 0.36]), med: sym([110, 24, 15, 8.7, 4.5, 2, 0.65, 0.18, 0.07]), high: sym([1000, 70, 33, 14, 5.2, 1.4, 0.21, 0.04, 0.02]) }
};
// ---------- Gem Mines: 5x5, 1-24 bombs; after k safe gems the multiplier is 0.97 · C(25,k) / C(25-m,k) ----------
export function minesMult(m, k) { let x = EDGE; for (let i = 0; i < k; i++) x *= (25 - i) / (25 - m - i); return Math.floor(x * 100 + 1e-9) / 100; }
// ---------- Rocket Rush ----------
export const crashAt = ms => Math.exp(GROW * Math.max(0, ms) / 1000);
export const msFor = m => Math.log(m) / GROW * 1000;
// P(crash ≥ m) = 0.97 / m for m ≥ 1 (3% of rounds end at x1.00)
export function crashPoint() { const u = rint(1e8) / 1e8; return Math.min(CRASH_MAX, Math.max(1, Math.floor(EDGE * 100 / (1 - u)) / 100)); }

async function conf() { const s = await tableSettings(); return { ...defaultInstant(), ...(s.instant || {}), crash: { on: true, ...(s.instant?.crash || {}) }, mines: { on: true, ...(s.instant?.mines || {}) }, plinko: { on: true, ...(s.instant?.plinko || {}) } }; }
function stakeOf(b, c) {
  const v = Math.round(Number(b.stake));
  if (!Number.isFinite(v) || v !== Number(b.stake)) throw new Fail('Stake: whole cents only.', 400, { code: 'bad_stake' });
  if (v < c.min || v > c.max) throw new Fail(`Stake between €${(c.min / 100).toFixed(2)} and €${(c.max / 100).toFixed(2)}.`, 400, { code: 'limits' });
  return v;
}
const pay = (stake, mult, c) => Math.min(c.maxWin, Math.floor(stake * mult + 1e-6));
const pushHist = (g, row) => { g.hist = [row, ...(g.hist || [])].slice(0, HIST); };
const ev = (u, game, stake, back, meta) => ({ kind: 'table', username: u, game, stake: stake / 100, win: back / 100, meta: { ...meta, wallet: 'account', cents: { stake, back } } });

// =============== Rocket Rush (crash) ===============
// round: { id, k, at (launch ms), stake, real, auto (0 = none), cp (hidden until it ends), done, out (cash-out x), back }
export const crashView = (r, T = now()) => r && { id: r.id, at: r.at, el: T - r.at, stake: r.stake, auto: r.auto, done: !!r.done, out: r.out || 0, back: r.back || 0, cp: r.done ? r.cp : undefined };
function crashSettle(g, a, T, c) {                       // ends the round when the rocket is gone or the auto cash-out was reached
  const r = g.cr; if (!r || r.done) return null;
  const m = crashAt(T - r.at);
  if (r.auto && r.auto <= r.cp && m >= r.auto) { r.out = r.auto; r.back = pay(r.stake, r.auto, c); }
  else if (m >= r.cp) { r.out = 0; r.back = 0; }
  else return null;
  r.done = true; give(a, r.back, r.stake ? r.real / r.stake : 0);
  g.crh = [r.cp, ...(g.crh || [])].slice(0, 20);
  pushHist(g, { game: 'crash', id: r.id, at: r.at, stake: r.stake, back: r.back, net: r.back - r.stake, detail: { cp: r.cp, out: r.out } });
  return r;
}
export async function crashBet(u, b) {
  const c = await conf(); if (!c.crash.on) throw new Fail('Rocket Rush is closed right now.', 403, { code: 'closed' });
  const stake = stakeOf(b, c), k = String(b.k || '').slice(0, 40);
  const auto = b.auto ? Math.round(Number(b.auto) * 100) / 100 : 0;
  if (auto && (!(auto >= 1.01) || auto > CRASH_MAX)) throw new Fail('Auto cash-out from x1.01 to x10,000.', 400, { code: 'bad_auto' });
  const done = [];
  const r = await withTg(u, (g, a) => {
    done.length = 0;
    if (g.cr && g.cr.k === k && k) return;
    const T = now(), old = crashSettle(g, a, T, c); if (old) done.push(old);
    if (g.cr && !g.cr.done) throw new Fail('Your rocket is still flying. Cash out or wait for it to end.', 400, { code: 'busy' });
    const real = take(a, stake);
    g.cr = { id: 'CR-' + randHex(5).toUpperCase(), k, at: T + 1200, stake, real, auto, cp: crashPoint(), done: false };   // 1.2 s countdown before launch
  });
  await logCrash(u, done);
  return crashOut(r);
}
export async function crashCash(u) {
  const c = await conf(), done = [];
  const r = await withTg(u, (g, a) => {
    done.length = 0;
    const T = now(), x = crashSettle(g, a, T, c); if (x) { done.push(x); return; }
    const cr = g.cr; if (!cr || cr.done) throw new Fail('No rocket in flight.', 400, { code: 'none' });
    if (T < cr.at) throw new Fail('The rocket has not launched yet.', 400, { code: 'early' });
    const m = Math.floor(crashAt(T - cr.at) * 100) / 100;
    cr.out = m; cr.back = pay(cr.stake, m, c); cr.done = true; give(a, cr.back, cr.real / cr.stake);
    g.crh = [cr.cp, ...(g.crh || [])].slice(0, 20);
    pushHist(g, { game: 'crash', id: cr.id, at: cr.at, stake: cr.stake, back: cr.back, net: cr.back - cr.stake, detail: { cp: cr.cp, out: m } });
    done.push(cr);
  });
  await logCrash(u, done);
  return crashOut(r);
}
export async function crashPoll(u) {
  const c = await conf(), done = [];
  const r = await withTg(u, (g, a) => { done.length = 0; const x = crashSettle(g, a, now(), c); if (x) done.push(x); else return { abort: true, g, a }; });
  if (r.abort) return crashOut({ g: r.g, a: r.a });
  await logCrash(u, done);
  return crashOut(r);
}
const crashOut = r => ({ round: crashView(r.g.cr), recent: r.g.crh || [], balance: balC(r.a), now: now() });
async function logCrash(u, list) { if (list.length) await events(list.map(x => ev(u, 'crash', x.stake, x.back, { round: x.id, cp: x.cp, out: x.out }))); }

// =============== Gem Mines ===============
// round: { id, at, stake, real, m (bombs), bombs (hidden until it ends), open: [cells], done, back, hit }
export const minesView = r => r && { id: r.id, at: r.at, stake: r.stake, m: r.m, open: r.open, done: !!r.done, back: r.back || 0, hit: r.hit ?? -1, mult: minesMult(r.m, r.open.length), next: r.open.length < 25 - r.m ? minesMult(r.m, r.open.length + 1) : 0, bombs: r.done ? r.bombs : undefined };
function bombsOf(m) { const cells = [...Array(25).keys()]; for (let i = 24; i > 0; i--) { const j = rint(i + 1); [cells[i], cells[j]] = [cells[j], cells[i]]; } return cells.slice(0, m).sort((x, y) => x - y); }
function minesEnd(g, a, back, c) {
  const r = g.mn; r.done = true; r.back = back; give(a, back, r.real / r.stake);
  pushHist(g, { game: 'mines', id: r.id, at: r.at, stake: r.stake, back, net: back - r.stake, detail: { m: r.m, gems: r.open.length } });
}
export async function minesStart(u, b) {
  const c = await conf(); if (!c.mines.on) throw new Fail('Gem Mines is closed right now.', 403, { code: 'closed' });
  const stake = stakeOf(b, c), m = Math.round(Number(b.m)), k = String(b.k || '').slice(0, 40);
  if (!(m >= 1 && m <= 24)) throw new Fail('Choose 1 to 24 bombs.', 400, { code: 'bad_mines' });
  const r = await withTg(u, (g, a) => {
    if (g.mn && g.mn.k === k && k) return;
    if (g.mn && !g.mn.done) throw new Fail('Finish your current round first.', 400, { code: 'busy' });
    const real = take(a, stake);
    g.mn = { id: 'MN-' + randHex(5).toUpperCase(), k, at: now(), stake, real, m, bombs: bombsOf(m), open: [], done: false };
  });
  return { round: minesView(r.g.mn), balance: balC(r.a) };
}
export async function minesPick(u, b) {
  const c = await conf(), cell = Math.round(Number(b.cell));
  if (!(cell >= 0 && cell < 25)) throw new Fail('Pick a tile on the board.', 400, { code: 'bad_cell' });
  let ended = null;
  const r = await withTg(u, (g, a) => {
    ended = null;
    const mn = g.mn; if (!mn || mn.done) throw new Fail('Start a round first.', 400, { code: 'none' });
    if (mn.open.includes(cell)) return;
    if (mn.bombs.includes(cell)) { mn.hit = cell; minesEnd(g, a, 0, c); ended = mn; return; }
    mn.open.push(cell);
    if (mn.open.length === 25 - mn.m) { minesEnd(g, a, pay(mn.stake, minesMult(mn.m, mn.open.length), c), c); ended = mn; }   // every gem found: paid at once
  });
  if (ended) await events([ev(u, 'mines', ended.stake, ended.back, { round: ended.id, m: ended.m, gems: ended.open.length })]);
  return { round: minesView(r.g.mn), balance: balC(r.a) };
}
export async function minesCash(u) {
  const c = await conf(); let ended = null;
  const r = await withTg(u, (g, a) => {
    ended = null;
    const mn = g.mn; if (!mn || mn.done) throw new Fail('No round to cash out.', 400, { code: 'none' });
    if (!mn.open.length) throw new Fail('Find at least one gem first.', 400, { code: 'early' });
    minesEnd(g, a, pay(mn.stake, minesMult(mn.m, mn.open.length), c), c); ended = mn;
  });
  if (ended) await events([ev(u, 'mines', ended.stake, ended.back, { round: ended.id, m: ended.m, gems: ended.open.length })]);
  return { round: minesView(r.g.mn), balance: balC(r.a) };
}

// =============== Gold Drop (plinko) ===============
export async function plinkoDrop(u, b) {
  const c = await conf(); if (!c.plinko.on) throw new Fail('Gold Drop is closed right now.', 403, { code: 'closed' });
  const stake = stakeOf(b, c), rows = Number(b.rows), risk = String(b.risk);
  const tab = PLINKO[rows]?.[risk]; if (!tab) throw new Fail('Choose 8, 12 or 16 rows and a risk level.', 400, { code: 'bad_board' });
  let out;
  const r = await withTg(u, (g, a) => {
    const real = take(a, stake);
    const path = Array.from({ length: rows }, () => rint(2));          // 0 = left, 1 = right at every peg row
    const slot = path.reduce((t, x) => t + x, 0), mult = tab[slot], back = pay(stake, mult, c);
    give(a, back, real / stake);
    out = { id: 'PL-' + randHex(5).toUpperCase(), at: now(), stake, rows, risk, path, slot, mult, back };
    pushHist(g, { game: 'plinko', id: out.id, at: out.at, stake, back, net: back - stake, detail: { rows, risk, slot, mult } });
  });
  await events([ev(u, 'plinko', stake, out.back, { round: out.id, rows, risk, slot: out.slot, mult: out.mult })]);
  return { round: out, balance: balC(r.a) };
}

export async function instantState(u, game) {
  const [c, d, p] = await Promise.all([conf(), getDoc('tg', u), getDoc('player', u)]);
  const g = d?.data || {};
  return { conf: { min: c.min, max: c.max, maxWin: c.maxWin, on: { crash: c.crash.on, mines: c.mines.on, plinko: c.plinko.on } }, balance: p ? balC(p.data) : 0, crash: crashView(g.cr), recent: g.crh || [], mines: minesView(g.mn), tables: PLINKO, hist: (g.hist || []).filter(h => !game || h.game === game).slice(0, 15), now: now() };
}
