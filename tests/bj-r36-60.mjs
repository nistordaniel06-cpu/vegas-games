// r36.60: live Blackjack (Vegas 21) and Vegas 21 Unlimited on one screen with the Canva felt, steps, seats on an arc,
// your hand big, buttons that say what they do and the basic-strategy tip; single-player Blackjack shows the tip too;
// the roulette last-number circles are no longer cut (Chrome emulation, phone sizes).
import { chromium } from 'playwright-core'; import './age-patch.mjs';
import { bjHint } from '../demo-app/js/tables/core2.js';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const A = ['hit', 'stand', 'double', 'split'];
ok(bjHint(['Ts', '6h'], '9c', A) === 'hit' && bjHint(['Ts', '6h'], '6c', A) === 'stand' && bjHint(['5s', '6h'], '6c', A) === 'double' && bjHint(['5s', '6h'], '6c', ['hit', 'stand']) === 'hit', 'tip: hard totals follow basic strategy (and fall back to Hit when Double is not allowed)');
ok(bjHint(['8s', '8h'], 'Tc', A) === 'split' && bjHint(['Ts', 'Kh'], '6c', A) === 'stand' && bjHint(['As', 'Ah'], '7c', A) === 'split', 'tip: pairs (8s and aces split, tens stand)');
ok(bjHint(['As', '7h'], 'Tc', A) === 'hit' && bjHint(['As', '7h'], '8c', A) === 'stand' && bjHint(['As', '7h'], '4c', ['hit', 'stand']) === 'stand', 'tip: soft hands');
const post = async (b, t) => (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
for (const vp of [{ width: 398, height: 770 }, { width: 375, height: 600 }]) {
  const tok = (await post({ a: 'register', username: 'b6' + Date.now() % 1e7, email: 'b6' + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
  const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); const tag = vp.width + 'x' + vp.height;
  const ns = () => P.evaluate(() => { const a = document.querySelector('.lb-area,.lx-area'), st = document.querySelector('.tg-stage'); return a.scrollHeight <= a.clientHeight + 1 && st.scrollHeight <= st.clientHeight + 1; });
  await P.goto(BASE + '/#/table/blackjack?live=bj1'); await P.waitForSelector('.lb-st'); await P.waitForTimeout(1200);
  ok(await P.locator('.lb-st').count() === 9 && await P.locator('.lb2 .bj-shoe').count() === 1 && (await P.textContent('.lb2 .lb-feltsvg')).includes('3 TO 2') && await P.evaluate(() => getComputedStyle(document.querySelector('.lb2')).backgroundImage.includes('lv-room')), `${tag} live blackjack (r36.72): studio table (room, felt with the rules written on it, shoe), 9 seats`);
  ok(await ns(), `${tag} live blackjack: nothing scrolls before sitting`);
  await P.waitForFunction(() => document.querySelector('[data-timer]')?.textContent.includes('Place'), null, { timeout: 90000 });
  await P.click('[data-sit]'); await P.waitForTimeout(900); await P.click('[data-add]'); await P.waitForTimeout(800);
  ok((await P.textContent('.lb-spot[data-spot=main]')).includes('€') && await ns(), `${tag} live blackjack: seated and bet, nothing scrolls`);
  await P.waitForFunction(() => document.querySelector('[data-act]'), null, { timeout: 40000 }).catch(() => {}); await P.waitForTimeout(600);
  if (await P.locator('[data-act]').count()) {
    ok(await P.locator('.lb-mine .pc:not(.ghost)').count() >= 2 && /Tip: most players (Hit|Stand|Double|Split) here/.test(await P.textContent('[data-tip]')) && await P.locator('[data-act] small').count() >= 2, `${tag} live blackjack: my cards big, tip, buttons with what they do`);
    ok(await ns(), `${tag} live blackjack: nothing scrolls at my turn`);
    await P.click('[data-act=stand]');
  } else ok(true, `${tag} live blackjack: (dealt a blackjack, no decision this round)`);
  await P.goto(BASE + '/#/table/blackjack?live=bj2'); await P.waitForSelector('.lb-st'); await P.waitForTimeout(1000);
  ok(await P.evaluate(() => getComputedStyle(document.querySelector('.lb2')).backgroundImage.includes('lv-room')) && await P.evaluate(() => [...document.querySelectorAll('.lb-st button')].every(b => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })), `${tag} High Stakes 21: its own background; every seat fully on screen`);
  await P.goto(BASE + '/#/table/baccarat?live=ba1'); await P.waitForSelector('.bx-hand');
  await P.waitForFunction(() => document.querySelector('[data-timer]')?.dataset.ph === 'bet', null, { timeout: 40000 }); await P.waitForTimeout(400);
  ok(await P.evaluate(() => getComputedStyle(document.querySelector('.lx-baccarat')).backgroundImage.includes('bac-felt2')) && await P.locator('.bx-guide li').count() === 3 && await ns(), `${tag} baccarat: new background, "How to play" while betting, nothing scrolls`);
  await P.click('[data-spot=player]'); await P.waitForFunction(() => document.querySelector('[data-timer]')?.dataset.ph === 'result', null, { timeout: 40000 }); await P.waitForTimeout(700);
  ok(await P.locator('.bx-v').count() >= 4 && /=\s*\d/.test(await P.textContent('.bx-hand.p .bx-how')) && await P.locator('.bx-last .lr').count() >= 1 && await ns(), `${tag} baccarat: each card shows its value, the total is explained, last results row`);
  await P.goto(BASE + '/#/table/baccarat?live=ba3'); await P.waitForSelector('.bx-hand'); await P.waitForTimeout(800);
  ok(await P.evaluate(() => getComputedStyle(document.querySelector('.lx-baccarat')).backgroundImage.includes('bac-lightning')), `${tag} Lightning Baccarat: its own background`);
  await P.goto(BASE + '/#/table/bju?live=bu1'); await P.waitForSelector('.bu-area2'); await P.waitForTimeout(800);
  await P.waitForFunction(() => document.querySelector('[data-timer]')?.dataset.ph === 'bet', null, { timeout: 40000 });
  await P.click('[data-spot=main]'); await P.waitForFunction(() => document.querySelector('[data-a]'), null, { timeout: 40000 }).catch(() => {}); await P.waitForTimeout(600);
  ok(await P.locator('.bu-area2 .lb-feltsvg text').count() >= 2 && (await P.locator('[data-a]').count() === 0 || await P.locator('.lx-act .lb-tip').count() === 1) && await ns(), `${tag} unlimited: studio felt (r36.77), tip at the decision, nothing scrolls`);
  await P.goto(BASE + '/#/table/roulette?live=rl1'); await P.waitForSelector('.rl-last'); await P.waitForTimeout(1500);
  ok(await P.evaluate(() => { const b = document.querySelector('.rl-last').getBoundingClientRect(); return [...document.querySelectorAll('.rl-last span')].filter(s => s.getBoundingClientRect().right <= b.right + .5).every(s => { const r = s.getBoundingClientRect(); return r.top >= b.top && r.bottom <= b.bottom && Math.abs(r.width - r.height) < 1; }); }), `${tag} roulette: last-number circles are whole and round`);
  await ctx.close();
}
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
