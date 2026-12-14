// r33: large simulation of slots with a bonus feature (bonus.js), same playRound as the browser and the server.
//   node tools/sim-mech.mjs [rounds=10000000] [id,id,...]
// Writes docs/sim/<id>.json (admin-only material: never shown to players) and prints one line per game.
// Mode "on" = bonus switched on (normal), mode "off" = switched off in the admin (kOff). Two worker threads.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ROUNDS = +process.argv[2] || 10_000_000, ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const THREADS = 2;

if (!isMainThread) {
  const { RULES, playRound: play0, resolveRound, kOf } = await import('../demo-app/js/v2/index.js');
  const { id, n, seed, off } = workerData, def = RULES[id], k = kOf(def, undefined, off);
  let a = seed >>> 0 || 1, b = 0x9e3779b9;                      // xorshift-style generator, one stream per worker
  const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
  // a full round as a player finishes it: carried state (Grape Escape) and random choices for picks (chest / vault), the same as tools/calibrate-v2.mjs
  let carried = null;
  const playRound = (gid, stake, rnd, o) => {
    let x = play0(gid, stake, rnd, { ...o, state: carried });
    if (x.nextState) carried = x.nextState;
    while (x.done === false) { const closed = x.pending.kind === 'vault' ? [...Array(9).keys()].filter(i => !x.pending.revealed[i]) : [0, 1, 2]; x = resolveRound(gid, x, closed[Math.floor(rnd() * closed.length)], { k: o.k, rand: rnd }); }
    return x;
  };
  const stake = 1, caps = [0, 1, 2, 5, 10, 20, 50, 100, 500, 1000, 5000];
  const dist = new Array(caps.length).fill(0);
  let paid = 0, paid2 = 0, hits = 0, feats = 0, fpaid = 0, fspins = 0, max = 0, maxSpins = 0, capHits = 0;
  for (let i = 0; i < n; i++) {
    const r = playRound(id, stake, rand, { k, noFeature: off });
    const t = r.total; paid += t; paid2 += t * t; if (t > 0) hits++; if (t > max) max = t;
    let j = 0; while (j < caps.length - 1 && t >= caps[j + 1] && caps[j + 1] > 0) j++; dist[j]++;
    const fi = r.steps.findIndex(s => s.type === 'feature' || s.type === 'hold');             // free spins started: from the first 'feature' step on
    if (fi >= 0) { const nfs = r.steps.filter(s => s.type === 'feature' || s.type === 'hold').length; feats++; fpaid += r.steps.slice(fi).reduce((a, s) => a + s.total, 0); fspins += nfs; maxSpins = Math.max(maxSpins, nfs); if (r.steps.some(s => s.capped)) capHits++; }
    else if (r.steps[0].wheel) { feats++; fpaid += r.steps[0].wheel.amount; }   // r34: Bonus Wheel (counted as the feature of those slots)
  }
  parentPort.postMessage({ n, paid, paid2, hits, feats, fpaid, fspins, max, maxSpins, capHits, dist });
} else {
  const { RULES } = await import('../demo-app/js/v2/index.js');
  const run = (id, off, seed0) => Promise.all([...Array(THREADS)].map((_, t) => new Promise((ok, no) => {
    const w = new Worker(fileURLToPath(import.meta.url), { argv: [String(ROUNDS)], workerData: { id, n: Math.ceil(ROUNDS / THREADS), seed: seed0 + t * 7919, off } });
    w.on('message', ok); w.on('error', no);
  })));
  const sum = (rs, key) => rs.reduce((a, r) => a + r[key], 0);
  fs.mkdirSync(new URL('../docs/sim/', import.meta.url), { recursive: true });
  for (const id of Object.keys(RULES).filter(i => (RULES[i].fs || RULES[i].gfs || RULES[i].fsx || RULES[i].wheel) && (!ONLY || ONLY.includes(i)))) {
    const out = { id, rounds: 0, generated: new Date().toISOString().slice(0, 10), note: 'admin-only: observed return of the bonus feature; players never see it' };
    for (const [mode, off] of [['on', false], ['off', true]]) {
      const rs = await run(id, off, mode === 'on' ? 1001 : 2002), n = sum(rs, 'n'), paid = sum(rs, 'paid'), paid2 = sum(rs, 'paid2');
      const mean = paid / n, sd = Math.sqrt(Math.max(0, paid2 / n - mean * mean)), feats = sum(rs, 'feats');
      out.rounds = n;
      out[mode] = {
        rtp: +mean.toFixed(5), rtpStdErr: +(sd / Math.sqrt(n)).toFixed(5), hitRate: +(sum(rs, 'hits') / n).toFixed(4), stdDev: +sd.toFixed(2),
        volatility: sd < 4 ? 'low' : sd < 8 ? 'medium' : sd < 14 ? 'high' : 'very high',
        maxWinX: +Math.max(...rs.map(r => r.max)).toFixed(1),
        ...(mode === 'on' ? { featureEvery: feats ? Math.round(n / feats) : null, featureShareOfReturn: +(sum(rs, 'fpaid') / paid).toFixed(3), avgFreeSpins: feats ? +(sum(rs, 'fspins') / feats).toFixed(2) : 0, longestFeature: Math.max(...rs.map(r => r.maxSpins)), capped: sum(rs, 'capHits') } : {}),
        histogramX: { labels: ['0', '<1', '1-2', '2-5', '5-10', '10-20', '20-50', '50-100', '100-500', '500-1000', '1000+'], counts: [...Array(11)].map((_, j) => sum(rs, 'dist') ? 0 : 0) }
      };
      out[mode].histogramX.counts = [...Array(11)].map((_, j) => rs.reduce((a, r) => a + r.dist[j], 0));
    }
    fs.writeFileSync(new URL(`../docs/sim/${id}.json`, import.meta.url), JSON.stringify(out, null, 1) + '\n');
    console.log(id.padEnd(16), `${out.rounds} rounds`, 'RTP on', out.on.rtp, '±' + out.on.rtpStdErr, 'off', out.off.rtp, 'hit', out.on.hitRate, 'bonus 1/' + out.on.featureEvery, 'avg FS', out.on.avgFreeSpins, 'max x', out.on.maxWinX, out.on.volatility);
  }
}
