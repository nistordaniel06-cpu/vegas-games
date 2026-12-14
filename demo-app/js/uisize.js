// UI size (accessibility): Compact / Normal / Large scales the numbers, labels and the lobby grid; saved in the player's settings.
import * as st from './store.js';
export const SIZES = [['compact', 'Compact'], ['normal', 'Normal'], ['large', 'Large']];
export const uiSize = () => SIZES.some(([v]) => v === st.settings().uiSize) ? st.settings().uiSize : 'normal';
export function applyUiSize() { const s = uiSize(), c = document.documentElement.classList; c.remove('ui-compact', 'ui-large'); if (s !== 'normal') c.add('ui-' + s); }
export function setUiSize(v) { if (!SIZES.some(([x]) => x === v)) return; st.settings().uiSize = v; st.save(); applyUiSize(); }
export const sizeSeg = attr => `<div class="seg3" role="radiogroup" aria-label="UI size">${SIZES.map(([v, l]) => `<button type="button" role="radio" ${attr}="${v}" aria-checked="${uiSize() === v}" aria-pressed="${uiSize() === v}">${l}</button>`).join('')}</div>`;
