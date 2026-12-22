// r36.55 admin easier to use: grouped menu, "Find a setting", jump bar on long pages, Save buttons that stay in reach
// and light up after a change, banner pictures visible. Local dev servers; Chrome Pixel 7 + desktop emulation.
import { chromium, devices } from 'playwright-core';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async dev => { const ctx = await br.newContext(dev); await ctx.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, atok); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
const p = await page(devices['Pixel 7']);
await p.goto(ADM + '/#/lobby'); await p.waitForSelector('[data-footcard]', { timeout: 20000 }); await p.waitForTimeout(1200);
const nav = await p.evaluate(() => ({ groups: [...document.querySelectorAll('.side .navg')].map(x => x.textContent), links: document.querySelectorAll('.side a[href^="#/"]').length }));
ok(nav.groups.join() === 'Every day,Players,Casino,Promotions,System' && nav.links >= 20, 'menu grouped in 5 parts', JSON.stringify(nav));
const imgs = await p.$$eval('[data-bi] img', x => x.map(i => [i.naturalWidth, i.src]));
ok(imgs.length >= 1 && imgs.every(([w]) => w > 0), 'Banners: the pictures show (loaded from the casino)', JSON.stringify(imgs.slice(0, 2)));
const jb = await p.$$eval('.jumpbar button', x => x.map(b => b.textContent));
ok(jb.length >= 8 && jb.some(t => /Footer/.test(t)) && jb.some(t => /Banners/.test(t)), 'Lobby: "jump to" bar with the sections', jb.join(' | '));
await p.click('.jumpbar button:has-text("Footer")'); await p.waitForTimeout(1800);
const fTop = await p.$eval('[data-footcard]', e => Math.round(e.getBoundingClientRect().top));
ok(fTop >= 0 && fTop < 260, 'jump bar: tapping "Footer" brings the Footer card up', String(fTop));
const st = await p.evaluate(() => { const b = document.querySelector('[data-fsave]'); const r = b.closest('.stick'); return { stick: !!r, pos: r && getComputedStyle(r).position }; });
ok(st.stick && st.pos === 'sticky', 'Save footer stays in reach (sticky at the bottom while the card is on screen)', JSON.stringify(st));
await p.fill('[data-fcopy]', '© {year} Vegas Games test'); await p.waitForTimeout(200);
ok(await p.$eval('[data-fsave]', b => b.classList.contains('unsaved')), 'a change lights up the card\'s Save button');
await p.click('[data-fsave]'); await p.waitForTimeout(900);
ok(!(await p.$eval('[data-fsave]', b => b.classList.contains('unsaved'))), 'after Save the light goes off');
await post('/api/admin', { a: 'resetSection', section: 'footer' }, atok);
// find a setting
await p.click('.topbar [data-find]'); await p.fill('.find [data-q]', 'roata'); await p.waitForTimeout(200);
const res1 = await p.$$eval('.find-i b', x => x.map(b => b.textContent));
ok(res1.includes('Champion Wheel'), 'Find: Romanian words work ("roata" → Champion Wheel)', res1.join(' | '));
await p.fill('.find [data-q]', 'subsol'); await p.keyboard.press('Enter'); await p.waitForTimeout(1500);
ok(/#\/lobby/.test(p.url()) && await p.$eval('[data-footcard]', e => e.getBoundingClientRect().top < 300 && e.getBoundingClientRect().top > -10), 'Find: "subsol" opens the Footer card', p.url());
await p.click('.topbar [data-find]'); await p.fill('.find [data-q]', 'instant'); await p.keyboard.press('Enter'); await p.waitForTimeout(2500);
const ins = await p.evaluate(() => { const h = [...document.querySelectorAll('#c h2')].find(x => /Instant games/.test(x.textContent)); return h && Math.round(h.getBoundingClientRect().top); });
ok(/#\/tables\/settings/.test(p.url()) && ins != null && ins < 400, 'Find: "instant" opens Table games → Instant games', `${p.url()} ${ins}`);
await p.screenshot({ path: '/tmp/out/adm-find.png' });
await p.click('.topbar [data-find]'); await p.fill('.find [data-q]', 'zzzz'); await p.waitForTimeout(200);
ok(/Nothing found/.test(await p.$eval('.find-r', x => x.textContent)), 'Find: "Nothing found" when no match'); await p.keyboard.press('Escape');
ok(!(await p.$('.find-w')), 'Find: Escape closes it');
// other pages still fine
for (const h of ['#/dashboard', '#/games', '#/promos', '#/cashier', '#/settings', '#/players']) { await p.goto(ADM + '/' + h); await p.waitForTimeout(1500); }
ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, 'pages are not wider than the phone screen');
const d = await page({ viewport: { width: 1366, height: 900 } }); await d.goto(ADM + '/#/promos'); await d.waitForTimeout(2500);
ok(await d.isVisible('.side .side-search') && await d.$$eval('.jumpbar button', x => x.length) >= 4, 'desktop: search in the menu, jump bar on Promotions');
await p.goto(ADM + '/#/lobby'); await p.waitForSelector('[data-footcard]'); await p.waitForTimeout(800); await p.screenshot({ path: '/tmp/out/adm-lobby.png' });
await p.click('[data-menu2]'); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/out/adm-menu.png' });
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
