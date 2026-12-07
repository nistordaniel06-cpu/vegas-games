// Poker rules on the engine directly: heads-up order, minimum raise, incomplete all-in, timeouts, side pots, odd chip.
import { tick, act, options, view } from '../demo-app/api/_poker.js';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const table = (stacks, cfg = {}) => ({ id: 'x', cfg: { id: 'x', name: 'Test', sb: 50, bb: 100, minBuy: 1000, maxBuy: 100000, turnSec: 20, ...cfg }, seats: stacks.map((s, i) => s == null ? null : { u: 'u' + i, name: 'P' + i, av: 0, stack: s, tid: 't' + i, seen: Date.now() }), button: -1, handNo: 0, hand: null, rev: 1, log: [] });
const total = T => T.seats.reduce((a, s) => a + (s ? s.stack : 0), 0) + (T.hand && !T.hand.ended ? T.hand.contrib.reduce((a, b) => a + b, 0) : 0);

// heads-up: the button posts the small blind and acts first before the flop; the big blind acts first after it
{
  const T = table([10000, 10000, null, null, null, null]); tick(T);
  const H = T.hand;
  ok(H.btn === 0 && H.sbSeat === 0 && H.bbSeat === 1 && H.toAct === 0, 'heads-up: button = small blind, acts first preflop', JSON.stringify({ btn: H.btn, sb: H.sbSeat, bb: H.bbSeat, to: H.toAct }));
  act(T, 0, 'call'); ok(T.hand.toAct === 1 && options(T, 1).check, 'big blind can check after the call');
  act(T, 1, 'check'); ok(T.hand.street === 'flop' && T.hand.toAct === 1, 'after the flop the big blind acts first');
  ok(total(T) === 20000, 'chips conserved heads-up');
}
// minimum raise and an incomplete all-in that does not reopen the betting
{
  const T = table([20000, 20000, 1250, 20000, null, null]); tick(T);           // button 0, SB 1, BB 2, first to act 3
  const H = T.hand;
  ok(H.toAct === 3, 'three-handed+: first to act is left of the big blind', String(H.toAct));
  ok(options(T, 3).raise.min === 200, 'min raise preflop = 2 × big blind (to €2)', JSON.stringify(options(T, 3)));
  act(T, 3, 'raise', 400);                                                       // raise to 4 (by 3)
  ok(options(T, 0).raise.min === 700, 'next min raise = last raise size again (to €7)', JSON.stringify(options(T, 0)));
  act(T, 0, 'call'); act(T, 1, 'call');
  // seat 2 (BB, stack 1150 left) goes all-in for 12.50 total: a raise of 8.50 ≥ 3 → full raise, reopens
  act(T, 2, 'raise', 1250);
  ok(options(T, 3).raise, 'a full raise reopens the betting for players who already acted');
  act(T, 3, 'call'); act(T, 0, 'call'); act(T, 1, 'call');
  ok(T.hand.street === 'flop', 'flop dealt after everyone matched', T.hand.street);
  // flop: seat 1 bets 10; seat 3 calls, seat 0 raises to 30, seat 1 all-in? use a short stack table for the incomplete case below
  ok(total(T) === 61250, 'chips conserved', String(total(T)));
}
{
  // postflop: A bets 10, B all-in for 12 (raise by 2 < 10, incomplete), C calls → A may only call or fold
  const T = table([10000, 10000, 1300, 10000, null, null]); tick(T);            // btn 0, sb 1, bb 2 (stack 1300), first 3
  act(T, 3, 'call'); act(T, 0, 'call'); act(T, 1, 'call'); act(T, 2, 'check');
  ok(T.hand.street === 'flop' && T.hand.toAct === 1, 'flop: small blind acts first', String(T.hand.toAct));
  act(T, 1, 'raise', 1000);                                                      // bet 10
  act(T, 2, 'raise', 1200);                                                      // all-in 12 (incomplete raise of 2)
  ok(T.hand.allin[2], 'seat with 12 left is all-in');
  const o3 = options(T, 3); ok(o3.raise && o3.toCall === 1200, 'a player who had not acted may still raise', JSON.stringify(o3));
  act(T, 3, 'call');
  act(T, 0, 'fold');
  const o1 = options(T, 1); ok(o1 && !o1.raise && o1.toCall === 200, 'the first bettor may only call or fold after an incomplete all-in', JSON.stringify(o1));
  act(T, 1, 'call');
  ok(T.hand.street === 'turn', 'betting round closed', T.hand.street);
}
// timeouts: check if possible, otherwise fold; two in a row → sitting out
{
  const T = table([10000, 10000, 10000, null, null, null]); tick(T);
  const first = T.hand.toAct; T.hand.deadline = Date.now() - 1; tick(T);
  ok(T.hand.folded[first], 'time out with a bet to call → fold', String(first));
  const T2 = table([10000, 10000, null, null, null, null]); tick(T2); act(T2, 0, 'call');
  T2.hand.deadline = Date.now() - 1; tick(T2);
  ok(!T2.hand.folded[1] && T2.hand.street === 'flop', 'time out when checking is possible → check');
}
// side pots and privacy in the view
{
  const T = table([1000, 5000, 5000, null, null, null]); tick(T);                // btn 0, sb 1, bb 2, first 0
  act(T, 0, 'raise', 1000); act(T, 1, 'raise', 3000); act(T, 2, 'call');
  while (!T.hand.ended) { const i = T.hand.toAct; act(T, i, options(T, i).check ? 'check' : 'call'); }
  const p = T.hand.result.pots;
  ok(p.length === 2 && p[0].amount === 3000 && p[0].eligible.length === 3 && p[1].amount === 4000 && p[1].eligible.length === 2, 'main pot 30 € (3 players) + side pot 40 € (2 players)', JSON.stringify(p));
  ok(T.seats.reduce((a, s) => a + (s ? s.stack : 0), 0) === 11000, 'all chips back in stacks after the showdown');
  const T3 = table([10000, 10000, 10000, null, null, null]); tick(T3);
  const v = view(T3, 'u1'), js = JSON.stringify(v);
  const others = [0, 2].flatMap(i => T3.hand.holes[i]);
  ok(v.hand.mine.length === 2 && others.every(c => !js.includes('"' + c + '"')) && !/deck|holes/.test(js), 'a player’s view holds only their own hole cards and no deck');
}
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
