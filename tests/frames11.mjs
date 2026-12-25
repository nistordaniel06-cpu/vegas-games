// Successive frames of one spin (Chrome screencast), iPhone (Reduce Motion on) vs Android profile.
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs';
import './age-patch.mjs';
const U = 'http://localhost:8765', OUT = process.argv[2] || '/tmp/shots11', KEY = 'vegas-games-demo-v2';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const reg = async u => (await (await fetch(U + '/api/play', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }) })).json()).token;
for (const [name, prof, game] of [['iphone', { ...devices['iPhone 13'], reducedMotion: 'reduce' }, 'royal-crown-40'], ['android', { ...devices['Pixel 7'], reducedMotion: 'no-preference' }, 'royal-crown-40'], ['iphone-blazing', { ...devices['iPhone 13'], reducedMotion: 'reduce' }, 'blazing-sevens']]) {
  const tok = await reg('fr' + name.slice(0, 3) + Date.now().toString(36).slice(-5));
  const c = await b.newContext(prof);
  await c.addInitScript(([k, t]) => { localStorage.setItem(k, JSON.stringify({ token: t, settings: { motion: 'system', motionV: 2, speed: 1, sound: false }, tut: 1 })); localStorage.setItem('vg-tut', '1'); }, [KEY, tok]);
  const p = await c.newPage(); await p.goto(`${U}/#/game/${game}`); await p.waitForTimeout(1500);
  await p.evaluate(() => { document.querySelectorAll('.modal [data-x], .modal .x').forEach(x => x.click()); document.querySelector('[data-mode="real"]')?.click(); }); await p.waitForTimeout(500);
  const box = await p.locator('.machine').boundingBox(); const cdp = await c.newCDPSession(p); const frames = [];
  cdp.on('Page.screencastFrame', async f => { frames.push({ t: f.metadata.timestamp, d: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
  await p.tap('[data-spin]'); await p.waitForTimeout(2400); await cdp.send('Page.stopScreencast');
  const t0 = frames[0].t, dpr = prof.deviceScaleFactor;
  const pick = [frames.find(f => f.t - t0 > .35), ...frames.filter(f => f.t - t0 > .35).slice(1, 3), frames.at(-1)];
  pick.forEach((f, i) => fs.writeFileSync(`${OUT}/sc-${name}-${i < 3 ? i + 1 : 'final'}.png`, Buffer.from(f.d, 'base64')));
  console.log(name, frames.length, 'frames;', pick.slice(0, 3).map(f => Math.round((f.t - t0) * 1000) + 'ms').join(' '), JSON.stringify({ y: Math.round(box.y * dpr), h: Math.round(box.height * dpr) }));
  await c.close();
}
await b.close();
