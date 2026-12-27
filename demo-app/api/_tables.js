// Table games (Blackjack, European roulette, Texas Hold'em): settings, the table state, Blackjack and roulette.
// Poker tables are in _poker.js. The server decides every result; the browser only sends choices.
// Money: integer cents. r36.14: the tables play from the account balance (doc player/<username>, Cash then
// Bonus, as the slots; see _twallet.js). doc tg/<username> keeps only the table state (rounds, history, seats);
// its old `demo` play credits are no longer used and are not paid out.
import crypto from 'node:crypto';
import { Fail, now, randHex, events, getDoc } from './_core.js';
import { updateMany } from './_db.js';
import { balC, take, give } from './_twallet.js';
import { BJ, RL, decks, shuffle, bjValue, tenValue, isNatural, betInfo, rlSettle, WHEEL } from '../js/tables/core.js';

export const rint = n => crypto.randomInt(0, n);        // uniform, from the OS secure source
export const DEMO_START = 100000;                         // €1,000 of play credits
export const REFILL_BELOW = 10000;                        // a refill is offered under €100
const HIST = 30;

// r36.51 Instant games (see _instant.js): on/off per game, stake limits and the biggest win of one round, in cents
export const INSTANT_IDS = ['crash', 'mines', 'plinko', 'jacks', 'deuces', 'keno', 'hilo', 'dice', 'dice3', 'dt', 'tcp', 'scratch', 'bingo', 'derby', 'rbingo', 'reddog', 'stud', 'kenolive'];   // r37.13
export const defaultInstant = () => ({ ...Object.fromEntries(INSTANT_IDS.map(k => [k, { on: true }])), min: 10, max: 10000, maxWin: 1000000 });
export function cleanInstant(v) {
  const n = (x, lo, hi, what) => { const c = Math.round(Number(x)); if (!Number.isFinite(c) || c < lo || c > hi) throw new Fail(`${what} must be between €${lo / 100} and €${hi / 100}.`); return c; };
  const min = n(v.min, 10, 100000, 'Instant games minimum stake'), max = n(v.max, min, 1000000, 'Instant games maximum stake');
  return { ...Object.fromEntries(INSTANT_IDS.map(k => [k, { on: v[k]?.on !== false }])), min, max, maxWin: n(v.maxWin, max, 100000000, 'Maximum win per round') };
}
// ---------- settings (cfg/tables). A round keeps the rules it started with. ----------
export function defaultTables() {
  return {
    instant: defaultInstant(),
    wallet: 'account',           // r36.14: the account balance (Cash, then Bonus), as the slots
    blackjack: { on: true, min: BJ.min, max: BJ.max },
    roulette: { on: true, min: RL.min, maxTotal: RL.maxTotal },
    poker: {
      on: true, rake: 0,
      tables: [
        { id: 'p1', name: 'Vegas Lounge', sb: 50, bb: 100, minBuy: 2000, maxBuy: 20000, turnSec: 20, on: true },
        { id: 'p2', name: 'High Roller', sb: 100, bb: 200, minBuy: 4000, maxBuy: 40000, turnSec: 20, on: true },
        { id: 'o1', name: 'Omaha Lounge', sb: 50, bb: 100, minBuy: 2000, maxBuy: 20000, turnSec: 25, on: true, omaha: true }
      ],
      v: 2
    },
    duel: { on: true }           // r37.20 slot duels (no stake, no prize)
  };
}
let cache = { at: 0, s: null };
export async function tableSettings(fresh) {
  if (!fresh && cache.s && now() - cache.at < 10000) return cache.s;
  const d = await getDoc('cfg', 'tables'), def = defaultTables();
  const s = d ? { ...def, ...d.data, blackjack: { ...def.blackjack, ...d.data.blackjack }, roulette: { ...def.roulette, ...d.data.roulette }, poker: { ...def.poker, ...d.data.poker } } : def;
  if (d?.data.instant) s.instant = { ...def.instant, ...d.data.instant };   // r37.21: games added after the last save are listed too
  // r37.20: settings saved before Omaha existed get its table once; after the next save the owner's own list is what counts
  if (d?.data.poker && !d.data.poker.v) s.poker = { ...s.poker, tables: [...s.poker.tables, ...def.poker.tables.filter(t => t.omaha && !s.poker.tables.some(x => x.id === t.id))] };
  cache = { at: now(), s }; return s;
}
export const dropCache = () => { cache = { at: 0, s: null }; };
const cents = (v, what) => { const c = Math.round(Number(v)); if (!Number.isFinite(c) || c <= 0 || Math.abs(c - Number(v)) > 1e-9) throw new Fail(`${what}: whole cents only.`); return c; };
// admin: validate a settings change
export function cleanTables(v, cur) {
  const n = (x, lo, hi, what) => { const c = Math.round(Number(x)); if (!Number.isFinite(c) || c < lo || c > hi) throw new Fail(`${what} must be between €${lo / 100} and €${hi / 100}.`); return c; };
  const euro = (x, lo, hi, what) => { const c = n(x, lo, hi, what); if (c % 100) throw new Fail(`${what} must be a whole number of euros.`); return c; };
  const bj = v.blackjack || cur.blackjack, rl = v.roulette || cur.roulette, pk = v.poker || cur.poker;
  const out = {
    wallet: 'account',
    blackjack: { on: !!bj.on, min: euro(bj.min, 100, 100000, 'Blackjack minimum'), max: 0 },
    roulette: { on: !!rl.on, min: euro(rl.min, 100, 100000, 'Roulette minimum'), maxTotal: 0 },
    poker: { on: !!pk.on, rake: 0, tables: [], v: 2 },
    duel: { on: (v.duel || cur.duel)?.on !== false },
    instant: cleanInstant(v.instant || cur.instant || defaultInstant())
  };
  out.blackjack.max = euro(bj.max, out.blackjack.min, 1000000, 'Blackjack maximum');
  out.roulette.maxTotal = euro(rl.maxTotal, out.roulette.min, 1000000, 'Roulette maximum per spin');
  const ids = new Set();
  for (const t of (pk.tables || []).slice(0, 8)) {
    const id = String(t.id || '').replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'p' + randHex(2);
    if (ids.has(id)) throw new Fail('Two poker tables have the same id.'); ids.add(id);
    const bb = n(t.bb, 2, 100000, 'Big blind'), sb = n(t.sb, 1, bb, 'Small blind');
    const minBuy = n(t.minBuy, bb * 10, 10000000, 'Minimum buy-in'), maxBuy = n(t.maxBuy, minBuy, 10000000, 'Maximum buy-in');
    out.poker.tables.push({ id, name: String(t.name || 'Table').slice(0, 24), sb, bb, minBuy, maxBuy, turnSec: Math.round(n(t.turnSec * 100, 1000, 6000, 'Turn time') / 100), on: t.on !== false, ...(t.omaha ? { omaha: true } : {}) });
  }
  if (!out.poker.tables.length) throw new Fail('Keep at least one poker table.');
  return out;
}

// ---------- table state (one doc per player: tg/<username>) + the account balance ----------
const blankTg = () => ({ shoe: null, bj: null, rl: null, hist: [], px: [], seats: {} });
export const tgOf = d => { const g = { ...blankTg(), ...(d || {}) }; delete g.demo; return g; };   // r36.14: old play credits dropped
// read-change-write the table state and the account together (all or nothing); fn(g, a)
export async function withTg(u, fn) {
  const r = await updateMany([['tg', u], ['player', u]], async ds => {
    if (!ds[1]) throw new Fail('Please sign in again.', 401, { code: 'auth' });
    ds[0] = tgOf(ds[0]); return fn(ds[0], ds[1]);
  });
  return r.abort ? r : r.out && r.out.abort ? r.out : { g: r.datas[0], a: r.datas[1], out: r.out };
}
const pushHist = (g, row) => { g.hist = [row, ...(g.hist || [])].slice(0, HIST); };
// `demo` keeps its old name for the app: it is now the account balance in cents
export function walletView(g, a) { return { wallet: 'account', demo: a ? balC(a) : 0, canRefill: false, seats: g?.seats || {} }; }
export async function walletOf(u) { const [d, p] = await Promise.all([getDoc('tg', u), getDoc('player', u)]); return walletView(tgOf(d?.data), p?.data); }
export async function refill() { throw new Fail('Table games use your account balance now.', 400, { code: 'refill_gone' }); }

// ================= Blackjack =================
// Six decks · dealer stands on every 17 (soft 17 too) · dealer peeks with an ace or a ten up · natural 3:2 ·
// win 1:1 · push returns the stake · Double on the first two cards of a hand (not after splitting aces) ·
// one split of two cards of the same rank · split aces get one card each · 21 after a split pays 1:1.
const bjRules = c => ({ decks: BJ.decks, s17: true, peek: true, natural: '3:2', doubleAny2: true, splits: 1, splitAcesOneCard: true, min: c.min, max: c.max });
function draw(g) {
  if (!g.shoe || g.shoe.cards.length < BJ.decks * 52 * (1 - BJ.reshuffleAt)) g.shoe = { id: randHex(4), cards: shuffle(decks(BJ.decks), rint) };
  return g.shoe.cards.pop();
}
const handTotal = h => bjValue(h.cards).total;
export function bjView(r) {
  if (!r) return null;
  const hideHole = r.status === 'play';
  const dealer = hideHole ? [r.dealer[0], null] : r.dealer;
  return { id: r.id, status: r.status, seq: r.seq, bet: r.bet, rules: r.rules, at: r.at, dealer, dealerTotal: hideHole ? bjValue([r.dealer[0]]).total : bjValue(r.dealer).total,
    hands: r.hands.map(h => ({ cards: h.cards, bet: h.bet, doubled: h.doubled, split: h.split, done: h.done, total: handTotal(h), soft: bjValue(h.cards).soft, result: h.result || null, back: h.back ?? null })),
    active: r.active, options: r.status === 'play' ? bjOptions(r) : [], staked: r.staked, back: r.back ?? null, peeked: r.peeked || false,
    // r36.69 insurance: 'offer' while the player must answer, then 'taken' / 'declined'; cost = half the bet; back once the hand is over
    ins: r.ins || null, insCost: Math.floor(r.bet / 2), insBet: r.insBet || 0, insBack: r.status === 'done' && r.insBet ? (r.insBack || 0) : null };
}
function bjOptions(r, g) {
  if (r.ins === 'offer') return ['insure', 'noinsure'];     // the dealer shows an Ace: answer first
  const h = r.hands[r.active]; if (!h || h.done) return [];
  const o = ['hit', 'stand'];
  if (h.cards.length === 2 && !(h.split && h.cards[0][0] === 'A')) o.push('double');
  if (r.hands.length === 1 && h.cards.length === 2 && h.cards[0][0] === h.cards[1][0]) o.push('split');
  if (r.hands.length === 1 && h.cards.length === 2 && !h.split) o.push('surrender');   // r36.72 late surrender: first decision only, half the bet back
  return o;
}
function bjNext(g, a, r) {
  // move to the next hand that still needs decisions; when none, the dealer plays and the round settles
  while (r.active < r.hands.length && r.hands[r.active].done) r.active++;
  if (r.active < r.hands.length) {
    const h = r.hands[r.active];
    if (h.cards.length === 1) { h.cards.push(draw(g)); if (h.split && h.cards[0][0] === 'A') { h.done = true; return bjNext(g, a, r); } }
    if (handTotal(h) >= 21) { h.done = true; return bjNext(g, a, r); }
    return;
  }
  bjSettle(g, a, r);
}
function bjSettle(g, a, r) {
  const live = r.hands.some(h => !h.surr && handTotal(h) <= 21 && !(isNatural(h.cards, h.split)));
  if (live) while (bjValue(r.dealer).total < 17) r.dealer.push(draw(g));     // stands on all 17s
  const d = bjValue(r.dealer).total, dNat = isNatural(r.dealer, false);
  let back = 0;
  for (const h of r.hands) {
    const t = handTotal(h), nat = isNatural(h.cards, h.split);
    let res, ret;
    if (h.surr) { res = 'surrender'; ret = h.bet / 2; }
    else if (t > 21) { res = 'bust'; ret = 0; }
    else if (nat && !dNat) { res = 'blackjack'; ret = h.bet * 5 / 2; }              // 3:2 → stake × 2.5 back
    else if (dNat && !nat) { res = 'lose'; ret = 0; }
    else if (nat && dNat) { res = 'push'; ret = h.bet; }
    else if (d > 21 || t > d) { res = 'win'; ret = h.bet * 2; }
    else if (t === d) { res = 'push'; ret = h.bet; }
    else { res = 'lose'; ret = 0; }
    h.result = res; h.back = ret; h.done = true; back += ret;
  }
  back += r.insBack || 0;                                  // insurance: stake back plus 2:1 when the dealer had Blackjack
  r.status = 'done'; r.back = back; r.endAt = now();
  if (r.w === 'acct') give(a, back, r.staked > 0 ? Math.min(1, (r.real || 0) / r.staked) : 0);   // a hand dealt with the old play credits pays nothing into the account
  pushHist(g, { game: 'blackjack', id: r.id, at: r.endAt, stake: r.staked, back, net: back - r.staked, detail: { dealer: r.dealer, hands: r.hands.map(h => ({ cards: h.cards, bet: h.bet, result: h.result })), ...(r.insBet ? { insurance: { bet: r.insBet, back: r.insBack || 0 } } : {}) } });
}
export async function bjDeal(u, b) {
  const s = await tableSettings(); if (!s.blackjack.on) throw new Fail('Blackjack is closed right now.', 403, { code: 'closed' });
  const bet = cents(b.bet, 'Stake'), k = String(b.k || '').slice(0, 40);
  if (bet % 100) throw new Fail('Stakes are whole euros, so a 3:2 blackjack pays exact cents.', 400, { code: 'bad_stake' });
  if (bet < s.blackjack.min || bet > s.blackjack.max) throw new Fail(`Stake between €${s.blackjack.min / 100} and €${s.blackjack.max / 100}.`, 400, { code: 'limits' });
  const r = await withTg(u, (g, a) => {
    if (g.bj && g.bj.k === k && k) return { again: true };                       // same request again (double tap, retry)
    if (g.bj && g.bj.status === 'play') throw new Fail('Finish the hand on the table first.', 409, { code: 'in_play' });
    const real = take(a, bet);
    const id = 'BJ-' + randHex(5).toUpperCase();
    const p1 = draw(g), d1 = draw(g), p2 = draw(g), d2 = draw(g);
    const rd = { id, k, at: now(), status: 'play', seq: 0, bet, staked: bet, real, w: 'acct', rules: bjRules(s.blackjack), dealer: [d1, d2], hands: [{ cards: [p1, p2], bet, doubled: false, split: false, done: false }], active: 0 };
    g.bj = rd;
    // dealer peeks for blackjack (ace or ten up) before any decision; a natural on either side ends the hand
    const up = d1, dNat = isNatural([d1, d2], false), pNat = isNatural([p1, p2], false);
    // r36.69: an Ace up → insurance is offered first; the hidden card is looked at only after the answer (bjAct)
    if (up[0] === 'A') { rd.ins = 'offer'; return markLog(g); }
    if (up[0] === 'A' || tenValue(up)) rd.peeked = true;
    if ((rd.peeked && dNat) || pNat) { rd.hands[0].done = true; bjSettle(g, a, rd); }
    return markLog(g);
  });
  const g = r.g;
  if (r.out?.log) await logBj(u, g.bj);
  return { round: bjView(g.bj), ...walletView(g, r.a) };
}
export async function bjAct(u, b) {
  const act = String(b.act || ''), seq = Number(b.seq);
  if (!['hit', 'stand', 'double', 'split', 'surrender', 'insure', 'noinsure'].includes(act)) throw new Fail('Unknown move.', 400);
  const r = await withTg(u, (g, a) => {
    const rd = g.bj;
    if (!rd || rd.id !== b.id) throw new Fail('This hand is over.', 409, { code: 'gone' });
    if (rd.status !== 'play' || seq !== rd.seq) return { again: true };          // already applied (double tap / retry)
    if (!bjOptions(rd).includes(act)) throw new Fail('That move is not allowed now.', 400, { code: 'not_allowed' });
    if (act === 'insure' || act === 'noinsure') {
      // insurance costs half the bet and pays 2:1 (stake × 3 back) when the dealer has Blackjack; then the hand goes on as usual
      if (act === 'insure') { const c = Math.floor(rd.bet / 2); rd.real = (rd.real || 0) + take(a, c, 'Not enough balance for insurance.'); rd.staked += c; rd.insBet = c; }
      rd.ins = act === 'insure' ? 'taken' : 'declined'; rd.peeked = true; rd.seq++;
      const dNat = isNatural(rd.dealer, false), pNat = isNatural(rd.hands[0].cards, false);
      if (dNat && rd.insBet) rd.insBack = rd.insBet * 3;
      if (dNat || pNat) { rd.hands[0].done = true; bjSettle(g, a, rd); }
      return markLog(g);
    }
    const h = rd.hands[rd.active];
    if (act === 'hit') { h.cards.push(draw(g)); if (handTotal(h) >= 21) h.done = true; }
    else if (act === 'stand') h.done = true;
    else if (act === 'surrender') { h.surr = true; h.done = true; }
    else if (act === 'double') {
      rd.real = (rd.real || 0) + take(a, h.bet, 'Not enough balance to double.'); rd.staked += h.bet; h.bet *= 2; h.doubled = true; h.cards.push(draw(g)); h.done = true;
    } else if (act === 'split') {
      rd.real = (rd.real || 0) + take(a, h.bet, 'Not enough balance to split.'); rd.staked += h.bet;
      const [c1, c2] = h.cards;
      rd.hands = [{ cards: [c1], bet: h.bet, doubled: false, split: true, done: false }, { cards: [c2], bet: h.bet, doubled: false, split: true, done: false }];
      rd.active = 0;
    }
    rd.seq++;
    bjNext(g, a, rd);
    return markLog(g);
  });
  const g = r.g;
  if (r.out?.log) await logBj(u, g.bj);
  return { round: bjView(g.bj), ...walletView(g, r.a) };
}
// the settled round is logged once: the flag is set in the same write that settled it
const markLog = g => { if (g.bj?.status === 'done' && !g.bj.logged) { g.bj.logged = true; return { log: true }; } };
async function logBj(u, rd) {
  await events([{ kind: 'table', username: u, game: 'blackjack', stake: rd.staked / 100, win: rd.back / 100, meta: { round: rd.id, wallet: 'account', cents: { stake: rd.staked, back: rd.back }, dealer: rd.dealer, hands: rd.hands.map(h => ({ cards: h.cards, bet: h.bet, result: h.result })) } }]);
}

// ================= European roulette =================
export const rlView = r => r && { id: r.id, at: r.at, n: r.n, pocket: r.pocket, bets: r.bets, staked: r.staked, back: r.back, lines: r.lines, rules: r.rules };
export async function rlSpin(u, b) {
  const s = await tableSettings(); if (!s.roulette.on) throw new Fail('Roulette is closed right now.', 403, { code: 'closed' });
  const k = String(b.k || '').slice(0, 40);
  const raw = Array.isArray(b.bets) ? b.bets.slice(0, 120) : [];
  // the same key twice is one bet with the chips added together
  const m = new Map();
  for (const x of raw) { if (!betInfo(x.k)) throw new Fail('One of the bets is not valid.', 400, { code: 'bad_bet' }); const c = cents(x.c, 'Chip'); if (c % 100) throw new Fail('Chips are whole euros.', 400, { code: 'bad_chip' }); m.set(x.k, (m.get(x.k) || 0) + c); }
  const bets = [...m].map(([key, c]) => ({ k: key, c }));
  const staked = bets.reduce((t, x) => t + x.c, 0);
  if (!bets.length) throw new Fail('Place a chip first.', 400, { code: 'no_bets' });
  if (staked < s.roulette.min || staked > s.roulette.maxTotal) throw new Fail(`Total stake between €${s.roulette.min / 100} and €${s.roulette.maxTotal / 100}.`, 400, { code: 'limits' });
  let fresh = false;
  const r = await withTg(u, (g, a) => {
    fresh = false;
    if (g.rl && g.rl.k === k && k) return;                                    // this spin was already made
    const real = take(a, staked);
    const n = WHEEL[rint(37)];                                                // one pocket, uniform over the 37
    const st = rlSettle(bets, n);
    give(a, st.back, real / staked);
    g.rl = { id: 'RL-' + randHex(5).toUpperCase(), k, at: now(), n, pocket: WHEEL.indexOf(n), bets, staked, back: st.back, lines: st.lines, rules: { wheel: 'european', zero: 1, min: s.roulette.min, maxTotal: s.roulette.maxTotal } };
    pushHist(g, { game: 'roulette', id: g.rl.id, at: g.rl.at, stake: staked, back: st.back, net: st.back - staked, detail: { n, bets } });
    fresh = true;
  });
  const g = r.g;
  if (fresh) await events([{ kind: 'table', username: u, game: 'roulette', stake: staked / 100, win: g.rl.back / 100, meta: { round: g.rl.id, wallet: 'account', n: g.rl.n, cents: { stake: staked, back: g.rl.back }, bets } }]);
  return { round: rlView(g.rl), ...walletView(g, r.a) };
}
export { getDoc };
