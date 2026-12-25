// r31 (2): lobby collections, volatility/feature filters and sorting. Pure functions over the game list (no RTP anywhere).
export const COLLECTIONS = [
  { id: 'new', name: 'New', pick: g => g.badge === 'NEW' },
  { id: 'hot', name: 'Hot', pick: g => g.badge === 'HOT' },
  { id: 'fruit', name: 'Classic Fruit', pick: g => (g.tags || []).includes('classic') && ['cherry', 'lemon', 'melon', 'grapes', 'orange', 'plum'].some(s => (g.set || []).includes(s) || g.icon === s) },
  { id: 'buy', name: 'Bonus Buy', pick: g => !!(g.buy || g.buyRound) },
  { id: 'hold', name: 'Hold & Spin', pick: g => (g.set || []).includes('bellcoin') }
];
export const VOLS = [['low', 'Low'], ['med', 'Medium'], ['high', 'High']];
export const FEATS = [
  ['bonus', 'Bonus Round', g => !!g.scatter || (g.tags || []).includes('bonus') || !!g.buyRound],
  ['buy', 'Bonus Buy', g => !!(g.buy || g.buyRound)],
  ['ways', 'Ways', g => g.mode === 'ways'],
  ['tumble', 'Tumble', g => g.mode === 'grid' || !!g.tags?.includes('falls')],
  ['hold', 'Hold & Spin', g => (g.set || []).includes('bellcoin')],
  ['jackpot', 'Progressive jackpot', g => g.jpOld === 'cards']   // r36.51
];
// r36.51 paylines / ways
export const LINES = [['5', '5 lines', g => g.mode === 'lines' && g.lines <= 5], ['10', '10–15 lines', g => g.mode === 'lines' && g.lines > 5 && g.lines <= 15], ['20', '20–25 lines', g => g.mode === 'lines' && g.lines > 15 && g.lines <= 25], ['40', '40+ lines', g => g.mode === 'lines' && g.lines > 25], ['ways', 'Ways & grid', g => g.mode !== 'lines']];
export const SORTS = [['popular', 'Popular'], ['new', 'New'], ['az', 'A–Z']];
export const volLabel = g => (VOLS.find(v => v[0] === (g.vol || 'med')) || VOLS[1])[1];
export const collection = (list, id) => { const c = COLLECTIONS.find(x => x.id === id); return c ? list.filter(c.pick) : []; };
// f = { q, vol, feat: [ids], sort, col }; empty fields do not filter. A game has to match every chosen feature.
export function applyFilters(list, f = {}, order = []) {
  const q = (f.q || '').trim().toLowerCase(), feat = (f.feat || []).map(id => FEATS.find(x => x[0] === id)).filter(Boolean), col = COLLECTIONS.find(c => c.id === f.col);
  let out = list.filter(g => (!q || (g.title + ' ' + g.studio).toLowerCase().includes(q)) && (!f.vol || (g.vol || 'med') === f.vol) && feat.every(x => x[2](g)) && (!col || col.pick(g)) && (!f.lines || (LINES.find(x => x[0] === f.lines)?.[2] || (() => true))(g)));
  const rank = g => { const i = order.indexOf(g.id); return i < 0 ? 999 : i; };
  if (f.sort === 'az') out = [...out].sort((a, b) => a.title.localeCompare(b.title));
  else if (f.sort === 'new') out = [...out].sort((a, b) => (b.badge === 'NEW') - (a.badge === 'NEW') || rank(a) - rank(b));
  else if (f.sort === 'popular') out = [...out].sort((a, b) => rank(a) - rank(b));
  return out;
}
const KEY = 'vg-lobby-filters';
export const loadFilters = () => { try { const o = JSON.parse(sessionStorage.getItem(KEY) || '{}'); return { vol: o.vol || '', feat: Array.isArray(o.feat) ? o.feat : [], sort: o.sort || 'popular', lines: o.lines || '' }; } catch { return { vol: '', feat: [], sort: 'popular', lines: '' }; } };
export const saveFilters = f => { try { sessionStorage.setItem(KEY, JSON.stringify({ vol: f.vol || '', feat: f.feat || [], sort: f.sort || 'popular', lines: f.lines || '' })); } catch {} };

// r36.16: the Slots page shows ONE row of categories and, on "All", a section per category (each with "See all");
// volatility, features, sort and studios moved into the Filters sheet. Old links (?cat= / ?col=) still land on the
// matching category.
export const SLOTCATS = [
  { id: 'all', name: 'All', ic: 'seven' },
  { id: 'popular', name: 'Popular', ic: 'flame', top: true },
  { id: 'new', name: 'New', ic: 'gift', pick: g => g.badge === 'NEW' },
  { id: 'fruit', name: 'Classic Fruits', ic: 'cherry', pick: g => (g.tags || []).includes('classic') },
  { id: 'jackpot', name: 'Jackpot', ic: 'trophy', pick: g => !!g.jackpot && g.jackpot !== 'none' },
  { id: 'bonus', name: 'Bonus Games', ic: 'book', pick: g => !!g.scatter || !!g.buyRound || (g.tags || []).includes('bonus') && !(g.tags || []).includes('classic') },
  { id: 'buy', name: 'Bonus Buy', ic: 'coins', pick: g => !!(g.buy || g.buyRound) },
  { id: 'hold', name: 'Hold & Spin', ic: 'bell', pick: g => (g.set || []).includes('bellcoin') },
  { id: 'tumble', name: 'Tumbles & Ways', ic: 'diamond', pick: g => g.mode === 'grid' || g.mode === 'ways' },
  { id: 'fav', name: 'Favorites', ic: 'heart' }
];
// old ids → new: categories of r31 and the shortcuts on the home page
export const CAT_ALIAS = { classic: 'fruit', ways: 'tumble', grid: 'tumble', hot: 'popular', high: 'all' };

// ---------- r36.27: lobby set by the admin (settings.lobby) on top of the automatic rules ----------
// lobby = { top10: [ids], recoNew: [ids], cats: { catId: { add: [ids], remove: [ids] } } }; empty = the defaults as before.
export const ADMIN_CATS = ['popular', 'new', 'fruit', 'jackpot', 'bonus', 'buy', 'hold', 'tumble'];
/** the Top 10 order in force: the admin's list when set, else the built-in one */
export const topOrder = (lobby, fallback) => Array.isArray(lobby?.top10) && lobby.top10.length ? lobby.top10 : fallback;
/** games of a category: the automatic rule, plus the games the admin added, minus the ones the admin removed */
export function catList(list, c, lobby, top) {
  const o = lobby?.cats?.[c.id] || {}, add = o.add || [], rem = o.remove || [];
  if (c.top) {
    const rank = g => { const i = top.indexOf(g.id); return i >= 0 ? i : add.includes(g.id) ? top.length + add.indexOf(g.id) : 999; };
    const sorted = list.filter(g => !rem.includes(g.id)).map((g, i) => ({ g, i })).sort((a, b) => rank(a.g) - rank(b.g) || a.i - b.i).map(x => x.g);
    const last = sorted.reduce((m, g, i) => add.includes(g.id) ? i : m, -1);
    return sorted.slice(0, Math.max(12, last + 1));
  }
  return list.filter(g => ((c.pick ? c.pick(g) : true) || add.includes(g.id)) && !rem.includes(g.id));
}
/** automatic membership (no admin changes) of one game in every admin category: for the admin panel */
export function autoCats(games, g, top) {
  return ADMIN_CATS.filter(id => { const c = SLOTCATS.find(x => x.id === id); return catList(games, c, null, top).some(x => x.id === g.id); });
}
