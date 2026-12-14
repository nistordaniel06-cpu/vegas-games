// Daily report for the admin panel: active players, rounds, total stake and the MEASURED return (RTP) per game,
// compared with the game's designed target. Pure functions; the admin API feeds them the existing `report` data (no new tables).
import { MATH } from '../js/engine5/math/packed.js';
import { TARGET_RTP } from '../js/v2/index.js';
export const MIN_SPINS = 500;                       // below this a measured return says nothing
const SIGMA = { low: 3, med: 6, high: 12 };         // typical spread of one round's return per unit stake, by volatility
const r4 = v => Math.round(v * 1e4) / 1e4, r2 = v => Math.round(v * 100) / 100;
/** designed return of a game: the engine5 math target, else the v2 target, scaled by the owner's payout setting (percent) */
export const targetRtp = (id, payoutPct = 100) => r4((MATH[id]?.rtp?.target ?? TARGET_RTP) * (Number.isFinite(+payoutPct) ? +payoutPct : 100) / 100);
/** ok | high | low | few. The band is 3.5 standard errors of the mean (never under 5 points), so ordinary luck does not raise alerts */
export function rtpStatus({ spins, stake, win }, target, vol = 'med', sigma = null) {   // sigma: measured spread of one round (simulation); else the typical one of the volatility class
  if (!(stake > 0)) return { status: 'few', rtp: null, band: null, dev: null };
  const rtp = win / stake;
  if (!(spins >= MIN_SPINS)) return { status: 'few', rtp: r4(rtp), band: null, dev: null };
  const band = Math.max(0.05, 3.5 * (sigma || SIGMA[vol] || 6) / Math.sqrt(spins)), dev = rtp - target;
  return { status: dev > band ? 'high' : dev < -band ? 'low' : 'ok', rtp: r4(rtp), band: r4(band), dev: r4(dev) };
}
/** { day, totals, games[], days[], alerts[] } from the report of that day and of the 7 days up to it */
export function buildDailyReport({ day, dayRep, weekRep, info }) {
  const t = dayRep.totals || {}, wk = Object.fromEntries((weekRep.games || []).map(g => [g.game, g]));
  const ids = new Set([...(dayRep.games || []).map(g => g.game), ...(weekRep.games || []).map(g => g.game)]);
  const dg = Object.fromEntries((dayRep.games || []).map(g => [g.game, g]));
  const games = [...ids].map(id => {
    const i = info(id) || { title: id, vol: 'med', payout: 100 }, d = dg[id] || { spins: 0, stake: 0, win: 0, players: 0 }, w = wk[id] || { spins: 0, stake: 0, win: 0, players: 0 };
    const target = targetRtp(id, i.payout);
    return { game: id, title: i.title, spins: d.spins, players: d.players, stake: r2(d.stake), win: r2(d.win), target, ...rtpStatus(d, target, i.vol), week: { spins: w.spins, stake: r2(w.stake), win: r2(w.win), ...rtpStatus(w, target, i.vol) } };
  }).sort((a, b) => b.stake - a.stake || a.game.localeCompare(b.game));
  const alerts = games.filter(g => g.week.status === 'high' || g.week.status === 'low').map(g => ({ game: g.game, title: g.title, kind: g.week.status, rtp: g.week.rtp, target: g.target, spins: g.week.spins, band: g.week.band }));
  return {
    day, totals: { rounds: t.spins || 0, players: t.players || 0, stake: r2(t.stake || 0), win: r2(t.win || 0), rtp: t.stake > 0 ? r4(t.win / t.stake) : null, registrations: t.registrations || 0 },
    games, alerts, days: (weekRep.days || []).map(d => ({ day: d.day, rounds: d.spins, players: d.players, stake: r2(d.stake), win: r2(d.win), rtp: d.stake > 0 ? r4(d.win / d.stake) : null })), minSpins: MIN_SPINS,
  };
}
export const alertText = a => `${a.title}: measured return ${(a.rtp * 100).toFixed(1)}% over ${a.spins} rounds (7 days) is ${a.kind === 'high' ? 'above' : 'below'} the design target ${(a.target * 100).toFixed(1)}% by more than the allowed band ±${(a.band * 100).toFixed(1)} points.`;
