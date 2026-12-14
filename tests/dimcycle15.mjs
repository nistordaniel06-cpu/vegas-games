// Multi-line win: background cells keep the same brightness while the lines take turns; no-win round
// stays clear; single-line win highlights once. Chrome, iPhone 13 and Pixel 7 profiles.
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const B = {
  multi: [['seven', 'seven', 'seven'], ['seven', 'crown', 'lemon'], ['seven', 'plum', 'seven'], ['orange', 'grapes', 'cherry'], ['bell', 'lemon', 'melon']],
  seven: [['seven', 'grapes', 'melon'], ['seven', 'lemon', 'lemon'], ['seven', 'lemon', 'plum'], ['orange', 'orange', 'seven'], ['lemon', 'plum', 'plum']],
  none: [['cherry', 'grapes', 'melon'], ['lemon', 'orange', 'plum'], ['bell', 'seven', 'grapes'], ['orange', 'melon', 'cherry'], ['plum', 'lemon', 'bell']]
};
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const [dev, prof] of [['iPhone 13', devices['iPhone 13']], ['Pixel 7', devices['Pixel 7']]]) for (const speed of [1, 2, 3]) {
  const c = await b.newContext(prof);
  await c.addInitScript(sp => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: sp }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); }, speed);
  const p = await c.newPage(); await p.goto('http://localhost:8765/#/game/royal-crown-40?demo'); await p.waitForTimeout(1500);
  const run = async board => { await p.evaluate(g => { window.__vgFixture = { 'royal-crown-40': { name: 't', grids: [g] } }; }, board); await p.tap('[data-spin]'); await p.waitForFunction(() => document.querySelector('[data-spin]').dataset.art === 'spin', null, { timeout: 15000 }); for (let k = 0; k < 10 && await p.locator('.bigwin2').isVisible().catch(() => false); k++) { await p.mouse.click(10, 300); await p.waitForTimeout(250); } };
  const tag = `${dev} ${['', '>', '>>', '>>>'][speed]}`;
  // no win: every symbol stays fully clear
  await run(B.none); await p.waitForTimeout(500);
  const nw = await p.evaluate(() => [...document.querySelectorAll('[data-reels] .sym')].filter(e => e.offsetParent).map(e => +getComputedStyle(e).opacity));
  ok(nw.every(o => o === 1) && !(await p.evaluate(() => document.querySelector('[data-lines]').innerHTML)), `${tag}: no win — symbols stay clear, no line`);
  // single line: highlight applied once, winners clear, others readable (60 %)
  await run(B.seven); await p.waitForTimeout(300);           // highlight applied once (after 34 ms); from here nothing should change
  const one = await p.evaluate(async () => { const toggles = { n: 0 }; const mo = new MutationObserver(ms => toggles.n += ms.length); mo.observe(document.querySelector('[data-reels]'), { attributes: true, subtree: true, attributeFilter: ['class'] }); await new Promise(z => setTimeout(z, 2500)); mo.disconnect(); const s = [...document.querySelectorAll('[data-reels] .sym.win')].length, d = [...document.querySelectorAll('[data-reels] .sym.dim')].map(e => +getComputedStyle(e).opacity); return { win: s, dimOp: [...new Set(d)], toggles: toggles.n }; });
  ok(one.win === 3 && one.dimOp.length === 1 && one.dimOp[0] === .6 && one.toggles === 0, `${tag}: 3 sevens (pays on 2 lines with the same cells) — highlighted once, others at 60 %, no class change while it stays on screen`, JSON.stringify(one));
  // several lines: cells that are never part of a line keep the same brightness through the turns
  await run(B.multi); await p.waitForTimeout(400);
  const cyc = await p.evaluate(async () => { const cells = [...document.querySelectorAll('[data-reels] .sym')].filter(e => e.offsetParent); const seen = cells.map(() => new Set()); const lines = new Set(); for (let i = 0; i < 70; i++) { cells.forEach((e, k) => seen[k].add(e.classList.contains('win') ? 'w' : +getComputedStyle(e).opacity)); lines.add(document.querySelector('[data-lines]').innerHTML); await new Promise(z => setTimeout(z, 50)); } const never = cells.filter((e, k) => !seen[k].has('w')); return { lines: lines.size, background: never.length, steady: never.every(e => seen[cells.indexOf(e)].size === 1), values: [...new Set(never.flatMap(e => [...seen[cells.indexOf(e)]]))] }; });
  ok(cyc.lines > 1 && cyc.background > 0 && cyc.steady, `${tag}: several lines — ${cyc.lines} lines take turns, ${cyc.background} background cells keep the same brightness`, JSON.stringify(cyc.values));
  await c.close();
}
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
