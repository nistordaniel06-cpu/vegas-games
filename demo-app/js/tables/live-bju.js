// r36 "Vegas 21 Unlimited": any number of players; everyone has the same first two cards and the next cards of one
// shared row; each player decides alone (Hit / Stand / Double). Side bets Pair and Poker 3.
import { cardHtml, eur, tt, sfx } from './shell.js';
import { xTable } from './live-x.js';
import { rulesLive, rulesHtml } from './tt.js';

const RES = r => ({ bust: tt('l.bust'), blackjack: tt('l.bjk'), win: tt('l.win'), lose: tt('l.lose'), push: tt('l.push') }[r] || '');
export async function mount(ctx) {
  let turnSeen = '';
  const X = xTable(ctx, {
    game: 'bju',
    phaseText: (T, s) => T.phase === 'play' ? tt('bu.wait', { n: T.waiting, s }) : tt('l.nextround', { s }),
    spots: (T, A) => `<div class="bx-main">${A.spot('main', tt('bu.main'), '1:1 · BJ 3:2', 'p')}</div><div class="bx-side">${A.spot('pair', tt('sb.pair'), '6–26:1', 'b')}${A.spot('p3', tt('sb.p3'), '5–100:1', 'b')}</div>`,
    onPhase: (T) => { if (T.phase === 'play') sfx.deal(); },
    info(T, A, s) {
      const m = T.me;
      if (T.phase === 'bet') return A.total() ? '' : tt('bu.same');
      if (!m) return tt('x.nobet');
      const side = m.side ? [m.side.pair ? tt('sb.won', { k: tt('sb.pair'), x: eur(m.side.pair) }) : '', m.side.p3 ? tt('sb.won', { k: tt('sb.p3'), x: eur(m.side.p3) }) : ''].filter(Boolean).join(' · ') : '';
      if (T.phase === 'play') return (m.options ? tt('l.yourturn', { s }) : tt('bu.wait', { n: T.waiting, s })) + (side ? ' · ' + side : '');
      return `${RES(m.res)}${m.back ? ' · ' + eur(m.back) : ''}${side ? ' · ' + side : ''}`;
    },
    paint(T, A) {
      ctx.rulesHtml = () => rulesHtml('blackjack', { min: T.min, max: T.max }) + rulesLive('bju', { min: T.min, max: T.max });
      const m = T.me, cs = a => a.map(c => cardHtml(c, { cls: 'sm' })).join('');
      A.q('[data-area]').innerHTML = `<div class="ch-tab">
        <div class="ch-row"><small>${tt('l.dealer')}</small><div class="bx-cards">${cs(T.dealer)}</div><b class="bu-tot">${T.dealer.length ? T.dealerTotal : ''}</b></div>
        <div class="ch-row me"><small>${tt('ch.you')}${m?.doubled ? ' · ×2' : ''}</small><div class="bx-cards">${cs(m ? m.cards : T.row)}</div><b class="bu-tot">${m ? m.total : ''}${m?.res ? ' · ' + RES(m.res) : ''}</b></div>
        <p class="tg-note bu-n">${tt('l.players', { n: T.inPlay })} · ${tt('bu.same')}</p></div>`;
      const act = A.q('[data-act]');
      if (m?.options) {
        const k = T.roundId + ':' + T.step; if (turnSeen !== k) { turnSeen = k; sfx.turn?.(); }
        act.innerHTML = m.options.map(o => `<button class="tg-btn ${o === 'hit' ? 'gold' : 'ghost'}" data-a="${o}">${tt('l.' + o)}</button>`).join('');
        act.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { sfx.click(); A.send('act', { act: b.dataset.a, round: T.roundId, step: T.step }); });
      } else act.innerHTML = '';
    }
  });
  await X.start();
}
