// Reel stop, frame by frame: expected vs shown symbol for every visible cell, strip position, image source.
// node tests/swap17.mjs <new|oldswap> <lagFrames> <win|nowin> [speed]
// lagFrames > 0 simulates a browser that paints a new <img> source a few frames late (as iPhone did in 17838):
// the real src attribute is applied N animation frames after the page sets it, and "shown" reads that attribute.
import { chromium, devices } from 'playwright-core';
const [mode = 'new', lag = '0', kind = 'win', speed = '1'] = process.argv.slice(2);
const BOARDS = {
  win: [['seven', 'grapes', 'melon'], ['seven', 'lemon', 'lemon'], ['seven', 'lemon', 'plum'], ['orange', 'orange', 'seven'], ['lemon', 'plum', 'plum']],
  nowin: [['cherry', 'lemon', 'plum'], ['grapes', 'bell', 'melon'], ['lemon', 'seven', 'orange'], ['plum', 'cherry', 'bell'], ['melon', 'grapes', 'lemon']]
};
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext(devices['iPhone 13']);
await c.addInitScript(([m, sp, L]) => {
  localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: +sp }, tut: 1, guest: { demo: 5000, favorites: [] } }));
  localStorage.setItem('vg-tut', '1'); localStorage.setItem('vg-age', 'true'), localStorage.setItem('vg-terms', '"9999"'), localStorage.setItem('vg-news', '9999'); sessionStorage.setItem('vg-daily', '1'); localStorage.setItem('vg-fx', '1'); localStorage.setItem('vg-fx-mode', m);
  window.__srcWrites = [];
  const d = Object.getOwnPropertyDescriptor(HTMLImageElement.prototype, 'src');
  Object.defineProperty(HTMLImageElement.prototype, 'src', {
    get() { return d.get.call(this); },
    set(v) {
      const el = this; el.__want = v; window.__srcWrites.push({ t: performance.now(), el });
      if (!L) return d.set.call(el, v);
      let n = L; requestAnimationFrame(function w() { if (--n > 0) return requestAnimationFrame(w); if (el.__want === v) d.set.call(el, v); });
    }
  });
}, [mode, speed, +lag]);
const p = await c.newPage(); await p.goto('http://localhost:8765/#/game/royal-crown-40?demo'); await p.waitForTimeout(1800);
await p.evaluate(g => { window.__vgFixture = { 'royal-crown-40': { name: 't', grids: [g] } }; window.__fr = []; }, BOARDS[kind]);
const bal0 = await p.locator('[data-bal], .bal, [data-balance]').first().textContent().catch(() => '');
let cdp, frames = [], t0 = 0;
if (process.env.REC) { cdp = await c.newCDPSession(p); cdp.on('Page.screencastFrame', f => { frames.push({ t: f.metadata.timestamp * 1000, d: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); }); await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 }); }
t0 = Date.now(); const pt0 = await p.evaluate(() => performance.now());
await p.tap('[data-spin]');
await p.evaluate(() => new Promise(done => {
  const name = s => (s || '').split('/').pop().replace(/\.\w+$/, '');
  (function f() {
    const reels = [...document.querySelectorAll('[data-strip]')].map(st => {
      const top = st.parentElement.getBoundingClientRect().top, cells = [...st.children], h = cells[0].getBoundingClientRect().height;
      const ty = +(st.style.transform.match(/,\s*(-?[\d.]+)px/) || [])[1];
      // the three window slots, top..bottom: which cell sits there and what picture it shows
      const shown = [0, 1, 2].map(row => { const cel = cells.find(e => Math.abs(e.getBoundingClientRect().top - (top + row * h)) < h / 2); return cel ? name(cel.firstChild.getAttribute('src')) : '?'; });
      const inView = cells.filter(e => { const r = e.getBoundingClientRect(); return r.bottom > top + 1 && r.top < top + 3 * h - 1; }).map(e => e.firstChild);
      return { ty, shown, mv: st.parentElement.classList.contains('moving'), inView };
    });
    const now = performance.now();
    window.__fr.push({ t: now, reels: reels.map(r => ({ ty: r.ty, shown: r.shown, mv: r.mv })), inView: reels.map(r => r.inView) });
    if (window.__fr.length < 260) requestAnimationFrame(f); else done();
  })();
}));
const res = await p.evaluate(board => {
  const log = window.__reelLog.filter(e => e.type === 'stop'), fr = window.__fr, W = window.__srcWrites;
  const lastStop = log.at(-1).t, out = { reels: [] };
  for (let r = 0; r < 5; r++) {
    const stop = log.find(e => e.r === r).t, want = board[r];
    const rest = fr.filter(f => f.t >= stop - 0.5 && f.t <= lastStop + 700);
    const wrong = rest.filter(f => f.reels[r].shown.join() !== want.join());
    // image sources written while the image is in view, after this reel is at rest
    let writesInView = 0;
    for (let i = 0; i < fr.length; i++) if (fr[i].t >= stop - 0.5) { const prevT = fr[i - 1]?.t ?? 0; writesInView += W.filter(w => w.t > prevT && w.t <= fr[i].t && fr[i].inView[r].includes(w.el)).length; }
    const near = fr.filter(f => f.t > stop - 60 && f.t < stop + 90).map(f => ({ dt: Math.round(f.t - stop), ty: f.reels[r].ty, mv: f.reels[r].mv, shown: f.reels[r].shown.join('/') }));
    out.reels.push({ reel: r + 1, want: want.join('/'), restFrames: rest.length, wrongRestFrames: wrong.length, firstWrong: wrong[0]?.reels[r].shown.join('/') || null, srcWritesInViewAtRest: writesInView, near });
  }
  out.win = document.querySelector('[data-msg]')?.textContent; out.winCells = document.querySelectorAll('.sym.win').length;
  return out;
}, BOARDS[kind]);
if (process.env.REC) {
  await p.waitForTimeout(300); await cdp.send('Page.stopScreencast');
  const fs = await import('node:fs'), dir = process.env.REC; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const stops = await p.evaluate(t => window.__reelLog.filter(e => e.type === 'stop').map(e => Math.round(e.t - t)), pt0);
  const rect = await p.locator('[data-reels]').boundingBox();
  frames.filter(f => f.t >= t0 - 50).forEach((f, i) => fs.writeFileSync(`${dir}/${String(i).padStart(4, '0')}_${Math.round(f.t - t0)}.png`, Buffer.from(f.d, 'base64')));
  fs.writeFileSync(`${dir}/meta.json`, JSON.stringify({ stops, rect }));
}
const tot = res.reels.reduce((a, r) => a + r.wrongRestFrames, 0), wr = res.reels.reduce((a, r) => a + r.srcWritesInViewAtRest, 0);
console.log(JSON.stringify({ mode, lag: +lag, kind, speed: +speed, wrongRestFrames: tot, srcWritesInViewAtRest: wr, perReel: res.reels.map(r => [r.reel, r.wrongRestFrames, r.firstWrong, r.srcWritesInViewAtRest]), msg: res.win, winCells: res.winCells }));
if (process.env.NEAR) console.log(JSON.stringify(res.reels[+process.env.NEAR - 1], null, 0));
await b.close();
