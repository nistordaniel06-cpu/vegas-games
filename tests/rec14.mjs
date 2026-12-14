// Recording of the new build: cold start (slow server), game loading screen, a win with x2, gamble won,
// won again, then lost and back to the reels; and a Collect. Chrome, iPhone 13 profile.
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import './age-patch.mjs';
const U = 'http://localhost:8765', OUT = process.argv[2] || '/tmp/shots14', dir = '/tmp/rec14'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext(devices['iPhone 13']);
await c.addInitScript(() => { if (!localStorage.getItem('vegas-games-demo-v2')) localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: 2 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
const p = await c.newPage(); const cdp = await c.newCDPSession(p); let n = 0; const t0 = Date.now(); const marks = [];
cdp.on('Page.screencastFrame', f => { fs.writeFileSync(`${dir}/f${String(n++).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 });
const mark = m => marks.push([((Date.now() - t0) / 1000).toFixed(1), m]);
await p.route('**/api/play', async r => { await new Promise(z => setTimeout(z, 1500)); return r.continue().catch(() => {}); });
mark('cold start'); await p.goto(U + '/#/'); await p.waitForTimeout(3200); await p.unrouteAll({ behavior: 'ignoreErrors' });
mark('game loading screen'); await p.goto(U + '/#/game/royal-crown-40?demo&intro'); await p.waitForTimeout(3000);
const win = async () => { await p.evaluate(async () => { const m = await import('/js/v2/index.js'); window.__vgFixture = { 'royal-crown-40': m.RULES['royal-crown-40'].fixtures.find(x => /adds lines/.test(x.name)) }; }); await p.tap('[data-spin]'); await p.waitForFunction(() => document.querySelector('[data-right]').dataset.art === 'x2', null, { timeout: 15000 }); for (let k = 0; k < 10 && await p.locator('.bigwin2').isVisible().catch(() => false); k++) { await p.waitForTimeout(900); await p.mouse.click(10, 300); } };
let wonTwice = false, lost = false;
for (let s = 0; s < 12 && !(wonTwice && lost); s++) {
  mark('win, x2 appears'); await win(); await p.waitForTimeout(2200);
  mark('tap x2'); await p.tap('[data-right]'); await p.waitForTimeout(900);
  let streak = 0;
  for (;;) {
    mark('pick red'); await p.locator('[data-pick=red]').click(); await p.waitForTimeout(1600);
    if (await p.locator('[data-glostz]:not([hidden])').count()) { mark('lost — Back to game'); lost = true; await p.waitForTimeout(1200); await p.locator('[data-back2]').click(); await p.waitForTimeout(1200); break; }
    streak++; if (streak >= 2) { wonTwice = true; mark('won twice — Collect'); await p.locator('[data-take]').click(); await p.waitForTimeout(1200); break; }
    if (wonTwice) { mark('Collect'); await p.locator('[data-take]').click(); await p.waitForTimeout(1200); break; }
  }
}
await cdp.send('Page.stopScreencast'); const secs = (Date.now() - t0) / 1000, fps = Math.round(n / secs);
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', `${dir}/f%05d.jpg`, '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', `${OUT}/after-r14.mp4`]);
fs.writeFileSync(`${OUT}/after-r14-marks.txt`, marks.map(m => m.join('  ')).join('\n'));
console.log(n, 'frames', fps, 'fps', secs.toFixed(1), 's'); console.log(marks.map(m => m.join(' ')).join('\n')); await b.close();
