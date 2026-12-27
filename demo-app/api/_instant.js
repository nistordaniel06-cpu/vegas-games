// r36.52 Instant games (Vegas Games originals): Rocket Rush (crash, shared rounds for everyone online), Mine Field
// (step-by-step minesweeper) and Gold Drop (plinko, 8-16 rows). The formats are well-known instant-game mechanics;
// names, art, multiplier tables and code are our own. The server decides everything: crash points come from a
// secret key (HMAC) and are never sent before the rocket flies away; bombs stay on the server until the round ends.
// Money: integer cents from the account balance (Cash, then Bonus), moved together with the round in one atomic
// write (withTg). House edge 3% on every game (return 97%), never shown to players.
import crypto from 'node:crypto';
import { Fail, now, randHex, events, getDoc, putDoc, update } from './_core.js';
import { withTg, tableSettings, rint, defaultInstant, INSTANT_IDS } from './_tables.js';
import { view2 } from './_instant2.js';
import { view3 } from './_instant3.js';
import { view4 } from './_instant4.js';
import { view5 } from './_instant5.js';
import { take, give, balC } from './_twallet.js';

export const EDGE = 0.97;
export const GROW = 0.08;                     // Rocket Rush: multiplier = e^(0.08 · seconds) → x2 after ~8.7 s
export const CRASH_MAX = 10000;
const HIST = 30;

// ---------- Gold Drop: our own symmetric multiplier tables for 8-16 rows, each returns ~97% ----------
const sym = h => [...h, ...h.slice(0, -1).reverse()];   // even rows: one middle slot
const mir = h => [...h, ...h.slice().reverse()];        // odd rows: two middle slots
export const PLINKO = {
  8: { low: sym([6.0, 2.7, 1.6, 0.74, 0.3]), med: sym([13.0, 3.8, 1.7, 0.51, 0.13]), high: sym([29, 5.0, 1.4, 0.23, 0.09]) }, 
  9: { low: mir([6.5, 3.1, 1.9, 1.0, 0.49]), med: mir([17.0, 4.9, 2.4, 0.86, 0.23]), high: mir([45, 7.5, 2.4, 0.49, 0.06]) }, 
  10: { low: sym([7.5, 3.7, 2.4, 1.4, 0.65, 0.32]), med: sym([22, 6.5, 3.3, 1.3, 0.39, 0.18]), high: sym([70, 10.5, 3.8, 0.95, 0.14, 0.06]) }, 
  11: { low: mir([8.5, 4.3, 2.9, 1.7, 0.9, 0.43]), med: mir([29, 8.0, 4.4, 2.0, 0.67, 0.18]), high: mir([110, 14.5, 6.0, 1.7, 0.3, 0.03]) }, 
  12: { low: sym([9.5, 5.0, 3.4, 2.1, 1.2, 0.58, 0.38]), med: sym([38, 10.0, 5.5, 2.8, 1.1, 0.3, 0.15]), high: sym([170, 20, 8.5, 2.8, 0.62, 0.09, 0.05]) }, 
  13: { low: mir([11.0, 6.0, 4.1, 2.6, 1.5, 0.79, 0.43]), med: mir([49, 12.5, 7.5, 3.8, 1.6, 0.51, 0.17]), high: mir([270, 28, 12.0, 4.4, 1.2, 0.18, 0.03]) }, 
  14: { low: sym([12.5, 7.0, 4.8, 3.2, 1.9, 1.0, 0.53, 0.43]), med: sym([64, 15.5, 9.5, 5.0, 2.3, 0.84, 0.23, 0.17]), high: sym([410, 37, 17.5, 6.5, 2.0, 0.39, 0.06, 0.05]) }, 
  15: { low: mir([14.0, 8.0, 5.5, 3.8, 2.4, 1.4, 0.7, 0.38]), med: mir([84, 19.0, 12.0, 6.5, 3.3, 1.3, 0.39, 0.15]), high: mir([640, 50, 24, 10.0, 3.3, 0.76, 0.1, 0.02]) }, 
  16: { low: sym([16.0, 9.0, 6.5, 4.5, 2.9, 1.7, 0.93, 0.5, 0.38]), med: sym([110, 23, 15.0, 8.5, 4.5, 2.0, 0.66, 0.18, 0.08]), high: sym([1000, 67, 33, 14.5, 5.0, 1.4, 0.23, 0.03, 0.03]) }
};
// ---------- Mine Field: 12 rows of 5 tiles, 1-3 bombs in every row; multiplier after k steps 0.97 · (5/(5-b))^k ----------
export const MF_ROWS = 12, MF_COLS = 5;
export const mfMult = (b, k) => k ? Math.floor(EDGE * Math.pow(MF_COLS / (MF_COLS - b), k) * 100 + 1e-9) / 100 : 0;
export const mfLadder = b => Array.from({ length: MF_ROWS }, (_, i) => mfMult(b, i + 1));

// ---------- Rocket Rush: one shared round for everyone ----------
// Round n: betting for BET_MS, then the flight (until the crash point), then END_MS showing where it flew away.
// The chain of rounds is fixed by the secret key from EPOCH on, so every server instance finds the same round.
export const BET_MS = 7000, END_MS = 3500, EPOCH = Date.UTC(2026, 11, 19);
const SEED = crypto.createHash('sha256').update('vg-rocket-rush|' + (process.env.VGD_SECRET || 'local-dev-only')).digest();
export const crashAt = ms => Math.exp(GROW * Math.max(0, ms) / 1000);
export const msFor = m => Math.log(m) / GROW * 1000;
const fromU = u => Math.min(CRASH_MAX, Math.max(1, Math.floor(EDGE * 100 / (1 - u)) / 100));   // P(crash ≥ m) = 0.97/m
export function crashPoint() { return fromU(rint(1e8) / 1e8); }
export function cpOf(n) { const h = crypto.createHmac('sha256', SEED).update('round:' + n).digest(); return fromU((h.readUInt32BE(0) * 2 ** 20 + (h.readUInt32BE(4) >>> 12)) / 2 ** 52); }
const fly = cp => cp <= 1 ? 0 : Math.ceil(msFor(cp));
const mk = (n, start) => { const cp = cpOf(n), launch = start + BET_MS, end = launch + fly(cp); return { n, start, launch, end, next: end + END_MS, cp }; };
let CK = { n: 1, start: EPOCH, at: 0 };
async function roundAt(T) {
  if (now() - CK.at > 60000) { try { const d = await getDoc('cfg', 'rocketck'); if (d?.data?.n > CK.n) CK = { ...d.data }; } catch {} CK.at = now(); }
  let r = mk(CK.n, CK.start), steps = 0;
  while (r.next <= T) { r = mk(r.n + 1, r.next); steps++; }
  if (steps > 300) { CK = { n: r.n, start: r.start, at: now() }; putDoc('cfg', 'rocketck', { n: r.n, start: r.start }).catch(() => {}); }
  return r;
}
const phase = (r, T) => T < r.launch ? 'bet' : T < r.end ? 'fly' : 'end';
const mask = s => { s = String(s || 'player'); if (/^Player \d{4}$/.test(s)) return s; return s.length <= 2 ? s[0] + '***' : s.slice(0, 2) + '***' + s.slice(-1); };

export async function conf() { const s = await tableSettings(), c = { ...defaultInstant(), ...(s.instant || {}) }; for (const k of INSTANT_IDS) c[k] = { on: true, ...(s.instant?.[k] || {}) }; return c; }
export function stakeOf(b, c) {
  const v = Math.round(Number(b.stake));
  if (!Number.isFinite(v) || v !== Number(b.stake)) throw new Fail('Stake: whole cents only.', 400, { code: 'bad_stake' });
  if (v < c.min || v > c.max) throw new Fail(`Stake between €${(c.min / 100).toFixed(2)} and €${(c.max / 100).toFixed(2)}.`, 400, { code: 'limits' });
  return v;
}
export const pay = (stake, mult, c) => Math.min(c.maxWin, Math.floor(stake * mult + 1e-6));
export const pushHist = (g, row) => { g.hist = [row, ...(g.hist || [])].slice(0, HIST); };
export const ev = (u, game, stake, back, meta) => ({ kind: 'table', username: u, game, stake: stake / 100, win: back / 100, meta: { ...meta, wallet: 'account', cents: { stake, back } } });

// =============== Rocket Rush ===============
// the player's bet: g.rk = { n, stake, real, auto, out, back, done, at }
function rkSettle(g, a, R, T, c) {        // R = the round running at T
  const b = g.rk; if (!b || b.done) return null;
  if (b.n > R.n) return null;                                         // waiting for the next round
  const cp = cpOf(b.n), ended = b.n < R.n || T >= R.end;
  if (b.n === R.n && !ended) { if (!(b.auto && b.auto <= cp && T >= R.launch && crashAt(T - R.launch) >= b.auto)) return null; }
  if (b.auto && b.auto <= cp) { b.out = b.auto; b.back = pay(b.stake, b.auto, c); } else { b.out = 0; b.back = 0; }
  b.done = true; give(a, b.back, b.stake ? b.real / b.stake : 0);
  pushHist(g, { game: 'crash', id: 'RR-' + b.n, at: b.at, stake: b.stake, back: b.back, net: b.back - b.stake, detail: { cp, out: b.out, n: b.n } });
  return { ...b, cp };
}
const rkLog = (u, x) => x && events([ev(u, 'crash', x.stake, x.back, { round: 'RR-' + x.n, cp: x.cp, out: x.out })]);
async function board(n, fn) { try { await update('crr', String(n), d => { d.bets = d.bets || []; fn(d); }, { create: () => ({ bets: [] }) }); } catch {} }

export async function rocketState(u) {
  const T = now(), R = await roundAt(T), ph = phase(R, T), c = await conf();
  // pay the auto cash-outs of the last round for players who are not here (each player once)
  const prev = R.n - 1, pd = await getDoc('crr', String(prev)).catch(() => null);
  if (pd?.data && !pd.data.swept && T >= R.start) {
    for (const x of pd.data.bets || []) {
      try { let done = null; await withTg(x.id, (g, a) => { done = rkSettle(g, a, R, T, c); }); await rkLog(x.id, done); } catch {}
    }
    await board(prev, d => { d.swept = true; });
  }
  const bd = (await getDoc('crr', String(R.n)).catch(() => null))?.data || { bets: [] };
  const nx = ph === 'bet' ? null : (await getDoc('crr', String(R.n + 1)).catch(() => null))?.data;
  let my = null, bal = null;
  if (u) {
    const r = await withTg(u, (g, a) => { const x = rkSettle(g, a, R, T, c); if (!x) return { abort: true, g, a }; my = x; });
    if (my) await rkLog(u, my);
    const b = r.g.rk; my = b && { n: b.n, stake: b.stake, auto: b.auto, out: b.out || 0, back: b.back || 0, done: !!b.done }; bal = balC(r.a);
  }
  const hist = []; for (let i = ph === 'end' ? R.n : R.n - 1; hist.length < 20 && i > 0; i--) hist.push(cpOf(i));
  const pub = l => (l || []).map(x => ({ nm: x.nm, stake: x.stake, auto: x.auto || 0, out: x.out || 0, me: x.id === u }));
  return { now: T, round: { n: R.n, phase: ph, start: R.start, launch: R.launch, end: ph === 'end' ? R.end : undefined, next: ph === 'end' ? R.next : undefined, cp: ph === 'end' ? R.cp : undefined },
    bets: pub(bd.bets), queued: nx ? pub(nx.bets).length : 0, hist, my, balance: bal, conf: { on: c.crash.on } };
}
export async function rocketBet(u, b) {
  const c = await conf(); if (!c.crash.on) throw new Fail('Rocket Rush is closed right now.', 403, { code: 'closed' });
  const stake = stakeOf(b, c), auto = b.auto ? Math.round(Number(b.auto) * 100) / 100 : 0;
  if (auto && (!(auto >= 1.01) || auto > CRASH_MAX)) throw new Fail('Auto cash-out from x1.01 to x10,000.', 400, { code: 'bad_auto' });
  const T = now(), R = await roundAt(T), n = T < R.launch ? R.n : R.n + 1;
  let done = null, nm = '';
  const r = await withTg(u, (g, a) => {
    done = rkSettle(g, a, R, T, c);
    if (g.rk && !g.rk.done) throw new Fail(g.rk.n === n ? 'You already have a stake in this round.' : 'Your rocket is still flying.', 400, { code: 'busy' });
    const real = take(a, stake); nm = mask(a.anon || a.display || a.username);
    g.rk = { n, stake, real, auto, at: T, done: false };
  });
  await rkLog(u, done);
  await board(n, d => { d.bets = d.bets.filter(x => x.id !== u); d.bets.push({ id: u, nm, stake, auto }); });
  return { my: { n, stake, auto, done: false, out: 0, back: 0 }, next: n !== R.n, balance: balC(r.a) };
}
export async function rocketCash(u) {
  const c = await conf(), T = now(), R = await roundAt(T);
  let out = null, done = null;
  const r = await withTg(u, (g, a) => {
    done = rkSettle(g, a, R, T, c); if (done) return;
    const b = g.rk; if (!b || b.done) throw new Fail('No stake in this round.', 400, { code: 'none' });
    if (b.n > R.n || T < R.launch) {                                    // not launched yet: cancel and refund
      give(a, b.stake, b.real / b.stake); g.rk = null; out = { cancel: true, n: b.n }; return;
    }
    const m = Math.floor(crashAt(T - R.launch) * 100) / 100;
    b.out = m; b.back = pay(b.stake, m, c); b.done = true; give(a, b.back, b.real / b.stake);
    pushHist(g, { game: 'crash', id: 'RR-' + b.n, at: b.at, stake: b.stake, back: b.back, net: b.back - b.stake, detail: { cp: R.cp, out: m, n: b.n } });
    out = { ...b }; done = { ...b, cp: R.cp };
  });
  await rkLog(u, done);
  if (out?.cancel) await board(out.n, d => { d.bets = d.bets.filter(x => x.id !== u); });
  else if (out) await board(out.n, d => { const x = d.bets.find(y => y.id === u); if (x) { x.out = out.out; x.back = out.back; } });
  const b = r.g.rk;
  return { cancel: !!out?.cancel, my: b && { n: b.n, stake: b.stake, auto: b.auto, out: b.out || 0, back: b.back || 0, done: !!b.done }, balance: balC(r.a) };
}

// =============== Mine Field ===============
// round: g.mf = { id, k, at, stake, real, b (bombs a row), rows (hidden until it ends), path: [tile per row], done, back, hit }
export const mfView = r => r && { id: r.id, at: r.at, stake: r.stake, b: r.b, path: r.path, done: !!r.done, back: r.back || 0, hit: r.hit ?? -1, mult: mfMult(r.b, r.path.length), next: r.path.length < MF_ROWS ? mfMult(r.b, r.path.length + 1) : 0, rows: r.done ? r.rows : undefined };
function rowBombs(b) { const t = [0, 1, 2, 3, 4]; for (let i = 4; i > 0; i--) { const j = rint(i + 1); [t[i], t[j]] = [t[j], t[i]]; } return t.slice(0, b).sort(); }
function mfEnd(g, a, back) {
  const r = g.mf; r.done = true; r.back = back; give(a, back, r.real / r.stake);
  pushHist(g, { game: 'mines', id: r.id, at: r.at, stake: r.stake, back, net: back - r.stake, detail: { b: r.b, steps: r.path.length } });
}
const mfLog = (u, r) => r && events([ev(u, 'mines', r.stake, r.back, { round: r.id, b: r.b, steps: r.path.length })]);
export async function mfStart(u, b) {
  const c = await conf(); if (!c.mines.on) throw new Fail('Mine Field is closed right now.', 403, { code: 'closed' });
  const stake = stakeOf(b, c), nb = Math.round(Number(b.b)), k = String(b.k || '').slice(0, 40);
  if (!(nb >= 1 && nb <= 3)) throw new Fail('Choose 1, 2 or 3 bombs a row.', 400, { code: 'bad_mines' });
  const r = await withTg(u, (g, a) => {
    if (g.mf && g.mf.k === k && k) return;
    if (g.mf && !g.mf.done) throw new Fail('Finish your current round first.', 400, { code: 'busy' });
    const real = take(a, stake);
    g.mf = { id: 'MF-' + randHex(5).toUpperCase(), k, at: now(), stake, real, b: nb, rows: Array.from({ length: MF_ROWS }, () => rowBombs(nb)), path: [], done: false };
  });
  return { round: mfView(r.g.mf), balance: balC(r.a) };
}
export async function mfStep(u, b) {
  const c = await conf(), cell = Math.round(Number(b.cell));
  if (!(cell >= 0 && cell < MF_COLS)) throw new Fail('Pick a tile in the next row.', 400, { code: 'bad_cell' });
  let ended = null;
  const r = await withTg(u, (g, a) => {
    ended = null;
    const m = g.mf; if (!m || m.done) throw new Fail('Press Start first.', 400, { code: 'none' });
    if (b.row != null && Number(b.row) !== m.path.length) return;          // a repeated tap on a row already played
    const row = m.path.length;
    if (m.rows[row].includes(cell)) { m.hit = cell; m.path.push(cell); m.lost = true; mfEnd(g, a, 0); ended = m; return; }
    m.path.push(cell);
    if (m.path.length === MF_ROWS) { mfEnd(g, a, pay(m.stake, mfMult(m.b, MF_ROWS), c)); ended = m; }
  });
  await mfLog(u, ended);
  return { round: mfView(r.g.mf), balance: balC(r.a) };
}
export async function mfCash(u) {
  const c = await conf(); let ended = null;
  const r = await withTg(u, (g, a) => {
    ended = null;
    const m = g.mf; if (!m || m.done) throw new Fail('No round to collect.', 400, { code: 'none' });
    if (!m.path.length) throw new Fail('Take at least one step first.', 400, { code: 'early' });
    mfEnd(g, a, pay(m.stake, mfMult(m.b, m.path.length), c)); ended = m;
  });
  await mfLog(u, ended);
  return { round: mfView(r.g.mf), balance: balC(r.a) };
}

// =============== Gold Drop ===============
export async function plinkoDrop(u, b) {
  const c = await conf(); if (!c.plinko.on) throw new Fail('Gold Drop is closed right now.', 403, { code: 'closed' });
  const stake = stakeOf(b, c), rows = Number(b.rows), risk = String(b.risk);
  const tab = PLINKO[rows]?.[risk]; if (!tab) throw new Fail('Choose 8 to 16 lines and a risk level.', 400, { code: 'bad_board' });
  let out;
  const r = await withTg(u, (g, a) => {
    const real = take(a, stake);
    const path = Array.from({ length: rows }, () => rint(2));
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
  return { ...view2(g, game), ...view3(g, game), ...view4(g, game), ...view5(g, game), conf: { min: c.min, max: c.max, maxWin: c.maxWin, on: Object.fromEntries(INSTANT_IDS.map(k => [k, c[k].on])) }, balance: p ? balC(p.data) : 0, mines: mfView(g.mf), ladders: { 1: mfLadder(1), 2: mfLadder(2), 3: mfLadder(3) }, tables: PLINKO, hist: (g.hist || []).filter(h => !game || h.game === game).slice(0, 15), now: now() };
}
