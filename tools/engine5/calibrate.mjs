// Calibrates the weights of an engine5 game so its measured return matches the target (default 96%).
// Usage: node tools/engine5/calibrate.mjs <game|all> [rounds=150000] [--write]
// One knob per game (the symbols listed in KNOB): their weights are scaled by a factor found by bisection on a
// deterministic seeded simulation, so the result is reproducible. With --write the math file is rewritten with
// the new weights and the measured return (admin-only data, never shown to players).
import fs from 'node:fs';
import { createEvaluator, simulate, GAME_IDS } from '../../demo-app/js/engine5/index.js';

const DIR = new URL('../../demo-app/js/engine5/math/', import.meta.url);
const KNOB = {
  'golden-book': ['book', 'explorer', 'pharaoh', 'scarab', 'ankh'],
  'blazing-fruits': ['plum', 'grape', 'watermelon', 'seven', 'star'],
  'regal-crown': ['crown'],
  'crown-bell-link-40': ['bellcoin'],
  'sweet-tumble': ['blue', 'green', 'purple', 'heart', 'lollipop']
};
const round = v => Math.round(v * 100) / 100;
const scaleW = (w, syms, k) => Array.isArray(w) ? w.map(x => scaleW(x, syms, k)) : Object.fromEntries(Object.entries(w).map(([s, n]) => [s, syms.includes(s) ? round(n * k) : n]));
const withK = (def, k) => ({ ...def, weights: Object.fromEntries(Object.entries(def.weights).map(([m, w]) => [m, scaleW(w, KNOB[def.id], k)])) });
const measure = (def, rounds) => { const g = createEvaluator(def); return simulate(rng => g.play(rng, 1).total, rounds, def.id + ':cal'); };
const fmt = d => JSON.stringify(d, null, 1).replace(/\{\s+("[\w.]+": [\d.]+,?\s*)+\}/g, s => s.replace(/\s*\n\s*/g, ' '));

const [which = 'all', rn = '150000'] = process.argv.slice(2).filter(a => !a.startsWith('--')), write = process.argv.includes('--write'), rounds = Number(rn);
for (const id of which === 'all' ? GAME_IDS : [which]) {
  const def = JSON.parse(fs.readFileSync(new URL(id + '.json', DIR), 'utf8')), target = def.rtp.target;
  let lo = 0.05, hi = 3, best = null;
  for (let i = 0; i < 14; i++) {
    const k = Math.sqrt(lo * hi), r = measure(withK(def, k), rounds);
    best = { k, r };
    if (Math.abs(r.rtp - target) < 0.004) break;
    if (r.rtp > target) hi = k; else lo = k;           // more weight on the valuable symbols = higher return
  }
  console.log(id.padEnd(20), 'knob', best.k.toFixed(3), 'rtp', best.r.rtp.toFixed(4), '±' + best.r.ci95.toFixed(4), 'hit', best.r.hitRate.toFixed(3), 'max', best.r.max);
  if (write) {
    const out = withK(def, best.k); out.rtp = { ...def.rtp, scale: 1, measured: Number(best.r.rtp.toFixed(4)), simRounds: rounds };
    fs.writeFileSync(new URL(id + '.json', DIR), fmt(out) + '\n');
  }
}
