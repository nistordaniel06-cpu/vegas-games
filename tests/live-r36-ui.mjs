// r36 live tables in the browser (Chrome emulation: Pixel 7, iPhone 13, desktop): the new live lobby with recent results,
// filters and favourites; Speed/Strike roulette; side bets and Bet Behind; Unlimited blackjack; Baccarat; Casino Hold'em; the wheel show.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs'; import fs from 'node:fs';
const BASE = process.argv[2] || 'http://localhost:8765', OUT = process.argv[3] || '/tmp/r36ui'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (b, t) => (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async u => (await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const errs = [];
async function phone(dev, tok, name) {
  const ctx = await br.newContext(dev); await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(name + ': ' + e.message)); return p;
}
const tag = Date.now() % 1e6, tA = await reg('ua' + tag), tB = await reg('ub' + tag);
const P = await phone(devices['Pixel 7'], tA, 'pixel'), Q = await phone(devices['iPhone 13'], tB, 'iphone');
// ---- lobby
await P.goto(BASE + '/#/table/live'); await P.waitForSelector('.lc'); await P.waitForTimeout(600);
ok(await P.locator('.lc').count() >= 12, 'lobby: one card per live table', String(await P.locator('.lc').count()));
await P.screenshot({ path: OUT + '/lobby.png' });
await P.click('.lf-tabs[data-f=g] button[data-v=baccarat]'); await P.waitForTimeout(200);
ok(await P.locator('.lc').count() === 3, 'filter by game: baccarat shows its three tables (r36.57: + Lightning)');
await P.click('.lf-tabs[data-f=g] button[data-v=all]'); await P.click('[data-filt]'); await P.click('[data-f=sp] [data-v=speed]'); await P.click('.lf-s [data-ok]'); await P.waitForTimeout(200);
ok(await P.locator('.lc').count() === 1, 'filter by pace: one Speed table');
ok(await P.locator('.lf-x').count() === 1 && /1/.test(await P.textContent('[data-filt] b')), 'the filter that is on shows as a chip'); await P.click('.lf-tabs [data-v=baccarat]'); await P.waitForTimeout(150); ok(await P.locator('.lc').count() > 0, 'the pace of roulette does not empty another game'); await P.click('.lf-tabs [data-v=all]'); await P.click('.lf-x[data-off=sp]'); await P.click('[data-fav=wh1]'); await P.click('[data-filt]'); await P.click('.lf-s [data-t=fav]'); await P.click('.lf-s [data-ok]'); await P.waitForTimeout(200);
ok(await P.locator('.lc').count() === 1 && await P.locator('.lc[data-id=wh1]').count() === 1, 'favourites: starred table kept, filter shows only it');
await P.click('.lf-x[data-off=fav]'); await P.waitForTimeout(150); ok(await P.locator('.lf-x').count() === 0 && await P.locator('.lc').count() > 8, 'a tap on the chip takes the filter off');
// ---- roulette: speed + strike (bet, wait for the spin)
for (const id of ['rl3', 'rl5']) {
  await P.goto(BASE + `/#/table/roulette?live=${id}`); await P.waitForSelector('.lv-bar'); await P.waitForTimeout(800);
  await P.click('[data-chip="500"]').catch(() => {}); await P.click('.rb [data-k="red"]').catch(() => {});
  await P.waitForTimeout(500); await P.screenshot({ path: OUT + `/${id}-bet.png` });
  await P.waitForFunction(() => document.querySelector('[data-lvt]')?.dataset.ph !== 'bet', null, { timeout: 30000 }).catch(() => {});
  await P.waitForTimeout(1200); await P.screenshot({ path: OUT + `/${id}-spin.png` });
  if (id === 'rl5') ok(await P.locator('[data-sk] .sk').count() >= 1, 'strike: the struck numbers are shown during the spin');
  if (id === 'rl3') { await P.waitForTimeout(4500); await P.click('[data-stats]'); await P.waitForTimeout(300); ok(await P.locator('.rl-stats').count() === 1, 'speed: statistics sheet opens'); await P.screenshot({ path: OUT + '/rl3-stats.png' }); await P.keyboard.press('Escape'); }
}
// ---- blackjack: side bets + Bet Behind
await P.goto(BASE + '/#/table/blackjack?live=bj1'); await P.waitForSelector('.lb'); await P.waitForTimeout(800);
await P.locator('[data-sit]:not([disabled])').first().click(); await P.waitForTimeout(800);
const mySeat = await P.evaluate(() => [...document.querySelectorAll('.lb-st')].findIndex(x => x.classList.contains('me'))); await P.click('[data-add="1000"]'); await P.waitForTimeout(700);
await P.click('[data-spot=pair]'); await P.click('[data-add="100"]'); await P.waitForTimeout(600); await P.click('[data-spot=p3]'); await P.click('[data-add="100"]'); await P.waitForTimeout(600);   // r36.69: side bets are spots that take chips
ok((await P.textContent('[data-spot=pair]')).includes('€1') && (await P.textContent('[data-spot=p3]')).includes('€1'), 'side bets: Pair and Poker 3 set to €1', await P.textContent('[data-ctrl]'));
await Q.goto(BASE + '/#/table/blackjack?live=bj1'); await Q.waitForSelector('.lb'); await Q.waitForTimeout(1200);
ok(await Q.locator(`[data-bh="${mySeat}"]`).count() === 1, 'Bet Behind button on another player\'s seat');
await Q.click(`[data-bh="${mySeat}"]`); await Q.waitForTimeout(800);
ok((await Q.textContent('[data-info]')).includes(`Behind seat ${mySeat + 1}`), 'Bet Behind placed and shown', await Q.textContent('[data-info]'));
await P.waitForTimeout(1200); await P.screenshot({ path: OUT + '/bj-side.png' }); await Q.screenshot({ path: OUT + '/bj-behind.png' });
// ---- new tables: bet, see the round run, screenshot each phase
async function xGame(id, route, spots, waitPh) {
  await P.goto(BASE + `/#/table/${route}?live=${id}`); await P.waitForSelector('.lx'); await P.waitForTimeout(900);
  for (const k of spots) { await P.click(`[data-spot="${k}"]`); await P.waitForTimeout(120); }
  await P.waitForTimeout(800);
  ok((await P.textContent('[data-info]')).match(/Bet €/), `${id}: bet placed`, await P.textContent('[data-info]'));
  await P.screenshot({ path: OUT + `/${id}-bet.png` });
  await P.waitForFunction(ph => ph.includes(document.querySelector('[data-timer]')?.dataset.ph), waitPh, { timeout: 30000 }).catch(() => {});
  await P.waitForTimeout(2500); await P.screenshot({ path: OUT + `/${id}-play.png` });
}
await xGame('ba1', 'baccarat', ['banker', 'tie'], ['deal']);
await P.waitForFunction(() => document.querySelector('[data-timer]')?.dataset.ph === 'result', null, { timeout: 15000 }).catch(() => {});
await P.waitForTimeout(500); ok(await P.locator('.bx-hand').count() === 2 && await P.locator('.bx-last .lr').count() >= 1, 'baccarat: result and last results (r36.60: simple row)'); await P.screenshot({ path: OUT + '/ba1-result.png' });
await xGame('ch1', 'holdem', ['ante'], ['decide']);
ok(await P.locator('[data-d=call]').count() === 1, "hold'em: Call / Fold offered after the flop");
await P.click('[data-d=call]'); await P.waitForFunction(() => document.querySelector('[data-timer]')?.dataset.ph === 'result', null, { timeout: 20000 }).catch(() => {});
await P.waitForTimeout(600); ok((await P.textContent('[data-info]')).includes(' vs '), "hold'em: result names both hands", await P.textContent('[data-info]')); await P.screenshot({ path: OUT + '/ch1-result.png' });
await xGame('bu1', 'blackjack', ['main'], ['play', 'result']);
ok(await P.locator('[data-mine] .pc').count() >= 2, 'unlimited: my two cards shown');
if (await P.locator('[data-a=stand]').count()) { await P.click('[data-a=stand]'); }
await P.waitForFunction(() => document.querySelector('[data-timer]')?.dataset.ph === 'result', null, { timeout: 20000 }).catch(() => {});
await P.waitForTimeout(500); await P.screenshot({ path: OUT + '/bu1-result.png' }); ok(await P.locator('[data-mine] .lb-res').count() >= 1, 'unlimited: round result shown');
await xGame('wh1', 'wheel', ['1', 'chest', 'race'], ['spin']);
ok(await P.locator('.wh-svg [data-rot] path').count() === 54, 'wheel: 54 segments drawn');
await P.waitForTimeout(5000); await P.screenshot({ path: OUT + '/wh1-after.png' });
// desktop view of the lobby
const D = await phone({ viewport: { width: 1280, height: 800 } }, tA, 'desktop'); await D.goto(BASE + '/#/table/live'); await D.waitForSelector('.lc'); await D.waitForTimeout(500); await D.screenshot({ path: OUT + '/lobby-desktop.png' });
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
