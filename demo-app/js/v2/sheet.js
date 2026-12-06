// "How to Play" sheet, generated from the same rules definition the engine runs.
import { LINES, stepRound } from './core.js';
import { kOf } from './index.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function miniGrid(def, grid, cells = [], subs = [], src) {
  const on = new Set(cells.map(c => c.join(','))), gold = new Set(subs.map(c => c.join(',')));
  return `<div class="mgrid" style="grid-template-columns:repeat(${def.board.reels},1fr)">${grid.map((col, r) => col.map((s, row) => `<span class="${on.has(r + ',' + row) ? 'on' : ''} ${gold.has(r + ',' + row) ? 'gold' : ''}" style="grid-column:${r + 1};grid-row:${row + 1}"><img src="${src(s)}" alt="${esc(def.symbols[s] || s)}"></span>`).join('')).join('')}</div>`;
}

export function rulesSheet(def, { stake, minBet, maxBet, fmt, src, jackpotName, payout = 100 }) {
  const k = kOf(def) * payout / 100, lineBet = stake / def.lines;
  const entries = def.entries.map(e => {
    const counts = Object.keys(e.pays).map(Number).sort((a, b) => b - a);
    const icons = [...new Set([...e.set, ...(e.subs || [])])].slice(0, 3).map(s => `<img src="${src(s)}" alt="">`).join('');
    return `<div class="pt"><div class="pt-i">${icons}</div><b>${esc(e.name || def.symbols[e.id] || e.id)}</b>${e.lines ? `<small>Line ${e.lines.map(l => l + 1).join(', ')} only</small>` : ''}<table>${counts.map(c => `<tr><td>${c}×</td><td class="num">${fmt(Math.round(lineBet * e.pays[c] * k * 100) / 100)}</td></tr>`).join('')}</table></div>`;
  }).join('');
  const scat = (def.scatters || []).map(sc => `<div class="pt"><div class="pt-i"><img src="${src(sc.sym)}" alt=""></div><b>${esc(sc.name)}</b><small>anywhere · × total stake</small><table>${Object.keys(sc.pays).map(Number).sort((a, b) => b - a).map(c => `<tr><td>${c}×</td><td class="num">${fmt(Math.round(stake * sc.pays[c] * k * 100) / 100)}</td></tr>`).join('')}</table></div>`).join('');
  const mins = def.entries.map(e => Math.min(...Object.keys(e.pays).map(Number)));
  const minAll = Math.min(...mins), twoPay = def.entries.filter(e => e.pays[2]).map(e => e.name || def.symbols[e.id]);
  // worked example from the first winning fixture, computed at the current stake
  const fx = (def.fixtures || []).find(f => f.expect.length);
  let example = '';
  if (fx) {
    const r = stepRound(def, { stake, k }, fx.grid, null), w = r.steps[0].wins;
    const cells = w.flatMap(x => x.cells), subs = w.flatMap(x => x.subs || []);
    example = `<h3>Worked example</h3><p class="muted">${esc(fx.name)}${fx.note ? ' (' + esc(fx.note) + ')' : ''}, at a stake of ${fmt(stake)}:</p>${miniGrid(def, fx.grid, cells, subs, src)}
      <ul class="muted">${w.map(x => x.kind === 'line' ? `<li>Line ${x.line + 1}: ${x.count} × ${esc(def.entries.find(e => e.id === x.entry).name || def.symbols[x.entry])} → row ${x.count}× = ${x.mult} × line bet ${fmt(lineBet)} = <b>${fmt(x.amount)}</b></li>` : `<li>${x.count} × ${esc(def.symbols[x.sym])} anywhere → ${x.mult} × stake ${fmt(stake)} = <b>${fmt(x.amount)}</b></li>`).join('')}<li>Round total: <b>${fmt(r.total)}</b></li></ul>`;
  }
  const lines = `<h3>Paylines (${def.lines})</h3><div class="lines-g">${LINES.slice(0, def.lines).map((l, i) => `<figure><svg viewBox="0 0 52 32">${[0, 1, 2, 3, 4].map(r => [0, 1, 2].map(row => `<rect x="${1 + r * 10}" y="${1 + row * 10}" width="9" height="9" rx="1.5" fill="${l[r] === row ? '#F5B82E' : '#2a2018'}"/>`).join('')).join('')}</svg>Line ${i + 1}</figure>`).join('')}</div>`;
  return `<div class="sheet2">
    <p class="muted">${def.board.reels} reels × ${def.board.rows} rows · ${def.lines} fixed lines · rules version ${def.version}</p>
    <h3>How to bet</h3><p>Choose a stake from ${fmt(minBet)} to ${fmt(maxBet)} with the stake buttons or the coins drawer, then press Spin. The stake covers all ${def.lines} lines; the line bet is the stake ÷ ${def.lines} (${fmt(lineBet)} now).</p>
    <h3>How you win</h3><p>Line wins pay left to right, starting on reel 1, for matching symbols on adjacent reels along a played line. Most symbols need ${minAll === 2 ? 3 : minAll} in a row${twoPay.length ? `; ${esc(twoPay.join(' and '))} also pay${twoPay.length === 1 ? 's' : ''} for 2` : ''}. Each line pays only its highest award once; wins on different lines are added.${def.scatters ? ' Scatter wins are paid separately and added to line wins.' : ''}</p>
    <h3>Feature</h3><p>${esc(def.feature)}</p><p class="muted">${esc(def.ending)}</p>
    <h3>Paytable at ${fmt(stake)}</h3><div class="ptgrid">${entries}${scat}</div>
    ${example}
    ${lines}
    <h3>Also in this game</h3><ul class="muted">
      ${def.features.gamble ? '<li>Gamble x2: after a win you may pick red or black; a correct guess doubles the win (up to 5 times), a wrong one loses it. Collect keeps it.</li>' : ''}
      ${def.features.jackpot ? `<li>${esc(jackpotName)}: GRAND, MAJOR, MINOR and MINI can drop at random on any paid spin in Real mode. <b>Drop odds and meter funding are pending owner review.</b></li>` : ''}
      <li>Malfunction voids all pays and plays. Wins shown are rounded to the cent.</li></ul>
    <p class="muted" style="font-size:12px">${esc(def.legacy)}</p>
    <p class="notice">Vegas Games is an entertainment demo. Balances are virtual EUR with no cash value.</p></div>`;
}
