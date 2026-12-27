// r37.20 Slot duel: two players on the same slot, 20 paid spins each inside 20 minutes, the best multiplier wins. No stake on the
// duel and no prize. The page, and the small strip shown over the slot while a duel is on (duelBar).
import * as st from './store.js';
import { GAMES } from './data.js';
import { entry } from './registry.js';
import { esc, toast, pageCss } from './ui.js';
const KEY = 'vg-duel', keep = d => { try { d ? localStorage.setItem(KEY, JSON.stringify({ g: d.game, end: Date.now() + d.left })) : localStorage.removeItem(KEY); } catch {} };
const mm = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
const cov = g => { const x = GAMES.find(y => y.id === g), c = x && entry(x).coverImage; return c ? '/' + c : '/assets/ui/trophy.webp'; };
export function duelPage(view, { q, backHead }) {
  pageCss(); let J = null, got = 0, stop = false, t1 = 0, t2 = 0, pick = q?.get?.('g') || '', code = (q?.get?.('c') || '').toUpperCase(), sig = '';
  view.innerHTML = `<div class="narrow" style="max-width:760px">${backHead('Slot duel')}<div data-du><div class="card"><p class="muted">Loading…</p></div></div></div>`; const box = view.querySelector('[data-du]');
  const list = () => GAMES.filter(g => g.enabled !== false), games = () => list().map(g => `<option value="${g.id}" ${g.id === pick ? 'selected' : ''}>${esc(g.title)}</option>`).join('');
  const who = (n, r, me) => `<div class="du-p${me ? ' me' : ''}"><small>${esc(n)}</small><b>×${r.x}</b><i><u style="width:${r.n / J.spins * 100}%"></u></i><span>${r.n}/${J.spins} spins</span></div>`;
  function paint() {
    const a = J.active, k = JSON.stringify([a && { ...a, left: 0 }, J.open.map(o => o.id), J.past.length, J.on]); if (k === sig) return; sig = k; keep(a?.st === 'live' ? a : null);
    const how = `<ul class="du-how"><li>Both play the same slot with their own stakes: ${J.spins} paid spins in ${J.minutes} minutes.</li><li>The biggest win of one spin, compared with its stake, wins the duel. Bought bonuses and free spins do not count.</li><li>There is no prize: you play your ordinary spins, and their wins are yours.</li></ul>`;
    box.innerHTML = !J.on && !a ? '<div class="card empty">Slot duels are closed right now.</div>' : `${a ? `<section class="card du-now"><img src="${cov(a.game)}" alt="" width="84" height="112"><div><h2>${esc(a.title)}</h2>${a.st === 'wait' ? `<p>Waiting for the other player…</p><p class="du-code">Code <b>${a.id}</b></p>` : '<p>The duel is on!</p>'}<p class="du-t"><span data-left></span></p></div>
        ${a.st === 'live' ? `<div class="du-vs">${who('You', a.me, true)}<em>VS</em>${who(a.foe.name, a.foe)}</div>` : ''}<div class="du-b">${a.st === 'live' ? `<a class="btn btn-gold" href="#/game/${a.game}">Play</a>` : `<button class="btn btn-gold" data-share>Send the code</button><button class="btn btn-ghost" data-cancel>Cancel</button>`}</div></section>`
      : `<section class="card du-new"><h2>New duel</h2><label class="lbl" for="dug">Slot</label><select id="dug" class="inp" data-g>${games()}</select><label class="du-c"><input type="checkbox" data-priv> Only with a code (for a friend)</label><button class="btn btn-gold btn-block" data-new>Start a duel</button>
        <form class="du-j" data-join><label class="sr" for="duc">Duel code</label><input id="duc" class="inp" name="c" maxlength="6" autocomplete="off" autocapitalize="characters" placeholder="Duel code" value="${esc(code)}"><button class="btn btn-dark">Join duel</button></form></section>
      <section class="card"><h2>Waiting for a player</h2>${J.open.length ? `<ul class="du-l">${J.open.map(o => `<li><img src="${cov(o.game)}" alt="" width="42" height="56" loading="lazy"><span><b>${esc(o.title)}</b><small>${esc(o.name)}</small></span><button class="btn btn-gold btn-sm" data-take="${o.id}">Accept</button></li>`).join('')}</ul>` : '<p class="muted">Nobody is waiting now. Start a duel and others will see it here.</p>'}</section>`}
      <section class="card"><h2>How it works</h2>${how}</section>
      ${J.past.length ? `<section class="card"><h2>Last duels</h2><p class="du-tl"><span><b>${J.tally.won}</b> <i>Duels won</i></span><span><b>${J.tally.lost}</b> <i>Duels lost</i></span><span><b>${J.tally.draw}</b> <i>Draws</i></span></p><ul class="du-l">${J.past.map(p => `<li><img src="${cov(p.game)}" alt="" width="42" height="56" loading="lazy"><span><b>${esc(p.title)}</b><small>×${p.me.x} · ×${p.foe.x} ${esc(p.foe.name)}</small></span><strong class="${p.won === null ? '' : p.won ? 'w' : 'l'}">${p.won === null ? 'Draw' : p.won ? 'Won' : 'Lost'}</strong></li>`).join('')}</ul></section>` : ''}`;
    const act = async (a, b, el) => { if (el) el.disabled = true; try { set(await st.api(a, b)); } catch (e) { toast(e.message, 'red'); if (el) el.disabled = false; } };
    const $ = s => box.querySelector(s); $('[data-g]')?.addEventListener('change', e => { pick = e.target.value; });
    $('[data-new]')?.addEventListener('click', e => act('duelNew', { game: $('[data-g]').value, priv: $('[data-priv]').checked }, e.target));
    $('[data-join]')?.addEventListener('submit', e => { e.preventDefault(); const c = e.target.c.value.trim(); if (c) act('duelJoin', { id: c }); });
    box.querySelectorAll('[data-take]').forEach(b => b.onclick = () => act('duelJoin', { id: b.dataset.take }, b)); $('[data-cancel]')?.addEventListener('click', e => act('duelCancel', {}, e.target));
    $('[data-share]')?.addEventListener('click', async () => { const url = `${location.origin}/#/duel?c=${J.active.id}`; try { if (navigator.share) await navigator.share({ title: 'Vegas Games', url }); else { await navigator.clipboard.writeText(url); toast('Link copied.'); } } catch {} });
  }
  const tick = () => { const e = box.querySelector('[data-left]'); if (e && J?.active) e.textContent = mm(J.active.left - (Date.now() - got)); };
  const set = j => { const was = J?.active; J = j; got = Date.now(); if (was?.st === 'live' && !j.active && j.past[0]?.id === was.id) { const p = j.past[0]; toast(p.won === null ? 'The duel ended in a draw.' : p.won ? 'You won the duel!' : 'You lost the duel.'); } paint(); tick(); };
  const poll = async () => { clearTimeout(t1); if (stop) return; try { set(await st.api('duel')); } catch (e) { if (!J) box.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; } if (!stop) t1 = setTimeout(poll, J?.active ? 4000 : 7000); };
  poll(); t2 = setInterval(tick, 1000); return () => { stop = true; clearTimeout(t1); clearInterval(t2); };
}
/** over the slot: my best multiplier, the other player's, spins done, time left. Asked for only while a duel is remembered on this phone */
export function duelBar(id) {
  let d; try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch {} if (!d || d.g !== id || Date.now() > d.end + 10000) return () => {};
  pageCss(); const el = document.createElement('a'); el.className = 'dubar'; el.href = '#/duel'; el.hidden = true; const md = document.querySelector('.game .g-bar .mode'); if (!md) return () => {}; md.after(el); let stop = false, t = 0;
  const poll = async () => { try { const j = await st.api('duel'), a = j.active; if (stop) return; if (a?.st === 'live' && a.game === id) { el.hidden = false; md.style.display = 'none'; el.innerHTML = `<b>×${a.me.x}</b><span>${a.me.n}/${j.spins}</span><em>VS</em><b>×${a.foe.x}</b><span>${a.foe.n}/${j.spins}</span><i>${mm(a.left)}</i>`; }
      else { keep(null); const p = j.past[0]; if (p && !el.hidden) toast(p.won === null ? 'The duel ended in a draw.' : p.won ? 'You won the duel!' : 'You lost the duel.'); el.remove(); md.style.display = ''; stop = true; return; } } catch {} if (!stop) t = setTimeout(poll, 5000); };
  poll(); return () => { stop = true; clearTimeout(t); el.remove(); md.style.display = ''; };
}
