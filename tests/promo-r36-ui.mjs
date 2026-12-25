// r36 promotions in the browser (Chrome emulation, Pixel 7 + desktop admin): Promotions page with a live tournament and
// Daily Drops, the game card before a game (#/about/<id>), the lobby rows and search suggestions, the admin page.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs'; import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8765', ADM = 'http://localhost:8766', OUT = process.argv[3] || '/tmp/r36promo'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
await post('/api/admin', { a: 'saveSettings', section: 'events', value: [{ id: 'uicup', name: 'Sevens Cup', kind: 'slots', metric: 'mult', games: ['blazing-sevens', 'super-hot-20'], start: Date.now() - 1000, end: Date.now() + 2 * 864e5, prizes: '100, 50, 25' },
  { id: 'uilive', name: 'Live Weekend', kind: 'tables', metric: 'net', games: ['roulette', 'baccarat'], start: Date.now() + 864e5, end: Date.now() + 3 * 864e5, prizes: '50' }] }, at);
await post('/api/admin', { a: 'saveSettings', section: 'drops', value: { on: true, games: ['blazing-sevens', 'lucky-lemons', 'super-hot-20'], pool: 200, chance: 150, prizes: '0.5,1,2,5,10,25' } }, at);
await new Promise(z => setTimeout(z, 16000));
const u = 'pu' + Date.now() % 1e6, tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const ctx = await br.newContext(devices['Pixel 7']); await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + '/#/'); await p.waitForSelector('[data-promorows] .pv-hero', { timeout: 15000 }).catch(() => {}); await p.waitForTimeout(600);
ok(await p.locator('[data-promorows] .pv-hero').count() === 1 && await p.locator('[data-promorows] .pv-chip').count() === 3, 'lobby: Promotions card (r36.62: tournaments, Daily Drops, wheel & missions)');
ok(await p.locator('[data-dropsrow] .tile').count() === 3, 'lobby: Daily Drops row with the 3 slots');
await p.locator('[data-promorows]').scrollIntoViewIfNeeded(); await p.screenshot({ path: OUT + '/lobby-rows.png' });
await p.fill('#lsq', 'sev'); await p.waitForTimeout(300);
ok(await p.locator('.sugg a').count() >= 1, 'search: suggestions while typing', String(await p.locator('.sugg a').count()));
await p.screenshot({ path: OUT + '/search.png' });
ok(await p.locator('.tile .tinfo').count() > 5, 'tiles have an info button');
await p.goto(BASE + '/#/about/blazing-sevens'); await p.waitForSelector('.gi'); await p.waitForTimeout(800);
ok((await p.textContent('.gi')).includes('Volatility') && await p.locator('.gi-btns a').count() === 2, 'game card: facts and Play demo / Play for real');
ok((await p.textContent('.gi')).includes('Daily Drops') && (await p.textContent('.gi')).includes('Sevens Cup'), 'game card: shows the promotions this game is in');
await p.screenshot({ path: OUT + '/about.png' });
await p.goto(BASE + '/#/about/desert-scroll'); await p.waitForSelector('.gi'); await p.waitForTimeout(500);
ok((await p.textContent('.gi')).includes('Retrigger') && (await p.textContent('.gi')).includes('5,000×'), 'game card: features and the win cap',   // r36.9: Ante Bet removed
   (await p.textContent('.gi-facts')).slice(0, 200));
await p.screenshot({ path: OUT + '/about-desert.png' });
await p.goto(BASE + '/#/promotions'); await p.waitForSelector('.pr-ev'); await p.waitForTimeout(1200);
ok(await p.locator('.pr-ev').count() === 2 && await p.locator('.pr-drops').count() === 1, 'promotions page: drops + live + upcoming');
ok(/Ends in \d\d:\d\d:\d\d/.test(await p.textContent('[data-ev=uicup] .pr-t')), 'promotions: countdown', await p.textContent('[data-ev=uicup] .pr-t'));
await p.screenshot({ path: OUT + '/promotions.png', fullPage: true });
await p.goto(BASE + '/#/wheel'); await p.waitForSelector('.wx', { timeout: 8000 }).catch(() => {});
ok(/Extra spin: 0\/100/.test(await p.textContent('.wx').catch(() => '')), 'wheel page: extra spin progress', await p.textContent('.wx').catch(() => 'none'));
// admin page
const ac = await br.newContext({ viewport: { width: 1280, height: 900 } }); await ac.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, at);
const a = await ac.newPage(); a.on('pageerror', e => errs.push('admin: ' + e.message));
await a.goto(ADM + '/#/events'); await a.waitForSelector('[data-ev]', { timeout: 15000 }).catch(() => {}); await a.waitForTimeout(500);
ok(await a.locator('[data-ev]').count() === 2 && await a.locator('[data-dgames] input:checked').count() === 3, 'admin: tournaments and drops are listed');
await a.screenshot({ path: OUT + '/admin.png', fullPage: true });
ok(!errs.length, 'no page errors', errs.join(' | '));
await post('/api/admin', { a: 'saveSettings', section: 'events', value: [] }, at);
await post('/api/admin', { a: 'saveSettings', section: 'drops', value: { on: false, games: [], pool: 200, chance: 150, prizes: '0.5,1,2,5,10,25' } }, at);
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
