// r36.71 Repeat bet: live Blackjack (now, or queued during the result for the next round) and single-player
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + x)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const n = 'rp' + Date.now() % 1e7, tok = (await post('/api/play', { a: 'register', username: n, email: n + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const ctx = await br.newContext({ viewport: { width: 398, height: 770 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message));
const st = async () => (await post('/api/table', { a: 'mpState', table: 'bj2' }, tok)).table;
await P.goto(`${BASE}/#/table/blackjack?live=bj2&auto=1`); await P.waitForSelector('.lb-st.me', { timeout: 10000 });
await P.waitForFunction(() => { const m = (document.querySelector('[data-timer]')?.textContent || '').match(/Place your bets · (\d+)s/); return m && +m[1] >= 10; }, null, { timeout: 90000 });
ok(await P.locator('[data-repeat]').count() === 0, 'no Repeat button before a first bet');
await P.click('[data-add="2500"]'); await P.waitForTimeout(500); await P.click('[data-add="500"]'); await P.waitForTimeout(500);
await P.click('[data-spot=pair]'); await P.click('[data-add="500"]'); await P.waitForTimeout(500);
await P.click('[data-spot=p3]'); await P.click('[data-add="100"]'); await P.waitForTimeout(500);
let T = await st(); ok(T.myBet === 3000 && T.mySide.pair === 500 && T.mySide.p3 === 100, 'bet €30 + Pair €5 + Poker 3 €1', JSON.stringify([T.myBet, T.mySide]));
// play the hand: stand or no insurance until the result
await P.waitForFunction(() => /Next round/.test(document.querySelector('[data-timer]')?.textContent || '') || document.querySelector('[data-act],[data-ins]'), null, { timeout: 60000 });
for (let i = 0; i < 20; i++) { if (await P.locator('[data-ins="0"]').count()) await P.click('[data-ins="0"]'); if (await P.locator('[data-act="stand"]').count()) await P.click('[data-act="stand"]'); if (/Next round/.test(await P.textContent('[data-timer]'))) break; await P.waitForTimeout(1000); }
await P.waitForSelector('[data-repeat]', { timeout: 30000 });
ok((await P.textContent('[data-repeat]')).includes('Repeat bet €36.00'), 'after the round: "Repeat bet €36.00" (main + side bets)', await P.textContent('[data-repeat]'));
await P.screenshot({ path: '/tmp/s60/r71-result.png' });
await P.click('[data-repeat]'); await P.waitForTimeout(300);
ok((await P.textContent('[data-repeat]')).includes('next round'), 'tapped during the result: it waits for the next round');
await P.waitForFunction(() => /Place your bets/.test(document.querySelector('[data-timer]')?.textContent || ''), null, { timeout: 30000 }); await P.waitForTimeout(2500);
T = await st(); ok(T.phase === 'bet' && T.myBet === 3000 && T.mySide.pair === 500 && T.mySide.p3 === 100, 'the next round starts with the same bet placed', JSON.stringify([T.phase, T.myBet, T.mySide]));
ok(await P.locator('[data-repeat]').count() === 0, 'once placed, the button goes away');
await P.click('[data-spot=main]'); await P.click('[data-clear]'); await P.waitForTimeout(800);
ok((await P.textContent('[data-repeat]')).includes('€36.00'), 'cleared: the Repeat button is back in the betting phase');
await P.click('[data-repeat]'); await P.waitForTimeout(900); T = await st(); ok(T.myBet === 3000 && T.mySide.pair === 500, 'and puts the bet back at once');
await P.screenshot({ path: '/tmp/s60/r71-bet.png' });
await post('/api/table', { a: 'mpBjBet', table: 'bj2', bet: 0, rid: 'z' + Date.now() }, tok); await post('/api/table', { a: 'mpBjLeave', table: 'bj2' }, tok);
// single-player
await P.goto(`${BASE}/#/table/blackjack?solo`); await P.waitForSelector('[data-deal]');
ok((await P.textContent('[data-deal]')).includes('Deal'), 'solo: "Deal" before the first hand');
await P.click('[data-deal]'); await P.waitForFunction(() => !document.querySelector('[data-deal]'), null, { timeout: 15000 });
for (let i = 0; i < 12 && !(await P.locator('[data-deal]').count()); i++) { for (const s of ['[data-act="noinsure"]', '[data-act="stand"]']) if (await P.locator(s + ':not([disabled])').count()) await P.click(s); await P.waitForTimeout(900); }
await P.waitForSelector('[data-deal]', { timeout: 15000 });
ok((await P.textContent('[data-deal]')).includes('Repeat bet'), 'solo: after the hand the button says "Repeat bet" with the amount', await P.textContent('[data-deal]'));
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
