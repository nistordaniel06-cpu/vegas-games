// Same round recorded in two modes (OLD = what is live now, NEW = fix); frames with page timestamps.
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs';
import './age-patch.mjs';
const [mode] = process.argv.slice(2); const dir = `/tmp/rec16-${mode}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext(devices['iPhone 13']);
await c.addInitScript(m => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: 1 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-fx', '1'); localStorage.setItem('vg-fx-mode', m); }, mode);
const p = await c.newPage(); await p.goto('http://localhost:8765/#/game/royal-crown-40?demo'); await p.waitForTimeout(1500);
await p.evaluate(() => { window.__vgFixture = { 'royal-crown-40': { name: 't', grids: [[['seven', 'grapes', 'melon'], ['seven', 'lemon', 'lemon'], ['seven', 'lemon', 'plum'], ['orange', 'orange', 'seven'], ['lemon', 'plum', 'plum']]] } }; });
const cdp = await c.newCDPSession(p); const frames = [];
cdp.on('Page.screencastFrame', f => { frames.push({ t: f.metadata.timestamp * 1000, d: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
const t0 = Date.now(); await p.tap('[data-spin]'); await p.waitForTimeout(3600); await cdp.send('Page.stopScreencast');
const box = await p.locator('.machine').boundingBox();
frames.filter(f => f.t >= t0 - 100).forEach((f, i) => fs.writeFileSync(`${dir}/${String(i).padStart(4, '0')}_${Math.round(f.t - t0)}.png`, Buffer.from(f.d, 'base64')));
fs.writeFileSync(`${dir}/box.json`, JSON.stringify(box)); console.log(mode, frames.length, 'frames'); await b.close();
