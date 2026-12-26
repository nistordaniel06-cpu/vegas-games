// r37.19 My stats: numbers and three charts (money per day, time per day, favourite games) from the player's own rounds, slots and
// tables together. Tap a day to read it; "Show as a table" has the same figures as text. Nothing here says how much a game returns.
import * as st from './store.js';
import { esc, pageCss, pageTitle, tile } from './ui.js';
import { others } from './search.js';
import { tt } from './tables/tt.js';

const nameOf = g => g.title || others().find(x => x.id === g.game)?.name || { holdem: tt('g.holdem'), baccarat: 'Baccarat', wheel: tt('g.wheel') }[g.game] || g.game;
const hm = m => m < 1 ? '< 1 min' : m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`;
const top = v => { if (v <= 0) return 1; const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 4, 6, 8, 10].map(k => k * p).find(x => x >= v); };
export async function statsPage(view, { byId, footer }) {
  pageCss(); const T = pageTitle('stats', 'My stats'); view.innerHTML = `${T}<p class="muted" data-mst-l>Loading…</p>`;
  let j; try { j = await st.api('myStats'); } catch (e) { view.innerHTML = `${T}<div class="empty">${esc(e.message)}</div>`; return; }
  if (!view.isConnected) return; const S = j.split, n = S.slots.rounds + S.tables.rounds;
  if (!n) { view.innerHTML = `${T}<div class="empty">No rounds in Real mode yet. Your numbers will show here after you play.</div>${footer()}`; return; }
  const k = (v, l) => `<div class="k"><b>${v}</b><small>${l}</small></div>`, L = document.documentElement.lang === 'ro' ? 'ro-RO' : 'en-GB', D = j.days, dt = (d, o) => new Date(d + 'T12:00:00Z').toLocaleDateString(L, o);
  const mMax = top(Math.max(...D.map(d => Math.max(d.staked, d.won)))), tMax = top(Math.max(...D.map(d => d.minutes))), gMax = Math.max(1, ...j.games.map(g => g.rounds));
  const axis = d => { const i = D.indexOf(d); return i % 3 === 1 ? dt(d.day, { day: 'numeric', month: 'short' }) : ''; };
  const chart = (id, max, unit, bars) => `<div class="ch" data-ch="${id}"><div class="ch-y" aria-hidden="true"><span>${unit(max)}</span><span>${unit(max / 2)}</span><span>0</span></div><div class="ch-p">${D.map((d, i) => `<button class="ch-d" data-i="${i}" aria-label="${dt(d.day, { day: 'numeric', month: 'long' })}">${bars(d).map(([v, c]) => `<i class="${c}" style="height:${v > 0 ? Math.max(1.5, v / max * 100) : 0}%"></i>`).join('')}<span>${axis(d)}</span></button>`).join('')}</div></div>`;
  view.innerHTML = `${T}
    <p class="muted" style="font-size:13px">${n >= 1000 ? 'Your last rounds' : 'All your rounds'} in Real mode, slots and tables.</p>
    <div class="mst">${k((n).toLocaleString(L), 'rounds played')}${k(hm(j.minutes), 'time playing (about)')}${k(st.fmt(S.slots.staked + S.tables.staked), 'staked')}${k(st.fmt(S.slots.won + S.tables.won), 'won')}
      ${j.biggest ? k(st.fmt(j.biggest.win), `biggest win · ${esc(nameOf(j.biggest))}${j.biggest.x ? ` · ${j.biggest.x}× stake` : ''}`) : ''}${k(j.games[0] ? esc(nameOf(j.games[0])) : '—', 'your most played game')}</div>
    <section class="card chc"><h2>Staked and won</h2><p class="ch-l"><span><i class="c1"></i><b>Staked</b></span><span><i class="c2"></i><b>Won</b></span><em>last 14 days</em></p>${chart('m', mMax, v => mMax < 10 ? st.fmt(v) : st.fmt0(v), d => [[d.staked, 'c1'], [d.won, 'c2']])}<p class="ch-t" data-t="m" aria-live="polite">Tap a day to see it.</p></section>
    <section class="card chc"><h2>Time played</h2><p class="ch-l"><span>Minutes a day</span><em>last 14 days</em></p>${chart('t', tMax, v => Math.round(v * 10) / 10 + '', d => [[d.minutes, 'c1']])}<p class="ch-t" data-t="t" aria-live="polite">Tap a day to see it.</p></section>
    <section class="card chc"><h2>Favourite games</h2><p class="ch-l"><span>Rounds played</span></p><ul class="ch-h">${j.games.map(g => `<li><span>${esc(nameOf(g))}</span><b>${g.rounds.toLocaleString(L)}</b><i><u style="width:${Math.max(1.5, g.rounds / gMax * 100)}%"></u></i></li>`).join('')}</ul></section>
    <details class="card fold"><summary>Show as a table</summary><div style="overflow-x:auto"><table class="tbl"><thead><tr><th>Day</th><th class="r">Rounds</th><th class="r">Staked</th><th class="r">Won</th><th class="r">Minutes</th></tr></thead><tbody>${[...D].reverse().filter(d => d.rounds).map(d => `<tr><td>${dt(d.day, { day: 'numeric', month: 'short' })}</td><td class="r">${d.rounds}</td><td class="r">${st.fmt(d.staked)}</td><td class="r">${st.fmt(d.won)}</td><td class="r">${d.minutes}</td></tr>`).join('')}</tbody></table></div></details>
    ${j.favorites.length ? `<section class="sec"><div class="sec-h"><h2>Most <span class="goldtext">played</span></h2></div><div class="rail">${j.favorites.map(f => byId(f.game)).filter(Boolean).map(g => tile(g)).join('')}</div></section>` : ''}
    <p class="muted" style="font-size:12px">Want to take a break or set limits? <a href="#/account/limits">Responsible gaming</a>.</p>${footer()}`;
  const show = (c, i) => { const d = D[i], h = `<b>${dt(d.day, { weekday: 'long', day: 'numeric', month: 'long' })}</b> `; view.querySelectorAll(`[data-ch="${c}"] .ch-d`).forEach((x, q) => x.classList.toggle('on', q === i));
    view.querySelector(`[data-t="${c}"]`).innerHTML = c === 'm' ? `${h}<span><i class="c1"></i>${st.fmt(d.staked)}</span> <span><i class="c2"></i>${st.fmt(d.won)}</span>` : `${h}<span>${hm(d.minutes)}</span>`; };
  view.querySelectorAll('[data-ch]').forEach(c => { const f = e => { const b = e.target.closest('.ch-d'); if (b) show(c.dataset.ch, +b.dataset.i); }; c.addEventListener('click', f); c.addEventListener('pointerover', f); c.addEventListener('focusin', f); });
}
