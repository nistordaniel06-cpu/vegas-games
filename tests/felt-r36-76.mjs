// r36.76 live Blackjack: the felt texts stay between the dealer's cards and the seats (no overlap), Repeat bet shares the row with Leave seat
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async p => (await post('/api/play', { a: 'register', username: p + Date.now() % 1e7, email: p + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
for (const [tbl, w, h] of [['bj1', 398, 800], ['bj2', 375, 600], ['bj1', 360, 740]]) {
  const me = await reg('me'); const ctx = await br.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(([t, tb]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-lbj-last-' + tb, JSON.stringify({ bet: 1000, pair: 0, p3: 0 })); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, [me, tbl]);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); await P.goto(BASE + `/#/table/blackjack?live=${tbl}&auto=1`); await P.waitForSelector('.lb-st.me', { timeout: 15000 });
  await P.waitForFunction(() => /Place your bets/.test(document.querySelector('[data-timer]')?.textContent || ''), null, { timeout: 90000 }); await P.waitForTimeout(600);
  const tag = `${w}×${h}:`;
  const r = await P.evaluate(() => {
    const R = e => e.getBoundingClientRect(), dk = [...document.querySelectorAll('.lb-table .lb-dealer > *')].map(R), sv = R(document.querySelector('.lb-feltsvg')), texts = [...document.querySelectorAll('.lb-feltsvg text')].flatMap(t => { const out = []; for (let i = 0; i < t.getNumberOfChars(); i++) { const e = t.getExtentOfChar(i); if (e.width) out.push({ left: sv.left + e.x, right: sv.left + e.x + e.width, top: sv.top + e.y, bottom: sv.top + e.y + e.height }); } return out; });
    const seats = [...document.querySelectorAll('.lb-st button')].map(R), hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const sizes = [...document.querySelectorAll('.lb-feltsvg text')].map(t => parseFloat(t.style.fontSize));
    const rep = document.querySelector('[data-repeat]'), lv = document.querySelector('[data-leave]');
    const bad = texts.flatMap(t => dk.filter(s => hit(t, s)).map(s => [Math.round(t.left), Math.round(t.top), Math.round(s.left), Math.round(s.top), Math.round(s.right), Math.round(s.bottom)].join(','))); return { dbg: [...document.querySelectorAll('.lb-feltsvg path')].map(p => p.getAttribute('d').split(' ').slice(-4).join(' ')).join(' ; ') + ' dealer ' + dk.map(r => Math.round(r.width) + 'x' + Math.round(r.height) + '@' + Math.round(r.bottom)).join(','), bad: bad.slice(0, 3).join(' | '), below: !bad.length, seatHits: texts.reduce((n, t) => n + seats.filter(s => hit(t, s)).length, 0), sizes,
      sameRow: rep && lv && Math.abs(R(rep).top - R(lv).top) < 2, clear: !!document.querySelector('[data-clear]'), table: Math.round(R(document.querySelector('.lb-table')).height) };
  });
  ok(r.below, tag + ' the felt texts do not touch the dealer\'s cards or label', r.bad);
  ok(r.seatHits === 0, tag + ' the felt texts do not touch any seat', String(r.seatHits) + ' sizes ' + r.sizes.join(',') + ' table ' + r.table + ' ' + r.dbg);
  ok(r.sizes.every(s => s >= 8) && r.sizes[0] >= 9 && r.sizes[0] <= 17, tag + ' text sizes fit the table (8–17 px)', r.sizes.join(','));
  ok(r.sameRow && !r.clear, tag + ' with nothing bet, Repeat bet sits in the row with Leave seat (no extra row)');
  if (h >= 780) ok(r.table >= 240, tag + ' the table has room (≥ 240 px tall)', String(r.table));
  await P.click('[data-repeat]'); await P.waitForTimeout(800);
  ok(await P.locator('[data-clear]').count() === 1 && await P.locator('[data-repeat]').count() === 0, tag + ' after the bet, Clear bet takes its place');
  await P.screenshot({ path: `/tmp/s60/felt76-${w}.png` }); await ctx.close();
}
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
