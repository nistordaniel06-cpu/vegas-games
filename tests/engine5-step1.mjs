// Step 1 checks for engine5: RNGService, the three evaluators, math files, asset manifest. No browser needed.
//   node tests/engine5-step1.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { RNGService, simulate, verifySeed, rtpScale, probabilities, PaylineEvaluator, StandardLineEvaluator, ClusterScatterEvaluator, HoldAndSpinEvaluator, GAME_IDS, loadMath, createEvaluator } from '../demo-app/js/engine5/index.js';
import { loadManifest, resolveSymbol, resolveBanner, checkManifest } from '../demo-app/js/engine5/assets.js';

let n = 0; const ok = (name, fn) => Promise.resolve().then(fn).then(() => { n++; console.log('ok  ', name); }, e => { console.error('FAIL', name, '\n', e.message); process.exitCode = 1; });
const defs = {}; for (const id of GAME_IDS) defs[id] = await loadMath(id);

await ok('RNG: same seed + nonce gives the same stream, another nonce differs', () => {
  const a = RNGService.seeded('s', 1), b = RNGService.seeded('s', 1), c = RNGService.seeded('s', 2);
  const xa = Array.from({ length: 20 }, () => a.next()), xb = Array.from({ length: 20 }, () => b.next()), xc = Array.from({ length: 20 }, () => c.next());
  assert.deepEqual(xa, xb); assert.notDeepEqual(xa, xc); assert.ok(verifySeed('s', 1, xa)); assert.ok(!verifySeed('s', 2, xa));
});
await ok('RNG: int() is uniform (seeded and secure), pick() follows the weights', () => {
  for (const rng of [RNGService.seeded('u'), new RNGService()]) {
    const c = Array(7).fill(0); for (let i = 0; i < 70000; i++) c[rng.int(7)]++;
    c.forEach(x => assert.ok(Math.abs(x - 10000) < 400, `bucket ${x}`));
    const w = { a: 1, b: 3, c: 6 }, k = { a: 0, b: 0, c: 0 }; for (let i = 0; i < 100000; i++) k[rng.pick(w)]++;
    assert.ok(Math.abs(k.a / 1e5 - .1) < .01 && Math.abs(k.b / 1e5 - .3) < .01 && Math.abs(k.c / 1e5 - .6) < .01);
  }
});
await ok('RNG: bad input is rejected; rtpScale and probabilities', () => {
  assert.throws(() => new RNGService().int(0)); assert.throws(() => new RNGService().pick({ a: 0 }));
  assert.equal(rtpScale(0.8, 0.96), 1.2); assert.deepEqual(probabilities({ a: 1, b: 3 }), { a: .25, b: .75 });
});
await ok('PaylineEvaluator is abstract; unknown evaluator is rejected', () => {
  assert.throws(() => new PaylineEvaluator(defs['golden-book']));
  assert.throws(() => createEvaluator({ ...defs['golden-book'], evaluator: 'nope' }));
});

// ---- StandardLineEvaluator on crafted screens (grid[reel][row]) ----
const std = id => new StandardLineEvaluator(defs[id]);
await ok('Standard: 3 of a kind pays the line bet x multiple; payline 0 is the middle row', () => {
  const g = std('blazing-fruits'), s = 'lemon', x = 'cherry';
  const grid = [[x, s, x], [x, s, x], [x, s, x], [x, 'plum', x], [x, 'grape', x]];
  const r = g.evaluate(grid, 10);                       // 5 lines, bet 10 -> line bet 2
  const w = r.wins.find(w => w.line === 0);
  assert.equal(w.sym, 'lemon'); assert.equal(w.count, 3); assert.equal(w.amount, 2 * 5 * g.scale);
  assert.ok(r.wins.some(w => w.line === 1 && w.sym === 'cherry'));  // top row: cherries x5
});
await ok('Standard: wild substitutes, never for the scatter, and scatter pays x total bet anywhere', () => {
  const g = std('regal-crown');
  const grid = [['apple', 'apple', 'apple'], ['crown', 'apple', 'plum'], ['apple', 'apple', 'plum'], ['plum', 'plum', 'plum'], ['plum', 'plum', 'plum']];
  const w = g.evaluate(grid, 5).wins.find(x => x.line === 0);
  assert.equal(w.count, 3); assert.equal(w.sym, 'apple');
  const sc = [['clover', 'plum', 'plum'], ['plum', 'clover', 'plum'], ['plum', 'plum', 'clover'], ['apple', 'apple', 'apple'], ['grape', 'grape', 'grape']];
  const r = g.evaluate(sc, 5).wins.find(x => x.kind === 'scatter');
  assert.equal(r.count, 3); assert.equal(r.amount, 5 * 2 * g.scale);
});
await ok('Standard: expanding wild fills its reel only when that pays more', () => {
  const g = std('regal-crown'), P = 'plum', A = 'apple';
  const grid = [[A, A, P], [P, 'crown', P], [A, A, P], [A, A, P], [P, P, P]];
  const e = g.expandWilds(grid, 5); assert.deepEqual(e.expanded, [1]); assert.deepEqual(e.grid[1], ['crown', 'crown', 'crown']);
  const none = [['grape', 'seven', 'bell'], ['crown', 'bell', 'seven'], ['clover', 'bell', 'seven'], ['grape', 'bell', 'seven'], ['plum', 'bell', 'grape']];
  const x = g.expandWilds(none, 5), pay = gr => g.evaluateLines(gr, 5).reduce((a, w) => a + w.amount, 0);
  assert.ok(x.expanded.length ? pay(x.grid) > pay(none) : x.grid === none);
});
await ok('Standard: golden-book free spins - special symbol pays by reels that hold it, anywhere', () => {
  const g = std('golden-book'), top = ['explorer', 'ten', 'ten'];
  const grid = [top, ['J', 'explorer', 'J'], ['Q', 'Q', 'explorer'], ['K', 'K', 'A'], ['A', 'K', 'J']];
  const w = g.evaluateSpecial(grid, 10, 'explorer'); assert.equal(w.length, 1); assert.equal(w[0].count, 3); assert.equal(w[0].amount, 10 * 100 * g.scale);
  assert.ok(g.evaluate(grid, 10, { special: 'explorer' }).wins.every(x => x.sym !== 'explorer' || x.kind === 'special'));
});
await ok('Standard: a round is consistent (total = sum of steps, free spins decided on the server, wins are whole cents)', () => {
  for (const id of ['golden-book', 'blazing-fruits', 'regal-crown']) {
    const g = std(id), rng = RNGService.seeded('round-' + id);
    for (let i = 0; i < 4000; i++) {
      const r = g.play(rng, 2), t = Math.round(r.steps.reduce((a, s) => a + s.total, 0) * 100) / 100;
      assert.equal(r.total, t); assert.ok(r.steps.every(s => s.grid.length === 5 && s.grid.every(c => c.length === 3)));
      assert.ok(r.steps.every(s => s.wins.every(w => Math.round(w.amount * 100) === w.amount * 100 || Math.abs(Math.round(w.amount * 100) - w.amount * 100) < 1e-6)));
      if (r.freeSpins.awarded) { assert.equal(id, 'golden-book'); assert.ok(r.freeSpins.special); assert.ok(r.steps.length >= 11); }
    }
  }
});

// ---- ClusterScatterEvaluator ----
const cl = new ClusterScatterEvaluator(defs['sweet-tumble']);
await ok('Cluster: 8+ anywhere pays by tier x total bet; 7 pays nothing', () => {
  const fill = s => Array.from({ length: 6 }, () => Array(5).fill(s));
  const g = fill('banana'); let c = 0;
  for (let r = 0; r < 6; r++) for (let k = 0; k < 5; k++) { const sym = ['grape', 'plum', 'apple'][(r + k) % 3]; if (c < 8 && (r + k) % 2 === 0) { g[r][k] = 'heart'; c++; } else g[r][k] = sym; }
  const a = cl.evaluate(g, 10); const h = a.wins.find(w => w.sym === 'heart'); assert.equal(h.count, 8); assert.equal(h.amount, 100 * cl.scale);
  g[0][0] = 'grape'; const s7 = cl.evaluate(g, 10); assert.ok(!s7.wins.some(w => w.sym === 'heart'));
});
await ok('Cluster: scatter pays 4/5/6 x bet and 3 pays nothing', () => {
  const g = Array.from({ length: 6 }, () => Array(5).fill('banana'));
  const put = n => { const x = g.map(c => [...c]); for (let i = 0; i < n; i++) x[i][0] = 'lollipop'; return cl.evaluateScatter(x, 2); };
  assert.equal(put(3).amount, 0); assert.equal(put(4).amount, 6); assert.equal(put(5).amount, 10); assert.equal(put(6).amount, 200);
});
await ok('Cluster: tumble loop ends on a screen without wins; bombs only in free spins; bomb sum multiplies a win', () => {
  const rng = RNGService.seeded('tumble'); let withBombWin = 0, tumbles = 0;
  for (let i = 0; i < 6000; i++) {
    for (const mode of ['base', 'free']) {
      const q = cl.sequence(rng, 1, mode), last = q.steps[q.steps.length - 1];
      assert.equal(last.wins.length, 0); assert.ok(q.steps.length <= 62);
      assert.ok(q.steps.every(s => s.grid.length === 6 && s.grid.every(c => c.length === 5)));
      if (q.steps.length > 1) tumbles++;
      if (mode === 'base') { assert.equal(q.bombSum, 0); assert.ok(q.steps.every(s => s.bombs.length === 0)); }
      else {
        assert.equal(q.bombSum, last.bombs.reduce((a, b) => a + b.value, 0));
        assert.ok(last.bombs.every(b => [2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 50, 100].includes(b.value)));
        if (q.raw > 0 && q.bombSum > 0) { withBombWin++; assert.equal(q.total, Math.round((q.raw * q.bombSum + q.scatter.amount) * 100) / 100); assert.equal(q.multiplier, q.bombSum); }
        if (q.raw === 0) assert.equal(q.multiplier, 1);
      }
      assert.equal(q.steps.reduce((a, s) => a + s.total, 0).toFixed(2), q.raw.toFixed(2));
    }
  }
  assert.ok(tumbles > 100, 'tumbles happen'); assert.ok(withBombWin > 5, 'bomb multipliers happen');
});
await ok('Cluster: refills never contain scatters; removed cells are exactly the winning cells', () => {
  const rng = RNGService.seeded('refill');
  for (let i = 0; i < 3000; i++) {
    const q = cl.sequence(rng, 1, 'base');
    q.steps.slice(1).forEach(s => assert.equal(s.grid.flat().filter(x => x === 'lollipop').length <= q.scatter.count, true));
    q.steps.forEach(s => { if (s.removed) assert.equal(s.removed.length, new Set(s.wins.flatMap(w => w.cells.map(String))).size); });
  }
});

// ---- HoldAndSpinEvaluator ----
const hs = new HoldAndSpinEvaluator(defs['crown-bell-link-40']);
await ok('Hold: below the trigger (5 Bell Coins) there is no bonus; the bonus locks, resets respins on a new symbol and ends', () => {
  const rng = RNGService.seeded('hold'); let bonuses = 0;
  for (let i = 0; i < 20000; i++) {
    const r = hs.play(rng, 1), spin = r.steps[0], b = r.steps[1]?.bonus, cnt = hs.bonusCells(spin.grid).length;
    assert.equal(!!b, cnt >= 5);
    if (b) {
      bonuses++; assert.ok(b.locked.length >= cnt && b.locked.length <= 15); assert.equal(b.full, b.locked.length === 15);
      assert.ok(new Set(b.locked.map(l => l.cell.join())).size === b.locked.length);
      assert.ok(b.log.length >= 1 || b.full); assert.ok(b.log.every(l => l.left >= 0 && l.left <= 3));
      assert.ok(b.mult >= 1 && b.mult <= 10); assert.ok(b.total >= 0);
      const last = b.log[b.log.length - 1]; if (last && !b.full) assert.equal(last.left, 0);
    }
  }
  assert.ok(bonuses > 30, 'bonus happens: ' + bonuses);
});

// ---- math files & manifest ----
await ok('Math files: weights, paytables and scatter/wild ids all use declared symbols; weights positive', () => {
  for (const [id, d] of Object.entries(defs)) {
    const sy = Object.keys(d.symbols);
    const ws = Object.values(d.weights).flat();
    for (const w of ws) for (const [s, v] of Object.entries(w)) { assert.ok(sy.includes(s), `${id}: weight symbol ${s}`); assert.ok(v > 0, `${id}: weight ${s}`); }
    for (const s of Object.keys(d.paytable)) assert.ok(sy.includes(s), `${id}: pay symbol ${s}`);
    for (const k of ['wild', 'scatter']) if (d[k]) assert.ok(sy.includes(d[k].sym), `${id}: ${k}`);
    for (const x of d.scatters || []) assert.ok(sy.includes(x.sym), `${id}: scatter ${x.sym}`);   // r36.10: two scatters
    if (d.hold) assert.ok(sy.includes(d.hold.sym));
    if (d.bomb) assert.ok(sy.includes(d.bomb.sym));
    assert.equal(d.rtp.target, /^(burning|shining)-/.test(id) ? 0.955 : 0.96);   // r36.24: the whole Burning Vegas family   // r36.10: the owner chose 95.5 % for the new slot
  }
});
await ok('RTP (indicative, 150k rounds): line games land within 5 points of 96% (sweet-tumble is calibrated in step 2)', () => {
  for (const id of ['blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'golden-book']) {
    const g = createEvaluator(defs[id]), r = simulate(rng => g.play(rng, 1).total, 150000, 'chk-' + id);
    const tol = Math.max(0.05, r.ci95 * 1.5);
    assert.ok(Math.abs(r.rtp - 0.96) < tol, `${id}: ${r.rtp.toFixed(3)} ± ${r.ci95.toFixed(3)}`);
  }
});
await ok('Manifest: every symbol of every game resolves to a file; missing art resolves to a placeholder, never to nothing', async () => {
  const m = await loadManifest();
  const problems = checkManifest(m, Object.values(defs).filter(d => m.games[d.id]), p => fs.existsSync(new URL('../demo-app' + p, import.meta.url)));
  assert.deepEqual(problems, []);
  // r36.10: Burning Hot Vegas keeps its own art in assets/slots (slots manifest): every symbol has a file
  const sm = JSON.parse(fs.readFileSync(new URL('../demo-app/assets/slots/manifest.json', import.meta.url), 'utf8'));
  for (const s of Object.keys(defs['burning-hot-vegas'].symbols)) { const f = `assets/slots/burning-hot-vegas/symbols/${s}.webp`; assert.ok(sm.files.includes(f) && fs.existsSync(new URL('../demo-app/' + f, import.meta.url)), f); }
  const miss = resolveSymbol(m, 'sweet-tumble', 'does-not-exist'); assert.equal(miss.key, 'missing'); assert.ok(miss.placeholder && miss.missing);
  const ankh = resolveSymbol(m, 'golden-book', 'ankh'); assert.ok(!ankh.placeholder && !ankh.missing); assert.ok(!resolveSymbol(m, 'golden-book', 'A').placeholder); assert.ok(!resolveSymbol(m, 'blazing-fruits', 'star').placeholder);
  assert.ok(!resolveSymbol(m, 'sweet-tumble', 'heart').placeholder);
  assert.equal(resolveBanner(m, 'nope').key, 'banner-gold'); assert.equal(resolveBanner(m, 'sweet-tumble').key, 'banner-candy');
});
console.log(`\n${n} checks passed`);
