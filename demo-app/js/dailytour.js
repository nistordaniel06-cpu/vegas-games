// Daily tournament: one slot per UTC day, rotating through the whole lobby. r36.38: the board, the prizes and the claim are on
// the server (api/_tour.js, real players only); this module keeps the slot rotation (same as the server) and the page.
import * as st from './store.js';
import { GAMES } from './data.js';
import { pageTitle, toast } from './ui.js';
const bar = () => import('./tournaments.js');
const today0 = () => new Date().toISOString().slice(0, 10);
export const dayNo = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);
/** the slot of the day: walks through the lobby in order, one per day */
export function gameOfDay(day = today0()) { const n = GAMES.length; return GAMES[((dayNo(day) % n) + n) % n]; }
export const msLeft = (now = Date.now()) => 864e5 - (now % 864e5);

// ---- the page (#/daily) — r36.38: the board comes from the server, real players only ----
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const left = (end = Date.now() + msLeft()) => { const ms = Math.max(0, end - Date.now()), h = Math.floor(ms / 36e5); return `${h}h ${Math.floor(ms % 36e5 / 6e4)}m`; };
const MEDAL = ['medal-gold', 'medal-silver', 'medal-bronze'];
export function dailyPage(view) {
  view.innerHTML = `<section class="sec tour" data-daily>${pageTitle('daily', 'Daily Tournament')}<p class="muted">Loading…</p></section>`;
  const paint = async () => {
    let j; try { j = await st.api('dtour'); } catch (e) { view.innerHTML = `<section class="sec tour" data-daily>${pageTitle('daily', 'Daily Tournament')}<div class="empty">${esc(e.message)}</div></section>`; return; }
    if (!view.isConnected) return;
    const game = GAMES.find(g => g.id === j.game) || gameOfDay(), me = st.me(), pz = j.prizes || [0, 0, 0], anyPrize = pz.some(v => v > 0), p = j.prev;
    const rowHtml = r => `<li class="${r.me ? 'me' : ''}" data-drow><span class="rk">${r.rank <= 3 ? `<img class="uic" src="/assets/ui/${MEDAL[r.rank - 1]}.webp" alt="${r.rank}">` : r.rank}</span><span class="nm">${r.me ? 'You' : esc(r.name)}</span><b class="sc">×${r.m}</b></li>`;
    const { meBar } = await bar(); if (!view.isConnected) return;
    view.innerHTML = `<section class="sec tour" data-daily>${pageTitle('daily', 'Daily Tournament')}
      <p class="muted">Today's slot: <b data-dgame>${esc(game.title)}</b> · ends in <b>${left(j.endsAt)}</b></p>
      ${p && p.prize > 0 && !p.claimed ? `<div class="tour-claim"><span>Yesterday you finished <b>#${p.rank}</b>. Prize: <b>${st.fmt(p.prize)}</b> Bonus.</span><button class="btn btn-gold" data-dclaim>Collect</button></div>` : ''}
      <a class="btn btn-gold btn-block" href="${me ? `#/game/${esc(game.id)}` : '#/auth'}">${me ? `Play ${esc(game.title)}` : 'Sign in to take part'}</a>
      <p class="muted tour-d">Your best win in one paid round on this slot, as a multiple of your stake (stake €${(j.minStake || 0.2).toFixed(2)} or more). Free spins and practice rounds don't count. Only real players are on the board.</p>
      ${j.top.length ? `<ol class="tour-list" data-dlist>${j.top.map(rowHtml).join('')}</ol>` : '<div class="empty" data-dempty>No scores yet today. The first win on this slot takes the top spot.</div>'}
      <p class="tour-me" data-dme>${j.me ? `Your place: <b>#${j.me.rank}</b> of ${j.count} · ×${j.me.m}` : me ? 'You have no score yet today. Win a paid round on this slot to enter.' : 'Sign in and play this slot to enter.'}</p>
      <p class="muted tour-d">${anyPrize ? `Prizes as Bonus, collected the next day: 1st ${st.fmt(pz[0])}, 2nd ${st.fmt(pz[1])}, 3rd ${st.fmt(pz[2])}.` : 'No prizes are set for this tournament right now; play for the top spot.'} A new slot every day at 00:00 UTC.</p>${me && j.me ? meBar(j.me, 'm', j.count) : ''}</section>`;
    view.querySelector('[data-dclaim]')?.addEventListener('click', async e => {
      e.currentTarget.disabled = true;
      try { const r = await st.api('dtourClaim'); const g = st.state().guest; ((g.badges ||= { earned: {}, rounds: 0, best: 0, streak: 0, last: null }).earned['daily-podium'] ||= Date.now()); st.save(); toast(`Daily Tournament: +${st.fmt(r.amount)} Bonus`); } catch (err) { toast(err.message, 'red'); }
      paint();
    });
  };
  paint();
}
