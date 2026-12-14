// Reel stop and win, per frame, on the symbol that lands top-left (a 7): size, transform, motion class.
// node tests/stop16.mjs [new|oldstop|oldwin|nowin] [speed]
import { chromium, devices } from 'playwright-core';
import './age-patch.mjs';
const [mode = 'new', speed = '1'] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext(devices['iPhone 13']);
await c.addInitScript(([m, sp]) => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: +sp }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-fx', m === 'live' ? '0' : '1'); localStorage.setItem('vg-fx-mode', m); }, [mode, speed]);
const p = await c.newPage(); if (process.argv[4]) { const cdp = await c.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.argv[4] }); } await p.goto('http://localhost:8765/#/game/royal-crown-40?demo'); await p.waitForTimeout(1500);
await p.evaluate(() => { window.__vgFixture = { 'royal-crown-40': { name: 't', grids: [[['seven', 'grapes', 'melon'], ['seven', 'lemon', 'lemon'], ['seven', 'lemon', 'plum'], ['orange', 'orange', 'seven'], ['lemon', 'plum', 'plum']]] } }; window.__fr = []; });
await p.tap('[data-spin]');
await p.evaluate(() => new Promise(done => { (function f() { const rows = [...document.querySelectorAll('[data-strip]')].map(st => { const img = st.children[1].querySelector('img'); const r = img.getBoundingClientRect(); return { mv: st.parentElement.classList.contains('moving'), h: +r.height.toFixed(2), s: st.children[1].dataset.s, win: st.children[1].classList.contains('win') }; }); window.__fr.push({ t: performance.now(), rows }); if (window.__fr.length < 330) requestAnimationFrame(f); else done(); })(); }));
const { fr, log } = await p.evaluate(() => ({ fr: window.__fr, log: window.__reelLog.filter(e => e.type === 'brake' || e.type === 'stop') }));
const out = { mode, speed };
for (let r = 0; r < 5; r++) {
  const brake = log.find(e => e.type === 'brake' && e.r === r)?.t, stop = log.find(e => e.type === 'stop' && e.r === r)?.t;
  const dec = fr.filter(f => f.t >= brake && f.t <= stop + 1);
  let toggles = 0; for (let i = 1; i < dec.length; i++) if (dec[i].rows[r].mv !== dec[i - 1].rows[r].mv) toggles++;
  const sizesDuringBrake = [...new Set(dec.map(f => f.rows[r].h))];
  const after = fr.filter(f => f.t > stop && f.t < stop + 400).map(f => f.rows[r].h);
  out['reel' + (r + 1)] = { motionToggles: toggles, sizesWhileBraking: sizesDuringBrake.length, sizeAfterStop: [...new Set(after)] };
}
const last = log.filter(e => e.type === 'stop').at(-1).t, win = fr.filter(f => f.t > last).map(f => f.rows[0].h);
out.winSymbolSizesAfterLastStop = [...new Set(win)].length;
console.log(JSON.stringify(out));
await b.close();
