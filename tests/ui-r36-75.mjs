// r36.75 live Blackjack UI: cards fly from the shoe, cards shown on each seat, the table keeps its size, table chat (+ admin remove)
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765', ADMIN = process.argv[3] || 'http://localhost:8766';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async p => (await post('/api/play', { a: 'register', username: p + Date.now() % 1e7, email: p + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const open = async (tok, vp, url) => {
  const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: true, hasTouch: true });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); await P.goto(BASE + url); return P; };
const sizes = P => P.evaluate(() => [document.querySelector('.lb-table'), document.querySelector('.lb-mine'), document.querySelector('.lb-ctrl')].map(e => Math.round(e.getBoundingClientRect().height)).join('/'));
for (const [tbl, vp] of [['bj2', { width: 398, height: 770 }], ['bj1', { width: 375, height: 600 }]]) {
  const o = await reg('Mia'); await post('/api/table', { a: 'mpBjSit', table: tbl, seat: 1 }, o);
  const me = await reg('me'); const P = await open(me, vp, `/#/table/blackjack?live=${tbl}&auto=1`);
  await P.waitForSelector('.lb-st.me', { timeout: 15000 });
  await P.waitForFunction(() => { const m = (document.querySelector('[data-timer]')?.textContent || '').match(/Place your bets · (\d+)s/); return m && +m[1] >= 6; }, null, { timeout: 90000 });
  const seen = new Set([await sizes(P)]);
  await P.click('[data-add="1000"]'); await post('/api/table', { a: 'mpBjBet', table: tbl, bet: 1000, rid: 'm' + Date.now() }, o);
  const tag = `${vp.width}×${vp.height}:`;
  if (tbl === 'bj2') { await post('/api/table', { a: 'mpChat', table: tbl, text: 'Good luck everyone!' }, o); await P.waitForTimeout(1500);
    ok(await P.locator('.lb-st[data-s="1"] .lb-say').textContent().catch(() => '') === 'Good luck everyone!', 'chat: a message shows as a bubble over the writer\'s seat');
    const bd = await P.evaluate(() => { const b = document.querySelector('[data-chn]'); return b.hidden + ' ' + b.textContent + ' | ' + [...document.querySelectorAll('[data-chatl] li')].map(l => l.textContent).join('|'); });
    ok(bd.startsWith('false 1 '), 'chat: the chat button shows 1 unread', bd); }
  await P.waitForFunction(() => !/Place your bets/.test(document.querySelector('[data-timer]')?.textContent || ''), null, { timeout: 30000 });
  const fl = []; let shoeOK = false;
  for (let i = 0; i < 14; i++) { fl.push(await P.locator('.lb-fly').count());
    if (!shoeOK) shoeOK = await P.evaluate(() => { const f = document.querySelector('.lb-fly'), s = document.querySelector('.bj-shoe'); if (!f || !s) return false; const a = f.getBoundingClientRect(), b = s.getBoundingClientRect(); return Math.abs(a.left - b.left) < 120 && Math.abs(a.top - b.top) < 120; });
    seen.add(await sizes(P)); await P.waitForTimeout(150); }
  ok(Math.max(...fl) >= 1 && fl.filter(n => n).length >= 6, tag + ' cards fly onto the table one after another (not all at once)', fl.join(','));
  ok(shoeOK, tag + ' the flying cards start at the shoe');
  await P.waitForTimeout(2500);
  ok(await P.locator('.lb-fly').count() === 0 && await P.locator('.lb-wait').count() === 0, tag + ' after the deal all cards are on the table');
  const mc = await P.evaluate(() => [...document.querySelectorAll('.lb-st .lb-mc')].map(m => m.querySelectorAll('.lb-mcc').length + ':' + m.querySelector('em')?.textContent));
  ok(mc.length === 2 && mc.every(x => /^2:\d+$|^2:\d+\/\d+$|^2:BJ|^2:21/.test(x) || x.startsWith('2:')), tag + ' each player\'s seat shows their two cards and the total', JSON.stringify(mc));
  ok(await P.locator('.lb-stt').count() === 0, tag + ' the old total bubble is gone');
  const hb = await P.evaluate(() => { const s = document.querySelector('.lb-st.me'), m = s.querySelector('.lb-mc'); const a = s.getBoundingClientRect(), b = m.getBoundingClientRect(); return b.bottom <= a.top + 6 && Math.abs((b.left + b.right) / 2 - (a.left + a.right) / 2) < 40; });
  ok(hb, tag + ' the seat cards sit above the player\'s avatar');
  for (let i = 0; i < 25; i++) { if (await P.locator('[data-ins="0"]').count()) await P.click('[data-ins="0"]').catch(() => {}); if (await P.locator('[data-act="stand"]').count()) await P.click('[data-act="stand"]').catch(() => {});
    seen.add(await sizes(P)); if (/Next round/.test(await P.textContent('[data-timer]'))) break; await P.waitForTimeout(800); }
  await P.waitForTimeout(1500); seen.add(await sizes(P));
  const tabs = [...seen].map(s => s.split('/')[0]); ok(Math.max(...tabs) - Math.min(...tabs) <= 2, tag + ' the table keeps its size through bet, deal, play and result', [...seen].join(' '));
  if (tbl === 'bj2') {
    // reopening mid-round does not replay the deal
    const P2 = await open(me, vp, `/#/table/blackjack?live=${tbl}`); await P2.waitForSelector('.lb-st.me', { timeout: 15000 }); await P2.waitForTimeout(400);
    ok(await P2.locator('.lb-fly').count() === 0, 'opening the table again does not replay the deal'); await P2.context().close();
    await P.click('[data-chato]'); await P.waitForSelector('.lb-chatp:not([hidden])');
    ok(await P.locator('.lb-chatq button').count() === 8, 'chat: 8 quick phrases');
    await P.click('.lb-chatq [data-p="1"]'); await P.waitForTimeout(900);
    ok((await P.locator('[data-chatl] li').allTextContents()).some(t => /^You\s*Nice hand!/.test(t)), 'chat: a quick phrase is sent');
    await P.waitForTimeout(2000); const W = 'zz' + Date.now() % 1e6; await P.fill('[data-chati]', W + ' www.example.com'); await P.click('.lb-chatf .tg-btn'); await P.waitForTimeout(900);
    const li = await P.locator('[data-chatl] li').allTextContents(); ok(li.some(t => t.includes('You ' + W + ' ***')) && !li.some(t => t.includes('example')), 'chat: typed text is sent with the link hidden', JSON.stringify(li.slice(-2)));
    ok(await P.inputValue('[data-chati]') === '', 'chat: the box empties after sending');
    await P.screenshot({ path: '/tmp/s60/ui75-chat.png' });
    // admin removes the message
    const atok = (await (await fetch(BASE + '/api/admin', { method: 'POST', headers: { 'content-type': 'application/json', origin: ADMIN }, body: JSON.stringify({ a: 'login', username: 'e2eowner', password: 'Owner123x' }) })).json()).token;
    const actx = await br.newContext({ viewport: { width: 1280, height: 900 } }); await actx.addInitScript(t => { localStorage.setItem('vga-token', t); sessionStorage.setItem('vga-token', t); }, atok);
    const A = await actx.newPage(); A.on('pageerror', e => errs.push('admin: ' + e.message));
    await A.goto(ADMIN + '/#/tables/now'); await A.waitForTimeout(2000);
    await A.waitForSelector('[data-chatdel]', { timeout: 10000 }).catch(() => {});
    const row = A.locator('tr', { hasText: W + ' ***' }).first(); ok(await row.count() === 1, 'admin: the message is listed in Live now → Table chat');
    if (await row.count()) { await row.locator('[data-chatdel]').click(); await A.waitForTimeout(1200);
      ok(await A.locator('tr', { hasText: W + ' ***' }).count() === 0, 'admin: Remove takes it off the list');
      await P.waitForTimeout(1500); const li2 = await P.locator('[data-chatl] li').allTextContents(); ok(!li2.some(t => t.includes(W)) && /removed/i.test(li2.at(-1)), 'the player sees it as removed', JSON.stringify(li2.slice(-2))); }
    await A.screenshot({ path: '/tmp/s60/ui75-admin.png' });
  }
  await P.context().close();
}
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
