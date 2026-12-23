// Update 9: performance budget of the lobby (bytes by type, requests), offline Demo through the service worker, status endpoint.
// Chrome with the iPhone 13 profile (emulation). Lighthouse is not available in this workspace, so its scores are NOT measured here.
// r31 (10): adds Largest Contentful Paint on a cold load (4x slower CPU, 1.6 Mbit/s, 150 ms round trip, text compressed like the real host),
// the service worker's precache list, a real offline start of the lobby with the "Offline" notice, and the install prompt.
// Before r31 (10) the same measurement gave a median LCP of about 4.5 s (the first promo picture arrived last); target now: 2.5 s or less.
// The local test server speaks HTTP/1.1 (6 connections), which is stricter than the real host, so these numbers are a cautious estimate, not a Lighthouse score.
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
const root = new URL('..', import.meta.url).pathname;
let srv = null, BASE = process.argv[2];
if (!BASE) { srv = spawn('node', [root + 'tests/serve.mjs', root + 'demo-app', '8782'], { stdio: 'ignore', env: { ...process.env, VG_GZIP: '1', VGD_LOCAL_FILE: '/tmp/perf9-' + Date.now() + '.json' } }); BASE = 'http://localhost:8782'; await new Promise(r => setTimeout(r, 1200)); }
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const c = await br.newContext({ ...devices['iPhone 13'] }); const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
const bytes = { js: 0, css: 0, img: 0, other: 0 }; let n = 0;
p.on('response', async r => { try { const b = (await r.body()).length, u = new URL(r.url()).pathname; n++; if (/\.js$/.test(u)) bytes.js += b; else if (/\.css$/.test(u)) bytes.css += b; else if (/\.(webp|png|jpg|svg)$/.test(u)) bytes.img += b; else bytes.other += b; } catch {} });
await p.addInitScript(() => { try { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); } catch {} });
await p.goto(BASE + '/', { waitUntil: 'networkidle' }); await p.waitForTimeout(1500);
console.log('lobby:', n, 'requests', Object.entries(bytes).map(([k, v]) => k + ' ' + Math.round(v / 1024) + ' KB').join(', '));
ok(bytes.js < 900 * 1024, 'JS on the lobby under 900 KB (uncompressed, no build step)', Math.round(bytes.js / 1024) + ' KB');
ok(bytes.css < 350 * 1024, 'CSS under 350 KB (the two table files do not block the first paint)', Math.round(bytes.css / 1024) + ' KB');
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

// ---- r31 (10): LCP on a cold load, three runs, median ----
const lcpRuns = [];
for (let i = 0; i < 5; i++) {
  const cx = await br.newContext({ ...devices['iPhone 13'], serviceWorkers: 'block' }), pg = await cx.newPage();
  await pg.addInitScript(() => { try { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); } catch {} window.__lcp = 0; new PerformanceObserver(l => { for (const e of l.getEntries()) window.__lcp = Math.round(e.startTime); }).observe({ type: 'largest-contentful-paint', buffered: true }); });
  const cdp = await cx.newCDPSession(pg); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 }); await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 150, downloadThroughput: 1.6 * 1024 * 1024 / 8, uploadThroughput: 750 * 1024 / 8 });
  await pg.goto(BASE + '/', { waitUntil: 'load' }); await pg.waitForTimeout(3500); lcpRuns.push(await pg.evaluate(() => window.__lcp)); await cx.close();
}
const lcp = [...lcpRuns].sort((a, b) => a - b)[2];
console.log('LCP (emulated slow phone), runs ms:', lcpRuns.join(', '), '· median', lcp, 'ms · before this update: about 4500 ms');
ok(lcp > 0 && lcp <= 2500, 'LCP on the emulated slow phone is 2.5 s or less (median of 5)', lcp + ' ms');
// ---- the worker precaches every module the lobby imports ----
{
  const sw = fs.readFileSync(root + 'demo-app/sw.js', 'utf8'), list = JSON.parse(sw.match(/const LOBBY = (\[[^\]]*\])/)[1]);
  const seen = new Set(), walk = f => { if (seen.has(f)) return; seen.add(f); const t = fs.readFileSync(root + 'demo-app' + f, 'utf8'); for (const m of t.matchAll(/^\s*(?:import|export)[^'"\n]*?from\s*['"](\.[^'"]+)['"]|^\s*import\s*['"](\.[^'"]+)['"]/gm)) walk(path.posix.normalize(path.posix.join(path.posix.dirname(f), m[1] || m[2]))); };
  walk('/js/app.js');
  const missing = [...seen].filter(f => !list.includes(f)); ok(missing.length === 0, 'the service worker precache list covers every module app.js imports', missing.join(', '));
  const html = fs.readFileSync(root + 'demo-app/index.html', 'utf8'), pre = [...html.matchAll(/modulepreload" href="([^"]+)"/g)].map(m => '/' + m[1]);
  const noPre = [...seen].filter(f => !pre.includes(f)); ok(noPre.length === 0, 'index.html preloads the whole module graph (no second wave of requests)', noPre.join(', '));
  ok(/CACHE = 'vg-shell-v\d+', IMG = 'vg-img-v\d+'/.test(sw), 'cache names are versioned');
  const man = JSON.parse(fs.readFileSync(root + 'demo-app/manifest.webmanifest', 'utf8'));
  ok(man.display === 'standalone' && man.start_url && man.icons.some(i => /192/.test(i.sizes)) && man.icons.some(i => /512/.test(i.sizes)), 'web app manifest is installable (standalone, start_url, 192 and 512 icons)');
}
// ---- real offline start: visit once, go offline, close and open again ----
{
  const cx = await br.newContext({ ...devices['iPhone 13'] }), pg = await cx.newPage(), er = []; pg.on('pageerror', e => er.push(e.message));
  await pg.addInitScript(() => { try { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); } catch {} });
  await pg.goto(BASE + '/', { waitUntil: 'networkidle' }); await pg.evaluate(() => navigator.serviceWorker.ready);
  let warm = false; for (let i = 0; i < 40 && !warm; i++) { await pg.waitForTimeout(500); warm = await pg.evaluate(async () => !!(await caches.match('/img/promo/seven.webp')) && !!(await caches.match('/js/collections.js'))); }
  // wait until the stored picture count stops growing (the worker fills it in the background)
  let last = -1, still = 0; for (let i = 0; i < 40 && still < 4; i++) { await pg.waitForTimeout(500); const n = await pg.evaluate(async () => (await (await caches.open((await caches.keys()).find(k => k.startsWith('vg-img-')))).keys()).length).catch(() => 0); still = n === last && n > 10 ? still + 1 : 0; last = n; }
  ok(warm && last > 10, 'after one visit the worker has stored the lobby pictures and code', 'pictures stored: ' + last);
  await cx.setOffline(true); await pg.goto(BASE + '/', { waitUntil: 'load' }).catch(() => {}); await pg.waitForTimeout(2500);
  const tiles = await pg.locator('.tile').count(); ok(tiles >= 10, 'offline: the lobby opens with the game tiles', String(tiles));
  ok(await pg.locator('.offbar').isVisible(), 'offline: a clear "Offline" notice is shown'); ok(/Offline/.test(await pg.locator('.offbar').innerText()), 'the notice says Offline');
  const pics = await pg.evaluate(() => { const v = [...document.querySelectorAll('img')].filter(i => { const r = i.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight; }); return { n: v.length, ok: v.filter(i => i.complete && i.naturalWidth > 0).length }; });
  ok(pics.n > 0 && pics.ok / pics.n >= 0.9, 'offline: the pictures on screen are drawn from the cache', JSON.stringify(pics));
  await pg.evaluate(() => { location.hash = '#/game/golden-book?demo'; }); await pg.waitForTimeout(900);
  ok(/offline/i.test(await pg.locator('.modal').first().innerText().catch(() => '')), 'offline: trying to play says you are offline'); ok(!/#\/game\//.test(await pg.evaluate(() => location.hash)), 'offline: the app stays on the lobby');
  await pg.locator('.modal [data-close]').first().click().catch(() => {}); await cx.setOffline(false); await pg.waitForTimeout(600);
  ok(await pg.locator('.offbar').isHidden(), 'back online: the notice goes away');
  ok(er.length === 0, 'no page errors while offline', er.join('|')); await cx.close();
}
// ---- install prompt ----
{
  const cx = await br.newContext({ ...devices['Pixel 7'] }), pg = await cx.newPage();
  await pg.addInitScript(() => { try { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.removeItem('vg-appcard'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); } catch {} });
  await pg.goto(BASE + '/', { waitUntil: 'networkidle' });
  await pg.evaluate(() => { window.__prompted = 0; const e = new Event('beforeinstallprompt', { cancelable: true }); e.prompt = () => { window.__prompted++; return Promise.resolve(); }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); });
  await pg.waitForSelector('[data-appinst]', { timeout: 5000 }).catch(() => {});
  ok(await pg.locator('[data-appinst]').count() === 1, 'the browser\'s install offer is turned into an "Install app" button');
  await pg.locator('[data-appinst]').click().catch(() => {}); await pg.waitForTimeout(300); ok(await pg.evaluate(() => window.__prompted) === 1, 'tapping it opens the browser\'s install dialog'); await cx.close();
}
srv?.kill();
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
