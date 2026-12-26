// Play levels (Demo): Bronze → Silver → Gold → Platinum → Diamond, by the total amount staked in rounds.
// Kept in whole cents on this device (guest.lvl); the total only ever goes up. Play credits are not money.
// These levels are separate from the Real-mode VIP tiers (server points); the avatar frame shows whichever is higher.
import * as st from './store.js';
import { toast, confetti, esc } from './ui.js';
export const LEVELS = [
  { id: 'bronze',   name: 'Bronze',   at: 0,           frame: 'frame-bronze',   daily: 250 },
  { id: 'silver',   name: 'Silver',   at: 500000,      frame: 'frame-silver',   daily: 500 },
  { id: 'gold',     name: 'Gold',     at: 2500000,     frame: 'frame-gold',     daily: 1000 },
  { id: 'platinum', name: 'Platinum', at: 10000000,    frame: 'frame-sapphire', daily: 1750 },
  { id: 'diamond',  name: 'Diamond',  at: 50000000,    frame: 'frame-crown',    daily: 3000 },
];
const L = () => { const g = st.state().guest; return (g.lvl ||= { w: 0, claimed: null }); };
export const centsOf = v => Math.max(0, Math.round((Number(v) || 0) * 100));
export function levelIndex(cents) { let k = 0; LEVELS.forEach((l, i) => { if (cents >= l.at) k = i; }); return k; }
export const levelOf = cents => LEVELS[levelIndex(cents)];
/** where the player stands: current level, next level, share of the way between the two, cents still to go */
export function progress(cents) {
  const i = levelIndex(cents), cur = LEVELS[i], next = LEVELS[i + 1] || null;
  return { index: i, level: cur, next, pct: next ? Math.min(100, Math.floor((cents - cur.at) / (next.at - cur.at) * 100)) : 100, toNext: next ? next.at - cents : 0 };
}
export const wagered = () => L().w;
/** one paid round: adds the stake (never lowers the total); returns the new level when it just went up */
export function addWager(stake) {
  const c = centsOf(stake); if (!c) return null;
  const l = L(), before = levelIndex(l.w); l.w += c; const after = levelIndex(l.w); st.save();
  if (after > before) { toast(`Level up: ${LEVELS[after].name}!`); return LEVELS[after]; }
  return null;
}
export const dailyAmount = (cents = L().w) => levelOf(cents).daily;
export const canClaim = (today = new Date().toISOString().slice(0, 10)) => L().claimed !== today;
/** once per UTC day: play credits by level */
export function claimDaily(today = new Date().toISOString().slice(0, 10)) {
  const l = L(); if (l.claimed === today) return 0;
  const amt = dailyAmount(); const g = st.state().guest; g.demo = st.round2((g.demo || 0) + amt); l.claimed = today; st.save(); return amt;
}
/** frame for the avatar: the higher of the Demo level and the Real VIP tier index (both are 5-step ladders) */
export function frameFor(realIndex = 0, realFrame = LEVELS[0].frame) { const i = levelIndex(L().w); return i > realIndex ? LEVELS[i].frame : realFrame; }
const eur = c => st.fmt0(c / 100);
export function levelCardHtml() {
  const w = L().w, p = progress(w), open = canClaim();
  return `<div class="card lvlcard" data-lvlcard>
    <div class="lvl-h"><img class="lvl-fr" src="/assets/ui/${p.level.frame}.webp" alt="" width="44" height="44" draggable="false"><div><b class="lvl-n goldtext" data-lvl-name>${esc(p.level.name)}</b><div class="muted" style="font-size:13px">Demo level</div></div></div>
    <div class="bar" role="progressbar" aria-label="Progress to ${esc(p.next ? p.next.name : p.level.name)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${p.pct}"><i style="width:${p.pct}%" data-lvl-bar></i></div>
    <p class="muted" style="font-size:13px;margin:6px 0 10px" data-lvl-txt>${p.next ? `${eur(w)} staked · ${eur(p.toNext)} more to reach ${esc(p.next.name)}` : `${eur(w)} staked · top level reached`}</p>
    <div class="lvl-row">${LEVELS.map((l, i) => `<span class="${i <= p.index ? 'on' : ''}" data-lvl="${l.id}">${esc(l.name)}<small>+${st.fmt0(l.daily)}</small></span>`).join('')}</div>
    <button class="btn btn-gold btn-block" data-lvl-claim ${open ? '' : 'disabled'}>${open ? `Collect ${st.fmt0(dailyAmount())} Demo credits for today` : 'Demo credits collected today'}</button>
    <p class="muted" style="font-size:12px;margin:8px 0 0">Levels count what you stake in rounds. Free spins don't count. Demo credits are for practice only; they are not money.</p></div>`;
}
export function wireLevelCard(root, after) {
  root.querySelector('[data-lvl-claim]')?.addEventListener('click', e => {
    const amt = claimDaily(); if (!amt) return; confetti(); toast(`+${st.fmt0(amt)} Demo credits added`); e.target.disabled = true; e.target.textContent = 'Demo credits collected today'; after?.();
  });
}
