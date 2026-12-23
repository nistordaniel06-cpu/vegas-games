// r36.99 Light mode for slow phones and slow internet: Auto, On or Off (Settings in every slot, My Account → Profile).
// On: a still background, fewer coins, no moving lights, smaller pictures. Auto turns it on by itself when the phone says it is
// saving data, is on a very slow network, or could not keep up while the reels were turning. Nothing about a round changes.
import * as st from './store.js';
const K = 'vg-lite-auto', SLOW = 40; let low = 0;
const net = () => navigator.connection || {};
export const litePref = () => ['auto', 'on', 'off'].includes(st.settings().lite) ? st.settings().lite : 'auto';
const autoOn = () => { try { if (localStorage.getItem(K) === '1') return true; } catch {} return net().saveData === true || /^(slow-2g|2g)$/.test(net().effectiveType || '') || navigator.deviceMemory > 0 && navigator.deviceMemory <= 1; };
export const isLite = () => { const p = litePref(); return p === 'on' || (p === 'auto' && autoOn()); };
export const applyLite = () => document.documentElement.classList.toggle('lite', isLite());
export function setLite(v) { st.settings().lite = v; if (v === 'auto') { low = 0; try { localStorage.removeItem(K); } catch {} } st.save(); applyLite(); }
/** counts the pictures per second while the reels turn (1.6 s from the start of a spin); three slow spins in a row turn Auto on */
export function watchFrames(onChange) {
  if (litePref() !== 'auto' || isLite() || (navigator.webdriver && !window.__vgLite)) return;
  let n = 0; const t0 = performance.now(), tick = () => { n++; const ms = performance.now() - t0; if (ms < 1600) return requestAnimationFrame(tick); if (document.hidden || ms > 6000) return; low = n / ms * 1000 < SLOW ? low + 1 : 0; if (low >= 3 && litePref() === 'auto') { try { localStorage.setItem(K, '1'); } catch {} applyLite(); onChange?.(); } }; requestAnimationFrame(tick);
}
export const liteSeg = attr => [['auto', 'Auto'], ['on', 'On'], ['off', 'Off']].map(([v, l]) => `<button type="button" role="radio" ${attr}="${v}" aria-checked="${litePref() === v}" aria-pressed="${litePref() === v}">${l}</button>`).join('');
