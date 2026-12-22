// r36.42 seasonal themes (Christmas, Easter) switched on from the admin. Off by default = nothing changes.
// Chrome Pixel 7 emulation on the local dev servers; admin e2eowner (tests/mkadmin.mjs first).
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok);
await adm('resetSection', { section: 'season' });
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async (dev = devices['Pixel 7']) => { const ctx = await br.newContext(dev); await ctx.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
const look = p => p.evaluate(() => ({ cls: document.querySelector('.app').className, fx: !!document.querySelector('.season-fx'), bg: getComputedStyle(document.querySelector('.app'), '::before').backgroundImage, slide: document.querySelector('.hero-track .slide')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 30) }));
ok((await post('/api/play', { a: 'pub' })).season === 'none', 'off by default');
let p = await page(); await p.goto(BASE + '/#/'); await p.waitForSelector('.hero-track .slide'); await p.waitForTimeout(800);
let L = await look(p);
ok(!/season-/.test(L.cls) && !L.fx && /hall-m/.test(L.bg), 'off: the casino looks as always', JSON.stringify(L));
ok(!!(await adm('saveSettings', { section: 'season', value: 'halloween' })).settings && (await post('/api/play', { a: 'pub' })).season === 'none', 'an unknown theme is stored as Off');
for (const [k, word] of [['christmas', 'CHRISTMAS'], ['easter', 'EASTER']]) {
  await adm('saveSettings', { section: 'season', value: k });
  p = await page(); await p.goto(BASE + '/#/'); await p.waitForSelector('.hero-track .slide'); await p.waitForTimeout(1500);
  L = await look(p);
  ok(L.cls.includes('season-' + k) && L.fx && L.bg.includes(`/seasons/${k}/hall-m`) && L.slide.includes(word), `${k}: backdrop, garland and greeting slide first`, JSON.stringify(L));
  const imgs = await p.evaluate(k => Promise.all([`/assets/seasons/${k}/garland.webp`, `/assets/seasons/${k}/hero.webp`, `/assets/seasons/${k}/hall-d.webp`].map(u => fetch(u).then(r => r.status))), k);
  ok(imgs.every(s => s === 200), `${k}: art files served`, imgs.join());
  await p.screenshot({ path: `/tmp/out/season-${k}.png` });
  await p.goto(BASE + '/#/slots'); await p.waitForTimeout(800); await p.screenshot({ path: `/tmp/out/season-${k}-slots.png` });
  ok((await look(p)).fx, `${k}: also on the other lobby pages`);
  await p.goto(BASE + '/#/game/shining-vegas-10?demo'); await p.waitForTimeout(2500);
  ok(!(await look(p)).fx, `${k}: nothing over a game`);
  const d = await page({ viewport: { width: 1400, height: 900 } }); await d.goto(BASE + '/#/'); await d.waitForTimeout(1500);
  ok((await look(d)).bg.includes(`/seasons/${k}/hall-d`), `${k}: desktop backdrop`); await d.screenshot({ path: `/tmp/out/season-${k}-desk.png` });
}
const rm = await br.newContext({ ...devices['Pixel 7'], reducedMotion: 'reduce' }); const r = await rm.newPage(); await r.goto(BASE + '/#/'); await r.waitForTimeout(1200);
ok(await r.evaluate(() => getComputedStyle(document.querySelector('.season-fall')).display === 'none'), 'reduced motion: no falling snow or petals');
const ac = await br.newContext(devices['Pixel 7']); await ac.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, atok);
const q = await ac.newPage(); await q.goto(ADM + '/#/lobby'); await q.waitForSelector('[data-seacard]', { timeout: 20000 }).catch(() => {});
await q.check('[data-seacard] input[value=christmas]'); await q.click('[data-seasave]'); await q.waitForTimeout(1200);
ok((await post('/api/play', { a: 'pub' })).season === 'christmas', 'admin: Seasonal theme card saves the choice');
await q.evaluate(() => document.querySelector('[data-seacard]').scrollIntoView()); await q.screenshot({ path: '/tmp/out/season-admin.png' });
await q.check('[data-seacard] input[value=none]'); await q.click('[data-seasave]'); await q.waitForTimeout(1200);
ok((await post('/api/play', { a: 'pub' })).season === 'none', 'admin: Off switches it back');
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
