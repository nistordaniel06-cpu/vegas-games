// r36.14: table games play from the player's account balance (Cash, then Bonus — the same rules as the slots).
// There are no table play credits any more. Amounts here are integer cents; the account keeps euros (round2).
// A stake takes its withdrawable part first (debit); a win goes back with the same withdrawable share (creditWin).
// Rounds that settle in the same request (blackjack, roulette) carry their exact share. Live tables and poker
// settle later and for many players at once, so each player keeps a running pool of what is still at the tables
// (`ip`: cents and their withdrawable cents); a payout uses the pool's share and takes its part out of the pool.
import { Fail, debit, creditWin, total, rgCheck, rgTrack } from './_core.js';

export const balC = a => Math.max(0, Math.floor(total(a) * 100 + 1e-6));
// take c cents; returns the withdrawable cents used, or throws when the balance is short
export function take(a, c, msg = 'Not enough balance.') {
  if (c <= 0) return 0;
  if (balC(a) < c) throw new Fail(msg, 400, { code: 'funds' });
  rgCheck(a, c / 100);   // r36.43 loss / wager limits
  const r = debit(a, c / 100); if (!r) throw new Fail(msg, 400, { code: 'funds' });
  rgTrack(a, c / 100, 0);
  return Math.round(r.realUsed * 100);
}
export const give = (a, c, share = 0) => { if (c > 0) { creditWin(a, c / 100, share); rgTrack(a, 0, c / 100); } };
export function poolIn(g, c, real) { const p = g.ip || { c: 0, r: 0 }; g.ip = { c: p.c + c, r: p.r + real }; }
export function poolPay(g, a, c) {
  const p = g.ip || { c: 0, r: 0 }, s = p.c > 0 ? Math.min(1, p.r / p.c) : 0;
  give(a, c, s);
  const k = Math.min(p.c, c); g.ip = { c: p.c - k, r: Math.max(0, Math.round(p.r - k * s)) };
}
