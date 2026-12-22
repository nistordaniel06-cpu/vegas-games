// r36 "Vegas 21 Unlimited": any number of players; everyone has the same first two cards and the next cards of one
// shared row; each player decides alone (Hit / Stand / Double). Side bets Pair and Poker 3.
import { cardHtml, eur, tt, sfx } from './shell.js';
import { xTable } from './live-x.js';
import { rulesLive, rulesHtml } from './tt.js';
import { bjHint } from './core2.js';
import { feltTexts, cardFlights } from './bj-felt.js';

const RES = r => ({ bust: tt('l.bust'), blackjack: tt('l.bjk'), win: tt('l.win'), lose: tt('l.lose'), push: tt('l.push') }[r] || '');
export async function mount(ctx) {
  let turnSeen = '', lastSig = '', FELT = null;
  // deal order: your first card, the dealer's, your second, the dealer's (face down), then the next cards
  const FX = cardFlights(ctx.stage, k => { const n = +k.match(/\d+/)[0]; return n < 2 ? n * 100 + (k[0] === 'd' ? 50 : 0) : 1000 + n * 10 + (k[0] === 'd' ? 5 : 0); });
  const X = xTable(ctx, {
    game: 'bju',
    phaseText: (T, s) => T.phase === 'play' ? tt('bu.wait', { n: T.waiting, s }) : tt('l.nextround', { s }),
    // r36.77: the three bet spots in one row, like Vegas 21 (main bet, then the side bets Pair and Poker 3)
    spots: (T, A) => T.phase === 'bet' ? `<div class="lb-spots">${A.spot('main', tt('bu.main'), '1:1 · BJ 3:2')}${A.spot('pair', tt('sb.pair'), '6–26:1')}${A.spot('p3', tt('sb.p3'), '5–100:1')}</div>` : '',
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
      // r36.77: the same studio table as Vegas 21 / High Stakes 21: the half-oval felt with this table's rules, the shoe,
      // the dealer's row on the felt and the cards flying in from the shoe. No seats (any number of players): the rim
      // shows how many play. Your hand (or the shared first two cards when you did not bet) is the big one below.
      const m = T.me, area = A.q('[data-area]');
      if (!area.dataset.studio) {
        area.dataset.studio = '1'; area.classList.add('lb-area', 'bu-area2'); A.q('.lx').classList.add('lb', 'lb2');
        area.innerHTML = `<div class="bj-shoe" aria-hidden="true"></div>
          <div class="lb-table"><div class="lb-felt" aria-hidden="true"><svg class="lb-feltsvg"></svg></div>
            <div class="lb-dealer"><small>${tt('l.dealer')}</small><div class="lb-cards" data-dealer></div><b class="lb-dt" data-dtot hidden></b></div>
            <div class="bu-rim" data-rim></div></div>
          <div class="lb-mine" data-mine></div>`;
        FELT = feltTexts(ctx, area, [tt('lb.felt1'), tt('lb.felt2'), tt('bu.felt3')], { low: 0.86 });
      }
      const cs = (a, pre) => a.length ? a.map((c, i) => cardHtml(c, { cls: 'md' }).replace('class="pc', `data-ck="${pre}${i}${c ? '' : 'b'}" class="pc`)).join('') : '<div class="pc md ghost"></div><div class="pc md ghost"></div>';
      const hint = m?.options ? bjHint(m.cards, T.dealer[0], m.options) : null;
      const sig = JSON.stringify([T.roundId, T.phase, T.dealer, T.dealerTotal, m && [m.cards, m.total, m.res, m.doubled, m.back], m ? null : T.row, T.inPlay]);
      if (sig !== lastSig) {
        lastSig = sig;
        A.q('[data-dealer]').innerHTML = cs(T.dealer, 'd');
        const dt = A.q('[data-dtot]'); dt.hidden = !T.dealer.length; dt.textContent = T.dealer.length ? T.dealerTotal : '';
        A.q('[data-rim]').innerHTML = `<span class="bu-n"><b>${T.inPlay || 0}</b>${tt('bu.playing')}</span>`;
        const cards = m ? m.cards : T.row, mine = A.q('[data-mine]');
        mine.innerHTML = cards.length ? `<small class="lb-who">${m ? tt('lb.yours') : tt('bu.shared')}${m?.doubled ? ' · ×2' : ''}</small>
            <div class="lb-cards">${cs(cards, 'p')}</div>
            <div class="lb-tr"><b class="lb-tt${m?.res ? ' r-' + m.res : ''}">${m ? m.total : ''}${m && m.soft && m.total < 21 && !m.res ? ` <small>${tt('lb.soft')}</small>` : ''}</b>${m?.res ? `<span class="lb-res r-${m.res}">${RES(m.res)}</span>` : ''}</div>`
          : `<p class="lb-help">${tt('bu.help')}</p>`;
        if (!m) mine.querySelector('.lb-tt')?.remove();
        FX.after(T.roundId); FELT.watch();
      }
      const act = A.q('[data-act]');
      if (m?.options) {
        const k = T.roundId + ':' + T.step; if (turnSeen !== k) { turnSeen = k; sfx.turn?.(); }
        act.innerHTML = (hint ? `<p class="lb-tip">${tt('lb.tip', { m: tt('l.' + hint) })}</p>` : '') + `<div class="lb-acts">` + m.options.map(o => `<button class="tg-btn ${o === hint ? 'gold' : 'ghost'} lb-a" data-a="${o}"><b>${tt('l.' + o)}</b><small>${tt('lb.h.' + o)}</small></button>`).join('') + '</div>';
        act.querySelectorAll('[data-a]').forEach(b => b.onclick = () => { sfx.click(); A.send('act', { act: b.dataset.a, round: T.roundId, step: T.step }); });
      } else act.innerHTML = '';
    }
  });
  await X.start();
}
