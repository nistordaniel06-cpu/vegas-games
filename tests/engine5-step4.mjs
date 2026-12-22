// Step 4: RTP simulation of the 5 engine5 games through the real v2 adapter (the same code the server runs),
// plus round integrity. Seeded, so the result is reproducible.   node tests/engine5-step4.mjs [rounds=200000]
import assert from 'node:assert/strict';
import { RNGService } from '../demo-app/js/engine5/index.js';
import { playRound, RULES } from '../demo-app/js/v2/index.js';
const N = Number(process.argv[2] || 200000), IDS = ['golden-book', 'blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'sweet-tumble', 'burning-hot-vegas', 'burning-vegas-20', 'burning-vegas-40', 'burning-vegas-100', 'shining-vegas-10', 'vegas-golden-bells-40'];
let bad = 0;
for (const id of IDS) for (const mode of id === 'sweet-tumble' ? ['normal', 'buy'] : ['normal']) {
  const buy = mode === 'buy', rng = RNGService.seeded('step4:' + id + mode), rand = () => rng.next();
  const stake = 1, cost = buy ? RULES[id].buyCost : 1, n = buy ? Math.round(N / 5) : N;
  let paid = 0, s = 0, s2 = 0, hits = 0, max = 0;
  for (let i = 0; i < n; i++) {
    const r = playRound(id, stake, rand, { buy });
    const sum = r.steps.reduce((a, st) => a + (st.total || 0), 0);
    if (Math.abs(sum - r.total) > 0.011 * Math.max(1, r.steps.length) || !(r.total >= 0) || !Number.isFinite(r.total)) bad++;
    const x = r.total / cost; paid += x; s += x; s2 += x * x; if (r.total > 0) hits++; max = Math.max(max, r.total / stake);
  }
  const m = s / n, sd = Math.sqrt(s2 / n - m * m), se = sd / Math.sqrt(n);
  console.log(`${id.padEnd(20)} ${mode.padEnd(6)} rounds ${n}  RTP ${(m * 100).toFixed(2)}% ±${(1.96 * se * 100).toFixed(2)}  hit ${(hits / n * 100).toFixed(1)}%  max ${max.toFixed(0)}x`);
  assert.ok(Math.abs(m - 0.96) < Math.max(3 * se, 0.01) + 0.02, `${id} ${mode} RTP ${m} too far from 96%`);
}
assert.equal(bad, 0, 'round integrity errors: ' + bad);
console.log('OK: RTP within tolerance, 0 integrity errors');
