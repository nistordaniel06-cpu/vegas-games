// r36.11 European Roulette redesign: whole table upright, taps on numbers / edges / corners, racetrack announced bets,
// €100 and €500 chips, the wheel comes to the middle for the spin, the close view of the pocket, the result on the table.
// Chrome emulation (Pixel 7) on the dev server. Sound not listened to.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const { ANNOUNCED, neighbours, betInfo, WHEEL } = await import('../demo-app/js/tables/core.js');
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const cover = k => [...new Set(ANNOUNCED[k].bets.flatMap(b => betInfo(b).nums))].sort((a, b) => a - b).join(',');
ok(cover('voisins') === '0,2,3,4,7,12,15,18,19,21,22,25,26,28,29,32,35' && ANNOUNCED.voisins.bets.length === 9, 'Voisins du Zéro: 9 chips over the 17 numbers around 0');
ok(cover('tiers') === '5,8,10,11,13,16,23,24,27,30,33,36' && ANNOUNCED.tiers.bets.length === 6, 'Tiers du Cylindre: 6 splits over 12 numbers');
ok(cover('orph') === '1,6,9,14,17,20,31,34' && ANNOUNCED.orph.bets.length === 5, 'Orphelins: 5 chips over 8 numbers');
ok(cover('jeu0') === '0,3,12,15,26,32,35' && ANNOUNCED.jeu0.bets.length === 4, 'Jeu Zéro: 4 chips over 7 numbers');
ok(neighbours(0).join() === '3,26,0,32,15' && neighbours(26).join() === '35,3,26,0,32', 'neighbours follow the wheel order (n and 2 either side)');
const post = async (path, b) => (await (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json());
const u = 'r11' + Date.now() % 1e6; const tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await br.newContext({ ...devices['Pixel 7'] }); await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); }, tok);
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + '/#/table/roulette'); await p.waitForTimeout(2000);
ok(await p.locator('.rb [data-n]').count() === 37 && await p.locator('.rb [data-k]').count() === 12, 'one table: 0–36 and the 12 outside bets on screen at once');
ok(await p.locator('[data-chip]').count() === 6 && await p.locator('[data-chip="50000"]').count() === 1, 'six chips, up to €500');
const tapAt = async (n, fx, fy) => { const b = await p.locator(`.rb [data-n="${n}"]`).boundingBox(); await p.mouse.click(b.x + b.width * fx, b.y + b.height * fy); await p.waitForTimeout(80); };
const keys = () => p.evaluate(() => JSON.parse(sessionStorage.getItem('vg-rl-bets') || '[]').map(b => b.k));
await tapAt(17, .5, .5); await tapAt(5, .97, .5); await tapAt(8, .5, .03); await tapAt(11, .97, .97); await tapAt(1, .03, .5); await tapAt(4, .03, .97); await tapAt(2, .5, .03); await tapAt(1, .97, .03); await tapAt(1, .03, .03); await tapAt(0, .5, .5);
ok((await keys()).join(' ') === 'n:17 sp:5-6 sp:5-8 c:11 st:1 l:4 sp:0-2 tr:0-1-2 f4 n:0', 'middle / edge / corner taps: number, splits, corner, street, six line, 0-2, 0-1-2, 0-1-2-3, zero', (await keys()).join(' '));
ok(await p.locator('.rb-chips .bchip').count() === 10, 'a chip is drawn where each bet was placed');
await p.click('[data-v="race"]'); await p.click('[data-ann="voisins"]'); await p.waitForTimeout(150); await p.click('[data-nb="26"]'); await p.waitForTimeout(150);
let k = await keys(); ok(k.length === 24 && k.slice(10, 19).join() === ANNOUNCED.voisins.bets.join() && k.slice(19).join() === 'n:35,n:3,n:26,n:0,n:32', 'racetrack: Voisins (9 chips) and 26 with neighbours (5 chips)', k.slice(10).join());
await p.click('[data-undo]'); ok((await keys()).length === 19, 'Undo takes back the whole neighbours bet at once');
await p.click('[data-v="table"]');
await p.click('[data-chip="50000"]'); await p.click('[data-k="black"]');
ok((await keys()).length === 19, 'a €500 chip over the €500 table limit is refused');
await p.click('[data-chip="500"]');
await p.click('[data-spin]'); await p.waitForTimeout(900);
ok(await p.evaluate(() => getComputedStyle(document.querySelector('.rl-wbox')).opacity > .9 && /rotateX|matrix3d/.test(getComputedStyle(document.querySelector('.rl-wbox .rl-wheel')).transform + 'matrix3d')), 'Spin: the tilted wheel comes to the middle of the table');
let zoomSeen = null; for (let i = 0; i < 90 && !zoomSeen; i++) { await p.waitForTimeout(100); zoomSeen = await p.evaluate(() => document.querySelector('.rl').classList.contains('zoom') ? [...document.querySelectorAll('.rl-zoom span')].map(s => +s.textContent) : null); }
await p.waitForSelector('.rl.res', { timeout: 8000 });
const n = +(await p.textContent('.rl-ball')); const i = WHEEL.indexOf(n);
ok(zoomSeen && zoomSeen.join() === [WHEEL[(i + 36) % 37], n, WHEEL[(i + 1) % 37]].join(), `the close view shows the pocket ${n} between its wheel neighbours`, JSON.stringify(zoomSeen));
ok(await p.locator(`.rb [data-n="${n}"].hit`).count() === 1 && await p.evaluate(() => getComputedStyle(document.querySelector('.rl-wbox')).opacity < .1), 'after the spin the wheel leaves and the winning number is lit on the table');
await p.click('[data-again]'); ok(await p.locator('.rb .hit').count() === 0 && (await keys()).length === 19, 'New bet: the table is clear of the result, the chips stay for the next spin');
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
