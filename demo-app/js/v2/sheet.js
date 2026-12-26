// "How to Play" sheet, generated from the same rules definition the engine runs.
import { spText } from './special.js';
import { LINES, stepRound } from './core.js';
import { kOf, replayRound } from './index.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function miniGrid(def, grid, cells = [], subs = [], src) {
  const on = new Set(cells.map(c => c.join(','))), gold = new Set(subs.map(c => c.join(',')));
  return `<div class="mgrid" style="grid-template-columns:repeat(${def.board.reels},1fr)">${grid.map((col, r) => col.map((s, row) => `<span class="${on.has(r + ',' + row) ? 'on' : ''} ${gold.has(r + ',' + row) ? 'gold' : ''}" style="grid-column:${r + 1};grid-row:${row + 1}"><img src="${src(s)}" alt="${esc(def.symbols[s] || s)}"></span>`).join('')).join('')}</div>`;
}

export function rulesSheet(def, { stake, minBet, maxBet, fmt, src, jackpotName, payout = 100, choice, title, ro }) {   // ro: rules-ro.js, when the player reads in Romanian
  const X = ro?.SHEET, T = ro?.RO[def.id]; def = { ...def, title, ...(T ? { howWin: def.howWin && T[0], feature: T[1], ending: T[2] } : {}) };
  const k = kOf(def, def.choices ? (choice ?? 1) : undefined) * payout / 100, perStake = def.payBasis === 'stake', lineBet = perStake ? stake : stake / def.lines;
  const range = (cs, i) => i === 0 ? `${cs[0]}+` : cs[i] + 1 === cs[i - 1] ? `${cs[i]}` : `${cs[i]}–${cs[i - 1] - 1}`;
  const entries = def.entries.map(e => {
    const counts = Object.keys(e.pays).map(Number).sort((a, b) => b - a);
    const icons = [...new Set([...e.set, ...(e.subs || [])])].slice(0, 3).map(s => `<img src="${src(s)}" alt="">`).join('');
    return `<div class="pt"><div class="pt-i">${icons}</div><b>${esc(e.name || def.symbols[e.id] || e.id)}</b>${e.lines ? `<small>${X ? X.only(e.lines.map(l => l + 1).join(', ')) : `Line ${e.lines.map(l => l + 1).join(', ')} only`}</small>` : ''}<table>${counts.map((c, i) => `<tr><td>${perStake ? range(counts, i) : c + '×'}</td><td class="num">${fmt(Math.round(lineBet * e.pays[c] * k * 100) / 100)}</td></tr>`).join('')}</table></div>`;
  }).join('');
  const scat = (def.scatters || []).map(sc => `<div class="pt"><div class="pt-i"><img src="${src(sc.sym)}" alt=""></div><b>${esc(X ? sc.name.replace(/ anywhere$/, "") : sc.name)}</b><small>${X ? X.any : 'anywhere · × total stake'}</small><table>${Object.keys(sc.pays).map(Number).sort((a, b) => b - a).map(c => `<tr><td>${c}×</td><td class="num">${fmt(Math.round(stake * sc.pays[c] * k * 100) / 100)}</td></tr>`).join('')}</table></div>`).join('');
  const mins = def.entries.map(e => Math.min(...Object.keys(e.pays).map(Number)));
  const minAll = Math.min(...mins), twoPay = def.entries.filter(e => e.pays[2]).map(e => e.name || def.symbols[e.id]);
  // worked example from the first winning fixture, computed at the current stake
  // worked example: the most feature-rich fixture, replayed by the engine at the current stake
  const fx = (def.fixtures || []).find(f => f.example) || [...(def.fixtures || [])].reverse().find(f => Array.isArray(f.expect) ? f.expect.length : !('total' in f.expect && f.expect.total === 0));
  let example = '';
  if (fx && !X) {
    const r = replayRound(def, stake, fx, k), ename = id => esc(def.entries.find(e => e.id === id)?.name || def.symbols[id] || id);
    const wline = (x) => x.kind === 'line' ? `Line ${x.line + 1}: ${x.count} × ${ename(x.entry)} = ${x.mult} × line bet ${fmt(lineBet)} = <b>${fmt(x.amount)}</b>`
      : x.kind === 'scatter' ? `${x.count} × ${esc(def.symbols[x.sym])} anywhere = ${x.mult} × stake = <b>${fmt(x.amount)}</b>`
      : x.kind === 'anywhere' ? `${x.count} × ${ename(x.entry)} anywhere = ${x.mult} × stake = <b>${fmt(x.amount)}</b>`
      : x.kind === 'cluster' ? `Cluster of ${x.count} × ${ename(x.entry)} = ${x.mult} × stake = <b>${fmt(x.amount)}</b>`
      : x.kind === 'ways' ? `${x.count} × ${ename(x.entry)} · ${x.ways} way${x.ways > 1 ? 's' : ''} = ${x.mult} × (stake ÷ ${def.waysDiv}) = <b>${fmt(x.amount)}</b>`
      : x.kind === 'expand' ? `${ename(x.entry)} on ${x.count} reels, expanded over all ${def.lines} lines = <b>${fmt(x.amount)}</b>`
      : x.kind === 'catch' ? `${x.captains > 1 ? x.captains + ' fishermen collect once' : 'Fisherman collects'}: ${x.count} bass worth ${x.mult} × stake = <b>${fmt(x.amount)}</b>`
      : x.kind === 'tour' ? `${ename(x.sym)}: ${x.mult} × stake = <b>${fmt(x.amount)}</b>`
      : x.kind === 'chest' ? `Chest ${x.chest + 1} opened: ${x.mult} × stake = <b>${fmt(x.amount)}</b>`
      : x.kind === 'pair' ? `Pair of ${ename(x.sym)}s: ${x.mult} × stake = <b>${fmt(x.amount)}</b>`
      : x.kind === 'meter' ? `Chain total ${fmt(x.base)} × meter ${x.mult} = ${fmt(Math.round((x.base + x.amount) * 100) / 100)} (adds <b>${fmt(x.amount)}</b>)`
      : `${x.count} tokens worth ${x.mult} × stake = <b>${fmt(x.amount)}</b>`;
    const parts = r.steps.map((st, i) => {
      const cells = st.wins.flatMap(x => x.cells || []), subs = st.wins.flatMap(x => x.subs || []);
      const head = { spin: 'Spin', respin: 'Respin', replay: 'Free replay', hold: 'Hold & Respin', collect: 'Settlement', feature: st.pick ? `Free spin ${st.n}/${st.of}` : `Feature spin ${st.n}/${st.of}`, tumble: `Tumble ${st.n}`, meter: 'Meter' }[st.type] || st.type;
      if (st.type === 'hold') return `<li>${head}${st.start && i === 1 ? ' starts' : ''}: ${Object.keys(st.board).length} locked, ${st.fresh?.length || 0} new${st.lost?.length ? `, ${st.lost.length} not connected (lost)` : ''}, respins left ${st.left}</li>`;
      if (st.type === 'tour') return `<li>City tour stop ${st.n}: ${st.wins.map(wline).join('')} (subtotal ${fmt(st.subtotal)})</li>`;
      if (st.type === 'pick') return `<li>Chest pick: the chests held ${st.awards.map(a => a + '×').join(', ')}. ${st.wins.map(wline).join('')}</li>`;
      if (st.type === 'reveal') return `<li>Token ${st.at + 1} opened: ${ename(st.color)}${st.wins.length ? ' — ' + st.wins.map(wline).join('') : ''}</li>`;
      if (st.type === 'collect' || st.type === 'meter') return `<li>${head}: ${st.wins.map(wline).join('')}</li>`;
      return `<li>${head}${st.expanded?.length ? ` (wild reels ${st.expanded.map(x => x + 1).join(', ')})` : ''}${st.heldReels?.length ? ` (held reels ${st.heldReels.map(x => x + 1).join(', ')})` : ''}${st.heldCells ? ` (${st.heldCells.length} cherries held)` : ''}${st.trigger ? ' — feature triggered' : ''}${st.pick && st.type === 'spin' ? ` (chosen symbol: ${ename(st.pick)})` : ''}${st.expand?.length ? ` (${ename(st.pick)} expands on reels ${st.expand.map(x => x + 1).join(', ')})` : ''}${st.mirrored?.length ? ` (${st.mirrored.length} mirrored diamonds)` : ''}${st.linked ? ` (reels ${st.linked[0] + 1} and ${st.linked[1] + 1} linked)` : ''}${st.vineStep ? ` (vine step ${st.vine}/3)` : ''}${st.values && st.meter != null ? ` (orbs ${Object.values(st.values).map(v => "x" + v).join(", ")}, meter x${st.meter})` : st.values && Object.keys(st.values).length ? ` (values ${Object.values(st.values).map(v => v + "×").join(", ")})` : ""}:${miniGrid(def, st.view || st.grid, cells, subs, src)}${st.wins.length ? '<ul>' + st.wins.map(x => `<li>${wline(x)}</li>`).join('') + '</ul>' : ' no win'}</li>`;
    });
    example = `<h3>Worked example</h3><p class="muted">${esc(fx.name)}, replayed by the game engine at a stake of ${fmt(stake)}:</p><ol class="muted ex">${parts.join('')}</ol><p>Round total: <b>${fmt(r.total)}</b></p>`;
  }
  // ---------- layout: Rules / Payouts / Lines tabs (the head stays put while the body scrolls) ----------
  const clean = t => String(t || '').replace(/\s*\(.*?\)\s*/g, '').trim();
  const shape = def.lines ? `${def.lines} ${X ? X.ln : 'LINES'}` : def.ways ? `${def.ways} ${X ? X.ways : 'WAYS'}` : (def.label.split('· ')[1] || '').toUpperCase();
  const chips = `<div class="htp-chips"><span>${def.board.reels} ${X ? X.reels : 'REELS'}</span><i>•</i><span>${def.board.rows} ${X ? X.rows : 'ROWS'}</span><i>•</i><span>${esc(shape)}</span></div>`;
  // feature card: the game's own wild / scatter / named mechanic
  const scat0 = (def.scatters || [])[0];
  const fWord = (def.feature.match(/^([A-Z][\w &-]{2,24}):/) || [])[1];
  const featSym = def.wild || scat0?.sym || Object.keys(def.symbols).find(k => def.feature.toLowerCase().includes(clean(def.symbols[k]).toLowerCase().split(' ')[0] + (/s$/.test(clean(def.symbols[k]).split(' ')[0]) ? '' : ''))) || def.entries[0].set[0];
  const FT = { 'blazing-sevens': ['Red & Blue Sevens', 'seven'], 'lucky-lemons': ['Lucky Lemons', 'lemon'], 'ruby-classic-15': ['Ruby Bars', 'bar3'], 'hot-melon-5': ['Full Melon', 'melon'], 'crown-of-sevens': ['Crown for Sevens', 'crown'], 'cherry-inferno': ['Cherry Replay', 'cherry'], '40-golden-bells': ['Hold & Respin', 'gbell'], 'lucky-clover-link': ['Clover Link', 'key'], 'thunder-peak': ['Tumble Chains', 'orb'], 'golden-bell-deluxe': ['Three Bell Finishes', 'bell-gold'], 'neon-sevens': ['Linked Reels', 'seven'] }[def.id];
  const ftSym = FT && def.symbols[FT[1]] ? FT[1] : null;
  const featTitle = FT ? FT[0] : def.wild ? `${clean(def.symbols[def.wild]).replace(/\s*wild$/i, '')} Wild` : scat0 ? `${clean(def.symbols[scat0.sym]) || clean(scat0.name)} Scatter` : fWord || 'Bonus feature';
  // "how you win" diagram drawn from the real board: a payline for line games, scattered or clustered cells otherwise
  const R = def.board.reels, Rw = def.board.rows, cw = 100 / R, ch = 64 / Rw;
  const cellsSvg = on => `<svg class="htp-dia" viewBox="0 0 100 64" aria-hidden="true">${Array.from({ length: R }, (_, r) => Array.from({ length: Rw }, (_, w) => `<rect x="${r * cw + .8}" y="${w * ch + .8}" width="${cw - 1.6}" height="${ch - 1.6}" rx="1.5" fill="${on(r, w) ? '#7a0f1e' : '#1a1411'}" stroke="${on(r, w) ? '#f5c451' : '#4a3a26'}" stroke-width=".7"/>`).join('')).join('')}</svg>`;
  let dia;
  if (def.lines) {
    const SH = def.lineShapes || LINES, L = SH.slice(0, def.lines).find(l => new Set(l).size === 3) || SH[0];   // r36.94: the game's own lines
    const pts = L.map((w, r) => `${r * cw + cw / 2},${w * ch + ch / 2}`).join(' ');
    dia = cellsSvg(() => false).replace('</svg>', `<polyline points="${pts}" fill="none" stroke="#f5c451" stroke-width="2.2" stroke-linejoin="round"/>${L.map((w, r) => `<circle cx="${r * cw + cw / 2}" cy="${w * ch + ch / 2}" r="3.4" fill="#c4182f" stroke="#ffe08a" stroke-width="1.1"/>`).join('')}</svg>`);
  } else if (def.ways) dia = cellsSvg((r, w) => r < 3 && (w + r) % 2 === 0 || (r < 3 && w === 1));
  else if (def.family === 'grid' && /cluster/i.test(def.label)) dia = cellsSvg((r, w) => (r >= 1 && r <= 3 && w >= 2 && w <= 3) || (r === 2 && w === 1));
  else dia = cellsSvg((r, w) => (r * 7 + w * 3) % 5 === 0);
  const card = (ic, title, body) => `<section class="htp-card"><div class="htp-ic">${ic}</div><div><h3>${esc(title)}</h3>${body}</div></section>`;
  const coinIc = `<img src="/img/ui/coin.webp" alt="" class="htp-coin"><img src="/img/ui/coin.webp" alt="" class="htp-coin b">`;
  const howWin = def.howWin ? `<p>${esc(def.howWin)}</p>` : X ? `<p>${X.how(minAll === 2 ? 3 : minAll, esc(twoPay.join(', ')), def.scatters)}</p>` : `<p>Line wins pay left to right, starting on reel 1, for matching symbols on adjacent reels along a played line. Most symbols need ${minAll === 2 ? 3 : minAll} in a row${twoPay.length ? `; ${esc(twoPay.join(' and '))} also pay${twoPay.length === 1 ? 's' : ''} for 2` : ''}. Each line pays only its highest award once; wins on different lines are added.${def.scatters ? ' Scatter wins are paid separately and added to line wins.' : ''}</p>`;
  const linesGrid = !def.lines ? '' : `<div class="htp-h"><span>${X ? X.allLines : 'Paylines'} (${def.lines})</span></div><div class="lines-g lines2">${(def.lineShapes || LINES).slice(0, def.lines).map((l, i) => `<figure><figcaption>${X ? X.line : 'LINE'} ${i + 1}</figcaption><svg viewBox="0 0 ${R * 10 + 2} ${Rw * 10 + 2}" aria-label="Line ${i + 1}">${l.map((_, r) => Array.from({ length: Rw }, (_, row) => row).map(row => `<rect x="${1 + r * 10}" y="${1 + row * 10}" width="9" height="9" rx="1.2" fill="${l[r] === row ? '#8f1124' : '#15100c'}" stroke="${l[r] === row ? '#f5c451' : '#5a4528'}" stroke-width=".6"/>`).join('')).join('')}</svg></figure>`).join('')}</div>`;
  const tabs = [['rules', X ? X.rules : 'Rules'], ['pay', X ? X.pay : 'Payouts'], ...(def.lines ? [['lines', X ? X.lines : 'Lines']] : [])];
  return `<div class="htp">
    <div class="htp-top"><div class="htp-name">${esc(def.title || '')}</div>
      <div class="htp-tabs" role="tablist" aria-label="Guide sections">${tabs.map(([id, t], i) => `<button type="button" role="tab" id="htp-t-${id}" aria-controls="htp-p-${id}" aria-selected="${i === 0}" data-htab="${id}">${t}</button>`).join('')}</div></div>
    <div class="htp-p" role="tabpanel" id="htp-p-rules" aria-labelledby="htp-t-rules" data-hpanel="rules">
      ${chips}
      ${card(coinIc, X ? X.bet : 'How to bet', X ? `<p>${X.choose(fmt(minBet), fmt(maxBet))}${def.lines ? X.plays(R, Rw, def.lines, fmt(lineBet)) : X.grid(R, Rw)}</p>` : `<p>Choose a stake from ${fmt(minBet)} to ${fmt(maxBet)} with the stake buttons or the coins drawer, then press Spin. ${def.lines ? `Each spin plays ${R} reels on ${Rw} rows with ${def.lines} fixed lines; the line bet is the stake ÷ ${def.lines} (${fmt(lineBet)} now).` : `Each spin plays a ${R}×${Rw} grid. Every award is shown for your current stake.`}</p>`)}
      ${card(dia, X ? X.win : 'How you win', howWin)}
      ${card(`<img src="${src(ftSym || featSym)}" alt="" class="htp-sym">`, featTitle, `<p>${esc(def.feature)}</p><p class="muted">${esc(def.ending)}</p>`)}
      ${def.sp ? (() => { const z = spText(def, !!X); return card('<i class="spk sheet"></i>', z.name, z.text.map(p => `<p>${esc(p)}</p>`).join('')); })() : ''}
      ${card(`<img src="/img/quick/jackpots.webp" alt="" class="htp-sym sq">`, X ? X.also : 'Also in this game', X ? `<ul>${def.features.gamble ? `<li>${X.gamble}</li>` : ''}${def.features.jackpot && jackpotName ? `<li>${X.jack(esc(jackpotName))}</li>` : ''}<li>${X.malf}</li></ul>` : `<ul>
        ${def.features.gamble ? '<li>Gamble x2: after a win you may pick red or black; a correct guess doubles the win (up to 5 times), a wrong one loses it. Collect keeps it.</li>' : ''}
        ${def.features.jackpot && jackpotName ? `<li>${esc(jackpotName)}: GRAND, MAJOR, MINOR and MINI can drop at random on any paid spin in Real mode.</li>` : ''}
        <li>Malfunction voids all pays and plays. Wins shown are rounded to the cent.</li></ul><p class="muted" style="font-size:12px">${esc(def.legacy)} · rules version ${def.version}</p>`)}
      <p class="notice">${X ? X.mode : 'In Real mode you play from your account balance. Demo mode uses free practice credits.'}</p>
    </div>
    <div class="htp-p" role="tabpanel" id="htp-p-pay" aria-labelledby="htp-t-pay" data-hpanel="pay" hidden>
      <div class="htp-h"><span>${X ? X.table : 'Paytable'}</span></div><div class="htp-at">${X ? X.at : 'AT'} ${fmt(stake)}${def.choices ? ` · ${X ? X.linked : 'REELS'} ${(choice ?? 1) + 1}–${(choice ?? 1) + 2}${X ? '' : ' LINKED'}` : ''}</div>
      ${def.choices ? X ? `<p class="muted">${X.pair}</p>` : '<p class="muted">Each reel pair has its own pay factor (pairs that link the first reels win more often but pay less per win), so the awards below change with your pair.</p>' : ''}
      <div class="ptgrid pt2">${entries}${scat}</div>
      ${example ? `<div class="htp-h"><span>Worked example</span></div>${example.replace('<h3>Worked example</h3>', '')}` : ''}
    </div>
    ${def.lines ? `<div class="htp-p" role="tabpanel" id="htp-p-lines" aria-labelledby="htp-t-lines" data-hpanel="lines" hidden>${chips}${linesGrid}</div>` : ''}
  </div>`;
}
