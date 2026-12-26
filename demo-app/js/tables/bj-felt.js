// r36.77: what every Blackjack table shares (live Vegas 21 / High Stakes 21, Vegas 21 Unlimited, solo):
// the studio half-oval felt with its curved rule texts, and cards that fly in from the shoe.
import { cardHtml, esc, sfx, reduced } from './shell.js';

// The texts printed on the felt. Each table passes its own rules: [big line, small line, middle line].
// They sit in the band between the dealer's row and the seats and are sized to that band (r36.76), so on a short
// table they get smaller (and the small line is left out) instead of covering the cards or the seats.
export function feltTexts(ctx, root, lines, o = {}) {
  const svg = root.querySelector('.lb-feltsvg'), dealerSel = o.dealer || '.lb-table .lb-dealer > *', low = o.low ?? 0.88;
  let fixedAt = '', halfAt = '', half0 = 0;
  function paint() {
    const W = svg.clientWidth, H = svg.clientHeight; if (!W || !H) return;
    const fr = svg.getBoundingClientRect(), kids = [...root.querySelectorAll(dealerSel)].map(e => e.getBoundingClientRect()).filter(r => r.width);
    const dl = kids.length ? { left: Math.min(...kids.map(r => r.left)), right: Math.max(...kids.map(r => r.right)), bottom: Math.max(...kids.map(r => r.bottom)), height: Math.max(...kids.map(r => r.height)) } : null;
    // the lowest the texts may go: just above the seats under the middle of the table (or `low` of the height without seats)
    // each seat under the texts limits how deep the lowest arc may go at that seat's place (the arcs rise towards the sides)
    const RX0 = W * 0.47, lim = [...root.querySelectorAll(o.seats || '.lb-arc .lb-st button, .bu-n')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => {
      const cxs = Math.abs(r.left + r.width / 2 - fr.left - W / 2); if (cxs > W * 0.36) return Infinity;   // the texts never reach the side seats
      const dx = Math.max(0, cxs - r.width / 2);
      return (r.top - fr.top - 3) / Math.sqrt(1 - (dx / RX0) ** 2); });
    const top = Math.max(H * 0.3, dl && dl.height > 20 ? dl.bottom - fr.top : H * 0.36), bottom = lim.length ? Math.min(...lim) : H * low - 22;
    // the arc's width is taken from the dealer's row as first seen at this table size (the narrowest, two cards), so the texts stay put
    // while more cards are added (they lie over the print, as on a real table); a new table size measures again
    const cx = W / 2, RX = W * 0.47, wh = W + 'x' + H;
    let half = dl ? Math.min(RX * 0.9, Math.max(Math.abs(dl.left - fr.left - cx), Math.abs(dl.right - fr.left - cx)) + 6) : W * 0.2;
    if (dl && dl.height > 20) { if (halfAt !== wh) { halfAt = wh; half0 = half; } else half = half0 = Math.min(half0, half); }   // the narrowest row seen (two cards)
    const key = wh + ':' + Math.round(top) + ':' + Math.round(half) + ':' + Math.round(bottom); if (key === fixedAt) return; fixedAt = key;
    const k = 1 / Math.sqrt(1 - (half / RX) ** 2);   // how much deeper the middle of the arc must be so its sides pass under the dealer's row
    let three = !!lines[1], big = (bottom - k * (top + 2) - 8) / (1.15 * k + 1.48);
    if (big < 10 || !three) { three = false; big = (bottom - k * (top + 2) - 4) / (1.15 * k + 0.8); }
    big = Math.max(three ? 10 : 9, Math.min(17, W * 0.04, big)); const mid = Math.max(8, big * 0.8), small = Math.max(8, big * 0.68);
    const y1 = k * (top + big * 1.15 + 2), y2 = y1 + small + 4, y3 = (three ? y2 : y1) + mid + 4, y4 = y3 + 6;
    const arc = (n, ry) => `<path id="lbf${o.id || ''}${n}" d="M ${cx - RX} 0 A ${RX} ${ry} 0 0 0 ${cx + RX} 0" fill="none"/>`;
    const t = (n, txt, cls, fs) => txt ? `<text class="${cls}" style="font-size:${fs.toFixed(1)}px"><textPath href="#lbf${o.id || ''}${n}" startOffset="50%" text-anchor="middle">${esc(txt)}</textPath></text>` : '';
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = `<defs>${arc(1, y1)}${arc(2, y2)}${arc(3, y3)}${arc(4, y4)}</defs>
      <use href="#lbf${o.id || ''}4" class="lbf-line"/>${t(1, lines[0], 'lbf-big', big)}${three ? t(2, lines[1], 'lbf-small', small) : ''}${t(3, lines[2], 'lbf-mid', mid)}`;
  }
  const RO = new ResizeObserver(() => paint()); RO.observe(svg); ctx.onDestroy.push(() => RO.disconnect());
  const seen = new Set();
  return {
    paint,
    // call after each render: watches the dealer's row so the texts move when it gets its size
    watch() { root.querySelectorAll(dealerSel).forEach(e => { if (!seen.has(e)) { seen.add(e); RO.observe(e); } }); paint(); }   // paint() does nothing when nothing moved
  };
}

// Cards that fly from the shoe to their place, one after another (560 ms each, 340 ms apart), like the live table.
// Every card on screen carries a key (data-ck); `order(k)` gives the deal order. A key seen for the first time flies in,
// a dealer key "dN" that replaces "dNb" (face down) turns over where it lies. Opening a table mid-round replays nothing.
export function cardFlights(root, order, o = {}) {
  const done = new Set(), queued = new Map(); let round = '', lastAt = 0, first = true;
  const els = k => [...root.querySelectorAll(`[data-ck="${k}"]`)];
  function land(k) {
    queued.delete(k); done.add(k);
    for (const e of els(k)) { e.classList.remove('lb-wait'); if (!reduced()) e.animate([{ transform: 'rotateY(90deg)' }, { transform: 'rotateY(0)' }], { duration: 220, easing: 'ease-out' }); }
  }
  function fly(k) {
    const shoe = root.querySelector('.bj-shoe'), list = els(k), t = list.find(e => e.classList.contains('pc')) || list[0];
    if (!shoe || !t || reduced() || document.hidden) return land(k);
    const a = shoe.getBoundingClientRect(), b = t.getBoundingClientRect(), f = document.createElement('div');
    f.className = 'lb-fly'; f.innerHTML = cardHtml(null, { cls: 'md' }); root.append(f);
    const w = b.width || 40, sx = a.left + a.width / 2 - w / 2, sy = a.top + a.height / 2 - w * .7;
    Object.assign(f.style, { width: w + 'px', left: sx + 'px', top: sy + 'px' });
    sfx.tb('deal');
    f.animate([{ transform: 'translate(0,0) rotate(-14deg) scale(.7)', opacity: .9 }, { transform: `translate(${b.left - sx}px,${b.top - sy}px) rotate(0) scale(1)`, opacity: 1 }],
      { duration: 560, easing: 'cubic-bezier(.22,.8,.3,1)' }).onfinish = () => { f.remove(); land(k); };
  }
  return {
    after(roundId) {
      if (roundId !== round) { round = roundId; done.clear(); queued.clear(); }
      const keys = [...new Set([...root.querySelectorAll('[data-ck]')].map(e => e.dataset.ck))];
      if (first) { first = false; keys.forEach(k => done.add(k)); return; }          // opened mid-round: no replay
      const fresh = keys.filter(k => !done.has(k) && !queued.has(k));
      for (const k of fresh) if (/^d\d+$/.test(k) && done.has(k + 'b')) { done.add(k); land(k); sfx.tb('flip'); }   // the hidden card turns over in place
      const go2 = fresh.filter(k => !done.has(k)).sort((x, y) => order(x) - order(y));
      let t = Math.max(performance.now(), lastAt);
      for (const k of go2) { queued.set(k, t); const at = t; setTimeout(() => { if (queued.get(k) === at) fly(k); }, at - performance.now()); t += 340; }
      lastAt = t;
      for (const k of queued.keys()) els(k).forEach(e => e.classList.add('lb-wait'));   // not landed yet: hidden in its place
    }
  };
}
