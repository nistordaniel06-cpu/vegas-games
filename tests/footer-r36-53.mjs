// r36.53: "Available on Android and iOS"; the footer (links, 18+ badge, build line, note, copyright) is edited in
// Admin → Lobby → Footer. Local dev servers; Chrome Pixel 7 emulation; admin e2eowner (tests/mkadmin.mjs first).
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const ADM = 'http://localhost:8766', BASE = 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (path, body, tok) => (await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', origin: ADM, ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
const atok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).token;
const adm = (a, b) => post('/api/admin', { a, ...b }, atok);
await adm('resetSection', { section: 'footer' });
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const page = async () => { const ctx = await br.newContext(devices['Pixel 7']); await ctx.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); }); const p = await ctx.newPage(); p.on('pageerror', e => { if (!/ResizeObserver loop/.test(e.message)) errs.push(e.message); }); return p; };
const foot = p => p.evaluate(() => { const f = document.querySelector('.view .foot'); return f && { links: [...f.querySelectorAll('nav a, nav button')].map(a => [a.textContent, a.getAttribute('href') || 'chat', a.getAttribute('target') || '']), age: f.querySelector('.age')?.textContent || null, build: !!f.querySelector('.build'), logo: !!f.querySelector('img'), ps: [...f.querySelectorAll('p:not(.build)')].map(x => x.innerHTML) }; });
let p = await page(); await p.goto(BASE + '/#/'); await p.waitForTimeout(3000);
const app = await p.evaluate(() => ({ l: document.querySelector('.appsec-l')?.textContent, b: [...document.querySelectorAll('.appsec-b button')].map(b => b.textContent.trim()) }));
ok(app.l === 'Available on Android and iOS' && app.b.join() === 'Install on Android,Install on iOS', 'Home: "Available on Android and iOS", "Install on iOS"', JSON.stringify(app));
let f = await foot(p);
ok(f.links.length === 7 && f.age === '18+' && f.build && f.logo && f.ps.length === 2 && f.ps[1] === '© ' + new Date().getFullYear() + ' Vegas Games', 'footer: the same as before by default', JSON.stringify(f));
ok(!!(await adm('saveSettings', { section: 'footer', value: { links: [{ label: 'Bad', href: 'javascript:alert(1)' }] } })).error, 'admin: a link can only go to a casino page, the chat or https://');
ok(!!(await adm('saveSettings', { section: 'footer', value: { links: [{ label: '', href: '#/page/about' }] } })).error, 'admin: a link needs its text');
const sv = await adm('saveSettings', { section: 'footer', value: { logo: true, age: true, ageText: '21+', build: false, links: [{ label: 'Terms', href: '#/page/terms', on: true }, { label: 'Limits', href: '#/account/limits', on: false }, { label: 'Our blog <b>', href: 'https://example.com/blog', on: true }, { label: 'Help', href: 'chat', on: true }], note: 'Line one\nLine two <script>x</script>', copy: '© {year} My Casino SRL' } });
ok(!sv.error && sv.settings.footer.links[2].label === 'Our blog b' && !/</.test(sv.settings.footer.note), 'admin: footer saved (tags removed from the text)', sv.error);
await new Promise(r => setTimeout(r, 16000));   // settings cache of the API
p = await page(); await p.goto(BASE + '/#/'); await p.waitForTimeout(3000);
f = await foot(p);
ok(JSON.stringify(f.links) === JSON.stringify([['Terms', '#/page/terms', ''], ['Our blog b', 'https://example.com/blog', '_blank'], ['Help', 'chat', '']]), 'footer: the links from the admin (hidden one left out, outside link opens in a new tab)', JSON.stringify(f.links));
ok(f.age === '21+' && !f.build && f.ps[0] === 'Line one<br>Line two scriptx/script' && f.ps[1] === '© ' + new Date().getFullYear() + ' My Casino SRL', 'footer: badge, no build line, note on two lines, copyright with the year', JSON.stringify(f));
// admin page
const ab = await br.newContext(devices['Pixel 7']); await ab.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, atok);
const q = await ab.newPage(); q.on('pageerror', e => errs.push('admin: ' + e.message));
await q.goto(ADM + '/#/lobby'); await q.waitForSelector('[data-footcard]', { timeout: 20000 });
ok(await q.$$eval('[data-fl]', x => x.length) === 4 && await q.$eval('[data-fnote]', x => x.value) === 'Line one\nLine two scriptx/script', 'admin Lobby: Footer card shows the saved links and note');
await q.click('[data-fadd]'); const rows = await q.$$('[data-fl]'); const last = rows[rows.length - 1];
await (await last.$('[data-fll]')).fill('Contact'); await (await last.$('[data-flh]')).fill('#/page/about');
await q.click('[data-fl="0"] [data-fldn]'); await q.click('[data-fsave]'); await q.waitForTimeout(1200);
const got = (await adm('settings')).settings?.footer || (await adm('getSettings')).settings?.footer;
ok(got && got.links.map(l => l.label).join() === 'Limits,Terms,Our blog b,Help,Contact', 'admin Lobby: add a link, move it, save', JSON.stringify(got?.links?.map(l => l.label)));
await q.click('[data-freset]'); await q.waitForTimeout(400); await q.click('[data-yes]').catch(() => {}); await q.waitForTimeout(1200);
const rs = (await adm('settings')).settings?.footer || (await adm('getSettings')).settings?.footer;
ok(rs && rs.links.length === 7 && rs.copy === '© {year} Vegas Games', 'admin Lobby: Reset to default', JSON.stringify(rs?.links?.length));
await adm('resetSection', { section: 'footer' });
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
