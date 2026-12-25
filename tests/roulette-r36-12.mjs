// r36.12 European Roulette on a computer: the table lies flat (wheel on top, racetrack on the left, 0 on the left of three
// rows), clicks on numbers / edges / corners, the wheel grows into the middle for the spin; phones keep the upright table.
// Live table: the other players sit at the table (avatar, name, stake, win) and their chips show on the table in their colour.
// Chrome emulation (desktop 1366×768 and 1920×1080, Pixel 7) on the dev server. Sound not listened to.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs'; import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8765', OUT = process.argv[3] || '/tmp/r3612'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async b => (await (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })).json());
const reg = async u => (await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const errs = [];
async function open(opts, tok, name) {
  const ctx = await br.newContext(opts); await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); return p;
}
const tag = Date.now() % 1e6, tA = await reg('wa' + tag), tB = await reg('wb' + tag);
const D = await open({ viewport: { width: 1366, height: 768 } }, tA, 'desktop');
await D.goto(BASE + '/#/table/roulette'); await D.waitForSelector('.rl2 .rb'); await D.waitForTimeout(1200);
ok(await D.locator('.rl2.wide').count() === 1, 'computer: the wide (flat table) layout is on');
const box = async s => D.locator(s).first().boundingBox();
const [b0, b1, b2, b3, b4, bRace, bBoard, bWheel] = await Promise.all(['.rb [data-n="0"]', '.rb [data-n="1"]', '.rb [data-n="2"]', '.rb [data-n="3"]', '.rb [data-n="4"]', '.rl-race', '.rb', '.rl-wheel'].map(box));
ok(b0.x + b0.width <= b1.x + 1 && b3.y < b2.y && b2.y < b1.y && b4.x > b1.x && Math.abs(b4.y - b1.y) < 2, 'flat table: 0 on the left, 3 above 2 above 1, 4 to the right of 1');
ok(bRace && bRace.width > 100 && bRace.x + bRace.width <= bBoard.x + 2 && await D.locator('.rl-seg').isHidden(), 'racetrack always on screen at the left of the table (no Table/Racetrack switch)');
ok(bWheel && bWheel.y + bWheel.height / 2 < bBoard.y, 'the wheel waits on top of the table');
const [dz, de] = await Promise.all(['.rb [data-k="d:1"]', '.rb [data-k="red"]'].map(box));
ok(dz.y > b1.y + b1.height - 2 && de.y > dz.y && (await box('.rb [data-k="col:3"]')).x > (await box('.rb [data-n="36"]')).x, 'dozens under the numbers, even-money bets under the dozens, 2:1 on the right');
const tapAt = async (n, fx, fy) => { const b = await box(`.rb [data-n="${n}"]`); await D.mouse.click(b.x + b.width * fx, b.y + b.height * fy); await D.waitForTimeout(80); };
const keys = () => D.evaluate(() => JSON.parse(sessionStorage.getItem('vg-rl-bets') || '[]').map(b => b.k));
await D.click('[data-chip="100"]');
await tapAt(17, .5, .5); await tapAt(5, .5, .03); await tapAt(5, .97, .5); await tapAt(11, .97, .03); await tapAt(1, .5, .97); await tapAt(4, .97, .97); await tapAt(2, .03, .5); await tapAt(1, .03, .03); await tapAt(1, .03, .97); await tapAt(0, .5, .5);
ok((await keys()).join(' ') === 'n:17 sp:5-6 sp:5-8 c:11 st:1 l:4 sp:0-2 tr:0-1-2 f4 n:0', 'clicks on middle / edge / corner: number, splits, corner, street, six line, 0-2, 0-1-2, 0-1-2-3, zero', (await keys()).join(' '));
const chipAt = async k => { const c = await D.locator(`.bchip[data-bk="${k}"]`).boundingBox(); return c && [c.x + c.width / 2, c.y + c.height / 2]; };
const st = await chipAt('st:1'), sp = await chipAt('sp:5-6'), cn = await chipAt('c:11');
const b5 = await box('.rb [data-n="5"]'), b11 = await box('.rb [data-n="11"]');
ok(await D.locator('.rb-chips .bchip').count() === 10 && Math.abs(st[1] - (b1.y + b1.height)) < 14 && Math.abs(sp[1] - b5.y) < 14 && Math.abs(cn[0] - (b11.x + b11.width)) < 14 && Math.abs(cn[1] - b11.y) < 14,
  'chips sit on the line they bet: street on the bottom edge, split on the top edge, corner on the corner', JSON.stringify({ st, b1, sp, cn }));
await D.click('[data-ann="voisins"]'); await D.waitForTimeout(150);
ok((await keys()).length === 19, 'racetrack works on the computer too (Voisins: 9 more chips)');
await D.click('[data-undo]'); await D.waitForTimeout(100);
await D.screenshot({ path: OUT + '/desk-bets.png' });
await D.click('[data-spin]'); await D.waitForTimeout(1300);
const w2 = await box('.rl-wheel'), H = 768;
ok(w2.width > bWheel.width * 1.4 && Math.abs((w2.y + w2.height / 2) - (bBoard.y + bBoard.height / 2)) < H * .2, 'Spin: the wheel grows into the middle of the table', JSON.stringify([bWheel, w2]));
await D.screenshot({ path: OUT + '/desk-spin.png' });
// r36.13: the 3D turret: height layers inside the tilted wheel, turning with it
// (r36.15: drawn with 2D transforms so iPhone Safari shows the same; see roulette-r36-15.mjs)
const tz = await D.evaluate(() => { const t = document.querySelector('.rl-tur'), ls = [...t.querySelectorAll('i')]; return { n: ls.length, rot: t.style.getPropertyValue('--rot'), zmax: Math.max(...ls.map(l => +l.style.getPropertyValue('--z'))) }; });
await D.waitForTimeout(300); const rot2 = await D.evaluate(() => document.querySelector('.rl-tur').style.getPropertyValue('--rot'));
ok(tz.n >= 20 && tz.zmax >= 30 && tz.rot !== rot2, '3D turret: layered in height on the tilted wheel and turning with it', JSON.stringify({ ...tz, rot2 }));
await D.waitForSelector('.rl2.res', { timeout: 15000 }); await D.waitForTimeout(900);
const hit = await D.evaluate(() => +document.querySelector('.rb [data-n].hit')?.dataset.n);
const hb = await box(`.rb [data-n="${hit}"]`), rc = await box('.rl-resc'), w3 = await box('.rl-wheel');
const over = (a, b) => !(a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y);
ok(Number.isInteger(hit) && rc && !over(rc, hb) && !over(rc, bBoard), 'result: winning number lit, the result card sits on top and covers no part of the table', JSON.stringify({ hit, rc }));
ok(Math.abs(w3.width - bWheel.width) < 4, 'after the spin the wheel goes back on top');
await D.screenshot({ path: OUT + '/desk-result.png' });
// r36.14: one wallet — back in the lobby, the app header shows the same balance as the table (the account)
const tbal = await D.evaluate(() => document.querySelector('[data-bal]').textContent);
await D.click('[data-back]'); await D.waitForTimeout(1800);
const hbal = await D.evaluate(() => document.querySelector('[data-topbal]')?.textContent);
const num = x => Number(String(x).replace(/[^0-9.,]/g, '').replace(/,(?=\d{3})/g, '').replace(',', '.'));
ok(hbal && num(hbal) === num(tbal), 'one wallet: the lobby header shows the same balance as the roulette table', `${tbal} / ${hbal}`);
await D.goto(BASE + '/#/table/roulette'); await D.waitForSelector('.rl2 .rb'); await D.waitForTimeout(1000);
// big screen
await D.setViewportSize({ width: 1920, height: 1080 }); await D.waitForTimeout(500);
const bb = await box('.rb'), bar = await box('.rl-bar'), race2 = await box('.rl-race');
ok(bb.width > 1100 && bar.y >= bb.y + bb.height - 2 && bar.y - (bb.y + bb.height) < 60 && race2.height > 300, '1920×1080: big table, chips right under it, racetrack tall', JSON.stringify({ bb, bar }));
await D.screenshot({ path: OUT + '/desk-1920.png' });
// phone keeps the upright table
const P = await open({ ...devices['Pixel 7'] }, tB, 'phone');
await P.goto(BASE + '/#/table/roulette'); await P.waitForSelector('.rl2 .rb'); await P.waitForTimeout(800);
const p1 = await P.locator('.rb [data-n="1"]').boundingBox(), p4 = await P.locator('.rb [data-n="4"]').boundingBox();
ok(await P.locator('.rl2.wide').count() === 0 && p4.y > p1.y && await P.locator('.rl-seg').isVisible(), 'phone: the upright table and the Table/Racetrack switch as before');
// ---- live table: the other players
await D.setViewportSize({ width: 1366, height: 768 });
await D.goto(BASE + '/#/table/roulette?live=rl3'); await P.goto(BASE + '/#/table/roulette?live=rl3');
await D.waitForSelector('.lv-bar'); await P.waitForSelector('.lv-bar');
const betPhase = async pg => pg.waitForFunction(() => document.querySelector('[data-lvt]')?.dataset.ph === 'bet' && parseInt(document.querySelector('[data-spin]')?.textContent) >= 6, null, { timeout: 40000 });
await betPhase(P); await P.click('[data-chip="500"]'); await P.click('.rb [data-k="red"]'); await P.click('.rb [data-k="black"]'); await P.click('.rb [data-n="17"]');
await D.waitForTimeout(2200);
const seats = await D.locator('.rl-seats .lp').count(), oth = await D.locator('.rb-chips .ochip').count();
ok(seats >= 2 && await D.locator('.rl-seats .lp.me').count() === 1 && await D.locator('.rl-seats .lp:not(.me)').count() >= 1, 'live: you and the other player sit at the table with avatar and name', String(seats));
ok(oth === 3, 'live: the other player\'s 3 chips show on your table in their colour', String(oth));
const oc = await D.locator('.rb-chips .ochip').first().evaluate(e => getComputedStyle(e).getPropertyValue('--pc')), sc = await D.locator(`.rl-seats .lp[title="wb${tag}"]`).first().evaluate(e => getComputedStyle(e).getPropertyValue('--pc'));
ok(oc && oc.trim() === sc.trim(), 'the chip colour matches the player\'s seat', oc + ' / ' + sc);
ok(await P.locator('.lv-pl .lp').count() >= 2 && await P.locator('.lv-pl .lp .av').count() >= 2, 'phone: players strip with avatars');
await D.screenshot({ path: OUT + '/live-bets.png' }); await P.screenshot({ path: OUT + '/live-phone.png' });
await D.waitForFunction(() => document.querySelector('[data-lvt]')?.dataset.ph === 'result', null, { timeout: 40000 });
await D.waitForSelector('.rb [data-n].hit', { timeout: 8000 }).catch(() => {}); await D.waitForTimeout(300);
const n = await D.evaluate(() => +document.querySelector('.rb [data-n].hit')?.dataset.n);
const wonSeat = await D.locator('.rl-seats .lp.won em.w').count();
ok(n === 0 ? true : wonSeat >= 1, 'after the spin the winner\'s seat shows +€', `n=${n} won=${wonSeat}`);
await D.screenshot({ path: OUT + '/live-result.png' });
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
