// r31 (3): play levels — thresholds, progress that never goes down, daily bonus, persistence after reload, UI card and avatar frame (Chrome iPhone 13 profile, emulation).
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
let ok = 0, bad = 0; const T = (n, c, x = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const PORT = 8773; const srv = spawn('node', ['tests/serve.mjs', root + 'demo-app', String(PORT)], { cwd: root, env: { ...process.env, VGD_LOCAL_FILE: '/tmp/levels-db.json' }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ ...devices['iPhone 13'] });
await c.addInitScript(() => { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const U = `http://localhost:${PORT}`;
await p.goto(U + '/#/'); await p.waitForTimeout(1500);
const L = await p.evaluate(async () => { const m = await import('/js/levels.js'); return { names: m.LEVELS.map(l => l.name), ats: m.LEVELS.map(l => l.at) }; });
T('five levels Bronze → Diamond with rising thresholds', L.names.join() === 'Bronze,Silver,Gold,Platinum,Diamond' && L.ats.every((x, i, a) => !i || x > a[i - 1]));
const th = await p.evaluate(async () => { const m = await import('/js/levels.js'); const f = c => m.levelOf(c).name; return [f(0), f(499999), f(500000), f(2499999), f(2500000), f(10000000), f(49999999), f(50000000)].join(); });
T('thresholds switch exactly at the limits', th === 'Bronze,Bronze,Silver,Silver,Gold,Platinum,Platinum,Diamond', th);
const pr = await p.evaluate(async () => { const m = await import('/js/levels.js'); const a = m.progress(250000), z = m.progress(60000000); return { pct: a.pct, next: a.next.name, toNext: a.toNext, top: z.pct, topNext: z.next }; });
T('progress is a share of the way to the next level', pr.pct === 50 && pr.next === 'Silver' && pr.toNext === 250000 && pr.top === 100 && pr.topNext === null, JSON.stringify(pr));
// wagers: only grow, whole cents, bad input ignored
const w = await p.evaluate(async () => { const m = await import('/js/levels.js'); const o = []; const t0 = m.wagered(); m.addWager(1.005 * 0 + 0.2); o.push(m.wagered() - t0); m.addWager(-5); m.addWager(NaN); m.addWager(0); o.push(m.wagered() - t0); const hist = []; for (const s of [1, 0.2, 5, 100, 0.01]) { m.addWager(s); hist.push(m.wagered()); } return { o, mono: hist.every((x, i) => !i || x > hist[i - 1]), whole: Number.isInteger(m.wagered()) }; });
T('a 0.20 stake adds 20 cents; negative, NaN and zero stakes are ignored', w.o[0] === 20 && w.o[1] === 20, JSON.stringify(w.o));
T('the total only goes up and stays in whole cents', w.mono && w.whole);
const up = await p.evaluate(async () => { const m = await import('/js/levels.js'); const r = m.addWager(5000); return r && r.name; });
T('crossing a threshold returns the new level (Silver at €5,000)', up === 'Silver', String(up));
T('the daily bonus grows with the level', await p.evaluate(async () => { const m = await import('/js/levels.js'); const d = m.LEVELS.map(l => l.daily); return d.every((x, i) => !i || x > d[i - 1]) && m.dailyAmount() === 500; }));
// persistence
await p.reload(); await p.waitForTimeout(1200);
T('level and progress survive a reload', await p.evaluate(async () => { const m = await import('/js/levels.js'); return m.levelOf(m.wagered()).name === 'Silver' && m.wagered() >= 500000; }));
// UI: VIP page + menu card
await p.goto(U + '/#/vip'); await p.waitForTimeout(900);
T('VIP page shows the level card with the current level', (await p.locator('[data-lvl-name]').innerText()) === 'Silver' && (await p.locator('[data-lvlcard]').count()) === 1);
const bar = await p.locator('[data-lvlcard] [role=progressbar]').getAttribute('aria-valuenow');
T('progress bar has a value for screen readers', Number(bar) >= 0 && Number(bar) <= 100, bar);
const before = await p.evaluate(() => JSON.parse(localStorage.getItem('vegas-games-demo-v2')).guest.demo);
await p.click('[data-lvl-claim]'); await p.waitForTimeout(400);
const after = await p.evaluate(() => JSON.parse(localStorage.getItem('vegas-games-demo-v2')).guest.demo);
T('claiming adds the Silver bonus once', Math.round((after - before) * 100) === 50000, String(after - before));
T('the button is disabled after claiming', await p.locator('[data-lvl-claim]').isDisabled());
await p.reload(); await p.waitForTimeout(900);
T('the bonus cannot be claimed twice on the same day', await p.locator('[data-lvl-claim]').isDisabled());
await p.goto(U + '/#/menu'); await p.waitForTimeout(800);
T('the account menu shows the same single card', (await p.locator('[data-lvlcard]').count()) === 1);
// a real Demo spin in a game raises the total by its stake
await p.evaluate(() => { const k = 'vegas-games-demo-v2', j = JSON.parse(localStorage.getItem(k)); j.tut = 1; (j.settings ||= {}).sound = false; localStorage.setItem(k, JSON.stringify(j)); localStorage.setItem('vg-tut', '1'); });
await p.goto(U + '/#/game/golden-book?demo'); await p.waitForTimeout(1800);
await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
const w0 = await p.evaluate(() => JSON.parse(localStorage.getItem('vegas-games-demo-v2')).guest.lvl.w);
await p.locator('[data-spin]').click(); await p.waitForTimeout(5500);
const rr = await p.evaluate(() => { const g = JSON.parse(localStorage.getItem('vegas-games-demo-v2')).guest; return [g.lvl.w, g.rounds[0] && g.rounds[0].stake]; });
T('one paid spin adds exactly its stake in cents', rr[1] > 0 && rr[0] - w0 === Math.round(rr[1] * 100), `stake ${rr[1]}, +${rr[0] - w0} cents`);
T('no page errors', !errs.length, errs[0] || '');
await b.close(); srv.kill(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
