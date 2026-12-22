// r36.24 Burning Vegas family: Burning Vegas 5 (renamed from Burning Hot Vegas, same id) and the same game on
// 20, 40 and 100 lines. All 5×3, same symbols, rules and sounds; the stake is shared by the lines.
// Rules level (seeded simulation through the v2 adapter the server uses) + Chrome emulation (Pixel 7) on the dev server.
// node tests/burning-vegas-family.mjs [baseUrl] [rounds=300000]
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const { RULES, playRound } = await import('../demo-app/js/v2/index.js');
const { MATH } = await import('../demo-app/js/engine5/math/packed.js');
const { GAMES } = await import('../demo-app/js/data.js');
const { LINES } = await import('../demo-app/js/v2/core.js');
const { THEMES } = await import('../demo-app/js/engine5/audio/themes.js');
const BASE = process.argv[2] || 'http://localhost:8765', N = Number(process.argv[3] || 300000);
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const FAM = [['burning-hot-vegas', 5, 0.2], ['burning-vegas-20', 20, 0.2], ['burning-vegas-40', 40, 0.4], ['burning-vegas-100', 100, 1]];

// ---------- catalog ----------
ok(FAM.every(([id, n]) => GAMES.some(g => g.id === id && g.title === `Burning Vegas ${n}` && g.lines === n)), 'four games: Burning Vegas 5, 20, 40 and 100 (Burning Vegas 5 keeps the old id)');
ok(!GAMES.some(g => /Burning Hot/i.test(g.title)), 'no game is called "Burning Hot" any more');
ok(FAM.every(([id, n]) => RULES[id]?.lines === n && RULES[id].label === `${n} LINES` && MATH[id].board.rows === 3 && MATH[id].board.reels === 5), 'every game is 5 reels × 3 rows with its own number of lines');
ok(LINES.length === 100 && new Set(LINES.map(String)).size === 100 && LINES.every(l => l.length === 5 && l.every(r => r >= 0 && r <= 2)), '100 different payline shapes for 5×3');
const b5 = MATH['burning-hot-vegas'];
ok(FAM.slice(1).every(([id]) => JSON.stringify(MATH[id].paytable) === JSON.stringify(b5.paytable) && JSON.stringify(MATH[id].scatters) === JSON.stringify(b5.scatters) && JSON.stringify(MATH[id].wild) === JSON.stringify(b5.wild)),
  'same paytable, same scatters (Stars, Dollars) and the same Clover as Burning Vegas 5');
ok(FAM.every(([id]) => THEMES[id] === THEMES['burning-hot-vegas']) && FAM.slice(1).every(([id]) => GAMES.find(g => g.id === id).art === 'burning-hot-vegas' && GAMES.find(g => g.id === id).fx === 'fire'), 'same sounds, same symbols and frame, same fire effect');
ok(FAM.every(([id, n, min]) => (GAMES.find(g => g.id === id).minBet ?? 0.2) === min && Math.abs(min / n - (n === 5 ? 0.04 : 0.01)) < 1e-9), 'smallest stake: €0.20 on 5 and 20 lines, €0.40 on 40, €1 on 100 (1 cent per line)');

// ---------- math, through the same adapter as the server ----------
for (const [id, n, min] of FAM) {
  let a = 77 + n, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
  let paid = 0, sq = 0, hits = 0, exp = 0, idle = 0, bad = 0, cents = 0;
  for (let i = 0; i < N; i++) {
    const r = playRound(id, min, rand, { paid: true }), s = r.steps[0], x = r.total / min; paid += x; sq += x * x; if (r.total > 0) hits++;
    if (Math.abs(r.steps.reduce((t, y) => t + y.total, 0) - r.total) > 0.011) bad++;
    if (s.expanded) { exp++; if (!s.expanded.every(rr => s.wins.some(w => w.kind === 'line' && w.cells.some(c => c[0] === rr)))) idle++; }
    for (const w of s.wins) if (Math.abs(w.amount * 100 - Math.round(w.amount * 100)) > 1e-6) cents++;
  }
  const m = paid / N, ci = 1.96 * Math.sqrt(sq / N - m * m) / Math.sqrt(N);
  ok(Math.abs(m - 0.955) < Math.max(0.02, ci * 1.5), `${RULES[id].title}: return ${(m * 100).toFixed(2)}% ±${(ci * 100).toFixed(2)} at the smallest stake (designed 95.5%, ${MATH[id].rtp.simRounds / 1e6}M rounds: ${(MATH[id].rtp.measured * 100).toFixed(2)}%)`, m);
  ok(bad === 0 && cents === 0 && idle === 0 && exp > 0, `${RULES[id].title}: wins add up, pay whole cents, a Clover grows only in a winning line (${(exp / N * 100).toFixed(1)}% of rounds), hit ${(hits / N * 100).toFixed(1)}%`, JSON.stringify({ bad, cents, idle }));
}

// ---------- screen ----------
let srv = null;
if (!process.argv[2]) {
  fs.rmSync('/tmp/bvfam.json', { force: true });
  // a saved setting from before the rename: the title stored is the old default
  fs.writeFileSync('/tmp/bvfam.json', JSON.stringify({ docs: { ['cfg\u0000settings']: { col: 'cfg', id: 'settings', data: { games: { 'burning-hot-vegas': { enabled: true, badge: 'NEW', order: 1, minBet: 0.2, maxBet: 500, payout: 100, title: 'Burning Hot Vegas' } } }, version: 1 } }, events: [], audit: [], seq: 0 }));
  srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, '8797'], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: '/tmp/bvfam.json' } });
  await new Promise(r => setTimeout(r, 1200));
}
const URL0 = process.argv[2] || 'http://localhost:8797';
const pub = await fetch(URL0 + '/api/play?a=pub').then(r => r.json());
ok(pub.games?.['burning-hot-vegas']?.title === 'Burning Vegas 5' && FAM.slice(1).every(([id, n, min]) => pub.games[id]?.title === `Burning Vegas ${n}` && pub.games[id].minBet === min && pub.games[id].enabled !== false),
  'the casino settings show the new names (an old saved "Burning Hot Vegas" title becomes "Burning Vegas 5") and the new games are on', JSON.stringify(FAM.map(([id]) => pub.games?.[id]?.title)));
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const ctx = await br.newContext(devices['Pixel 7']);
await ctx.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
const p = await ctx.newPage(); const errs = [], bad404 = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400 && /\.webp/.test(r.url())) bad404.push(r.url()); });
await p.goto(URL0 + '/#/slots'); await p.waitForSelector('#sq'); await p.fill('#sq', 'burning'); await p.waitForTimeout(600);
const tiles = await p.$$eval('.grid .tile', t => t.map(x => ({ text: x.textContent, img: x.querySelector('img')?.getAttribute('src') || '' })));
ok(tiles.length === 4 && FAM.every(([id, n]) => tiles.some(t => t.text.includes(`Burning Vegas ${n}`))), 'search "burning" finds the 4 games', tiles.map(t => t.text.trim().slice(0, 30)).join(' | '));
ok(FAM.every(([id]) => tiles.some(t => t.img.includes(`/${id}/cover.webp`))), 'each game has its own cover (with its number)', tiles.map(t => t.img).join(' '));
await p.screenshot({ path: '/tmp/out/bv-lobby.png' }).catch(() => {});
for (const [id, n] of FAM) {
  await p.goto(URL0 + `/#/game/${id}?demo`); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(1500);
  const v = await p.evaluate(() => ({ title: document.body.textContent, framed: !!document.querySelector('.machine.framed'), fire: document.querySelector('.fx-fire') != null, imgs: [...document.querySelectorAll('[data-reels] img')].map(i => i.getAttribute('src')) }));
  ok(v.title.includes(`Burning Vegas ${n}`.toUpperCase()) || v.title.includes(`Burning Vegas ${n}`), `${id}: opens as "Burning Vegas ${n}"`);
  ok(v.framed && v.fire && v.imgs.length >= 15 && v.imgs.every(s => s.includes('burning-hot-vegas/symbols/')), `${id}: the flaming frame, the fire effect and the same symbol art`, JSON.stringify({ framed: v.framed, fire: v.fire, n: v.imgs.length, s: v.imgs[0] }));
  if (n === 100) await p.screenshot({ path: '/tmp/out/bv-100.png' }).catch(() => {});
}
// a forced round with a Clover win on Burning Vegas 100: the reel fills, the line is drawn
let a2 = 5, b2 = 0x9e3779b9; const rand2 = () => { let t = a2 ^ (a2 << 11); a2 = b2; b2 = (b2 ^ (b2 >>> 19)) ^ (t ^ (t >>> 8)); return (b2 >>> 0) / 4294967296; };
let sample = null; for (let i = 0; i < 200000 && !sample; i++) { const r = playRound('burning-vegas-100', 1, rand2, { paid: true }); if (r.steps[0].expanded && r.steps[0].wins.some(w => w.kind === 'line' && w.line >= 40)) sample = r; }
ok(!!sample, 'a Burning Vegas 100 round with a Clover and a win on a line above 40 exists');
const ctx2 = await br.newContext(devices['Pixel 7']);
await ctx2.addInitScript(r => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-bet', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); window.__vgRound = { 'burning-vegas-100': r }; }, sample);
const p2 = await ctx2.newPage(); p2.on('pageerror', e => errs.push(e.message));
await p2.goto(URL0 + '/#/game/burning-vegas-100?demo'); await p2.waitForSelector('[data-spin]'); await p2.waitForTimeout(1500);
await p2.tap('[data-spin]'); let wild = false, line = false;
for (let i = 0; i < 80 && !(wild && line); i++) { await p2.waitForTimeout(100); const s = await p2.evaluate(() => ({ w: /WILD REEL/.test(document.querySelector('[data-msg]')?.textContent || '') || !!document.querySelector('.heldcell.fring, .burn'), l: !!document.querySelector('[data-lines] polyline') })); wild ||= s.w; line ||= s.l; }
ok(wild && line, 'Burning Vegas 100 on screen: the Clover catches fire and a payline is drawn', JSON.stringify({ wild, line }));
await p2.waitForTimeout(4000); await p2.screenshot({ path: '/tmp/out/bv-100-win.png' }).catch(() => {});
ok(!errs.length && !bad404.length, 'no page errors, no missing pictures', errs.concat(bad404).join(' | '));
await br.close(); srv?.kill();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
