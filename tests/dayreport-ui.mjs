// Admin panel: the Daily report page (admin role) shows KPIs, per-game return vs design and sends deviation alerts.
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const FILE = '/tmp/dayreport-ui-' + Date.now() + '.json'; process.env.VGD_LOCAL_FILE = FILE;
const core = await import('../demo-app/api/_core.js');
const salt = core.randHex(16);
await core.putDoc('admin', 'uiadmin', { username: 'uiadmin', role: 'admin', created: Date.now(), salt, pass: await core.hashPw('Admin12345x', salt) });
const salt2 = core.randHex(16);
await core.putDoc('admin', 'uisupport', { username: 'uisupport', role: 'support', created: Date.now(), salt: salt2, pass: await core.hashPw('Support12345x', salt2) });
await core.call('events_add', { rows: Array.from({ length: 6000 }, (_, i) => ({ kind: 'spin', username: 'u' + (i % 5), game: 'sweet-tumble', stake: 1, win: i % 2 ? 4 : 0 })) });
let pass = 0, fail = 0;
const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + e.message.split('\n')[0]); } };
const PORT = 8766, root = new URL('..', import.meta.url).pathname;
// the panel talks to the casino API on :8765 when it runs locally
const srvA = spawn('node', [root + 'tests/serve.mjs', root + 'demo-app', '8765'], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: FILE } });
const srv = spawn('node', [root + 'tests/serve.mjs', root + 'admin-app', String(PORT), root + 'demo-app'], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: FILE } });
await new Promise(r => setTimeout(r, 1000));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const login = async (u, pw) => { const c = await b.newContext({ ...devices['Pixel 7'] }); const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message)); await p.goto(`http://localhost:${PORT}/#/daily`); await p.waitForTimeout(800); await p.fill('input[autocomplete=username], [data-u]', u).catch(() => {}); await p.fill('input[type=password]', pw); await p.locator('button:has-text("Sign in"), button:has-text("Log in")').first().click(); return p; };
const errs = [];
const p = await login('uiadmin', 'Admin12345x'); await p.waitForSelector('.kpis', { timeout: 8000 });
await ok('admin lands on the Daily report with 5 active players and 6000 rounds', async () => { const t = await p.locator('.kpis').innerText(); assert.match(t, /active players\s*5/i); assert.match(t, /6,000|6000|6 000/); });
await ok('the game table shows measured return 200.0% against the 96.0% design and the "above target" flag', async () => { const t = await p.locator('table').first().innerText(); assert.match(t, /Sweet Tumble/i); assert.match(t, /200\.0%/); assert.match(t, /96\.0%/); assert.match(t, /ABOVE TARGET/); });
await ok('the warning box names the game', async () => assert.match(await p.locator('.notice').first().innerText(), /outside the expected return[\s\S]*Sweet Tumble/i));
await p.locator('[data-dr-alerts]').click(); await p.waitForTimeout(800);
await ok('"Send deviation alerts" reports 1 new alert; pressing again adds none', async () => {
  assert.match(await p.locator('.toast, [role=status], #toast').last().innerText(), /1 new alert/);
  await p.locator('[data-dr-alerts]').click(); await p.waitForTimeout(800); assert.match(await p.locator('.toast, [role=status], #toast').last().innerText(), /0 new alert/);
});
await p.screenshot({ path: '/tmp/s29/dayreport.png', fullPage: true });
const s = await login('uisupport', 'Support12345x'); await s.waitForTimeout(1800);
await ok('a support-role account is sent back to the Dashboard and has no Daily report in the menu', async () => { assert.match(s.url(), /#\/dashboard/); assert.equal(await s.locator('a[href="#/daily"]').count(), 0); });
await ok('no page errors', () => assert.equal(errs.length, 0, errs[0]));
await b.close(); srv.kill(); srvA.kill(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
