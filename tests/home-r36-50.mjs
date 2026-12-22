// r36.50 Home: shortcut icons in one style, Game of the month, live tables with real data, no duplicate rows,
// rows with fewer than 3 games hidden, game counts on the rows, Top 10 label not under the info button.
// Chrome Pixel 7 / Galaxy S8 emulation on the local dev servers; admin e2eowner (tests/mkadmin.mjs first).
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok);
for (const s of ['gotm', 'home']) await adm('resetSection', { section: s });
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async (dev = devices['Pixel 7']) => { const ctx = await br.newContext(dev); await ctx.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }); const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message)); return p; };
let p = await page(); await p.goto(BASE + '/#/'); await p.waitForTimeout(3500);
const h = await p.evaluate(() => ({
  icons: [...document.querySelectorAll('.quick.qimg img')].map(i => i.getAttribute('src').split('/').pop()),
  most: !!document.querySelector('[data-mostrow]'), gotm: !!document.querySelector('[data-hs=gotm]'),
  rows: [...document.querySelectorAll('[data-hs=collections],[data-hs=new],[data-hs=jpslots]')].map(s => s.querySelectorAll('.rail .tile').length),
  counts: [...document.querySelectorAll('.sec-h a')].map(a => a.textContent).filter(t => /\(\d+\)/.test(t)).length,
  appTitle: document.querySelector('[data-appcard=home] b')?.textContent || '', appInst: !!document.querySelector('[data-appcard=home] [data-appinst]') }));
ok(h.icons.length === 8 && h.icons.slice(5).every(x => x.startsWith('q-')) && h.icons.slice(0, 5).every(x => x.startsWith('cat-')), 'shortcuts: all 8 icons in the burgundy-tile style (3 new from Canva)', h.icons.join());
ok(!h.most, '"Most played this week" removed (same ranking as "Popular slots")');
ok(h.rows.every(n => n >= 3), 'every game row on Home has 3 games or more', h.rows.join());
ok(h.counts >= 4, 'rows show how many games "View all" opens', String(h.counts));
ok(h.appTitle === '' && !h.appInst, 'r36.63: signed out, Home shows no notifications card (it is for signed-in players)', h.appTitle);
ok(!h.gotm, 'no Game of the month until the owner picks one');
await p.waitForSelector('[data-livehome]:not([hidden])', { timeout: 15000 }).catch(() => {});
const lv = await post('/api/table', { a: 'liveHome' });
const lh = await p.evaluate(() => ({ cards: document.querySelectorAll('[data-livehome] .lh').length, seats: [...document.querySelectorAll('[data-livehome] .lh-f')].map(x => x.textContent.trim()).slice(0, 3) }));
ok(Array.isArray(lv.tables) && lh.cards === Math.min(8, lv.tables.length) + Math.min(3, lv.poker.length) && lh.cards > 0, 'live tables on Home from the server, no sign-in (seats/players and limits)', JSON.stringify({ api: lv.tables.length + '+' + lv.poker.length, lh }));
ok(lv.tables.every(t => typeof t.players === 'number' && t.min > 0 && Array.isArray(t.last)), 'live data: real players count, limits and last results per table');
const t10 = await p.evaluate(() => { const t = document.querySelector('.top10 .tile'); if (!t) return null; const b = t.querySelector('.badge')?.getBoundingClientRect(), i = t.querySelector('.tinfo')?.getBoundingClientRect(); return b && i ? { overlap: !(b.right <= i.left || i.right <= b.left || b.bottom <= i.top || i.bottom <= b.top) } : { overlap: false }; });
ok(t10 && !t10.overlap, 'Top 10: the HOT/NEW label is not under the info button', JSON.stringify(t10));
await p.evaluate(() => document.querySelector('[data-livehome]')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(500); await p.screenshot({ path: '/tmp/out/h50-live.png' });
await adm('saveSettings', { section: 'gotm', value: { id: 'burning-vegas-100', note: 'New this month: 100 lines of fire' } });
ok(!!(await adm('saveSettings', { section: 'gotm', value: { id: 'nope' } })).error, 'admin: an unknown slot is refused');
p = await page(); await p.goto(BASE + '/#/'); await p.waitForTimeout(3000);
const gm = await p.evaluate(() => ({ t: document.querySelector('[data-hs=gotm]')?.textContent.replace(/\s+/g, ' ').trim(), href: document.querySelector('.gotm-in')?.getAttribute('href') }));
ok(/Game of the month/.test(gm.t || '') && /Burning Vegas 100/.test(gm.t) && /100 lines of fire/.test(gm.t) && gm.href === '#/game/burning-vegas-100', 'Home: Game of the month card with the chosen slot and line', JSON.stringify(gm));
await p.evaluate(() => document.querySelector('[data-hs=gotm]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/out/h50-gotm.png' });
await p.evaluate(() => scrollTo(0, 0)); await p.evaluate(() => document.querySelector('[data-hs=shortcuts]').scrollIntoView({ block: 'center' })); await p.waitForTimeout(400); await p.screenshot({ path: '/tmp/out/h50-icons.png' });
const s8 = await page(devices['Galaxy S8']); await s8.goto(BASE + '/#/'); await s8.waitForTimeout(3000);
ok(await s8.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Galaxy S8: Home is not wider than the screen');
const ab = await br.newContext(devices['Pixel 7']); await ab.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, atok);
const q = await ab.newPage(); await q.goto(ADM + '/#/lobby'); await q.waitForSelector('[data-gotmcard]', { timeout: 20000 }).catch(() => {});
ok(await q.$eval('[data-gotm]', s => s.value === 'burning-vegas-100' && s.options.length > 30).catch(() => false) && await q.$$eval('[data-hsw]', s => s.some(x => x.dataset.hsw === 'gotm') && s.some(x => x.dataset.hsw === 'live')), 'admin: Game of the month card; both new sections can be switched off');
await q.selectOption('[data-gotm]', ''); await q.click('[data-gotmsave]'); await q.waitForTimeout(1200);
ok((await post('/api/play', { a: 'pub' })).gotm === null, 'admin: None removes the card');
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
