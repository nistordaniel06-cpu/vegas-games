// Calibration for v2 rules. node tools/calibrate-v2.mjs [simulated spins for the cross-check]
// Line and scatter returns are computed EXACTLY from the reel strips (each reel's window is
// independent), k is set so the base-game return equals TARGET_RTP, and a seeded simulation
// re-measures it with cent rounding at €1 and €0.20.
import fs from 'node:fs';
import { RULES, TARGET_RTP, playRound as play0, resolveRound, stripsOf } from '../js/v2/index.js';
// a full round as a player would finish it: carried state (Grape Escape) and random choices for picks
const carried = {};
function playRound(id, stake, rand, opts = {}) {
  let x = play0(id, stake, rand, { ...opts, state: carried[id] });
  if (x.nextState) carried[id] = x.nextState;
  while (x.done === false) {
    const closed = x.pending.kind === 'vault' ? [...Array(9).keys()].filter(i => !x.pending.revealed[i]) : [0, 1, 2];
    x = resolveRound(id, x, closed[Math.floor(rand() * closed.length)], { k: opts.k, rand });
  }
  return x;
}
import { bestOnLine, LINES } from '../js/v2/core.js';
const N = +process.argv[2] || 300000, ONLY = process.argv[3] ? process.argv[3].split(',') : null;
const prev = (await import('../js/v2/cal.js')).CAL;
function rng(seed) { let a = seed >>> 0 || 1, b = 0x9e3779b9; return () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; }; }

function exactLines(def) {
  const st = stripsOf(def), R = st.length;
  const dist = st.map(s => { const m = {}; s.forEach(x => m[x] = (m[x] || 0) + 1 / s.length); return Object.entries(m); });
  let ev = 0, hitAny = 0;
  for (let li = 0; li < def.lines; li++) {
    const rec = (r, syms, p) => {
      if (r === R) { const b = bestOnLine(def, syms, li); if (b) ev += p * b.mult; return; }
      for (const [s, q] of dist[r]) rec(r + 1, [...syms, s], p * q);
    };
    rec(0, [], 1);
  }
  return ev / def.lines;                   // multiple of stake (Σ lines × lineBet = stake)
}
function exactScatters(def) {
  const st = stripsOf(def), rows = def.board.rows;
  let ev = 0;
  for (const sc of def.scatters || []) {
    // per-reel distribution of scatter count in the visible window
    let conv = [1];
    for (const s of st) {
      const d = []; for (let i = 0; i < s.length; i++) { let c = 0; for (let k = 0; k < rows; k++) if (s[(i + k) % s.length] === sc.sym) c++; d[c] = (d[c] || 0) + 1 / s.length; }
      const next = []; conv.forEach((p, a) => d.forEach((q, b) => { if (q) next[a + b] = (next[a + b] || 0) + p * q; })); conv = next;
    }
    const top = Math.max(...Object.keys(sc.pays).map(Number));
    conv.forEach((p, n) => { const c = Math.min(n, top); if (sc.pays[c]) ev += p * sc.pays[c]; });
  }
  return ev;
}
const out = { ...prev };
for (const [id, def] of Object.entries(RULES)) {
  if (ONLY && !ONLY.includes(id)) continue;
  let base, method, kChoice = null;
  if (!def.replay) { base = exactLines(def) + exactScatters(def); method = 'exact'; }
  else {                                         // multi-step rounds: seeded simulation at k = 1
    const one = choice => { const r = rng(101); let paid = 0; const n = N * 8; for (let i = 0; i < n; i++) paid += playRound(id, 100, r, { k: 1, choice }).total; return paid / (100 * n); };
    if (def.choices) { kChoice = {}; for (const c of def.choices) kChoice[c] = +(TARGET_RTP / one(c)).toFixed(5); base = TARGET_RTP / kChoice[1]; }
    else base = one();
    method = `simulated (${N * 8} rounds${def.choices ? ' per reel pair' : ''})`;
  }
  const k = +(TARGET_RTP / base).toFixed(5);
  const sim = (stake, n, seed) => { const r = rng(seed); let paid = 0, hits = 0, feats = 0, fpaid = 0; for (let i = 0; i < n; i++) { const x = playRound(id, stake, r, { k: kChoice ? kChoice[1] : k, choice: kChoice ? 1 : undefined }); paid += x.total; if (x.total > 0) hits++; if (def.gfs ? x.steps.some(s => s.type === 'feature') : x.feature) { feats++; fpaid += x.total; } } return { rtp: paid / (stake * n), hit: hits / n, feat: feats / n, featShare: paid ? fpaid / paid : 0 }; };
  const a = sim(1, N, 11), b = sim(0.2, N, 13);
  out[id] = { k, ...(kChoice ? { kChoice } : {}), method, targetRtp: TARGET_RTP, simRtp: +a.rtp.toFixed(4), simRtpMinStake: +b.rtp.toFixed(4), hitRate: +a.hit.toFixed(4), ...(a.feat ? { featureEvery: Math.round(1 / a.feat), featureShareOfReturn: +a.featShare.toFixed(3) } : {}), simSpins: N };
  if (def.fs || def.gfs || def.fsx || def.wheel) {                       // the same slot with its bonus feature switched off in the admin: own pay factor, same target return
    const r = rng(202); let paid = 0; const n = N * 8;
    for (let i = 0; i < n; i++) paid += playRound(id, 100, r, { k: 1, noFeature: true }).total;
    out[id].kOff = +(TARGET_RTP / (paid / (100 * n))).toFixed(5);
  }
  if (def.ante) {                                 // r34 Ante Bet: the player pays cost x stake; the pay factor makes the return on THAT price equal the target
    const r = rng(303); let paid = 0; const n = N * 8;
    for (let i = 0; i < n; i++) paid += playRound(id, 100, r, { k: 1, ante: true }).total;
    out[id].kAnte = +(TARGET_RTP * def.ante.cost / (paid / (100 * n))).toFixed(5);
    const r2 = rng(404); let p2 = 0, h2 = 0, f2 = 0; for (let i = 0; i < N; i++) { const x = playRound(id, 1, r2, { k: out[id].kAnte, ante: true }); p2 += x.total; if (x.total > 0) h2++; if (x.steps.some(t => t.type === 'feature' || t.type === 'hold')) f2++; }
    out[id].anteRtp = +(p2 / (N * def.ante.cost)).toFixed(4); out[id].anteFeatureEvery = f2 ? Math.round(N / f2) : null;
  }
  console.log(id, out[id]);
}
fs.writeFileSync(new URL('../js/v2/cal.js', import.meta.url), '// Generated by tools/calibrate-v2.mjs: k = pay factor from the exact return; sim* = seeded simulation with cent rounding.\nexport const CAL = ' + JSON.stringify(out, null, 1) + ';\n');
