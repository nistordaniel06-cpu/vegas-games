// r31 (7): advanced autoplay — counts, stop on win size / balance drop / bonus, always-visible STOP, pause by reality check, Turbo. Chrome iPhone 13 profile (emulation).
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
let ok = 0, bad = 0; const T = (n, c, x = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const A = await import(root + 'demo-app/js/autoplay.js');
// ---- pure rules ----
T('counts are 10 / 25 / 50 / 100', A.COUNTS.join() === '10,25,50,100');
const base = { stake: 0.2, win: 0, startBalance: 100, balance: 100, bonus: false };
const c0 = A.cfgOf({}); T('defaults: no win rule, no drop rule, stop on bonus', c0.win === 0 && c0.drop === 0 && c0.bonus === true);
T('invalid saved values fall back to safe ones', JSON.stringify(A.cfgOf({ win: 7, drop: -3, bonus: 'x' })) === JSON.stringify({ win: 0, drop: 0, bonus: true }));
T('condition 1 — win of N× stake: stops at exactly N×, not below', A.stopReason({ win: 20, drop: 0, bonus: false }, { ...base, win: 4 }) !== null && A.stopReason({ win: 20, drop: 0, bonus: false }, { ...base, win: 3.99 }) === null && A.stopReason({ win: 20, drop: 0, bonus: false }, { ...base, win: 0 }) === null);
T('condition 2 — balance drop: stops at exactly the drop, not below', A.stopReason({ win: 0, drop: 10, bonus: false }, { ...base, balance: 90 }) !== null && A.stopReason({ win: 0, drop: 10, bonus: false }, { ...base, balance: 90.01 }) === null && A.stopReason({ win: 0, drop: 10, bonus: false }, { ...base, balance: 120 }) === null);
T('condition 3 — bonus: stops when a bonus starts, and only if the rule is on', A.stopReason({ win: 0, drop: 0, bonus: true }, { ...base, bonus: true }) !== null && A.stopReason({ win: 0, drop: 0, bonus: false }, { ...base, bonus: true }) === null);
T('with every rule off nothing stops it', A.stopReason({ win: 0, drop: 0, bonus: false }, { ...base, win: 500, balance: 0, bonus: true }) === null);
T('the reason names the rule that fired', /20× your stake/.test(A.stopReason({ win: 20, drop: 0, bonus: false }, { ...base, win: 5 })) && /€10/.test(A.stopReason({ win: 0, drop: 10, bonus: false }, { ...base, balance: 80 })) && /bonus/.test(A.stopReason({ win: 0, drop: 0, bonus: true }, { ...base, bonus: true })));
// ---- in the game ----
const PORT = 8777; const srv = spawn('node', ['tests/serve.mjs', root + 'demo-app', String(PORT)], { cwd: root, env: { ...process.env, VGD_LOCAL_FILE: '/tmp/autoplay7-db.json' }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const today = new Date().toISOString().slice(0, 10), U = `http://localhost:${PORT}`, KEY = 'vegas-games-demo-v2';
async function game(bet, cfg, fixture) {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.addInitScript(([d, bet, cfg, fx, KEY]) => { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', d); if (bet) localStorage.setItem('vg-bet', bet);
    localStorage.setItem(KEY, JSON.stringify({ settings: { sound: false, lang: 'en', motion: 'system', motionV: 2, speed: 3, autoCfg: cfg || undefined }, tut: 1, guest: { demo: 5000, favorites: [] } })); if (fx) window.__vgFixture = { 'golden-book': fx }; }, [today, bet, cfg, fixture, KEY]);
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(U + '/#/game/golden-book?demo'); await p.waitForTimeout(2200);
  await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click())); return p;
}
const log = p => p.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)).guest.rounds || [], KEY);
async function start(p, n) { await p.tap('[data-auto]'); await p.waitForTimeout(400); await p.locator(`.vopt[data-n="${n}"]`).click(); }
async function untilStopped(p, max = 150000) { const t0 = Date.now(); while (Date.now() - t0 < max) { await p.evaluate(() => document.querySelectorAll('.bigwin2 [data-skip]').forEach(x => x.click())); if (await p.locator('[data-autostop]').isHidden()) { await p.waitForTimeout(1500); await p.evaluate(() => document.querySelectorAll('.bigwin2 [data-skip]').forEach(x => x.click())); if (await p.locator('[data-autostop]').isHidden()) return true; } await p.waitForTimeout(400); } return false; }
// 1) the menu offers the rules and the four counts; choices are remembered
let p = await game(0.2, { win: 0, drop: 0, bonus: false });
await p.tap('[data-auto]'); await p.waitForTimeout(500);
T('the autoplay menu has the four counts and the three stop rules', (await p.locator('.vopt[data-n]').evaluateAll(a => a.map(x => x.dataset.n))).join() === '10,25,50,100' && (await p.locator('[data-aw]').count()) === 5 && (await p.locator('[data-ad]').count()) === 5 && (await p.locator('[data-ab]').count()) === 2);
await p.click('[data-aw="50"]'); await p.click('[data-ad="25"]'); await p.click('[data-ab="true"]');
const sv = await p.evaluate(KEY => JSON.parse(localStorage.getItem(KEY)).settings.autoCfg, KEY);
T('the chosen rules are saved', sv.win === 50 && sv.drop === 25 && sv.bonus === true, JSON.stringify(sv));
await p.context().close();
// 2) 10 rounds at Turbo, rules off: exactly 10 paid rounds, STOP visible the whole time
p = await game(0.2, { win: 0, drop: 0, bonus: false });
await start(p, 10); await p.waitForTimeout(1200);
T('while autoplay runs the STOP button is on screen with the spins left', await p.locator('[data-autostop]').isVisible() && /STOP AUTOPLAY · \d+ left/.test(await p.locator('[data-autostop]').innerText()));
const done = await untilStopped(p); const L = await log(p);
T('Turbo: 10 spins run and it ends by itself (paid rounds = 10)', done && L.filter(r => !r.free).length === 10, `${L.filter(r => !r.free).length} paid, ${L.filter(r => r.free).length} free`);
T('no page errors (10-round run)', !p.errs.length, p.errs[0] || ''); await p.context().close();
// 3) STOP while running and the pause by a reality check
p = await game(0.2, { win: 0, drop: 0, bonus: false });
await start(p, 100); await p.waitForTimeout(2500);
await p.evaluate(() => document.querySelectorAll('.bigwin2 [data-skip]').forEach(x => x.click()));
await p.locator('[data-autostop]').click(); await p.waitForTimeout(3500);
const n1 = (await log(p)).length; await p.waitForTimeout(3500);
T('the STOP button stops autoplay (no new rounds afterwards)', await p.locator('[data-autostop]').isHidden() && (await log(p)).length === n1 && n1 < 100, `${n1} rounds`);
await start(p, 100); await p.waitForTimeout(2500);
await p.evaluate(() => window.dispatchEvent(new Event('vg:pause'))); await p.waitForTimeout(3500);
const n2 = (await log(p)).length; await p.waitForTimeout(3500);
T('a reality check / time limit (vg:pause) stops autoplay', await p.locator('[data-autostop]').isHidden() && (await log(p)).length === n2);
await p.context().close();
// 4) STOP stays on top of the big-win screen
p = await game(0.2, { win: 0, drop: 0, bonus: false });
await start(p, 100); await p.waitForTimeout(1500);
await p.evaluate(() => document.querySelector('.game').__celebrate(30, 0.2)); await p.waitForTimeout(600);
const top = await p.evaluate(() => { const b = document.querySelector('[data-autostop]'), r = b.getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return e === b; });
T('the STOP button is above the big-win screen', top); await p.context().close();
// 5) condition 2 in the game (stake €5): stops at the first round where the balance is €10 below the start
p = await game(5, { win: 0, drop: 10, bonus: false });
await start(p, 100); const d2 = await untilStopped(p); const L2 = await log(p).then(a => [...a].reverse());
let bal = 0, first = -1; L2.forEach((r, i) => { bal += r.win - (r.free ? 0 : r.stake); if (first < 0 && bal <= -10 + 1e-9) first = i; });
T('drop rule: stops right after the round that takes the balance €10 down', d2 && (first >= 0 ? L2.length === first + 1 : L2.length >= 1), `${L2.length} rounds, crossing at ${first + 1}`);
await p.context().close();
// forced rounds come from the real rules engine: search for one with the wanted outcome, then replay it on every spin (window.__vgRound)
async function forced(p, want) {
  return p.evaluate(async want => { const m = await import('/js/v2/index.js'), def = m.RULES['golden-book'], k = m.kOf(def); let rd = null;
    for (let i = 0; i < 60000 && !rd; i++) { const r = m.playRound('golden-book', 0.2, Math.random, { k, paid: true }); const trig = !!r.steps[0].trigger; if (want === 'bonus' ? trig : (!trig && r.total / 0.2 >= 10)) rd = r; }
    if (!rd) return null; window.__vgRound = { 'golden-book': rd }; return { total: rd.total, trig: !!rd.steps[0].trigger, steps: rd.steps.length }; }, want);
}
// 6) condition 1 in the game: a forced round paying 10× or more stops autoplay after that round
p = await game(0.2, { win: 10, drop: 0, bonus: false });
const f1 = await forced(p, 'win'); T('a forced round paying ≥10× was found in the real engine', !!f1 && f1.total / 0.2 >= 10, JSON.stringify(f1));
await start(p, 100); const d3 = await untilStopped(p); const L3 = await log(p);
T('win rule: autoplay stops right after the big win (one paid round)', d3 && L3.filter(r => !r.free).length === 1 && L3[0].win / L3[0].stake >= 10, `${L3.length} round(s)`);
await p.waitForTimeout(3000); T('and does not start another round afterwards', (await log(p)).length === L3.length);
await p.context().close();
// 7) condition 3 in the game: a forced round that starts the free spins stops autoplay (the feature plays out inside that one round)
p = await game(0.2, { win: 0, drop: 0, bonus: true });
const f2 = await forced(p, 'bonus'); T('a forced bonus round was found in the real engine', !!f2 && f2.trig && f2.steps > 1, JSON.stringify(f2));
await start(p, 100); const d4 = await untilStopped(p, 120000); const L4 = await log(p);
T('bonus rule: autoplay stops when the bonus starts (one paid round)', d4 && L4.filter(r => !r.free).length === 1, `${L4.length} round(s)`);
await p.waitForTimeout(3000); T('and does not start another round afterwards', (await log(p)).length === L4.length);
await p.context().close();
// 8) the same forced bonus with the rule on "keep going": autoplay carries on past it
p = await game(0.2, { win: 0, drop: 0, bonus: false });
await forced(p, 'bonus'); await start(p, 10);
for (let t0 = Date.now(); Date.now() - t0 < 150000 && (await log(p)).length < 2; ) { await p.evaluate(() => document.querySelectorAll('.bigwin2 [data-skip]').forEach(x => x.click())); await p.waitForTimeout(500); }
T('bonus rule off: autoplay keeps going after a bonus round (a 2nd round starts)', (await log(p)).length >= 2, `${(await log(p)).length} rounds`);
await p.context().close();
await b.close(); srv.kill(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
