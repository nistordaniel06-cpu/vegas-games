// Daily tournament (Demo): one slot per UTC day, rotating through the whole lobby. Your score is your best win in one paid Demo round
// on that slot, as a multiple of the stake. The other 20 players are fictional and fixed by the date, so every device sees the same board.
// Everything for you is kept on this device (guest.dtour); nothing is sent to a server. Demo credits are not money.
import * as st from './store.js';
import { GAMES } from './data.js';
import { toast } from './ui.js';
export const PRIZES = [2000, 1000, 500];   // demo credits for 1st, 2nd, 3rd
export const BOTS = 20;
const today0 = () => new Date().toISOString().slice(0, 10);
export const dayNo = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);
/** the slot of the day: walks through the lobby in order, one per day */
export function gameOfDay(day = today0()) { const n = GAMES.length; return GAMES[((dayNo(day) % n) + n) % n]; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hash = s => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const FIRST = ['Mira', 'Teo', 'Lina', 'Rafa', 'Nox', 'Sasha', 'Bruno', 'Iris', 'Kai', 'Vera', 'Dario', 'Zoe', 'Milo', 'Anka', 'Leo', 'Nina', 'Otto', 'Pia', 'Ravi', 'Tara', 'Gus', 'Elio', 'Mona', 'Yuri', 'Cleo', 'Hugo', 'Alba', 'Remy', 'Lola', 'Finn', 'Dora', 'Ivo', 'Selma', 'Abel', 'Noor', 'Cato', 'Rosa', 'Egon', 'Faye', 'Jago'];
const TAG = ['Ace', 'Moon', 'Gold', 'Jade', 'Neon', 'Storm', 'Ember', 'Royal', 'Lucky', 'Velvet'];
/** the 20 fictional players of a day: same day and slot → same list, best first */
export function board(day = today0()) {
  const g = gameOfDay(day), r = rng(hash(day + '|' + g.id)), scale = 0.6 + r() * 0.8;
  const pool = FIRST.map((n, i) => [r(), n]).sort((a, b) => a[0] - b[0]).slice(0, BOTS).map(x => x[1]);
  const rows = pool.map((n, i) => ({ name: `${n}_${TAG[Math.floor(r() * TAG.length)]}${10 + Math.floor(r() * 90)}`, score: Math.max(3, Math.round(150 * scale * Math.pow(0.82, i) * (0.8 + 0.4 * r()) * 100) / 100) }));
  rows.sort((a, b) => b.score - a.score);
  return rows.map((x, i) => ({ ...x, rank: i + 1 }));
}
/** your place among the 20: ties go to the fictional player, so you never move up by luck of a tie */
export const rankOf = (score, day = today0()) => score > 0 ? 1 + board(day).filter(b => b.score >= score).length : null;
const D = () => (st.state().guest.dtour ||= { day: null, game: null, best: 0, rounds: 0, done: [] });
/** a new day starts: yesterday's result (with its final place) joins the list of results waiting for a prize check */
export function rollover(day = today0()) {
  const d = D(); if (d.day === day) return d;
  if (d.day && d.best > 0) { (d.done ||= []).push({ day: d.day, game: d.game, best: d.best, rank: rankOf(d.best, d.day) }); d.done = d.done.slice(-7); }
  d.day = day; d.game = gameOfDay(day).id; d.best = 0; d.rounds = 0; st.save(); return d;
}
/** one finished paid Demo round; counts only on the slot of the day. Returns true when it set a new best. */
export function onRound(gameId, stake, win, day = today0()) {
  const d = rollover(day); if (gameId !== d.game || !(stake > 0)) return false;
  d.rounds++; const m = Math.round(win / stake * 100) / 100; let up = false;
  if (m > d.best) { d.best = m; up = true; } st.save(); return up;
}
export const myScore = (day = today0()) => rollover(day).best;
/** the board with you placed in it: top 20 fictional players, and your row when you have a score */
export function standings(day = today0()) {
  const b = board(day), d = rollover(day), me = d.best > 0 ? { name: 'You', score: d.best, me: true, rank: rankOf(d.best, day) } : null;
  const rows = b.map(x => ({ ...x, rank: x.rank + (me && x.score < d.best ? 1 : 0) }));
  if (me) rows.splice(me.rank - 1, 0, me);
  return { rows, me, game: gameOfDay(day) };
}
export const prizeFor = rank => rank >= 1 && rank <= PRIZES.length ? PRIZES[rank - 1] : 0;
/** finished days with a prize still to collect */
export function due(day = today0()) { return (rollover(day).done || []).filter(x => prizeFor(x.rank) > 0).map(x => ({ ...x, prize: prizeFor(x.rank) })); }
/** pays every waiting prize once and awards the Daily podium badge; returns the credit paid (0 when nothing is due) */
export function claim(day = today0()) {
  const d = rollover(day), list = due(day); d.done = []; let amt = 0;
  list.forEach(x => { amt += x.prize; });
  if (amt) { const g = st.state().guest; g.demo = st.round2((g.demo || 0) + amt); ((g.badges ||= { earned: {}, rounds: 0, best: 0, streak: 0, last: null }).earned['daily-podium'] ||= Date.now()); toast(`Daily tournament: +${st.fmt0(amt)} demo credits`); }
  st.save(); return amt;
}
export const msLeft = (now = Date.now()) => 864e5 - (now % 864e5);

// ---- the page (#/daily) ----
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const left = () => { const ms = msLeft(), h = Math.floor(ms / 36e5); return `${h}h ${Math.floor(ms % 36e5 / 6e4)}m`; };
export function dailyPage(view) {
  const paint = () => {
    const { rows, me, game } = standings(), owe = due(), total = owe.reduce((a, x) => a + x.prize, 0);
    view.innerHTML = `<section class="sec tour" data-daily><h1>Daily Tournament</h1>
      <p class="muted">Today's slot: <b data-dgame>${esc(game.title)}</b> · ends in <b>${left()}</b></p>
      ${total ? `<div class="tour-claim"><span>You placed on the podium! Prize: <b>${st.fmt0(total)}</b> demo credits.</span><button class="btn btn-gold" data-dclaim>Claim</button></div>` : ''}
      <a class="btn btn-gold btn-block" href="#/game/${esc(game.id)}?demo">Play ${esc(game.title)}</a>
      <p class="muted tour-d">Your best win in one paid Demo round on this slot, as a multiple of your stake. Free spins don't count. The other players are fictional.</p>
      <ol class="tour-list" data-dlist>${rows.map(r => `<li class="${r.me ? 'me' : ''}" data-drow><span class="rk">${r.rank <= 3 ? `<img class="uic" src="/assets/ui/${['medal-gold', 'medal-silver', 'medal-bronze'][r.rank - 1]}.webp" alt="${r.rank}">` : r.rank}</span><span class="nm">${esc(r.name)}</span><b class="num">×${r.score}</b></li>`).join('')}</ol>
      <p class="tour-me" data-dme>${me ? `Your place: <b>#${me.rank}</b> · ×${me.score}` : 'You have no score yet today. Play a paid round to enter.'}</p>
      <p class="muted tour-d">Prizes in demo credits, collected after the day ends: 1st ${st.fmt0(PRIZES[0])}, 2nd ${st.fmt0(PRIZES[1])}, 3rd ${st.fmt0(PRIZES[2])}, plus the Daily podium badge. A new slot every day at 00:00 UTC. Demo credits are not money.</p></section>`;
    view.querySelector('[data-dclaim]')?.addEventListener('click', () => { claim(); paint(); });
  };
  paint();
}
