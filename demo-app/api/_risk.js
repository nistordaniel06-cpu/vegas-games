// r37.21 "Risk now": the most the casino could pay in the round that is open now, per live table and for the horse race.
// Worked out with the tables' own payout functions, over every result that is possible. Multipliers that are drawn after the bets
// close (struck numbers, lightning cards, the lucky slot) are counted from the moment they are known. Poker is not here: the pot
// belongs to the players. The result of a round that is running is never used here, so nobody in the admin sees it early. cfg/risk = { limit: cents (0 = off), last: { table: round } }.
import { getDoc, update, now } from './_core.js';
import { rlSettle } from '../js/tables/core.js';
import { rlSettleStrike, bacBack, lbBack, whBack, WH_KEYS, WH_CHEST, CH, PAIR_PAYS, P3_PAYS } from '../js/tables/core2.js';
const top = o => Math.max(...Object.values(o)), sum = o => Object.values(o || {}).reduce((a, x) => a + (Number(x) || 0), 0), maxAA = Math.max(...CH.aa.map(x => x[1])), maxAnte = Math.max(...CH.anteMult.map(x => x[1])), chest = Math.max(...WH_CHEST.map(x => x[0]));
const pick = L => L.reduce((a, x) => x.pay > a.pay ? x : a, { pay: 0, on: '' });
/** { staked, pay, on } in cents for one table's open round; on = the result that costs the most */
export function tableRisk(game, T) {
  const R = T?.round; if (!R || R.phase === 'result') return null; const B = R.bets || {};
  if (game === 'roulette') { const all = Object.values(B).flat(), staked = all.reduce((t, b) => t + b.c, 0); if (!staked) return null; const L = Array.from({ length: 37 }, (_, i) => i); return { staked, ...pick(L.map(n => ({ on: String(n), pay: (T.cfg?.strike ? rlSettleStrike(all, n, R.strikes || []) : rlSettle(all, n)).back }))) }; }
  if (game === 'blackjack') {
    const side = Object.values(R.side || {}), sb = side.reduce((t, s) => t + (s?.pair || 0) + (s?.p3 || 0), 0), beh = Object.values(R.behind || {}).reduce((t, x) => t + (x?.c || 0), 0), ins = sum(R.ins), hs = Object.values(R.hands || {}).flat();
    const main = hs.length ? hs.reduce((t, h) => t + h.bet, 0) : sum(B), staked = main + sb + beh + ins; if (!staked) return null;
    const pay = (hs.length ? hs.reduce((t, h) => t + (h.cards.length === 2 && !h.split && h.done && !h.doubled ? h.bet * 2.5 : h.bet * 2), 0) : main * 2.5) + (R.phase === 'bet' ? side.reduce((t, s) => t + (s?.pair || 0) * (top(PAIR_PAYS) + 1) + (s?.p3 || 0) * (top(P3_PAYS) + 1), 0) : 0) + beh * 2.5; return { staked, pay: Math.round(pay), on: '' };
  }
  if (game === 'bju') { const E = Object.entries(B), dbl = u => !!R.hands?.[u]?.doubled, staked = E.reduce((t, [u, b]) => t + sum(b) + (dbl(u) ? b.main || 0 : 0), 0); if (!staked) return null; return { staked, pay: Math.round(E.reduce((t, [u, b]) => t + (b.main || 0) * (dbl(u) ? 4 : 2.5) + (R.phase === 'bet' ? (b.pair || 0) * (top(PAIR_PAYS) + 1) + (b.p3 || 0) * (top(P3_PAYS) + 1) : 0), 0)), on: '' }; }
  if (game === 'baccarat') { const L = Object.values(B).flatMap(b => Object.entries(b)), staked = L.reduce((t, x) => t + x[1], 0); if (!staked) return null; const cases = ['player', 'banker', 'tie'].map(win => ({ win, bt: 9, pt: 9, ppair: true, bpair: true, P: [], B: [] })); return { staked, ...pick(cases.map(g => ({ on: g.win, pay: Math.round(L.reduce((t, [k, c]) => t + (T.cfg?.lightning ? lbBack(k, c, g, R.lt || []) : bacBack(k, c, g, !!T.cfg?.nc)), 0)) }))) }; }
  if (game === 'holdem') { const E = Object.entries(B), staked = E.reduce((t, [u, b]) => t + (b.ante || 0) * (R.dec?.[u] === 'call' ? 3 : 1) + (b.aa || 0), 0); if (!staked) return null; return { staked, pay: E.reduce((t, [u, b]) => t + (R.dec?.[u] === 'fold' ? 0 : (b.ante || 0) * (maxAnte + 1 + 4)) + (b.aa || 0) * (maxAA + 1), 0), on: '' }; }
  if (game === 'wheel') { const L = Object.values(B).flatMap(b => Object.entries(b)), staked = L.reduce((t, x) => t + x[1], 0); if (!staked) return null; return { staked, ...pick(WH_KEYS.map(seg => ({ on: seg, pay: Math.round(L.reduce((t, [k, c]) => t + whBack(k, c, seg, chest, R.top), 0)) }))) }; }
  return null;
}
/** the horse race: every pair of first and second */
export function raceRisk(bets, odds, wins) { const all = {}; for (const b of bets) for (const [k, v] of Object.entries(b || {})) all[k] = (all[k] || 0) + v; const staked = sum(all); if (!staked) return null; const L = []; for (let a = 1; a < 7; a++) for (let b = 1; b < 7; b++) if (a !== b) L.push({ on: a + '-' + b, pay: Math.floor(Object.entries(all).reduce((t, [k, v]) => t + (wins(k, [a, b]) ? v * odds[k] : 0), 0) + 1e-6) }); return { staked, ...pick(L) }; }
let memo = { at: 0, v: null };
export async function riskCfg(fresh) { if (!fresh && memo.v && now() - memo.at < 30000) return memo.v; memo = { at: now(), v: (await getDoc('cfg', 'risk').catch(() => null))?.data || { limit: 0 } }; return memo.v; }
export async function setLimit(euros) { const v = Math.max(0, Math.min(10_000_000, Math.round(Number(euros) || 0))) * 100; await update('cfg', 'risk', d => { d.limit = v; }, { create: () => ({ limit: 0 }) }); return riskCfg(true); }
/** after a bet: one alert for a round whose worst result would cost more than the owner's limit. Never stops the bet, never throws */
export async function riskWatch(key, name, round, r) {
  try {
    if (!r) return; const c = await riskCfg(), loss = r.pay - r.staked; if (!(c.limit > 0) || loss <= c.limit) return; let first = false;
    await update('cfg', 'risk', d => { d.last ||= {}; first = d.last[key] !== round; if (!first) return { abort: true }; d.last[key] = round; }, { create: () => ({ limit: 0 }) }); if (!first) return;
    await (await import('./_support.js')).raiseAlert({ source: 'Risk now', reason: `${name}: this round could cost €${(loss / 100).toFixed(2)} (your limit is €${(c.limit / 100).toFixed(2)}). Staked €${(r.staked / 100).toFixed(2)}, highest payout €${(r.pay / 100).toFixed(2)}.`, severity: 'high' });
  } catch (e) { console.error('risk', e.message); }
}
export const riskOn = async () => (await riskCfg()).limit > 0;
export async function riskNow() {
  const [MP, I4, c] = await Promise.all([import('./_mp.js'), import('./_instant4.js'), riskCfg(true)]), rows = await MP.riskTables(), T = now(), n = Math.floor(T / I4.DY.EVERY), open = T < n * I4.DY.EVERY + I4.DY.BET + I4.DY.RUN;
  if (open) { const d = (await getDoc('dyr', String(n)).catch(() => null))?.data, r = raceRisk((d?.bets || []).map(x => x.bets), I4.dyOdds(n), I4.dyWins); rows.push({ id: 'derby', name: 'Vegas Derby', game: 'derby', phase: T < n * I4.DY.EVERY + I4.DY.BET ? 'bet' : 'spin', players: r ? d.bets.length : 0, ...(r || { staked: 0, pay: 0, on: '' }) }); } else rows.push({ id: 'derby', name: 'Vegas Derby', game: 'derby', phase: 'result', players: 0, staked: 0, pay: 0, on: '' });
  return { limit: c.limit || 0, at: T, rows, staked: rows.reduce((t, r) => t + r.staked, 0), pay: rows.reduce((t, r) => t + r.pay, 0) };
}
