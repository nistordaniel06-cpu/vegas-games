// RNGService: the only source of randomness for the five new games (engine5).
// Pure ES module, no DOM, runs in the browser (Practice), on the server (Account) and in tests.
//
//  - secure mode  (default): crypto.getRandomValues, rejection sampling (no modulo bias). Used for real rounds.
//  - seeded mode  (RNGService.seeded): deterministic sfc32 stream from a string seed. Used for verification
//    (a stored seed + nonce replays the exact round) and for statistical simulations.
//
// Weights are plain objects { symbol: weight } (integers or floats > 0), one object per reel.

const cryptoSource = () => {
  const c = globalThis.crypto;
  if (!c?.getRandomValues) throw new Error('RNGService: a secure random source is not available.');
  return c;
};

// xmur3 string hash -> 4 x 32-bit state words
function seedWords(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  const next = () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  return [next(), next(), next(), next()];
}
function sfc32(a, b, c, d) {
  return () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    const t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0;
    const r = (t + d) | 0; c = (c + r) | 0;
    return (r >>> 0) / 4294967296;
  };
}

export class RNGService {
  /** @param {{seed?: string}} [opts] a seed makes the stream deterministic (verification, simulation) */
  constructor(opts = {}) {
    this.seed = opts.seed ?? null;
    this._f = this.seed == null ? null : sfc32(...seedWords(String(this.seed)));
    this.draws = 0;
  }
  static seeded(seed, nonce = 0) { return new RNGService({ seed: `${seed}:${nonce}` }); }

  /** float in [0,1) with 32 bits of entropy */
  next() {
    this.draws++;
    if (this._f) return this._f();
    const u = new Uint32Array(1); cryptoSource().getRandomValues(u);
    return u[0] / 4294967296;
  }
  /** integer in [0,n) without modulo bias */
  int(n) {
    if (!Number.isInteger(n) || n < 1) throw new Error('RNGService.int needs a positive integer.');
    if (n === 1) return 0;
    if (this._f) return Math.floor(this.next() * n);
    this.draws++;
    const u = new Uint32Array(1), lim = 4294967296 - (4294967296 % n);
    do cryptoSource().getRandomValues(u); while (u[0] >= lim);
    return u[0] % n;
  }
  /** one of the keys of a weights object, proportionally to its weight */
  pick(weights) {
    let total = 0;
    for (const k in weights) total += weights[k];
    if (!(total > 0)) throw new Error('RNGService.pick: weights must sum to more than 0.');
    let x = this.next() * total;
    for (const k in weights) { x -= weights[k]; if (x < 0) return k; }
    return Object.keys(weights).pop();
  }
  /** one of the items of an array, uniformly */
  choice(list) { return list[this.int(list.length)]; }
  /** a rows x reels grid indexed [reel][row], every cell drawn from that reel's weights (array of weight objects, or one shared object) */
  drawGrid(weights, reels, rows) {
    return Array.from({ length: reels }, (_, r) => {
      const w = Array.isArray(weights) ? weights[r] : weights;
      return Array.from({ length: rows }, () => this.pick(w));
    });
  }
}

// ---------- weights & RTP helpers (pure) ----------
export const totalWeight = w => Object.values(w).reduce((a, b) => a + b, 0);
export const probabilities = w => { const t = totalWeight(w); return Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v / t])); };

/**
 * RTP configuration: pays in the math files are written for a base return; `scale` brings the measured
 * return to the target (admin-only setting, never shown to players).
 * scale = target / measured. Applying it multiplies every credited win (rounded to whole cents by the caller).
 */
export const rtpScale = (measuredRtp, targetRtp = 0.96) => {
  if (!(measuredRtp > 0)) throw new Error('rtpScale: measured RTP must be positive.');
  return targetRtp / measuredRtp;
};

/**
 * Statistical simulation. play(rng) returns the win of one unit-bet round (multiple of the bet).
 * Returns { rounds, rtp, hitRate, variance, stdev, max, ci95 } where ci95 is the half-width of the 95% interval of the rtp.
 */
export function simulate(play, rounds, seed = 'sim') {
  const rng = RNGService.seeded(seed);
  let sum = 0, sq = 0, hits = 0, max = 0;
  for (let i = 0; i < rounds; i++) {
    const w = play(rng, i); sum += w; sq += w * w; if (w > 0) hits++; if (w > max) max = w;
  }
  const mean = sum / rounds, variance = Math.max(0, sq / rounds - mean * mean);
  return { rounds, rtp: mean, hitRate: hits / rounds, variance, stdev: Math.sqrt(variance), max, ci95: 1.96 * Math.sqrt(variance / rounds) };
}

/** Verification: replay a round from its stored seed + nonce and compare the first draws. */
export const verifySeed = (seed, nonce, expected, count = expected.length) => {
  const rng = RNGService.seeded(seed, nonce);
  return Array.from({ length: count }, () => rng.next()).every((v, i) => v === expected[i]);
};
