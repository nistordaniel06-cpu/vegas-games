// r37.05 packs K and L: Giant Harvest 40, Dice Sum 10, Twin Crowns 10, King's Row 20. Prizes counted a second way, screens on a phone. Needs :8765. node tests/r37-05.mjs [rounds]
import crypto from 'node:crypto'; import fs from 'node:fs'; import { chromium, devices } from 'playwright-core';
const { playRound, RULES } = await import('../demo-app/js/v2/index.js'), { MATH } = await import('../demo-app/js/engine5/math/packed.js'), { LINES } = await import('../demo-app/js/v2/core.js'), { GAMES } = await import('../demo-app/js/data.js'), { RO } = await import('../demo-app/js/v2/rules-ro.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + JSON.stringify(d).slice(0, 500))); }, N = +process.argv[2] || 200000, R2 = v => Math.round(v * 100) / 100;
const GH = 'vegas-giant-harvest-40', DS = 'vegas-dice-sum-10', TC = 'vegas-twin-crowns-10', KR = 'vegas-kings-row-20', FC = 'vegas-four-corners-20', BD = 'vegas-blue-diamonds-5', PG = 'vegas-pharaoh-gate-20', AD = 'vegas-amazon-drum-20', ALL = [GH, DS, TC, KR], NEXT = [FC, BD, PG, AD];
const buf = new Uint32Array(65536); let bi = 65536; const rnd = () => { if (bi >= 65534) { crypto.randomFillSync(buf); bi = 0; } return ((buf[bi++] >>> 5) * 67108864 + (buf[bi++] >>> 6)) / 9007199254740992; };
// own count of the lines, not the evaluator
const hits = (m, g) => (m.lineShapes || LINES).slice(0, m.lines).map(l => { const s = l.map((y, r) => g[r][y]), W = m.wild?.sym; let best = 0, n = 0; for (const p in m.paytable) for (const k of [5, 4, 3]) { const c = s.slice(0, k); if (m.paytable[p][k] && c.includes(p) && c.every(q => q === p || (q === W && p !== W))) { if (m.paytable[p][k] > best) { best = m.paytable[p][k]; n = k; } break; } } return { best, n, l }; });
const pays = (m, g, bet) => hits(m, g).reduce((t, h) => t + R2(bet / m.lines * h.best), 0), cnt = (g, s) => g.flat().filter(q => q === s).length, scat = (m, g, bet) => m.scatter ? R2(bet * (m.scatter.pays[Math.min(5, cnt(g, m.scatter.sym))] || 0)) : 0;
for (const id of ALL) {
  const m = MATH[id], bet = 1, bad = []; let paid = 0, sp = 0;
  for (let i = 0; i < N; i++) {
    const r = playRound(id, bet, rnd, { paid: true }), s = r.steps[0], g = s.grid, W = m.wild?.sym; let v = g, x = 0;
    if (r.steps.length !== 1) bad.push('steps');
    if (id === GH) for (const q of s.giants || []) { sp++; if (![0, 1].every(a => [0, 1].every(b => g[q.reel + a][q.row + b] === q.sym)) || !m.blocks.weights[q.sym]) bad.push(['giant', q]); }
    if (id === DS) { const sum = g.reduce((t, c) => t + 1 + ['dsone', 'dstwo', 'dsthree', 'dsfour', 'dsfive', 'dssix'].indexOf(c[1]), 0), at = Math.min(sum, 35 - sum) - 5; x = [500, 50, 15, 5, 2][at] || 0; if (x) sp++; if (s.sum !== sum || (s.sumx || 0) !== x) bad.push(['sum', sum, s.sum]); }
    if (id === TC) for (let y = 0; y < 3; y++) { const on = g.flatMap((c, a) => c[y] === W ? [a] : []); if (on.length < 2) continue; const w = v.map((c, a) => a > on[0] && a < on.at(-1) ? c.map((q, b) => b === y ? W : q) : c); if (pays(m, w, bet) > pays(m, v, bet) + 1e-6) { v = w; sp++; } }
    if (id === KR) { const rows = new Set(hits(m, g).flatMap(h => h.l.slice(0, h.n).filter((y, a) => g[a][y] === W))); if (rows.size) { sp++; v = g.map(c => c.map((q, y) => rows.has(y) ? W : q)); } }
    if (JSON.stringify(s.view || g) !== JSON.stringify(v)) bad.push(['view', g, s.view, v]);
    const want = R2(pays(m, v, bet) + scat(m, g, bet) + x * bet); if (Math.abs(want - r.total) > .006) bad.push([want, r.total, g]); paid += r.total;
  }
  ok(!bad.length, `${id}: ${N} rounds paid the same when counted a second way`, bad[0]); ok(sp > N / 400, `${id}: the special rule came ${sp} times`);
  const p = paid / N, lim = { [DS]: .12, [TC]: .12, [KR]: .07, [GH]: .03 }[id] * Math.sqrt(200000 / N); ok(Math.abs(p - .96) < lim, `${id}: pays ${(p * 100).toFixed(1)}% over ${N} rounds, planned 96%`); ok(Math.abs(m.rtp.measured - .96) < .005, `${id}: ${m.rtp.simRounds / 1e6} million rounds in the separate program: ${(m.rtp.measured * 100).toFixed(2)}%`);
  const d = RULES[id]; ok(GAMES.some(g => g.id === id) && RO[id]?.length === 3 && Object.keys(d.symbols).every(s => fs.existsSync(new URL(`../demo-app/assets/slots/${id}/symbols/${s}.webp`, import.meta.url))), `${id}: in the lobby, with Romanian rules and every picture`);
}
// pack L: every step is counted again from its own screen
for (const id of NEXT) {
  const m = MATH[id], W = m.wild.sym, SC = m.scatter?.sym, bad = []; let paid = 0, sp = 0; const lp = (g, x = 1) => hits(m, g).reduce((t, h) => t + R2(1 / m.lines * h.best * x), 0), reels = g => g.flatMap((c, r) => c.includes(SC) ? [r] : []);
  for (let i = 0; i < N; i++) {
    const r = playRound(id, 1, rnd, { paid: true }), [a, b] = r.steps; let want = 0;
    if (id === FC) { const g = a.grid, c = [g[0][0], g[0][2], g[4][0], g[4][2]]; want = lp(g) + scat(m, g, 1); for (const s in m.corners) { const n = c.filter(q => q === s).length; if (n > 2) { want += m.corners[s][n]; sp++; if (!a.note) bad.push('note'); } } }
    if (id === BD) { const n = cnt(a.grid, W), x = [1, 2, 3, 5][Math.min(3, n)]; want = lp(a.grid, x); if (n && want) sp++; }
    if (id === PG || id === AD) {
      const re = b?.type === 'respin' ? b : null, last = re ? re.grid : a.grid, on = id === PG ? reels(last).length > 2 : cnt(last, SC) > 2, free = r.steps.filter(s => s.type === 'feature'); if (on) sp++;
      if (id === PG && (reels(a.grid).length === 2) !== !!re) bad.push('respin'); if (re && !reels(a.grid).every(q => re.grid[q].join() === a.grid[q].join())) bad.push('held'); if (free.length !== (on ? m.freeSpins.spins : 0)) bad.push(['free', free.length]);
      want = lp(a.grid) + scat(m, a.grid, 1) + (re ? lp(re.grid) + scat(m, re.grid, 1) : 0);
      for (const f of free) { const g = f.grid, R = id === PG ? [1, 2, 3].filter(q => g[q].includes(W)) : []; let best = 0; for (let k = 0; k < 1 << R.length; k++) best = Math.max(best, lp(g.map((c, q) => R.includes(q) && k >> R.indexOf(q) & 1 ? c.map(() => W) : c))); want += best; if (id === AD && g.flat().some(q => RULES[id].freeOut.includes(q) || q === SC)) bad.push('cheap symbol'); }
    }
    if (Math.abs(want - r.total) > .011) bad.push([want, r.total, r.steps.map(s => s.grid)]); paid += r.total;
  }
  ok(!bad.length, `${id}: ${N} rounds paid the same when counted a second way`, bad[0]); ok(sp > N / 200, `${id}: the special rule came ${sp} times`);
  const p = paid / N, lim = { [FC]: .035, [BD]: .06, [PG]: .06, [AD]: .06 }[id] * Math.sqrt(200000 / N); ok(Math.abs(p - .96) < lim, `${id}: pays ${(p * 100).toFixed(1)}% over ${N} rounds, planned 96%`); ok(Math.abs(m.rtp.measured - .96) < .005, `${id}: ${m.rtp.simRounds / 1e6} million rounds in the separate program: ${(m.rtp.measured * 100).toFixed(2)}%`);
  ok(GAMES.some(g => g.id === id) && RO[id]?.length === 3 && Object.keys(RULES[id].symbols).every(s => fs.existsSync(new URL(`../demo-app/assets/slots/${id}/symbols/${s}.webp`, import.meta.url))), `${id}: in the lobby, with Romanian rules and every picture`);
}
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }), errs = []; fs.mkdirSync('/tmp/k12', { recursive: true });
const need = { [GH]: r => r.steps[0].giants?.length === 2 && r.total > 1 && r.total < 18, [DS]: r => r.steps[0].sumx === 15 && r.total < 18, [TC]: r => r.steps[0].morph?.length > 1 && r.total < 18, [KR]: r => r.steps[0].morph && r.total < 19.5 };
const say = { [GH]: null, [DS]: /SUM \d+ · x15/, [TC]: /TWIN CROWNS/, [KR]: /KING'S ROW/ }, D = { p: devices['Pixel 7'], s: { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }, d: { viewport: { width: 1366, height: 768 } }, l: { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 } };
for (const k of 'psdl') for (const id of ALL) {
  let r; do r = playRound(id, 1, Math.random, { paid: true }); while (!need[id](r));
  const c = await br.newContext(D[k]); await c.addInitScript(([i, r]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: true, lang: 'en', motionV: 2, speed: 1 }, tut: 1 })); for (const [k, v] of Object.entries({ 'vg-age': 'true', 'vg-terms': '"9999"', 'vg-news': '9999', 'vg-tut': '1', 'vg-bet': '1' })) localStorage.setItem(k, v); window.__vgRound = { [i]: r }; window.__say = []; setInterval(() => { const t = document.body?.innerText || ''; for (const x of t.match(/SUM \d+ · x\d+|TWIN CROWNS!|THE KING'S ROW!/g) || []) if (!__say.includes(x)) __say.push(x); }, 60); }, [id, r]);
  const p = await c.newPage(); p.on('pageerror', e => errs.push(id + ' ' + e.message)); await p.goto(`http://localhost:8765/#/game/${id}?demo`); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(1200); await p.click('[data-spin]');
  const T = r.total.toFixed(2); ok(await p.waitForFunction(t => document.querySelector('[data-win]').textContent.replace(/[^\d.]/g, '') === t, T, { timeout: 20000 }).then(() => true, () => false), `${id} ${k}: the screen shows ${T}`); await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/k12/${k}-${id}.png` });
  const v = await p.evaluate(() => ({ say: __say, f: document.querySelectorAll('.gfruit').length, u: document.querySelectorAll('.sym.undr').length, br: [...document.querySelectorAll('.game img')].filter(i => i.complete && !i.naturalWidth && i.getAttribute('src')).map(i => i.src), sc: document.documentElement.scrollWidth - innerWidth, g: [...document.querySelectorAll('[data-strip]')].map(s => [...s.children].slice(1).map(e => e.dataset.s)) }));
  if (say[id]) ok(v.say.some(t => say[id].test(t)), `${id} ${k}: the special rule is named`, v.say); if (id === GH) ok(v.f === 2 && v.u === 8, `${id} ${k}: two giant fruits over 8 places`, [v.f, v.u]);
  const g = r.steps[0].view || r.steps[0].grid; ok(g.every((c, x) => c.join() === v.g[x].slice(0, c.length).join()), `${id} ${k}: the screen is the server's screen`); ok(!v.br.length && v.sc <= 0, `${id} ${k}: every picture loads, nothing is wider than the screen`, v); await c.close(); }
for (const id of NEXT) {
  const f = { [FC]: r => r.steps[0].note && r.total < 18, [BD]: r => r.steps[0].note && r.total < 18, [PG]: r => r.steps[1]?.type === 'respin' && r.feature && r.total < 40, [AD]: r => r.feature && r.total < 60 }[id]; let r; do r = playRound(id, 1, Math.random, { paid: true }); while (!f(r));
  const c = await br.newContext(devices['Pixel 7']); await c.addInitScript(([i, r]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: true, lang: 'en', motionV: 2, speed: 2 }, tut: 1 })); for (const [k, v] of Object.entries({ 'vg-age': 'true', 'vg-terms': '"9999"', 'vg-news': '9999', 'vg-tut': '1', 'vg-bet': '1' })) localStorage.setItem(k, v); window.__vgRound = { [i]: r }; window.__seen = {}; window.__say = []; setInterval(() => { const F = /SPIN [3-9]\//.test(document.querySelector('[data-fsbar]')?.textContent) && document.querySelector('.reel.moving'); if (F) document.querySelectorAll('.reel.moving .sym').forEach(e => { __seen[e.dataset.s] = 1; }); const t = document.body?.innerText || ''; for (const x of t.match(/\d CORNERS · X[\d,.]+|\d DIAMONDS? · X\d|TWO GATES STAY/gi) || []) if (!__say.includes(x)) __say.push(x); }, 60); }, [id, r]);
  const p = await c.newPage(); p.on('pageerror', e => errs.push(id + ' ' + e.message)); await p.goto(`http://localhost:8765/#/game/${id}?demo`); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(1200); await p.click('[data-spin]');
  ok(await p.waitForFunction(t => document.querySelector('[data-win]').textContent.replace(/[^\d.]/g, '') === t, r.total.toFixed(2), { timeout: 120000 }).then(() => true, () => false), `${id}: the screen shows ${r.total.toFixed(2)}`); const v = await p.evaluate(() => ({ say: __say, seen: Object.keys(__seen) }));
  if (id !== AD) ok(v.say.length, `${id}: the special rule is named`, v); else ok(v.seen.length > 2 && !v.seen.some(s => RULES[id].freeOut.includes(s)), `${id}: only the best symbols pass by in the free spins`, v.seen); await c.close(); }
ok(!errs.length, 'no page errors', [...new Set(errs)]); await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
