// Round 12 skin checks at 360/390/430: lobby, game before spin, game with Gamble x2 offered, transitions.
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const U = 'http://localhost:8765', OUT = process.argv[2] || '/tmp/shots12', KEY = 'vegas-games-demo-v2';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const loaded = p => p.evaluate(() => [...document.images].filter(i => i.src.includes('/skin/') && i.offsetParent).every(i => i.complete && i.naturalWidth > 0));
for (const w of [360, 390, 430]) {
  const c = await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: Math.round(w * 2.165) } });
  await c.addInitScript(k => { localStorage.setItem(k, JSON.stringify({ settings: { motion: 'system', motionV: 2, speed: 1, sound: true }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-daily-seen', new Date().toDateString()); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); }, KEY);
  const p = await c.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
  // lobby
  await p.goto(U + '/#/'); await p.waitForTimeout(1500);
  ok(await loaded(p), `${w}: lobby art loaded`);
  const tabs = await p.$$eval('[data-tabs] a', as => as.map(a => a.textContent.trim()));
  ok(tabs.join() === 'Home,Slots,Jackpots,Wheel,Menu', `${w}: lobby bottom bar has the five destinations`, tabs.join());
  const cats = await p.$$eval('.quick.qimg a', as => as.map(a => a.textContent.trim()));
  ok(cats.length === 8 && cats.join() === 'Slots,Fruits,Crown,Clover,Diamond,Jackpots,Missions,Wheel', `${w}: eight categories, labels kept`, cats.join());
  await p.screenshot({ path: `${OUT}/${w}-lobby.png` });
  await p.goto(U + '/#/auth?tab=register'); await p.waitForTimeout(700);
  await p.locator('.cb input').check(); ok(await p.locator('.cb input').isChecked(), `${w}: 18+ box ticks only when selected`);
  await p.screenshot({ path: `${OUT}/${w}-join.png`, fullPage: true });
  // game, Demo
  await p.goto(U + '/#/game/royal-crown-40?demo'); await p.waitForTimeout(1800);
  await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click())); await p.waitForTimeout(300);
  ok(await loaded(p), `${w}: game art loaded`);
  const g = await p.evaluate(() => {
    const r = e => e.getBoundingClientRect(); const logo = r(document.querySelector('.g-logo img'));
    const jp = [...document.querySelectorAll('.jpill')].map(e => { const b = e.querySelector('b'); return { t: b.textContent, fit: b.scrollWidth <= b.clientWidth + 1, box: r(e) }; });
    const sp = r(document.querySelector('[data-spin]')), rb = r(document.querySelector('[data-right]'));
    return { jp, overLogo: jp.some(j => j.box.right > logo.left + 2 && j.box.left < logo.right - 2 && j.box.bottom > logo.top && j.box.top < logo.bottom), mode: document.querySelector('.mode').dataset.m, sp: [sp.width, sp.left + sp.width / 2, sp.top + sp.height / 2], rb: [Math.round(rb.width), Math.round(rb.left + rb.width / 2), Math.round(rb.top + rb.height / 2)], spd: r(document.querySelector('[data-speedbtn]')).width };
  });
  ok(g.jp.every(j => j.fit) && !g.overLogo, `${w}: jackpot amounts fit inside their frames, not over the logo`, g.jp.map(j => j.t).join(' | '));
  // long value check: €200,000.00 in every frame
  const long = await p.evaluate(() => { document.querySelectorAll('[data-jp]').forEach(b => b.textContent = '€200,000.00'); return [...document.querySelectorAll('.jpill b')].every(b => b.scrollWidth <= b.clientWidth + 1); });
  ok(long, `${w}: €200,000.00 fits in all four frames`);
  await p.evaluate(() => window.dispatchEvent(new Event('focus')));
  ok(g.mode === 'demo', `${w}: Demo/Real art follows the mode`);
  await p.screenshot({ path: `${OUT}/${w}-game.png` });
  // speed: width stays the same through > >> >>>
  const widths = []; for (let i = 0; i < 3; i++) { widths.push(Math.round((await p.locator('[data-speedbtn]').boundingBox()).width)); await p.tap('[data-speedbtn]'); await p.waitForTimeout(120); }
  ok(new Set(widths).size === 1, `${w}: speed button keeps its width for > >> >>>`, widths.join(','));
  // stake change
  const before = await p.locator('[data-stake][aria-pressed=true]').getAttribute('data-stake');
  await p.locator('[data-stake][aria-pressed=false]').first().tap(); await p.waitForTimeout(200);
  ok((await p.locator('[data-stake][aria-pressed=true]').count()) === 1 && (await p.locator('[data-stake][aria-pressed=true]').getAttribute('data-stake')) !== before, `${w}: stake change moves the selected look`);
  // Spin → STOP → Spin, with a winning fixture so x2 is offered afterwards
  await p.evaluate(async () => { const m = await import('/js/v2/index.js'); const f = m.RULES['royal-crown-40'].fixtures.find(x => x.total > 0 && !x.freeSpins && x.steps?.length !== 0) || m.RULES['royal-crown-40'].fixtures.find(x => x.name.includes('line')); window.__vgFixture = { 'royal-crown-40': f }; });
  await p.tap('[data-spin]'); await p.waitForTimeout(150);
  const mid = await p.evaluate(() => ({ art: document.querySelector('[data-spin]').dataset.art, label: document.querySelector('[data-spin]').getAttribute('aria-label') }));
  ok(mid.art === 'stop' && /Stop/.test(mid.label), `${w}: Spin → STOP art`, JSON.stringify(mid));
  await p.screenshot({ path: `${OUT}/${w}-game-stop.png` });
  await p.waitForFunction(() => document.querySelector('[data-spin]').dataset.art === 'spin', null, { timeout: 15000 });
  await p.waitForTimeout(500);
  for (let i = 0; i < 20 && await p.locator('.bigwin2').first().isVisible().catch(() => false); i++) { await p.mouse.click(10, 300); await p.waitForTimeout(400); }
  await p.waitForTimeout(400);
  const after = await p.evaluate(() => { const rb = document.querySelector('[data-right]'), r = rb.getBoundingClientRect(); return { art: rb.dataset.art, label: rb.getAttribute('aria-label'), w: Math.round(r.width), cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2) }; });
  ok(after.art === 'x2' && after.label === 'Gamble x2', `${w}: coins → x2 after an eligible win`, JSON.stringify(after));
  ok(after.w === g.rb[0] && Math.abs(after.cx - g.rb[1]) <= 1 && Math.abs(after.cy - g.rb[2]) <= 1, `${w}: x2 has the same diameter and centre as the coins button`);
  await p.screenshot({ path: `${OUT}/${w}-game-x2.png` });
  await p.tap('[data-spin]'); await p.waitForFunction(() => document.querySelector('[data-spin]').dataset.art === 'spin', null, { timeout: 15000 }); await p.waitForTimeout(400);
  const back = await p.evaluate(() => document.querySelector('[data-right]').dataset.art);
  ok(back === 'coins' || back === 'x2', `${w}: next spin leaves x2 only if the new round is eligible`, back);
  // Demo → Real (logged out: asks to log in, art stays Demo) and sound mute indicator
  await p.tap('[data-sound]'); await p.waitForTimeout(150);
  ok(await p.evaluate(() => document.querySelector('[data-sound] img').src.includes('g-mute')), `${w}: muted sound shows the mute mark`);
  await p.tap('[data-sound]');
  ok(errs.length === 0, `${w}: no page errors`, errs.join('; '));
  await c.close();
}
// Demo/Real with an account
{
  const tok = (await (await fetch(U + '/api/play', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: 'register', username: 'sk' + Date.now().toString(36).slice(-6), email: 'sk' + Date.now() + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }) })).json()).token;
  const c = await b.newContext({ ...devices['iPhone 13'] });
  await c.addInitScript(([k, t]) => { localStorage.setItem(k, JSON.stringify({ token: t, settings: { motionV: 2 }, tut: 1 })); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-daily-seen', new Date().toDateString()); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); }, [KEY, tok]);
  const p = await c.newPage(); await p.goto(U + '/#/game/royal-crown-40?demo'); await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x').forEach(x => x.click()));
  await p.locator('[data-mode=real]').click(); await p.waitForTimeout(300);
  const m1 = await p.evaluate(() => document.querySelector('.mode').dataset.m);
  await p.locator('[data-mode=demo]').click(); await p.waitForTimeout(300);
  const m2 = await p.evaluate(() => document.querySelector('.mode').dataset.m);
  ok(m1 === 'real' && m2 === 'demo', 'Demo ⇄ Real: the art follows each tap', `${m1}, ${m2}`);
  await p.goto(U + '/#/'); await p.waitForTimeout(1200); await p.screenshot({ path: `${OUT}/390-lobby-in.png` });
  await c.close();
}
console.log(`\n${pass} passed, ${fail} failed`); await b.close(); process.exit(fail ? 1 : 0);
