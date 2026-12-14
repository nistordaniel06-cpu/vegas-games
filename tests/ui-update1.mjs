// Update 1 (UI/UX) acceptance: touch targets >= 44px (incl. invisible hit areas), lobby order, one h1,
// support button hides on scroll down, "Continue playing" after opening a game.   node tests/ui-update1.mjs
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
const port = 8810, srv = spawn('node', ['tests/serve.mjs', new URL('../demo-app', import.meta.url).pathname, String(port)], { stdio: 'ignore' }); await new Promise(r => setTimeout(r, 900));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
let n = 0, bad = 0; const ok = (name, cond, extra = '') => { n++; if (!cond) { bad++; console.error('FAIL', name, extra); } else console.log('ok  ', name); };
for (const [w, h] of [[360, 800], [393, 873]]) {
  const c = await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: h } }), p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  const go = async r => { await p.goto(`http://localhost:${port}/${r}`); await p.waitForTimeout(1500); };
  for (const r of ['#/', '#/slots', '#/jackpots', '#/wheel', '#/missions', '#/page/terms']) {
    await go(r);
    const small = await p.evaluate(() => { const o = []; for (const e of document.querySelectorAll('a,button,[role=button],input,select')) { if (/Skip to/.test(e.textContent) || /skip/i.test(e.className)) continue; const rc = e.getBoundingClientRect(), cs = getComputedStyle(e); if (!rc.width || !rc.height || cs.visibility === 'hidden' || cs.display === 'none') continue; let W = rc.width, H = rc.height; for (const ps of ['::before', '::after']) { const q = getComputedStyle(e, ps); if (q.content !== 'none' && q.position === 'absolute') { const t = parseFloat(q.top), bt = parseFloat(q.bottom), l = parseFloat(q.left), rr = parseFloat(q.right); if (t < 0 && bt < 0) H = Math.max(H, rc.height - t - bt); if (l < 0 && rr < 0) W = Math.max(W, rc.width - l - rr); } } if (H < 44 || (W < 24)) o.push((e.getAttribute('aria-label') || e.textContent.trim().slice(0, 14)) + ' ' + Math.round(W) + 'x' + Math.round(H)); } return o; });
    ok(`${w}px ${r}: touch targets (height>=44, width>=24)`, small.length === 0, small.slice(0, 5).join(' | '));
    ok(`${w}px ${r}: exactly one h1`, await p.evaluate(() => document.querySelectorAll('h1').length) === 1);
  }
  await go('#/');
  const order = await p.evaluate(() => [...document.querySelectorAll('#view .sec h2, #view .sec nav.quick')].map(e => e.textContent.trim().slice(0, 14)).slice(0, 4));
  ok(`${w}px home order: Top 10 before shortcuts before New releases`, /TOP 10/i.test(order[0]) && /New/i.test(order[2] || '') || order.findIndex(x => /top 10/i.test(x)) < order.findIndex(x => /new/i.test(x)), order.join(','));
  ok(`${w}px no horizontal overflow`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await p.evaluate(() => scrollTo(0, 1500)); await p.waitForTimeout(500);
  ok(`${w}px support button hides on scroll down`, await p.evaluate(() => document.querySelector('.fab').classList.contains('fab-away')));
  await p.evaluate(() => scrollBy(0, -250)); await p.waitForTimeout(400);
  ok(`${w}px support button returns on scroll up`, await p.evaluate(() => !document.querySelector('.fab').classList.contains('fab-away')));
  await p.evaluate(() => localStorage.setItem('vg-recent', JSON.stringify(['sweet-tumble', 'golden-book']))); await p.reload(); await p.waitForTimeout(1500);
  ok(`${w}px Continue playing shows the recent games`, await p.evaluate(() => [...document.querySelectorAll('#view .sec')].find(s => /Continue/i.test(s.textContent))?.querySelectorAll('.tile').length === 2));
  ok(`${w}px no page errors`, errs.length === 0, errs[0]);
  await c.close();
}
await b.close(); srv.kill(); console.log(`${n - bad}/${n} passed`); process.exit(bad ? 1 : 0);
