// Live tables in the browser (Chrome with the iPhone 13 profile): lobby, multiplayer roulette (two players, one wheel),
// multiplayer blackjack (three seats). Real time, so it takes about a minute.  node tests/mp-ui.mjs [base] [out]
import fs from 'node:fs';
import { chromium, devices } from 'playwright-core';
const [BASE = 'http://localhost:8765', OUT = '/tmp/mp'] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
async function post(path, b, t) { const r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) }); const j = await r.json().catch(() => ({})); return { ...j, _s: r.status }; }
const reg = async u => (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const T = (a, b, t) => post('/api/table', { a, ...b }, t);
const tag = Date.now() % 1e6, errs = [];
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
async function phone(tok, w = 393) {
  const c = await br.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 800 } });
  await c.addInitScript(t => localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en' } })), tok);
  await c.addInitScript(() => { try { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); } catch {} });
  const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); return p;
}
const [ta, tb, tc] = await Promise.all(['mpa', 'mpb', 'mpc'].map(n => reg(n + tag)));
const pa = await phone(ta);
// lobby
await pa.goto(BASE + '/#/table/live'); await pa.waitForSelector('.lc', { timeout: 8000 });
ok(await pa.locator('.lc').count() === 13 && await pa.locator('.lc[data-id=rl1]').count() === 1 && await pa.locator('.lc[data-id=bj1]').count() === 1, 'lobby lists every live table (r36.58: 13 tables with Lightning Baccarat, roulette and blackjack included)');
await pa.screenshot({ path: OUT + '/lobby.png' });
// the home page links to it
await pa.goto(BASE + '/#/'); await pa.waitForSelector('.evc.ev-live'); ok(await pa.locator('a.evc.ev-live[href="#/table/live"]').isVisible(), 'home has the Live Tables card (r36.65 event cards)');
// roulette: A on screen, B and C by API
await pa.goto(BASE + '/#/table/roulette?live=rl1'); await pa.waitForSelector('[data-lvt]', { timeout: 8000 });
for (let i = 0; i < 80; i++) { const t = (await T('mpState', { table: 'rl1' }, tb)).table; if (t.phase === 'bet' && t.left > 14000) break; await new Promise(r => setTimeout(r, 700)); }
await T('mpRlBet', { table: 'rl1', bets: [{ k: 'black', c: 1000 }], rid: 'b1' }, tb); await T('mpRlBet', { table: 'rl1', bets: [{ k: 'n:7', c: 500 }], rid: 'c1' }, tc);
await pa.waitForTimeout(1500);
await pa.click('.rb [data-k="red"]'); await pa.waitForTimeout(900);   // r36.11 table
const st = await T('mpState', { table: 'rl1' }, ta);
ok(st.table.mine.length === 1 && st.table.mine[0].k === 'red', 'a chip tapped on screen reaches the server', JSON.stringify(st.table.mine));
ok(await pa.locator('.lv-pl .lp').count() >= 3, 'players strip shows all three players');
await pa.screenshot({ path: OUT + '/roulette-bet.png' });
const hasW = n => pa.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
ok(await hasW(), 'no horizontal overflow (roulette)');
// wait for the spin to start and end
await pa.waitForFunction(() => document.querySelector('.rl.spin'), null, { timeout: 40000 }); await pa.screenshot({ path: OUT + '/roulette-spin.png' });
await pa.waitForFunction(() => document.querySelector('.rl.res'), null, { timeout: 20000 }); await pa.screenshot({ path: OUT + '/roulette-result.png' });
const after = await T('mpState', { table: 'rl1' }, ta);
ok(after.table.hist.length >= 1 && (await pa.locator('[data-last] span').count()) >= 1, 'result added to the shared history');
const n = after.table.hist[0], shown = await pa.textContent('.rl-ball'); ok(String(n) === shown.trim(), 'the number on screen is the server number', `${n} vs ${shown}`);
// blackjack
const pb = await phone(tb); await pb.goto(BASE + '/#/table/blackjack?live=bj1'); await pb.waitForSelector('[data-sit]', { timeout: 8000 });
await T('mpBjSit', { table: 'bj1', seat: 0 }, ta); await T('mpBjSit', { table: 'bj1', seat: 4 }, tc);
await pb.waitForTimeout(1500); await pb.click('[data-sit="2"]'); await pb.waitForSelector('[data-add]', { timeout: 5000 });
await pb.click('[data-add="1000"]'); await pb.waitForTimeout(800);
await T('mpBjBet', { table: 'bj1', bet: 2000, rid: 'x1' }, ta); await T('mpBjBet', { table: 'bj1', bet: 500 + 500, rid: 'x2' }, tc);
ok((await T('mpState', { table: 'bj1' }, tb)).table.myBet === 1000, 'blackjack: bet from the screen reaches the server');
await pb.screenshot({ path: OUT + '/bj-bet.png' }); ok(await pb.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow (blackjack)');
await pb.waitForFunction(() => /turn|Your turn|is playing|Dealer|Next round/.test(document.querySelector('[data-info]')?.textContent || ''), null, { timeout: 30000 });
await pb.waitForTimeout(1200); await pb.screenshot({ path: OUT + '/bj-play.png' });
const seatsShown = await pb.locator('.lb-st:not(.empty)').count(); ok(seatsShown >= 3, 'blackjack: three players seated on screen (the shared test DB may already hold others)', String(seatsShown));
ok(await pb.locator('.lb-mine .pc:not(.ghost)').count() >= 2, 'blackjack: my two cards are visible (r36.60: big, in Your hand)');
// drive everyone to the end of the round by API so the screen reaches the result
for (let i = 0; i < 60; i++) {
  const s = (await T('mpState', { table: 'bj1' }, tb)).table; if (s.phase !== 'play') break;
  const ti = s.seats.findIndex(x => x?.turn), tok = [ta, tb, tc][{ 0: 0, 2: 1, 4: 2 }[ti]];
  if (ti === 2 && s.options) { await pb.click('[data-act="stand"]'); await pb.waitForTimeout(1200); } else await T('mpBjAct', { table: 'bj1', act: 'stand', round: s.roundId, turn: s.turnNo, rid: 'z' + i }, tok);
}
await pb.waitForFunction(() => /Next round/.test(document.querySelector('[data-info]')?.textContent || ''), null, { timeout: 25000 }); await pb.screenshot({ path: OUT + '/bj-result.png' });
ok(await pb.locator('.lb-dealer .pc').count() >= 2 && (await pb.locator('.lb-dealer .pcback').count()) === 0, 'blackjack: dealer cards are all face up at the end');
ok(errs.length === 0, 'no page errors', errs.join(' | '));
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
