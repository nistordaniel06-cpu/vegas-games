// r37.10 Vegas Last Midnight: every screen is counted and followed a second way (falls, the strike after the 4th fall, Comets, the total multiplier), bought rounds, screens. Needs :8765. node tests/r37-10.mjs [rounds] [math|screens]
import crypto from 'node:crypto'; import fs from 'node:fs'; import { chromium, devices } from 'playwright-core';
const { playRound, RULES } = await import('../demo-app/js/v2/index.js'), { MATH } = await import('../demo-app/js/engine5/math/packed.js'), { GAMES } = await import('../demo-app/js/data.js'), { RO } = await import('../demo-app/js/v2/rules-ro.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + JSON.stringify(d).slice(0, 600))); }, N = +process.argv[2] || 100000, R2 = v => Math.round(v * 100) / 100, ID = 'vegas-last-midnight', m = MATH[ID], LOW = ['lmblue', 'lmamber', 'lmgreen', 'lmred', 'lmstar'];
const buf = new Uint32Array(65536); let bi = 65536; const rnd = () => { if (bi >= 65534) { crypto.randomFillSync(buf); bi = 0; } return ((buf[bi++] >>> 5) * 67108864 + (buf[bi++] >>> 6)) / 9007199254740992; };
const cells = (g, s) => g.flatMap((c, r) => c.flatMap((q, y) => q === s ? [r + ',' + y] : [])), pays = g => { let p = 0; const gone = new Set(); for (const s in m.paytable) { const c = cells(g, s); if (c.length >= 8) { p += R2(m.paytable[s][c.length >= 12 ? 12 : c.length >= 10 ? 10 : 8]); c.forEach(k => gone.add(k)); } } return { p: R2(p), gone }; };
let strikes = 0, falls4 = 0;
function check(r) {
  if (r.total >= m.maxWin - .02) return null; const spins = []; for (const s of r.steps) { if (s.type === 'spin' || s.type === 'feature') spins.push([]); spins[spins.length - 1].push(s); }
  let want = 0, left = r.bought ? 15 : 0, run = 0, free = 0;
  for (const S of spins) {
    const first = S[0], sc = cells(first.grid, 'lmclock').length, isFree = first.type === 'feature'; let raw = 0, prev = null, fall = 0, hit = false, orbs = {};
    if (isFree) { free++; left--; } want += { 4: 3, 5: 10, 6: 75 }[Math.min(6, sc)] || 0;
    for (const s of S) {
      if (s.type === 'meter') { const sum = Object.values(orbs).reduce((a, b) => a + b, 0); if (!(raw > 0 && sum > 0)) return 'meter without a win or a Comet'; if (isFree) run += sum; const x = isFree ? run : sum; if (s.meter !== x || Math.abs(s.total - R2(raw * x - raw)) > .011) return ['meter', s.meter, x, s.total, raw]; want += R2(raw * x) - raw; prev = null; continue; }
      if (s.type === 'tumble') {
        fall++; if (s.fall !== fall) return 'clock'; const gone = pays(prev).gone, low = LOW.flatMap(q => cells(prev, q)), ring = fall === 5 && low.length > 0; if (ring) { low.forEach(k => gone.add(k)); hit = true; strikes++; }
        if (!!s.midnight !== ring) return ['midnight', fall, s.midnight, low.length]; if (gone.size !== s.removed.length || s.removed.some(c => !gone.has(c.join()))) return 'removed';
        if (!prev.every((c, a) => { const keep = c.filter((_, y) => !gone.has(a + ',' + y)); return s.grid[a].slice(5 - keep.length).join() === keep.join(); })) return 'fall';
        const kept = Object.values(orbs).sort().join(), now = Object.entries(s.values || {}); if (Object.values(orbs).some(v => { const i = now.findIndex(q => q[1] === v); if (i < 0) return true; now.splice(i, 1); return false; })) return ['a Comet left', kept]; if (cells(s.grid, 'lmclock').length > sc) return 'a Clock fell in';
      }
      orbs = s.values || {}; if (Object.keys(orbs).sort().join('|') !== cells(s.grid, 'lmorb').sort().join('|')) return 'comet numbers'; const q = pays(s.grid), sp = s === first ? { 4: 3, 5: 10, 6: 75 }[Math.min(6, sc)] || 0 : 0; if (Math.abs(q.p + sp - s.total) > .011) return ['pay', q.p + sp, s.total]; raw = R2(raw + q.p); want += q.p; prev = s.grid;
    }
    const last = [...S].reverse().find(s => s.type !== 'meter'); if (pays(last.grid).gone.size) return 'stopped early'; if (fall === 4) { falls4++; if (LOW.some(q => cells(last.grid, q).length)) return 'no strike after the 4th fall'; } const sum = Object.values(orbs).reduce((a, b) => a + b, 0); if (raw > 0 && sum > 0 && (isFree ? run : sum) > 1 && S[S.length - 1].type !== 'meter') return 'no meter';
    if (!isFree && sc >= 4) left += 15; else if (isFree && sc >= 3) { if (!first.retrigger && free + left + 5 <= 60) return 'retrigger'; if (first.retrigger) left += 5; }
  }
  if (left) return ['spins left', left]; return Math.abs(want - r.total) > .02 + .001 * r.steps.length ? ['total', want, r.total] : null;
}
if (process.argv[3] !== 'screens') {
  let paid = 0, sq = 0, sp = 0; const bad = []; for (let i = 0; i < N; i++) { const r = playRound(ID, 1, rnd, { paid: true }), e = check(r); if (e) bad.push(e); paid += r.total; sq += r.total ** 2; if (r.feature) sp++; }
  const p = paid / N, se = Math.sqrt((sq / N - p * p) / N); ok(!bad.length, `${N} rounds counted and followed a second way; the free spins once in ${Math.round(N / sp)}, midnight once in ${Math.round(N / strikes)}`, [bad.length, bad[0]]); ok(Math.abs(p - .96) < 4 * se + .008, `pays ${(p * 100).toFixed(1)}% ± ${(se * 200).toFixed(1)}, planned 96%`, p); ok(Math.abs(m.rtp.measured - .96) < .01, `calibrated on ${(m.rtp.simRounds / 1e6).toFixed(1)} million rounds: ${(m.rtp.measured * 100).toFixed(2)}%`);
  const q = Math.max(2000, N / 20), bb = []; paid = sq = 0; for (let i = 0; i < q; i++) { const r = playRound(ID, 1, rnd, { paid: true, buy: 1 }), e = check(r); if (e || r.cost !== m.buys[0].cost) bb.push(e || 'cost'); paid += r.total; sq += r.total ** 2; } const c = m.buys[0].cost, bp = paid / q / c, bs = Math.sqrt((sq / q - (paid / q) ** 2) / q) / c; ok(!bb.length, `${q} bought rounds are right`, [bb.length, bb[0]]); ok(Math.abs(bp - .96) < 4 * bs + .015, `BUY ${c}× pays ${(bp * 100).toFixed(1)}% ± ${(bs * 200).toFixed(1)}`);
  ok(GAMES.some(g => g.id === ID) && RO[ID]?.length === 3 && [...Object.keys(RULES[ID].symbols), 'lmorb-teal', 'lmorb-blue', 'lmorb-silver', 'lmorb-fire', 'lmorb-gold', 'lmorb-diamond'].every(s => fs.existsSync(new URL(`../demo-app/assets/slots/${ID}/symbols/${s}.webp`, import.meta.url))), 'in the lobby, with Romanian rules and every picture');
}
if (process.argv[3] === 'math') { console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0); }
const find = f => { for (let i = 0; i < 400000; i++) { const r = playRound(ID, 1, rnd, { paid: true }); if (f(r)) return r; } throw 'no round'; }, strike = find(r => !r.feature && r.steps.some(s => s.midnight) && r.steps.length < 12 && r.steps.some(s => s.type === 'meter')), free = find(r => r.feature && r.total < 60 && r.steps.length < 60);
fs.mkdirSync('/tmp/k10', { recursive: true }); const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const [name, o] of [['phone', devices['Pixel 7']], ['small phone', { viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }], ['computer', { viewport: { width: 1366, height: 768 } }], ['turned phone', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true }], ['reduced motion', { ...devices['Pixel 7'], reducedMotion: 'reduce' }]]) {
  const c = await br.newContext(o); await c.addInitScript(() => { for (const [k, v] of Object.entries({ 'vg-age': 'true', 'vg-terms': '"9999"', 'vg-news': '9999', 'vg-tut': '1', 'vg-bet': '1' })) localStorage.setItem(k, v); });
  for (const [kind, r] of [['strike', strike], ['free', free]]) {
    const p = await c.newPage(), errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', q => q.status() >= 400 && errs.push(q.status() + ' ' + q.url())); await p.addInitScript(x => { window.__vgRound = { [x[0]]: x[1] }; window.__vgGate = 1; }, [ID, r]);
    await p.goto(`http://localhost:8765/#/game/${ID}?demo`); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(900); const w = await p.evaluate(() => { const b = document.querySelector('[data-reels]').getBoundingClientRect(); return { w: b.width / innerWidth, sx: document.documentElement.scrollWidth - innerWidth, lord: [...document.querySelectorAll('.lord img')].some(i => i.naturalWidth && i.getBoundingClientRect().width > 20) }; });
    if (kind === 'strike') { ok(w.sx <= 0 && w.lord && (!/phone/.test(name) || name === 'turned phone' || w.w > .86), `${name}: the board fills the screen and the Masked Host is there`, w); await p.screenshot({ path: `/tmp/k10/${name}-idle.png` }); }
    await p.click('[data-spin]');
    if (kind === 'strike') { const s = await p.waitForSelector('.midn', { timeout: 60000 }).catch(() => null); await p.waitForTimeout(250); const n = await p.evaluate(() => document.querySelectorAll('.clockpill i.on').length); await p.screenshot({ path: `/tmp/k10/${name}-midnight.png` }); ok(s && n === 4, `${name}: the clock strikes after the 4th fall`, n); }
    else { const b = await p.waitForSelector('[data-sgo]', { timeout: 60000 }).catch(() => null); await p.waitForTimeout(900); await p.screenshot({ path: `/tmp/k10/${name}-start.png` }); const at = await p.evaluate(() => document.querySelector('.game').classList.contains('freeplay')); ok(b && !at, `${name}: the free spins wait for START`, at); await b?.click(); await p.waitForFunction(() => document.querySelector('.game').classList.contains('freeplay'), null, { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(3500); await p.screenshot({ path: `/tmp/k10/${name}-free.png` }); }
    if (kind === 'strike' || name === 'reduced motion') { const want = r.total.toFixed(2), good = await p.waitForFunction(v => document.querySelector('[data-win]').textContent.replace(/,/g, '').includes(v), want, { timeout: 150000 }).then(() => 1, () => 0); ok(good, `${name}: ${kind} round ends with €${want}`, await p.textContent('[data-win]')); }
    ok(!errs.length, `${name}: ${kind}, no errors and no missing pictures`, errs); await p.close();
  } await c.close();
}
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
