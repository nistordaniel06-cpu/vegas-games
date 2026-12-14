// Short recording: win with lines, x2 appears, gamble opens, collect, back to the game (iPhone 13 profile, Chrome).
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import './age-patch.mjs';
const U = 'http://localhost:8765', OUT = process.argv[2] || '/tmp/shots13', dir = '/tmp/recframes';
fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext({ ...devices['iPhone 13'] });
await c.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: 1 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); });
const p = await c.newPage(); await p.goto(U + '/#/game/royal-crown-40?demo'); await p.waitForTimeout(1500);
await p.evaluate(async () => { const m = await import('/js/v2/index.js'); window.__vgFixture = { 'royal-crown-40': m.RULES['royal-crown-40'].fixtures.find(x => /adds lines/.test(x.name)) }; });
const cdp = await c.newCDPSession(p); let n = 0; const t0 = Date.now();
cdp.on('Page.screencastFrame', f => { fs.writeFileSync(`${dir}/f${String(n++).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 });
await p.waitForTimeout(600); await p.tap('[data-spin]');
await p.waitForFunction(() => document.querySelector('[data-spin]').dataset.art === 'spin', null, { timeout: 15000 });
for (let k = 0; k < 10 && await p.locator('.bigwin2').isVisible().catch(() => false); k++) { await p.waitForTimeout(1500); await p.mouse.click(10, 300); }
await p.waitForTimeout(4000);
await p.tap('[data-right]'); await p.waitForTimeout(2200);
await p.locator('[data-take]').click(); await p.waitForTimeout(2500);
await cdp.send('Page.stopScreencast');
const fps = Math.round(n / ((Date.now() - t0) / 1000));
execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', `${dir}/f%05d.jpg`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', `${OUT}/win-x2-iphone-profile.mp4`]);
console.log('frames', n, 'fps', fps); await b.close();
