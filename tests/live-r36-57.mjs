// r36.57: the live Game show with the Lucky Slot (rules, odds, a quick simulation), and the one-screen layout of the
// Game show, Baccarat and Casino Hold'em (Chrome emulation, phone sizes): nothing scrolls, the Canva art loads, the
// slot, wheel, hands, roads, steps and tips are shown; Mine Field shows the casino logo as a faint mark.
import { chromium } from 'playwright-core'; import './age-patch.mjs';
import * as C2 from '../demo-app/js/tables/core2.js';
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
// ---- rules and odds
const cnt = {}; C2.WH_WHEEL.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
ok(C2.WH_WHEEL.length === 54 && C2.WH_SPOTS.every(([k, n]) => cnt[k] === n), 'wheel: 54 segments with the published counts', JSON.stringify(cnt));
const R = C2.whReturn(); ok(Object.values(R).every(r => r > 0.955 && r < 0.966), 'wheel: every bet returns about the same with the Lucky Slot (admin-only figure)', JSON.stringify(R));
ok(C2.whBack('12', 100, '12', 0, { k: '12', m: 5 }) === 100 * 13 * 5 && C2.whBack('12', 100, '12', 0, { k: '3', m: 5 }) === 1300 && C2.whBack('3', 100, '12', 0, { k: '12', m: 5 }) === 0, 'wheel: the slot multiplies only the spot it lined up on');
ok(C2.whBack('chest', 100, 'chest', 7, { k: 'chest', m: 3 }) === 2100 && C2.whBack('25', 100, '25', 0, null) === 2600, 'wheel: a bonus result is multiplied too; no slot = plain pay');
let s = 0x9e3779b9; const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
let hits = 0, back = {}, N = 3e6; for (const k of C2.WH_KEYS) back[k] = 0;
for (let i = 0; i < N; i++) { const seg = C2.WH_WHEEL[Math.floor(rnd() * 54)], m = seg === 'chest' || seg === 'race' ? C2.drawBonusMult(rnd) : 0, top = C2.drawTop(rnd); if (top.k) hits++; for (const k of C2.WH_KEYS) back[k] += C2.whBack(k, 1, seg, m, top); }
ok(Math.abs(hits / N - 0.268) < 0.003, 'wheel: the slot lines up in about 1 round in 4', (hits / N).toFixed(4));
ok(Object.entries(back).every(([k, b]) => Math.abs(b / N - R[k]) < (k === '51' ? 0.025 : 0.012)), 'wheel: 3M simulated rounds match the exact return', JSON.stringify(Object.fromEntries(Object.entries(back).map(([k, b]) => [k, +(b / N).toFixed(4)]))));
const miss = C2.drawTop(() => 0.1); ok(miss.k === null && C2.WH_TOP.reel.includes(miss.near[0]) && miss.near[1] >= 2, 'wheel: a miss still shows what the reels stopped on');
// ---- browser
const post = async (b, t) => (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(t ? { authorization: 'Bearer ' + t } : {}) }, body: JSON.stringify(b) })).json();
const tok = (await post({ a: 'register', username: 'lv' + Date.now() % 1e7, email: 'lv' + Date.now() % 1e7 + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' }); const errs = [];
for (const vp of [{ width: 398, height: 770 }, { width: 375, height: 600 }, { width: 412, height: 839 }]) {
  const ctx = await br.newContext({ viewport: vp, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  await ctx.addInitScript(t => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ token: t, settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); }, tok);
  const P = await ctx.newPage(); P.on('pageerror', e => errs.push(e.message)); const tag = vp.width + 'x' + vp.height;
  const noScroll = () => P.evaluate(() => { const a = document.querySelector('.lx-area'), st = document.querySelector('.tg-stage'); return a.scrollHeight <= a.clientHeight + 1 && st.scrollHeight <= st.clientHeight + 1 && document.documentElement.scrollHeight <= innerHeight + 1; });
  const imgsOk = sel => P.evaluate(sel => [...document.querySelectorAll(sel)].every(i => i.complete && i.naturalWidth > 0), sel);
  await P.goto(BASE + '/#/table/wheel?live=wh1'); await P.waitForSelector('.wh-svg'); await P.waitForTimeout(900);
  ok(await P.locator('.wh-svg [data-rot] path').count() === 54 && await P.locator('.wh-slot .wr').count() === 2 && await P.locator('.wh-spots .lx-spot').count() === 7, `${tag} game show: slot, 54 segments, 7 bets in one row`);
  ok(await imgsOk('.wh-slotf,.wh-rim,.wh-ptr,.wh-si') && await P.evaluate(() => getComputedStyle(document.querySelector('.lx-wheel')).backgroundImage.includes('wh-studio')), `${tag} game show: Canva art loaded`);
  const sp = await P.evaluate(() => [...document.querySelectorAll('.wh-spots .lx-spot')].map(b => b.getBoundingClientRect().top)); ok(new Set(sp.map(Math.round)).size === 1, `${tag} game show: the seven bets sit on one row`);
  ok(await noScroll(), `${tag} game show: nothing scrolls`);
  const disc = await P.evaluate(() => document.querySelector('.wh-disc').getBoundingClientRect().width); ok(disc > vp.width * 0.6, `${tag} game show: the wheel is big`, String(disc));
  await P.goto(BASE + '/#/table/baccarat?live=ba1'); await P.waitForSelector('.bx-hand'); await P.waitForTimeout(900);
  ok(await P.locator('.bx-hand').count() === 2 && await P.locator('.bx-tot').count() === 2 && await P.locator('.bx-pct').count() === 1, `${tag} baccarat: two hands with totals, roads and shares`);
  ok(await noScroll(), `${tag} baccarat: nothing scrolls`);
  ok(await P.evaluate(() => getComputedStyle(document.querySelector('.lx-baccarat')).backgroundImage.includes('bac-felt')), `${tag} baccarat: Canva felt`);
  await P.goto(BASE + '/#/table/holdem?live=ch1'); await P.waitForSelector('.ch-steps'); await P.waitForTimeout(900);
  ok(await P.locator('.ch-steps li').count() === 3 && await P.locator('.ch-row').count() === 3 && await P.locator('.ch-pays,.ch-tip').count() === 1, `${tag} hold'em: three steps, dealer / board / hand, pay table`);
  ok(await noScroll(), `${tag} hold'em: nothing scrolls`);
  const rx = await P.evaluate(() => { const b = document.querySelector('.lv-rx-btn').getBoundingClientRect(), c = document.querySelector('.lx-ctrl').getBoundingClientRect(); return b.bottom < c.top; }); ok(rx, `${tag} reactions button no longer covers the bets`);
  if (vp.width === 398) {
    await P.click('[data-spot=ante]'); await P.waitForTimeout(700); ok((await P.textContent('[data-info]')).startsWith('Bet €'), "hold'em: Ante placed");
    await P.waitForFunction(() => document.querySelector('[data-timer]')?.dataset.ph === 'decide', null, { timeout: 30000 }).catch(() => {}); await P.waitForTimeout(1200);
    ok(await P.locator('.ch-tip').count() === 1 && await P.locator('.ch-row.me em').count() === 1 && await P.locator('[data-d=call]').count() === 1, "hold'em: at the decision your hand is named, a tip and Call / Fold are shown");
    ok(await noScroll(), "hold'em: nothing scrolls at the decision");
    await P.goto(BASE + '/#/instant/mines'); await P.waitForSelector('.mf-board', { timeout: 15000 }).catch(() => {}); await P.waitForTimeout(800);
    ok(await imgsOk('.mf-logo') && await P.locator('.mf-win .mf-logo').count() === 1 && await P.evaluate(() => getComputedStyle(document.querySelector('.mf-logo')).pointerEvents === 'none'), 'mine field: the casino logo is a faint mark over the field (no clicks)');
  }
  await ctx.close();
}
ok(!errs.length, 'no page errors', errs.join(' | '));
await br.close(); console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
