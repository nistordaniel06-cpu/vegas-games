// "Recommended for you": the game the player spins most (counted on this device) plus the 3 most similar games.
const KEY = 'vg-plays';
export const plays = () => { try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } };
export function countPlay(id) { try { const o = plays(); o[id] = (o[id] || 0) + 1; localStorage.setItem(KEY, JSON.stringify(o)); } catch {} }
/** how alike two games are: shared tags weigh most, then volatility, game type (lines/grid/ways...) and studio */
export function similarity(a, b) {
  const ta = new Set(a.tags || []); const shared = (b.tags || []).filter(t => ta.has(t)).length;
  return shared * 3 + (a.vol && a.vol === b.vol ? 2 : 0) + (a.mode && a.mode === b.mode ? 2 : 0) + (a.studio && a.studio === b.studio ? 1 : 0) + (a.jackpot && a.jackpot === b.jackpot ? 1 : 0);
}
/** { top, similar:[...3] } or null when nothing was played yet; ties break by catalogue order, so the result is stable */
export function recommend(games, counts = plays(), n = 3, likes = {}) {
  const pool = games.filter(g => g.enabled !== false && !(likes[g.id] < 0)), liked = pool.filter(g => likes[g.id] > 0);   // r37.24 what the player likes leads, what he does not like is left out
  let top = null, best = 0; for (const g of pool) if ((counts[g.id] || 0) > best) { best = counts[g.id]; top = g; }
  if (!top) top = liked[0] || null; if (!top) return null;
  const similar = pool.filter(g => g.id !== top.id).map((g, i) => ({ g, s: similarity(top, g) + (likes[g.id] > 0 ? 3 : 0) + Math.min(6, liked.filter(x => x.id !== g.id && x.id !== top.id).reduce((t, x) => t + similarity(x, g), 0) / 4), i })).sort((x, y) => y.s - x.s || x.i - y.i).slice(0, n).map(x => x.g);
  return { top, similar };
}
