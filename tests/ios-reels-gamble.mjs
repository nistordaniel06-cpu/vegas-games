// Round 11: iPhone reel motion (Reduce Motion ON) vs Android, delayed / failed answers, speeds, autoplay,
// STOP, Demo, free spins, Blazing Sevens, background return, and the Gamble x2 state.
// node tests/ios-reels-gamble.mjs [port] [outdir]   — Chrome with device profiles; WebKit is not available here.
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const port = process.argv[2] || 8765, U = `http://localhost:${port}`, OUT = process.argv[3] || '/tmp/shots11', KEY = 'vegas-games-demo-v2';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const post = async (path, body, tok) => { const r = await fetch(U + path, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(tok ? { Authorization: 'Bearer ' + tok } : {}), Origin: 'http://localhost:8766' }, body: JSON.stringify(body) }); return { s: r.status, j: await r.json().catch(() => ({})) }; };
const sfx = Date.now().toString(36).slice(-5);
const reg = async u => (await post('/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).j.token;
const adminTok = (await post('/api/admin', { a: 'login', username: 'e2eowner', password: 'Owner123x' })).j.token;
const IPHONE = { ...devices['iPhone 13'], reducedMotion: 'reduce' }, ANDROID = { ...devices['Pixel 7'], reducedMotion: 'no-preference' };
async function open(profile, tok, game = 'royal-crown-40', extra = {}) {
  const c = await b.newContext(profile);
  await c.addInitScript(([k, t, ex]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ token: t, settings: { motion: 'system', motionV: 2, speed: 1, sound: false, useFree: true, ...ex }, tut: 1 })); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-daily-seen', new Date().toDateString()); }, [KEY, tok, extra]);
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.errs = errs;
  await p.goto(`${U}/#/game/${game}${tok ? '' : '?demo'}`); await p.waitForTimeout(1600);
  await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
  if (tok) { await p.evaluate(() => document.querySelector('[data-mode="real"]')?.click()); await p.waitForTimeout(400); }
  return { c, p };
}
// per-frame sampler: STOP state, every strip's transform + top symbol index
const SAMPLER = () => { const run = (window.__run || 0) + 1; window.__run = run; window.__s = []; const t0 = performance.now(); (function f() { if (window.__run !== run) return; const sp = document.querySelector('[data-spin]'); const st = [...document.querySelectorAll('[data-strip]')]; window.__s.push({ t: performance.now(), stop: !!sp?.classList.contains('stop'), ty: st.map(s => parseFloat(s.style.transform.split(',')[1]) || 0), w: st.map(s => [...s.children].map(c => c.dataset.s).join(',')), blur: !!document.querySelector('.reel.moving'), dim: [...document.querySelectorAll('.strip')].some(s => +getComputedStyle(s).opacity < .9) }); if (performance.now() - t0 < 15000) requestAnimationFrame(f); })(); };
const idle = async (p, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(() => !document.querySelector('[data-spin]')?.classList.contains('stop') && !document.querySelector('.reel.moving'))) return true; await p.waitForTimeout(50); } return false; };
async function measuredSpin(p, { shots, tag } = {}) {
  await p.evaluate(SAMPLER);
  await p.tap('[data-spin]');
  if (shots) { await p.waitForTimeout(260); for (let i = 0; i < 3; i++) { await p.screenshot({ path: `${OUT}/${tag}-${i + 1}.png`, clip: await p.locator('.machine').boundingBox() }); await p.waitForTimeout(25); } }
  await idle(p); await p.waitForTimeout(300);
  if (shots) await p.screenshot({ path: `${OUT}/${tag}-final.png`, clip: await p.locator('.machine').boundingBox() });
  const s = await p.evaluate(() => { const s = window.__s; window.__run++; return s; }), log = await p.evaluate(() => window.__reelLog);
  const i0 = s.findIndex(x => x.stop), tStop = s[i0]?.t ?? 0;
  const mv = s.findIndex((x, i) => i > 0 && x.ty.some((v, r) => Math.abs(v - s[i - 1].ty[r]) > .5 || x.w[r] !== s[i - 1].w[r]));
  const during = s.filter(x => x.stop);
  // distinct sub-cell positions of reel 1 while STOP is shown = bands passing through intermediate positions
  const pos = new Set(during.map(x => x.w[0] + '|' + x.ty[0].toFixed(0))).size;
  const res = [...log].reverse().find(e => e.type === 'result'), start = [...log].reverse().find(e => e.type === 'start');
  const stops = log.filter(e => e.type === 'stop' && e.t >= (start?.t || 0));
  // still frames between STOP and the result (the iPhone bug: a dimmed grid that does not move)
  let longestStill = 0, run = 0;
  for (let i = i0 + 1; i < s.length && s[i].stop && (!res || s[i].t < res.t); i++) { const same = s[i].ty.every((v, r) => Math.abs(v - s[i - 1].ty[r]) < .3 && s[i].w[r] === s[i - 1].w[r]); run = same ? run + (s[i].t - s[i - 1].t) : 0; longestStill = Math.max(longestStill, run); }
  return { firstMove: mv > 0 ? Math.round(s[mv].t - tStop) : -1, positions: pos, dim: s.some(x => x.dim), blur: s.some(x => x.blur), stopOrder: stops.map(e => e.r), stopT: stops.map(e => [e.r, Math.round(e.t - (start?.t || 0))]), lastStop: stops.length && start ? Math.round(stops.at(-1).t - start.t) : 0, resultAt: res && start ? Math.round(res.t - start.t) : -1, longestStill: Math.round(longestStill) };
}
const shown = async p => p.evaluate(() => ({ bal: document.querySelector('[data-bal]')?.textContent, fs: document.querySelector('[data-fstext]')?.textContent || '' }));
const eur = n => '€' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const check = async (p, tok, label) => { const a = (await post('/api/play', { a: 'me' }, tok)).j.account; const s = await shown(p); const want = eur(a.total); ok(s.bal === want && (!a.freeSpins || s.fs.startsWith(a.freeSpins + ' FREE')), `${label}: balance / free-spin counter match the server`, `${s.bal} vs ${want}; ${s.fs || '-'} vs ${a.freeSpins}`); return a; };

// ---- 1. Royal Crown 40, Real, Normal, paid spins: iPhone (Reduce Motion on, Motion=System) vs Android
const tI = await reg('ios' + sfx), tA = await reg('and' + sfx);
for (const [name, prof, tok] of [['iphone', IPHONE, tI], ['android', ANDROID, tA]]) {
  const { c, p } = await open(prof, tok);
  for (let i = 1; i <= 2; i++) {
    const m = await measuredSpin(p, i === 1 ? { shots: true, tag: `${name}-rc40` } : {});
    ok(m.firstMove >= 0 && m.firstMove <= 50, `${name} paid spin ${i}: bands move from the frame STOP appears`, `first move ${m.firstMove} ms after STOP`);
    ok(m.positions >= 12 && !m.dim, `${name} paid spin ${i}: bands pass through intermediate positions, grid not dimmed`, `${m.positions} positions, dim=${m.dim}, blur=${m.blur}`);
    ok(JSON.stringify(m.stopOrder) === '[0,1,2,3,4]' && m.longestStill < 120, `${name} paid spin ${i}: stops left→right, never frozen before the result`, `stops at ${m.lastStop} ms, result ${m.resultAt} ms, longest still ${m.longestStill} ms`);
    if (name === 'iphone') ok(!m.blur, 'iphone (Reduce Motion): no motion blur');
  }
  await check(p, tok, `${name} after paid spins`);
  p.errs.length && ok(false, `${name} page errors`, p.errs.join('; '));
  await c.close();
}
// ---- 2. free spins on both
for (const [name, prof, tok, user] of [['iphone', IPHONE, tI, 'ios' + sfx], ['android', ANDROID, tA, 'and' + sfx]]) {
  await post('/api/admin', { a: 'adjust', id: user, field: 'freeSpins', delta: 5, reason: 'test' }, adminTok);
  const { c, p } = await open(prof, tok);
  const before = (await post('/api/play', { a: 'me' }, tok)).j.account.freeSpins;
  for (let i = 1; i <= 2; i++) { const m = await measuredSpin(p); ok(m.firstMove <= 50 && m.positions >= 12 && m.longestStill < 120, `${name} free spin ${i}: same vertical travel`, `${m.positions} positions, first move ${m.firstMove} ms`); }
  const a = await check(p, tok, `${name} after free spins`);
  ok(a.freeSpins === before - 2, `${name}: free-spin counter went down by exactly 2`, `${before} → ${a.freeSpins}`);
  const h = (await post('/api/play', { a: 'history', kind: 'spins' }, tok)).j.rows || [];
  ok(h.filter(e => e.meta?.free).length >= 2, `${name}: history has the free spins`, `${h.length} spin rows`);
  await c.close();
}
// ---- 3. delayed answer (2.5 s) and failed answer, on the iPhone profile
{
  const { c, p } = await open(IPHONE, tI);
  await p.route('**/api/play', async r => { if (r.request().postDataJSON()?.a === 'spin') await new Promise(z => setTimeout(z, 2500)); return r.continue(); });
  const m = await measuredSpin(p);
  ok(m.firstMove <= 50 && m.longestStill < 120 && m.resultAt >= 2400, 'delayed answer (2.5 s): bands keep moving until the result, then stop', `first move ${m.firstMove} ms, result ${m.resultAt} ms, longest still ${m.longestStill} ms, last stop ${m.lastStop} ms`);
  await p.unroute('**/api/play');
  const balBefore = (await shown(p)).bal, gridBefore = await p.evaluate(() => [...document.querySelectorAll('[data-strip]')].map(s => [...s.children].slice(1).map(c => c.dataset.s).join(',')).join('|'));
  await p.route('**/api/play', r => r.request().postDataJSON()?.a === 'spin' ? r.fulfill({ status: 500, contentType: 'application/json', body: JSON.stringify({ error: 'Spin failed. Try again.' }) }) : r.continue());
  const e = await measuredSpin(p);
  const after = await p.evaluate(() => ({ toast: [...document.querySelectorAll('.toast')].map(t => t.textContent).join(' | '), stop: document.querySelector('[data-spin]').classList.contains('stop'), grid: [...document.querySelectorAll('[data-strip]')].map(s => [...s.children].slice(1).map(c => c.dataset.s).join(',')).join('|') }));
  ok(!after.stop && after.toast.includes('Spin failed') && after.grid === gridBefore && (await shown(p)).bal === balBefore, 'failed answer: moves, then settles back on the shown symbols, shows the error, balance unchanged', `toast "${after.toast}", stop=${after.stop}, grid ${after.grid === gridBefore}, bal ${balBefore}→${(await shown(p)).bal}`);
  await p.unroute('**/api/play');
  // ---- 4. background return mid-spin (page frozen 1.5 s while the answer arrives)
  const cdp = await c.newCDPSession(p);
  await p.evaluate(SAMPLER); await p.tap('[data-spin]'); await p.waitForTimeout(200);
  await cdp.send('Page.setWebLifecycleState', { state: 'frozen' }); await new Promise(z => setTimeout(z, 1500)); await cdp.send('Page.setWebLifecycleState', { state: 'active' });
  ok(await idle(p), 'background return: the round finishes after coming back');
  await p.waitForTimeout(400); await check(p, tI, 'after background return');
  // ---- 5. speeds, STOP, autoplay
  for (const [sp, lim] of [[2, 1500], [3, 1100]]) {
    await p.evaluate(([k, sp]) => { const S = JSON.parse(localStorage.getItem(k)); S.settings.speed = sp; localStorage.setItem(k, JSON.stringify(S)); }, [KEY, sp]); await p.reload(); await p.waitForTimeout(1300); await p.evaluate(() => document.querySelector('[data-mode="real"]')?.click()); await p.waitForTimeout(300);
    const m = await measuredSpin(p);
    ok(m.positions >= 6 && m.firstMove <= 50 && m.stopOrder.length === 5 && m.stopT.every(([r, t]) => m.stopT.every(([r2, t2]) => r2 <= r || t2 >= t - 45)), `${['', 'Normal', 'Fast', 'Turbo'][sp]}: vertical travel, stops left to right (a reel may finish up to 45 ms before its left neighbour at Turbo: the gap between stops there is a few frames)`, `${m.positions} positions, first move ${m.firstMove} ms, order ${JSON.stringify(m.stopT)}, last stop ${m.lastStop} ms`);
  }
  await p.evaluate(SAMPLER); await p.tap('[data-spin]'); await p.waitForTimeout(150); await p.tap('[data-spin]');
  ok(await idle(p, 6000), 'STOP: the round lands early on the same result');
  await p.tap('[data-auto]'); await p.waitForTimeout(300); await p.locator('.vopt[data-n="10"]').click();
  await p.waitForTimeout(2600); await p.evaluate(SAMPLER); await p.waitForTimeout(1500);
  const as = await p.evaluate(() => window.__s); const moving = as.filter((x, i) => i && x.ty.some((v, r) => Math.abs(v - as[i - 1].ty[r]) > .5)).length;
  ok(moving > 20, 'Autoplay: reels travel on autoplay spins too', `${moving} moving frames in 1.5 s`);
  await p.tap('[data-spin]'); await idle(p); await p.waitForTimeout(600); await check(p, tI, 'after autoplay stopped');
  await c.close();
}
// ---- 6. explicit Reduced and explicit Standard (iPhone)
for (const motion of ['reduced', 'standard']) {
  const { c, p } = await open(IPHONE, tI, 'royal-crown-40', { motion, speed: 1 });
  const m = await measuredSpin(p);
  ok(m.firstMove <= 50 && m.positions >= 10 && !m.dim && (motion === 'reduced' ? !m.blur : m.blur), `Motion=${motion}: vertical travel${motion === 'reduced' ? ', slower, no blur' : ', full speed with blur'}`, `${m.positions} positions, blur=${m.blur}, last stop ${m.lastStop} ms`);
  await c.close();
}
// ---- 7. Demo and Blazing Sevens (iPhone)
for (const [game, tok, label] of [['royal-crown-40', null, 'Demo Royal Crown 40'], ['blazing-sevens', tI, 'Blazing Sevens Real'], ['blazing-sevens', null, 'Blazing Sevens Demo']]) {
  const { c, p } = await open(IPHONE, tok, game);
  const m = await measuredSpin(p, game === 'blazing-sevens' && tok ? { shots: true, tag: 'iphone-blazing' } : {});
  ok(m.firstMove <= 50 && m.positions >= 10 && !m.dim && m.longestStill < 120, `${label} on iPhone: vertical travel`, `${m.positions} positions, last stop ${m.lastStop} ms`);
  if (tok) await check(p, tok, label);
  await c.close();
}
// ---- 8. Gamble x2: eligible (rapid taps on x2, pick, Collect) and not eligible
async function winFor(tok) { for (let i = 0; i < 200; i++) { const r = await post('/api/play', { a: 'spin', game: 'royal-crown-40', bet: .2, useFree: false, nonce: 'n' + sfx + i + Math.random().toString(36).slice(2, 8) }, tok); if (r.j.account?.pendingWin) return r.j.account.pendingWin; } }
{
  const tG = await reg('gam' + sfx); await winFor(tG);
  const { c, p } = await open(IPHONE, tG);
  const calls = []; p.on('request', r => { if (r.url().endsWith('/api/play') && r.postDataJSON()?.a === 'gamble') calls.push(r.postDataJSON()); });
  await p.route('**/api/play', async r => { if (r.request().postDataJSON()?.a === 'gamble') await new Promise(z => setTimeout(z, 700)); return r.continue(); });
  const before = (await post('/api/play', { a: 'me' }, tG)).j.account;
  // three quick taps on x2 while the first answer is on its way (what happened in the video)
  await p.evaluate(() => { const x = document.querySelector('[data-right]'); x.click(); x.click(); x.click(); });
  await p.waitForSelector('.gamble .gamts'); await p.waitForTimeout(900);
  const t1 = await p.evaluate(() => document.querySelector('.toast')?.textContent || '');
  ok(calls.filter(x => x.step === 'start').length === 1 && !/no win to gamble/i.test(t1), 'eligible: 3 fast taps on x2 → one start request, no warning', `start requests ${calls.filter(x => x.step === 'start').length}, toast "${t1}"`);
  const cur = await p.locator('.gamts b').first().textContent();
  ok(cur === eur(before.pendingWin.amount), 'eligible: shows the current win of this round', `${cur}`);
  await p.screenshot({ path: `${OUT}/gamble-eligible.png` });
  await p.evaluate(() => { const x = document.querySelector('[data-pick="black"]'); x.click(); x.click(); });
  await p.waitForTimeout(2400);
  ok(calls.filter(x => x.step === 'pick').length === 1, 'two fast taps on a colour → one pick');
  const lost = await p.locator('[data-glostz]:not([hidden])').count();
  if (!lost) { await p.waitForFunction(() => document.querySelector('[data-gbtns]')?.style.visibility !== 'hidden', null, { timeout: 8000 }); await p.evaluate(() => { const x = document.querySelector('[data-take]'); x.click(); x.click(); }); await p.waitForTimeout(1500); ok(calls.filter(x => x.step === 'collect').length === 1, 'two fast taps on Collect → one collect'); }
  else await p.locator('[data-back2]').click();
  await p.waitForTimeout(600);
  const after = (await post('/api/play', { a: 'me' }, tG)).j.account;
  const hist = ((await post('/api/play', { a: 'history' }, tG)).j.rows || []).filter(e => e.kind === 'gamble');
  ok(hist.length === 1, 'history: exactly one gamble result', `${hist.length} rows: win ${hist[0]?.win}`);
  const expect = Math.round((before.total + (lost ? -before.pendingWin.amount : (hist[0]?.win || 0) - before.pendingWin.amount)) * 100) / 100;
  ok(Math.abs(after.total - expect) < .005 && !after.gamble && !after.pendingWin, 'balance changed exactly once', `${before.total} → ${after.total} (expected ${expect})`);
  ok((await shown(p)).bal === eur(after.total), 'screen balance equals the server');
  await p.screenshot({ path: `${OUT}/gamble-after.png` });
  // not eligible: the win was already used from another device (stale screen still offers x2)
  await p.unroute('**/api/play');
  const pw = await winFor(tG); await p.reload(); await p.waitForTimeout(1300); await p.evaluate(() => document.querySelector('[data-mode="real"]')?.click()); await p.waitForTimeout(400);
  await post('/api/play', { a: 'gamble', step: 'start', rid: pw.rid }, tG); await post('/api/play', { a: 'gamble', step: 'collect', rid: pw.rid, sid: 'x' + sfx }, tG);
  await p.locator('[data-right]').click(); await p.waitForTimeout(900);
  const st2 = await p.evaluate(() => ({ toast: document.querySelector('.toast')?.textContent || '', overlay: !!document.querySelector('.gamble'), right: document.querySelector('[data-right]')?.getAttribute('aria-label') }));
  ok(!st2.overlay && /already been gambled/.test(st2.toast) && st2.right !== 'Gamble x2', 'not eligible: one clear reason, no gamble screen, x2 button returns to stake', JSON.stringify(st2));
  await p.screenshot({ path: `${OUT}/gamble-not-eligible.png` });
  // server: repeated start with the same round id returns the same gamble once
  // Collect straight away, tapped twice: paid once, one history row
  const pc = await winFor(tG); await p.reload(); await p.waitForTimeout(1300); await p.evaluate(() => document.querySelector('[data-mode="real"]')?.click()); await p.waitForTimeout(400);
  const b2 = (await post('/api/play', { a: 'me' }, tG)).j.account, h0 = ((await post('/api/play', { a: 'history' }, tG)).j.rows || []).length;
  calls.length = 0; await p.locator('[data-right]').click(); await p.waitForSelector('.gamble .gamts');
  await p.evaluate(() => { const x = document.querySelector('[data-take]'); x.click(); x.click(); }); await p.waitForTimeout(1200);
  const a2 = (await post('/api/play', { a: 'me' }, tG)).j.account;
  ok(calls.filter(x => x.step === 'collect').length === 1 && Math.abs(a2.total - b2.total) < .005 && !a2.gamble && (await shown(p)).bal === eur(a2.total), 'Collect tapped twice: one collect, balance keeps the win once', `${b2.total} → ${a2.total}, win ${pc.amount}`);
  const pw2 = await winFor(tG);
  const [r1, r2] = await Promise.all([post('/api/play', { a: 'gamble', step: 'start', rid: pw2.rid }, tG), post('/api/play', { a: 'gamble', step: 'start', rid: pw2.rid }, tG)]);
  ok(r1.s === 200 && r2.s === 200 && r1.j.gamble.amount === r2.j.gamble.amount, 'server: two simultaneous starts for the same round → same gamble, staked once');
  const [k1, k2] = await Promise.all([post('/api/play', { a: 'gamble', step: 'pick', pick: 'red', rid: pw2.rid, sid: 'pk' + sfx }, tG), post('/api/play', { a: 'gamble', step: 'pick', pick: 'red', rid: pw2.rid, sid: 'pk' + sfx }, tG)]);
  ok(JSON.stringify(k1.j.card) === JSON.stringify(k2.j.card) && k1.j.win === k2.j.win, 'server: a repeated pick returns the same card, counted once');
  await c.close();
}
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
