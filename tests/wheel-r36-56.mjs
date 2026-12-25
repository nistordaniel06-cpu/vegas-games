// r36.56: Slots categories + quick filters in one row; "Champion Wheel" card on Home; Canva rim, crown pointer and the
// logo in the wheel's hub; Gold Drop new background, pegs, boxes and logo; Rocket Rush explosion + logo. Chrome Pixel 7.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, b, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(b) })).json();
const u = 'wt' + (Date.now() % 1e6), R = await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' });
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const ctx = await br.newContext(devices['Pixel 7']); const errs = [];
await ctx.addInitScript(([t, a]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, account: a, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, [R.token, R.account]);
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + '/#/slots'); await p.waitForTimeout(2500);
const sl = await p.evaluate(() => ({ rows: document.querySelectorAll('.sl-cats').length, quick: document.querySelectorAll('.sl-quick').length, qf: document.querySelectorAll('.sl-cats [data-qf]').length, cats: document.querySelectorAll('.sl-cats [data-cat]').length }));
ok(sl.rows === 1 && sl.quick === 0 && sl.qf === 6 && sl.cats >= 5, 'Slots: one row with the categories and the 6 quick filters', JSON.stringify(sl));
await p.keyboard.press('Escape'); await p.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.remove())); await p.click('.sl-cats [data-qf="lines:5"]'); await p.waitForTimeout(400);
ok(await p.$eval('.sl-cats [data-qf="lines:5"]', b => b.getAttribute('aria-pressed')) === 'true', 'Slots: a quick filter in the row still works');
await p.goto(BASE + '/#/'); await p.waitForTimeout(3000);
const wc = await p.evaluate(() => { const a = document.querySelector('[data-hs=wheelcard] .whc'); return a && { href: a.getAttribute('href'), t: a.textContent.replace(/\s+/g, ' ').trim(), logo: a.querySelector('img')?.naturalWidth || 0 }; });
ok(wc && wc.href === '#/wheel' && /CHAMPION WHEEL/.test(wc.t) && /ready|Next free spin/.test(wc.t) && wc.logo > 0, 'Home: Champion Wheel card with the logo and the spin status', JSON.stringify(wc));
await p.goto(BASE + '/#/wheel'); await p.waitForTimeout(2500);
const wh = await p.evaluate(() => ({ rim: document.querySelector('.wrim')?.naturalWidth, ptr: document.querySelector('.wptr')?.naturalWidth, logo: document.querySelector('.hub2 img')?.naturalWidth, segs: document.querySelectorAll('[data-wheel] path').length, wider: document.documentElement.scrollWidth - innerWidth }));
ok(wh.rim > 0 && wh.ptr > 0 && wh.logo > 0 && wh.segs >= 6 && wh.wider <= 0, 'Wheel: Canva rim, crown pointer, logo in the hub, prizes from the admin', JSON.stringify(wh));
await p.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.remove())); await p.click('.spinnow'); await p.waitForTimeout(7000);
ok(!errs.length, 'Wheel: a spin works with the new wheel', errs.join(' | '));
for (const f of ['plinko-bg2', 'peg', 'box0', 'box4', 'boom']) { const r = await fetch(BASE + `/assets/instant/${f}.webp`); ok(r.ok, `asset ${f}.webp`); }
await p.goto(BASE + '/#/instant/plinko'); await p.waitForTimeout(1500); await p.evaluate(() => document.querySelectorAll('.modal').forEach(m => m.remove())); await p.click('[data-go]'); await p.waitForTimeout(4000);
ok(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight) <= 0, 'Gold Drop: still on one screen');
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
