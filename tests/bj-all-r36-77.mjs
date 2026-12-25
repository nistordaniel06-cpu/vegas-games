// r36.77 every Blackjack table on the same studio table: solo and Vegas 21 Unlimited get the live tables' felt, shoe,
// dealer row and rule texts (each with its own rules), cards from the shoe, and a table that keeps its size.
import { chromium } from 'playwright-core'; import './age-patch.mjs';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (u, b, t) => (await fetch(BASE + u, { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const reg = async p => (await post('/api/play', { a: 'register', username: p + Date.now() % 1e7, email: p + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
const look = P => P.evaluate(() => {
  const R = e => e.getBoundingClientRect(), sv = document.querySelector('.lb-feltsvg'), S = R(sv);
  const glyphs = [...sv.querySelectorAll('text')].flatMap(t => { const o = []; for (let i = 0; i < t.getNumberOfChars(); i++) { const e = t.getExtentOfChar(i); if (e.width) o.push({ left: S.left + e.x, right: S.left + e.x + e.width, top: S.top + e.y, bottom: S.top + e.y + e.height }); } return o; });
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const block = [...document.querySelectorAll('.lb-table .lb-dealer > *, .lb-arc .lb-st button, .bu-n')].map(R).filter(r => r.width);
  return { texts: [...sv.querySelectorAll('text')].map(t => t.textContent), hits: glyphs.reduce((n, g) => n + block.filter(b => hit(g, b)).length, 0),
    table: Math.round(R(document.querySelector('.lb-table')).height), shoe: !!document.querySelector('.lb-area > .bj-shoe'), studio: !!document.querySelector('.lb2 .lb-table .lb-felt') };
});
for (const [w, h] of [[398, 800], [375, 600]]) {
  const tag = `${w}×${h}`, me = await reg('al');
  const ctx = await br.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en' }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-bj-bet', '1000'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, me);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message));
  // ---- solo ----
  await P.goto(BASE + '/#/table/blackjack?solo'); await P.waitForSelector('[data-deal]'); await P.waitForTimeout(700);
  let a = await look(P); const sizes = new Set([a.table]);
  ok(a.studio && a.shoe, `solo ${tag}: the studio table with the shoe, like Vegas 21`);
  ok(a.texts.length >= 2 && a.texts[0] === 'BLACKJACK PAYS 3 TO 2' && a.texts.at(-1) === 'INSURANCE PAYS 2 TO 1', `solo ${tag}: its rules on the felt (3:2, insurance 2:1)`, a.texts.join(' | '));
  ok(a.hits === 0, `solo ${tag}: the felt texts touch neither the dealer's row nor your seat`, String(a.hits));
  ok(await P.locator('.lb-st.me').count() === 1 && /€10\.00/.test(await P.textContent('.lb-st.me')), `solo ${tag}: your seat on the rim shows your stake`);
  await P.click('[data-deal]'); await P.waitForTimeout(250);
  const moving = await P.evaluate(() => document.getAnimations().some(x => x.effect?.target?.closest?.('.bj-cards')));
  ok(moving, `solo ${tag}: the cards slide in from the shoe`);
  await P.waitForTimeout(3200); sizes.add((await look(P)).table);
  for (let i = 0; i < 8 && await P.locator('[data-act="stand"]:not([disabled])').count() + await P.locator('[data-act="noinsure"]').count(); i++) {
    if (await P.locator('[data-act="noinsure"]').count()) await P.click('[data-act="noinsure"]'); else await P.click('[data-act="stand"]'); await P.waitForTimeout(2500); sizes.add((await look(P)).table); }
  await P.waitForTimeout(800); a = await look(P); sizes.add(a.table);
  ok(Math.max(...sizes) - Math.min(...sizes) <= 2, `solo ${tag}: the table keeps its size through bet, play and result`, [...sizes].join(','));
  ok(await P.locator('[data-deal]').count() === 1, `solo ${tag}: the round ends and Deal is back`);
  if (w === 398) await P.screenshot({ path: '/tmp/s60/all77-solo.png' });
  // ---- Unlimited ----
  await P.goto(BASE + '/#/table/blackjack?live=bu1'); await P.waitForSelector('.lb-feltsvg text', { timeout: 15000 });
  await P.waitForFunction(() => { const m = (document.querySelector('[data-timer]')?.textContent || '').match(/Place your bets · (\d+)s/); return m && +m[1] >= 4; }, null, { timeout: 60000 });
  await P.waitForTimeout(500); a = await look(P); const us = new Set([a.table]);
  ok(a.studio && a.shoe, `Unlimited ${tag}: the studio table with the shoe, like Vegas 21`);
  ok(a.texts[0] === 'BLACKJACK PAYS 3 TO 2' && a.texts.at(-1) === 'SAME CARDS FOR EVERY PLAYER' && !a.texts.some(t => /INSURANCE/.test(t)), `Unlimited ${tag}: its own rules on the felt (no insurance at this table)`, a.texts.join(' | '));
  ok(a.hits === 0, `Unlimited ${tag}: the felt texts touch neither the dealer's row nor the players badge`, String(a.hits));
  ok(await P.locator('.lb-st').count() === 0 && await P.locator('.bu-n').count() === 1, `Unlimited ${tag}: no seats, the rim shows how many play`);
  ok(await P.locator('.lb-spots .lx-spot').count() === 3, `Unlimited ${tag}: Main bet, Pair and Poker 3 in one row`);
  await P.click('[data-spot="main"]'); await P.waitForTimeout(600); us.add((await look(P)).table);
  await P.waitForFunction(() => !/Place your bets/.test(document.querySelector('[data-timer]')?.textContent || ''), null, { timeout: 30000 });
  const fl = []; for (let i = 0; i < 10; i++) { fl.push(await P.locator('.lb-fly').count()); us.add((await look(P)).table); await P.waitForTimeout(200); }
  ok(fl.some(n => n > 0), `Unlimited ${tag}: the cards fly in from the shoe`, fl.join(','));
  await P.waitForTimeout(2000);
  ok(await P.locator('.lb-mine .pc').count() >= 2 && /\d/.test(await P.textContent('.lb-mine .lb-tt')), `Unlimited ${tag}: your hand with its total below the table`);
  for (let i = 0; i < 30; i++) { if (await P.locator('[data-a="stand"]').count()) await P.click('[data-a="stand"]').catch(() => {}); us.add((await look(P)).table); if (/Next round/.test(await P.textContent('[data-timer]'))) break; await P.waitForTimeout(700); }
  await P.waitForTimeout(1200); a = await look(P); us.add(a.table);
  ok(Math.max(...us) - Math.min(...us) <= 2, `Unlimited ${tag}: the table keeps its size through bet, play and result`, [...us].join(','));
  ok(await P.locator('.lb-res').count() === 1, `Unlimited ${tag}: the result shows on your hand`);
  if (w === 398) await P.screenshot({ path: '/tmp/s60/all77-bu.png' });
  await ctx.close();
}
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
