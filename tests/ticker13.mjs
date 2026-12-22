// Lobby jackpot bar: frame, clipping, colours, longest name / largest amount at 360/390/430, one full loop recorded.
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
const U = 'http://localhost:8765', OUT = process.argv[2] || '/tmp/shots13';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); };
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
for (const w of [360, 390, 430]) {
  const c = await b.newContext({ ...devices['iPhone 13'], viewport: { width: w, height: 900 } });
  await c.addInitScript(() => { localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', new Date().toISOString().slice(0, 10)); });
  const p = await c.newPage(); await p.goto(U + '/#/'); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelectorAll('.modal .x').forEach(x => x.click()));
  const r = await p.evaluate(() => {
    const t = document.querySelector('.jtick'), v = t.querySelector('.jtick-v'), spans = [...t.querySelectorAll('.jtick-in>span')];
    // longest name and largest amount available: put them in every entry
    const names = spans.map(s => s.querySelector('.jn').textContent), amts = spans.map(s => s.querySelector('b').textContent);
    const longest = names.reduce((a, x) => x.length > a.length ? x : a, ''), largest = amts.reduce((a, x) => parseFloat(x.replace(/[^\d.]/g, '')) > parseFloat(a.replace(/[^\d.]/g, '')) ? x : a, amts[0]);
    spans.forEach(s => { s.querySelector('.jn').textContent = longest; s.querySelector('b').textContent = largest; });
    const tr = t.getBoundingClientRect(), vr = v.getBoundingClientRect(), cs = s => getComputedStyle(s);
    const sp = spans[0], b = sp.querySelector('b');
    return { h: Math.round(tr.height), top: Math.round(tr.top), win: [Math.round(vr.left - tr.left), Math.round(tr.right - vr.right)], longest, largest, oneLine: b.getClientRects().length === 1 && sp.getClientRects().length === 1, colName: cs(sp.querySelector('.jn')).color, colLvl: cs(sp.querySelector('.jl')).color, colAmt: cs(b).color, dur: cs(t.querySelector('.jtick-in')).animationDuration, dir: cs(t.querySelector('.jtick-in')).animationName };
  });
  ok(r.h === 42 && r.win[0] >= 42 && r.win[1] >= 42 && r.oneLine, `${w}: frame 42 px tall, text window inside the caps, "${r.longest}" with ${r.largest} on one line`, JSON.stringify(r));
  await p.locator('.jtick').screenshot({ path: `${OUT}/ticker-${w}.png` });
  if (w === 390) {
    // record one full loop (28 s) of the bar
    const cdp = await c.newCDPSession(p), box = await p.locator('.jtick').boundingBox(), dir = '/tmp/tickframes'; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
    await p.evaluate(() => { const i = document.querySelector('.jtick-in'); i.style.animation = 'none'; void i.offsetWidth; i.style.animation = ''; });
    let n = 0; const t0 = Date.now();
    cdp.on('Page.screencastFrame', f => { fs.writeFileSync(`${dir}/f${String(n++).padStart(5, '0')}.jpg`, Buffer.from(f.data, 'base64')); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 85, everyNthFrame: 1 });
    await p.waitForTimeout(29500); await cdp.send('Page.stopScreencast');
    const secs = (Date.now() - t0) / 1000, fps = Math.round(n / secs);
    const dpr = 1; execFileSync('ffmpeg', ['-v', 'error', '-y', '-framerate', String(fps), '-i', `${dir}/f%05d.jpg`, '-vf', `crop=${Math.round(box.width + 8)}:${Math.round(box.height + 16)}:${Math.round(box.x - 4)}:${Math.round(box.y - 8)},scale=iw*2:ih*2:flags=lanczos`, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', `${OUT}/ticker-loop-390.mp4`]);
    ok(fs.existsSync(`${OUT}/ticker-loop-390.mp4`), `one full loop recorded (${secs.toFixed(1)} s at ~${fps} fps, loop is ${r.dur})`);
  }
  await c.close();
}
console.log(`\n${pass} passed, ${fail} failed`); await b.close();
