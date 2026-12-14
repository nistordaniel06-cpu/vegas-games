// Lobby backdrop: one picture, no repeat, behind categories + Top 10; screenshots at 390 px and desktop
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const [BASE = 'http://localhost:8765', OUT = '/tmp/lbg'] = process.argv.slice(2);
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
for (const [name, opt] of [['390', { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }], ['desktop', { viewport: { width: 1440, height: 900 } }]]) {
  const ctx = await br.newContext(opt); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/#/'); await p.waitForLoadState('networkidle'); await p.waitForTimeout(1500);
  const info = await p.evaluate(() => { const m = document.querySelector('.app > .main'), cs = getComputedStyle(m), q = document.querySelector('.quick'), t = document.querySelector('.top10');
    const mr = m.getBoundingClientRect();
    return { bg: cs.backgroundImage, rep: cs.backgroundRepeat, size: cs.backgroundSize, pos: cs.backgroundPosition, col: cs.backgroundColor, y: m.style.getPropertyValue('--lbg-y'),
      qTop: q.getBoundingClientRect().top - mr.top, tBottom: t.getBoundingClientRect().bottom - mr.top, w: mr.width,
      tile: document.querySelector('.top10 .item')?.getBoundingClientRect().width, h2: getComputedStyle(document.querySelector('.sec-h h2')).color }; });
  console.log(name, JSON.stringify(info));
  ok(/lobby-bg\.webp/.test(info.bg) && info.rep === 'no-repeat' && info.col === 'rgb(0, 0, 0)', `${name}: one picture, no repeat, black below`);
  const imgH = info.w * (name === '390' ? 1 : Math.min(1, 900 / info.w)) * 1024 / 1536, y = parseFloat(info.y);
  ok(y <= info.tBottom && y + imgH >= info.qTop, `${name}: picture sits over the categories / Top 10 zone`, `y=${y} h=${imgH} q=${info.qTop} t=${info.tBottom}`);
  ok(!errs.length, `${name}: no page errors`, errs.join('|'));
  const top = await p.evaluate(() => document.querySelector('.quick').getBoundingClientRect().top + scrollY - 70);
  await p.evaluate(y => scrollTo(0, y), top); await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}/lobby-${name}.png` });
  // other pages keep the plain background
  await p.goto(BASE + '/#/slots'); await p.waitForTimeout(800);
  ok(await p.evaluate(() => !document.querySelector('.app > .main').classList.contains('lobbybg')), `${name}: Slots page has no lobby picture`);
  await ctx.close();
}
await br.close(); console.log(`${pass} passed, ${fail} failed`);
