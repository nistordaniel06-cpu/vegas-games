// Near-miss hint (display only): shows "3/5 BELL COINS ..." when a feature symbol is short of its trigger, never when it triggers.
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const PORT = 8795, KEY = 'vegas-games-demo-v2'; let pass = 0, fail = 0;
const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + e.message.split('\n')[0]); } };
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, String(PORT)], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: '/tmp/nearmiss.json' } });
await new Promise(r => setTimeout(r, 900));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ ...devices['iPhone 13'] });
await c.addInitScript(k => { localStorage.setItem(k, JSON.stringify({ settings: { sound: false, lang: 'en', motion: 'system', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, KEY);
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/#/`); await p.waitForTimeout(1000);
const u = await p.evaluate(async () => {
  const { nearMiss } = await import('/js/game.js'); const g = (n, s) => Array.from({ length: 15 }, (_, i) => i < n ? s : 'apple');
  return { c3: nearMiss('crown-bell-link-40', [g(3, 'bellcoin')], false), c4: nearMiss('crown-bell-link-40', [g(4, 'bellcoin')], false), c2: nearMiss('crown-bell-link-40', [g(2, 'bellcoin')], false), c5: nearMiss('crown-bell-link-40', [g(5, 'bellcoin')], true), l3: nearMiss('sweet-tumble', [g(3, 'lollipop')], false), l4: nearMiss('sweet-tumble', [g(4, 'lollipop')], true), other: nearMiss('golden-book', [g(4, 'book')], false) };
});
await ok('bell coins: hint at 3 and 4, none at 2 and none when triggered', () => { assert.equal(u.c3, '3/5 BELL COINS · 2 MORE FOR HOLD & SPIN'); assert.equal(u.c4, '4/5 BELL COINS · 1 MORE FOR HOLD & SPIN'); assert.equal(u.c2, null); assert.equal(u.c5, null); });
await ok('lollipops: hint at 3 of 4, none when free spins trigger; other games never', () => { assert.equal(u.l3, '3/4 LOLLIPOPS · 1 MORE FOR FREE SPINS'); assert.equal(u.l4, null); assert.equal(u.other, null); });
// in the page: force a round with exactly 4 coins and no win and read the message after the reels land
await p.goto(`http://localhost:${PORT}/#/game/crown-bell-link-40?demo`); await p.waitForTimeout(2000);
const found = await p.evaluate(async () => {
  const m = await import('/js/v2/index.js'); let s = 4242; const rand = () => (s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296;
  for (let i = 0; i < 200000; i++) { const r = m.playRound('crown-bell-link-40', 1, rand, { k: 1 }); if (r.steps[0].grid.flat().filter(x => x === 'bellcoin').length === 4 && !r.steps[0].total && r.steps.length === 1) { window.__vgRound = { 'crown-bell-link-40': r }; return true; } } return false;
});
await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
await ok('a no-win round with 4 coins is found', () => assert.ok(found));
await p.locator('[data-spin]').click(); await p.waitForTimeout(3800);
await ok('the game shows the hint under the reels', async () => assert.equal(await p.evaluate(() => document.querySelector('[data-msg]').textContent), '4/5 BELL COINS · 1 MORE FOR HOLD & SPIN'));
await ok('no page errors', () => assert.equal(errs.length, 0, errs[0]));
await b.close(); srv.kill(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
