// Welcome gift: 3 days of growing demo credits, then a comeback gift after 3+ days away; once per day, never for signed-in players.
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const PORT = 8799, KEY = 'vegas-games-demo-v2'; let pass = 0, fail = 0;
const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + e.message.split('\n')[0]); } };
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, String(PORT)], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: '/tmp/welcome.json' } });
await new Promise(r => setTimeout(r, 900));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ ...devices['iPhone 13'] });
await c.addInitScript(k => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ settings: { sound: false, lang: 'en', motion: 'system', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); }, KEY);
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const U = `http://localhost:${PORT}/#/`, guest = () => p.evaluate(k => JSON.parse(localStorage.getItem(k)).guest, KEY);
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const unit = await (async () => { await p.goto(U); const m = await p.evaluate(async () => import('/js/welcome.js').then(w => { const o = (g, t) => w.welcomeOffer(g, t); return [o({}, '2026-05-10'), o({ welcome: { day: 1, last: '2026-05-10', seen: '2026-05-10' } }, '2026-05-10'), o({ welcome: { day: 1, last: '2026-05-10', seen: '2026-05-10' } }, '2026-05-11'), o({ welcome: { day: 3, last: '2026-05-12', seen: '2026-05-12' } }, '2026-05-14'), o({ welcome: { day: 3, last: '2026-05-12', seen: '2026-05-12' } }, '2026-05-15'), o({ welcome: { day: 3, last: '2026-05-12', seen: '2026-05-12', back: '2026-05-15' } }, '2026-05-15')]; })); return m; })();
await ok('rules: day 1, none after claiming today, day 2, no comeback after 2 days, comeback after 3, none twice', () => {
  assert.deepEqual(unit[0], { kind: 'welcome', day: 1, amount: 1000 }); assert.equal(unit[1], null); assert.deepEqual(unit[2], { kind: 'welcome', day: 2, amount: 2000 });
  assert.equal(unit[3], null); assert.deepEqual(unit[4], { kind: 'back', away: 3, amount: 1500 }); assert.equal(unit[5], null);
});
await p.evaluate(() => { sessionStorage.clear(); }); await p.goto(U + 'slots'); await p.goto(U); await p.reload(); await p.waitForTimeout(2200);
await ok('a new player sees the welcome gift and collects day 1', async () => {
  assert.match(await p.locator('.modal').innerText(), /Welcome gift[\s\S]*DAY 1[\s\S]*DAY 3/);
  await p.locator('[data-wclaim]').click(); await p.waitForTimeout(1800);
  const g = await guest(); assert.equal(g.demo, 6000); assert.equal(g.welcome.day, 1);
});
await ok('it does not come back the same day', async () => { await p.evaluate(() => sessionStorage.clear()); await p.reload(); await p.waitForTimeout(2200); assert.equal(await p.locator('.modal').count(), 0); });
await ok('next day: day 2 gives 2000', async () => {
  await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.guest.welcome.last = '2000-01-01'; s.guest.welcome.seen = '2000-01-01'; localStorage.setItem(k, JSON.stringify(s)); sessionStorage.clear(); }, KEY);
  await p.reload(); await p.waitForTimeout(2200); await p.locator('[data-wclaim]').click(); await p.waitForTimeout(1800);
  const g = await guest(); assert.equal(g.demo, 8000); assert.equal(g.welcome.day, 2);
});
await ok('after 3 days away, day 3 is still offered; once done a comeback gift follows an absence', async () => {
  await p.evaluate(k => { const s = JSON.parse(localStorage.getItem(k)); s.guest.welcome = { day: 3, last: '2000-01-01', seen: '2000-01-01' }; localStorage.setItem(k, JSON.stringify(s)); sessionStorage.clear(); }, KEY);
  await p.reload(); await p.waitForTimeout(2200);
  assert.match(await p.locator('.modal').innerText(), /Welcome back[\s\S]*days/); await p.locator('[data-wclaim]').click(); await p.waitForTimeout(1800);
  const g = await guest(); assert.equal(g.demo, 9500); assert.equal(g.welcome.back, day(0));
});
await ok('no page errors', () => assert.equal(errs.length, 0, errs[0]));
await b.close(); srv.kill(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
