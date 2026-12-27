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
// r36.57: one screen, no scrolling: the two hands side by side on the Canva felt with big totals, the result banner,
// then a compact bead road, big road and the share of Player / Banker / Tie wins; the bets as one clear row.
export async function mount(ctx) {
  let shownFor = '';
  const root = () => ctx.stage.querySelector('.lx');
  const X = xTable(ctx, {
    game: 'baccarat',
    sayResult: T => T.g && (T.g.win === 'tie' ? tt('ba.tied', { a: T.g.pt, b: T.g.bt }) : tt('ba.wins', { w: tt(T.g.win === 'player' ? 'ba.player' : 'ba.banker'), a: Math.max(T.g.pt, T.g.bt), b: Math.min(T.g.pt, T.g.bt) })),
    phaseText: (T, s) => T.phase === 'deal' ? tt('lc.play') : tt('l.nextround', { s }),
    spots: (T, A) => T.lightning
      ? `<div class="bx-main lgt">${A.spot('player', tt('ba.player'), '1:1 ⚡', 'p')}${A.spot('tie', tt('ba.tie'), '5:1 ⚡', 't')}${A.spot('banker', tt('ba.banker'), '0.95:1 ⚡', 'b')}</div>`
      : `<div class="bx-main">${A.spot('player', tt('ba.player'), tt('ba.pays', { x: '1:1' }), 'p')}${A.spot('tie', tt('ba.tie'), tt('ba.pays', { x: '8:1' }), 't')}${A.spot('banker', tt('ba.banker'), tt('ba.pays', { x: T.nc ? '1:1*' : '0.95:1' }), 'b')}</div>
      <div class="bx-side">${A.spot('ppair', tt('ba.ppair'), '11:1', 'p')}${A.spot('bpair', tt('ba.bpair'), '11:1', 'b')}</div>`,
    info(T, A) {
      if (T.phase === 'bet' && T.lightning) { const t = A.total(); return t ? tt('lb.bet', { a: eur(t), f: eur(Math.round(t * T.fee)) }) : tt('lb.tap'); }
      if (T.phase === 'bet' && !A.total()) return tt('ba.tap'); if (T.phase === 'deal') return tt('ba.dealing'); return '';
    },
    paint(T, A) {
      ctx.rulesHtml = () => rulesLive(T.lightning ? 'lightning' : 'baccarat', { min: T.min, max: T.max, nc: T.nc });
      if (root()) root().dataset.tid = T.id;   // r36.60: each table has its own Canva background
      const g = T.g, show = T.phase === 'result' ? 99 : T.phase === 'deal' ? Math.floor(T.dealElapsed / 900) + 1 : 0;
      // order the cards come out: P1 B1 P2 B2 (P3) (B3)
      const seq = g ? [['P', 0], ['B', 0], ['P', 1], ['B', 1], ...(g.P[2] ? [['P', 2]] : []), ...(g.B[2] ? [['B', 2]] : [])] : [];
      const vis = { P: [], B: [] }; seq.slice(0, show).forEach(([s, i]) => vis[s].push(g[s][i]));
      const area = A.q('[data-area]'); area.classList.add('bx-area');
      if (vis.P.length + vis.B.length > (area.dataset.nc | 0)) sfx.tb('deal');
      area.dataset.nc = vis.P.length + vis.B.length;
      const res = T.phase === 'result' && g;
      const LT = T.lt || [], ltOf = c => LT.find(x => x.c === c)?.m;
      // r36.60: every card shows what it counts (A = 1, 10 and pictures = 0) and the total says how it was counted
      const cv = c => c[0] === 'A' ? 1 : 'TJQK'.includes(c[0]) ? 0 : +c[0];
      const card = (c, i) => { const m = ltOf(c), h = cardHtml(c, { cls: 'bc' + (i === 2 ? ' third' : '') + (m ? ' lt' : '') }); return `<span class="bx-cw${i === 2 ? ' t3' : ''}">${m ? h.replace('<div class="pc', `<div data-m="×${m}" class="pc`) : h}<i class="bx-v">${cv(c)}</i>${i === 2 ? `<small class="bx-3">${tt('ba.third')}</small>` : ''}</span>`; };
      const how = cs => { const sum = cs.reduce((t, c) => t + cv(c), 0); return cs.length > 1 ? (sum >= 10 ? `${cs.map(cv).join(' + ')} = ${sum} → <b>${sum % 10}</b>` : cs.map(cv).join(' + ') + ` = <b>${sum}</b>`) : ''; };
      const side = (k, cs, win) => `<div class="bx-hand ${k}${win ? ' win' : ''}${res && !win && g.win !== 'tie' ? ' lose' : ''}"><div class="bx-hh"><small>${tt(k === 'p' ? 'ba.player' : 'ba.banker')}</small><b class="bx-tot">${cs.length ? bacTotal(cs) : '–'}</b></div>
        <div class="bx-cards">${cs.length ? cs.map(card).join('') : '<div class="pc bc ghost"></div><div class="pc bc ghost"></div>'}</div><p class="bx-how">${how(cs)}</p></div>`;
      const H = T.hist || [], road = H.slice(0, 48).reverse(), br = bigRoad(H).slice(-12);
      let streak = 0; for (const x of H) { if (x.w === H[0]?.w) streak++; else break; }
      const WN = w => tt(w === 'p' ? 'ba.player' : w === 'b' ? 'ba.banker' : 'ba.tie');
      const n = Math.max(1, H.length), pc = w => Math.round(H.filter(x => x.w === w).length * 100 / n);
      const SUIT = { s: '♠', h: '♥', d: '♦', c: '♣' }, rk = r => r === 'T' ? '10' : r;
      const strip = T.lightning ? `<div class="lb-strip${LT.length ? ' on' : ''}"><b>⚡ ${tt('lb.cards')}</b>${LT.length ? LT.map(x => `<span class="lb-c ${'hd'.includes(x.c[1]) ? 'red' : ''}" data-s="${x.c[1]}">${rk(x.c[0])}${SUIT[x.c[1]]}<i>×${x.m}</i></span>`).join('') : `<small>${tt('lb.wait')}</small>`}</div>` : '';
      const guide = T.phase === 'bet' && !vis.P.length ? `<div class="bx-guide"><b>${tt('ba.g0')}</b><ol><li>${tt('ba.g1')}</li><li>${tt('ba.g2')}</li><li>${tt('ba.g3')}</li></ol></div>` : '';
      const html = `${strip}<div class="bx-table">${side('p', vis.P, res && g.win === 'player')}${side('b', vis.B, res && g.win === 'banker')}${guide}</div>
        <p class="bx-res${res ? ' on ' + g.win[0] : ''}">${res ? (g.win === 'tie' ? tt('ba.tied', { a: g.pt, b: g.bt }) : tt('ba.wins', { w: tt(g.win === 'player' ? 'ba.player' : 'ba.banker'), a: Math.max(g.pt, g.bt), b: Math.min(g.pt, g.bt) })) : ''}</p>
        <div class="bx-roads" aria-label="${tt('ba.last')}"><div class="bx-lh"><b>${tt('ba.last')}</b>${H.length ? `<span>${streak > 1 ? tt('ba.streak', { w: WN(H[0].w), n: streak }) : ''}</span>` : ''}</div>
        <div class="bx-last">${H.slice(0, 14).reverse().map((x, i, a) => `<i class="lr b-${x.w}${i === a.length - 1 ? ' now' : ''}">${x.w === 'p' ? 'P' : x.w === 'b' ? 'B' : 'T'}</i>`).join('') || `<small>${tt('ba.none')}</small>`}</div>
        <div class="bx-pct"><span class="p">${tt('ba.player')} ${pc('p')}%</span><span class="b">${tt('ba.banker')} ${pc('b')}%</span><span class="t">${tt('ba.tie')} ${pc('t')}%</span></div></div>`;
      if (area.dataset.h !== html) { area.dataset.h = html; area.innerHTML = html; }   // r36.57: unchanged = no repaint (the banner animates once)
      if (res && shownFor !== T.roundId) { shownFor = T.roundId; }
    }
  });
  await X.start();
}
