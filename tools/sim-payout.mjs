// r36.6: checks that the admin payout factor really changes what every slot pays. Same server path as /api/play
// (playRound with k = calibrated k × pct/100), the same random stream for each factor, bonuses played to the end.
//   node tools/sim-payout.mjs [rounds=100000] [stake=0.2]   → docs/sim/payout-factor.json (admin-only)
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs'; import { fileURLToPath } from 'node:url';
const N = +process.argv[2] || 100000, STAKE = +process.argv[3] || 0.2, PCTS = [50, 100, 120];
if (!isMainThread) {
  const { RULES, playRound: play0, resolveRound, kOf } = await import('../demo-app/js/v2/index.js');
  const { ids, n, stake } = workerData, out = {};
  for (const id of ids) {
    const def = RULES[id]; out[id] = {};
    for (const pct of PCTS) {
      let a = 12345, b = 0x9e3779b9; const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
      const k = kOf(def, def.choices ? 1 : undefined) * pct / 100; let carried = null, paid = 0, hits = 0;
      for (let i = 0; i < n; i++) {
        let x = play0(id, stake, rand, { k, choice: def.choices ? 1 : undefined, state: carried, paid: true }); if (x.nextState) carried = x.nextState;
        while (x.done === false) { const closed = x.pending.kind === 'vault' ? [...Array(9).keys()].filter(j => !x.pending.revealed[j]) : [0, 1, 2]; x = resolveRound(id, x, closed[Math.floor(rand() * closed.length)], { k, rand }); }
        paid += x.total; if (x.total > 0) hits++;
      }
      out[id][pct] = { rtp: +(paid / (n * stake) * 100).toFixed(2), hit: +(hits / n * 100).toFixed(1) };
    }
  }
  parentPort.postMessage(out);
} else {
  const { RULES } = await import('../demo-app/js/v2/index.js'); const ids = Object.keys(RULES);
  const parts = [ids.filter((_, i) => i % 2 === 0), ids.filter((_, i) => i % 2 === 1)];
  const rs = await Promise.all(parts.map(p => new Promise((ok, no) => { const w = new Worker(fileURLToPath(import.meta.url), { argv: process.argv.slice(2), workerData: { ids: p, n: N, stake: STAKE } }); w.on('message', ok); w.on('error', no); })));
  const all = Object.assign({}, ...rs);
  for (const id of ids) { const r = all[id]; console.log(id.padEnd(20), PCTS.map(p => `${p}%: ${String(r[p].rtp).padStart(6)}%`).join('   '), '  ratio 50/100', (r[50].rtp / r[100].rtp).toFixed(3), '120/100', (r[120].rtp / r[100].rtp).toFixed(3)); }
  fs.writeFileSync(new URL('../docs/sim/payout-factor.json', import.meta.url), JSON.stringify({ note: 'admin-only: return at payout factor 50/100/120 %', rounds: N, stake: STAKE, generated: new Date().toISOString().slice(0, 10), games: all }, null, 1) + '\n');
}
