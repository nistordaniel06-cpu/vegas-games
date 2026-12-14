// Autoplay: how many rounds, and when to stop on its own. Pure helpers; game.js does the spinning.
export const COUNTS = [10, 25, 50, 100];
export const WINS = [0, 10, 20, 50, 100];     // stop on a single win of at least N × the stake (0 = off)
export const DROPS = [0, 10, 25, 50, 100];    // stop when the balance has dropped by this much since autoplay began (0 = off)
const cents = v => Math.round((Number(v) || 0) * 100);
/** the player's stop rules, always valid: unknown values fall back to off / on */
export function cfgOf(saved) {
  const c = saved || {};
  return { win: WINS.includes(+c.win) ? +c.win : 0, drop: DROPS.includes(+c.drop) ? +c.drop : 0, bonus: c.bonus !== false };
}
/** why autoplay should stop after this round, or null to keep going. r = { stake, win, startBalance, balance, bonus } */
export function stopReason(cfg, r) {
  if (cfg.bonus && r.bonus) return 'a bonus was triggered';
  if (cfg.win && r.win > 0 && cents(r.win) >= cents(r.stake) * cfg.win) return `a single win of ${cfg.win}× your stake`;
  if (cfg.drop && cents(r.startBalance) - cents(r.balance) >= cfg.drop * 100) return `your balance dropped by €${cfg.drop}`;
  return null;
}
export const describeRules = cfg => [cfg.win && `a single win of ${cfg.win}× your stake`, cfg.drop && `your balance drops by €${cfg.drop}`, cfg.bonus && 'a bonus starts'].filter(Boolean).join(', ') || 'you tap STOP';
/** did this round start a bonus? Rules-v2 slots keep free spins, holds and picks inside the round's steps (res.freeSpins stays 0 there) */
export function bonusStarted(res) {
  const rd = res?.round;
  return !!res?.freeSpins || !!rd && (rd.done === false || (rd.steps || []).some(x => x.trigger || x.type === 'feature' || x.type === 'hold' || x.type === 'pick'));
}
