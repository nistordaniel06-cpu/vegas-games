// Badges: first spin, first big win (20x), mega win (100x), theme explorer, 100 rounds, 7 days in a row, Daily podium (from the daily tournament); shown on the Missions page.
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const PORT = 8801, KEY = 'vegas-games-demo-v2'; let pass = 0, fail = 0;
const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + e.message.split('\n')[0]); } };
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, String(PORT)], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: '/tmp/badges.json' } });
await new Promise(r => setTimeout(r, 900));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ ...devices['iPhone 13'] });
await c.addInitScript(k => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ settings: { sound: false, lang: 'en', motion: 'system', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, KEY);
const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const U = `http://localhost:${PORT}/#/`;
await p.goto(U); await p.waitForTimeout(1200);
const run = f => p.evaluate(async f => { const m = await import('/js/badges.js'); const st = await import('/js/store.js'); st.state().guest.badges = { earned: {}, rounds: 0, best: 0, streak: 0, last: null }; localStorage.removeItem('vg-plays'); return eval('(' + f + ')')(m); }, f.toString());
await ok('first round → "First spin" only; a 25x win → "First big win"; a 150x win → "Mega win"', async () => {
  const r = await run(m => { const a = m.onRound(1, 0).map(x => x.id); const b = m.onRound(1, 25).map(x => x.id); const c = m.onRound(1, 150).map(x => x.id); const d = m.onRound(1, 500).map(x => x.id); return [a, b, c, d]; });
  assert.deepEqual(r, [['first-spin'], ['big-win'], ['mega-win'], []]);
});
await ok('a win under 20x does not award the big-win badge', async () => assert.deepEqual(await run(m => m.onRound(2, 39).map(x => x.id)), ['first-spin']));
await ok('theme explorer needs all 6 new themes', async () => {
  const r = await run(m => { const out = []; ['golden-book', 'blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'burning-hot-vegas'].forEach(id => { const o = JSON.parse(localStorage.getItem('vg-plays') || '{}'); o[id] = 1; localStorage.setItem('vg-plays', JSON.stringify(o)); }); out.push(m.evaluate().map(x => x.id)); const o = JSON.parse(localStorage.getItem('vg-plays')); o['sweet-tumble'] = 1; localStorage.setItem('vg-plays', JSON.stringify(o)); out.push(m.evaluate().map(x => x.id)); return out; });
  assert.deepEqual(r, [[], ['explorer']]);
});
await ok('100 rounds → "Regular"', async () => assert.ok((await run(m => { let g = []; for (let i = 0; i < 100; i++) g = g.concat(m.onRound(1, 0).map(x => x.id)); return g; })).includes('regular')));
await ok('streak: consecutive days count, a gap restarts, 7 in a row awards the badge', async () => {
  const r = await run(m => { const d = n => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10); const s = []; for (let i = 0; i < 3; i++) s.push(m.onVisit(d(i))); s.push(m.onVisit(d(3))); s.push(m.onVisit(d(3))); s.push(m.onVisit(d(6))); for (let i = 7; i < 13; i++) s.push(m.onVisit(d(i))); return [s, Object.keys(JSON.parse(localStorage.getItem('vegas-games-demo-v2')).guest.badges.earned)]; });
  assert.deepEqual(r[0], [1, 2, 3, 4, 4, 1, 2, 3, 4, 5, 6, 7]); assert.ok(r[1].includes('streak-7'));
});
await p.goto(U + 'missions'); await p.waitForTimeout(1200);
await ok('the Missions page lists all 7 badges, earned ones marked', async () => {
  assert.equal(await p.locator('[data-badge]').count(), 7); assert.ok(await p.locator('.bdg.on').count() >= 1);
  assert.match(await p.locator('[data-badges]').innerText(), /First big win[\s\S]*7 days in a row/);
});
await ok('no page errors', () => assert.equal(errs.length, 0, errs[0]));
await b.close(); srv.kill(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
