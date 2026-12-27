// r37.19 one search for everything that can be played: slots, tables, live tables and instant games. Used by the search box on
// Home and by the Slots page. It forgives missing accents and one wrong letter; games hidden by the owner never show up.
import * as st from './store.js';
import { INSTANT } from './instant-cards.js';
import { tt } from './tables/tt.js';

export const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
// true when a and b differ by at most one letter (changed, missing, extra or two swapped)
function near(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false; let i = 0; while (i < a.length && a[i] === b[i]) i++;
  if (i === a.length && i === b.length) return true;
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2));
}
/** 0 = no match; higher = better (3 starts with it, 2 contains it, 1 one letter wrong) */
export function score(text, q) {
  const t = norm(text), n = norm(q); if (!n) return 0;
  if (t.startsWith(n)) return 3; if (t.includes(n)) return 2;
  const T = t.split(' '), Q = n.split(' ');
  return Q.every(w => T.some(x => x.startsWith(w) || (w.length >= 4 && (near(x, w) || near(x.slice(0, w.length), w))))) ? 1 : 0;
}
const COVER = { roulette: 'roulette', blackjack: 'blackjack', baccarat: 'baccarat', holdem: 'choldem', wheel: 'wheelshow' };
const WORDS = { kenolive: 'keno live direct extragere loto numere bile minut', roulette: 'ruleta roulette rl numbers numere', blackjack: 'black jack 21 twenty one douazeci si unu', poker: 'texas holdem hold em poker', baccarat: 'bacara baccarat punto banco', holdem: 'casino holdem hold em poker', wheel: 'wheel roata show', crash: 'crash racheta rocket', mines: 'mines mine bombe', plinko: 'plinko bila ball', jacks: 'video poker jacks', deuces: 'video poker deuces', keno: 'keno loto', hilo: 'hi lo high low carte', dice: 'dice zar', dice3: 'dice zaruri sic bo', dt: 'dragon tiger tigru', tcp: 'three card poker trei carti', scratch: 'lozuri razuibile scratch', bingo: 'bingo', derby: 'cai cursa curse horse race derby cal', rbingo: 'bingo slot reel role', reddog: 'red dog caine carti intre', stud: 'poker caribbean stud cinci carti five card' };
/** tables, live tables and instant games that are open now */
export function others() {
  const out = [];
  for (const [id, k] of [['roulette', 'rl'], ['blackjack', 'bj'], ['poker', 'pk']]) if (!st.hid(id)) out.push({ id, kind: 'table', name: tt(k), href: '#/table/' + id, img: st.tcov(id), words: WORDS[id] });
  if (!st.hid('omaha')) out.push({ id: 'omaha', kind: 'table', name: 'Omaha', href: '#/table/poker?g=omaha', img: st.tcov('omaha'), words: 'omaha poker patru carti four cards plo' });
  if (!st.hid('live')) for (const id of ['roulette', 'blackjack', 'baccarat', 'holdem', 'wheel']) if (!st.hid('live:' + id)) out.push({ id, kind: 'live', name: tt('g.' + id), href: '#/table/live?g=' + id, img: st.tcov(COVER[id]), words: WORDS[id] + ' live' });
  for (const g of INSTANT) if (!st.hid('in:' + g.id)) out.push({ id: g.id, kind: 'instant', name: g.name, href: '#/instant/' + g.id, img: st.tcov(g.id), words: WORDS[g.id] });
  return out;
}
export const KIND = { slot: 'Slot', table: 'Table game', live: 'Live table', instant: 'Instant game' };
const rank = (list, f, q) => list.map((x, i) => [x, f(x, q), i]).filter(x => x[1]).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]);
export const findOthers = q => rank(others(), (x, s) => Math.max(score(x.name, s), Math.min(2, score(x.words, s))), q);
export const findSlots = (list, q) => { const r = list.map((g, i) => [g, Math.max(score(g.title, q), Math.min(2, score(g.studio, q)) ), i]).filter(x => x[1]), best = Math.max(0, ...r.map(x => x[1])); return r.filter(x => best > 1 ? x[1] > 1 : true).sort((a, b) => b[1] - a[1] || a[2] - b[2]).map(x => x[0]); };

// r37.25 a search that finds nothing is counted, once the player stopped typing; the same words once a visit
let missT = 0; const told = new Set();
export function missed(q, none) { clearTimeout(missT); const k = norm(q); if (!none || k.length < 3 || told.has(k)) return; missT = setTimeout(() => { told.add(k); st.api('srch', { q, did: st.deviceId() }, { timeout: 8000 }).catch(() => {}); }, 1800); }
