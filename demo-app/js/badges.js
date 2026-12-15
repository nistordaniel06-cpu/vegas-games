// Badges: small goals shown on the Missions page. Earned on this device (guest.badges), from the rounds the player plays.
import * as st from './store.js';
import { toast } from './ui.js';
import { plays } from './reco.js';
export const NEW_THEMES = ['golden-book', 'blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'sweet-tumble', 'burning-hot-vegas'];
export const BADGES = [
  { id: 'first-spin', name: 'First spin', desc: 'Play your first round.', ok: s => s.rounds >= 1 },
  { id: 'big-win', name: 'First big win', desc: 'Win 20 times your stake or more in one round.', ok: s => s.best >= 20 },
  { id: 'mega-win', name: 'Mega win', desc: 'Win 100 times your stake or more in one round.', ok: s => s.best >= 100 },
  { id: 'explorer', name: 'Theme explorer', desc: 'Play all 5 new themes at least once.', ok: s => NEW_THEMES.every(id => (s.plays[id] || 0) > 0) },
  { id: 'regular', name: 'Regular', desc: 'Play 100 rounds.', ok: s => s.rounds >= 100 },
  { id: 'daily-podium', name: 'Daily podium', desc: 'Finish in the top 3 of a Daily Tournament.', ok: () => false },   // awarded when the prize is collected
  { id: 'streak-7', name: '7 days in a row', desc: 'Visit the casino 7 days in a row.', ok: s => s.streak >= 7 },
];
const G = () => { const g = st.state().guest; return (g.badges ||= { earned: {}, rounds: 0, best: 0, streak: 0, last: null }); };
const stats = b => ({ rounds: b.rounds, best: b.best, streak: b.streak, plays: plays() });
/** award every badge whose goal is now met; returns the newly earned ones */
export function evaluate(now = Date.now()) {
  const b = G(), s = stats(b), got = BADGES.filter(x => !b.earned[x.id] && x.ok(s));
  got.forEach(x => { b.earned[x.id] = now; }); if (got.length) st.save();
  return got;
}
/** one finished round: counts it, remembers the best multiple of the stake, awards badges */
export function onRound(stake, win) {
  const b = G(); b.rounds++; if (stake > 0) b.best = Math.max(b.best, Math.floor(win / stake * 100) / 100);
  const got = evaluate(); st.save();
  got.forEach(x => toast(`Badge unlocked: ${x.name}`)); return got;
}
/** a visit on this day: extends or restarts the daily streak */
export function onVisit(today = new Date().toISOString().slice(0, 10)) {
  const b = G(); if (b.last === today) return b.streak;
  const y = new Date(Date.parse(today + 'T00:00:00Z') - 864e5).toISOString().slice(0, 10);
  b.streak = b.last === y ? b.streak + 1 : 1; b.last = today; evaluate(); st.save(); return b.streak;
}
export function badgesHtml() {
  const b = G(), s = stats(b);
  const n = BADGES.filter(x => b.earned[x.id]).length;
  const prog = x => x.id === 'streak-7' ? `${Math.min(b.streak, 7)}/7 days` : x.id === 'regular' ? `${Math.min(b.rounds, 100)}/100 rounds` : x.id === 'explorer' ? `${NEW_THEMES.filter(id => (s.plays[id] || 0) > 0).length}/5 themes` : '';
  return `<section class="card badges" data-badges><div class="sec-h" style="margin:0 0 8px"><h2 style="font-size:20px">Badges</h2><span class="muted" style="font-size:13px">${n} of ${BADGES.length}</span></div>
    <div class="bgrid">${BADGES.map(x => { const on = !!b.earned[x.id]; return `<div class="bdg ${on ? 'on' : ''}" data-badge="${x.id}" aria-label="${x.name}: ${on ? 'earned' : 'locked'}"><span class="bi" aria-hidden="true">${on ? '★' : '☆'}</span><b>${x.name}</b><small>${x.desc}</small>${on ? '<em>Earned</em>' : prog(x) ? `<em class="muted">${prog(x)}</em>` : ''}</div>`; }).join('')}</div></section>`;
}
