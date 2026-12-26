// Weekly tournaments: two leaderboards (best slot win as a multiple of the stake; chips won at the live tables).
import { tapi, eur, esc, toast } from './tables/shell.js';
import * as st from './store.js';
import { pageCss, pageTitle } from './ui.js';

/** r37.19 my place, always on the screen: rank, score, and what is missing to the next place and to a prize place */
export function meBar(me, key, count) {
  pageCss();
  const score = v => key === 'm' ? '×' + v : '+' + eur(v), miss = x => key === 'm' ? `Beat ${score(x.at)} to take place ${x.rank}` : `${eur(Math.max(1, x.need))} more to place ${x.rank}`;
  if (!me) return '<div class="tmeb none" data-meb><b>—</b><div><strong>You are not on the board yet</strong><span>Your first result puts you on it.</span></div></div>';
  return `<div class="tmeb${me.rank <= 3 ? ' pod' : ''}" data-meb><b>#${me.rank}</b><div><strong><span>Your place</span>${count ? `<small>of ${count}</small>` : ''}<em>${score(me[key])}</em></strong><span>${me.next ? miss(me.next) : 'You are in first place. Hold on to it!'}</span>${me.podium && me.podium.rank !== me.next?.rank ? `<span>${miss(me.podium)} and win a prize</span>` : ''}</div></div>`;
}
export async function tournaments(view) {
  view.innerHTML = '<section class="sec">' + pageTitle('tournaments', 'Tournaments') + '<p class="muted">Loading…</p></section>';
  if (!st.me()) { view.innerHTML = '<section class="sec">' + pageTitle('tournaments', 'Tournaments') + '<p class="muted">Sign in to enter the weekly tournaments.</p><a class="btn btn-gold" href="#/auth?next=%23%2Ftournaments">Sign in</a></section>'; return; }
  let T; try { T = await tapi('tour'); } catch (e) { view.innerHTML = `<section class="sec">${pageTitle('tournaments', 'Tournaments')}<p class="muted">${esc(e.message)}</p></section>`; return; }
  let tab = 'slots';
  const left = () => { const ms = Math.max(0, T.endsAt - Date.now()), d = Math.floor(ms / 864e5), h = Math.floor(ms % 864e5 / 36e5); return d ? `${d}d ${h}h` : `${h}h ${Math.floor(ms % 36e5 / 6e4)}m`; };
  const rows = b => b.top.length ? b.top.map(r => `<li class="${r.me ? 'me' : ''}"><span class="rk">${r.rank <= 3 ? `<img class="uic" src="/assets/ui/${['medal-gold', 'medal-silver', 'medal-bronze'][r.rank - 1]}.webp" alt="${r.rank}">` : r.rank}</span><span class="nm">${esc(r.name)}</span><b>${tab === 'slots' ? '×' + r.m : '+' + eur(r.net)}</b>${r.rank <= 3 ? `<em>${eur(T.prizes[r.rank - 1])}</em>` : ''}</li>`).join('') : '<li class="empty">No entries yet. Be the first!</li>';
  const paint = () => {
    const b = T[tab], p = T.prev, due = p?.due || 0;
    view.innerHTML = `<section class="sec tour">${pageTitle('tournaments', 'Tournaments')}
      <p class="muted">Week ${esc(T.week)} · ends in <b>${left()}</b></p>
      ${due ? `<div class="tour-claim"><span>You placed in last week's tournament! Prize: <b>${eur(due)}</b> into your balance.</span><button class="btn btn-gold" data-claim>Claim</button></div>` : ''}
      <div class="seg3" role="tablist"><button role="tab" data-tab="slots" aria-selected="${tab === 'slots'}">Slots</button><button role="tab" data-tab="tables" aria-selected="${tab === 'tables'}">Live tables</button></div>
      <p class="muted tour-d">${tab === 'slots' ? `Your best single win as a multiple of your stake. Paid spins of ${st.fmt(T.minStake)} or more count.` : 'Chips won at the live roulette and blackjack tables this week.'}</p>
      <ol class="tour-list">${rows(b)}</ol>
      <p class="muted tour-d">Prizes per board: 1st ${eur(T.prizes[0])}, 2nd ${eur(T.prizes[1])}, 3rd ${eur(T.prizes[2])} paid into your account balance after the week ends. One entry per account; free spins and free-play do not count.</p>${meBar(b.me, tab === 'slots' ? 'm' : 'net', b.count)}</section>`;
    view.querySelectorAll('[data-tab]').forEach(x => x.onclick = () => { tab = x.dataset.tab; paint(); });
    view.querySelector('[data-claim]')?.addEventListener('click', async () => { try { const r = await tapi('tourClaim'); toast(`+${eur(r.claimed)} Play credits`); T.prev.due = 0; T.prev.claimed = true; paint(); } catch (e) { toast(e.message, 'red'); } });
  };
  paint();
}
