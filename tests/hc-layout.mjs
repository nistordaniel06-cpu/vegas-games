// High contrast must not change the page layout (r36 fix): the root element keeps the screen width and nothing
// scrolls sideways on the lobby, Jackpots, Menu, Wheel, Promotions and the Live Tables. Before the fix the class
// "hc" on <html> also matched the Gamble history card style (.hc{width:26px;height:34px;display:grid}).
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const [name, dev] of [['Pixel 7', devices['Pixel 7']], ['iPhone 13', devices['iPhone 13']]]) {
  const ctx = await br.newContext(dev);
  await ctx.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', contrast: 'high', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-age', 'true'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
  const p = await ctx.newPage();
  for (const h of ['#/', '#/jackpots', '#/menu', '#/wheel', '#/slots', '#/promotions']) {
    await p.goto(BASE + '/' + h); await p.waitForTimeout(1300);
    const m = await p.evaluate(() => ({ hc: document.documentElement.classList.contains('hc'), w: document.documentElement.getBoundingClientRect().width, vw: innerWidth, sw: document.documentElement.scrollWidth, h: document.documentElement.getBoundingClientRect().height }));
    ok(m.hc && Math.abs(m.w - m.vw) < 1 && m.sw <= m.vw + 1 && m.h > 300 && m.vw === dev.viewport.width, `${name} ${h}: high contrast on, full width, nothing sideways`, JSON.stringify(m));
  }
  await ctx.close();
}
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
