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
  'burning-hot-vegas': ['seven', 'grape', 'watermelon'],
  'burning-vegas-20': ['seven', 'grape', 'watermelon'], 'burning-vegas-40': ['seven', 'grape', 'watermelon'], 'burning-vegas-100': ['seven', 'grape', 'watermelon'],
  'shining-vegas-10': ['crown'],
  'vegas-golden-bells-40': ['goldbell'], 'vegas-golden-bells-20': ['goldbell'], 'vegas-golden-bells-100': ['goldbell'], 'vegas-golden-clover-40': ['goldclover'],
};
// Sweet Tumble has two stages: (1) the Buy Bonus return is set with the valuable symbols of the free-spin weights,
// (2) the overall return is set with the scatter weight of the base game (how often free spins arrive).
const STAGES = {
  'sweet-tumble': [
    { mode: 'buy', set: 'free', syms: ['blue', 'green', 'purple', 'heart'], range: [0.5, 14], label: 'buy bonus' },
    { mode: 'normal', set: 'base', syms: ['lollipop'], range: [0.3, 5], label: 'normal play' }
  ]
};
const round = v => Math.round(v * 100) / 100;
const scaleW = (w, syms, k) => Array.isArray(w) ? w.map(x => scaleW(x, syms, k)) : Object.fromEntries(Object.entries(w).map(([s, n]) => [s, syms.includes(s) ? round(n * k) : n]));
const withK = (def, k, st) => st ? { ...def, weights: { ...def.weights, [st.set]: scaleW(def.weights[st.set], st.syms, k) } }
  : { ...def, weights: Object.fromEntries(Object.entries(def.weights).map(([m, w]) => [m, scaleW(w, KNOB[def.id], k)])) };
const measure = (def, rounds, st) => {
  const g = createEvaluator(def);
  return st?.mode === 'buy' ? simulate(rng => g.play(rng, 1, { buy: true }).total / g.def.buyBonus.costMult, rounds, def.id + ':cal:buy')
    : simulate(rng => g.play(rng, 1).total, rounds, def.id + ':cal');
};
const fmt = d => JSON.stringify(d, null, 1).replace(/\{\s+("[\w.]+": [\d.]+,?\s*)+\}/g, s => s.replace(/\s*\n\s*/g, ' '));

const [which = 'all', rn = '150000'] = process.argv.slice(2).filter(a => !a.startsWith('--')), write = process.argv.includes('--write'), rounds = Number(rn);
for (const id of which === 'all' ? GAME_IDS : [which]) {
  const def = JSON.parse(fs.readFileSync(new URL(id + '.json', DIR), 'utf8')), target = def.rtp.target;
  let cur = def;
  for (const st of STAGES[id] || [null]) {
    let lo = st?.range[0] ?? 0.05, hi = st?.range[1] ?? 3, best = null;
    const n = st?.mode === 'buy' ? Math.max(8000, Math.round(rounds / 12)) : rounds;
    for (let i = 0; i < 14; i++) {
      const k = Math.sqrt(lo * hi), r = measure(withK(cur, k, st), n, st);
      best = { k, r };
      if (Math.abs(r.rtp - target) < 0.004) break;
      if (r.rtp > target) hi = k; else lo = k;           // more weight on the valuable symbols = higher return
    }
    cur = withK(cur, best.k, st); cur.rtp = { ...def.rtp };
    console.log(id.padEnd(20), (st?.label || 'play').padEnd(12), 'knob', best.k.toFixed(3), 'rtp', best.r.rtp.toFixed(4), '±' + best.r.ci95.toFixed(4), 'hit', best.r.hitRate.toFixed(3), 'max', best.r.max);
    best.final = best;
    var last = best;
  }
  if (write) {
    const out = cur; out.rtp = { ...def.rtp, scale: 1, measured: Number(last.r.rtp.toFixed(4)), simRounds: rounds };
    fs.writeFileSync(new URL(id + '.json', DIR), fmt(out) + '\n');
  }
}
