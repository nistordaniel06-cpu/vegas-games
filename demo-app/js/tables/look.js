// r37.20 "My table": the colour of the felt, the back of the cards, the dealer and the voice. Kept in the player's settings on this device.
import { modal } from '../ui.js';
import { st, sfx, tt, cardHtml } from './shell.js';
import { hasVoice, speak, hush } from './dealer.js';
export const FELTS = ['classic', 'green', 'blue', 'red', 'purple', 'black'], BACKS = ['classic', 'blue', 'green', 'gold', 'purple', 'black'];
export function applyLook(ctx) { const s = st.settings(), f = FELTS.includes(s.felt) ? s.felt : 'classic', b = BACKS.includes(s.back) ? s.back : 'classic'; ctx.root.dataset.lkfelt = f; ctx.root.dataset.lkback = b; ctx.dlr?.refresh(); }
export function lookSheet(ctx) {
  const s = st.settings(), sw = (k, l, n = '') => `<div class="srow"><span class="slbl">${l}${n ? `<small>${n}</small>` : ''}</span><button type="button" class="sw2" role="switch" data-lk="${k}" aria-checked="${s[k] !== false}" aria-label="${l}"><i></i></button></div>`;
  const row = (k, list, cur, inner) => `<div class="lk-r" role="radiogroup">${list.map(v => `<button type="button" role="radio" class="lk-o ${k}" data-lk${k}="${v}" aria-checked="${v === cur}" aria-label="${tt('lk.' + v)}">${inner(v)}<small>${tt('lk.' + v)}</small></button>`).join('')}</div>`;
  modal(tt('lk.t'), `<div class="tg-rules lk tg">
      ${['blackjack', 'roulette', 'holdem', 'poker'].includes(ctx.game) ? `<h3>${tt('lk.felt')}</h3>${row('felt', FELTS, ctx.root.dataset.lkfelt, v => `<i class="lk-f" data-c="${v}"></i>`)}` : ''}
      ${ctx.game === 'roulette' || ctx.game === 'wheel' ? '' : `<h3>${tt('lk.back')}</h3>${row('back', BACKS, ctx.root.dataset.lkback, v => `<span data-lkback="${v}">${cardHtml(null)}</span>`)}`}
      ${ctx.game === 'roulette' || ctx.game === 'wheel' ? '' : `<h3>${tt('lk.s4')}</h3><div class="lk-s4"><span class="s4p">${['As', 'Kh', 'Qd', 'Tc'].map(c => cardHtml(c)).join('')}</span><button type="button" class="sw2" role="switch" data-s4 aria-checked="${!!s.suits4}" aria-label="${tt('lk.s4')}"><i></i></button></div>`}
      <div class="srows">${sw('dealer', tt('lk.dealer'))}${sw('voice', tt('lk.voice'), hasVoice() ? tt('lk.voicen') : tt('lk.novoice'))}${ctx.game === 'poker' ? sw('r2', tt('r2.set'), tt('r2.setn')) : ''}</div></div>`, b => {
    b.addEventListener('click', e => {
      const q = e.target.closest('[data-s4]'); if (q) { s.suits4 = !s.suits4; q.setAttribute('aria-checked', String(s.suits4)); st.save(); st.applySuits(); sfx.click(); return; }
      const o = e.target.closest("button.lk-o"), k = e.target.closest('[data-lk]');
      if (k) { s[k.dataset.lk] = s[k.dataset.lk] === false; k.setAttribute('aria-checked', String(s[k.dataset.lk] !== false)); if (k.dataset.lk === 'r2') ctx.twice?.(s.r2 !== false); if (k.dataset.lk === 'voice') s.voice === false ? hush() : speak(tt('place')); }
      else if (o) { const n = o.dataset.lkfelt ? "felt" : "back"; s[n] = o.dataset["lk" + n]; o.parentElement.querySelectorAll('[role=radio]').forEach(x => x.setAttribute('aria-checked', String(x === o))); sfx.click(); }
      else return; st.save(); applyLook(ctx);
    });
  }, null, { vgp: true });
}
