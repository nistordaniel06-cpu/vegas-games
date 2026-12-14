// Update 9: performance budget of the lobby (bytes by type, requests), offline Demo through the service worker, status endpoint.
// Chrome with the iPhone 13 profile (emulation). Lighthouse is not available in this workspace, so scores are NOT measured here.
import { chromium, devices } from 'playwright-core';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const c = await br.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const bytes = { js: 0, css: 0, img: 0, other: 0 }; let n = 0;
p.on('response', async r => { try { const b = (await r.body()).length, u = new URL(r.url()).pathname; n++; if (/\.js$/.test(u)) bytes.js += b; else if (/\.css$/.test(u)) bytes.css += b; else if (/\.(webp|png|jpg|svg)$/.test(u)) bytes.img += b; else bytes.other += b; } catch {} });
await p.addInitScript(() => { try { localStorage.setItem('vg-age', 'true'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); } catch {} });
await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
console.log('lobby:', n, 'requests', Object.entries(bytes).map(([k, v]) => k + ' ' + Math.round(v / 1024) + ' KB').join(', '));
ok(bytes.js < 900 * 1024, 'JS on the lobby under 900 KB (uncompressed, no build step)', Math.round(bytes.js / 1024) + ' KB');
ok(bytes.css < 250 * 1024, 'CSS under 250 KB', Math.round(bytes.css / 1024) + ' KB');
ok(bytes.img < 4 * 1024 * 1024, 'images on first load under 4 MB', Math.round(bytes.img / 1024) + ' KB');
const gamesJs = await p.evaluate(() => performance.getEntriesByType('resource').map(e => e.name).filter(u => /\/game\.js$|tables\/(poker|roulette|blackjack|live)\.js$/.test(u)).length);
ok(gamesJs === 0, 'game.js and the table screens are not loaded on the lobby (loaded when opened)', String(gamesJs));
const rulesJs = await p.evaluate(() => performance.getEntriesByType('resource').map(e => e.name).filter(u => /\/v2\/(index|core|classics|freespins|grids|holds|engine5|cal)\.js$/.test(u)).length);
ok(rulesJs === 0, 'the slot rules engine (v2) is not loaded on the lobby', String(rulesJs));
// service worker + offline
await p.evaluate(() => navigator.serviceWorker.ready); await p.reload({ waitUntil: 'networkidle' }); await p.waitForTimeout(800);
await c.setOffline(true); await p.reload().catch(() => {}); await p.waitForTimeout(2000);
ok(await p.locator('.app, header, main').count() > 0 && (await p.locator('body').innerText()).length > 50, 'offline reload still shows the app shell');
await c.setOffline(false);
const st = await fetch(BASE + '/api/status').then(r => r.json()); ok(st.ok === true && typeof st.ms === 'number' && !('user' in st), 'status endpoint answers without personal data', JSON.stringify(st));
ok(errs.length === 0, 'no page errors', errs.join('|'));
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
