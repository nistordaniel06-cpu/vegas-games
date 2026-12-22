// r36.6: the bonus says how many free spins it gives, a retrigger says how many it adds, and every announced spin is
// played (Golden Book r36.7: 3/4/5 books = 10/15/20 free spins, 4 books also pay 20× the stake; 3 books in the free spins = +10).
// Chrome emulation (Pixel 7), Demo mode with a forced round from the same rules engine.
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const { playRound, RULES, kOf } = await import('../demo-app/js/v2/index.js');
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
let a = 99, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
const k = kOf(RULES['golden-book']); let re = null, four = null;
for (let i = 0; i < 3e6 && !(re && four); i++) {
  const r = playRound('golden-book', 0.2, rand, { k, paid: true }); if (!r.steps[0].trigger) continue;
  const f = r.steps.filter(x => x.type === 'feature'), books = r.steps[0].grid.flat().filter(x => x === 'book').length;
  if (!re && books === 3 && f.length === 20 && f.filter(x => x.retrigger).length === 1 && f.find(x => x.retrigger).retrigger === 10) re = r;
  if (!four && books === 4 && f.length === 15) four = r;
}
ok(four.steps[0].freeSpins === 15 && four.steps[0].wins.some(w => w.kind === 'scatter' && w.count === 4 && w.mult === 20), 'rules: 4 books give 15 free spins and pay 20× the stake');
ok(re.steps[0].freeSpins === 10, 'a round with a retrigger still announces 10 at the start');
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
async function play(round) {
  const ctx = await br.newContext(devices['Pixel 7']);
  await ctx.addInitScript(r => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2, speed: 3 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); window.__vgRound = { 'golden-book': r }; }, round);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(BASE + '/#/game/golden-book?demo'); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__m = []; window.__b = []; const m = document.querySelector('[data-msg]'), f = document.querySelector('[data-fsbar]');
    new MutationObserver(() => { if (window.__m.at(-1) !== m.textContent) window.__m.push(m.textContent); }).observe(m, { childList: true, characterData: true, subtree: true });
    new MutationObserver(() => { if (window.__b.at(-1) !== f.textContent) window.__b.push(f.textContent); }).observe(f, { childList: true, characterData: true, subtree: true }); });
  await p.tap('[data-spin]');
  for (let i = 0; i < 150; i++) { await p.waitForTimeout(1000); if (await p.evaluate(() => window.__m.some(x => /ROUND WIN/.test(x)))) break; }
  const r = await p.evaluate(() => ({ m: window.__m, b: window.__b })); await ctx.close(); return { ...r, errs };
}
let r = await play(four);
ok(r.m.includes('BONUS! 15 FREE SPINS'), '4 books: the screen says "BONUS! 15 FREE SPINS"', r.m.slice(0, 4).join(' | '));
ok(r.m.some(x => /^4 × Golden Book anywhere = /.test(x)), '4 books: the 20× prize is shown as money', r.m.filter(x => /anywhere/.test(x)).join(' | '));
ok(r.b.length === 15 && /15\/15/.test(r.b.at(-1)), 'all 15 free spins are played', r.b.at(-1));
ok(!r.errs.length, 'no page errors', r.errs.join('|'));
r = await play(re);
ok(r.m.includes('BONUS! 10 FREE SPINS'), 'retrigger round: starts with "BONUS! 10 FREE SPINS"');
ok(r.m.some(x => /^\+10 FREE SPINS · 20 IN TOTAL$/.test(x)), 'retrigger: "+10 FREE SPINS · 20 IN TOTAL" is shown', r.m.filter(x => /\+/.test(x)).join(' | '));
ok(r.b.length === 20 && /20\/20/.test(r.b.at(-1)), 'all 20 free spins are played', `${r.b.length} ${r.b.at(-1)}`);
ok(!r.errs.length, 'no page errors', r.errs.join('|'));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
