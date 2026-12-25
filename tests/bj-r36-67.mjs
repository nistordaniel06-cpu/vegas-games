// r36.67: opening Blackjack seats the player at the busiest live Blackjack table; "Play solo" still opens the single-player game
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, x = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + x)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async p => (await post('/api/play', { a: 'register', username: p + Date.now() % 1e7, email: p + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const seated = async id => (await post('/api/table', { a: 'mpLobby' }, await reg('lk'))).tables.find(t => t.id === id).players;
// make bj2 clearly the busiest
const b1 = await seated('bj1'), b2 = await seated('bj2'), need = Math.max(0, b1 - b2 + 2);
for (let i = 0; i < need; i++) { const t = await reg('q' + i); const s = (await post('/api/table', { a: 'mpState', table: 'bj2' }, t)).table.seats.findIndex(x => !x); await post('/api/table', { a: 'mpBjSit', table: 'bj2', seat: s }, t); }
const busiest = (await post('/api/table', { a: 'mpLobby' }, await reg('lk'))).tables.filter(t => t.game === 'blackjack' && t.players < t.seats).sort((a, b) => b.players - a.players || a.min - b.min)[0].id;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const tok = await reg('a67');
const ctx = await br.newContext({ viewport: { width: 398, height: 770 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message));
await P.goto(BASE + '/#/casino'); await P.waitForSelector('a.tg-card[href="#/table/blackjack"]'); await P.click('a.tg-card[href="#/table/blackjack"]');
await P.waitForSelector('.lb2 .lb-st', { timeout: 10000 });
ok(P.url().includes('live=' + busiest), 'the Blackjack card opens the busiest live table', P.url() + ' vs ' + busiest);
await P.waitForFunction(() => document.querySelector('.lb-st.me'), null, { timeout: 8000 }).catch(() => {});
const st = (await post('/api/table', { a: 'mpState', table: busiest }, tok)).table;
ok(st.me >= 0 && await P.locator('.lb-st.me').count() === 1, 'the player is seated at once', String(st.me));
ok(Math.abs(st.me - 4) <= 4, 'seat taken', String(st.me));
await P.screenshot({ path: '/tmp/s60/r67-seated.png' });
// reopening Blackjack goes back to the same table (already seated there)
await P.goto(BASE + '/#/casino'); await P.waitForSelector('a.tg-card[href="#/table/blackjack"]'); await P.click('a.tg-card[href="#/table/blackjack"]');
await P.waitForSelector('.lb2 .lb-st.me', { timeout: 10000 }); ok(P.url().includes('live=' + busiest), 'reopening goes back to the table you sit at');
// Play solo
await P.click('.lb-solo'); await P.waitForSelector('.bj .lb-table', { timeout: 10000 });   // r36.77: solo on the studio table
ok(await P.locator('.bjs').count() === 1 && await P.locator('.lb-arc .lb-st').count() === 1 && P.url().includes('solo'), '"Play solo" opens the single-player Blackjack (r36.77: on the studio table, one seat)');
await post('/api/table', { a: 'mpBjLeave', table: busiest }, tok);
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); await br.close(); process.exit(fail ? 1 : 0);
