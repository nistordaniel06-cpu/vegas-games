// r36.7: more scatters give more free spins on Golden Book, Desert Scroll, Big Catch Reels, Midnight Diamonds and
// Sweet Tumble. This re-calibrates their pay factor k (and kAnte where the slot has Ante Bet) so the return stays at
// the target; the switched-off feature (kOff) and the Sweet Tumble Buy Bonus (kBuy = 1) keep the original game.
//   node tools/calibrate-r367.mjs [rounds=8000000] [id,id]   → writes demo-app/js/v2/cal.js (admin-only material)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const N = +process.argv[2] || 8_000_000, ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const IDS = ['golden-book', 'desert-scroll', 'big-catch-reels', 'midnight-diamonds', 'sweet-tumble'];
if (!isMainThread) {
  const { playRound, RULES } = await import('../demo-app/js/v2/index.js');
  const { id, n, seed, k, ante } = workerData; const def = RULES[id];
  let a = seed >>> 0 || 1, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
  let paid = 0, paid2 = 0, feats = 0;
  for (let i = 0; i < n; i++) { const r = playRound(id, 1, rand, { k, ante, paid: true }); paid += r.total; paid2 += r.total * r.total; if (r.steps.some(s => s.type === 'feature')) feats++; }
  parentPort.postMessage({ n, paid, paid2, feats });
} else {
  const { RULES } = await import('../demo-app/js/v2/index.js');
  const calP = new URL('../demo-app/js/v2/cal.js', import.meta.url), txt = fs.readFileSync(calP, 'utf8');
  const CAL = (await import(calP.href + '?x=' + Date.now())).CAL;
  let seedN = 1;
  const run = (id, k, ante) => Promise.all([0, 1].map(t => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { argv: process.argv.slice(2), workerData: { id, n: Math.ceil(N / 2), seed: 7919 * (seedN++) + t * 104729, k, ante } }); w.on('message', ok); w.on('error', no); })))
    .then(rs => { const n = rs.reduce((x, r) => x + r.n, 0), p = rs.reduce((x, r) => x + r.paid, 0), p2 = rs.reduce((x, r) => x + r.paid2, 0), cost = ante ? RULES[id].ante.cost : 1, m = p / n; return { rtp: m / cost, se: Math.sqrt(Math.max(0, p2 / n - m * m) / n) / cost, every: Math.round(n / rs.reduce((x, r) => x + r.feats, 0)) }; });
  for (const id of IDS.filter(i => !ONLY || ONLY.includes(i))) {
    const c = CAL[id] || {}, target = id === 'golden-book' ? (c.targetRtp ?? 0.9531) : id === 'sweet-tumble' ? 0.956 : (c.targetRtp ?? 0.955);
    const k0 = c.k ?? 1, m0 = await run(id, k0, false), k1 = +(k0 * target / m0.rtp).toFixed(5), m1 = await run(id, k1, false);
    const e = { ...c, k: k1, method: `simulated (${N} rounds, r36.7 more spins for more scatters)`, targetRtp: target, simRtp: +m1.rtp.toFixed(4), simRtpStdErr: +m1.se.toFixed(4), featureEvery: m1.every };
    let line = `${id.padEnd(18)} k ${k0} → ${k1}  rtp before ${(m0.rtp * 100).toFixed(2)}% → ${(m1.rtp * 100).toFixed(2)}% ±${(m1.se * 100).toFixed(2)}`;
    if (RULES[id].ante && c.kAnte) { const a0 = await run(id, c.kAnte, true), ka = +(c.kAnte * target / a0.rtp).toFixed(5), a1 = await run(id, ka, true); Object.assign(e, { kAnte: ka, anteRtp: +a1.rtp.toFixed(4) }); line += `  ante k ${c.kAnte} → ${ka}  ${(a0.rtp * 100).toFixed(2)}% → ${(a1.rtp * 100).toFixed(2)}%`; }
    if (id === 'sweet-tumble') e.kBuy = 1;        // the Buy Bonus keeps its 10 spins and its original pay
    CAL[id] = e; console.log(line);
    fs.writeFileSync(calP, txt.split('export const CAL')[0] + 'export const CAL = ' + JSON.stringify(CAL, null, 1) + ';\n');
  }
}
