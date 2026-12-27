// r37.26 Closing at a set time: the bar on every page from one hour before, and a small clock over games and tables in the last ten minutes.
import * as st from './store.js';
import { esc, toast } from './ui.js';
import { lang } from './i18n.js';
let shift = 0, box = null, told = 0;
export const clock = n => { shift = n - Date.now(); };
st.onClock(clock);
const T = () => Date.now() + shift, ro = () => lang() === 'ro', hm = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const len = p => p.until ? Math.round((p.until - p.at) / 6e4) : 0, dur = m => m < 60 ? (ro() ? `${m} ${m < 20 ? 'minute' : 'de minute'}` : `${m} minutes`) : (() => { const h = Math.round(m / 6) / 10; return ro() ? (h === 1 ? 'o oră' : `${String(h).replace('.', ',')} ore`) : h === 1 ? '1 hour' : `${h} hours`; })();
/** what the bar on the pages says ('' = nothing) */
export function barText(mt) { const p = mt?.plan; if (!p || mt.on || p.at - T() > 36e5) return ''; const m = len(p); return ro() ? `Închidem la ${hm(p.at)}${m ? ` pentru aproximativ ${dur(m)}` : ''}. Termină runda până atunci; soldul tău rămâne neschimbat.` : `We close at ${hm(p.at)}${m ? ` for about ${dur(m)}` : ''}. Finish your round before that; your balance stays as it is.`; }
let bar = '';
function tick() {
  const b = barText(st.conf().maintenance); if (b !== bar) { bar = b; dispatchEvent(new Event('vg:mt')); }
  const mt = st.conf().maintenance, p = mt?.plan, left = p && !mt.on ? p.at - T() : null, show = left != null && left > 0 && left <= 6e5 && !!document.querySelector('.game,.tg,.igx');
  if (left != null && left > 0 && left <= 6e5 && told !== p.at) { told = p.at; toast(ro() ? `Închidem în ${Math.max(1, Math.ceil(left / 6e4))} min. Termină runda.` : `We close in ${Math.max(1, Math.ceil(left / 6e4))} min. Finish your round.`); }
  if (!show) { box?.remove(); box = null; return; }
  if (!box) { box = document.createElement('div'); box.className = 'mt-pill'; box.dataset.noro = ''; box.setAttribute('role', 'timer'); box.style.cssText = 'position:fixed;z-index:9000;left:50%;transform:translateX(-50%);top:calc(2px + env(safe-area-inset-top));pointer-events:none;background:#7a0d12f2;border:1px solid #f5c451;border-radius:999px;padding:3px 12px;font:700 13px/1.4 inherit;color:#fff;white-space:nowrap'; document.body.append(box); }
  const s = Math.ceil(left / 1000), x = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; box.innerHTML = `${ro() ? 'Închidem în' : 'We close in'} <b>${esc(x)}</b>`;
}
setInterval(tick, 1000);
