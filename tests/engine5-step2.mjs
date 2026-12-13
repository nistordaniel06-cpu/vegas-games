// Step 2 checks: GambleModule (logic + UI), AudioManager (logic + offline rendering in Chrome), Sweet Tumble full round.
//   node tests/engine5-step2.mjs [outDir]      (needs tests/node_modules -> playwright-core, and /usr/bin/google-chrome)
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { RNGService, GambleModule, AudioManager, winTier, loadGame, simulate } from '../demo-app/js/engine5/index.js';
import { SUITS } from '../demo-app/js/engine5/gamble.js';

const OUT = process.argv[2] || '/tmp/out/sounds'; fs.mkdirSync(OUT, { recursive: true });
let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log('ok  ', name); }, e => { console.error('FAIL', name, '\n', e.stack?.split('\n').slice(0, 4).join('\n')); process.exitCode = 1; });

// ---------------- GambleModule logic ----------------
await ok('Gamble: right colour doubles, wrong colour loses, history keeps the last 5 cards', () => {
  const g = GambleModule.start(2.5), red = { suit: 'hearts', color: 'red' }, blk = { suit: 'spades', color: 'black' };
  assert.equal(g.potential, 5); let r = g.pick('red', red); assert.ok(r.won); assert.equal(r.amount, 5); assert.equal(g.amount, 5);
  r = g.pick('black', blk); assert.equal(r.amount, 10); r = g.pick('red', blk); assert.ok(!r.won); assert.equal(g.amount, 0); assert.equal(g.s.status, 'lost');
  assert.equal(g.history.length, 3); assert.equal(g.history[0].suit, 'spades'); assert.throws(() => g.pick('red', red));
  assert.equal(g.collect(), 0);
});
await ok('Gamble: stops at maxSteps and at maxAmount; collect pays the amount once', () => {
  const g = GambleModule.start(1, { maxSteps: 5, maxAmount: 1000 }); let last;
  for (let i = 0; i < 5; i++) last = g.pick('red', { suit: 'diamonds', color: 'red' });
  assert.equal(last.amount, 32); assert.equal(last.status, 'maxed'); assert.ok(!g.canPick); assert.equal(g.collect(), 32); assert.throws(() => g.collect());
  const h = GambleModule.start(400, { maxAmount: 1000 }); h.pick('red', { suit: 'hearts', color: 'red' }); assert.equal(h.amount, 800); assert.equal(h.s.status, 'maxed'); assert.ok(!h.canPick);   // 1600 would pass the 1000 limit
  const k = GambleModule.start(100, { maxAmount: 1000 }); k.pick('red', { suit: 'hearts', color: 'red' }); assert.equal(k.s.status, 'open');
});
await ok('Gamble: the draw is a fair 50/50 and every suit appears; state round-trips through JSON', () => {
  const rng = RNGService.seeded('gamble'); let red = 0; const seen = new Set();
  for (let i = 0; i < 40000; i++) { const c = GambleModule.draw(rng); seen.add(c.suit); if (c.color === 'red') red++; assert.equal(SUITS[c.suit], c.color); }
  assert.equal(seen.size, 4); assert.ok(Math.abs(red / 40000 - .5) < .01);
  const g = GambleModule.start(3); g.play('red', rng); const g2 = GambleModule.from(JSON.stringify(g)); assert.deepEqual(g2.toJSON(), g.toJSON());
  assert.throws(() => GambleModule.start(0)); assert.throws(() => GambleModule.start(1).pick('green', { suit: 'hearts', color: 'red' }));
});
await ok('Gamble: expected return of a pick is exactly 100% (no house edge hidden in the module)', () => {
  const rng = RNGService.seeded('ev'); let sum = 0; const N = 200000;
  for (let i = 0; i < N; i++) { const g = GambleModule.start(1); g.play('red', rng); sum += g.amount; }
  assert.ok(Math.abs(sum / N - 1) < .01, String(sum / N));
});

// ---------------- Sweet Tumble full round ----------------
const sweet = await loadGame('sweet-tumble');
await ok('Sweet: free spins start with 4+ scatters (10 spins), 3+ in a free spin adds 5, bombs only in free spins', () => {
  const rng = RNGService.seeded('sweet-round'); let fsRounds = 0, retr = 0;
  for (let i = 0; i < 40000; i++) {
    const r = sweet.play(rng, 2), base = r.spins[0], free = r.spins.slice(1);
    assert.equal(r.cost, 2); assert.equal(base.mode, 'base'); assert.equal(base.bombSum, 0);
    assert.equal(r.freeSpins.awarded > 0, base.scatter.count >= 4);
    assert.equal(free.length, r.freeSpins.awarded); assert.ok(free.every(s => s.mode === 'free'));
    assert.equal(r.freeSpins.awarded, base.scatter.count >= 4 ? 10 + 5 * r.freeSpins.retriggers : 0);
    assert.equal(Math.round(r.spins.reduce((a, s) => a + s.total, 0) * 100) / 100, r.total);
    assert.ok(r.steps.every(s => s.grid.length === 6 && s.grid[0].length === 5));
    if (free.length) { fsRounds++; retr += r.freeSpins.retriggers; }
  }
  assert.ok(fsRounds > 100, 'free spins happen: ' + fsRounds);
});
await ok('Sweet: Buy Bonus costs 100x the bet in EUR, skips the base spin and always plays 10+ free spins', () => {
  const rng = RNGService.seeded('buy');
  for (const bet of [0.2, 1, 12.5]) {
    const r = sweet.play(rng, bet, { buy: true });
    assert.equal(r.cost, Math.round(bet * 100 * 100) / 100); assert.ok(r.bought); assert.ok(r.spins.every(s => s.mode === 'free')); assert.ok(r.freeSpins.awarded >= 10); assert.equal(r.spins.length, r.freeSpins.awarded);
  }
  assert.equal(sweet.buyCost(0.1), 10);
});
await ok('Sweet: calibrated return - normal play ~96% (1M rounds), Buy Bonus ~96% (40k rounds), within the simulation error', () => {
  const a = simulate(rng => sweet.play(rng, 1).total, 1000000, 'sw-n'), b = simulate(rng => sweet.play(rng, 1, { buy: true }).total / 100, 40000, 'sw-b');
  console.log(`      normal ${a.rtp.toFixed(4)} ±${a.ci95.toFixed(4)}  buy ${b.rtp.toFixed(4)} ±${b.ci95.toFixed(4)}  max win ${a.max.toFixed(0)}x`);
  assert.ok(Math.abs(a.rtp - .96) < Math.max(.03, a.ci95 * 1.6), 'normal ' + a.rtp); assert.ok(Math.abs(b.rtp - .96) < Math.max(.04, b.ci95 * 1.6), 'buy ' + b.rtp);
});

// ---------------- AudioManager logic (fake context) ----------------
class FakeNode { constructor() { this.gain = { value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime: (v) => { this.gain.value = v; } }; this.frequency = { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }; this.Q = {}; this.detune = {}; } connect() { return this; } start() {} stop() {} }
class FakeCtx { constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'suspended'; this.destination = new FakeNode(); this.made = 0; }
  createGain() { this.made++; return new FakeNode(); } createOscillator() { this.made++; return new FakeNode(); } createBiquadFilter() { return new FakeNode(); } createDynamicsCompressor() { return new FakeNode(); }
  createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; } createBufferSource() { this.made++; return new FakeNode(); } async resume() { this.state = 'running'; } }
const mem = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }; };
await ok('Audio: win tiers by multiple of the bet; every event of every game makes sound; mute silences and is remembered', async () => {
  assert.deepEqual([0.5, 9.99, 10, 49, 50, 500].map(winTier), ['win', 'win', 'bigWin', 'bigWin', 'megaWin', 'megaWin']);
  for (const id of ['golden-book', 'blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'sweet-tumble']) {
    const st = mem(), a = new AudioManager(id, { ctx: new FakeCtx(), storage: st });
    assert.ok(await a.unlock());
    for (const ev of ['onSpinStart', 'onWildExpand', 'onSpecial', 'onScatter', 'onGambleWin', 'onGambleLose', 'onTumble', 'onSymbolPop', 'onBombLand', 'onExplosion', 'onFireworks', 'onHoldLock', 'onHoldRespin', 'onBonusEnd']) assert.ok(a[ev](), `${id} ${ev}`);
    for (let i = 0; i < 5; i++) assert.ok(a.onReelStop(i));
    const before = a.ctx.made; a.onWin(2); a.onWin(20); a.onWin(80); a.onBigWin(30); assert.ok(a.ctx.made > before);
    assert.deepEqual(a.log.slice(-4), ['win', 'bigWin', 'megaWin', 'bigWin']);
    a.setMuted(true); const m0 = a.ctx.made; assert.equal(a.onWin(80), false); assert.equal(a.ctx.made, m0); assert.equal(a.master.gain.value, 0);
    assert.ok(new AudioManager(id, { ctx: new FakeCtx(), storage: st }).muted, 'mute remembered'); a.toggleMute(); assert.equal(a.muted, false);
  }
});
await ok('Audio: background music schedules ahead, loops, and stops', async () => {
  const c = new FakeCtx(), a = new AudioManager('golden-book', { ctx: c, storage: mem() }); await a.unlock();
  a.startMusic(); const first = c.made; assert.ok(first > 20); assert.ok(a.musicOn); a.stopMusic(); assert.ok(!a.musicOn); assert.equal(a._timer, null);
});

// ---------------- Chrome: real Web Audio rendering + Gamble UI ----------------
const srv = spawn('node', ['tests/serve.mjs', new URL('../demo-app', import.meta.url).pathname, '8791'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 1200));
let pw; try { pw = await import('playwright-core'); } catch { console.log('SKIP browser checks (playwright-core not linked: ln -s /opt/npm-tools/node_modules tests/node_modules)'); }
if (pw) {
  const b = await pw.chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const p = await (await b.newContext({ viewport: { width: 390, height: 780 } })).newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto('http://localhost:8791/index.html'); await p.waitForTimeout(500);
  const rendered = await p.evaluate(async () => {
    const { AudioManager } = await import('/js/engine5/index.js');
    const RATE = 32000, wav = (buf) => { const d = buf.getChannelData(0), o = new DataView(new ArrayBuffer(44 + d.length * 2)); const w = (i, s) => [...s].forEach((c, k) => o.setUint8(i + k, c.charCodeAt(0)));
      w(0, 'RIFF'); o.setUint32(4, 36 + d.length * 2, true); w(8, 'WAVEfmt '); o.setUint32(16, 16, true); o.setUint16(20, 1, true); o.setUint16(22, 1, true); o.setUint32(24, RATE, true); o.setUint32(28, RATE * 2, true); o.setUint16(32, 2, true); o.setUint16(34, 16, true); w(36, 'data'); o.setUint32(40, d.length * 2, true);
      for (let i = 0; i < d.length; i++) o.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true);
      let s = ''; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
    const stat = b => { const d = b.getChannelData(0); let pk = 0, e = 0; for (const x of d) { const a = Math.abs(x); if (a > pk) pk = a; e += x * x; } return { peak: +pk.toFixed(3), rms: +Math.sqrt(e / d.length).toFixed(4) }; };
    const events = ['spinStart', 'reelStop', 'wildExpand', 'win', 'bigWin', 'megaWin', 'special', 'scatter', 'gambleWin', 'gambleLose', 'tumble', 'pop', 'bombLand', 'explosion', 'fireworks', 'holdLock', 'holdRespin', 'bonusEnd'];
    const out = {};
    for (const id of ['golden-book', 'blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'sweet-tumble']) {
      const per = {};
      for (const ev of events) {
        const ctx = new OfflineAudioContext(1, RATE * 5, RATE), a = new AudioManager(id, { ctx, storage: null }); a.play(ev, ev === 'win' ? 4 : 2, 0.05);
        per[ev] = stat(await ctx.startRendering());
      }
      // demo reel of the game: spin, stops, small win, big win, mega win, special, gamble
      const ctx = new OfflineAudioContext(1, RATE * 24, RATE), a = new AudioManager(id, { ctx, storage: null });
      let t = 0.2; a.play('spinStart', 0, t); [0, 1, 2, 3, 4].forEach(i => a.play('reelStop', i, t + 0.9 + i * 0.25));
      a.play('wildExpand', 0, 3); a.play('win', 3, 5); a.play('bigWin', 20, 7); a.play('megaWin', 80, 11.5); a.play('special', 0, 16);
      a.play('gambleWin', 0, 19.5); a.play('gambleLose', 0, 20.5); if (id === 'sweet-tumble') { a.play('pop', 0, 21.5); a.play('pop', 0, 21.7); a.play('bombLand', 0, 22); a.play('explosion', 0, 22.6); }
      if (id === 'crown-bell-link-40') { a.play('holdLock', 0, 21.5); a.play('holdRespin', 0, 22.3); a.play('bonusEnd', 0, 22.8); }
      const demo = await ctx.startRendering();
      const mctx = new OfflineAudioContext(1, RATE * 22, RATE), m = new AudioManager(id, { ctx: mctx, storage: null }); m.renderMusic(0.1, Math.ceil(20 / (240 / m.theme.music.bpm)));
      const mus = await mctx.startRendering();
      out[id] = { events: per, demo: wav(demo), music: wav(mus), demoStat: stat(demo), musicStat: stat(mus) };
    }
    return out;
  });
  await ok('Chrome Web Audio: every event of every game renders sound (not silent, not clipping)', () => {
    for (const [id, r] of Object.entries(rendered)) {
      for (const [ev, s] of Object.entries(r.events)) { assert.ok(s.rms > 0.001, `${id}/${ev} is silent (rms ${s.rms})`); assert.ok(s.peak <= 1.0, `${id}/${ev} clips (${s.peak})`); }
      assert.ok(r.musicStat.rms > 0.003, `${id} music silent`); assert.ok(r.demoStat.peak <= 1);
      fs.writeFileSync(`${OUT}/${id}-effects.wav`, Buffer.from(r.demo, 'base64')); fs.writeFileSync(`${OUT}/${id}-music.wav`, Buffer.from(r.music, 'base64'));
    }
  });
  await ok('Sounds differ between games and between win sizes (louder/longer for bigger wins)', () => {
    const ids = Object.keys(rendered);
    for (const ev of ['spinStart', 'win', 'bigWin', 'special', 'gambleWin']) { const sig = ids.map(i => rendered[i].events[ev].rms + ':' + rendered[i].events[ev].peak); assert.equal(new Set(sig).size, ids.length, ev + ' identical between games'); }
    for (const id of ids) { const e = rendered[id].events; assert.ok(e.megaWin.rms > e.win.rms * 0.8 || e.megaWin.peak >= e.win.peak, id); assert.notEqual(e.win.rms, e.bigWin.rms); assert.notEqual(e.bigWin.rms, e.megaWin.rms); }
  });
  await ok('Gamble UI: red/black picks flip the card, show the history of 5, collect pays once; no console errors', async () => {
    await p.evaluate(async () => {
      const { GambleModule, mountGambleUI, RNGService } = await import('/js/engine5/index.js');
      const rng = RNGService.seeded('ui'); window.__log = []; const m = GambleModule.start(4, { maxSteps: 50, maxAmount: 1e6 });
      document.body.innerHTML = '<div id="r" style="padding:20px;background:#1a1030;min-height:100vh"></div>';
      mountGambleUI(document.getElementById('r'), { module: m, audio: { onGambleWin: () => __log.push('win'), onGambleLose: () => __log.push('lose') }, pick: async c => m.play(c, rng), collect: async () => { const a = m.collect(); __log.push('collect:' + a); return a; } });
    });
    for (let i = 0; i < 6 && await p.locator('.gm [data-c="red"]').isEnabled(); i++) { await p.click('.gm [data-c="red"]'); await p.waitForTimeout(200); }
    const st = await p.evaluate(() => ({ hist: document.querySelectorAll('.gm .hist span').length, up: document.querySelector('.gm .card').classList.contains('up'), log: __log.slice(), msg: document.querySelector('.gm [data-m]').textContent }));
    assert.ok(st.hist >= 1 && st.hist <= 5); assert.ok(st.up); assert.ok(st.log.length >= 1);
    await p.screenshot({ path: `${OUT}/../gamble-ui.png` });
    if (await p.locator('.gm [data-take]').isEnabled()) await p.click('.gm [data-take]'); await p.waitForTimeout(300);
    const col = await p.evaluate(() => __log.filter(x => x.startsWith('collect')).length); assert.equal(col, 1);
    assert.deepEqual(errs, []);
  });
  await b.close();
}
srv.kill();
console.log(`\n${n} checks passed`);
