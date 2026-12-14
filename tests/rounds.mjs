// Last 20 rounds: Demo rounds are logged on the device (newest first, capped at 20) and shown in the game settings and at #/rounds.
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const PORT = 8797, KEY = 'vegas-games-demo-v2'; let pass = 0, fail = 0;
const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + e.message.split('\n')[0]); } };
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, String(PORT)], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: '/tmp/rounds.json' } });
await new Promise(r => setTimeout(r, 900));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ ...devices['iPhone 13'] });
await c.addInitScript(k => { localStorage.setItem(k, JSON.stringify({ settings: { sound: false, lang: 'en', motion: 'system', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, KEY);
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const U = `http://localhost:${PORT}/#/`;
await p.goto(U + 'rounds'); await p.waitForTimeout(1200);
await ok('empty state before any round', async () => assert.match(await p.locator('.card[data-rbox]').innerText(), /Play a few Demo rounds/));
await p.goto(U + 'game/golden-book?demo'); await p.waitForTimeout(1800);
await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
for (let i = 0; i < 3; i++) { await p.locator('[data-spin]').click(); await p.waitForTimeout(5500); }
await ok('3 rounds are stored in order, with stake and win', async () => { const r = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).guest.rounds, KEY); assert.equal(r.length, 3); assert.ok(r[0].at >= r[2].at); assert.ok(r.every(x => x.game === 'golden-book' && x.stake > 0 && x.win >= 0)); });
await ok('game settings → Last 20 rounds lists them', async () => {
  await p.locator('[data-settings]').click();
  await p.locator('[data-s-rounds]').click({ timeout: 4000 }); await p.waitForTimeout(500);
  assert.equal(await p.locator('.rnd tbody tr').count(), 3);
});
await ok('the log keeps only the newest 20', async () => {
  const n = await p.evaluate(async () => { const m = await import('/js/rounds.js'); for (let i = 0; i < 25; i++) m.logRound('regal-crown', 1, i); const r = await m.recentRounds('demo'); return [r.length, r[0].win, r[19].win]; });
  assert.deepEqual(n, [20, 24, 5]);
});
await p.goto(U + 'rounds'); await p.waitForTimeout(1200);
await ok('#/rounds page shows 20 rows with a summary', async () => { assert.equal(await p.locator('.card[data-rbox] .rnd tbody tr').count(), 20); assert.match(await p.locator('.card[data-rbox]').innerText(), /Last 20 rounds · biggest win/); });
await ok('no page errors', () => assert.equal(errs.length, 0, errs[0]));
await b.close(); srv.kill(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
