// r33 lot 2 on screen: a scripted free-spins round on each grid slot (Chrome, iPhone 13 profile = emulation, no sound check).
// node tests/mech-lot2-ui.mjs [outdir]
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs';
import './age-patch.mjs';
const OUT = process.argv[2] || '/tmp/shots-mech2'; fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [id, re] of [['candy-cascade', /Sugar Spins/], ['thunder-peak', /Storm Spins/], ['fruit-fiesta', /ladder/]]) {
  const c = await b.newContext(devices['iPhone 13']);
  await c.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: 3 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:8765/#/game/${id}?demo`); await p.waitForTimeout(1800);
  await p.evaluate(async ([id, src]) => { const m = await import('/js/v2/index.js'); const f = m.RULES[id].fixtures.find(x => new RegExp(src).test(x.name)); window.__vgFixture = { [id]: f }; }, [id, re.source]);
  await p.tap('[data-spin]');
  const seen = new Set(), msgs = new Set(); let shot = false, done = false;
  for (let i = 0; i < 160 && !done; i++) {
    const t = await p.evaluate(() => { const f = document.querySelector('[data-fsbar]'); return [f && !f.hidden ? f.textContent : '', document.querySelector('[data-msg]')?.textContent || '']; });
    if (t[0]) seen.add(t[0].replace(/\s+/g, ' ').trim()); if (t[1]) msgs.add(t[1].trim());
    if (!shot && /FREE SPIN [2-9]|MULTIPLIER x[2-9]/.test(t[0])) { await p.screenshot({ path: `${OUT}/${id}-feature.png` }); shot = true; }
    if ((await p.evaluate(() => document.querySelector('[data-spin]').dataset.art)) === 'spin' && seen.size > 3) done = true;
    await p.waitForTimeout(400);
  }
  const bars = [...seen];
  ok(bars.some(x => /FREE SPIN 1\//.test(x)) && bars.some(x => /FREE SPIN [5-9]\//.test(x) || /FREE SPIN 1[0-9]\//.test(x) || /FREE SPIN 8\//.test(x)), `${id}: the feature bar counts the free spins`, bars.slice(0, 5).join(' | '));
  ok([...msgs].some(x => /BONUS!/.test(x)), `${id}: the stars announce the bonus`, [...msgs].slice(0, 6).join(' | '));
  const win = await p.evaluate(() => document.querySelector('[data-win]')?.textContent || '');
  ok(/\d/.test(win), `${id}: total win shown after the feature`, win);
  ok(!errs.length, `${id}: no page errors`, errs.join(';'));
  await c.close();
}
await b.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
