// r34: pay factor for Golden Book with its progressive free-spin multiplier (def.fsx).
//   node tools/calibrate-gb.mjs [rounds=4000000]
// k keeps the return of the original Golden Book (MATH measured 0.9531, the value the game had before); kOff = 1 = the original game untouched.
// Writes the entry into demo-app/js/v2/cal.js. Admin-only material.
import fs from 'node:fs';
const { playRound } = await import('../demo-app/js/v2/index.js');
const N = +process.argv[2] || 4_000_000, TARGET = 0.9531;
let a = 12345, b = 0x9e3779b9;
const rand = () => { let t = a ^ (a << 11); a = b; b = (b ^ (b >>> 19)) ^ (t ^ (t >>> 8)); return (b >>> 0) / 4294967296; };
const run = (k, off, n) => { let paid = 0, paid2 = 0, hits = 0, feats = 0, fpaid = 0; for (let i = 0; i < n; i++) { const r = playRound('golden-book', 1, rand, { k, noFeature: off }); paid += r.total; paid2 += r.total * r.total; if (r.total > 0) hits++; const f = r.steps.filter(s => s.type === 'feature'); if (f.length) { feats++; fpaid += r.total; } } return { rtp: paid / n, se: Math.sqrt(paid2 / n - (paid / n) ** 2) / Math.sqrt(n), hit: hits / n, feats, fshare: fpaid / paid }; };
const base = run(1, false, N), k = +(TARGET / base.rtp).toFixed(5);
const chk = run(k, false, N), off = run(1, true, N);
console.log({ k, base, chk, off });
const p = new URL('../demo-app/js/v2/cal.js', import.meta.url), txt = fs.readFileSync(p, 'utf8');
const CAL = (await import('../demo-app/js/v2/cal.js?x=' + Date.now())).CAL;
CAL['golden-book'] = { k, method: `simulated (${N} rounds)`, targetRtp: TARGET, simRtp: +chk.rtp.toFixed(4), simRtpStdErr: +chk.se.toFixed(4), hitRate: +chk.hit.toFixed(4), featureEvery: Math.round(N / chk.feats), featureShareOfReturn: +chk.fshare.toFixed(3), kOff: 1, simRtpOff: +off.rtp.toFixed(4) };
fs.writeFileSync(p, txt.split('export const CAL')[0] + 'export const CAL = ' + JSON.stringify(CAL, null, 1) + ';\n');
