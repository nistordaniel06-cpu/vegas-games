// r36.48: no zoom, Accessibility card gone, install bar + app section (Canva icon), layout fixes on 320-430 px phones.
// Chrome Galaxy S8 (360 px), Chrome iPhone SE (320 px) and WebKit iPhone 15 emulation on the local dev server.
import { chromium, webkit, devices } from 'playwright-core';
const BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (b, t) => (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const u = 'app48' + (Date.now() % 1e6), R = await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' });
const errs = [];
const open = async (eng, dev, route, logged) => { const br = await eng.launch(eng === chromium ? { executablePath: '/usr/bin/google-chrome' } : {}); const ctx = await br.newContext(dev); await ctx.addInitScript(([t, a]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, account: a, settings: { sound: false, lang: 'en', motionV: 2, contrast: 'high' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, logged ? [R.token, R.account] : [null, null]); const p = await ctx.newPage(); p.on('pageerror', e => { if (!/ResizeObserver loop/.test(e.message)) errs.push(e.message); }); await p.goto(BASE + '/' + route); await p.waitForTimeout(2200); return { br, p }; };
let { br, p } = await open(chromium, devices['Galaxy S8'], '#/menu', true);
const m = await p.evaluate(() => ({ vp: document.querySelector('meta[name=viewport]').content, a11y: !!document.querySelector('[data-a11y],[data-contrast]'), hc: document.documentElement.classList.contains('hc'), ta: getComputedStyle(document.documentElement).touchAction }));
ok(/user-scalable=no/.test(m.vp) && /maximum-scale=1/.test(m.vp) && m.ta === 'manipulation', 'no pinch or double-tap zoom (viewport + touch-action)', JSON.stringify(m));
ok(!m.a11y && !m.hc, 'menu: Accessibility card gone; a player who had High contrast is back on normal', JSON.stringify(m));
await br.close();
({ br, p } = await open(chromium, devices['Galaxy S8'], '#/', false));
const h = await p.evaluate(() => ({ bar: !!document.querySelector('[data-instbar]'), sec: !!document.querySelector('.appsec'), txt: document.querySelector('.appsec')?.textContent.replace(/\s+/g, ' ') || '', icon: document.querySelector('link[rel=apple-touch-icon]').href }));
ok(h.bar && h.sec && /Available on Android and iOS/.test(h.txt) && /apple-touch-icon\.png/.test(h.icon), 'Home: install bar at the top and "Available on Android and iOSe" at the bottom', JSON.stringify(h).slice(0, 200));
await p.click('.appsec [data-inst=android]'); await p.waitForTimeout(600);
ok(/Install app|Add to Home screen/.test(await p.$eval('.modal', e => e.textContent).catch(() => '')), 'Install on Android: the steps for Android browsers (no install prompt in this test browser)');
await p.keyboard.press('Escape'); await p.goto(BASE + '/#/slots'); await p.goto(BASE + '/#/'); await p.waitForTimeout(1500);
await p.click('[data-instx]'); await p.waitForTimeout(300); await p.reload(); await p.waitForTimeout(1500);
ok(!(await p.$('[data-instbar]')), '× hides the install bar (for 7 days)');
const icons = await p.evaluate(() => Promise.all(['/img/icon-192.png', '/img/icon-512.png', '/img/icon-512-maskable.png', '/img/apple-touch-icon.png', '/img/app-promo.webp', '/img/app-icon-96.webp'].map(x => fetch(x).then(r => r.status))));
ok(icons.every(s => s === 200), 'new app icons and art served', icons.join());
await br.close();
for (const [n, eng, dev] of [['iPhone SE 320', chromium, devices['iPhone SE']], ['Galaxy S8 360', chromium, devices['Galaxy S8']], ['iPhone 15 (WebKit)', webkit, devices['iPhone 15']]]) {
  const bad = [];
  for (const route of ['#/', '#/missions', '#/menu', '#/wallet', '#/vip', '#/account/security']) {
    ({ br, p } = await open(eng, dev, route, true));
    const w = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (w > 1) bad.push(`${route} ${w}px wider`);
    await br.close();
  }
  ok(!bad.length, `${n}: no page is wider than the screen (Home, Missions, Menu, Wallet, VIP, Security)`, bad.join(' ; '));
}
// wallet: a big Bonus stays on one line
({ br, p } = await open(chromium, devices['Galaxy S8'], '#/wallet', true));
await p.evaluate(() => { const b = document.querySelectorAll('.cbal b')[1]; b.textContent = '€2,860.00'; });
const lines = await p.evaluate(() => { const b = document.querySelectorAll('.cbal b')[1], r = document.createRange(); r.selectNodeContents(b); return new Set([...r.getClientRects()].map(q => Math.round(q.top))).size; });
ok(lines === 1, 'Wallet: Bonus €2,860.00 on one line (it broke into "€2,860." / "00")', String(lines));
await br.close();
ok(!errs.length, 'no page errors', errs.join(' | '));
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
