// Temporary comparison switch for the reel stop and win highlight. Open the site with ?fx=1 (stays on until
// ?fx=0). A green button cycles: NEW (this fix) → OLD (both old behaviours, as published) → OLD STOP (stretch toggling while braking) →
// OLD WIN (scale beat on the winning symbol) → NO HIGHLIGHT (no dimming, outline or line) → OLD SWAP (r16: every cell's picture rewritten on each strip step). The choice applies
// from the next spin. A second button sets the next Demo spin to the same board (three 7s on the top row).
const MODES = [['new', 'FX: NEW'], ['old', 'FX: OLD (live now)'], ['oldstop', 'FX: OLD STOP'], ['oldwin', 'FX: OLD WIN'], ['nowin', 'FX: NO HIGHLIGHT'], ['oldswap', 'FX: OLD SWAP (r16)']];
let on = false; try { const q = new URLSearchParams(location.search); if (q.has('fx')) localStorage.setItem('vg-fx', q.get('fx') === '1' ? '1' : '0'); on = localStorage.getItem('vg-fx') === '1'; } catch {}
if (on) {
  let i = 0; try { i = Math.max(0, MODES.findIndex(m => m[0] === localStorage.getItem('vg-fx-mode'))); } catch {}
  const apply = () => {
    const m = MODES[i][0], h = document.documentElement;
    window.__vgFx = { oldStop: m === 'oldstop' || m === 'old', oldSwap: m === 'old' || m === 'oldswap' };
    h.classList.toggle('fx-oldwin', m === 'oldwin' || m === 'old'); h.classList.toggle('fx-nowin', m === 'nowin');
    btn.textContent = MODES[i][1]; try { localStorage.setItem('vg-fx-mode', m); } catch {}
    window.__vgDiag?.add('fx', m);
  };
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'vgfx';
  btn.onclick = () => { i = (i + 1) % MODES.length; apply(); };
  // "Same round": in Demo, the next spin of the open game lands on the board from the iPhone video
  // (three 7s on the top row), so every mode can be compared on exactly the same round.
  const same = document.createElement('button'); same.type = 'button'; same.className = 'vgfx vgfx2'; same.textContent = 'NEXT SPIN: 7 7 7';
  same.onclick = () => {
    const id = (location.hash.match(/#\/game\/([^?]+)/) || [])[1]; if (!id) { same.textContent = 'OPEN A GAME (DEMO)'; return; }
    window.__vgFixture = { [id]: { name: 'same round', grids: [[['seven', 'grapes', 'melon'], ['seven', 'lemon', 'lemon'], ['seven', 'lemon', 'plum'], ['orange', 'orange', 'seven'], ['lemon', 'plum', 'plum']]] } };
    same.textContent = 'ARMED: SPIN IN DEMO'; window.__vgDiag?.add('fx', 'same round armed');
    setTimeout(() => { same.textContent = 'NEXT SPIN: 7 7 7'; }, 2500);
  };
  const mount = () => { document.body.append(btn, same); apply(); };
  document.body ? mount() : document.addEventListener('DOMContentLoaded', mount);
}
