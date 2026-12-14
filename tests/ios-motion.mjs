// iPhone motion + speed-button checks. node ios-motion.mjs <port>
// Runs Chrome with the iPhone 13 profile (viewport, touch, user agent) and the phone's
// "Reduce Motion" switched ON, which is what the iOS recording showed. WebKit itself is not available here.
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const port = process.argv[2] || 8765, U = `http://localhost:${port}/`, KEY = 'vegas-games-demo-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); };
const iphone = { ...devices['iPhone 13'], reducedMotion: 'reduce' };
// a Royal Crown 40 crown may expand to fill its reel after landing: that reel shows three crowns
const same = (vis, grid) => grid.every((col, r) => JSON.stringify(vis[r]) === JSON.stringify(col) || (col.includes('crown') && vis[r].every(x => x === 'crown')));
const visible = p => p.evaluate(() => [...document.querySelectorAll('[data-strip]')].map(s => [...s.children].slice(1).map(c => c.dataset.s)));
const waitIdle = async (p, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(() => !document.querySelector('[data-spin]')?.classList.contains('stop'))) return true; await p.waitForTimeout(40); } return false; };
const fixture = (p, id, name) => p.evaluate(async ([id, name]) => { const m = await import('/js/v2/index.js'); const f = m.RULES[id].fixtures.find(x => x.name === name); window.__vgFixture = { [id]: f }; return f.grid; }, [id, name]);
// per-frame sampler: reel-1 window, every strip transform, dimspin flag
const SAMPLE = () => { window.__s = []; const t0 = performance.now(); (function f() { const st = [...document.querySelectorAll('[data-strip]')]; window.__s.push({ t: performance.now(), w: st[0] && [...st[0].children].slice(1).map(c => c.dataset.s).join(','), dim: !!document.querySelector('.reel.dimspin'), h: st[0]?.parentElement.clientHeight, ty: st.map(s => parseFloat((s.style.transform.split(',')[1]) || 0)) }); if (performance.now() - t0 < 8000) requestAnimationFrame(f); })(); };
async function spinMeasure(p) {
  await p.evaluate(() => { window.__reelLog.length = 0; }); await p.evaluate(SAMPLE);
  const t0 = await p.evaluate(() => performance.now());
  await p.tap('[data-spin]'); await waitIdle(p);
  const s = await p.evaluate(() => window.__s), log = await p.evaluate(() => window.__reelLog);
  const stops = log.filter(e => e.type === 'stop'), start = log.find(e => e.type === 'start');
  const res = [...log].reverse().find(e => e.type === 'result');
  const first = s.find(x => x.t > t0 && x.ty[0] !== s[0].ty[0]);
  return { windows: new Set(s.filter(x => x.t > t0).map(x => x.w)).size, dim: s.some(x => x.dim), stops: stops.map(e => [e.reel ?? e.r ?? e.a, Math.round(e.t - start.t)]), total: stops.length ? Math.round(stops[stops.length - 1].t - start.t) : 0, firstMove: first ? Math.round(first.t - t0) : null, res, vis: await visible(p) };
}

// 1) iPhone with Reduce Motion on, no explicit choice → System → reels still travel (round 11: calmer, no blur)
{
  const ctx = await b.newContext(iphone); const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.goto(U + '#/game/royal-crown-40?demo'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelectorAll('.rg-ov.sum').forEach(o => o.remove())); await p.waitForTimeout(1500);
  const m = await spinMeasure(p);
  ok('iPhone+ReduceMotion, default (System): bands travel vertically, not dimmed', !m.dim && m.windows >= 6 && m.total > 1200, `dim=${m.dim}, ${m.windows} windows on reel 1, last stop ${m.total} ms`);
  ok('default preference is System', (await p.evaluate(k => JSON.parse(localStorage.getItem(k)).settings.motion, KEY)) === 'system');
  // choose Standard in the game settings
  await p.tap('[data-settings]'); await p.waitForTimeout(300); await p.tap('[data-s-motion="standard"]'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  // first spin, losing fixture
  const lossGrid = await fixture(p, 'royal-crown-40', 'zero win');
  const a = await spinMeasure(p);
  ok('Standard on iPhone+ReduceMotion: reels roll (no dimming)', !a.dim && a.windows >= 6, `${a.windows} different windows passed reel 1`);
  ok('Standard: first movement ≤100 ms after tap', a.firstMove != null && a.firstMove <= 100, a.firstMove + ' ms');
  ok('Standard: 5 stops left→right, ~1.0–1.6 s', a.stops.length === 5 && a.stops.every((x, i) => i === 0 || x[1] > a.stops[i - 1][1]) && a.total >= 1000 && a.total <= 1650, JSON.stringify(a.stops));
  ok('Standard: losing round lands exactly on the engine grid', JSON.stringify(a.vis) === JSON.stringify(a.res.grid) && a.res.total === 0, JSON.stringify({ vis: a.vis, res: a.res.grid, fx: lossGrid }));
  const winGrid = await fixture(p, 'royal-crown-40', 'crown expands because it adds lines');
  const w = await spinMeasure(p);
  ok('Standard: winning round lands exactly on the engine grid (crown reel expanded)', same(w.vis, w.res.grid) && w.res.total > 0, JSON.stringify({ vis: w.vis, res: w.res.grid, fx: winGrid }));
  // five in a row: header, cabinet and spin button never move
  await p.evaluate(() => { window.__vgFixture = null; });
  const box = async () => Promise.all(['.g-head', '.machine', '[data-spin]'].map(s => p.locator(s).boundingBox()));
  const before = await box(); let allOk = true, moved = 0;
  for (let i = 0; i < 5; i++) {
    await p.tap('[data-spin]'); await p.waitForTimeout(350); const mid = await box();
    mid.forEach((r, k) => { if (Math.abs(r.y - before[k].y) > .5 || Math.abs(r.height - before[k].height) > .5) moved++; });
    await waitIdle(p); await p.waitForTimeout(250); if (await p.$('.bigwin2')) { await p.tap('.bigwin2'); await p.waitForTimeout(700); }
    const res = await p.evaluate(() => [...window.__reelLog].reverse().find(e => e.type === 'result')); if (!same(await visible(p), res.grid)) allOk = false;
  }
  ok('Standard: five consecutive spins all land on their results', allOk);
  ok('Standard: header, cabinet and Spin stay put during spins', moved === 0, moved + ' shifts');
  // Fast / Turbo via the new button, then Stop
  await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vegas-games-demo-v2')); });
  await p.tap('[data-speedbtn]'); const f = await spinMeasure(p);
  await p.tap('[data-speedbtn]'); const t = await spinMeasure(p);
  ok('Fast is shorter than Normal, Turbo shorter than Fast; both roll', f.total < a.total && t.total < f.total && f.windows >= 4 && t.windows >= 3, `normal ${a.total} / fast ${f.total} / turbo ${t.total} ms`);
  await p.tap('[data-speedbtn]');   // back to Normal
  await p.evaluate(() => { window.__reelLog.length = 0; });
  await p.tap('[data-spin]'); await p.waitForTimeout(250); await p.tap('[data-spin]'); await waitIdle(p);
  const sl = await p.evaluate(() => { const L = window.__reelLog; const st = L.find(e => e.type === 'start').t; return L.filter(e => e.type === 'stop').map(e => Math.round(e.t - st)); });
  const r3 = await p.evaluate(() => [...window.__reelLog].reverse().find(e => e.type === 'result'));
  ok('Stop: shortens the spin and still lands on the result', sl.length === 5 && sl[4] < a.total && same(await visible(p), r3.grid), JSON.stringify(sl));
  // a game with a different number of rows
  await p.goto(U + '#/game/fruit-fiesta?demo'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelectorAll('.rg-ov.sum').forEach(o => o.remove())); await p.waitForTimeout(1500);
  const ff = await spinMeasure(p);
  ok('Standard: 7×7 Fruit Fiesta rolls and lands on its result', !ff.dim && ff.windows >= 5 && JSON.stringify(ff.vis) === JSON.stringify(ff.res.grid), `${ff.windows} windows`);
  // explicit Reduced: same vertical travel, calmer
  await p.tap('[data-settings]'); await p.waitForTimeout(300); await p.tap('[data-s-motion="reduced"]'); await p.waitForTimeout(150); await p.keyboard.press('Escape'); await p.waitForTimeout(300);
  const rd = await spinMeasure(p);
  ok('Reduced: vertical travel, lands on the result', !rd.dim && rd.windows >= 6 && JSON.stringify(rd.vis) === JSON.stringify(rd.res.grid), `${rd.windows} windows, last stop ${rd.total} ms`);
  ok('no page errors (iPhone run)', errs.length === 0, errs.join('; '));
  await ctx.close();
}

// 2) migration of stored preferences
for (const [old, want] of [['standard', 'system'], ['reduced', 'reduced'], [undefined, 'system']]) {
  const ctx = await b.newContext(iphone); const p = await ctx.newPage();
  await p.goto(U); await p.evaluate(([k, old]) => { const s = { settings: { sound: true, speed: 2, useFree: true } }; if (old) s.settings.motion = old; localStorage.setItem(k, JSON.stringify(s)); }, [KEY, old]);
  await p.reload(); await p.waitForTimeout(600);
  const s = await p.evaluate(k => JSON.parse(localStorage.getItem(k)).settings, KEY);
  ok(`migration: old motion=${old ?? '(none)'} → ${want}, other settings kept`, s.motion === want && s.speed === 2 && s.motionV === 2, JSON.stringify(s));
  await ctx.close();
}

// 3) speed button: three taps from Normal, one step each, nothing else happens, frame never moves; reopen keeps it
{
  const ctx = await b.newContext({ ...devices['iPhone 13'] }); const p = await ctx.newPage();
  await p.goto(U + '#/game/royal-crown-40?demo'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelectorAll('.rg-ov.sum').forEach(o => o.remove())); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__reelLog.length = 0; });
  const read = () => p.evaluate(() => { const b = document.querySelector('[data-speedbtn]'), r = b.getBoundingClientRect(), i = b.querySelector('img').getBoundingClientRect(); return { src: b.querySelector('img').getAttribute('src'), label: b.getAttribute('aria-label'), box: [r.x, r.y, r.width, r.height].map(Math.round).join(','), img: [i.x, i.y, i.width, i.height].map(Math.round).join(','), type: b.type }; });
  const s0 = await read(), seq = [s0];
  for (let i = 0; i < 3; i++) { await p.tap('[data-speedbtn]'); await p.waitForTimeout(120); seq.push(await read()); }
  const spins = await p.evaluate(() => window.__reelLog.filter(e => e.type === 'start').length);
  ok('speed button: Normal → Fast → Turbo → Normal', seq.map(x => x.src.match(/speed-(\w+)\.webp/)[1]).join(',') === '1,2,3,1', seq.map(x => x.src).join(' | '));
  ok('speed button: labels', seq[0].label === 'Spin speed: Normal. Switch to Fast.' && seq[1].label === 'Spin speed: Fast. Switch to Turbo.' && seq[2].label === 'Spin speed: Turbo. Switch to Normal.', seq.map(x => x.label).join(' / '));
  ok('speed button: frame and tap area never move', new Set(seq.map(x => x.box + '|' + x.img)).size === 1, seq.map(x => x.box + ' img ' + x.img).join(' / '));
  ok('speed button: ≥44 px tall tap area, type=button', +seq[0].box.split(',')[3] >= 44 && s0.type === 'button', seq[0].box);
  ok('speed button: no spin started', spins === 0);
  await p.tap('[data-speedbtn]'); await p.waitForTimeout(100);  // → Fast
  await p.reload(); await p.waitForTimeout(1500);
  ok('reopen: arrows match the saved speed (Fast)', (await read()).src.endsWith('speed-2.webp'));
  // settings change updates the button at once
  await p.tap('[data-settings]'); await p.waitForTimeout(300); await p.tap('[data-s-speed="3"]'); await p.waitForTimeout(150);
  ok('speed changed in Settings updates the button at once', (await read()).src.endsWith('speed-3.webp'));
  await ctx.close();
}
await b.close();
const bad = results.filter(r => !r.pass);
console.log(`\n${results.length - bad.length}/${results.length} passed`);
import('node:fs').then(fs => fs.writeFileSync('/tmp/ios-motion-results.json', JSON.stringify(results, null, 1)));
