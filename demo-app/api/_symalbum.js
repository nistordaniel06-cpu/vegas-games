// r37.13 Symbol album. Every slot has a page of six symbols (js/albumset.js). A symbol is collected when it takes part in a win
// of a Real round. Kept in the account as six bits per slot (a.sy), inside the same atomic write as the round: no extra trip.
// Rewards are Bonus and stay off until the owner turns them on: settings.symalbum = { on, page (€ per finished page), all (€ for every page) }.
import { Fail, now, round2, events } from './_core.js';
import { ALBUM } from '../js/albumset.js';
export const PAGES = Object.keys(ALBUM);
export const cleanAlbum = v => { const n = (x, max, what) => { const y = Math.round(Number(x) * 100) / 100; if (!(y >= 0 && y <= max)) throw new Fail(`${what}: between €0 and €${max}.`, 400); return y; }; return { on: !!v?.on, page: n(v?.page ?? 0, 100, 'Reward for a page'), all: n(v?.all ?? 0, 10000, 'Reward for the whole album') }; };
const full = (a, id) => (a.sy?.[id] || 0) === (1 << ALBUM[id].length) - 1;
/** called inside the round's atomic update; returns { n, fresh, done } when something new was collected */
export function collect(a, id, round) {
  const P = ALBUM[id]; if (!P || !round?.steps) return null; const old = a.sy?.[id] || 0; let m = old; if (old === (1 << P.length) - 1) return null;
  for (const s of round.steps) for (const w of s.wins || []) { if (!(w.amount > 0)) continue; const v = w.entry ?? w.sym, i = P.findIndex(x => x[0] === v); if (i >= 0) m |= 1 << i; }
  if (m === old) return null; (a.sy ||= {})[id] = m; const n = P.filter((_, i) => m >> i & 1).length; return { n, of: P.length, done: n === P.length };
}
export function albumState(a, s, open) {
  const R = s.symalbum || {}, on = !!R.on, ids = PAGES.filter(open);
  return { on, page: on ? R.page : 0, all: on ? R.all : 0, sy: a?.sy || {}, paid: Object.keys(a?.syPaid || {}), ids };
}
export function claim(a, s, id, open, note) {   // inside an atomic update of the account
  const R = s.symalbum || {}; if (!R.on) throw new Fail('Album rewards are not open right now.', 409, { code: 'closed' });
  const all = id === '*'; if (!all && !ALBUM[id]) throw new Fail('Page not found.', 404);
  if (all ? !PAGES.filter(open).every(x => full(a, x)) : !full(a, id)) throw new Fail(all ? 'Finish every page first.' : 'This page is not finished yet.', 409, { code: 'early' });
  if (a.syPaid?.[id]) throw new Fail('You already collected this reward.', 409, { code: 'paid' });
  const amount = all ? R.all : R.page; if (!(amount > 0)) throw new Fail('There is no reward for this page.', 409, { code: 'none' });
  (a.syPaid ||= {})[id] = now(); a.bonus = round2((a.bonus || 0) + amount); note(a, `Symbol album: +€${amount.toFixed(2)} bonus.`); return amount;
}
export const logClaim = (u, id, amount) => events([{ kind: 'bonus', username: u, amount, meta: { why: 'Symbol album', page: id, wallet: 'bonus' } }]);
