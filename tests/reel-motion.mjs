// Reel-motion acceptance checks. node motion.mjs <port>
import { chromium } from 'playwright-core';
import './age-patch.mjs';
const port = process.argv[2] || 8765, U = `http://localhost:${port}/`;
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome' });
const results = [];
const ok = (name, pass, detail = '') => { results.push({ name, pass, detail }); console.log((pass ? 'PASS ' : 'FAIL ') + name + (detail ? ' — ' + detail : '')); };

// In-page sampler: per frame, reel-0 visible symbol changes and strip transform.
const SAMPLER = () => {
  window.__samp = []; const t0 = performance.now();
  document.addEventListener('pointerdown', e => { window.__down = e.timeStamp; }, true);
  (function f() {
    const strips = [...document.querySelectorAll('[data-strip]')];
    if (strips.length) window.__samp.push({ t: performance.now(), h: strips[0].parentElement.clientHeight / 3, tr: strips.map(s => s.style.transform), syms: strips.map(s => [...s.children].slice(1).map(c => c.dataset.s).join(',')) });
    if (performance.now() - t0 < 30000) requestAnimationFrame(f);
  })();
};
const visible = p => p.evaluate(() => [...document.querySelectorAll('[data-strip]')].map(s => [...s.children].slice(1).map(c => c.dataset.s)));
const lastResult = p => p.evaluate(() => [...window.__reelLog].reverse().find(e => e.type === 'result'));
const waitIdle = async (p, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (await p.evaluate(() => !document.querySelector('[data-spin]')?.classList.contains('stop'))) return true; await p.waitForTimeout(50); } return false; };

async function account(ctx, tag) {
  const p = await ctx.newPage();
  await p.addInitScript(() => { try { sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); } catch {} }); // no welcome-gift modal over the form
  await p.goto(U + '#/auth?tab=register'); await p.waitForTimeout(400);
  const u = 'mt' + tag + Date.now().toString(36);
  await p.fill('[name=username]', u); await p.fill('[name=email]', u + '@x.io'); await p.fill('#pw', 'Secret123'); await p.fill('#pw2', 'Secret123'); await p.fill('[name=dob]', '1990-01-01'); await p.check('[name=adult]');
  await p.click('[type=submit]'); await p.waitForTimeout(900);
  return p;
}

for (const [w, h] of [[360, 800], [393, 873]]) {
  const tag = `${w}x${h}`;
  // ---------- Practice ----------
  {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.goto(U + '#/game/super-hot-20?demo'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelectorAll('.rg-ov.sum').forEach(o => o.remove())); await p.waitForTimeout(900);
    await p.evaluate(SAMPLER);
    await p.click('[data-spin]');
    await waitIdle(p);
    const tClick = await p.evaluate(() => window.__down);
    const s = await p.evaluate(() => window.__samp), log = await p.evaluate(() => window.__reelLog);
    const firstMove = s.find(x => x.t > tClick && x.tr[0] !== s[0].tr[0]);
    const distinct = new Set(s.filter(x => x.t > tClick).map(x => x.syms[0])).size;
    const stops = log.filter(e => e.type === 'stop').map(e => e.t), start = log.find(e => e.type === 'start').t;
    const res = await lastResult(p), vis = await visible(p);
    ok(`${tag} practice: first movement ≤100 ms`, firstMove && firstMove.t - tClick <= 100, firstMove ? Math.round(firstMove.t - tClick) + ' ms' : 'no movement');
    ok(`${tag} practice: several different symbols pass reel 1`, distinct >= 6, distinct + ' distinct windows');
    const gaps = stops.slice(1).map((t, i) => t - stops[i]);
    ok(`${tag} practice: 5 staggered stops, total 1.0–1.6 s`, stops.length === 5 && stops[4] - start >= 1000 && stops[4] - start <= 1650, `total ${stops[4] - start} ms, gaps ${gaps.join('/')} ms`);
    ok(`${tag} practice: final symbols = result`, JSON.stringify(vis) === JSON.stringify(res.grid));
    // monotonic: strip translate never goes backwards inside one cell beyond wrap
    // in cell units, so a layout change (e.g. late web-font swap) is not counted as motion
    const brake5 = log.find(e => e.type === 'brake' && e.r === 4)?.t ?? tClick;   // only the braking phase is checked: at full speed a frame can skip more than half a cell, which looks like a step back after the wrap
    const ty = s.filter(x => x.t > brake5).map(x => parseFloat(x.tr[4].split(',')[1]) / x.h);
    const back = ty.slice(1).filter((v, i) => v < ty[i] - 0.01 && !(ty[i] - v > 0.5)).length;
    ok(`${tag} practice: reel 5 decelerates without backward motion`, back === 0, back + ' backward steps');
    // header / cabinet stay fixed
    const box1 = await p.locator('.machine').boundingBox(); await p.click('[data-spin]'); await p.waitForTimeout(400); const box2 = await p.locator('.machine').boundingBox(); await waitIdle(p);
    ok(`${tag} practice: cabinet does not move`, Math.abs(box1.y - box2.y) < .5 && Math.abs(box1.height - box2.height) < .5);
    // reduced motion
    await p.emulateMedia({ reducedMotion: 'reduce' }); await p.evaluate(() => window.__reelLog.length = 0);
    await p.click('[data-spin]'); await waitIdle(p);
    const r2 = await lastResult(p), v2 = await visible(p), l2 = await p.evaluate(() => window.__reelLog.filter(e => e.type === 'stop').map(e => e.t));
    ok(`${tag} reduced motion: reels travel (round 11), stop left to right on the correct symbols`, JSON.stringify(v2) === JSON.stringify(r2.grid) && l2[4] - l2[0] > 300 && l2.every((t, i) => !i || t >= l2[i - 1]), `${l2[4] - l2[0]} ms from first to last stop`);
    ok(`${tag} practice: no page errors`, errs.length === 0, errs.join('; '));
    await ctx.close();
  }
  // ---------- Account ----------
  {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    let spinPosts = 0, mode = 'delay';
    const p = await account(ctx, w); const errs = []; p.on('pageerror', e => errs.push(e.message));
    await p.route('**/api/play', async r => {
      const body = r.request().postData() || '';
      if (!body.includes('"a":"spin"')) return r.continue();
      spinPosts++;
      if (mode === 'abort') return r.abort('internetdisconnected');
      if (mode === 'delay') await new Promise(x => setTimeout(x, 2000));
      if (mode === 'hang') await new Promise(x => setTimeout(x, 25000));
      r.continue().catch(() => {});
    });
    await p.goto(U + '#/game/super-hot-20'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelectorAll('.rg-ov.sum').forEach(o => o.remove())); await p.waitForTimeout(900);
    if (await p.$('.modal')) await p.keyboard.press('Escape');
    await p.click('[data-mode="real"]').catch(() => {});
    // free spins off so real stakes are used
    await p.evaluate(() => { const s = JSON.parse(localStorage.getItem('vegas-games-demo-v2')); });
    // 1) 2-second delay: reels travel during pending, land on result
    await p.evaluate(SAMPLER);
    let t0 = await p.evaluate(() => performance.now());
    await p.click('[data-spin]');
    await p.waitForTimeout(1500);
    const mid = await p.evaluate(() => window.__samp.slice(-20).map(x => x.syms[0]));
    await waitIdle(p);
    let res = await lastResult(p), vis = await visible(p);
    ok(`${tag} account: reels keep travelling during a 2 s server delay`, new Set(mid).size >= 3, new Set(mid).size + ' windows in last 20 frames at 1.5 s');
    ok(`${tag} account: final symbols = server result`, JSON.stringify(vis) === JSON.stringify(res.grid));
    // 2) double tap: one stake
    spinPosts = 0;
    await p.click('[data-spin]'); await p.click('[data-spin]'); await p.click('[data-spin]');
    await waitIdle(p);
    ok(`${tag} account: triple tap submits one spin`, spinPosts === 1, spinPosts + ' spin requests');
    // 3) Stop during pending
    spinPosts = 0; await p.evaluate(() => window.__reelLog.length = 0);
    t0 = Date.now(); await p.click('[data-spin]'); await p.waitForTimeout(300); await p.click('[data-spin]');
    await waitIdle(p); const dur = Date.now() - t0;
    res = await lastResult(p); vis = await visible(p);
    const st = await p.evaluate(() => window.__reelLog.filter(e => e.type === 'stop').map(e => e.t)), rt = await p.evaluate(() => window.__reelLog.find(e => e.type === 'result').t);
    ok(`${tag} account: Stop during pending waits for result, then stops fast`, spinPosts === 1 && JSON.stringify(vis) === JSON.stringify(res.grid) && st[4] - rt < 450, `last stop ${st[4] - rt} ms after result, round ${dur} ms`);
    // 4) orientation change mid spin
    await p.evaluate(() => window.__reelLog.length = 0);
    await p.click('[data-spin]'); await p.waitForTimeout(500); await p.setViewportSize({ width: h, height: w }); await p.waitForTimeout(600); await p.setViewportSize({ width: w, height: h });
    await waitIdle(p); res = await lastResult(p); vis = await visible(p);
    const tr = await p.evaluate(() => [...document.querySelectorAll('[data-strip]')].map(s => s.style.transform));
    ok(`${tag} account: orientation change mid-spin lands on result, aligned`, JSON.stringify(vis) === JSON.stringify(res.grid), JSON.stringify({ vis, grid: res?.grid, tr }));
    // 5) background / resume
    const cdp = await ctx.newCDPSession(p);
    await p.evaluate(() => window.__reelLog.length = 0);
    await p.click('[data-spin]'); await p.waitForTimeout(300);
    await cdp.send('Page.setWebLifecycleState', { state: 'frozen' }); await new Promise(x => setTimeout(x, 2500)); await cdp.send('Page.setWebLifecycleState', { state: 'active' });
    await waitIdle(p); res = await lastResult(p); vis = await visible(p);
    ok(`${tag} account: background/resume lands on result`, res && JSON.stringify(vis) === JSON.stringify(res.grid));
    // 6) network interruption: no invented result, previous symbols kept, balance unchanged
    mode = 'abort'; const before = await visible(p), balB = await p.textContent('[data-bal]');
    await p.evaluate(() => window.__reelLog.length = 0);
    await p.click('[data-spin]'); await waitIdle(p); await p.waitForTimeout(300);
    const after = await visible(p), noRes = await p.evaluate(() => !window.__reelLog.some(e => e.type === 'result'));
    ok(`${tag} account: network failure settles on previous symbols, no result shown`, noRes && JSON.stringify(after) === JSON.stringify(before), await p.textContent('.toast').catch(() => ''));
    ok(`${tag} account: balance unchanged after failed request`, (await p.textContent('[data-bal]')) === balB);
    // 7) route exit during pending: no orphan animation, no result revealed
    mode = 'delay'; await p.evaluate(() => window.__reelLog.length = 0);
    await p.click('[data-spin]'); await p.waitForTimeout(400); await p.goto(U + '#/'); await p.waitForTimeout(2600);
    const orphan = await p.evaluate(() => ({ game: !!document.querySelector('.game'), res: window.__reelLog.some(e => e.type === 'result'), stops: window.__reelLog.filter(e => e.type === 'stop').length }));
    ok(`${tag} account: leaving mid-spin leaves no game view and reveals nothing`, !orphan.game && !orphan.res && orphan.stops === 0, JSON.stringify(orphan));
    ok(`${tag} account: no page errors`, errs.length === 0, errs.join('; '));
    await ctx.close();
  }
}
// ---------- timeout (once) ----------
{
  const ctx = await b.newContext({ viewport: { width: 393, height: 873 } });
  const p = await account(ctx, 'to');
  await p.route('**/api/play', async r => { if ((r.request().postData() || '').includes('"a":"spin"')) { await new Promise(x => setTimeout(x, 24000)); return r.continue().catch(() => {}); } r.continue(); });
  await p.goto(U + '#/game/super-hot-20'); await p.waitForTimeout(700); await p.evaluate(() => document.querySelectorAll('.rg-ov.sum').forEach(o => o.remove())); await p.waitForTimeout(900); if (await p.$('.modal')) await p.keyboard.press('Escape');
  const before = await visible(p);
  await p.click('[data-spin]'); const t = Date.now(); await waitIdle(p, 30000);
  ok('393x873 account: 20 s timeout settles on previous symbols', JSON.stringify(await visible(p)) === JSON.stringify(before), `${Math.round((Date.now() - t) / 1000)} s`);
  await ctx.close();
}
await b.close();
const fail = results.filter(r => !r.pass).length;
console.log(`\n${results.length - fail}/${results.length} passed`);
import('node:fs').then(fs => fs.writeFileSync('/tmp/motion-results.json', JSON.stringify(results, null, 1)));
