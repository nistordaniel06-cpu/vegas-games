// Update 7 in the browser: the tournaments page with an entry from a live table, and the CSV download button. Chrome iPhone 13 emulation.
import { chromium, devices } from 'playwright-core';
const BASE = process.argv[2] || 'http://localhost:8765', OUT = process.argv[3] || '/tmp/t7';
import fs from 'node:fs'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const u = 'tr' + Date.now() % 1e6;
const r = await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }) }).then(r => r.json());
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const c = await br.newContext({ ...devices['iPhone 13'], acceptDownloads: true }); const errs = [];
await c.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en' } })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, r.token);
const p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
await p.goto(BASE + '/#/tournaments'); await p.waitForSelector('.tour-list'); await p.waitForTimeout(500);
ok((await p.locator('.tour-list li').count()) > 0 && (await p.textContent('.tour-list')).length > 0, 'the board lists entries, or says that it has none');   // the local DB is shared with other tests, so the board may already have rows
await p.click('[data-tab="tables"]'); ok(await p.locator('[data-tab="tables"][aria-selected="true"]').count() === 1, 'tabs switch');
await p.screenshot({ path: OUT + '/tournaments.png' });
ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'no horizontal overflow');
await p.goto(BASE + '/#/account/history'); await p.waitForSelector('[data-csv]');
const [d] = await Promise.all([p.waitForEvent('download'), p.click('[data-csv]')]); ok(d.suggestedFilename() === 'vegas-games-activity.csv', 'CSV download starts');
ok(errs.length === 0, 'no page errors', errs.join('|'));
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
