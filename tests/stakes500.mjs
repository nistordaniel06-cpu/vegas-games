// r36: slot stakes up to €500, set per slot (or for all slots at once) in the admin. Default max stays €100.
// API checks through the dev server + admin e2eowner, then the game screen in Chrome emulation (Pixel 7).
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765', ADM = 'http://localhost:8766';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }); const j = await r.json().catch(() => ({})); j._s = r.status; return j; };
const at = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
let S = await post('/api/admin', { a: 'settings' }, at);
ok(S.stakes.includes(300) && S.stakes.includes(500) && Math.max(...S.stakes) === 500, 'stake list goes up to €500', JSON.stringify(S.stakes));
ok(S.settings.games['blazing-sevens'].maxBet === 100, 'default max stake stays €100');
const u = 'st' + Date.now() % 1e6, tok = (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
await post('/api/admin', { a: 'adjust', id: u, field: 'cash', delta: 5000, reason: 'stakes test' }, at);
let r = await post('/api/play', { a: 'spin', game: 'blazing-sevens', bet: 300, nonce: 'x' + Date.now() }, tok);
ok(r._s >= 400 && /€100/.test(r.error), '€300 refused while the max is €100', r.error);
const v = Object.fromEntries(Object.entries(S.settings.games).map(([id, g]) => [id, { ...g, maxBet: id === 'blazing-sevens' ? 500 : g.maxBet }]));
r = await post('/api/admin', { a: 'saveSettings', section: 'games', value: v }, at);
ok(r._s === 200, 'admin saves a €500 max on Blazing Sevens', JSON.stringify(r).slice(0, 160));
await new Promise(z => setTimeout(z, 16000));
for (const bet of [300, 500]) { r = await post('/api/play', { a: 'spin', game: 'blazing-sevens', bet, nonce: 'y' + bet + Date.now() }, tok); ok(!r.error && r.stake === bet, `a €${bet} spin is played`, r.error || JSON.stringify(r).slice(0, 100)); }
r = await post('/api/play', { a: 'spin', game: 'blazing-sevens', bet: 600, nonce: 'z' + Date.now() }, tok); ok(r._s >= 400, '€600 is not a stake');
r = await post('/api/play', { a: 'spin', game: 'lucky-lemons', bet: 300, nonce: 'w' + Date.now() }, tok); ok(r._s >= 400, 'other slots keep their own max (€100)');
// the game screen offers the stakes up to €500
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const ctx = await br.newContext(devices['Pixel 7']); await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-bet', '500'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + '/#/game/blazing-sevens'); await p.waitForSelector('[data-qbets] button', { timeout: 20000 }); await p.waitForTimeout(1500);
const qb = await p.evaluate(() => [...document.querySelectorAll('[data-qbets] button')].map(b => b.textContent.trim()));
ok(qb.some(x => x.includes('500')) && qb.some(x => x.includes('300')), 'game screen: quick stakes reach €500', qb.join(' '));
const fit = await p.evaluate(() => [...document.querySelectorAll('[data-qbets] button')].every(b => { const t = b.querySelector('b'); return !t || t.getBoundingClientRect().width <= b.getBoundingClientRect().width; }));
ok(fit, 'game screen: €500 fits in its button');
await p.screenshot({ path: '/tmp/stakes500.png' });
ok(!errs.length, 'no page errors', errs.join('|'));
await br.close();
// back to €100
await post('/api/admin', { a: 'saveSettings', section: 'games', value: S.settings.games }, at);
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
