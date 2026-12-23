// r31 (4): unified big-win screen — tiers by multiple of stake, animated counter, Skip, reduced-motion still variant; one engine5 and one classic slot (Chrome, emulation; sound not audible here).
import { chromium, devices } from 'playwright-core';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
let ok = 0, bad = 0; const T = (n, c, x = '') => { c ? ok++ : bad++; console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' — ' + x : '')); };
const { bigWinTier, isBigWin } = await import(root + 'demo-app/js/bigwin.js'); const { GAMES } = await import(root + 'demo-app/js/data.js');
const lv = (w, s) => bigWinTier(w, s).level;
T('below 20× is no big win', lv(19.99, 1) === 0 && !isBigWin(3.8, 0.2) && lv(0, 1) === 0 && lv(5, 0) === 0);
T('20× Big, 50× Mega, 100× Epic — exact at the limit, even for 0.20 stakes', lv(20, 1) === 1 && lv(4, 0.2) === 1 && lv(49.99, 1) === 1 && lv(50, 1) === 2 && lv(10, 0.2) === 2 && lv(100, 1) === 3 && lv(20, 0.2) === 3);
T('names follow the tier', bigWinTier(25, 1).name === 'BIG WIN' && bigWinTier(60, 1).name === 'MEGA WIN' && bigWinTier(150, 1).name === 'EPIC WIN');
// every slot is now rules-defined (engine5); test a lines game and a grid/tumble game, the two board kinds
const eng5 = GAMES.find(g => g.id === 'golden-book') || GAMES.find(g => g.mode === 'lines'), classic = GAMES.find(g => g.mode === 'grid') || GAMES.find(g => g !== eng5);
T('two different slots to test', !!eng5 && !!classic && eng5.id !== classic.id, `${eng5?.id} (${eng5?.mode}) / ${classic?.id} (${classic?.mode})`);
const PORT = 8774; const srv = spawn('node', ['tests/serve.mjs', root + 'demo-app', String(PORT)], { cwd: root, env: { ...process.env, VGD_LOCAL_FILE: '/tmp/bigwin-db.json' }, stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2500));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const U = `http://localhost:${PORT}/#/game/`;
async function open(ctxOpts, id) {
  const c = await b.newContext({ ...devices['iPhone 13'], ...ctxOpts });
  await c.addInitScript(() => { localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { sound: false, lang: 'en', motion: 'system', motionV: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); });
  const p = await c.newPage(); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  await p.goto(U + id + '?demo'); await p.waitForTimeout(2200);
  await p.evaluate(() => document.querySelectorAll('.modal [data-x], .modal .x, .modal [data-close]').forEach(x => x.click()));
  return p;
}
const fire = (p, win, stake) => p.evaluate(([w, s]) => { const r = document.querySelector('.game'); window.__done = false; r.__celebrate(w, s).then(() => { window.__done = true; }); }, [win, stake]);
for (const [label, g] of [['lines slot', eng5], ['grid slot', classic]]) {
  const p = await open({}, g.id);
  for (const [win, stake, level, name] of [[5, 0.2, 1, 'BIG WIN'], [12, 0.2, 2, 'MEGA WIN'], [30, 0.2, 3, 'EPIC WIN']]) {
    await fire(p, win, stake); await p.waitForTimeout(700);
    const info = await p.evaluate(() => { const o = document.querySelector('.bigwin2'); return o && { cls: 'l' + o.dataset.level, t: (o.getAttribute('aria-label') || '').replace(/ €.*/, ''), n: o.querySelector('[data-count]').textContent, cv: !!o.querySelector('canvas'), sk: !!o.querySelector('[data-skip]') }; });
    T(`${label}: ${win / stake}× shows ${name} with a Skip button and a coin canvas`, info && info.cls.includes('l' + level) && info.t === name && info.cv && info.sk, JSON.stringify(info));
    const num = t => Number((t || '0').replace(/[^0-9.]/g, '')), cnt = () => p.evaluate(() => document.querySelector('.bigwin2 [data-count]')?.textContent);
    const c1 = num(await cnt()); await p.waitForTimeout(900); const c2 = num(await cnt());
    T(`${label}: the counter is counting up towards ${win * 0.2 < 1 ? '' : ''}the win`, c2 > c1 && c2 < win, `${c1} → ${c2}`);
    await p.click('[data-skip]'); await p.waitForTimeout(800);
    T(`${label}: Skip closes the screen at once and the promise resolves`, (await p.locator('.bigwin2').count()) === 0 && await p.evaluate(() => window.__done));
  }
  await fire(p, 6, 0.2); await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.waitForTimeout(800);
  T(`${label}: Escape also skips`, (await p.locator('.bigwin2').count()) === 0);
  T(`${label}: no page errors`, !p.errs.length, p.errs[0] || '');
  await p.context().close();
}
// reduced motion: system preference → still variant
const r = await open({ reducedMotion: 'reduce' }, eng5.id);
await fire(r, 60, 1); await r.waitForTimeout(500);
const st1 = await r.evaluate(() => { const o = document.querySelector('.bigwin2'); return o && { still: o.classList.contains('still'), n: o.querySelector('[data-count]').textContent, cv: getComputedStyle(o.querySelector('canvas')).display, anim: getComputedStyle(o.querySelector('.bw-in')).animationName }; });
T('reduced motion: still variant — final amount at once, no canvas, no pop animation', st1 && st1.still && /50|60/.test(st1.n) && st1.cv === 'none' && st1.anim === 'none', JSON.stringify(st1));
await r.waitForTimeout(3200);
T('reduced motion: it closes by itself after a short while', (await r.locator('.bigwin2').count()) === 0);
await r.context().close();
await b.close(); srv.kill(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0);
