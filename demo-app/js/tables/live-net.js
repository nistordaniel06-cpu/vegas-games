// r36.68 Live tables: the connection watcher. Two missed updates in a row show "Connection lost. Reconnecting…" on the
// table; the first update that arrives again says "Back online". Coming back to the app (or the network coming back)
// asks for the table at once instead of waiting for the next tick. The server keeps deciding the rounds meanwhile;
// nothing is replayed and no bet is placed by this.
import { tt } from './tt.js';
export function netWatch(ctx, wake) {
  let fails = 0, el = null, hideT = 0, away = false;
  const show = (txt, bad) => {
    clearTimeout(hideT);
    if (!el) { el = document.createElement('div'); el.className = 'lv-net'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); ctx.stage.append(el); }
    el.textContent = txt; el.classList.toggle('bad', bad); el.hidden = false;
    if (!bad) hideT = setTimeout(() => { if (el) el.hidden = true; }, 2600);
  };
  const onVis = () => { if (document.visibilityState === 'visible') wake(); else away = true; };
  const onOn = () => wake(), onOff = () => { away = true; fails = Math.max(fails, 2); show(tt('net.lost'), true); };
  document.addEventListener('visibilitychange', onVis); addEventListener('online', onOn); addEventListener('offline', onOff);
  ctx.onDestroy.push(() => { document.removeEventListener('visibilitychange', onVis); removeEventListener('online', onOn); removeEventListener('offline', onOff); clearTimeout(hideT); el?.remove(); });
  return {
    ok() { if (fails >= 2) show(tt('net.back'), false); fails = 0; },
    fail() { fails++; if (fails >= 2) { away = true; show(tt('net.lost'), true); } },
    /** true once after the player was away (app in the background, or the connection dropped) */
    wasAway() { const a = away; away = false; return a; },
    get down() { return fails >= 2; }
  };
}
