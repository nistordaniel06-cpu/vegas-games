// Accessibility pack: high-contrast mode (setting), keyboard shortcut list, and the helpers the game uses for screen readers.
import * as st from './store.js';
export const CONTRASTS = [['normal', 'Normal'], ['high', 'High']];
export const contrast = () => 'normal';   // r36.48: the contrast choice was removed by the owner; everyone sees the normal look
export function applyContrast() { document.documentElement.classList.toggle('hc', contrast() === 'high'); }
export function setContrast(v) { if (!CONTRASTS.some(([x]) => x === v)) return; st.settings().contrast = v; st.save(); applyContrast(); }
export const contrastSeg = attr => `<div class="seg3" role="radiogroup" aria-label="Contrast">${CONTRASTS.map(([v, l]) => `<button type="button" role="radio" ${attr}="${v}" aria-checked="${contrast() === v}">${l}</button>`).join('')}</div>`;
export const KEYS = [['Space', 'Spin / stop the reels'], ['↑ / ↓', 'Raise / lower the stake'], ['M', 'Sound on / off'], ['Esc', 'Skip a big-win screen'], ['Tab', 'Move between controls']];
/** the stake one step up or down the ladder; stays at the ends */
export function stepStake(ladder, bet, dir) {
  const i = ladder.findIndex(v => v >= bet - 1e-9), cur = i < 0 ? ladder.length - 1 : i;
  return ladder[Math.min(ladder.length - 1, Math.max(0, cur + dir))];
}
export function a11yCardHtml() {
  return '';   // r36.48: the Accessibility card is gone from the menu
  return `<div class="card a11y" data-a11y><h2 style="font-size:20px">Accessibility</h2>
    <p class="muted" style="font-size:14px;margin:4px 0 8px">High contrast makes text brighter and borders stronger. Motion can be reduced in the game settings.</p>
    ${contrastSeg('data-contrast')}
    <details style="margin-top:10px"><summary>Keyboard shortcuts in a game</summary><dl class="keys">${KEYS.map(([k, d]) => `<dt><kbd>${k}</kbd></dt><dd>${d}</dd>`).join('')}</dl></details></div>`;
}
export function wireA11yCard(root) {
  root.querySelectorAll('[data-contrast]').forEach(b => b.addEventListener('click', () => { setContrast(b.dataset.contrast); root.querySelectorAll('[data-contrast]').forEach(x => { const on = x === b; x.setAttribute('aria-checked', String(on)); }); }));
}
