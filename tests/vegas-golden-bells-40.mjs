// r36.78 Vegas Golden Bells 40: 5×4, 40 own lines, Crown wild on reels 2-4, Stars (1, 3, 5) and Dollars, the Golden Bell
// hold & respin (5+ Bells, 3 respins, a new Bell resets to 3, cash or the four Vegas Golden Bell jackpots, full board ×2),
// Reels Booster and gamble. Rules level (seeded simulation through the v2 adapter), the server paying a jackpot Bell
// from the Vegas Golden Bell meter (in-process server, a test copy of the math with Bells on every cell), and the screen
// in Chrome emulation (Pixel 7, Practice).   node tests/vegas-golden-bells-40.mjs [rounds]
import fs from 'node:fs'; import { spawnSync } from 'node:child_process';
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const { RULES, playRound } = await import('../demo-app/js/v2/index.js');
const { MATH } = await import('../demo-app/js/engine5/math/packed.js');
const { GAMES, JACKPOTS } = await import('../demo-app/js/data.js');
const N = Number(process.argv[2] || 200000), id = 'vegas-golden-bells-40';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const g = GAMES.find(x => x.id === id), M = MATH[id], def = RULES[id];
ok(g?.title === 'Vegas Golden Bells 40' && def?.lines === 40 && M.board.reels === 5 && M.board.rows === 4 && def.label === '40 LINES', 'in the casino as "Vegas Golden Bells 40": 5 reels × 4 rows, 40 lines');
ok(!GAMES.some(x => /shining crown/i.test(x.title)) && g.title !== '40 Shining Crown Bell Link', 'the original game\'s name is not used');
const L = M.lineShapes;
ok(L.length === 40 && new Set(L.map(String)).size === 40 && L.every(l => l.length === 5 && l.every(r => r >= 0 && r <= 3) && l.every((r, i) => !i || Math.abs(r - l[i - 1]) <= 1)), '40 own line shapes over the 4 rows, all different, no jumps');
const W = M.weights.base;
ok(W.every((w, r) => ('crown' in w) === [1, 2, 3].includes(r) && ('star' in w) === [0, 2, 4].includes(r) && 'dollar' in w && 'goldbell' in w && 'bar' in w) && M.paytable.bar?.['3'] > 0, 'Crown on reels 2-4, Star on 1, 3 and 5, Dollar, Golden Bell and BAR on every reel (r36.79: BAR pays from 3)');
ok(M.wild.expand?.mode === 'ifHelps' && M.wild.expand.reels.join() === '1,2,3' && g.fx === 'crownfire' && !g.bigReels && g.fullFrame, 'r36.81: a Crown fills its reel in flames only when that pays more; r36.82: the whole frame fills the screen width (fullFrame)');
ok(JSON.stringify(M.wild.notFor) === '["star","dollar","goldbell"]' && M.hold.trigger === 5 && M.hold.respins === 3 && M.hold.fullMult === 2 && M.hold.pool && !M.booster && M.hold.bellsOnReels && M.hold.need?.grand === 3, 'the Crown does not replace Stars, Dollars or Bells; 5 Bells start 3 respins; full board ×2; jackpots from the meters; no Reels Booster; Bells carry their prizes on the reels; GRAND needs 3');
const PZ = M.hold.prizes, lab = l => PZ.find(z => z.label === l);
ok(lab('MINI')?.value === 10 && !lab('MINI').level && lab('MINOR')?.value === 50 && !lab('MINOR').level && lab('MAJOR')?.level === 'major' && lab('GRAND')?.level === 'grand' && lab('BOOST')?.kind === 'mult' && lab('BOOST').only === 'respin', 'MINI 10× and MINOR 50× fixed, MAJOR and GRAND from the meters, BOOST ×2 only in the respins');
ok(g.jackpot === 'bell' && g.jpHome === 'bell', 'the game starts in Vegas Golden Bell');
ok(M.rtp.target === 0.96, 'designed return 96%');

// ---- rules: seeded rounds through the adapter (what the server runs) ----
let a = 7, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
let exp = 0, idleExp = 0, paid = 0, sq = 0, bon = 0, boost = 0, badSum = 0, cents = 0, reset = 0, resetOk = 0, full = 0, fullOk = 0, pools = 0, startBad = 0, boostBase = 0, grandBad = 0, labelled = 0, noLine = 0, starOnly = 0, crownBad = 0, trigBad = 0, sc = { star: 0, dollar: 0 };
const cash = (bd, kinds) => Object.entries(bd).filter(([k]) => !kinds[k]?.startsWith('jp:')).reduce((t, [, v]) => t + v, 0);
for (let i = 0; i < N; i++) {
  const r = playRound(id, 1, rand, { paid: true }), s = r.steps[0], x = r.total; paid += x; sq += x * x;
  if (Math.abs(r.steps.reduce((t, y) => t + y.total, 0) - r.total) > 0.011) badSum++;
  for (const st of r.steps) for (const w of st.wins) { if (Math.abs(w.amount * 100 - Math.round(w.amount * 100)) > 1e-6) cents++; if (w.kind === 'scatter') sc[w.sym]++; }
  if (s.grid.some((col, rr) => ![1, 2, 3].includes(rr) && col.includes('crown'))) crownBad++;
  if (s.grid.some((col, rr) => ![0, 2, 4].includes(rr) && col.includes('star'))) starOnly++;
  if (s.expanded) { exp++; if (!s.expanded.every(rr => s.wins.some(w => w.kind === 'line' && w.cells.some(c => c[0] === rr)))) idleExp++; }
  if (s.expanded && !s.wins.some(w => w.kind === 'line')) noLine++;
  const sb = s.bells || {}; if (Object.keys(sb).length !== s.grid.flat().filter(y => y === 'goldbell').length) startBad++; else labelled += Object.keys(sb).length;
  if (Object.values(sb).some(v => v === 'jp:BOOST')) boostBase++;
  const bells = s.grid.flat().filter(y => y === 'goldbell').length;
  if ((bells >= 5) !== !!r.feature) trigBad++;
  if (r.feature) {
    bon++; const holds = r.steps.filter(y => y.type === 'hold'), col = r.steps.at(-1);
    for (let k = 1; k < holds.length; k++) { if (holds[k].fresh.length) { reset++; if (holds[k].left === 3) resetOk++; } }
    const h0 = holds[0]; for (const [k, v] of Object.entries(s.bells)) { const kd = h0.kinds?.[k]; if (typeof v === 'string' ? kd !== v : h0.board[k] !== v) startBad++; }
    const grands = Object.values(col.kinds || {}).filter(v => v === 'jp:GRAND').length; if ((r.pools || []).includes('grand') !== (grands >= 3)) grandBad++;
    if (col.full) { full++; if (col.total + 0.02 >= Math.round(cash(col.board, col.kinds) * 2 * M.rtp.scale * 100) / 100) fullOk++; }
    if (r.pools) pools += r.pools.length;
  }
}
const m = paid / N, ci = 1.96 * Math.sqrt(sq / N - m * m) / Math.sqrt(N);
ok(Math.abs(m - 0.96) < Math.max(0.02, ci * 1.5), `return ${(m * 100).toFixed(2)}% ±${(ci * 100).toFixed(2)} (designed 96%, jackpots not counted)`, m);
ok(badSum === 0 && cents === 0, 'every round adds up and pays whole cents');
ok(crownBad === 0 && starOnly === 0 && trigBad === 0, 'Crowns only on reels 2-4 (also after a boost), Stars only on 1, 3 and 5, the bonus starts exactly at 5 or more Bells');
ok(bon > N / 250 && bon < N / 60, `the Bell bonus starts about once in ${Math.round(N / bon)} spins`, bon);
ok(reset > 0 && reset === resetOk, `a new Bell sets the respins back to 3 (${reset} times)`);
ok(startBad === 0 && labelled > 0, `every Bell on the reels shows its prize and the bonus starts with exactly those (${labelled} Bells)`);
ok(boostBase === 0 && grandBad === 0, 'BOOST never lands in the base game; the GRAND jackpot pays only with 3 red Bells');
ok(full === fullOk, `a full board doubles the Bells' cash (${full} full boards)`, `${fullOk}/${full}`);
ok(sc.star > 0 && sc.dollar > 0, 'both scatters pay');
ok(exp > N / 400 && idleExp === 0 && noLine === 0, `a Crown fills its reel only in a winning line (${(exp / N * 100).toFixed(1)}% of spins)`, `${exp} ${idleExp}`);
// the jackpot chance grows with the stake, full from €2
let lowJ = 0, hiJ = 0; a = 99; b = 0x9e3779b9;
const bigJ = r => r.steps.reduce((t, y) => t + Object.values(y.bells || {}).concat(Object.entries(y.kinds || {}).filter(([k]) => y.fresh?.some(c => c.join() === k)).map(([, v]) => v)).filter(v => v === 'jp:MAJOR' || v === 'jp:GRAND').length, 0);
for (let i = 0; i < 60000; i++) { lowJ += bigJ(playRound(id, 0.1, rand, { paid: true })); hiJ += bigJ(playRound(id, 2, rand, { paid: true })); }
ok(hiJ > lowJ * 4, `MAJOR and GRAND Bells are rarer at small stakes (${lowJ} at €0.10, ${hiJ} at €2 in 60 000 rounds each)`);

// ---- server: a jackpot Bell pays the Vegas Golden Bell meter, which goes back to its seed ----
// run in its own process (vegas-golden-bells-40-server.mjs) with a test copy of the math: Bells only, every Bell a MINI
{ const out = spawnSync('node', [new URL('./vegas-golden-bells-40-server.mjs', import.meta.url).pathname], { encoding: 'utf8', timeout: 90000 });
  for (const ln of (out.stdout || '').split('\n').filter(Boolean)) { const [c, ...rest] = ln.split('\t'); if (c === 'PASS' || c === 'FAIL') ok(c === 'PASS', rest[0], rest[1] || ''); }
  if (out.status !== 0 && !/PASS|FAIL/.test(out.stdout || '')) ok(false, 'server part ran', (out.stderr || '').slice(-400)); }

// ---- art and screen ----
const man = JSON.parse(fs.readFileSync(new URL('../demo-app/assets/slots/manifest.json', import.meta.url), 'utf8'));
const files = [...Object.keys(M.symbols).map(s => `assets/slots/${id}/symbols/${s}.webp`), ...['cover', 'background', 'frame'].map(f => `assets/slots/${id}/${f}.webp`)];
ok(files.every(f => man.files.includes(f) && fs.existsSync(new URL('../demo-app/' + f, import.meta.url))) && man.frames[id]?.il > 0, 'its art: 12 symbols (Golden Bell and BAR new from Canva), frame, background and cover', files.filter(f => !man.files.includes(f)).join(' '));
const URL0 = 'http://localhost:8765';
let bonusR = null; a = 5; b = 0x9e3779b9;
for (let i = 0; i < 600000 && !bonusR; i++) { const x = playRound(id, 2, rand, { paid: true }); if (!x.feature) continue; const h = x.steps.filter(y => y.type === 'hold'); if (h.length >= 6 && h.length <= 11 && h.some((y, n) => n && y.fresh.length >= 2) && h.some((y, n) => n && y.fresh.length && h[n - 1].left <= 2) && Object.values(h.at(-1).kinds).some(k => k.startsWith('jp:'))) bonusR = x; }   // a real bonus: a miss, two Bells at once, a reset to 3, a jackpot Bell
ok(bonusR, 'a full bonus round was found for the screen checks (they are never skipped)');
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const ctx = await br.newContext(devices['Pixel 7']);
await ctx.addInitScript(([r0, gid]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-bet', '2'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); if (r0) window.__vgRound = { [gid]: r0 }; }, [bonusR, id]);
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto(URL0 + '/#/slots'); await p.waitForSelector('#sq'); await p.fill('#sq', 'golden bells'); await p.waitForTimeout(600);
const tiles = await p.$$eval('.grid .tile', t => t.map(x => ({ text: x.textContent, img: x.querySelector('img')?.getAttribute('src') || '' })));
ok(tiles.some(t => t.text.includes('Vegas Golden Bells 40') && t.img.includes(`/${id}/cover.webp`)), 'search finds it with its own cover', JSON.stringify(tiles.map(t => t.text.slice(0, 40))));
await p.goto(URL0 + `/#/game/${id}?demo`); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(1500);
const v = await p.evaluate(() => ({ cells: document.querySelectorAll('[data-reels] .reel').length, rows: getComputedStyle(document.querySelector('.game')).getPropertyValue('--rows').trim(), imgs: [...document.querySelectorAll('[data-reels] img')].map(i => i.getAttribute('src')), framed: !!document.querySelector('.machine.framed') }));
ok(v.cells === 5 && v.rows === '4' && v.framed && v.imgs.every(s => s.includes(`${id}/symbols/`)), 'the game opens on 5 reels × 4 rows in its frame, with its own symbols', JSON.stringify({ cells: v.cells, rows: v.rows, framed: v.framed }));
if (bonusR) {
  // r36.84: sampled on every frame: the spins band, the locked Bells, which reels move, and any Bell resting unlocked
  await p.evaluate(() => { const L = window.__bb = { ev: [], intro: false, rain: false, shower: false, stray: 0, purple: false, labels: true, rows4: false }; let last = null, k0 = '';
    const f = () => { const bd = document.querySelector('.holdboard.onreels'); L.intro ||= !!document.querySelector('.fscene.bonus .wt'); L.rain ||= !!document.querySelector('.bellrain img'); L.shower ||= /BONUS WIN/.test(document.querySelector('.fscene.total')?.textContent || '');
      if (bd && !document.querySelector('.fscene.total')) { const tr = [...document.querySelectorAll('[data-strip]')].map(e => e.style.transform), mv = last ? tr.map((x, i) => x !== last[i]) : tr.map(() => false); last = tr; const on = [...bd.querySelectorAll('.hb.on')], band = document.querySelector('.machine .hbleft')?.textContent || '';
        L.rows4 ||= bd.style.gridTemplateRows.includes('4'); L.purple ||= !!bd.querySelector('.hb.k-jp img[src*="goldbell-jp"]'); if (on.some(x => !/€|MINI|MINOR|MAJOR|GRAND|BOOST/.test(x.textContent))) L.labels = false;
        if (!mv.includes(true)) L.stray += [...document.querySelectorAll('[data-strip]')].flatMap((e, r) => [...e.children].slice(1).filter((c, row) => (c.dataset.s || '').startsWith('goldbell') && !bd.querySelector(`[data-k="${r},${row}"]`))).length;
        const e = { left: band === 'LAST SPIN' ? 0 : band ? +band[0] : null, n: on.length, spin: mv.filter(Boolean).length }, k = [e.left, e.n, e.spin > 0].join(); if (k !== k0) { k0 = k; L.ev.push(e); } else L.ev.at(-1).spin = Math.max(L.ev.at(-1).spin, e.spin); }
      requestAnimationFrame(f); }; f(); });
  await p.tap('[data-spin]'); await p.waitForFunction(() => window.__bb.shower, null, { timeout: 90000 });
  const B = await p.evaluate(() => window.__bb), H = bonusR.steps.filter(y => y.type === 'hold');
  ok(B.intro && B.rain, 'golden Bells rain, then a banner opens the Bell bonus');
  // what the band and the locked Bells must show, respin by respin, from the server's round
  const want = [], got = B.ev.filter(e => e.left != null); let nBells = H[0].fresh.length; want.push(`3:${nBells}`);
  for (let i = 1; i < H.length; i++) { const during = H[i - 1].left - 1; want.push(`${during}:${nBells}*`); nBells += H[i].fresh.length; if (H[i].fresh.length) want.push(`${H[i].left}:${nBells}`); }
  const seen = []; for (const e of got) { const s = `${e.left}:${e.n}${e.spin ? '*' : ''}`; if (want[seen.length] === s) seen.push(s); }
  ok(seen.length === want.length, `every respin spins the reels: the count drops by one, new Bells lock, a new Bell puts it back to 3 (${want.join(' ')})`, seen.join(' '));
  ok(B.stray === 0, 'no Bell ever rests on the reels without being locked');
  ok(B.purple && B.labels && B.rows4, 'locked Bells show their amount or jackpot level on the 5×4 board');
  await p.screenshot({ path: '/tmp/s60/vgb-bonus.png' }).catch(() => {});
}
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close();
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
