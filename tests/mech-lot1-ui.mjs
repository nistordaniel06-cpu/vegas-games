// r33 lot 1 on screen: a scripted free-spins round on Lucky Lemons (Chrome, iPhone 13 profile = emulation, no sound check).
// node tests/mech-lot1-ui.mjs [outdir]
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs';
import './age-patch.mjs';
const OUT = process.argv[2] || '/tmp/shots-mech1'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const id of (process.argv[3] ? process.argv[3].split(',') : ['lucky-lemons', 'ruby-classic-15', 'super-hot-20'])) {
  const c = await b.newContext(devices['iPhone 13']);
  await c.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: 3 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:8765/#/game/${id}?demo`); await p.waitForTimeout(1500);
  await p.evaluate(async id => { const m = await import('/js/v2/index.js'); const f = m.RULES[id].fixtures.find(x => x.fx && /start/.test(x.name)); window.__vgFixture = { [id]: f }; }, id);
  await p.tap('[data-spin]');
  const seen = new Set(); let shot = false;
  for (let i = 0; i < 80; i++) {
    const t = await p.evaluate(() => (document.querySelector('[data-fsbar]')?.hidden ? '' : document.querySelector('[data-fsbar]')?.textContent || ''));
    if (t) seen.add(t.replace(/\s+/g, ' ').trim());
    if (!shot && /FREE SPIN [2-9]/.test(t)) { await p.screenshot({ path: `${OUT}/${id}-feature.png` }); shot = true; }
    if ((await p.evaluate(() => document.querySelector('[data-spin]').dataset.art)) === 'spin' && seen.size > 3) break;
    await p.waitForTimeout(500);
  }
  const bars = [...seen];
  ok(bars.some(x => /FREE SPIN 1\//.test(x)) && bars.some(x => /FREE SPIN (8|1[0-9])\//.test(x) || /FREE SPIN 8/.test(x)), `${id}: the feature bar counts the free spins`, bars.slice(0, 4).join(' | '));
  const win = await p.evaluate(() => document.querySelector('[data-win]')?.textContent || '');
  ok(/\d/.test(win), `${id}: total win shown after the feature`, win);
  ok(!errs.length, `${id}: no page errors`, errs.join(';'));
  await c.close();
}
await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
