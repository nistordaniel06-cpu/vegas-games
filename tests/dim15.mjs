// Settle → win highlight, frame by frame (Chrome screencast, iPhone 13 profile). Same board every time.
// node tests/dim15.mjs <label> [nodim] [fixture:seven|multi|none] [outdir]
import { chromium, devices } from 'playwright-core'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import './age-patch.mjs';
const [label = 'x', nodim = '', fx = 'seven', OUT = '/tmp/shots15'] = process.argv.slice(2);
const BOARDS = {
  seven: [['seven', 'grapes', 'melon'], ['seven', 'lemon', 'lemon'], ['seven', 'lemon', 'plum'], ['orange', 'orange', 'seven'], ['lemon', 'plum', 'plum']],
  multi: [['seven', 'seven', 'seven'], ['seven', 'lemon', 'lemon'], ['seven', 'plum', 'seven'], ['orange', 'grapes', 'cherry'], ['bell', 'lemon', 'melon']],
  none: [['cherry', 'grapes', 'melon'], ['lemon', 'orange', 'plum'], ['bell', 'seven', 'grapes'], ['orange', 'melon', 'cherry'], ['plum', 'lemon', 'bell']]
};
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const c = await b.newContext(devices['iPhone 13']);
await c.addInitScript(() => { localStorage.setItem('vegas-games-demo-v2', JSON.stringify({ settings: { motionV: 2, sound: false, speed: 1 }, tut: 1, guest: { demo: 5000, favorites: [] } })); localStorage.setItem('vg-tut', '1'); });
const p = await c.newPage(); await p.goto('http://localhost:8765/#/game/royal-crown-40?demo'); await p.waitForTimeout(1600);
if (nodim) await p.addStyleTag({ content: '.sym.dim{opacity:1!important;filter:none!important;transition:none!important}' });
await p.evaluate(g => { window.__vgFixture = { 'royal-crown-40': { name: 'test', grids: [g] } }; window.__ev = []; new MutationObserver(ms => { for (const m of ms) if (m.attributeName === 'class' && m.target.classList.contains('dim') && !window.__ev.some(e => e.k === 'dim')) window.__ev.push({ k: 'dim', t: Date.now() }); }).observe(document.querySelector('[data-reels]'), { attributes: true, subtree: true, attributeFilter: ['class'] }); }, BOARDS[fx]);
const cdp = await c.newCDPSession(p); const frames = [];
cdp.on('Page.screencastFrame', f => { frames.push({ t: f.metadata.timestamp * 1000, d: f.data }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
await p.evaluate(() => { const l0 = window.__reelLog.length; window.__l0 = l0; });
await p.tap('[data-spin]'); await p.waitForFunction(() => document.querySelector('[data-spin]').dataset.art === 'spin', null, { timeout: 15000 }); await p.waitForTimeout(1500);
await cdp.send('Page.stopScreencast');
const info = await p.evaluate(() => { const nowP = performance.now(), nowD = Date.now(); const stop = window.__reelLog.filter(e => e.type === 'stop').at(-1); const cell = (r, row) => { const e = document.querySelector(`[data-strip="${r}"]`).children[row + 1].getBoundingClientRect(); return [e.left, e.top, e.width, e.height]; }; return { lastStop: nowD - (nowP - stop.t), dim: window.__ev.find(e => e.k === 'dim')?.t, cells: { win7: cell(0, 0), grape: cell(0, 1), lemon: cell(1, 1), plum: cell(4, 2) } }; });
// luminance per frame of each cell (centre 60 %)
const rows = []; const dir = `/tmp/f15-${label}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir);
let k = 0;
for (const f of frames) { const rel = f.t - info.lastStop; if (rel < -150 || rel > 600) continue; const fn = `${dir}/${String(k++).padStart(3, '0')}_${Math.round(rel)}.png`; fs.writeFileSync(fn, Buffer.from(f.d, 'base64')); rows.push({ rel: Math.round(rel), fn }); }
const py = `
import json,sys
from PIL import Image
import numpy as np
rows=json.load(open(sys.argv[1])); cells=json.load(open(sys.argv[2]))
out=[]
for r in rows:
  a=np.asarray(Image.open(r['fn']).convert('L')).astype(float)
  v={}
  for k,(x,y,w,h) in cells.items():
    v[k]=round(float(a[int(y+h*.2):int(y+h*.8),int(x+w*.2):int(x+w*.8)].mean()),1)
  out.append({'rel':r['rel'],**v})
print(json.dumps(out))`;
fs.writeFileSync('/tmp/lum.py', py); fs.writeFileSync('/tmp/rows.json', JSON.stringify(rows)); fs.writeFileSync('/tmp/cells.json', JSON.stringify(info.cells));
const lum = JSON.parse(execFileSync('python3', ['/tmp/lum.py', '/tmp/rows.json', '/tmp/cells.json']).toString());
console.log(`${label}${nodim ? ' (dim off)' : ''} ${fx}: highlight starts ${info.dim ? Math.round(info.dim - info.lastStop) + ' ms' : 'never'} after the last reel stops`);
const base = lum.filter(x => x.rel < 0).at(-1);
for (const x of lum) console.log(`  ${String(x.rel).padStart(5)} ms  7:${x.win7}  grapes:${x.grape} (${Math.round((x.grape / base.grape - 1) * 100)}%)  lemon:${x.lemon} (${Math.round((x.lemon / base.lemon - 1) * 100)}%)  plum:${x.plum}`);
fs.writeFileSync(`${OUT}/lum-${label}.json`, JSON.stringify({ label, nodim: !!nodim, fx, dimAfter: info.dim ? info.dim - info.lastStop : null, lum }));
await b.close();
