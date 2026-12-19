// r36.51 pack: Instant games (Rocket Rush crash, Gem Mines, Gold Drop plinko), VG Coins shop, Demo on tiles, quick
// slot filters + paylines, lighter Home (10 games a row), your data download + closing the account, today's rewards.
// Local dev servers; Chrome Pixel 7 / Galaxy S8 emulation + WebKit iPhone 15; admin e2eowner (tests/mkadmin.mjs first).
import { chromium, webkit, devices } from 'playwright-core'; import './age-patch.mjs';
import { PLINKO, minesMult, crashPoint, crashAt, EDGE } from '../demo-app/api/_instant.js';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok);
for (const s of ['welcome', 'shop', 'home']) await adm('resetSection', { section: s });
const sleep = ms => new Promise(r => setTimeout(r, ms));

// ---------- maths (no server) ----------
const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
const rtps = Object.entries(PLINKO).flatMap(([n, t]) => Object.entries(t).map(([k, tab]) => [n + k, tab.reduce((s, v, i) => s + C(+n, i) / 2 ** n * v, 0), tab.length === +n + 1]));
ok(rtps.every(([, r, len]) => len && r > 0.962 && r < 0.975), 'Gold Drop: every board returns 96.2-97.5% (own tables, symmetric)', rtps.map(([k, r]) => k + ' ' + (r * 100).toFixed(2)).join(', '));
let ev = 0; for (let m = 1; m <= 24; m++) for (let k = 1; k <= 25 - m; k++) { const p = C(25 - m, k) / C(25, k); ev = Math.max(ev, Math.abs(p * minesMult(m, k) - EDGE)); }
ok(ev < 0.011, 'Gem Mines: every cash-out point returns ~97% (worst gap ' + ev.toFixed(4) + ')');
let n2 = 0, n1 = 0, N = 200000; for (let i = 0; i < N; i++) { const c = crashPoint(); if (c >= 2) n2++; if (c <= 1) n1++; }
ok(Math.abs(n2 / N - 0.485) < 0.006 && Math.abs(n1 / N - (1 - 0.97 / 1.01)) < 0.004, `Rocket Rush: P(reach x2) ${(n2 / N).toFixed(3)} (0.485 expected), ends at x1.00 ${(n1 / N).toFixed(3)} (0.040 = 1 − 0.97/1.01)`);
ok(Math.abs(crashAt(8664) - 2) < 0.01, 'Rocket Rush: the multiplier doubles in ~8.7 s');

// ---------- API ----------
const u = 'ig51' + (Date.now() % 1e6), R = await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true });
const tok = R.token, T = (a, b = {}) => post('/api/table', { a, ...b }, tok), P = (a, b = {}) => post('/api/play', { a, ...b }, tok);
await adm('adjust', { id: u, field: 'cash', delta: 50, reason: 'r36.51 test' });
const bal = async () => (await T('inState')).balance;
let b0 = await bal();
const st0 = await T('inState', { game: 'crash' });
ok(st0.conf.on.crash && st0.conf.min === 10 && st0.tables[16].high[0] === 1000, 'state: games open, stake from €0.10, multiplier tables sent', JSON.stringify(st0.conf));
ok(!!(await T('crBet', { stake: 5 })).error && !!(await T('crBet', { stake: 100.5 })).error, 'Rocket Rush: below the minimum or part-cents is refused');
let j = await T('crBet', { stake: 100, auto: 1.01, k: 'a1' });
ok(j.round && j.round.cp === undefined && j.round.auto === 1.01 && j.balance === b0 - 100, 'Rocket Rush: stake taken, the crash point stays on the server during the flight', JSON.stringify(j.round));
for (let i = 0; i < 20 && !j.round.done; i++) { await sleep(500); j = await T('crPoll'); }
ok(j.round.done && (j.round.cp >= 1.01 ? j.round.out === 1.01 && j.round.back === 101 : j.round.back === 0) && j.balance === b0 - 100 + j.round.back, 'Rocket Rush: auto cash-out at x1.01 pays €1.01 (or the rocket blew up at launch)', JSON.stringify(j.round));
let cashed = null, busyOk = false;
for (let t = 0; t < 8 && !cashed; t++) {
  const before = await bal();
  j = await T('crBet', { stake: 200, k: 'c' + t });
  const again = await T('crBet', { stake: 200, k: 'd' + t }); if (again.code === 'busy') busyOk = true;
  if (!again.error) { for (let i = 0; i < 30 && !(await T('crPoll')).round.done; i++) await sleep(500); continue; }
  await sleep(2300); const c = await T('crCash');
  if (c.round?.out > 0 && !c.error) { cashed = c; cashed.before = before; }
}
ok(busyOk, 'Rocket Rush: one rocket at a time');
ok(cashed && cashed.round.out >= 1.01 && cashed.round.back === Math.floor(200 * cashed.round.out) && cashed.round.cp >= cashed.round.out && cashed.balance === cashed.before - 200 + cashed.round.back, 'Rocket Rush: manual cash-out pays stake × multiplier at the server time', JSON.stringify(cashed?.round));
const hist = (await T('inState', { game: 'crash' })).hist;
ok(hist.length >= 2 && hist.every(h => h.game === 'crash'), 'Rocket Rush: rounds in the history');

b0 = await bal();
let m = await T('mnStart', { stake: 100, m: 3, k: 'm1' });
ok(m.round && m.round.bombs === undefined && m.round.open.length === 0 && m.balance === b0 - 100 && Math.abs(m.round.next - minesMult(3, 1)) < 1e-9, 'Gem Mines: round open, bombs hidden, next multiplier shown', JSON.stringify(m.round));
ok(!!(await T('mnStart', { stake: 100, m: 3 })).error && !!(await T('mnCash')).error, 'Gem Mines: no second round while one is open; no cash-out before a gem');
let cell = 0; while (!m.round.done && m.round.open.length < 2 && cell < 25) m = await T('mnPick', { cell: cell++ });
if (!m.round.done) { const k = m.round.open.length; m = await T('mnCash'); ok(m.round.done && m.round.back === Math.floor(100 * minesMult(3, k)) && m.round.bombs.length === 3 && m.balance === b0 - 100 + m.round.back, 'Gem Mines: cash-out pays the shown multiplier and reveals the bombs', JSON.stringify(m.round)); }
else ok(m.round.hit >= 0 && m.round.back === 0 && m.round.bombs.includes(m.round.hit) && m.balance === b0 - 100, 'Gem Mines: a bomb ends the round with no win (bombs shown)', JSON.stringify(m.round));

b0 = await bal();
let pl = await T('plDrop', { stake: 100, rows: 12, risk: 'high' }), r = pl.round;
ok(r && r.path.length === 12 && r.slot === r.path.reduce((a, x) => a + x, 0) && r.mult === PLINKO[12].high[r.slot] && r.back === Math.floor(100 * r.mult) && pl.balance === b0 - 100 + r.back, 'Gold Drop: path, slot, multiplier and payout agree', JSON.stringify(r));
ok(!!(await T('plDrop', { stake: 100, rows: 10, risk: 'high' })).error, 'Gold Drop: only 8, 12 or 16 rows');

// ---------- shop ----------
ok((await P('pub')).shop?.on === false && !!(await P('shopBuy', { id: 'wheel' })).error, 'Shop: off until the owner switches it on');
await adm('saveSettings', { section: 'shop', value: { on: true, perEuro: 100, perMission: 50 } });
const c0 = (await P('me')).account.coins || 0;
await new Promise(r => setTimeout(r, 16000));   // the settings cache in the API (15 s)
await T('plDrop', { stake: 2000, rows: 8, risk: 'low' });
const acc1 = (await P('me')).account;
ok(acc1.coins - c0 === 2000, 'Shop: coins for every €1 staked (rate set by the owner: 100 per €1, €20 → 2,000)', `${c0} → ${acc1.coins}`);
const w1 = await P('wheel'); const bw = await P('shopBuy', { id: 'wheel' });
ok(!w1.error && bw.got?.kind === 'wheel' && bw.account.wheelBuy === 1 && bw.account.coins === acc1.coins - 400, 'Shop: a bought wheel spin is kept', JSON.stringify(bw.error || bw.got));
const w2 = await P('wheel');
ok(!w2.error && (w2.account.wheelBuy || 0) === 0, 'Shop: the bought spin works after today\'s free spin was used', w2.error);
const fr = await P('shopBuy', { id: 'fr-ruby' });
ok(fr.got?.kind === 'frame' && fr.account.frame === 'ruby' && fr.account.frames.includes('ruby') && !!(await P('shopBuy', { id: 'fr-ruby' })).error, 'Shop: avatar frame bought, worn, not sold twice');
ok(!!(await P('profile', { frame: 'sapphire' })).error && (await P('profile', { frame: '' })).account.frame === '', 'Shop: only owned frames can be worn; taking it off works');
await P('profile', { frame: 'ruby' });
ok(!!(await adm('saveSettings', { section: 'shop', value: { on: true, perEuro: 1, perMission: 50, items: [{ id: 'fs10', price: 0 }] } })).error, 'admin: a price of 0 is refused');

// ---------- your data + closing ----------
const md = await P('myData');
ok(md.account?.username === u && !md.account.pass && !md.account.salt && md.activity.length > 5 && md.activity.some(e => e.game === 'plinko'), 'Your data: profile and activity, never the password hash', String(md.activity?.length));

// ---------- UI ----------
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async (dev = devices['Pixel 7'], logged = true, b = br) => { const ctx = await b.newContext(dev); await ctx.addInitScript(([t, a]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, account: a, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, logged ? [tok, (await P('me')).account] : [null, null]); const p = await ctx.newPage(); p.on('pageerror', e => { if (!/ResizeObserver loop/.test(e.message)) errs.push(e.message); }); return p; };
let p = await page(); await p.goto(BASE + '/#/'); await p.waitForTimeout(3500);
const h = await p.evaluate(() => ({ ig: [...document.querySelectorAll('[data-hs=instant] .ig-card')].map(a => a.getAttribute('href')), rails: [...document.querySelectorAll('.view .rail')].filter(r => r.closest('[data-hs=new],[data-hs=collections],[data-hs=jpslots]')).map(r => r.querySelectorAll('.tile').length), demo: document.querySelector('.tile .tdemo')?.getAttribute('href') }));
ok(h.ig.join() === '#/instant/crash,#/instant/mines,#/instant/plinko', 'Home: Instant games row (3 Canva covers)', h.ig.join());
ok(h.rails.length && h.rails.every(n => n <= 10), 'Home: at most 10 games per row', h.rails.join());
ok(/^#\/game\/[\w-]+\?demo$/.test(h.demo || ''), 'tiles: DEMO opens the game straight in practice mode', h.demo);
const tb = await p.evaluate(() => document.querySelector('.tabs a[href="#/menu"] .dot')?.textContent);
ok(+tb >= 1, 'Menu tab: count of rewards to collect today', tb);
await p.goto(BASE + '/#/menu'); await p.waitForTimeout(1500);
const rw = await p.evaluate(() => ({ items: [...document.querySelectorAll('.rwcard [data-rw]')].map(a => a.dataset.rw), coin: document.querySelector('.coinbar b')?.textContent, ring: document.querySelector('.mprof .tring')?.getAttribute('src') }));
ok(rw.items.includes('daily') && !rw.items.includes('wheel'), 'Menu: "Collect today" card (daily bonus yes; wheel already used)', rw.items.join());
ok(/VG Coins/.test(rw.coin || '') && /frame-ruby/.test(rw.ring || ''), 'Menu: coins bar and the bought frame on the avatar', JSON.stringify(rw));
await p.screenshot({ path: '/tmp/out/p51-menu.png' });
await p.goto(BASE + '/#/shop'); await p.waitForTimeout(1200);
ok(await p.$$eval('.shop-it', x => x.length) >= 7 && await p.$eval('[data-wear]', b => b.textContent.trim() === 'Take off').catch(() => false), 'Shop page: items with Canva art; the owned frame can be taken off');
await p.screenshot({ path: '/tmp/out/p51-shop.png', fullPage: false });
await p.goto(BASE + '/#/slots'); await p.waitForTimeout(1500);
const all = await p.$$eval('[data-body] .tile', x => x.length);
await p.click('[data-qf="feat:buy"]'); await p.waitForTimeout(500);
const q1 = await p.evaluate(() => ({ n: document.querySelectorAll('[data-body] .tile').length, on: document.querySelector('[data-qf="feat:buy"]').getAttribute('aria-pressed'), chip: document.querySelector('[data-active]').textContent }));
ok(q1.on === 'true' && q1.n > 0 && /Bonus Buy/.test(q1.chip), 'Slots: one-tap "Bonus Buy" filter', JSON.stringify(q1));
await p.click('[data-qf="feat:buy"]'); await p.click('[data-qf="lines:5"]'); await p.waitForTimeout(500);
const q2 = await p.$$eval('[data-body] .tile', x => x.length);
ok(q2 > 0 && q2 < all, 'Slots: "5 lines" filter', `${q2} of ${all}`);
await p.click('[data-filters]'); await p.waitForTimeout(400);
ok(await p.$$eval('[data-flines]', x => x.length) === 6 && await p.$$eval('[data-ffeat="jackpot"]', x => x.length) === 1, 'Filters sheet: Paylines and Progressive jackpot');
await p.keyboard.press('Escape');
// crash UI
await p.goto(BASE + '/#/instant/crash'); await p.waitForSelector('[data-go]', { timeout: 10000 });
await p.waitForTimeout(800); await p.click('[data-go]'); await p.waitForTimeout(3200);
const c1 = await p.evaluate(() => ({ btn: document.querySelector('[data-go]').textContent, m: document.querySelector('[data-m]').textContent, msg: document.querySelector('[data-msg]').textContent }));
await p.screenshot({ path: '/tmp/out/p51-crash.png' });
if (/CASH OUT/.test(c1.btn)) await p.click('[data-go]'); await p.waitForTimeout(1500);
const c2 = await p.evaluate(() => ({ btn: document.querySelector('[data-go]').textContent, msg: document.querySelector('[data-msg]').textContent, rec: document.querySelectorAll('.cr-p').length }));
ok((/CASH OUT/.test(c1.btn) && /^x\d+\.\d\d$/.test(c1.m)) || /Flew|exploded/.test(c1.msg), 'Rocket Rush page: launch, the multiplier climbs, CASH OUT', JSON.stringify(c1));
ok(/BET/.test(c2.btn) && /cashed out|Flew|exploded/.test(c2.msg) && c2.rec >= 3, 'Rocket Rush page: result and recent flights', JSON.stringify(c2));
await p.screenshot({ path: '/tmp/out/p51-crash2.png' });
// mines UI
await p.goto(BASE + '/#/instant/mines'); await p.waitForSelector('[data-go]'); await p.waitForTimeout(500);
await p.click('[data-nbq="1"]'); await p.click('[data-go]'); await p.waitForTimeout(800); await p.click('[data-c="12"]'); await p.waitForTimeout(800);
const mi = await p.evaluate(() => ({ gem: document.querySelectorAll('.mn-c.gem').length, bomb: document.querySelectorAll('.mn-c.bomb').length, btn: document.querySelector('[data-go]').textContent }));
ok(mi.gem === 1 && /CASH OUT/.test(mi.btn) || mi.bomb === 1, 'Gem Mines page: a tile opens (gem → CASH OUT, or the bomb)', JSON.stringify(mi));
await p.screenshot({ path: '/tmp/out/p51-mines.png' });
if (mi.gem) { await p.click('[data-go]'); await p.waitForTimeout(800); }
// plinko UI
await p.goto(BASE + '/#/instant/plinko'); await p.waitForSelector('[data-go]'); await p.waitForTimeout(500);
await p.click('[data-rows="16"]'); await p.click('[data-go]'); await p.waitForTimeout(1600); await p.screenshot({ path: '/tmp/out/p51-plinko.png' }); await p.waitForTimeout(3600);
ok(/x\d/.test(await p.$eval('[data-last]', x => x.textContent)), 'Gold Drop page: the ball lands and the result shows');
ok(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Gold Drop page fits the screen (Pixel 7)');
const s8 = await page(devices['Galaxy S8']);
for (const g of ['crash', 'mines', 'plinko']) { await s8.goto(BASE + '/#/instant/' + g); await s8.waitForSelector('[data-go]'); await s8.waitForTimeout(400); ok(await s8.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, `Galaxy S8: ${g} page is not wider than the screen`); }
await s8.goto(BASE + '/#/casino'); await s8.waitForTimeout(1200);
ok(await s8.$$eval('#cs-instant .ig-card', x => x.length) === 3 && await s8.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0, 'Casino page: Instant games section (Galaxy S8)');
const wk = await webkit.launch(); const ip = await page(devices['iPhone 15'], true, wk); await ip.goto(BASE + '/#/instant/crash'); await ip.waitForSelector('[data-go]'); await ip.waitForTimeout(1000);
ok(await ip.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 0 && /BET/.test(await ip.$eval('[data-go]', b => b.textContent)), 'iPhone 15 (WebKit): Rocket Rush page');
await ip.goto(BASE + '/#/account/security'); await ip.waitForSelector('[data-mydata]');
ok(await ip.$$eval('.gdpr', x => x.length) === 2, 'Security: "Your data" and "Close my account" (WebKit)');
await wk.close();
// admin
const ab = await br.newContext(devices['Pixel 7']); await ab.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, atok);
const q = await ab.newPage(); await q.goto(ADM + '/#/tables/settings'); await q.waitForSelector('[data-f="inMin"]', { timeout: 20000 }).catch(() => {});
ok(await q.$$eval('[data-sw^="in-"]', x => x.length).catch(() => 0) === 3, 'admin Tables: Instant games on/off, limits, max win');
await q.goto(ADM + '/#/lobby'); await q.waitForSelector('[data-shopcard]', { timeout: 20000 }).catch(() => {});
ok(await q.$$eval('[data-shi]', x => x.length).catch(() => 0) === 8, 'admin Lobby: VG Coins shop card (8 items, prices)');
// close the account (last: it signs the player out)
ok((await P('closeAccount', { password: 'Secret123' })).code === 'cash', 'Close account: refused while there is Cash');
const cash = (await P('me')).account.cash; await adm('adjust', { id: u, field: 'cash', delta: -cash, reason: 'r36.51 test' });
ok((await P('closeAccount', { password: 'wrong' })).error && (await P('closeAccount', { password: 'Secret123', reason: 'test' })).closed === true, 'Close account: password needed, then closed');
const lg = await post('/api/play', { a: 'login', username: u, password: 'Secret123' });
ok(/closed/.test(lg.error || ''), 'a closed account cannot sign in', lg.error);
const ap = await adm('player', { id: u }); ok(ap.player?.status === 'closed' || ap.account?.status === 'closed' || JSON.stringify(ap).includes('"closed"'), 'admin sees the account as closed');
await adm('resetSection', { section: 'shop' });
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
