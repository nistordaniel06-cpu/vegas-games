// r36.8 Golden Book: at the bonus the book opens, its pages flip through the symbols and stop on the special symbol
// the rules picked; that symbol stays shown on the frame during the free spins and goes away after them.
// Chrome emulation (Pixel 7), Demo mode with forced rounds from the same rules engine. Sound not listened to.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const { playRound, RULES, kOf } = await import('../demo-app/js/v2/index.js');
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
let a = 31, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
const k = kOf(RULES['golden-book']), want = { explorer: null, ten: null };
for (let i = 0; i < 4e6 && Object.values(want).some(v => !v); i++) { const r = playRound('golden-book', 0.2, rand, { k, paid: true }); const p = r.steps[0].pick; if (r.steps[0].trigger && p in want && !want[p] && r.steps.filter(x => x.type === 'feature').length === 10) want[p] = r; }
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
for (const [pick, speed] of [['explorer', 1], ['ten', 3]]) {
  const ctx = await br.newContext(devices['Pixel 7']);
  await ctx.addInitScript(([r, sp]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2, speed: sp }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); window.__vgRound = { 'golden-book': r }; }, [want[pick], speed]);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); const T = `${pick}, speed ${speed}:`;
  await p.goto(BASE + '/#/game/golden-book?demo'); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__st = []; window.__flips = 0; window.__pages = []; new MutationObserver(() => { const s = document.querySelector('.br-stage'); if (s && window.__st.at(-1) !== s.className) window.__st.push(s.className); const l = document.querySelector('.br-leaf.flip'); if (l && !l.__c) { l.__c = 1; } const r = document.querySelector('.br-right .br-sym img'); if (r && window.__pages.at(-1) !== r.src) window.__pages.push(r.src); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class'] }); });
  await p.tap('[data-spin]');
  await p.waitForSelector('.bookreveal', { timeout: 30000 }); const t0 = Date.now();
  await p.waitForSelector('.br-right.chosen', { timeout: 15000 });
  const chosen = await p.evaluate(() => document.querySelector('.br-right .br-sym img').src.split('/').pop());
  const name = await p.evaluate(() => document.querySelector('.br-name').textContent);
  await p.waitForSelector('.spbadge', { timeout: 10000 }); const dur = Date.now() - t0;
  const r = await p.evaluate(() => ({ st: window.__st, pages: window.__pages.map(x => x.split('/').pop()), badge: document.querySelector('.spbadge img').src.split('/').pop(), gone: !document.querySelector('.bookreveal') }));
  ok(r.st[0] === 'br-stage closed' && r.st.includes('br-stage opening') && r.st.at(-1).includes('open'), `${T} the closed book opens`, r.st.join(' > '));
  ok(r.pages.length >= (speed === 3 ? 4 : 6), `${T} the pages flip through several symbols`, r.pages.join(','));
  ok(chosen.startsWith(pick === 'ten' ? 'card-10' : pick) || chosen.includes(pick), `${T} the book stops on the special symbol of the round`, chosen);
  ok(/SPECIAL SYMBOL/.test(name) && /expands/.test(name), `${T} the page names it and says it expands`, name);
  ok(r.badge === chosen && r.gone, `${T} the special symbol stays on the frame during the free spins`, r.badge);
  ok(speed === 3 ? dur < 3600 : dur > 3500 && dur < 7500, `${T} the book takes ${dur} ms`, dur);
  for (let i = 0; i < 120; i++) { await p.waitForTimeout(1000); if (await p.evaluate(() => /ROUND WIN/.test(document.querySelector('[data-msg]').textContent))) break; }
  ok(!(await p.locator('.spbadge').count()), `${T} the badge goes away after the free spins`);
  ok(!errs.length, `${T} no page errors`, errs.join('|'));
  await ctx.close();
}
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
