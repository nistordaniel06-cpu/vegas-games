// r37.19 the first visit at a table: three short steps with pictures, once per game and device. Opens again from the Rules sheet.
import { esc, tt } from './shell.js';
const PIC = { blackjack: ['chips', 'cards', 'trophy'], roulette: ['chips', 'roulette', 'trophy'], poker: ['chips', 'cards', 'trophy'], baccarat: ['cards', 'chips', 'trophy'], holdem: ['chips', 'cards', 'trophy'], wheel: ['chips', 'wheel', 'gift'] };
const key = g => 'vg-tguide-' + g;
export const seen = g => { try { return !!localStorage.getItem(key(g)); } catch { return true; } };
export function guide(ctx, force = false) {
  const P = PIC[ctx.game]; if (!P || (!force && seen(ctx.game)) || ctx.root.querySelector('.tgd')) return;
  if (!force && navigator.webdriver && !window.__vgGuide) return;   // the older automated checks press the table straight away
  try { localStorage.setItem(key(ctx.game), String(Date.now())); } catch {}
  let i = 0; const el = document.createElement('div'); el.className = 'tgd'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', tt('gd.t'));
  const paint = () => {
    el.innerHTML = `<div class="tgd-b"><small>${esc(tt('gd.t'))} · ${i + 1}/3</small><img src="/assets/ui/${P[i]}.webp" alt="" draggable="false"><b>${esc(tt(`gd.${ctx.game}.${i + 1}`))}</b><p>${esc(tt(`gd.${ctx.game}.${i + 1}t`))}</p>
      <div class="tgd-d" aria-hidden="true">${[0, 1, 2].map(k => `<i${k === i ? ' class="on"' : ''}></i>`).join('')}</div>
      <div class="tgd-r">${i < 2 ? `<button class="tg-btn ghost" data-gskip>${tt('gd.skip')}</button>` : ''}<button class="tg-btn gold" data-gnext>${tt(i < 2 ? 'gd.next' : 'gd.play')}</button></div></div>`;
    el.querySelector('[data-gnext]').onclick = () => { if (i < 2) { i++; paint(); } else close(); };
    el.querySelector('[data-gskip]')?.addEventListener('click', close); el.querySelector('[data-gnext]').focus({ preventScroll: true });
  };
  const esck = e => { if (e.key === 'Escape') close(); };
  function close() { removeEventListener('keydown', esck); el.remove(); }
  el.addEventListener('click', e => { if (e.target === el) close(); }); addEventListener('keydown', esck); ctx.onDestroy.push(close);
  paint(); ctx.root.append(el); el.querySelector('[data-gnext]').focus({ preventScroll: true });
}
