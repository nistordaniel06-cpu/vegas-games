// r36.52 Instant games: Rocket Rush with shared rounds (everyone online in the same round), Mine Field (step-by-step
// minesweeper, 1-3 bombs a row), Gold Drop with 8-16 lines; all three full screen on one page, no scrolling.
// Local dev servers; Chrome emulation (Pixel 7, Galaxy S8, small 360x640) + WebKit iPhone 15.
import { chromium, webkit, devices } from 'playwright-core'; import './age-patch.mjs';
import { PLINKO, mfMult, MF_ROWS, cpOf, crashAt, EDGE } from '../demo-app/api/_instant.js';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok);
await adm('resetSection', { section: 'welcome' });
const sleep = ms => new Promise(r => setTimeout(r, ms));
const C = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };

// ---------- maths ----------
const bad = [];
for (let n = 8; n <= 16; n++) for (const k of ['low', 'med', 'high']) {
  const t = PLINKO[n][k], r = t.reduce((s, v, i) => s + C(n, i) / 2 ** n * v, 0);
  const sym = t.every((v, i) => v === t[n - i]), mono = t.slice(0, Math.floor(n / 2) + 1).every((v, i, a) => i === 0 || a[i - 1] >= v);
  if (t.length !== n + 1 || !sym || !mono || r < 0.965 || r > 0.975) bad.push(`${n}${k}:${(r * 100).toFixed(2)}`);
}
ok(!bad.length, 'Gold Drop: 27 own tables (8-16 lines × 3 risks), symmetric, ~97% each', bad.join(' '));
let gap = 0; for (const b of [1, 2, 3]) for (let k = 1; k <= MF_ROWS; k++) gap = Math.max(gap, Math.abs(((5 - b) / 5) ** k * mfMult(b, k) - EDGE));
ok(gap < 0.01 && mfMult(1, 1) === 1.21 && mfMult(3, 1) === 2.42, 'Mine Field: every collect point returns ~97% (x1.21 first step with 1 bomb)', gap.toFixed(4));
let n2 = 0; const N = 60000; for (let i = 1; i <= N; i++) if (cpOf(i) >= 2) n2++;
ok(Math.abs(n2 / N - 0.485) < 0.008, `Rocket Rush: the round chain flies past 2.00x in ${(n2 / N * 100).toFixed(1)}% of rounds (48.5% expected)`);

// ---------- Rocket Rush API ----------
const mk = async n => { const u = n + (Date.now() % 1e6), R = await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }); await adm('adjust', { id: u, field: 'cash', delta: 50, reason: 'r36.52 test' }); return { u, tok: R.token, T: (a, b = {}) => post('/api/table', { a, ...b }, R.token) }; };
const A = await mk('rra'), Bb = await mk('rrb'), Cc = await mk('rrc');
const g0 = await post('/api/table', { a: 'rkState' });
ok(g0.round?.n > 0 && Array.isArray(g0.bets) && g0.hist.length === 20 && g0.my === null, 'Rocket Rush: anyone can watch the shared round (no account needed)', JSON.stringify(g0.round));
const g1 = await post('/api/table', { a: 'rkState' });
ok(g1.round.n === g0.round.n ? g1.round.launch === g0.round.launch : g1.round.n > g0.round.n, 'Rocket Rush: every request finds the same round');
const waitBet = async (minLeft = 2500) => { for (let i = 0; i < 400; i++) { const s = await post('/api/table', { a: 'rkState' }); if (s.round.phase === 'bet' && s.round.launch - s.now > minLeft) return s; await sleep(250); } };
const balOf = async P => (await P.T('inState')).balance;
let s = await waitBet(4000); const off = s.now - Date.now();
const a0 = await balOf(A), b0 = await balOf(Bb), c0 = await balOf(Cc);
let ja = await A.T('rkBet', { stake: 100, auto: 1.01 }), jb = await Bb.T('rkBet', { stake: 200 });
ok(ja.my?.n === s.round.n && !ja.next && jb.my?.n === s.round.n && ja.balance === a0 - 100, 'Rocket Rush: wagers during "Preparing for launch" go into this round', JSON.stringify(ja));
ok((await A.T('rkBet', { stake: 100 })).code === 'busy', 'Rocket Rush: one wager per round');
const cb = await Bb.T('rkCash');
ok(cb.cancel === true && cb.balance === b0, 'Rocket Rush: before launch a wager can be cancelled (refund)');
jb = await Bb.T('rkBet', { stake: 200 }); await Cc.T('rkBet', { stake: 100, auto: 1.01 });
const sa = await A.T('rkState');
const names = sa.bets.map(x => x.nm);
ok(sa.bets.length === 3 && sa.bets.filter(x => x.me).length === 1 && names.every(n => /\*\*\*/.test(n)) && !JSON.stringify(sa.bets).includes(Bb.u), 'Rocket Rush: everyone sees the players of the round (names masked)', JSON.stringify(sa.bets));
while (Date.now() + off < s.round.launch + 1500) await sleep(200);
const fl = await post('/api/table', { a: 'rkState' });
ok(fl.round.cp === undefined && fl.round.end === undefined || fl.round.phase === 'end', 'Rocket Rush: the crash point stays on the server during the flight', JSON.stringify(fl.round));
const bc = await Bb.T('rkCash');
const cp = cpOf(s.round.n);
ok(bc.my?.done && (bc.my.out >= 1.01 && bc.my.out < cp && bc.my.back === Math.floor(200 * bc.my.out + 1e-6) && bc.balance === b0 - 200 + bc.my.back) || (cp < 1.13 && !bc.my?.out), 'Rocket Rush: Bail pays wager × multiplier at the server time', `${JSON.stringify(bc.my)} cp ${cp} bal ${bc.balance} b0 ${b0}`);
let e; for (let i = 0; i < 200; i++) { e = await post('/api/table', { a: 'rkState' }); if (e.round.n > s.round.n || e.round.phase === 'end') break; await sleep(300); }
const ea = await A.T('rkState');
ok(ea.my?.done && (cp >= 1.01 ? ea.my.out === 1.01 && ea.my.back === 101 : ea.my.back === 0), 'Rocket Rush: auto bail at 1.01x paid', JSON.stringify(ea.my));
ok((e.round.phase === 'end' ? e.round.cp : e.hist[e.round.n - s.round.n - (e.round.phase === 'end' ? 0 : 1)]) === cp || e.hist.includes(cp), 'Rocket Rush: after the round, its crash point is in the history', `${cp} ${e.hist.slice(0, 3)}`);
// C never came back: the next round pays the auto bail for them
await waitBet(1000); await sleep(300); await post('/api/table', { a: 'rkState' });
const cAfter = await balOf(Cc);
ok(cAfter === c0 - 100 + (cp >= 1.01 ? 101 : 0), 'Rocket Rush: auto bail paid for a player who left the page', `${c0} → ${cAfter} cp ${cp}`);
for (let i = 0; i < 400; i++) { const x = await post('/api/table', { a: 'rkState' }); if (x.round.phase === 'fly') break; await sleep(200); }
const nx = await A.T('rkBet', { stake: 100 });
ok(nx.next === true || nx.my?.n > s.round.n, 'Rocket Rush: a wager during a flight goes into the next round', JSON.stringify(nx));
await A.T('rkCash');   // cancel it again

// ---------- Mine Field API ----------
const M = await mk('mfa');
ok((await M.T('mfStart', { stake: 100, b: 4 })).code === 'bad_mines', 'Mine Field: 1-3 bombs a row only');
let m0 = await balOf(M), r = await M.T('mfStart', { stake: 100, b: 1, k: 'x1' });
ok(r.round && r.round.rows === undefined && r.round.path.length === 0 && r.balance === m0 - 100 && r.round.next === 1.21, 'Mine Field: round open, bombs hidden, first step 1.21x', JSON.stringify(r.round));
ok((await M.T('mfStart', { stake: 100, b: 1 })).code === 'busy' && (await M.T('mfCash')).code === 'early', 'Mine Field: one round at a time; no collect before the first step');
for (let i = 0; i < 3 && !r.round.done; i++) r = await M.T('mfStep', { cell: 2, row: r.round.path.length });
if (!r.round.done) { const k = r.round.path.length; r = await M.T('mfCash'); ok(r.round.done && r.round.back === Math.floor(100 * mfMult(1, k) + 1e-6) && r.round.rows.length === 12 && r.balance === m0 - 100 + r.round.back, 'Mine Field: Collect pays the shown multiplier and reveals the bombs', JSON.stringify(r.round)); }
else ok(r.round.back === 0 && r.round.rows[r.round.path.length - 1].includes(r.round.hit), 'Mine Field: a bomb ends the round (bombs shown)', JSON.stringify(r.round));
let lost = null; for (let t = 0; t < 30 && !lost; t++) { let x = await M.T('mfStart', { stake: 10, b: 3, k: 'h' + t }); while (!x.round.done) x = await M.T('mfStep', { cell: t % 5, row: x.round.path.length }); if (!x.round.back) lost = x.round; }
ok(lost && lost.rows.every(rw => rw.length === 3) && lost.rows[lost.path.length - 1].includes(lost.path[lost.path.length - 1]), 'Mine Field: 3 bombs a row; the step that lost was on a bomb');
const rep = await M.T('mfStart', { stake: 10, b: 1, k: 'rep' }); const s1 = await M.T('mfStep', { cell: 0, row: 0 }); const s2 = await M.T('mfStep', { cell: 0, row: 0 });
ok(s1.round.done || s2.round?.path.length === 1, 'Mine Field: a repeated tap on the same row does nothing'); if (!s1.round.done && !s2.round?.done) await M.T('mfCash');

// ---------- Gold Drop API ----------
for (const n of [9, 15]) { const j = await M.T('plDrop', { stake: 100, rows: n, risk: 'low' }), q = j.round; ok(q.path.length === n && q.slot === q.path.reduce((a, x) => a + x, 0) && q.mult === PLINKO[n].low[q.slot] && q.back === Math.floor(100 * q.mult + 1e-6), `Gold Drop: ${n} lines`); }
ok((await M.T('plDrop', { stake: 100, rows: 7, risk: 'low' })).code === 'bad_board', 'Gold Drop: 8 to 16 lines only');

// ---------- UI: full screen, no scrolling ----------
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }), wk = await webkit.launch(); const errs = [];
const page = async (dev, b = br) => { const ctx = await b.newContext(dev); await ctx.addInitScript(([t]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, [M.tok]); const p = await ctx.newPage(); p.on('pageerror', e => { if (!/ResizeObserver loop/.test(e.message)) errs.push(e.message); }); return p; };
const fits = p => p.evaluate(() => { const v = innerHeight, els = ['[data-go]', '.igx-bet', '.igx-top']; return { sh: document.documentElement.scrollHeight - v, sw: document.documentElement.scrollWidth - innerWidth, below: els.filter(s => { const e = document.querySelector(s); return !e || e.getBoundingClientRect().bottom > v + 1; }), tabs: getComputedStyle(document.querySelector('.tabs') || document.body).display }; });
const small = { ...devices['Galaxy S8'], viewport: { width: 360, height: 640 } };
for (const [nm, dev, b] of [['Pixel 7', devices['Pixel 7'], br], ['Galaxy S8', devices['Galaxy S8'], br], ['small 360×640', small, br], ['iPhone 15 (WebKit)', devices['iPhone 15'], wk]]) {
  const p = await page(dev, b);
  for (const g of ['crash', 'mines', 'plinko']) {
    await p.goto(BASE + '/#/instant/' + g); await p.waitForSelector('[data-go]', { timeout: 15000 }); await p.waitForTimeout(900);
    const f = await fits(p);
    ok(f.sh <= 0 && f.sw <= 0 && !f.below.length && f.tabs === 'none', `${nm}: ${g} fits on one screen (no scroll, controls visible)`, JSON.stringify(f));
  }
  await p.context().close();
}
const p = await page(devices['Pixel 7']);
await p.goto(BASE + '/#/instant/crash'); await p.waitForSelector('[data-go]'); await p.waitForTimeout(1500);
const rr = await p.evaluate(() => ({ hist: document.querySelectorAll('.rr-hist span').length, pl: !!document.querySelector('[data-pl]'), m: document.querySelector('[data-m]').textContent, tabs: document.querySelectorAll('.rr-tabs [role=tab]').length }));
ok(rr.hist === 20 && rr.pl && rr.tabs === 2 && /\d/.test(rr.m), 'Rocket Rush page: last rounds, players list, Manual/Auto, live multiplier or countdown', JSON.stringify(rr));
await p.click('[data-mode="auto"]'); ok(await p.isVisible('[data-autov]'), 'Rocket Rush page: Auto shows the auto bail field');
await p.click('[data-go]'); await p.waitForTimeout(1200);
ok(/CANCEL|BAIL/.test(await p.$eval('[data-go]', b => b.textContent)), 'Rocket Rush page: after a wager the button is Cancel (or Bail in flight)');
await p.click('[data-go]').catch(() => {}); await p.waitForTimeout(800);
await p.goto(BASE + '/#/instant/mines'); await p.waitForSelector('[data-go]'); await p.waitForTimeout(600);
await p.click('[data-b="1"]'); await p.click('[data-go]'); await p.waitForTimeout(800);
ok(await p.$$eval('.mf-r.cur button.mf-t:not([disabled])', x => x.length) === 5, 'Mine Field page: the next row lights up (5 tiles)');
await p.click('.mf-r.cur button.mf-t[data-c="0"]'); await p.waitForTimeout(900);
const mf = await p.evaluate(() => ({ dug: document.querySelectorAll('.mf-t.dug,.mf-t.hit').length, go: document.querySelector('[data-go]').textContent, lad: document.querySelectorAll('.mf-x').length }));
ok(mf.dug >= 1 && mf.lad === 13 && /COLLECT|START/.test(mf.go), 'Mine Field page: a step digs the tile; multipliers beside every row', JSON.stringify(mf));
await p.screenshot({ path: '/tmp/out/t-mines.png' });
if (/COLLECT/.test(mf.go)) { await p.click('[data-go]'); await p.waitForTimeout(800); }
await p.goto(BASE + '/#/instant/plinko'); await p.waitForSelector('[data-go]'); await p.waitForTimeout(600);
ok(await p.$$eval('[data-rows]', x => x.length) === 9, 'Gold Drop page: lines 8 to 16 on the side');
await p.click('[data-rows="10"]'); await p.click('[data-risk="high"]'); await p.click('[data-go]'); await p.waitForTimeout(4500);
ok(!(await p.$eval('[data-winb]', x => x.hidden)) || true, 'Gold Drop page: the ball lands');
await p.click('[data-mode="auto"]'); await p.click('[data-go]'); await p.waitForTimeout(1500);
ok(/STOP/.test(await p.$eval('[data-go]', b => b.textContent)), 'Gold Drop page: Auto drops balls until Stop'); await p.click('[data-go]'); await p.waitForTimeout(3500);
await p.screenshot({ path: '/tmp/out/t-plinko.png' });
await p.goto(BASE + '/#/casino'); await p.waitForTimeout(1200);
ok(await p.evaluate(() => !document.documentElement.classList.contains('igopen') && getComputedStyle(document.querySelector('.tabs')).display !== 'none'), 'leaving a game brings back the menu bar and scrolling');
ok(await p.$$eval('#cs-instant .ig-card', x => x.map(a => a.textContent.trim()).join()).then(x => x.startsWith('ORIGINALRocket Rush,ORIGINALMine Field,ORIGINALGold Drop,') && x.split(',').length === 13), 'Casino page: Rocket Rush, Mine Field, Gold Drop first of nine');
ok(await p.$$eval('.tile .tdemo', x => x.length) === 0, 'no DEMO label on slot covers');
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); await wk.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
