// r37.26 What one staff member may open. An owner may do everything; support and admin keep their level, and the owner can also
// tick only some areas. A new action that is missing from this list is refused to restricted staff until it is added here.
export const AREAS = ['cashier', 'balance', 'players', 'support', 'games', 'promos', 'reports', 'system'];
const MAP = {
  '*': 'me login logout password prefs mySessions endMySession code2Start code2On code2Off devKey devGet devSave devTest devDrop notes handover settings depCount',
  cashier: 'deposits deposit playerDeposits wdDecide depDecide cashier ledger ibanFree',
  balance: 'adjust', players: 'players player note message status resetPassword setDob code2Player p360 p360Search p360Note p360Rounds p360Export kycDecide kycImage checkReceipt events',
  support: 'inbox chatGet chatPic chatTake chatReply chatStatus message', games: 'covers coverSave coverDrop casinoGames casinoShow tables tablesSave liveTables liveSched liveSave tableRounds tableOps tableFree chatDelete risk riskLimit payoutPreview gamesReport setJpGames resetPool setPool',
  promos: 'news newsPic bonusCosts campPreview campCreate campRun camps campResult broadcast pushStats', reports: 'dashboard today report compare hours pdfData dailyReport gamesReport mechReport likes searches path goal viewLink',
  system: 'safety backupNow backupCheck backupDrill linkOk errors errorStatus watch slowRounds launchGet launchCheck audit alerts alert alertStatus dailyAlerts testEvent space'
};
const OWNER = 'admins saveAdmin deletePlayer kycSave backupPart cashierSave'.split(' ');   // the owner's level is asked for anyway
const SEC = { games: 'games lobby banners home season gotm ticker footer shop jackpots jackpotRate mechOff sessionSummary maxTopup announcement symalbum', promos: 'refer promoCodes promos wheel missions welcome events perks drops vip dtour calendar' };
const has = (list, a) => list.split(' ').includes(a);
/** the areas an action belongs to (null = everybody) */
export function areasOf(act, b = {}) { if (has(MAP['*'], act)) return null; if (act === 'saveSettings' || act === 'resetSection') return Object.keys(SEC).filter(k => has(SEC[k], String(b.section))); return Object.keys(MAP).filter(k => k !== '*' && has(MAP[k], act)); }
export const known = act => OWNER.includes(act) || act === 'saveSettings' || act === 'resetSection' || areasOf(act) === null || areasOf(act).length > 0;
export const may = (adm, act, b) => { if (adm.role === 'owner' || !Array.isArray(adm.allow)) return true; const A = areasOf(act, b); return A === null || A.some(x => adm.allow.includes(x)); };
/** notifications: the area of the page they open */
export const mayPage = (adm, url) => { if (adm.role === 'owner' || !Array.isArray(adm.allow)) return true; const p = String(url || '').replace(/^\/?#\//, '').split('/')[0], a = { cashier: 'cashier', support: 'support', players: 'players', p360: 'players', alerts: 'system', health: 'system', safety: 'system', games: 'games', tables: 'games', bonuses: 'promos' }[p]; return !a || adm.allow.includes(a); };
export const cleanAllow = v => { if (!Array.isArray(v)) return null; const L = AREAS.filter(a => v.includes(a)); return L.length === AREAS.length ? null : L; };
