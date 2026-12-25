// r36.47: Home sections switched off from the admin; the recent-wins bar is one line on every phone (also with Reduce Motion).
// Chrome Pixel 7 and WebKit iPhone 15 emulation on the local dev servers; admin e2eowner (tests/mkadmin.mjs first).
import { chromium, webkit, devices } from 'playwright-core'; import './age-patch.mjs';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok);
for (const s of ['home', 'ticker', 'welcome']) await adm('resetSection', { section: s });
await adm('saveSettings', { section: 'ticker', value: { on: true, min: 1 } });
// a few real wins so the bar has content
const u = 'hsec' + (Date.now() % 1e6), tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
for (let i = 0, w = 0; i < 60 && w < 6; i++) { const r = await post('/api/play', { a: 'spin', game: 'burning-hot-vegas', bet: 1, useFree: false, nonce: 'h' + Math.random().toString(36).slice(2, 10) }, tok); if (r.total >= 1) w++; }
await new Promise(r => setTimeout(r, 61000));   // recent wins are cached for a minute
const errs = [];
const open = async (eng, dev, extra = {}) => { const br = await eng.launch(eng === chromium ? { executablePath: '/usr/bin/google-chrome' } : {}); const ctx = await br.newContext({ ...dev, ...extra }); await ctx.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(BASE + '/#/'); await p.waitForSelector('[data-wtick]:not([hidden])', { timeout: 20000 }).catch(() => {}); await p.waitForTimeout(800); return { br, p }; };
const bar = p => p.evaluate(() => { const w = document.querySelector('[data-wtick]'), r = w.getBoundingClientRect(), a = [...w.querySelectorAll('a')]; return { h: Math.round(r.height), n: a.length, rows: new Set(a.map(x => Math.round(x.getBoundingClientRect().top))).size, anim: getComputedStyle(w.querySelector('.wtick-in')).animationName, ox: getComputedStyle(w).overflowX }; });
for (const [name, eng, dev] of [['Chrome Pixel 7', chromium, devices['Pixel 7']], ['WebKit iPhone 15', webkit, devices['iPhone 15']]]) {
  let { br, p } = await open(eng, dev); let b = await bar(p);
  ok(b.rows === 1 && b.h < 50 && b.anim === 'wtick', `${name}: recent wins = one moving line`, JSON.stringify(b));
  await br.close();
  ({ br, p } = await open(eng, dev, { reducedMotion: 'reduce' })); b = await bar(p);
  const items = await p.$$eval('[data-wtick] a', a => a.map(x => x.textContent)); const dup = items.length !== new Set(items).size && items.length > 1 && items.slice(0, items.length / 2).join() === items.slice(items.length / 2).join();
  ok(b.rows === 1 && b.h < 50 && b.anim === 'none' && b.ox === 'auto' && !dup, `${name} with Reduce Motion: the same one-line bar, still, swipeable, each win once`, JSON.stringify(b));
  await p.screenshot({ path: `/tmp/out/hs-${eng === webkit ? 'iphone' : 'android'}-rm.png`, clip: { x: 0, y: 0, width: dev.viewport.width, height: 420 } });
  await br.close();
}
ok((await post('/api/play', { a: 'pub' })).home.hidden.length === 0, 'all Home sections on by default');
await adm('saveSettings', { section: 'home', value: { hidden: ['jackpots', 'wins', 'bigwins', 'studios', 'nonsense'] } });
ok((await post('/api/play', { a: 'pub' })).home.hidden.join() === 'jackpots,wins,bigwins,studios', 'admin switches sections off (unknown names dropped)');
let { br, p } = await open(chromium, devices['Pixel 7']);
const vis = await p.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-hs]')].map(e => [e.dataset.hs, getComputedStyle(e).display !== 'none'])));
ok(!vis.jackpots && !vis.wins && !vis.bigwins && !vis.studios && vis.top10 && vis.hero && vis.popular, 'Home: those bars are gone, the rest stays', JSON.stringify(vis));
await br.close();
const ab = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const ac = await ab.newContext(devices['Pixel 7']); await ac.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, atok);
const q = await ac.newPage(); await q.goto(ADM + '/#/lobby'); await q.waitForSelector('[data-hscard]', { timeout: 20000 }).catch(() => {});
ok(await q.$$eval('[data-hsw]', s => s.length >= 19 && s.find(x => x.dataset.hsw === 'jackpots').getAttribute('aria-checked') === 'false'), 'admin card lists every section with its switch');
await q.evaluate(() => document.querySelector('[data-hscard]').scrollIntoView()); await q.screenshot({ path: '/tmp/out/hs-admin.png' });
await q.click('[data-hsall]'); await q.click('[data-hssave]'); await q.waitForTimeout(1200);
ok((await post('/api/play', { a: 'pub' })).home.hidden.length === 0, 'Show all + Save brings every section back');
await ab.close();
for (const s of ['home', 'ticker']) await adm('resetSection', { section: s });
const real = errs.filter(e => !/ResizeObserver loop/.test(e)); ok(!real.length, 'no page errors (WebKit ResizeObserver notice ignored)', real.join(' | '));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
