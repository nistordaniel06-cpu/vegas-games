// r36.68: live tables — connection notice, seat return after being away, full table → other table, Unlimited 21 label
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + x)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async p => (await post('/api/play', { a: 'register', username: p + Date.now() % 1e7, email: p + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async tok => { const ctx = await br.newContext({ viewport: { width: 398, height: 770 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); return P; };
const tok = await reg('n68');
for (const [route, id, sel] of [['roulette', 'rl1', '.lv-bar'], ['baccarat', 'ba1', '.lv-bar'], ['blackjack', 'bj1', '.lb-st']]) {
  const P = await page(tok); await P.goto(`${BASE}/#/table/${route}?live=${id}`); await P.waitForSelector(sel); await P.waitForTimeout(1500);
  ok(await P.locator('.lv-net:not([hidden])').count() === 0, `${id}: no notice while the connection is fine`);
  await P.route('**/api/table', r => r.abort());
  await P.waitForSelector('.lv-net.bad:not([hidden])', { timeout: 9000 }).catch(() => {});
  ok((await P.locator('.lv-net.bad').textContent().catch(() => '')).includes('Reconnecting'), `${id}: "Connection lost. Reconnecting…" after two missed updates`);
  if (id === 'rl1') await P.screenshot({ path: '/tmp/s60/net-lost.png' });
  await P.unroute('**/api/table');
  await P.waitForFunction(() => document.querySelector('.lv-net') && !document.querySelector('.lv-net').classList.contains('bad'), null, { timeout: 9000 }).catch(() => {});
  ok((await P.locator('.lv-net').textContent().catch(() => '')).includes('Back online'), `${id}: "Back online" when updates arrive again`);
  await P.waitForTimeout(3000); ok(await P.locator('.lv-net:not([hidden])').count() === 0, `${id}: the notice goes away by itself`);
  await P.context().close();
}
// seat return: seated, the app goes to the background, the seat is freed (here: the server call), coming back sits on the same seat
{ const t = await reg('s68'), P = await page(t); await P.goto(`${BASE}/#/table/blackjack?live=bj2`); await P.waitForSelector('.lb-st'); await P.waitForTimeout(1200);
  const free = (await post('/api/table', { a: 'mpState', table: 'bj2' }, t)).table.seats.findIndex(x => !x);
  await P.locator('[data-sit]').first().click(); await P.waitForSelector('.lb-st.me', { timeout: 6000 }).catch(() => {});
  const seat = (await post('/api/table', { a: 'mpState', table: 'bj2' }, t)).table.me; ok(seat >= 0, 'seated', String(free));
  // (leaving in the betting phase frees the seat at once; in a running round the server keeps it until the round ends)
  for (let i = 0; i < 60; i++) { if ((await post('/api/table', { a: 'mpState', table: 'bj2' }, t)).table.phase === 'bet') break; await new Promise(r => setTimeout(r, 1000)); }
  await P.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
  await P.route('**/api/table', r => r.abort());                       // the phone is asleep: no updates
  await post('/api/table', { a: 'mpBjLeave', table: 'bj2' }, t);       // what the server does after a minute away
  await P.waitForTimeout(1500);
  await P.unroute('**/api/table');
  await P.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'visible' }); document.dispatchEvent(new Event('visibilitychange')); });
  let back = -1; for (let i = 0; i < 16 && back < 0; i++) { await P.waitForTimeout(500); back = (await post('/api/table', { a: 'mpState', table: 'bj2' }, t)).table.me; }
  ok(back === seat, 'coming back puts the player on the same seat', `${seat} → ${back}`);
  // leaving on purpose is not undone
  await P.click('[data-leave]'); await P.waitForTimeout(2500);
  ok((await post('/api/table', { a: 'mpState', table: 'bj2' }, t)).table.me < 0, 'a seat left on purpose stays free');
  await P.context().close(); }
// full table: opened with auto, every seat taken → moved to the other Blackjack table
{ const st = (await post('/api/table', { a: 'mpState', table: 'bj1' }, tok)).table; const fill = [];
  for (let i = 0; i < st.seats.length; i++) if (!st.seats[i]) { const t = await reg('f' + i); await post('/api/table', { a: 'mpBjSit', table: 'bj1', seat: i }, t); fill.push(t); }
  const t = await reg('m68'), P = await page(t); await P.goto(`${BASE}/#/table/blackjack?live=bj1&auto=1`);
  await P.waitForFunction(() => location.hash.includes('live=bj2'), null, { timeout: 9000 }).catch(() => {});
  ok(P.url().includes('live=bj2'), 'a full table opened from the Blackjack card moves the player to the other table', P.url());
  await P.waitForSelector('.lb-st.me', { timeout: 8000 }).catch(() => {}); ok(await P.locator('.lb-st.me').count() === 1, 'and seats them there');
  const P2 = await page(await reg('v68')); await P2.goto(`${BASE}/#/table/blackjack?live=bj1`); await P2.waitForSelector('[data-move]', { timeout: 8000 }).catch(() => {});
  ok(await P2.locator('[data-move="bj2"]').count() === 1 && (await P2.textContent('[data-info]')).includes('full'), 'a full table opened directly says so and offers the other table');
  await P2.screenshot({ path: '/tmp/s60/bj-full.png' });
  for (const x of fill) await post('/api/table', { a: 'mpBjLeave', table: 'bj1' }, x); await post('/api/table', { a: 'mpBjLeave', table: 'bj2' }, t);
  await P.context().close(); await P2.context().close(); }
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
