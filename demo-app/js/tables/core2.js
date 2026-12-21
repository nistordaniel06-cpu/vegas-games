// r36: rules of the new live tables, shared by the server (which decides every result) and the browser (which draws them).
// Pure functions, integer cents. Pay tables and names are our own; the mechanics are generic casino mechanics.
// Return figures live in docs/ENGINE5.md and in the admin only, never in the player UI.
import { bjValue, rankOf, best7, cmpScore, PAYS, betInfo } from './core.js';

// ---------------- Multiplier roulette ("Vegas Strike Roulette") ----------------
// Each round, after bets close, 1–5 numbers get a multiplier for a straight-up bet. A plain straight-up pays 29:1
// on this table (35:1 elsewhere); a straight-up on a struck number pays the multiplier (50:1 … 500:1). Every other
// bet pays as on a normal European table.
export const STRIKE = { count: [[1, 25], [2, 30], [3, 25], [4, 12], [5, 8]], mult: [[50, 420], [100, 250], [150, 150], [200, 90], [300, 50], [400, 25], [500, 15]], straight: 29 };
const pickW = (w, r) => { const tot = w.reduce((t, x) => t + x[1], 0); let v = r * tot; for (const [k, p] of w) { if ((v -= p) < 0) return k; } return w[w.length - 1][0]; };
// rand() → [0,1); returns [{ n, m }]
export function drawStrikes(rand) {
  const k = pickW(STRIKE.count, rand()), out = [], used = new Set();
  while (out.length < k) { const n = Math.floor(rand() * 37); if (used.has(n)) continue; used.add(n); out.push({ n, m: pickW(STRIKE.mult, rand()) }); }
  return out;
}
export function rlSettleStrike(bets, n, strikes) {
  let back = 0; const lines = [];
  for (const b of bets) {
    const i = betInfo(b.k), win = !!i && i.nums.includes(n);
    let r = 0;
    if (win) { if (i.type === 'straight') { const s = strikes.find(x => x.n === n); r = b.c * ((s ? s.m : STRIKE.straight) + 1); } else r = b.c * (PAYS[i.type] + 1); }
    back += r; lines.push({ k: b.k, c: b.c, win, back: r });
  }
  return { back, lines };
}

// ---------------- Blackjack side bets ----------------
// Pair (player's first two cards): any pair 6:1, same colour 12:1, same suit 26:1.
export const PAIR_PAYS = { mixed: 6, colour: 12, suited: 26 };
const red = c => c[1] === 'h' || c[1] === 'd';
export function pairSide(a, b) {
  if (!a || !b || a[0] !== b[0]) return null;
  if (a[1] === b[1]) return { kind: 'suited', pays: PAIR_PAYS.suited };
  if (red(a) === red(b)) return { kind: 'colour', pays: PAIR_PAYS.colour };
  return { kind: 'mixed', pays: PAIR_PAYS.mixed };
}
// Poker 3 (player's two cards + dealer's up card): flush 5:1, straight 10:1, three of a kind 30:1, straight flush 40:1, suited three of a kind 100:1.
export const P3_PAYS = { flush: 5, straight: 10, trips: 30, sflush: 40, strips: 100 };
export function p3Side(cs) {
  if (cs.length !== 3 || cs.some(c => !c)) return null;
  const r = cs.map(rankOf).sort((x, y) => x - y), fl = cs.every(c => c[1] === cs[0][1]);
  const trips = r[0] === r[2], st = (r[2] - r[0] === 2 && r[0] !== r[1] && r[1] !== r[2]) || r.join() === '2,3,14';
  if (trips && fl) return { kind: 'strips', pays: P3_PAYS.strips };
  if (trips) return { kind: 'trips', pays: P3_PAYS.trips };
  if (st && fl) return { kind: 'sflush', pays: P3_PAYS.sflush };
  if (st) return { kind: 'straight', pays: P3_PAYS.straight };
  if (fl) return { kind: 'flush', pays: P3_PAYS.flush };
  return null;
}
// Bet Behind follows the seat's first hand at its original stake: blackjack 3:2, win 1:1, push stake back, else lost.
export const behindBack = (c, res) => res === 'blackjack' ? c * 5 / 2 : res === 'win' ? c * 2 : res === 'push' ? c : res === 'surrender' ? c / 2 : 0;   // r36.72: Bet Behind follows a surrender (half back)

// ---------------- Baccarat (8 decks) ----------------
export const BAC = { decks: 8, reshuffleAt: 0.8, pays: { player: 1, banker: 0.95, tie: 8, ppair: 11, bpair: 11 }, chips: [100, 500, 1000, 2500, 10000] };
export const bacVal = c => { const r = c[0]; return r === 'A' ? 1 : 'TJQK'.includes(r) ? 0 : Number(r); };
export const bacTotal = cs => cs.reduce((t, c) => t + bacVal(c), 0) % 10;
// draw() → next card from the shoe; the standard drawing rules (naturals 8/9, player draws on 0–5, banker table)
export function bacPlay(draw) {
  const P = [draw(), null], B = [draw(), null]; P[1] = draw(); B[1] = draw();
  let pt = bacTotal(P), bt = bacTotal(B);
  if (pt < 8 && bt < 8) {
    let p3 = null;
    if (pt <= 5) { p3 = draw(); P.push(p3); }
    const v = p3 ? bacVal(p3) : -1;
    const bDraw = !p3 ? bt <= 5 : bt <= 2 || (bt === 3 && v !== 8) || (bt === 4 && v >= 2 && v <= 7) || (bt === 5 && v >= 4 && v <= 7) || (bt === 6 && (v === 6 || v === 7));
    if (bDraw) B.push(draw());
    pt = bacTotal(P); bt = bacTotal(B);
  }
  return { P, B, pt, bt, win: pt > bt ? 'player' : bt > pt ? 'banker' : 'tie', ppair: P[0][0] === P[1][0], bpair: B[0][0] === B[1][0] };
}
// returned amount for one bet; nc = commission-free table (banker wins on 6 pay 1:2, other banker wins 1:1)
export function bacBack(k, c, g, nc) {
  if (k === 'player') return g.win === 'player' ? c * 2 : g.win === 'tie' ? c : 0;
  if (k === 'banker') { if (g.win === 'tie') return c; if (g.win !== 'banker') return 0; return nc ? (g.bt === 6 ? c * 3 / 2 : c * 2) : c + c * 95 / 100; }
  if (k === 'tie') return g.win === 'tie' ? c * 9 : 0;
  if (k === 'ppair') return g.ppair ? c * 12 : 0;
  if (k === 'bpair') return g.bpair ? c * 12 : 0;
  return 0;
}
export const BAC_KEYS = ['player', 'banker', 'tie', 'ppair', 'bpair'];
// r36.57 Lightning Baccarat (the well-known "lightning cards" mechanic, own numbers): a 20% fee on every bet; when
// bets close, 1–5 Lightning Cards (exact rank and suit) are struck with 2×, 3×, 4×, 5× or 8×. A winning Player or
// Banker hand that holds Lightning Cards pays its odds times all their multipliers (multiplied together, at most
// 512×); a Tie pays 5:1 times the multipliers of the Lightning Cards in both hands. No pair bets on this table.
// Return per € charged (bet + fee), 4M simulated rounds: Player ≈97.9%, Banker ≈96.9%, Tie ≈93–94% (admin/docs only).
export const LB = { fee: 0.2, tie: 5, cap: 512, count: [[1, 12], [2, 28], [3, 30], [4, 18], [5, 12]], mult: [[2, 30], [3, 25], [4, 20], [5, 15], [8, 10]], keys: ['player', 'banker', 'tie'] };
export function drawLightning(rand) {
  const n = pickW(LB.count, rand()), out = [], seen = new Set();
  while (out.length < n) { const c = 'A23456789TJQK'[Math.floor(rand() * 13)] + 'shdc'[Math.floor(rand() * 4)]; if (seen.has(c)) continue; seen.add(c); out.push({ c, m: pickW(LB.mult, rand()) }); }
  return out;
}
export const lbCost = c => Math.round(c * (1 + LB.fee));          // what a bet costs with the fee (whole euros in → whole cents out)
const lbMult = (cs, lt) => cs.reduce((a, c) => a * (lt.find(x => x.c === c)?.m || 1), 1);
export function lbBack(k, c, g, lt) {
  if (k === 'player') return g.win === 'player' ? Math.floor(c + c * Math.min(lbMult(g.P, lt), LB.cap)) : g.win === 'tie' ? c : 0;
  if (k === 'banker') return g.win === 'banker' ? Math.floor(c + c * 0.95 * Math.min(lbMult(g.B, lt), LB.cap)) : g.win === 'tie' ? c : 0;
  if (k === 'tie') return g.win === 'tie' ? Math.floor(c + c * LB.tie * Math.min(lbMult(g.P, lt) * lbMult(g.B, lt), LB.cap)) : 0;
  return 0;
}

// ---------------- Casino Hold'em (players against the dealer, one deck) ----------------
// Ante; after the flop Call (2× ante) or Fold. Dealer qualifies with a pair of 4s or better.
// Ante pays by the player's hand: royal flush 100:1, straight flush 20:1, four of a kind 10:1, full house 3:1, flush 2:1, straight or lower 1:1.
// "AA Bonus" side bet (player's two cards + flop): pair of aces or better.
export const CH = { anteMult: [[9.5, 100], [8, 20], [7, 10], [6, 3], [5, 2]], aa: [[9.5, 100], [8, 50], [7, 40], [6, 30], [5, 20], [4, 7], [3, 7], [2, 7], [1, 7]], chips: [100, 500, 1000, 2500] };
const royal = s => s[0] === 8 && s[1] === 14;
export const handRank = s => royal(s) ? 9.5 : s[0];
const payOf = (tbl, r) => { for (const [min, p] of tbl) if (r >= min) return p; return 1; };
export function chQualifies(score) { return score[0] >= 2 || (score[0] === 1 && score[1] >= 4); }
// returns { ante, call, aa } returned amounts for one player, and the hand details
export function chSettle(pc, dc, board, ante, called, aa) {
  const ps = best7([...pc, ...board]), ds = best7([...dc, ...board]);
  const out = { ante: 0, call: 0, aa: 0, player: ps.name, dealer: ds.name, qual: chQualifies(ds.score), win: '' };
  const flop = best7([...pc, ...board.slice(0, 3)]).score;
  if (aa) { const r = handRank(flop); if (r >= 2 || (r === 1 && flop[1] === 14)) out.aa = aa * (payOf(CH.aa, r) + 1); }
  if (!called) { out.win = 'fold'; return out; }
  const pr = handRank(ps.score), anteWin = ante * (pr >= 5 ? payOf(CH.anteMult, pr) : 1) + ante;
  if (!out.qual) { out.ante = anteWin; out.call = called; out.win = 'noqual'; return out; }
  const d = cmpScore(ps.score, ds.score);
  if (d > 0) { out.ante = anteWin; out.call = called * 2; out.win = 'win'; }
  else if (d === 0) { out.ante = ante; out.call = called; out.win = 'push'; }
  else out.win = 'lose';
  return out;
}
// A simple, published decision helper for "auto" (time-out) play: call unless the hand is weak (no pair, no draw).
export function chAdvice(pc, flop) {
  const s = best7([...pc, ...flop]).score;
  if (s[0] >= 1) return 'call';
  const all = [...pc, ...flop], suits = {}; all.forEach(c => { suits[c[1]] = (suits[c[1]] || 0) + 1; });
  if (Math.max(...Object.values(suits)) >= 4) return 'call';
  const r = [...new Set(all.map(rankOf))].sort((a, b) => a - b); for (let i = 0; i + 3 < r.length; i++) if (r[i + 3] - r[i] <= 4) return 'call';
  return pc.some(c => rankOf(c) >= 12) ? 'call' : 'fold';
}

// ---------------- Wheel show ("Vegas Wheel Live") ----------------
// r36.57: 54 segments: 1 (×24, pays 1:1), 3 (×12, 3:1), 12 (×3, 12:1), 25 (×2, 25:1), 51 (×1, 51:1), CHEST (×6), RACE (×6).
// Lucky Slot (the game-show "top slot" mechanic): when bets close, a slot with two reels spins: one reel picks a bet
// spot (1, 3, 12, Chest or Star), the other a multiplier. When the reels line up (about 1 round in 4) and the wheel
// stops on that spot, its win is multiplied (a bonus round's result too). The odds of each spot and the slot weights
// are set so every spot returns about the same; the figures are in docs/ENGINE5.md and the admin, never in the player UI.
export const WH_SPOTS = [['1', 24, 1], ['3', 12, 3], ['12', 3, 12], ['25', 2, 25], ['51', 1, 51], ['chest', 6, 0], ['race', 6, 0]];
export const WH_KEYS = WH_SPOTS.map(x => x[0]);
// fixed order around the wheel: the 1s spread evenly, the other segments in this order between them
export const WH_WHEEL = (() => {
  const others = ['chest', '3', '12', '3', 'race', '3', '25', 'chest', '3', 'race', '3', '12', 'chest', '3', 'race', '51', 'chest', '3', 'race', '3', '12', 'chest', '3', 'race', '25', '3', 'chest', 'race', '3', '3'];
  const out = []; let o = 0;
  for (let i = 0; i < 54; i++) out.push(Math.floor((i + 1) * 24 / 54) > Math.floor(i * 24 / 54) ? '1' : others[o++]);
  return out;
})();
// bonus multipliers (returned amount ÷ bet), mean ≈ 7.9
export const WH_CHEST = [[3, 22], [4, 22], [5, 18], [7, 14], [10, 11], [15, 6], [25, 5], [50, 1.5], [100, 0.5]];
export const WH_RACE = WH_CHEST;
export const drawBonusMult = (rand, tbl = WH_CHEST) => pickW(tbl, rand());
// Lucky Slot: weights per 1000 rounds ('' = the reels do not line up) and the multiplier reel
export const WH_TOP = { spot: [['', 732], ['1', 32], ['3', 32], ['12', 130], ['chest', 37], ['race', 37]], mult: [[2, 55], [3, 25], [5, 12], [10, 6], [25, 2]], reel: ['1', '3', '12', 'chest', 'race'] };
// rand() → [0,1); returns { k, m } when the slot hits, otherwise { k: null, m: 0, near: [spot, mult] } (what the reels showed)
export function drawTop(rand) {
  const k = pickW(WH_TOP.spot, rand()), m = pickW(WH_TOP.mult, rand());
  if (k) return { k, m };
  return { k: null, m: 0, near: [WH_TOP.reel[Math.floor(rand() * WH_TOP.reel.length)], m] };
}
export function whBack(k, c, seg, bonusMult, top) {
  if (k !== seg) return 0;
  const x = top && top.k === k ? top.m : 1;
  if (seg === 'chest' || seg === 'race') return c * bonusMult * x;
  const s = WH_SPOTS.find(z => z[0] === k); return s ? c * (s[2] + 1) * x : 0;
}
// exact return of each spot (for the docs, the simulator and the admin)
export function whReturn() {
  const avg = t => t.reduce((a, x) => a + x[0] * x[1], 0) / t.reduce((a, x) => a + x[1], 0);
  const tw = WH_TOP.spot.reduce((a, x) => a + x[1], 0), mBar = avg(WH_TOP.mult), out = {};
  for (const [k, n, p] of WH_SPOTS) { const q = (WH_TOP.spot.find(x => x[0] === k)?.[1] || 0) / tw; out[k] = n / 54 * (p ? p + 1 : avg(WH_CHEST)) * (1 + q * (mBar - 1)); }
  return out;
}

// ---------------- Unlimited blackjack (common draw) ----------------
// Every player gets the same first two cards and then the next cards of one shared row, in order; each player decides
// alone (hit, stand, double). No split on this table. Dealer stands on all 17, peeks for blackjack.
export const bjuHand = (row, hits) => row.slice(0, 2 + hits);
export const bjuTotal = (row, hits) => bjValue(bjuHand(row, hits)).total;

// ---------------- r36.60 blackjack tip (published basic strategy, 6 decks, dealer stands on 17, double after split) --
// cards = the hand being played, up = the dealer's face-up card, opts = what the table allows now ('hit','stand',
// 'double','split'); returns the move basic strategy recommends among them. Shown as a tip; the player decides.
export function bjHint(cards, up, opts = ['hit', 'stand']) {
  if (!cards?.length || !up) return null;
  const v = c => c[0] === 'A' ? 11 : 'TJQK'.includes(c[0]) ? 10 : +c[0];
  const d = v(up), can = o => opts.includes(o);
  let tot = 0, aces = 0; for (const c of cards) { tot += v(c); if (c[0] === 'A') aces++; }
  while (tot > 21 && aces) { tot -= 10; aces--; }
  const soft = aces > 0, dbl = (ok, alt) => ok && can('double') ? 'double' : alt;
  if (cards.length === 2 && v(cards[0]) === v(cards[1]) && can('split')) {
    const p = v(cards[0]);
    const sp = p === 11 || p === 8 || (p === 9 && d <= 9 && d !== 7) || ((p === 7 || p === 2 || p === 3) && d <= 7) || (p === 6 && d <= 6) || (p === 4 && (d === 5 || d === 6));
    if (sp) return 'split';
  }
  let r;
  if (soft) {
    if (tot >= 19) r = 'stand';
    else if (tot === 18) r = d >= 3 && d <= 6 ? dbl(true, 'stand') : d <= 8 ? 'stand' : 'hit';
    else if (tot === 17) r = dbl(d >= 3 && d <= 6, 'hit');
    else if (tot >= 15) r = dbl(d >= 4 && d <= 6, 'hit');
    else r = dbl(d >= 5 && d <= 6, 'hit');
  } else {
    // r36.72 late surrender (basic strategy, dealer stands on 17): hard 16 against 9, 10 or an Ace; hard 15 against a 10
    if (can('surrender') && cards.length === 2 && ((tot === 16 && d >= 9) || (tot === 15 && d === 10))) return 'surrender';
    if (tot >= 17) r = 'stand';
    else if (tot >= 13) r = d <= 6 ? 'stand' : 'hit';
    else if (tot === 12) r = d >= 4 && d <= 6 ? 'stand' : 'hit';
    else if (tot === 11) r = dbl(d <= 10, 'hit');
    else if (tot === 10) r = dbl(d <= 9, 'hit');
    else if (tot === 9) r = dbl(d >= 3 && d <= 6, 'hit');
    else r = 'hit';
  }
  return can(r) ? r : can('hit') && r !== 'stand' ? 'hit' : can('stand') ? 'stand' : opts[0];
}
