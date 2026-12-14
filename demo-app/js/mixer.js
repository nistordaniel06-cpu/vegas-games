// Sound & vibration panel shared by the slot settings and the table bar: switches for sound, music and vibration,
// two volume sliders (master, music). Everything is saved in the player's settings and applied at once.
import * as st from './store.js';
import { applyMix, syncMusic, sfx, musicStyle } from './sound.js';

const sw = (k, on, label) => `<div class="srow"><span class="slbl">${label}</span><button type="button" class="sw2" role="switch" data-mx="${k}" aria-checked="${on}" aria-label="${label}"><i></i></button></div>`;
const sl = (k, v, label) => `<div class="srow col"><span class="slbl">${label}</span><input type="range" min="0" max="100" step="5" value="${Math.round(v * 100)}" data-mxv="${k}" aria-label="${label}" style="width:100%;min-height:44px"></div>`;
export const styleRow = () => { const cur = musicStyle(); return `<div class="srow col"><span class="slbl">Music style</span><div class="seg3" role="radiogroup" aria-label="Music style">${[['lobby', 'Lobby'], ['game', 'Game music']].map(([v, l]) => `<button type="button" role="radio" data-mxs="${v}" aria-checked="${cur === v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div></div>`; };
export function pickStyle(root, el) {
  const v = el.dataset.mxs; st.settings().musicStyle = v; st.save();
  root.querySelectorAll('[data-mxs]').forEach(x => { const on = x === el; x.setAttribute('aria-checked', on); x.setAttribute('aria-pressed', on); });
  syncMusic(); applyMix();
}
export function mixerHtml() {
  const s = st.settings(), n = (x, d) => Number.isFinite(Number(x)) ? Number(x) : d;
  return `<div class="srows">${sw('sound', s.sound !== false, 'Sound effects')}${sw('music', s.music !== false, 'Background music')}${sw('haptics', s.haptics !== false, 'Vibration')}${sl('vol', n(s.vol, 1), 'Volume')}${sl('musicVol', n(s.musicVol, 1), 'Music volume')}${styleRow()}</div>`;
}
export function mixerWire(root) {
  root.addEventListener('click', e => {
    const sg = e.target.closest('[data-mxs]'); if (sg) return pickStyle(root, sg);
    const b = e.target.closest('[data-mx]'); if (!b) return;
    const s = st.settings(), k = b.dataset.mx;
    s[k] = s[k] === false;                                        // all three default to on
    b.setAttribute('aria-checked', String(s[k] !== false)); st.save(); syncMusic(); applyMix();
  });
  root.addEventListener('input', e => {
    const r = e.target.closest('[data-mxv]'); if (!r) return;
    st.settings()[r.dataset.mxv] = Math.round(+r.value) / 100; st.save(); applyMix();
  });
  root.addEventListener('change', e => { if (e.target.closest('[data-mxv]')) sfx.chip(); });
}
