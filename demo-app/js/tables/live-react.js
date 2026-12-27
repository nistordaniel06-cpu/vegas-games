// Live tables: quick reactions. A small tray of six emojis; what other players send floats up the table for a moment.
import { tapi, esc, tt } from './shell.js';
import { ignored, ignoreSheet } from './ignore.js';
const EMO = ['👍', '👏', '🔥', '😮', '😂', '🍀'];
export function reactions(ctx, tableId) {
  const host = ctx.stage; let lastAt = null, open = false;
  const bar = document.createElement('div'); bar.className = 'lv-rx';
  bar.innerHTML = `<div class="lv-rx-tray" hidden>${EMO.map(e => `<button type="button" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}<button type="button" class="lv-ig" data-ig aria-label="${tt('ig.t')}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"><circle cx="10" cy="8" r="4"/><path d="M3 20c0-4 3-6 7-6 1.500 0 2.800.3 3.900.8M16 16l5 5m0-5-5 5"/></svg></button></div>
    <button type="button" class="lv-rx-btn" aria-label="Reactions" aria-expanded="false">😊</button><div class="lv-rx-float" aria-hidden="true"></div>`;
  host.append(bar);
  const tray = bar.querySelector('.lv-rx-tray'), btn = bar.querySelector('.lv-rx-btn'), fl = bar.querySelector('.lv-rx-float');
  btn.onclick = () => { open = !open; tray.hidden = !open; btn.setAttribute('aria-expanded', open); };
  let cool = 0, sent = null;
  let cur = null; tray.onclick = async e => {
    if (e.target.closest('[data-ig]')) { open = false; tray.hidden = true; btn.setAttribute('aria-expanded', 'false'); return ignoreSheet(cur); }
    const b = e.target.closest('[data-e]'); if (!b || Date.now() < cool) return; cool = Date.now() + 2000;
    show(b.dataset.e, 'You'); sent = { e: b.dataset.e, t: Date.now() }; open = false; tray.hidden = true; btn.setAttribute('aria-expanded', 'false');
    try { await tapi('mpReact', { table: tableId, e: b.dataset.e }); } catch {}
  };
  function show(e, who) {
    const s = document.createElement('span'); s.className = 'lv-rx-pop'; s.style.left = (8 + Math.random() * 70) + '%';
    s.innerHTML = `${e}<small>${esc(who)}</small>`; fl.append(s); setTimeout(() => s.remove(), 2600);
  }
  // r36.59: the button never covers the game: it sits at the right end of the players row ("You" …), on a computer's
  // roulette at the end of the seats beside the table, and where a table has no players row (blackjack) just under
  // the table's name bar, at the right. The tray opens below it.
  function place() {
    if (!bar.isConnected) return;
    const vis = sel => [...host.querySelectorAll(sel)].find(e => e.offsetParent && e.offsetHeight && e.offsetWidth);
    const hr = host.getBoundingClientRect(), pl = vis('.lv-pl') || vis('.rl-seats'), lb = vis('.lv-bar'), B = 34;
    let top, right;
    if (pl) {
      const r = pl.getBoundingClientRect(), c = [...pl.children].find(x => x.offsetHeight), cr = c ? c.getBoundingClientRect() : r;
      top = cr.top + cr.height / 2 - B / 2; right = Math.max(6, hr.right - r.right + 6);
      pl.classList.add('rx-room');
    } else if (lb) { top = lb.getBoundingClientRect().bottom + 6; right = 6; }
    else { bar.classList.remove('rx-at'); bar.style.top = bar.style.right = ''; return; }
    bar.classList.add('rx-at'); bar.style.top = Math.round(top - hr.top + host.scrollTop) + 'px'; bar.style.right = Math.round(right) + 'px';
  }
  requestAnimationFrame(place); const t1 = setTimeout(place, 400), t2 = setTimeout(place, 1500);
  addEventListener('resize', place);
  ctx.onDestroy.push(() => { bar.remove(); clearTimeout(t1); clearTimeout(t2); removeEventListener('resize', place); });
  return {
    feed(T) {
      cur = T;
      place();
      const log = (T.log || []).filter(l => l.k === 'react'); const top = log.length ? log[log.length - 1].at : 0;
      if (lastAt === null) { lastAt = top; return; }                       // do not replay old reactions on arrival
      for (const l of log) if (l.at > lastAt && !ignored(l.p)) { if (sent && l.e === sent.e && Date.now() - sent.t < 6000) { sent = null; continue; } show(l.e, l.name || 'Player'); }
      if (top > lastAt) lastAt = top;
    }
  };
}
