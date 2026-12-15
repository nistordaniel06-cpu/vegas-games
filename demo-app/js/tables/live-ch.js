// r36 live Casino Hold'em: everyone at the table shares the same cards and plays against the dealer.
// Ante (+ AA Bonus) → two cards and the flop → Call (2× Ante) or Fold → turn, river, dealer's cards, payout.
import { cardHtml, eur, tt, sfx } from './shell.js';
import { xTable } from './live-x.js';
import { rulesLive, handName } from './tt.js';

export async function mount(ctx) {
  const X = xTable(ctx, {
    game: 'holdem', chips: [100, 500, 1000, 2500],
    phaseText: (T, s) => T.phase === 'decide' ? (T.dec ? tt('ch.wait', { s }) : tt('ch.decide', { s })) : tt('l.nextround', { s }),
    spots: (T, A) => `<div class="bx-main">${A.spot('ante', tt('ch.ante'), '1:1 – 100:1', 'p')}${A.spot('aa', tt('ch.aa'), '7:1 – 100:1', 'b')}</div>`,
    onPhase: (T, prev) => { if (T.phase === 'decide') sfx.deal(); if (T.phase === 'result') sfx.flip(); },
    info(T, A, s) {
      if (T.phase === 'decide') return T.mine.ante ? (T.dec ? tt('ch.wait', { s }) : tt('ch.decide', { s })) : tt('x.nobet');
      if (T.phase === 'result' && T.result) { const r = T.result; return `${handName(r.player)} vs ${handName(r.dealer)}${r.qual ? '' : ' · ' + tt('ch.noqual')} · ${r.back > 0 ? tt('x.won', { x: eur(r.back) }) : tt('x.lost')}`; }
      return '';
    },
    paint(T, A) {
      ctx.rulesHtml = () => rulesLive('holdem', { min: T.min, max: T.max });
      const cs = (a, n = 2) => (a || Array(n).fill(undefined)).map(c => c === undefined ? '<div class="pc ghost"></div>' : cardHtml(c, { cls: 'sm' })).join('');
      A.q('[data-area]').innerHTML = `<div class="ch-tab">
        <div class="ch-row"><small>${tt('ch.dealer')}</small><div class="bx-cards">${cs(T.dc)}</div></div>
        <div class="ch-row"><small>${tt('ch.board')}</small><div class="bx-cards">${cs(T.board ? [...T.board, ...Array(5 - T.board.length).fill(undefined)] : null, 5)}</div></div>
        <div class="ch-row me"><small>${tt('ch.you')}</small><div class="bx-cards">${cs(T.pc)}</div></div></div>`;
      const act = A.q('[data-act]');
      if (T.phase === 'decide' && T.mine.ante && !T.dec) {
        act.innerHTML = `<button class="tg-btn ghost" data-d="fold">${tt('ch.fold')}</button><button class="tg-btn gold" data-d="call">${tt('ch.call', { x: eur(T.mine.ante * 2) })}</button>`;
        act.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { sfx.click(); A.send('decide', { d: b.dataset.d, round: T.roundId }); });
      } else act.innerHTML = '';
    }
  });
  await X.start();
}
