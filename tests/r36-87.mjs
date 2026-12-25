// r36.87: the START button of a bonus, the Collector, suspense at 4 Bells, winners' animations, replay, the trophy panel
// (stats, missions, tournament), three new slots (Golden Bells 20 and 100, Golden Clover 40) and the "drops by" jackpot.
// Needs the dev server on :8765 (tests/mkadmin.mjs first).   node tests/r36-87.mjs
import fs from 'node:fs'; import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
import http from 'node:http';
process.env.VGD_LOCAL_FILE = '/tmp/r3687-' + Date.now() + '.json';
const { RULES, playRound } = await import('../demo-app/js/v2/index.js'); const { MATH } = await import('../demo-app/js/engine5/math/packed.js');
const { GAMES } = await import('../demo-app/js/data.js'); const MD = await import('../demo-app/js/mustdrop.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const NEW = { 'vegas-golden-bells-20': [20, 'Vegas Golden Bells 20'], 'vegas-golden-bells-100': [100, 'Vegas Golden Bells 100'], 'vegas-golden-clover-40': [40, 'Vegas Golden Clover 40'] }, FAM = ['vegas-golden-bells-40', ...Object.keys(NEW)];
let a = 11, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
ok(GAMES.length >= 48 && Object.entries(NEW).every(([id, [n, t]]) => { const g = GAMES.find(x => x.id === id); return g?.title === t && RULES[id].lines === n && MATH[id].lineShapes.length >= n && new Set(MATH[id].lineShapes.slice(0, n).map(String)).size === n; }), 'the three of r36.87 with 20, 100 and 40 different lines');
ok(FAM.every(id => MATH[id].rtp.target === .96 && Math.abs(MATH[id].rtp.measured - .96) < .003 && MATH[id].rtp.simRounds >= 1e8), 'all four measured on 100 million rounds or more, within 0.3 points of 96%', FAM.map(id => MATH[id].rtp.measured + '/' + MATH[id].rtp.simRounds).join(' '));
ok(JSON.stringify(MATH[FAM[3]].hold.prizes.filter(p => p.kind !== 'extra')) === JSON.stringify(MATH[FAM[0]].hold.prizes), 'the Clover game has the prizes of Golden Bells 40, plus the +1 (r36.88)');

// ---- Collector: = the cash of all Bells on the board when it lands, at most 200x ----
const val = (st, k) => st.board[k], found = {}; let cN = 0, cBad = 0, base = 0, sums = 0, rounds = 0;
for (const id of FAM) for (let i = 0; i < 60000; i++) {
  const r = playRound(id, 1, rand, { paid: true }); rounds++; if (Math.abs(r.steps.reduce((t, x) => t + x.total, 0) - r.total) > .011) sums++;
  if (Object.values(r.steps[0].bells || {}).includes('jp:COLLECT')) base++; if (!r.feature) continue;
  const H = r.steps.filter(x => x.type === 'hold'); if (H.length < 5 || H.length > 12) continue;
  const isC = v => v === 'collect';
  for (let n = 1; n < H.length; n++) { const ks = H[n].fresh.map(c => c.join()).filter(k => isC(H[n].kinds?.[k])); if (!ks.length) continue; cN++; found[id] ||= r;
    const cash = Object.keys(H[n].board).filter(k => H[n].kinds?.[k] === 'cash').reduce((t, k) => t + val(H[n], k), 0); if (ks.some(k => Math.abs(val(H[n], k) - Math.min(200, cash)) > .02)) { cBad++; if (cBad < 3) console.log(JSON.stringify({ ks, board: H[n].board, kinds: H[n].kinds, cash })); } }
}
ok(cN > 50 && cBad === 0 && base === 0, `Collector: adds up the cash of every Bell on the board (${cN} seen), never in the base game`, `${cN} ${cBad} ${base}`);
ok(sums === 0, `${rounds} rounds add up`);

// ---- "drops by" jackpot ----
const at = (h, m = 0) => Date.parse(`2026-12-22T${String(h - 2).padStart(2, '0')}:${String(m).padStart(2, '0')}:00Z`);   // Bucharest is UTC+2 in winter
const Mx = { on: true, tier: 'mini', hour: 21, min: .2 };
ok(MD.mustState(Mx, {}, at(20)).left === 60 && MD.mustChance(60) < .001 && MD.mustChance(5) > .05 && MD.mustChance(0) === 1 && MD.mustState(Mx, { mustDay: '2026-12-22' }, at(20)).open === false && MD.mustState(Mx, { mustDay: '2026-12-22' }, at(20) + 864e5).open, 'chance: small, growing in the last hour, certain from the hour on; once a day');
{ const core = await import('../demo-app/api/_core.js'), { default: H } = await import('../demo-app/api/play.js'); const srv = http.createServer((q, s) => H(q, s)).listen(0), B = 'http://localhost:' + srv.address().port;
  const post = async (body, tok) => (await fetch(B + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
  const reg = async () => { const u = 'm' + Math.floor(Math.random() * 1e8), t = (await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token; await core.update('player', u, x => { x.cash = 500; x.bonus = 0; }); return { u, t }; };
  const A = await reg(), C = await reg(), id = 'vegas-golden-bells-20', h = +new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', hour: '2-digit', hourCycle: 'h23' }).format(Date.now());
  const def = await core.settings(true); ok(!Object.values(def.jackpots).some(j => j.must?.on), 'off by default');
  if (h >= 1) { const s = structuredClone(def); s.jackpots.bell = { ...s.jackpots.bell, must: { on: true, tier: 'mini', hour: 1, min: .5 } }; await core.putDoc('cfg', 'settings', s); await core.settings(true);
    await core.poolUpdate(p => { p.bell.mini = 77.7; });
    const lo = await post({ a: 'spin', game: id, bet: .2, nonce: 'l' + Date.now() }, A.t), rs = await Promise.all([A, C].map((x, i) => post({ a: 'spin', game: id, bet: 1, nonce: 'z' + i + Date.now() }, x.t)));
    const again = await post({ a: 'spin', game: id, bet: 1, nonce: 'q' + Date.now() }, A.t), w = rs.filter(r => r.jackpot?.must);
    ok(!lo.error && !lo.jackpot, 'a stake under the minimum does not win it', JSON.stringify(lo.jackpot || lo.error || ''));
    ok(w.length === 1 && w[0].jackpot.amount >= 77.7 && w[0].jackpot.amount < 78, 'after the hour, two players spin at once: exactly one wins the MINI meter', JSON.stringify(rs.map(r => r.jackpot || r.error)));
    ok(!again.jackpot?.must, 'then not again the same day');
    const wi = rs.indexOf(w[0]), ac = w[0]?.account; ok(ac && Math.abs(ac.cash + ac.bonus - ((wi ? 500 : 500 - lo.stake + lo.total) - 1 + w[0].total + w[0].jackpot.amount + (w[0].jackpots || []).reduce((t, j) => t + j.amount, 0))) < .02, 'the winner\'s balance has it, to the cent', JSON.stringify(ac && { wi, c: ac.cash, b: ac.bonus, t: w[0].total, j: w[0].jackpot, js: w[0].jackpots, lo: [lo.stake, lo.total], other: rs[1 - wi].total }));
    const P = (await post({ a: 'pools' })).pools.bell; ok(P.mini < def.jackpots.bell.seed.mini + 1, 'the meter went back to its start', P.mini); }
  srv.close(); }

// ---- screens ----
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }), errs = [], URL0 = 'http://localhost:8765', OUT = process.env.OUT; if (OUT) fs.mkdirSync(OUT, { recursive: true });
const open = async (id, round, { gate = 1, dev = 'Pixel 7', speed = 1, extra = '' } = {}) => { const ctx = await br.newContext(devices[dev]);
  await ctx.addInitScript(([r0, gid, gate, speed]) => { if (!localStorage.getItem('vegas-games-demo-v2')) localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: true, lang: 'en', motionV: 2, speed }, tut: 1 })); localStorage.setItem('vg-age', 'true'); localStorage.setItem('vg-terms', '"9999"'); localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-bet', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); if (gate) window.__vgGate = gate; if (r0) window.__vgRound = { [gid]: r0 }; }, [round, id, gate, speed]);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(id + ': ' + e.message)); p.on('response', r => { if (r.status() >= 400 && r.url().startsWith(URL0) && !r.url().includes('/api/')) errs.push('404 ' + r.url()); });
  await p.goto(URL0 + `/#/game/${id}?demo${extra}`); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(1500); return p; };
const shot = (p, n) => OUT ? p.screenshot({ path: `${OUT}/${n}.png` }) : null;

{ // START, Collector, replay, stats on Golden Bells 40
  const id = FAM[0], p = await open(id, found[id]); await p.tap('[data-spin]');
  await p.waitForSelector('[data-sgo]', { timeout: 30000 }); await p.waitForTimeout(3500); await shot(p, 'start-bells');
  ok(await p.isVisible('[data-sgo]') && !(await p.$('.holdboard')) && /PRESS START/.test(await p.textContent('[data-msg]')), 'the bonus waits: 3.5 s later it has not started and says PRESS START');
  const box = await p.$eval('[data-sgo]', e => { const r = e.getBoundingClientRect(), t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return { h: r.height, top: r.top, bot: r.bottom, vh: innerHeight, hit: e === t || e.contains(t) }; }); ok(box.h >= 44 && box.top > 0 && box.bot < box.vh && box.hit, 'START is on the screen, big enough for a finger and not covered', JSON.stringify(box));
  await p.tap('[data-sgo]'); await p.waitForSelector('.holdboard', { timeout: 5000 }); ok(!(await p.$('[data-sgo]')), 'START begins the bonus');
  let coll = false; const t0 = Date.now(); while (Date.now() - t0 < 90000) { const s = await p.evaluate(() => ({ c: /COLLECT/.test(document.querySelector('.holdboard')?.textContent || ''), end: !!document.querySelector('.fscene.total') })); if (s.c && !coll) { coll = true; await p.waitForTimeout(250); await shot(p, 'collect'); } if (s.end) break; await p.waitForTimeout(120); }
  ok(coll, 'the Collector is named on its Bell'); await p.waitForFunction(() => !document.querySelector('.fscene.total') && !document.querySelector('.holdboard'), null, { timeout: 30000 });
  await p.waitForFunction(() => !document.querySelector('[data-spin]').disabled && !document.querySelector('.bigwin'), null, { timeout: 40000 }).catch(() => {}); await p.waitForTimeout(2500);
  const bal = () => p.$eval('[data-bal]', e => e.textContent).catch(() => p.evaluate(() => document.querySelector('.game').textContent.match(/BALANCE\s*([€\d.,]+)/i)?.[1]));
  for (let i = 0; i < 20 && !(await p.$('.goalbox')); i++) { await p.tap('[data-goals]'); await p.waitForTimeout(700); }
  await p.waitForSelector('.goalbox [data-replay]', { timeout: 5000 }); await shot(p, 'stats'); const tx = await p.textContent('.goalbox');
  ok(/ROUNDS\s*1/.test(tx) && /BIGGEST WIN HERE/.test(tx) && !(await p.textContent('.goalbox')).includes('No bonus here yet'), 'Stats: one round, the biggest win and the last bonus', tx.slice(0, 200));
  const b0 = await bal(); await p.tap('[data-replay]'); await p.waitForSelector('.rpl', { timeout: 5000 }); await p.waitForSelector('.holdboard', { timeout: 40000 }); await shot(p, 'replay');
  await p.waitForFunction(() => !document.querySelector('.rpl'), null, { timeout: 120000 }); const b1 = await bal(); ok(b0 && b0 === b1, 'Replay shows the bonus again and the balance does not move', `${b0} ${b1}`);
  await p.tap('[data-goals]'); await p.waitForSelector('.goalbox'); ok(/ROUNDS\s*1/.test(await p.textContent('.goalbox')), 'a replay is not counted as a round');
  await p.tap('[data-gt="missions"]'); await p.waitForTimeout(200); await shot(p, 'missions'); ok(await p.$$eval('.gs-m', e => e.length) >= 2 && /Bell/.test(await p.$eval('.gs-m b', e => e.textContent)), 'Missions: the Bells missions come first', await p.$$eval('.gs-m b', e => e.map(x => x.textContent).join()));
  await p.tap('[data-gt="tour"]'); await p.waitForFunction(() => !/Loading/.test(document.querySelector('[data-gb]').textContent), null, { timeout: 9000 }); await shot(p, 'tour'); ok(true, 'Tournament: ' + (await p.textContent('[data-gb]')).slice(0, 60)); await p.context().close(); }

{ // it starts by itself (30 s; shortened here), and the Spin button works as START
  const id = FAM[3]; let p = await open(id, found[id], { gate: 6000, dev: 'iPhone 13' }); await p.tap('[data-spin]'); await p.waitForSelector('[data-sgo]', { timeout: 30000 }); const t = Date.now(); await p.waitForTimeout(600); await shot(p, 'start-clover'); ok(/Starts by itself in \d s/.test(await p.textContent('.sgate')), 'the countdown is shown');
  await p.waitForSelector('.holdboard', { timeout: 12000 }); const d = Date.now() - t; ok(d > 5000 && d < 9000, `nobody presses: it starts by itself when the time is over (${d} ms of 6000)`); await p.waitForTimeout(5000); await shot(p, 'bonus-clover'); await p.context().close();
  p = await open(id, found[id]); await p.tap('[data-spin]'); await p.waitForSelector('[data-sgo]', { timeout: 30000 }); await p.waitForTimeout(500); { const z = await p.$eval('[data-spin]', e => { const r = e.getBoundingClientRect(); return [r.left + 12 + r.width * .1, r.top + r.height * .5]; }); await p.touchscreen.tap(...z); } await p.waitForSelector('.holdboard', { timeout: 5000 }); ok(true, 'the big Spin button also starts it');
  await p.context().close(); }

{ // four Bells by reel 4: the last reel waits and glows
  let r = null; for (let i = 0; i < 400000 && !r; i++) { const x = playRound(FAM[0], 1, rand, { paid: true }), n = x.steps[0].grid.slice(0, 4).flat().filter(s => s === 'goldbell').length; if (n === 4 && !x.feature) r = x; }
  let q = null; for (let i = 0; i < 4000 && !q; i++) { const x = playRound(FAM[0], 1, rand, { paid: true }); if (!x.feature && !x.total && x.steps[0].grid.flat().filter(s => s === 'goldbell').length < 2) q = x; }
  const time = async rd => { const p = await open(FAM[0], rd); await p.evaluate(() => { window.__t = false; new MutationObserver(() => { if (document.querySelector('.reel.tease')) window.__t = true; }).observe(document.querySelector('.machine'), { subtree: true, attributes: true }); }); const t0 = Date.now(); await p.tap('[data-spin]'); await p.waitForSelector('.reel.tease', { timeout: 2600 }).then(() => shot(p, 'tease')).catch(() => {}); await p.waitForFunction(() => !document.querySelector('[data-spin]').matches('.stop,.spinning') && !/GOOD LUCK/i.test(document.querySelector('[data-msg]').textContent), null, { timeout: 20000 }).catch(() => {}); const o = { t: await p.evaluate(() => window.__t), left: await p.$$eval('.reel.tease', e => e.length), ms: Date.now() - t0 }; await p.waitForTimeout(1500); o.left = await p.$$eval('.reel.tease', e => e.length); await p.context().close(); return o; };
  const A = await time(r), B = await time(q); ok(A.t && !B.t && A.left === 0, 'with 4 Bells on the first four reels the last reel glows; a plain spin does not', JSON.stringify([A, B])); }

{ // winners move (clones), then everything is back
  let r = null; for (let i = 0; i < 200000 && !r; i++) { const x = playRound(FAM[1], 1, rand, { paid: true }); if (!x.feature && x.total > 1 && x.total < 8 && x.steps[0].wins.some(w => w.kind === 'line')) r = x; }
  const p = await open(FAM[1], r); await p.tap('[data-spin]'); await p.waitForSelector('.wlayer .wa', { timeout: 15000 }); await p.waitForTimeout(350); await shot(p, 'win-20'); const n = await p.$$eval('.wlayer .wa', e => e.length); ok(n >= 3, `the winning symbols move (${n})`);
  await p.waitForTimeout(2500); await p.evaluate(() => { window.__vgRound = {}; }); await p.tap('[data-spin]'); await p.waitForTimeout(250); ok(await p.$$eval('.sym.wq', e => e.length) === 0, 'the next spin hides no symbol'); await p.context().close(); }

for (const id of Object.keys(NEW)) for (const dev of ['iPhone SE', 'Pixel 7', 'Pixel 7 landscape']) { const p = await open(id, null, { dev }); const v = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth, bad: [...document.images].filter(i => i.complete && !i.naturalWidth && i.getAttribute('src')).map(i => i.src), n: document.querySelectorAll('[data-reels] .reel').length, bg: getComputedStyle(document.querySelector('.game')).backgroundImage + [...document.querySelectorAll('.game *')].map(e => getComputedStyle(e).backgroundImage).join() })); await shot(p, `${id}-${dev.replace(/ /g, '_')}`);
  ok(v.n === 5 && v.sw <= v.w && !v.bad.length, `${id} on ${dev}: no sideways scroll, every picture loads`, JSON.stringify({ ...v, bg: '' })); await p.context().close(); }
{ // free-spin games ask too
  const id = 'golden-book'; let r = null; for (let i = 0; i < 60000 && !r; i++) { const x = playRound(id, 1, rand, { paid: true }); if (x.steps.length > 5 && x.steps.some(s => s.type === 'free' || s.type === 'feature' || s.n)) r = x; }
  if (r) { const p = await open(id, r); await p.tap('[data-spin]'); await p.waitForSelector('[data-sgo]', { timeout: 40000 }); await shot(p, 'start-free'); ok(true, 'free spins wait for START too: ' + (await p.textContent('.fscene')).slice(0, 40)); await p.tap('[data-sgo]'); await p.waitForTimeout(1500); ok(!(await p.$('[data-sgo]')), 'and start when pressed'); await p.context().close(); } else ok(false, 'free-spin round found'); }
ok(!errs.length, 'no page errors, no missing files', [...new Set(errs)].slice(0, 5).join(' | '));
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
