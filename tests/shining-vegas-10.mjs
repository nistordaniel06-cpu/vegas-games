// r36.25 Shining Vegas 10: 5×3, 10 fixed lines, Crown wild on reels 2-4 that fills its reel when it is in a winning line,
// Stars (reels 1, 3, 5) and Dollars (all reels) paid anywhere, gamble and the Crown Cards jackpot. Own Canva art, own
// synthesized sounds. Rules level (seeded simulation through the server's v2 adapter), sounds rendered offline in Chrome
// and measured (not listened to), screen in Chrome emulation (Pixel 7).   node tests/shining-vegas-10.mjs [baseUrl] [rounds]
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { chromium, devices } from 'playwright-core'; import './age-patch.mjs';
const { RULES, playRound } = await import('../demo-app/js/v2/index.js');
const { MATH } = await import('../demo-app/js/engine5/math/packed.js');
const { GAMES } = await import('../demo-app/js/data.js');
const N = Number(process.argv[3] || 300000), id = 'shining-vegas-10';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const g = GAMES.find(x => x.id === id), M = MATH[id], def = RULES[id];
ok(g?.title === 'Shining Vegas 10' && def?.lines === 10 && def.label === '10 LINES' && M.board.reels === 5 && M.board.rows === 3, 'the game is in the casino as "Shining Vegas 10": 5 reels × 3 rows, 10 lines');
ok(!GAMES.some(x => /shining crown/i.test(x.title)), 'the original game\'s name is not used');
const W = M.weights.base;
ok(W.every((w, r) => ('crown' in w) === [1, 2, 3].includes(r) && ('star' in w) === [0, 2, 4].includes(r) && 'dollar' in w), 'the Crown lands on reels 2, 3 and 4, the Star on reels 1, 3 and 5, the Dollar on every reel');
ok(M.wild.sym === 'crown' && M.wild.expand.mode === 'ifWins' && JSON.stringify(M.wild.notFor) === '["star","dollar"]' && Object.values(M.paytable).every(p => !p['2'] && p['3'] > 0), 'the Crown is wild (not for Stars and Dollars) and fills its reel only in a winning line; every symbol pays from 3');
ok(M.rtp.target === 0.955 && M.rtp.scale === 1, 'designed return 95.5% (pays unscaled, so the line bet pays whole cents)');
let a = 11, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
let paid = 0, sq = 0, hits = 0, exp = 0, idle = 0, bad = 0, cents = 0, sc = { star: 0, dollar: 0 };
for (let i = 0; i < N; i++) {
  const r = playRound(id, 0.2, rand, { paid: true }), s = r.steps[0], x = r.total / 0.2; paid += x; sq += x * x; if (r.total > 0) hits++;
  if (Math.abs(r.steps.reduce((t, y) => t + y.total, 0) - r.total) > 0.011) bad++;
  if (s.expanded) { exp++; if (!s.expanded.every(rr => s.wins.some(w => w.kind === 'line' && w.cells.some(c => c[0] === rr)))) idle++; }
  for (const w of s.wins) { if (Math.abs(w.amount * 100 - Math.round(w.amount * 100)) > 1e-6) cents++; if (w.kind === 'scatter') sc[w.sym]++; }
}
const m = paid / N, ci = 1.96 * Math.sqrt(sq / N - m * m) / Math.sqrt(N);
ok(Math.abs(m - 0.955) < Math.max(0.025, ci * 1.5), `return ${(m * 100).toFixed(2)}% ±${(ci * 100).toFixed(2)} at €0.20 (designed 95.5%; ${M.rtp.simRounds / 1e6}M rounds: ${(M.rtp.measured * 100).toFixed(2)}%)`, m);
ok(bad === 0 && cents === 0 && idle === 0 && exp > 0 && sc.star > 0 && sc.dollar > 0, `wins add up and pay whole cents; a Crown grows only in a winning line (${(exp / N * 100).toFixed(1)}% of rounds); both scatters pay; hit ${(hits / N * 100).toFixed(1)}%`, JSON.stringify({ bad, cents, idle, sc }));
const man = JSON.parse(fs.readFileSync(new URL('../demo-app/assets/slots/manifest.json', import.meta.url), 'utf8'));
const files = [...Object.keys(M.symbols).map(s => `assets/slots/${id}/symbols/${s}.webp`), ...['cover', 'background', 'frame'].map(f => `assets/slots/${id}/${f}.webp`)];
ok(files.every(f => man.files.includes(f) && fs.existsSync(new URL('../demo-app/' + f, import.meta.url))) && man.frames[id]?.il > 0, 'its own art: 11 symbols, frame, background and cover (Canva, original)', files.filter(f => !man.files.includes(f)).join(' '));

let srv = null;
if (!process.argv[2]) { srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, '8798'], { stdio: 'ignore', env: { ...process.env, VGD_LOCAL_FILE: '/tmp/sv10.json' } }); await new Promise(r => setTimeout(r, 1200)); }
const URL0 = process.argv[2] || 'http://localhost:8798';
const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--autoplay-policy=no-user-gesture-required'] });
const p0 = await br.newPage(); await p0.goto(URL0 + '/#/'); await p0.waitForTimeout(600);
// sound, rendered offline in Chrome and measured: a spin loop that repeats every 0.32 s, a bright ringing win (mostly
// 1-5 kHz), the crown's golden shine instead of the fire sound, and the win music faded out by the next spin
const snd = await p0.evaluate(async () => {
  const { AudioManager } = await import('/js/engine5/audio/audio-manager.js');
  const { THEMES } = await import('/js/engine5/audio/themes.js');
  const R = 22050, render = async (fn, sec) => { const ctx = new OfflineAudioContext(1, R * sec, R), a = new AudioManager('shining-vegas-10', { ctx, storage: null }); fn(a, ctx); return (await ctx.startRendering()).getChannelData(0); };
  const spin = await render(a => { for (let n = 0; n < 24; n++) a.play('spinTick', n, 0.05 + n * 0.08); }, 2.2);
  const env = []; for (let i = 0; i + 110 < spin.length; i += 110) { let s = 0; for (let j = 0; j < 110; j++) s += spin[i + j] ** 2; env.push(Math.sqrt(s / 110)); }
  const mm = env.reduce((x, y) => x + y) / env.length, e = env.map(v => v - mm); let best = 0, lag = 0;
  for (let L = 8; L < 100; L++) { let c = 0; for (let i = 0; i + L < e.length; i++) c += e[i] * e[i + L]; if (c > best) { best = c; lag = L; } }
  const band = async ev => { const d = await render(a => a.play(ev, 4, 0.05), 4); const f = async (type, hz) => { const ctx = new OfflineAudioContext(1, d.length, R), src = ctx.createBufferSource(), bf = ctx.createBuffer(1, d.length, R); bf.copyToChannel(d, 0); src.buffer = bf; const q = ctx.createBiquadFilter(); q.type = type; q.frequency.value = hz; src.connect(q).connect(ctx.destination); src.start(); const o = (await ctx.startRendering()).getChannelData(0); let z = 0; for (const v of o) z += v * v; return z; }; let all = 0; for (const v of d) all += v * v; return (await f('highpass', 1000)) / all; };
  const cutRms = async withSpin => { const ctx = new OfflineAudioContext(1, R * 3, R), a = new AudioManager('shining-vegas-10', { ctx, storage: null }); a.play('bigWin', 20, 0); if (withSpin) ctx.suspend(1).then(() => { a.play('spinStart'); ctx.resume(); }); const d = (await ctx.startRendering()).getChannelData(0); let z = 0; for (let i = Math.round(R * 1.4); i < R * 3; i++) z += d[i] ** 2; return Math.sqrt(z / (R * 1.6)); };
  const t = THEMES['shining-vegas-10'];
  return { own: !!(t && t.ownWins && t.cutOnSpin && t.spinTick && t.fxIgnite && t.fxRing && t.fxBoom && t !== THEMES['burning-hot-vegas']), period: lag * 110 / R, high: await band('win'), cut: (await cutRms(true)) / (await cutRms(false)) };
});
ok(snd.own, 'its own sound theme (spin loop, ringing wins, a crown shine instead of the fire sound), not the Burning Vegas one');
ok(Math.abs(snd.period - 0.32) < 0.03, 'the spin loop chimes every 0.32 s', snd.period);
ok(snd.high > 0.5, 'the win rings bright (most energy above 1 kHz)', snd.high);
ok(snd.cut < 0.25, 'a new spin fades out the win music still playing', snd.cut);

const ctx = await br.newContext(devices['Pixel 7']);
await ctx.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
const p = await ctx.newPage(); const errs = [], bad404 = []; p.on('pageerror', e => errs.push(e.message)); p.on('response', r => { if (r.status() >= 400 && /\.webp/.test(r.url())) bad404.push(r.url()); });
await p.goto(URL0 + '/#/slots'); await p.waitForSelector('#sq'); await p.fill('#sq', 'shining'); await p.waitForTimeout(600);
const tiles = await p.$$eval('.grid .tile', t => t.map(x => ({ text: x.textContent, img: x.querySelector('img')?.getAttribute('src') || '' })));
ok(tiles.length === 1 && tiles[0].text.includes('Shining Vegas 10') && tiles[0].img.includes(`/${id}/cover.webp`), 'search "shining" finds it, with its own cover', JSON.stringify(tiles));
await p.goto(URL0 + `/#/game/${id}?demo`); await p.waitForSelector('[data-spin]'); await p.waitForTimeout(1500);
const v = await p.evaluate(() => ({ t: document.body.textContent, framed: !!document.querySelector('.machine.framed'), fire: !!document.querySelector('.fx-crownfire'), imgs: [...document.querySelectorAll('[data-reels] img')].map(i => i.getAttribute('src')), bg: document.querySelector('.machine.framed')?.getAttribute('style') || '' }));
ok(/SHINING VEGAS 10|Shining Vegas 10/.test(v.t) && v.framed && v.bg.includes('shining-vegas-10/frame') && v.fire, 'the game opens with its title, its frame and the crown fire (r36.26: calm cells, only the filling Crowns burn)', JSON.stringify({ framed: v.framed, bg: v.bg.slice(0, 80), fire: v.fire }));
ok(v.imgs.length >= 15 && v.imgs.every(s => s.includes('shining-vegas-10/symbols/')), 'all 15 cells show the game\'s own symbols', v.imgs[0]);
await p.screenshot({ path: '/tmp/out/sv10-idle.png' }).catch(() => {});
let a2 = 21, b2 = 0x9e3779b9; const rand2 = () => { let t = a2 ^ (a2 << 11); a2 = b2; b2 = (b2 ^ (b2 >>> 19)) ^ (t ^ (t >>> 8)); return (b2 >>> 0) / 4294967296; };
let sample = null; for (let i = 0; i < 200000 && !sample; i++) { const r = playRound(id, 1, rand2, { paid: true }); if (r.steps[0].expanded?.length >= 2 && r.total >= 3) sample = r; }
const ctx2 = await br.newContext(devices['Pixel 7']);
await ctx2.addInitScript(r => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-bet', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); window.__vgRound = { 'shining-vegas-10': r }; }, sample);
const p2 = await ctx2.newPage(); p2.on('pageerror', e => errs.push(e.message));
await p2.goto(URL0 + `/#/game/${id}?demo`); await p2.waitForSelector('[data-spin]'); await p2.waitForTimeout(1500);
await p2.tap('[data-spin]'); let lit = false, line = false;
for (let i = 0; i < 80 && !(lit && line); i++) { await p2.waitForTimeout(100); const s = await p2.evaluate(() => ({ w: !!document.querySelector('.heldcell.fring, .sym.burn'), l: !!document.querySelector('[data-lines] polyline') })); lit ||= s.w; line ||= s.l; }
ok(!!sample && lit && line, 'on screen: two Crowns fill their reels in flames and a payline is drawn', JSON.stringify({ sample: !!sample, lit, line }));
const looks = await p2.evaluate(() => { const bg = e => getComputedStyle(e).backgroundImage; const burn = [...document.querySelectorAll('.sym.burn')], plain = [...document.querySelectorAll('.sym.win:not(.burn)')]; return { burn: burn.length, burnFire: burn.every(e => bg(e).includes('fire-cell')), crowns: burn.every(e => e.dataset.s === 'crown'), plainFire: plain.some(e => bg(e).includes('fire-cell')), plain: plain.length }; });
ok(looks.burn >= 3 && looks.burnFire && looks.crowns && !looks.plainFire, 'only the Crowns that fill a reel are in flames; other winning symbols are not', JSON.stringify(looks));
// the title stays clear of the frame on a short iPhone screen (WebKit)
const { webkit } = await import('playwright-core'); const wk = await webkit.launch(); const wc = await wk.newContext({ ...devices['iPhone 13'], viewport: { width: 430, height: 740 } });
await wc.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motionV: 2 }, tut: 1 })); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
const wp = await wc.newPage(); await wp.goto(URL0 + `/#/game/${id}?demo`); await wp.waitForSelector('[data-spin]'); await wp.waitForTimeout(2000);
const gap = await wp.evaluate(() => { const h = document.querySelector('.g-logo h1'), t = document.querySelector('.g-logo>img') || h, r = t.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height * 0.7); return { text: h?.textContent || t.alt, onTop: !!hit && (hit === t || t.contains(hit) || hit.closest('.g-logo') !== null), backdrop: getComputedStyle(document.querySelector('.g-logo'), '::after').backgroundImage.includes('gradient') }; });
await wp.screenshot({ path: '/tmp/out/sv10-iphone.png' }); await wk.close();
ok(/Shining Vegas 10/i.test(gap.text) && gap.onTop && gap.backdrop, 'iPhone 430×740: the game name is drawn above the frame, on a dark backdrop', JSON.stringify(gap));
await p2.waitForTimeout(3500); await p2.screenshot({ path: '/tmp/out/sv10-win.png' }).catch(() => {});
ok(!errs.length && !bad404.length, 'no page errors, no missing pictures', errs.concat(bad404).join(' | '));
await br.close(); srv?.kill();
console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
