// Live tables: quick reactions. A small tray of six emojis; what other players send floats up the table for a moment.
import { tapi, esc } from './shell.js';
const EMO = ['👍', '👏', '🔥', '😮', '😂', '🍀'];
export function reactions(ctx, tableId) {
  const host = ctx.stage; let lastAt = null, open = false;
  const bar = document.createElement('div'); bar.className = 'lv-rx';
  bar.innerHTML = `<div class="lv-rx-tray" hidden>${EMO.map(e => `<button type="button" data-e="${e}" aria-label="React ${e}">${e}</button>`).join('')}</div>
    <button type="button" class="lv-rx-btn" aria-label="Reactions" aria-expanded="false">😊</button><div class="lv-rx-float" aria-hidden="true"></div>`;
  host.append(bar);
  const tray = bar.querySelector('.lv-rx-tray'), btn = bar.querySelector('.lv-rx-btn'), fl = bar.querySelector('.lv-rx-float');
  btn.onclick = () => { open = !open; tray.hidden = !open; btn.setAttribute('aria-expanded', open); };
  let cool = 0, sent = null;
  tray.onclick = async e => {
    const b = e.target.closest('[data-e]'); if (!b || Date.now() < cool) return; cool = Date.now() + 2000;
    show(b.dataset.e, 'You'); sent = { e: b.dataset.e, t: Date.now() }; open = false; tray.hidden = true; btn.setAttribute('aria-expanded', 'false');
    try { await tapi('mpReact', { table: tableId, e: b.dataset.e }); } catch {}
  };
  function show(e, who) {
    const s = document.createElement('span'); s.className = 'lv-rx-pop'; s.style.left = (8 + Math.random() * 70) + '%';
    s.innerHTML = `${e}<small>${esc(who)}</small>`; fl.append(s); setTimeout(() => s.remove(), 2600);
  }
  ctx.onDestroy.push(() => bar.remove());
  return {
    feed(T) {
      const log = (T.log || []).filter(l => l.k === 'react'); const top = log.length ? log[log.length - 1].at : 0;
      if (lastAt === null) { lastAt = top; return; }                       // do not replay old reactions on arrival
      for (const l of log) if (l.at > lastAt) { if (sent && l.e === sent.e && Date.now() - sent.t < 6000) { sent = null; continue; } show(l.e, l.name || 'Player'); }
      if (top > lastAt) lastAt = top;
    }
  };
}
