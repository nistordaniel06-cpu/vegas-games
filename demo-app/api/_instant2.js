// r37.13 More instant games, the same rules as _instant.js: the server decides, whole cents, stake and round in one atomic write.
//   jacks / deuces  video poker: 5 cards, hold any, the rest are changed once. Returns with best play, counted over all hands: 96.7% / 96.5%
//   keno            1 to 10 numbers of 80, 20 are drawn (96-97.5% each, exact)
//   hilo            guess the next card; 0.97 / (chance of every correct guess), Collect at any time
//   dice            0.00-99.99 under or over a line; pays 0.97 / chance
//   dice3           three dice: total, small / big, odd / even, single number, pair, triple (95.5-97.3%)
// Names, tables, art and code are our own.
import { Fail, now, randHex, events } from './_core.js';
import { withTg, rint } from './_tables.js';
import { take, give, balC } from './_twallet.js';
import { conf, stakeOf, pay, pushHist, ev, EDGE } from './_instant.js';

const R = '23456789TJQKA', SU = 'shdc', DECK = [...R].flatMap(r => [...SU].map(s => r + s)), id = p => p + '-' + randHex(5).toUpperCase();
const draw = n => { const d = [...DECK]; for (let i = 0; i < n; i++) { const j = i + rint(d.length - i); [d[i], d[j]] = [d[j], d[i]]; } return d.slice(0, n); };
const open = (c, k, name) => { if (!c[k].on) throw new Fail(`${name} is closed right now.`, 403, { code: 'closed' }); };
const key = b => String(b.k || '').slice(0, 40);
function end(g, a, r, game, back, detail) { r.done = true; r.back = back; give(a, back, r.stake ? r.real / r.stake : 0); pushHist(g, { game, id: r.id, at: r.at, stake: r.stake, back, net: back - r.stake, detail }); }

// ---------- video poker ----------
export const VP = {
  jacks: [['royal', 500], ['sflush', 60], ['four', 25], ['full', 8], ['flush', 5], ['straight', 4], ['three', 3], ['twopair', 2], ['jacks', 1]],
  deuces: [['royal', 500], ['fourdeuces', 100], ['wildroyal', 25], ['five', 16], ['sflush', 13], ['four', 4], ['full', 3], ['flush', 3], ['straight', 2], ['three', 1]]
};
export function vpRank(cards, wild) {
  const cs = wild ? cards.filter(c => c[0] !== '2') : cards, w = cards.length - cs.length, v = cs.map(c => R.indexOf(c[0])), cnt = {}; v.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
  const n = Object.values(cnt).sort((a, b) => b - a), m = n[0] || 0, flush = new Set(cs.map(c => c[1])).size <= 1, uniq = m <= 1;
  const fits = lo => v.every(x => x >= lo && x < lo + 5), royal = uniq && fits(8), straight = uniq && ([0, 1, 2, 3, 4, 5, 6, 7, 8].some(fits) || v.every(x => x === 12 || x <= 3));
  if (!wild) return flush && royal ? 'royal' : flush && straight ? 'sflush' : m === 4 ? 'four' : m === 3 && n[1] === 2 ? 'full' : flush ? 'flush' : straight ? 'straight' : m === 3 ? 'three' : m === 2 && n[1] === 2 ? 'twopair' : m === 2 && Object.keys(cnt).some(k => cnt[k] === 2 && k >= 9) ? 'jacks' : '';
  return !w && flush && royal ? 'royal' : w === 4 ? 'fourdeuces' : flush && royal ? 'wildroyal' : m + w === 5 ? 'five' : flush && straight ? 'sflush' : m + w === 4 ? 'four' : (!w && m === 3 && n[1] === 2) || (w === 1 && m === 2 && n[1] === 2) ? 'full' : flush ? 'flush' : straight ? 'straight' : m + w === 3 ? 'three' : '';
}
export const vpPay = (g, h) => VP[g].find(x => x[0] === h)?.[1] || 0;
const vpView = r => r && { id: r.id, game: r.game, stake: r.stake, cards: r.cards, hold: r.hold, hand: vpRank(r.cards, r.game === 'deuces'), done: !!r.done, back: r.back || 0 };
export async function vpDeal(u, b) {
  const c = await conf(), game = b.game === 'deuces' ? 'deuces' : 'jacks'; open(c, game, 'Video poker'); const stake = stakeOf(b, c), k = key(b);
  const r = await withTg(u, (g, a) => {
    if (g.vp && k && g.vp.k === k) return; if (g.vp && !g.vp.done) throw new Fail('Finish your current hand first.', 400, { code: 'busy' });
    const real = take(a, stake), d = draw(10); g.vp = { id: id('VP'), k, game, at: now(), stake, real, cards: d.slice(0, 5), next: d.slice(5), done: false };
  });
  return { round: vpView(r.g.vp), balance: balC(r.a) };
}
export async function vpDraw(u, b) {
  const c = await conf(), hold = [...new Set((Array.isArray(b.hold) ? b.hold : []).map(Number))]; if (hold.some(i => !(i >= 0 && i < 5 && Number.isInteger(i)))) throw new Fail('Choose cards from your hand.', 400, { code: 'bad_hold' });
  let done = null; const r = await withTg(u, (g, a) => {
    done = null; const m = g.vp; if (!m) throw new Fail('Press Deal first.', 400, { code: 'none' }); if (b.id && b.id !== m.id) throw new Fail('This hand is over.', 400, { code: 'none' }); if (m.done) return;
    m.cards = m.cards.map((x, i) => hold.includes(i) ? x : m.next[i]); m.hold = hold; const h = vpRank(m.cards, m.game === 'deuces'); delete m.next; end(g, a, m, m.game, pay(m.stake, vpPay(m.game, h), c), { hand: h, cards: m.cards.join(' ') }); done = { ...m, h };
  });
  if (done) await events([ev(u, done.game, done.stake, done.back, { round: done.id, hand: done.h, cards: done.cards.join(' ') })]);
  return { round: vpView(r.g.vp), balance: balC(r.a) };
}

// ---------- keno ----------
export const KENO = { 1: { 1: 3.85 }, 2: { 2: 16 }, 3: { 2: 2.7, 3: 42.5 }, 4: { 2: 1.85, 3: 5.5, 4: 110 }, 5: { 3: 3.5, 4: 20, 5: 660 }, 6: { 3: 1.5, 4: 8, 5: 90, 6: 2000 }, 7: { 3: 1.1, 4: 3.9, 5: 28, 6: 240, 7: 6300 }, 8: { 4: 3.2, 5: 14, 6: 98, 7: 1100, 8: 10000 }, 9: { 4: 1.4, 5: 7, 6: 41, 7: 345, 8: 4000, 9: 10000 }, 10: { 0: 3.6, 5: 3.6, 6: 21, 7: 120, 8: 1100, 9: 4800, 10: 10000 } };
export async function kenoPlay(u, b) {
  const c = await conf(); open(c, 'keno', 'Vegas Keno'); const stake = stakeOf(b, c), picks = [...new Set((Array.isArray(b.picks) ? b.picks : []).map(Number))];
  if (!picks.length || picks.length > 10 || picks.length !== b.picks.length || picks.some(n => !(Number.isInteger(n) && n >= 1 && n <= 80))) throw new Fail('Choose 1 to 10 numbers.', 400, { code: 'bad_picks' });
  let out; const r = await withTg(u, (g, a) => {
    const real = take(a, stake), d = Array.from({ length: 80 }, (_, i) => i + 1); for (let i = 0; i < 20; i++) { const j = i + rint(80 - i); [d[i], d[j]] = [d[j], d[i]]; }
    const drawn = d.slice(0, 20), hits = picks.filter(n => drawn.includes(n)).length, mult = KENO[picks.length][hits] || 0; out = { id: id('KN'), at: now(), stake, real, picks, drawn, hits, mult }; end(g, a, out, 'keno', pay(stake, mult, c), { n: picks.length, hits, mult });
  });
  await events([ev(u, 'keno', stake, out.back, { round: out.id, picks: picks.length, hits: out.hits, mult: out.mult })]); delete out.real; return { round: out, balance: balC(r.a) };
}

// ---------- higher or lower ---------- (a fresh card from a full deck every time)
export const HL_MAX = 20, HL_SKIPS = 10;
export function hlOdds(card) { const v = R.indexOf(card[0]); return { hi: v === 12 ? 1 / 13 : v === 0 ? 12 / 13 : (13 - v) / 13, lo: v === 0 ? 1 / 13 : v === 12 ? 12 / 13 : (v + 1) / 13 }; }   // hi: the same or higher (a 2: only higher; an ace: only the same); lo: mirrored
export const hlWins = (card, next, dir) => { const v = R.indexOf(card[0]), x = R.indexOf(next[0]); return dir === 'hi' ? (v === 0 ? x > 0 : x >= v) : (v === 12 ? x < 12 : x <= v); };
const hlMult = f => Math.floor(EDGE * f * 100 + 1e-7) / 100;
const hlView = r => { if (!r) return r; const o = hlOdds(r.card); return { id: r.id, stake: r.stake, card: r.card, log: r.log, n: r.n, skips: HL_SKIPS - r.skips, mult: r.n ? hlMult(r.f) : 0, hi: hlMult(r.f / o.hi), lo: hlMult(r.f / o.lo), pHi: o.hi, pLo: o.lo, done: !!r.done, back: r.back || 0 }; };
const one = () => DECK[rint(52)];
export async function hlStart(u, b) {
  const c = await conf(); open(c, 'hilo', 'High Card'); const stake = stakeOf(b, c), k = key(b);
  const r = await withTg(u, (g, a) => { if (g.hl && k && g.hl.k === k) return; if (g.hl && !g.hl.done) throw new Fail('Finish your current round first.', 400, { code: 'busy' }); const real = take(a, stake); g.hl = { id: id('HC'), k, at: now(), stake, real, card: one(), log: [], n: 0, f: 1, skips: 0, done: false }; });
  return { round: hlView(r.g.hl), balance: balC(r.a) };
}
const hlLive = g => { const m = g.hl; if (!m || m.done) throw new Fail('Press Start first.', 400, { code: 'none' }); return m; };
export async function hlPick(u, b) {
  const c = await conf(), dir = b.dir === 'lo' ? 'lo' : b.dir === 'hi' ? 'hi' : ''; if (!dir) throw new Fail('Choose higher or lower.', 400, { code: 'bad_dir' });
  let done = null; const r = await withTg(u, (g, a) => {
    done = null; const m = hlLive(g); if (b.n != null && Number(b.n) !== m.n + m.skips) return;   // a repeated tap
    const o = hlOdds(m.card)[dir], next = one(), won = hlWins(m.card, next, dir); m.log.push({ c: m.card, d: dir }); m.card = next;
    if (!won) { m.lost = true; end(g, a, m, 'hilo', 0, { n: m.n }); done = m; return; }
    m.n++; m.f /= o; if (m.n >= HL_MAX || m.stake * hlMult(m.f) >= c.maxWin) { end(g, a, m, 'hilo', pay(m.stake, hlMult(m.f), c), { n: m.n, mult: hlMult(m.f) }); done = m; }
  });
  if (done) await events([ev(u, 'hilo', done.stake, done.back, { round: done.id, guesses: done.n })]); return { round: hlView(r.g.hl), balance: balC(r.a) };
}
export async function hlSkip(u, b) {
  const r = await withTg(u, g => { const m = hlLive(g); if (b.n != null && Number(b.n) !== m.n + m.skips) return; if (m.skips >= HL_SKIPS) throw new Fail('No more skips in this round.', 400, { code: 'skips' }); m.log.push({ c: m.card, d: 'skip' }); m.skips++; m.card = one(); });
  return { round: hlView(r.g.hl), balance: balC(r.a) };
}
export async function hlCash(u) {
  const c = await conf(); let done = null; const r = await withTg(u, (g, a) => { done = null; const m = hlLive(g); if (!m.n) throw new Fail('Guess one card first.', 400, { code: 'early' }); end(g, a, m, 'hilo', pay(m.stake, hlMult(m.f), c), { n: m.n, mult: hlMult(m.f) }); done = m; });
  if (done) await events([ev(u, 'hilo', done.stake, done.back, { round: done.id, guesses: done.n })]); return { round: hlView(r.g.hl), balance: balC(r.a) };
}

// ---------- one number, 0.00-99.99 ----------
export const diceMult = p => Math.floor(EDGE * 100 / p * 100 + 1e-7) / 100;
export async function diceRoll(u, b) {
  const c = await conf(); open(c, 'dice', 'Lucky Line'); const stake = stakeOf(b, c), p = Number(b.p), over = b.dir === 'over'; if (!(Number.isInteger(p) && p >= 2 && p <= 95)) throw new Fail('Choose a chance from 2% to 95%.', 400, { code: 'bad_chance' });
  let out; const r = await withTg(u, (g, a) => { const real = take(a, stake), n = rint(10000), won = over ? n >= 10000 - p * 100 : n < p * 100, mult = won ? diceMult(p) : 0; out = { id: id('LL'), at: now(), stake, real, p, dir: over ? 'over' : 'under', n: n / 100, mult }; end(g, a, out, 'dice', pay(stake, mult, c), { n: n / 100, p, dir: out.dir, mult }); });
  await events([ev(u, 'dice', stake, out.back, { round: out.id, n: out.n, p, dir: out.dir })]); delete out.real; return { round: out, balance: balC(r.a) };
}

// ---------- three dice ---------- returns include the stake
const TOT = { 4: 69, 5: 34.5, 6: 20.7, 7: 13.8, 8: 9.9, 9: 8.3, 10: 7.7, 11: 7.7, 12: 8.3, 13: 9.9, 14: 13.8, 15: 20.7, 16: 34.5, 17: 69 };
export const D3 = { small: 2, big: 2, odd: 2, even: 2, any: 34.5, ...Object.fromEntries(Object.entries(TOT).map(([k, v]) => ['t' + k, v])), ...Object.fromEntries([1, 2, 3, 4, 5, 6].flatMap(n => [['n' + n, [0, 2, 3, 12]], ['p' + n, 12.9], ['x' + n, 207]])) };
export function d3Pay(spot, d) {
  const t = d[0] + d[1] + d[2], trip = d[0] === d[1] && d[1] === d[2], n = +spot.slice(1), c = d.filter(x => x === n).length, v = D3[spot];
  if (spot === 'small') return !trip && t <= 10 ? v : 0; if (spot === 'big') return !trip && t >= 11 ? v : 0; if (spot === 'odd') return !trip && t % 2 ? v : 0; if (spot === 'even') return !trip && t % 2 === 0 ? v : 0; if (spot === 'any') return trip ? v : 0;
  return spot[0] === 't' ? (t === n ? v : 0) : spot[0] === 'n' ? v[c] : spot[0] === 'p' ? (c >= 2 ? v : 0) : c === 3 ? v : 0;
}
export async function dice3Roll(u, b) {
  const c = await conf(); open(c, 'dice3', 'Three Dice'); const bets = Object.entries(b.bets && typeof b.bets === 'object' && !Array.isArray(b.bets) ? b.bets : {});
  if (!bets.length || bets.length > 60 || bets.some(([k, v]) => !Object.hasOwn(D3, k) || !Number.isInteger(v) || v < c.min)) throw new Fail(`Place a chip of at least €${(c.min / 100).toFixed(2)}.`, 400, { code: 'bad_bets' });
  const stake = stakeOf({ stake: bets.reduce((t, x) => t + x[1], 0) }, c); let out;
  const r = await withTg(u, (g, a) => { const real = take(a, stake), dice = [1 + rint(6), 1 + rint(6), 1 + rint(6)], wins = {}; let back = 0; for (const [k, v] of bets) { const w = Math.floor(v * d3Pay(k, dice) + 1e-6); if (w) { wins[k] = w; back += w; } } out = { id: id('TD'), at: now(), stake, real, dice, wins }; end(g, a, out, 'dice3', Math.min(c.maxWin, back), { dice: dice.join('-') }); });
  await events([ev(u, 'dice3', stake, out.back, { round: out.id, dice: out.dice.join('-'), bets: Object.fromEntries(bets) })]); delete out.real; return { round: out, balance: balC(r.a) };
}

export function view2(g, game) { return game === 'jacks' || game === 'deuces' ? { vp: g.vp && (g.vp.game === game || !g.vp.done) ? vpView(g.vp) : null, table: VP[game] } : game === 'keno' ? { keno: KENO } : game === 'hilo' ? { hl: g.hl && !g.hl.done ? hlView(g.hl) : null, max: HL_MAX } : game === 'dice3' ? { d3: D3 } : {}; }
