// r36 live Baccarat: Player / Banker / Tie and the two pairs; the cards come out one by one (the server dealt them
// all when bets closed), then the result. Bead road and big road from the last 100 hands.
import { cardHtml, eur, tt, sfx } from './shell.js';
import { xTable } from './live-x.js';
import { rulesLive } from './tt.js';
import { bacTotal } from './core2.js';

// big road: a new column whenever the winner changes (ties are marked on the last cell)
function bigRoad(h) {
  const cols = []; let cur = null;
  for (const x of [...h].reverse()) {
    if (x.w === 't') { if (cur) cur.at(-1).t = (cur.at(-1).t || 0) + 1; continue; }
    if (!cur || cur[0].w !== x.w) { cur = [{ w: x.w }]; cols.push(cur); } else if (cur.length < 6) cur.push({ w: x.w }); else cur.at(-1).more = true;
  }
  return cols.slice(-14);
}
export async function mount(ctx) {
  let shownFor = '';
  const X = xTable(ctx, {
    game: 'baccarat',
    phaseText: (T, s) => T.phase === 'deal' ? tt('lc.play') : tt('l.nextround', { s }),
    spots: (T, A) => `<div class="bx-main">${A.spot('player', tt('ba.player'), '1:1', 'p')}${A.spot('tie', tt('ba.tie'), '8:1', 't')}${A.spot('banker', tt('ba.banker'), T.nc ? '1:1*' : '0.95:1', 'b')}</div>
      <div class="bx-side">${A.spot('ppair', tt('ba.ppair'), '11:1', 'p')}${A.spot('bpair', tt('ba.bpair'), '11:1', 'b')}</div>`,
    paint(T, A) {
      ctx.rulesHtml = () => rulesLive('baccarat', { min: T.min, max: T.max, nc: T.nc });
      const g = T.g, show = T.phase === 'result' ? 99 : T.phase === 'deal' ? Math.floor(T.dealElapsed / 900) + 1 : 0;
      // order the cards come out: P1 B1 P2 B2 (P3) (B3)
      const seq = g ? [['P', 0], ['B', 0], ['P', 1], ['B', 1], ...(g.P[2] ? [['P', 2]] : []), ...(g.B[2] ? [['B', 2]] : [])] : [];
      const vis = { P: [], B: [] }; seq.slice(0, show).forEach(([s, i]) => vis[s].push(g[s][i]));
      if (vis.P.length + vis.B.length > (A.q('[data-area]').dataset.n | 0)) sfx.deal();
      A.q('[data-area]').dataset.n = vis.P.length + vis.B.length;
      const side = (k, cs, win) => `<div class="bx-hand ${k}${win ? ' win' : ''}"><small>${tt(k === 'p' ? 'ba.player' : 'ba.banker')}</small><div class="bx-cards">${cs.map(c => cardHtml(c, { cls: 'sm' })).join('')}</div><b>${cs.length ? bacTotal(cs) : ''}</b></div>`;
      const res = T.phase === 'result' && g;
      const road = (T.hist || []).slice(0, 60).reverse(), br = bigRoad(T.hist || []);
      A.q('[data-area]').innerHTML = `<div class="bx-table">${side('p', vis.P, res && g.win === 'player')}${side('b', vis.B, res && g.win === 'banker')}</div>
        ${res ? `<p class="bx-res">${g.win === 'tie' ? tt('ba.tied', { a: g.pt, b: g.bt }) : tt('ba.wins', { w: tt(g.win === 'player' ? 'ba.player' : 'ba.banker'), a: Math.max(g.pt, g.bt), b: Math.min(g.pt, g.bt) })}</p>` : ''}
        <div class="bx-roads" aria-label="${tt('ba.road')}"><div class="bx-bead">${road.map(x => `<i class="lr b-${x.w}">${x.w === 'p' ? 'P' : x.w === 'b' ? 'B' : 'T'}</i>`).join('')}</div>
        <div class="bx-big">${br.map(c => `<span>${c.map(x => `<i class="bg-${x.w}${x.t ? ' t' : ''}"></i>`).join('')}</span>`).join('')}</div></div>`;
      if (res && shownFor !== T.roundId) { shownFor = T.roundId; }
    }
  });
  await X.start();
}
