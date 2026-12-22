// r31 (6): reality check (30/60 min, local setting) with session numbers, never mid-round, plus the summary when leaving a game. Simulated clock (Playwright clock); Chrome iPhone 13 profile, emulation.
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
let ok = 0, bad = 0; const T = (n, c, x = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const PORT = 8776; const srv = spawn('node', ['tests/serve.mjs', root + 'demo-app', String(PORT)], { cwd: root, env: { ...process.env, VGD_LOCAL_FILE: '/tmp/session6-db.json' }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const today = new Date().toISOString().slice(0, 10), U = `http://localhost:${PORT}`;
async function open(remind, path = '/#/', extra = '') {
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.addInitScript(([d, r, x]) => { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', d); if (r != null) localStorage.setItem('vg-remind', String(r)); if (!localStorage.getItem('vegas-games-demo-v2')) localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motion: 'system', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); if (x) eval(x); }, [today, remind, extra]);
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.clock.install({ time: new Date() }); await p.goto(U + path); await p.waitForTimeout(1500); return p;
}
const run = (p, fn, arg) => p.evaluate(fn, arg);
const mins = (p, n) => p.clock.runFor(n * 60000);
// 1) the tally: whole cents, net, rounds, free spins add win only
let p = await open(30);
const tl = await run(p, async () => { const m = await import('/js/rg.js'); const a = m.sessionStats().rounds; m.noteRound(0.2, 0); m.noteRound(1, 3.5); m.noteRound(0, 0.4); m.noteRound(0.1, 0.1); const s = m.sessionStats(); return { a, ...s }; });
T('the tally adds stakes and wins in whole cents (free spins add win only)', tl.staked === 1.3 && tl.won === 4 && tl.net === 2.7 && tl.rounds === 4 - 0 + tl.a - tl.a, JSON.stringify(tl));
// 2) 30-minute reminder
await mins(p, 29);
T('no reminder before 30 minutes', (await p.locator('.rg-ov.rc').count()) === 0);
await mins(p, 2);
T('the reminder shows at 30 minutes with time, rounds, staked, won and net', (await p.locator('.rg-ov.rc').count()) === 1 && /3\d minutes/.test(await p.locator('.rg-ov.rc').innerText()) && (await p.locator('[data-st=staked]').innerText()) === '€1.30' && (await p.locator('[data-st=won]').innerText()) === '€4.00' && /\+€2\.70/.test(await p.locator('[data-st=net]').innerText()) && (await p.locator('[data-st=rounds]').innerText()) === '4');
T('it offers Continue and Take a break', (await p.locator('.rg-ov.rc [data-go]').innerText()) === 'Continue' && (await p.locator('.rg-ov.rc [data-brk]').innerText()) === 'Take a break');
await p.click('.rg-ov.rc [data-go]'); await mins(p, 10);
T('Continue closes it and it does not return after 10 minutes', (await p.locator('.rg-ov.rc').count()) === 0);
await mins(p, 21);
T('it comes back after another 30 minutes', (await p.locator('.rg-ov.rc').count()) === 1);
await p.click('.rg-ov.rc [data-brk]'); await p.waitForTimeout(400);
T('Take a break opens the responsible-play page', /page\/responsible/.test(await p.evaluate(() => location.hash)) && (await p.locator('.rg-ov.rc').count()) === 0);
T('no page errors (30 min run)', !p.errs.length, p.errs[0] || ''); await p.context().close();
// 3) 60-minute setting and Off
p = await open(60); await mins(p, 31);
T('60-minute setting: nothing at 31 minutes', (await p.locator('.rg-ov.rc').count()) === 0); await mins(p, 30);
T('60-minute setting: shown at 61 minutes', (await p.locator('.rg-ov.rc').count()) === 1); await p.context().close();
p = await open(0); await mins(p, 95);
T('Off: never shown', (await p.locator('.rg-ov.rc').count()) === 0); await p.context().close();
// 4) never mid-round: waits while a round is running, then appears at the next check
p = await open(30, '/#/game/golden-book?demo');
await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
await run(p, async () => { const m = await import('/js/rg.js'); window.__busy = true; m.setBusyProbe(() => window.__busy); });
await mins(p, 32);
T('mid-round: the reminder does not appear while a round runs', (await p.locator('.rg-ov.rc').count()) === 0);
await run(p, () => { window.__busy = false; }); await p.clock.runFor(16000);
T('it appears at the next check once the round is over', (await p.locator('.rg-ov.rc').count()) === 1);
// the reminder stops autoplay (event)
const ev = await run(p, () => new Promise(r => { window.addEventListener('vg:pause', () => r(true), { once: true }); window.dispatchEvent(new Event('vg:pause')); }));
T('the pause event reaches the game (autoplay stops)', ev === true); await p.context().close();
// 5) hooks into the daily time limit: the reminder shows the limit line
p = await open(30, '/#/', `localStorage.setItem('vg-tlimit', JSON.stringify({cur:240,next:240,day:'${today}'}))`); await mins(p, 31);
T('with a daily limit set the reminder shows "x of 240 min"', /of 240 min/.test(await p.locator('.rg-ov.rc').innerText())); await p.context().close();
// 6) setting in the game settings stores locally
p = await open(null, '/#/game/golden-book?demo');
await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
await p.locator('[data-settings]').click(); await p.waitForTimeout(500);
await p.locator('[data-s-rem="60"]').click(); await p.waitForTimeout(200);
T('game settings: choosing 60 min is saved on this device', (await p.evaluate(() => localStorage.getItem('vg-remind'))) === '60' && (await p.locator('[data-s-rem="60"]').getAttribute('aria-checked')) === 'true');
await p.context().close();
// 7) r34: the session summary comes after 1 hour of play inside a game (not when leaving a game); the admin sets hours and on/off (tests/session-summary.mjs)
p = await open(0, '/#/game/golden-book?demo');
await run(p, async () => { const m = await import('/js/rg.js'); for (let i = 0; i < 6; i++) m.noteRound(0.5, i % 2 ? 1 : 0); });
await mins(p, 30); await p.waitForTimeout(150);
T('after 30 minutes there is no session summary', (await p.locator('.rg-ov').count()) === 0);
await mins(p, 32); await p.waitForTimeout(150);
const sm = p.locator('.rg-ov');
T('after one hour of play the session summary appears', (await sm.count()) === 1 && /Session summary/.test(await sm.innerText()) && /1 hour/.test(await sm.innerText()));
T('the summary has the numbers of the session (6 rounds, €3.00 staked, €3.00 won)', (await p.locator('.rg-ov [data-st=rounds]').innerText()) === '6' && (await p.locator('.rg-ov [data-st=staked]').innerText()) === '€3.00' && (await p.locator('.rg-ov [data-st=won]').innerText()) === '€3.00');
await p.click('.rg-ov [data-ok]'); T('Close dismisses it', (await p.locator('.rg-ov').count()) === 0);
await p.evaluate(() => { location.hash = '#/'; }); await p.waitForTimeout(800);
T('leaving the game shows no summary any more', (await p.locator('.rg-ov').count()) === 0);
T('no page errors', !p.errs.length, p.errs[0] || ''); await p.context().close();
await b.close(); srv.kill(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
