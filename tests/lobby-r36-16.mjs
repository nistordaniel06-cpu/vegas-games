// r36.16 lobby: Slots and Casino apart. Bottom tabs Home · Slots · Casino · Jackpots · Menu; the Casino page holds the
// table games and the live tables; the Slots page has ONE row of categories, a section per category on "All"
// (each with See all), and the other filters in a Filters sheet. Chrome emulation (Pixel 7) on the dev server.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs'; import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8765', OUT = process.argv[3] || '/tmp/r3616'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async b => (await (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json());
const u = 'l' + Date.now() % 1e6; const tok = (await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const { defaultBrowserType, ...dev } = devices['Pixel 7'];
const ctx = await br.newContext(dev); const errs = [];
await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + '/#/'); await p.waitForSelector('[data-tabs] a'); await p.waitForTimeout(800);
const tabs = await p.$$eval('[data-tabs] a', a => a.map(x => x.getAttribute('href')));
ok(tabs.join(' ') === '#/ #/slots #/casino #/jackpots #/menu', 'bottom tabs: Home · Slots · Casino · Jackpots · Menu', tabs.join(' '));
ok(await p.locator('.quick a[href="#/wheel"]').count() === 1, 'the Champion Wheel stays on Home');
ok(await p.locator('.tgsec a[href="#/casino"]').count() === 1, 'Home table games link to the Casino page');
// Casino page
await p.click('[data-tabs] a[href="#/casino"]'); await p.waitForSelector('#cs-tables'); await p.waitForTimeout(600);
ok(await p.locator('[data-tabs] a[href="#/casino"][aria-current="page"]').count() === 1, 'Casino tab lit on the Casino page');
ok(await p.locator('#cs-tables .tg-card').count() === 3 && await p.locator('#cs-live .cs-lg').count() === 5, 'Casino page: roulette, blackjack, poker + 5 live games');
ok(await p.locator('.grid .tile, [data-grid]').count() === 0, 'no slots on the Casino page');
await p.screenshot({ path: OUT + '/casino.png', fullPage: true });
await p.click('[data-jump="cs-live"]'); await p.waitForTimeout(900);
ok((await p.evaluate(() => location.hash)) === '#/casino' && await p.evaluate(() => Math.abs(document.getElementById('cs-live').getBoundingClientRect().top - 80) < 30), 'Casino tabs scroll to their section without leaving the page');
await p.click('#cs-live a[href="#/table/live?g=roulette"]'); await p.waitForSelector('.lc', { timeout: 15000 }); await p.waitForTimeout(800);
const kinds = await p.$$eval('.lc', l => [...new Set(l.filter(x => x.offsetParent).map(x => x.dataset.g))]);
ok(kinds.join() === 'roulette', 'Live roulette opens the live lobby with roulette tables only', kinds.join());
// Slots page
await p.goto(BASE + '/#/slots'); await p.waitForSelector('.sl-cats'); await p.waitForTimeout(600);
ok(await p.locator('.sl-cats').count() === 1 && await p.locator('[data-vol], [data-studio], [data-sort]').count() === 0, 'Slots: one row of categories, no volatility / sort / studio rows');
const secs = await p.$$eval('[data-sec]', s => s.map(x => x.dataset.sec));
ok(['popular', 'new', 'fruit', 'jackpot', 'bonus', 'buy', 'hold', 'tumble', 'all'].every(x => secs.includes(x)), 'All: a section per category (Popular, New, Classic Fruits, Jackpot, Bonus Games, Bonus Buy, Hold & Spin, Tumbles & Ways) + all slots', secs.join());
const shown = await p.$$eval('[data-sec="all"] .tile', t => t.length), total = 119;   // r36.24: + Burning Vegas 20, 40, 100; r36.25: + Shining Vegas 10; r36.78: + Vegas Golden Bells 40
ok(shown === total, `All slots grid lists every slot (${shown})`);
await p.screenshot({ path: OUT + '/slots-all.png' });
await p.click('[data-sec="fruit"] .sl-see'); await p.waitForTimeout(400);
const nf = await p.$$eval('.grid .tile', t => t.length);
ok(await p.locator('.sl-cats [data-cat="fruit"][aria-selected="true"]').count() === 1 && nf >= 10 && (await p.textContent('[data-count]')).includes('Classic Fruits'), `See all: Classic Fruits grid (${nf} slots)`);
ok(await p.locator('.grid .tile').evaluateAll(t => t.some(x => /burning|hot/i.test(x.textContent))), 'Burning Vegas is among the classic fruits');
await p.screenshot({ path: OUT + '/slots-fruit.png' });
// Filters sheet
await p.click('[data-filters]'); await p.waitForSelector('.sl-fs');
await p.click('.sl-fs [data-fvol="high"]'); await p.waitForTimeout(200);
const showTxt = await p.textContent('[data-fshow]');
await p.click('[data-fshow]'); await p.waitForTimeout(300);
const nh = await p.$$eval('.grid .tile', t => t.length);
ok(+showTxt.match(/\d+/)[0] === nh && await p.locator('[data-fn]:not([hidden])').count() === 1 && (await p.textContent('.sl-active')).includes('High volatility'), `Filters sheet: High volatility → ${nh} slots, badge and removable chip`, showTxt);
await p.click('.sl-active [data-off="vol"]'); await p.waitForTimeout(300);
ok(await p.locator('[data-fn][hidden]').count() === 1 && await p.$$eval('.grid .tile', t => t.length) === nf, 'removing the chip clears the filter');
// old links keep working
await p.goto(BASE + '/#/slots?cat=classic'); await p.waitForTimeout(500);
ok(await p.locator('.sl-cats [data-cat="fruit"][aria-selected="true"]').count() === 1, 'old link ?cat=classic → Classic Fruits');
await p.goto(BASE + '/#/slots?col=buy'); await p.waitForTimeout(500);
ok(await p.locator('.sl-cats [data-cat="buy"][aria-selected="true"]').count() === 1, 'old link ?col=buy → Bonus Buy');
await p.goto(BASE + '/#/slots?cat=crown'); await p.waitForTimeout(500);
ok((await p.textContent('.sl-active')).includes('Crown') && await p.$$eval('.grid .tile', t => t.length) > 0, 'home shortcut Crown → a removable symbol filter');
await p.goto(BASE + '/#/slots'); await p.waitForSelector('#sq'); await p.fill('#sq', 'burning'); await p.waitForTimeout(400);
ok(await p.$$eval('.grid .tile', t => t.length) === 4, 'search finds the 4 Burning Vegas games (5, 20, 40, 100)');
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
