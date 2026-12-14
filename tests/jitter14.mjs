// Round 14: stability of the loading screens, the win display and the gamble screen (Chrome, iPhone 13
// profile; animations are inspected through the Web Animations API, the same data WebKit animates from).
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const U = 'http://localhost:8765', KEY = 'vegas-games-demo-v2';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const BAD = ['filter', 'boxShadow', 'width', 'height', 'top', 'left', 'margin', 'padding'];
// every running animation that changes something other than transform/opacity (stepped on iPhone)
const badAnims = p => p.evaluate(BAD => document.getAnimations().filter(a => a.playState === 'running').flatMap(a => { const ks = a.effect?.getKeyframes?.() || []; const props = [...new Set(ks.flatMap(k => Object.keys(k)).filter(k => !['offset', 'easing', 'composite', 'computedOffset'].includes(k)))]; const bad = props.filter(x => BAD.includes(x)); return bad.length ? [`${a.animationName || a.transitionProperty} on ${a.effect.target.className || a.effect.target.tagName}: ${bad}`] : []; }), BAD);
const ctx = async (extra = {}) => { const c = await b.newContext(devices['iPhone 13']); await c.addInitScript(([k, ex]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify({ settings: { motionV: 2, sound: false, speed: 3 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); }, [KEY, extra]); return c; };

// 1. boot screen and game loading screen: logo centre fixed, no stepped animation
{
  const c = await ctx(); const p = await c.newPage();
  await p.route('**/api/play', async r => { await new Promise(z => setTimeout(z, 1600)); return r.continue().catch(() => {}); });   // slow start, like a cold launch
  await p.goto(U + '/#/');
  await p.waitForSelector('.boot img');
  const s = await p.evaluate(async () => { const out = []; for (let i = 0; i < 40; i++) { const e = document.querySelector('.boot img'); if (!e) break; const r = e.getBoundingClientRect(); out.push([r.left + r.width / 2, r.top + r.height / 2, r.width].map(n => Math.round(n * 10) / 10).join(',')); await new Promise(z => requestAnimationFrame(z)); } return out; });
  ok(new Set(s).size === 1, 'start-up logo keeps its centre and size, frame after frame', `${s.length} frames: ${[...new Set(s)].join(' | ')}`);
  ok((await badAnims(p)).length === 0, 'start-up screen: nothing animates filter/size (only an opacity glow)', (await badAnims(p)).join('; '));
  await p.waitForTimeout(2500); await p.unrouteAll({ behavior: 'ignoreErrors' });
  await c.close();
  const c2 = await ctx(); await c2.addInitScript(() => { window.__gl = []; (function f() { const e = document.querySelector('.gl-logo'); if (e && e.complete && e.getBoundingClientRect().width) { const r = e.getBoundingClientRect(); window.__gl.push([r.left + r.width / 2, r.top + r.height / 2, r.width].map(n => Math.round(n * 10) / 10).join(',')); } requestAnimationFrame(f); })(); });
  const p2 = await c2.newPage(); await p2.goto(U + '/#/game/royal-crown-40?demo&intro'); await p2.waitForTimeout(3000);
  const g = await p2.evaluate(() => window.__gl);
  ok(g.length > 5 && new Set(g).size === 1, 'game loading screen: logo keeps its centre and size', `${g.length} frames: ${[...new Set(g)].join(' | ')}`);
  await c2.close();
}
// 2. win display: winning symbols beat with transform only, x2 glow is opacity only, frame and controls fixed
const winRound = async p => { await p.evaluate(async () => { const m = await import('/js/v2/index.js'); window.__vgFixture = { 'royal-crown-40': m.RULES['royal-crown-40'].fixtures.find(x => /adds lines/.test(x.name)) }; }); await p.tap('[data-spin]'); await p.waitForFunction(() => document.querySelector('[data-spin]').dataset.art === 'spin' && document.querySelector('[data-right]').dataset.art === 'x2', null, { timeout: 15000 }); for (let k = 0; k < 10 && await p.locator('.bigwin2').isVisible().catch(() => false); k++) { await p.mouse.click(10, 300); await p.waitForTimeout(250); } await p.waitForTimeout(300); };
{
  const c = await ctx(); const p = await c.newPage(); await p.goto(U + '/#/game/royal-crown-40?demo'); await p.waitForTimeout(1500);
  await winRound(p);
  const bad = await badAnims(p);
  ok(bad.length === 0, 'win: no running animation changes filter, shadow or size (the cause of the iPhone stepping)', bad.join('; ') || 'symbols: transform only; x2: opacity glow');
  const st = await p.evaluate(async () => { const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(','); }; const seen = new Set(); for (let i = 0; i < 90; i++) { seen.add([r('.g-logo img'), r('.machine'), r('[data-spin]'), r('[data-right]'), r('[data-speedbtn]')].join('|')); await new Promise(z => requestAnimationFrame(z)); } return { n: seen.size, wins: document.querySelectorAll('.sym.win').length, line: !!document.querySelector('[data-lines] *') }; });
  ok(st.n === 1 && st.wins > 0 && st.line, 'win: logo, frame, Spin, x2 and speed fixed for 90 frames while the paying line is shown', JSON.stringify(st));
  await c.close();
}
// 3. gamble: built once, one card turn per pick, amounts updated once, result readable, positions fixed
{
  const c = await ctx(); const p = await c.newPage(); await p.goto(U + '/#/game/royal-crown-40?demo'); await p.waitForTimeout(1500);
  let wins = 0, losses = 0, doubleWin = false, collected = false, sessions = 0;
  while ((losses < 1 || !doubleWin || !collected) && sessions < 30) {
    sessions++; await winRound(p);
    await p.tap('[data-right]'); await p.waitForSelector('.gamble [data-gcard]');
    await p.evaluate(() => { const o = document.querySelector('.gamble'); window.__g = { o, card: o.querySelector('[data-gcard]'), back: o.querySelector('.gcard .b img'), turns: 0, cur: 0 }; o.querySelector('.gcard .in').addEventListener('transitionstart', e => { if (e.propertyName === 'transform') window.__g.turns++; }); new MutationObserver(() => window.__g.cur++).observe(o.querySelector('[data-gcur]'), { childList: true, characterData: true, subtree: true }); });
    let streak = 0;
    for (let pick = 0; pick < 5; pick++) {
      if (streak === 0 && doubleWin && losses > 0 && !collected) { await p.locator('[data-take]').click(); await p.waitForTimeout(700); collected = true; const back = await p.evaluate(() => ({ g: !!document.querySelector('.gamble'), msg: document.querySelector('[data-msg]').textContent })); ok(!back.g && /COLLECTED/.test(back.msg), 'Collect: back to the reels with the collected amount', back.msg); break; }
      const before = await p.evaluate(() => ({ turns: window.__g.turns, cur: window.__g.cur }));
      await p.locator('[data-pick="red"]').click();
      await p.waitForTimeout(700);                              // the card turns (0.45 s), then the result is written
      const r = await p.evaluate(() => ({ won: !document.querySelector('[data-glostz]').hidden ? false : true, lost: !document.querySelector('[data-glostz]').hidden, turns: window.__g.turns, cur: window.__g.cur, sameCard: document.querySelector('[data-gcard]') === window.__g.card, sameBack: document.querySelector('.gcard .b img') === window.__g.back, face: document.querySelector('[data-gface] .cface')?.className }));
      ok(r.turns - before.turns === 1 && r.sameCard && r.sameBack && !!r.face, `pick ${pick + 1}: the card turns exactly once, same card element and back image (not rebuilt)`, `turns +${r.turns - before.turns}, ${r.face}`);
      // the second after the result: card edge and amounts stay put, result readable
      const after = await p.evaluate(async () => { const seen = new Set(); for (let i = 0; i < 60; i++) { const b = document.querySelector('[data-gcard]').getBoundingClientRect(); seen.add([b.left, b.top, b.width, b.height].map(Math.round).join(',')); await new Promise(z => requestAnimationFrame(z)); } return { n: seen.size, txt: document.querySelector('[data-glostz]').hidden ? document.querySelector('.gamts').innerText.replace(/\s+/g, ' ') : document.querySelector('.glost').innerText.replace(/\s+/g, ' ') }; });
      ok(after.n === 1, `pick ${pick + 1}: card edge fixed during the second after the result; text: ${after.txt}`);
      if (r.lost) {
        losses++; const cur = await p.evaluate(() => window.__g.cur); ok(cur === before.cur, 'lost: amounts not rewritten', `${cur - before.cur} updates`);
        await p.screenshot({ path: '/tmp/shots14/gamble-lost.png' });
        const base = await p.evaluate(() => { const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(','); }; return [r('.g-logo img'), r('.machine'), r('[data-spin]')].join('|'); });
        await p.locator('[data-back2]').click();
        const first = await p.evaluate(async () => { await new Promise(z => requestAnimationFrame(z)); const r = s => { const b = document.querySelector(s).getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round).join(','); }; return { pos: [r('.g-logo img'), r('.machine'), r('[data-spin]')].join('|'), g: !!document.querySelector('.gamble'), right: document.querySelector('[data-right]').dataset.art }; });
        ok(!first.g && first.pos === base && first.right === 'coins', 'Back to game: first frame on the reels has the same logo/frame/Spin positions', first.pos);
        break;
      }
      wins++; streak++;
      await p.waitForTimeout(1300);                              // 1.8 s after the pick the next round opens
      const nx = await p.evaluate(() => ({ turns: window.__g.turns, cur: window.__g.cur, face: !!document.querySelector('[data-gface] .cface'), flip: document.querySelector('[data-gcard]').classList.contains('flip') }));
      ok(nx.turns - before.turns === 1 && !nx.flip && !nx.face, `win ${streak}: next round shows the card face-down without a second turn in view`, `turns +${nx.turns - before.turns}`);
      ok(nx.cur - before.cur <= 2, `win ${streak}: the doubled amount was written once (won, then next round)`, `${nx.cur - before.cur} text updates`);
      if (streak === 1) await p.screenshot({ path: '/tmp/shots14/gamble-won.png' });
      if (streak >= 2) { doubleWin = true; await p.locator('[data-take]').click(); await p.waitForTimeout(700); break; }
    }
    if (await p.locator('.gamble').count()) { await p.locator('[data-take], [data-back2]').first().click().catch(() => {}); await p.waitForTimeout(600); }
  }
  ok(losses > 0 && doubleWin && collected, `covered: two consecutive wins, a loss, a Collect (${sessions} gamble rounds)`);
  ok((await badAnims(p)).length === 0, 'gamble/back: no stepped animations running');
  await c.close();
}
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
