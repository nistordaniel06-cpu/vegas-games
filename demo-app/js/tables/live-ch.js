// r36 live Casino Hold'em: everyone at the table shares the same cards and plays against the dealer.
// Ante (+ AA Bonus) → two cards and the flop → Call (2× Ante) or Fold → turn, river, dealer's cards, payout.
import { cardHtml, eur, tt, sfx } from './shell.js';
import { xTable } from './live-x.js';
import { rulesLive, handName } from './tt.js';
import { best7 } from './core.js';
import { chAdvice } from './core2.js';

export async function mount(ctx) {
  const X = xTable(ctx, {
    game: 'holdem', chips: [100, 500, 1000, 2500],
    sayResult: T => T.dc && T.dc[0] && T.board?.length === 5 ? tt('dv.dealer', { h: handName(best7([...T.dc, ...T.board]).name) }) : '',
    phaseText: (T, s) => T.phase === 'decide' ? (T.dec ? tt('ch.wait', { s }) : tt('ch.decide', { s })) : tt('l.nextround', { s }),
    spots: (T, A) => `<div class="bx-main">${A.spot('ante', tt('ch.ante'), '1:1 – 100:1', 'p')}${A.spot('aa', tt('ch.aa'), '7:1 – 100:1', 'b')}</div>`,
    onPhase: (T, prev) => { if (T.phase === 'decide' && T.mine.ante) ctx.later(() => ctx.say?.(tt('dv.decide'), 'deal'), 900); if (T.phase === 'decide') for (let i = 0; i < 5; i++) ctx.later(() => sfx.tb('deal'), i * 130); if (T.phase === 'result') { sfx.tb('flip'); ctx.later(() => sfx.tb('flip'), 170); } },
    info(T, A, s) {
      if (T.phase === 'bet' && !A.total()) return tt('ch.tap');
      if (T.phase === 'decide') return T.mine.ante ? (T.dec ? tt('ch.wait', { s }) : tt('ch.decide', { s })) : tt('x.nobet');
      if (T.phase === 'result' && T.result) { const r = T.result; return `${handName(r.player)} vs ${handName(r.dealer)}${r.qual ? '' : ' · ' + tt('ch.noqual')} · ${r.back > 0 ? tt('x.won', { x: eur(r.back) }) : tt('x.lost')}`; }
      return '';
    },
    // r36.57: one screen, no scrolling: the three steps on top, dealer / board / your hand on the Canva felt with the
    // name of each hand as soon as it is known, a tip at the decision (the published "auto" helper), the Ante pay table
    paint(T, A) {
      ctx.rulesHtml = () => rulesLive('holdem', { min: T.min, max: T.max });
      const cs = (a, n = 2) => (a || Array(n).fill(undefined)).map(c => c === undefined ? '<div class="pc bc ghost"></div>' : cardHtml(c, { cls: 'bc' })).join('');
      const step = T.phase === 'bet' ? 1 : T.phase === 'decide' ? 2 : 3;
      const known = T.pc && T.board ? [...T.pc, ...T.board] : null, mine = known && known.length >= 5 ? handName(best7(known).name) : '';
      const dk = T.dc && T.dc[0] && T.board?.length === 5 ? handName(best7([...T.dc, ...T.board]).name) : '';
      const tip = T.phase === 'decide' && T.mine.ante && !T.dec && T.pc && T.board ? chAdvice(T.pc, T.board.slice(0, 3)) : '';
      const r = T.phase === 'result' ? T.result : null;
      const area = A.q('[data-area]'); area.classList.add('ch-area');
      area.innerHTML = `<ol class="ch-steps">${['ch.s1', 'ch.s2', 'ch.s3'].map((k, i) => `<li class="${i + 1 === step ? 'on' : i + 1 < step ? 'done' : ''}"><i>${i + 1}</i>${tt(k)}</li>`).join('')}</ol>
        <div class="ch-tab">
        <div class="ch-row"><small>${tt('ch.dealer')}${dk ? `<em>${dk}</em>` : ''}</small><div class="bx-cards">${cs(T.dc)}</div></div>
        <div class="ch-row board"><small>${tt('ch.board')}</small><div class="bx-cards">${cs(T.board ? [...T.board, ...Array(5 - T.board.length).fill(undefined)] : null, 5)}</div></div>
        <div class="ch-row me${r ? r.back > 0 ? ' win' : ' lose' : ''}"><small>${tt('ch.you')}${mine ? `<em>${mine}</em>` : ''}</small><div class="bx-cards">${cs(T.pc)}</div></div></div>
        ${tip ? `<p class="ch-tip ${tip}">${tt(tip === 'call' ? 'ch.tip' : 'ch.tipf')}</p>` : `<p class="ch-pays"><b>${tt('ch.pays')}</b> Royal 100:1 · Str. flush 20:1 · Quads 10:1 · Full 3:1 · Flush 2:1 · Other 1:1</p>`}`;
      const act = A.q('[data-act]');
      if (T.phase === 'decide' && T.mine.ante && !T.dec) {
        act.innerHTML = `<button class="tg-btn ghost" data-d="fold">${tt('ch.fold')}</button><button class="tg-btn gold" data-d="call">${tt('ch.call', { x: eur(T.mine.ante * 2) })}</button>`;
        act.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { sfx.click(); A.send('decide', { d: b.dataset.d, round: T.roundId }); });
      } else act.innerHTML = '';
    }
  });
  await X.start();
}
