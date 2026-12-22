// r36.10 Burning Hot Vegas: 5×3, 5 lines, Clover wild on reels 2-4 that fills its reel when that pays more,
// Violet Stars (reels 1, 3, 5) and Dollars (all reels) paid anywhere, gamble and the casino jackpot.
// Rules level (seeded simulation) + Chrome emulation (Pixel 7) on the dev server. Sound not listened to.
import fs from 'node:fs';
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const { RULES, playRound } = await import('../demo-app/js/v2/index.js');
const { MATH } = await import('../demo-app/js/engine5/math/packed.js');
const { GAMES } = await import('../demo-app/js/data.js');
const BASE = process.argv[2] || 'http://localhost:8765';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const id = 'burning-hot-vegas', def = RULES[id], M = MATH[id];
ok(!!def && GAMES.some(g => g.id === id && g.title === 'Burning Vegas 5'), 'the game exists in the casino as "Burning Vegas 5" (r36.24: renamed, same id)');
ok(def.lines === 5 && def.board.reels === 5 && def.board.rows === 3 && def.features.gamble && def.features.jackpot, '5×3, 5 lines, gamble and jackpot on');
ok(M.weights.base.every((w, r) => (r >= 1 && r <= 3) === !!w.clover), 'the Clover lands only on reels 2, 3 and 4');
ok(M.weights.base.every((w, r) => [0, 2, 4].includes(r) === !!w.star), 'the Violet Star lands only on reels 1, 3 and 5');
ok(M.weights.base.every(w => w.dollar > 0), 'the Dollar lands on every reel');
let a = 77, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
const N = 600000; let paid = 0, hits = 0, exp = 0, notExp = 0, idle = 0, both = 0, bad = 0, notBetter = 0, sc = { star: 0, dollar: 0 }, sample = null;
for (let i = 0; i < N; i++) {
  const r = playRound(id, 1, rand, { paid: true }), s = r.steps[0]; paid += r.total; if (r.total > 0) hits++;
  if (Math.abs(r.steps.reduce((t, x) => t + x.total, 0) - r.total) > 0.011) bad++;
  for (const w of s.wins) if (w.kind === 'scatter') sc[w.sym]++;
  if (s.wins.filter(w => w.kind === 'scatter').length === 2) both++;
  if (!s.expanded && [1, 2, 3].some(rr => s.grid[rr].includes('clover'))) notExp++;
  if (s.expanded && !s.expanded.every(rr => s.wins.some(w => w.kind === 'line' && w.cells.some(c => c[0] === rr)))) idle++;
  if (s.expanded) { exp++; if (!s.expanded.every(rr => rr >= 1 && rr <= 3 && s.grid[rr].includes('clover'))) bad++; if (!sample) sample = r; }   // the step keeps the landed grid; the screen fills the listed reels
}
const rtp = paid / N;
ok(Math.abs(rtp - 0.955) < 0.012, `return over ${N} rounds ${(rtp * 100).toFixed(2)}% (target 95.5%, admin-only)`);
ok(hits / N > 0.15 && hits / N < 0.20, `about one round in six wins (${(hits / N * 100).toFixed(1)}%; r36.16: cherries pay from 3)`);
{ const pt = JSON.parse(fs.readFileSync(new URL("../demo-app/js/engine5/math/burning-hot-vegas.json", import.meta.url), "utf8")).paytable; ok(!pt.cherry["2"] && pt.cherry["3"] === 10, "cherries pay from 3 in a row (no pay for 2)"); }
ok(exp > 0 && bad === 0 && idle === 0 && notExp > 0, `r36.19: a Clover fills its reel only when that reel is in a winning line (${(exp / N * 100).toFixed(1)}% of rounds; ${(notExp / N * 100).toFixed(1)}% stay single), totals add up`, `filled without a win: ${idle}`);
ok(sc.star > 0 && sc.dollar > 0 && both > 0, `both scatters pay, also together in one round (stars ${sc.star}, dollars ${sc.dollar}, together ${both})`);
ok(/Violet Star/.test(def.feature) === false && def.symbols.star === 'Violet Star' && /15× your total stake/.test(def.feature), 'the rules name the Violet Star and the scatter pays');
// screen
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await br.newContext(devices['Pixel 7']);
await ctx.addInitScript(r => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-bet', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); window.__vgRound = { 'burning-hot-vegas': r }; }, sample);
const p = await ctx.newPage(); const errs = [], bad404 = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400 && /burning-hot-vegas|\.webp/.test(r.url())) bad404.push(r.url()); });
await p.goto(BASE + '/#/game/burning-hot-vegas?demo'); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(2000);
const view = await p.evaluate(() => ({ title: /BURNING VEGAS 5|Burning Vegas 5/.test(document.body.textContent), framed: !!document.querySelector('.machine.framed'), imgs: [...document.querySelectorAll('[data-reels] img')].map(i => i.src.split('/').slice(-3).join('/')), broken: [...document.querySelectorAll('[data-reels] img')].filter(i => i.complete && !i.naturalWidth).length }));
ok(view.title && view.framed, 'the game opens with its title and its flaming frame');
ok(view.imgs.length >= 15 && view.imgs.every(s => s.startsWith('burning-hot-vegas/symbols/')) && !view.broken, 'all 15 cells show the game\'s own symbol art', view.imgs.slice(0, 3).join(','));
await p.tap('[data-spin]'); let wildMsg = false;
for (let i = 0; i < 40 && !wildMsg; i++) { await p.waitForTimeout(100); wildMsg = await p.evaluate(() => /WILD REEL/.test(document.querySelector('[data-msg]').textContent)); }
ok(wildMsg, 'a filling Clover shows "WILD REEL!"');
// r36.17: the Clover bursts into a ring of fire that jumps from cell to cell; the reel ends as Clovers on burning backgrounds
let ring = 0; for (let i = 0; i < 30 && !ring; i++) { ring = await p.locator('.heldcell.fring').count(); if (!ring) await p.waitForTimeout(40); }
await p.screenshot({ path: '/tmp/bhv-ring.png' });
ok(ring >= 1 && await p.evaluate(() => getComputedStyle(document.querySelector('.heldcell.fring i')).backgroundImage.includes('fire-ring')), 'the Clover bursts into a ring of fire');
await p.waitForFunction(() => document.querySelectorAll('.reel.fire .sym.burn').length >= 3 && !document.querySelector('.heldcell.fring'), null, { timeout: 5000 }).catch(() => {});
const burn = await p.evaluate(() => { const r = document.querySelector('.reel.fire'), cells = [...r.querySelectorAll('.sym.burn')].slice(1, 4); return { n: cells.length, clover: cells.every(c => c.dataset.s === 'clover'), bg: cells.every(c => getComputedStyle(c).backgroundImage.includes('fire-cell')) }; });
ok(burn.n === 3 && burn.clover && burn.bg, 'the whole reel turns into Clovers on burning backgrounds', JSON.stringify(burn));
await p.waitForTimeout(700); await p.screenshot({ path: '/tmp/bhv-burn.png' });
ok(await p.evaluate(() => [...document.querySelectorAll('.sym.win')].some(c => getComputedStyle(c).backgroundImage.includes('fire-cell'))), 'winning symbols burn too');
await p.waitForTimeout(3500);
ok(await p.evaluate(() => /€[1-9]/.test(document.querySelector('[data-win]').textContent)), 'the round win is shown');
ok(!errs.length && !bad404.length, 'no page errors, no missing pictures', errs.concat(bad404).join(' | '));
await p.goto(BASE + '/#/'); await p.waitForTimeout(2500);
ok(await p.evaluate(() => [...document.querySelectorAll('img')].some(i => /burning-hot-vegas\/cover\.webp/.test(i.src) || /burning-hot-vegas/.test(i.closest('[data-g],[data-id],a')?.outerHTML || ''))), 'the lobby shows the new game');
// r36.20 sound, rendered offline in Chrome and measured (not listened to): a spin loop that repeats every 0.32 s,
// a fire burst and a coin pour that sit low, mostly under 400 Hz, like the game it is styled on
const snd = await p.evaluate(async () => {
  const { AudioManager } = await import('/js/engine5/audio/audio-manager.js');
  const { THEMES } = await import('/js/engine5/audio/themes.js');
  const R = 22050, render = async (fn, sec) => { const ctx = new OfflineAudioContext(1, R * sec, R), a = new AudioManager('burning-hot-vegas', { ctx, storage: null }); fn(a); return (await ctx.startRendering()).getChannelData(0); };
  const spin = await render(a => { for (let n = 0; n < 24; n++) a.play('spinTick', n, 0.05 + n * 0.08); }, 2.2);
  const env = []; for (let i = 0; i + 110 < spin.length; i += 110) { let s = 0; for (let j = 0; j < 110; j++) s += spin[i + j] ** 2; env.push(Math.sqrt(s / 110)); }
  const m = env.reduce((x, y) => x + y) / env.length, e = env.map(v => v - m); let best = 0, lag = 0;
  for (let L = 8; L < 100; L++) { let c = 0; for (let i = 0; i + L < e.length; i++) c += e[i] * e[i + L]; if (c > best) { best = c; lag = L; } }
  const low = async ev => { const d = await render(a => a.play(ev, 20, 0.05), 3); const ctx = new OfflineAudioContext(1, d.length, R), src = ctx.createBufferSource(), b = ctx.createBuffer(1, d.length, R); b.copyToChannel(d, 0); src.buffer = b; const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 400; src.connect(f).connect(ctx.destination); src.start(); const lo = (await ctx.startRendering()).getChannelData(0); let a = 0, z = 0; for (let i = 0; i < d.length; i++) { a += d[i] ** 2; z += lo[i] ** 2; } return z / a; };
  // r36.22: the win music is faded out when the next spin starts, so two rounds never play on top of each other
  const cutRms = async withSpin => { const ctx = new OfflineAudioContext(1, R * 3, R), a = new AudioManager('burning-hot-vegas', { ctx, storage: null }); a.play('bigWin', 20, 0);
    if (withSpin) ctx.suspend(1).then(() => { a.play('spinStart'); ctx.resume(); });
    const d = (await ctx.startRendering()).getChannelData(0); let z = 0; for (let i = Math.round(R * 1.4); i < R * 3; i++) z += d[i] ** 2; return Math.sqrt(z / (R * 1.6)); };
  const cutRatio = (await cutRms(true)) / (await cutRms(false));
  const t = THEMES['burning-hot-vegas'];
  return { own: !!(t && t.ownWins && t.spinTick && t.cutOnSpin), cutRatio, period: lag * 110 / R, bigLow: await low('bigWin'), fireLow: await low('wildExpand') };
});
ok(snd.own, 'Burning Hot Vegas has its own sounds: a spin loop and its own wins');
ok(Math.abs(snd.period - 0.32) < 0.03, 'the spin loop repeats every 0.32 s', snd.period);
ok(snd.cutRatio < 0.25, 'a new spin fades out the win music still playing (no two rounds on top of each other)', snd.cutRatio);
ok(snd.bigLow > 0.6 && snd.fireLow > 0.6, 'the big-win coin pour and the fire burst sit low (most energy under 400 Hz)', JSON.stringify(snd));
await br.close();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
