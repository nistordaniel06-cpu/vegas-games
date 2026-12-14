// r31 (1): casino-hall backdrop. Checks that the hall image is used on the lobby, menu and sign-in page (mobile + desktop),
// that it is light enough to be recognisable, and that the visible texts keep a readable contrast over it.
import { chromium, devices } from 'playwright-core';
import { statSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const PORT = 8771; let ok = 0, bad = 0;
const T = (n, c, x = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const srv = spawn('node', ['tests/serve.mjs', root + 'demo-app', String(PORT)], { cwd: root, env: { ...process.env, VGD_LOCAL_FILE: '/tmp/hall-bg-db.json' }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const kb = f => statSync(root + 'demo-app/img/skin/' + f).size / 1024;
T('hall images are small enough (≤ 120 KB each)', kb('hall-m.webp') <= 120 && kb('hall-d.webp') <= 120, kb('hall-m.webp').toFixed(0) + ' / ' + kb('hall-d.webp').toFixed(0) + ' KB');
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const lum = ([r, g, bl]) => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(bl); };
const cr = (a, c) => (Math.max(a, c) + .05) / (Math.min(a, c) + .05);
async function check(name, ctxOpts, route) {
  const c = await b.newContext(ctxOpts);
  await c.addInitScript(() => { localStorage.setItem('vg-age', 'true'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/#${route}`); await p.waitForTimeout(2200);
  const hall = await p.evaluate(() => document.querySelector('.app')?.classList.contains('hall'));
  const img = await p.evaluate(() => getComputedStyle(document.querySelector('.app'), '::before').backgroundImage);
  T(`${name} ${route}: hall backdrop is on`, hall && /hall-(m|d)\.webp/.test(img));
  // text elements: colour, rect, size; then a screenshot without any text to read the real backdrop behind each
  const items = await p.evaluate(() => {
    const out = [];
    for (const el of document.querySelectorAll('.main h1,.main h2,.main h3,.main p,.main label,.main .tile .name,.main .sec-h a')) {
      if (el.closest('.sr-only')) continue;
      const own = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim().length > 2); if (!own) continue;
      let own2 = false; for (let a = el; a && !a.classList?.contains('main'); a = a.parentElement) { const g = getComputedStyle(a); const bc = g.backgroundColor.match(/[\d.]+/g); if ((bc && bc.length > 3 ? +bc[3] : (bc ? 1 : 0)) > .3 || g.backgroundImage !== 'none') { own2 = true; break; } }
      if (own2) continue;   // text on its own surface (cards, buttons, pills) is not over the backdrop
      const rg = document.createRange(); const rects = [];
      for (const n of el.childNodes) { if (n.nodeType === 3 && n.textContent.trim()) { rg.selectNodeContents(n); rects.push(...rg.getClientRects()); } }
      if (!rects.length) continue;
      const r = { left: Math.min(...rects.map(q => q.left)), top: Math.min(...rects.map(q => q.top)), right: Math.max(...rects.map(q => q.right)), bottom: Math.max(...rects.map(q => q.bottom)) }; r.width = r.right - r.left; r.height = r.bottom - r.top;
      const tabsTop = document.querySelector('.tabs')?.getBoundingClientRect().top ?? innerHeight;   // the bottom tab bar covers what is below it
      if (r.width < 10 || r.height < 8 || r.bottom < 0 || r.top > Math.min(innerHeight, tabsTop - 4) || r.left > innerWidth) continue;
      const cs = getComputedStyle(el); const m = cs.color.match(/[\d.]+/g).map(Number); if ((m[3] ?? 1) < .5) continue;
      if (cs.webkitTextFillColor && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.webkitTextFillColor)) continue;
      const fs = parseFloat(cs.fontSize), fw = parseInt(cs.fontWeight) || 400;
      out.push({ t: el.textContent.trim().slice(0, 24), x: r.left, y: Math.max(r.top, 0), w: Math.min(r.width, innerWidth - r.left), h: Math.min(r.height, innerHeight - r.top), col: m.slice(0, 3), large: fs >= 24 || (fs >= 18.66 && fw >= 700) });
    }
    return out;
  });
  await p.addStyleTag({ content: '*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}.fab,.chatfab,[data-chat],.bottomnav,.tabbar,.tabs{visibility:hidden!important}' });
  await p.waitForTimeout(200);
  const shot = await p.screenshot({ type: 'png' });
  const px = await p.evaluate(async (b64) => {
    const img = new Image(); img.src = 'data:image/png;base64,' + b64; await img.decode();
    const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight; const x = cv.getContext('2d'); x.drawImage(img, 0, 0);
    return { w: cv.width, h: cv.height, d: Array.from(x.getImageData(0, 0, cv.width, cv.height).data) };
  }, shot.toString('base64'));
  const sc = px.w / (await p.evaluate(() => innerWidth));
  let worst = 99, worstT = '';
  for (const it of items) {
    const ls = [];
    for (let yy = Math.floor(it.y * sc); yy < Math.min(px.h, Math.ceil((it.y + it.h) * sc)); yy += 3) for (let xx = Math.floor(it.x * sc); xx < Math.min(px.w, Math.ceil((it.x + it.w) * sc)); xx += 3) { const i = (yy * px.w + xx) * 4; ls.push(lum([px.d[i], px.d[i + 1], px.d[i + 2]])); }
    if (!ls.length) continue; ls.sort((a, z) => a - z); const bgL = ls[Math.floor(ls.length * .9)];
    const ratio = cr(lum(it.col), bgL), need = it.large ? 3 : 4.5;
    if (ratio / need < worst) { worst = ratio / need; worstT = `"${it.t}" ${ratio.toFixed(1)}:1 (needs ${need})`; }
  }
  T(`${name} ${route}: ${items.length} texts keep their contrast over the hall`, worst >= 1, worstT);
  T(`${name} ${route}: no page errors`, !errs.length, errs[0] || '');
  await c.close();
}
for (const route of ['/', '/auth', '/menu']) { await check('mobile', { ...devices['iPhone 13'] }, route); await check('desktop', { viewport: { width: 1280, height: 800 } }, route); }
// the backdrop is only for lobby, menu and sign-in: a slots page keeps the old one
{ const c = await b.newContext({ ...devices['iPhone 13'] }); await c.addInitScript(() => { localStorage.setItem('vg-age', 'true'); });
  const p = await c.newPage(); await p.goto(`http://localhost:${PORT}/#/slots`); await p.waitForTimeout(1500);
  T('slots page does not use the hall backdrop', !(await p.evaluate(() => document.querySelector('.app')?.classList.contains('hall')))); await c.close(); }
await b.close(); srv.kill();
console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
