// r36: when the app opens zoomed out (page shown wider than the screen), the viewport is set back to scale 1 once and the
// viewport tag is restored afterwards (pinch-zoom still allowed). The zoomed-out state is simulated by reporting a narrow screen.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
for (const narrow of [false, true]) {
  const ctx = await br.newContext(devices['Pixel 7']);
  await ctx.addInitScript(n => { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10));
    window.__vp = []; new MutationObserver(() => window.__vp.push(document.querySelector('meta[name=viewport]')?.content)).observe(document, { subtree: true, attributes: true, attributeFilter: ['content'] });
    if (n) Object.defineProperty(screen, 'width', { get: () => 300 }); }, narrow);
  const p = await ctx.newPage(); p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/#/'); await p.waitForTimeout(1500);
  const r = await p.evaluate(() => ({ seen: window.__vp, now: document.querySelector('meta[name=viewport]').content, w: innerWidth }));
  if (narrow) ok(r.seen.some(c => /minimum-scale=1/.test(c)) && !/minimum-scale/.test(r.now), 'zoomed out: scale forced to 1, then the viewport tag is restored', JSON.stringify(r));
  else ok(!r.seen.some(c => /minimum-scale/.test(c)) && r.w === 412, 'normal phone: nothing changes', JSON.stringify(r));
  await ctx.close();
}
ok(!errs.length, 'no page errors', errs.join('|'));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
