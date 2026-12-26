// r37.14 New specials of the 28 older slots. Gold marks can land on the symbols of the first screen: each reel has at most one, on its own
// and with the same chance. Three or more start the special, which waits for START. Seven different specials, four slots each, every slot with
// its own name. Drawn from the same random source as the round (server for Real), paid as a multiple of the total stake.
// SHARE of the return comes from the special; the line pays are scaled by def.sp.c so the whole return stays where it was.
import { round2 } from './core.js';
export const SHARE = 0.10;
const pick = (rand, w) => { let x = rand() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < w.length; i++) if ((x -= w[i]) < 0) return i; return w.length - 1; };
const avg = (v, w) => v.reduce((a, x, i) => a + x * (w ? w[i] : 1), 0) / (w ? w.reduce((a, b) => a + b, 0) : v.length);
// ladder: always reaches the first step; every further step is climbed with chance `p`
const LAD = { v: [4, 6, 9, 13, 20, 30, 50, 100], p: .64 };
const RINGS = { a: [4, 5, 6, 8, 10, 12, 15, 20], b: [1, 2, 1, 3, 1, 2, 1, 5] };
const DROP = { v: [25, 10, 5, 3, 2, 3, 5, 10, 25], w: [1, 8, 28, 56, 70, 56, 28, 8, 1], n: 4 };
const DRUM = { v: [1, 2, 3, 4, 5, 6, 8, 10] };
const MATCH = { v: [6, 10, 16, 40] };
const RACE = { v: [8, 14, 25, 60], w: [50, 28, 16, 6] };
const PUMP = { v: [3, 3, 4, 5, 6, 8, 10, 15, 25, 40], p: .74 };
const drumPay = s => { const n = new Set(s).size, t = s[0] + s[1] + s[2]; return t * (n === 1 ? 5 : n === 2 ? 2 : 1); };
const chain = (v, p) => { let m = 0, q = 1; v.forEach((x, i) => { const stay = i === v.length - 1 ? 1 : 1 - p; m += q * stay * x; q *= p; }); return m; };
export const MODES = {
  ladder: { mean: chain(LAD.v, LAD.p), v: LAD.v, play(r) { let n = 1; while (n < LAD.v.length && r() < LAD.p) n++; return { n, mult: LAD.v[n - 1] }; } },
  rings: { mean: avg(RINGS.a) * avg(RINGS.b), v: RINGS.a, b: RINGS.b, play(r) { const i = Math.floor(r() * 8), j = Math.floor(r() * 8); return { i, j, mult: RINGS.a[i] * RINGS.b[j] }; } },
  drop: { mean: DROP.n * avg(DROP.v, DROP.w), v: DROP.v, play(r) { const balls = Array.from({ length: DROP.n }, () => Array.from({ length: 8 }, () => r() < .5 ? 0 : 1)); return { balls, mult: balls.reduce((a, b) => a + DROP.v[b.reduce((x, y) => x + y, 0)], 0) }; } },
  drums: { mean: (() => { let t = 0; for (const a of DRUM.v) for (const b of DRUM.v) for (const c of DRUM.v) t += drumPay([a, b, c]); return t / 512; })(), v: DRUM.v, play(r) { const s = [0, 0, 0].map(() => DRUM.v[Math.floor(r() * 8)]), n = new Set(s).size; return { s, by: n === 1 ? 5 : n === 2 ? 2 : 1, mult: drumPay(s) }; } },
  match: { mean: avg(MATCH.v), v: MATCH.v, play(r) { const d = MATCH.v.flatMap(x => [x, x, x]); for (let i = 11; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } const c = {}; let n = 0; for (const x of d) { n++; if ((c[x] = (c[x] || 0) + 1) === 3) break; } return { order: d, n, mult: d[n - 1] }; } },
  race: { mean: avg(RACE.v, RACE.w), v: RACE.v, play(r) { const win = pick(r, RACE.w); return { win, seed: Math.floor(r() * 1e6), mult: RACE.v[win] }; } },
  pump: { mean: (() => { let m = 0, q = 1, t = 0; PUMP.v.forEach((x, i) => { t += x; const stay = i === PUMP.v.length - 1 ? 1 : 1 - PUMP.p; m += q * stay * t; q *= PUMP.p; }); return m; })(), v: PUMP.v, play(r) { let n = 1; while (n < PUMP.v.length && r() < PUMP.p) n++; return { n, mult: PUMP.v.slice(0, n).reduce((a, b) => a + b, 0) }; } }
};
// slot → special, English name, Romanian name
export const SPECIALS = {
  'royal-crown-40': ['rings', 'Royal Rings', 'Inelele regale'], 'diamond-fortune': ['rings', 'Diamond Rings', 'Inelele de diamant'], 'golden-bell-deluxe': ['rings', 'Bell Rings', 'Inelele clopotului'], 'star-burst-20': ['rings', 'Star Rings', 'Inelele stelei'],
  'blazing-sevens': ['ladder', 'Fire Ladder', 'Scara de foc'], 'thunder-peak': ['ladder', 'Storm Climb', 'Urcușul furtunii'], 'super-hot-20': ['ladder', 'Heat Ladder', 'Scara fierbinte'], 'regal-crown': ['ladder', 'Crown Stairs', 'Treptele coroanei'],
  'candy-cascade': ['drop', 'Candy Drop', 'Ploaia de bomboane'], 'big-catch-reels': ['drop', 'Pearl Drop', 'Ploaia de perle'], 'clover-stacks': ['drop', 'Lucky Drop', 'Căderea norocoasă'], 'midnight-diamonds': ['drop', 'Moon Drop', 'Ploaia de lună'],
  '40-golden-bells': ['drums', 'Bell Drums', 'Tamburii de aur'], 'ruby-classic-15': ['drums', 'Ruby Drums', 'Tamburii de rubin'], 'neon-sevens': ['drums', 'Neon Drums', 'Tamburii de neon'], 'treasure-vault': ['drums', 'Vault Code', 'Codul seifului'],
  'lucky-clover-link': ['match', 'Clover Match', 'Trifoi cu noroc'], 'desert-scroll': ['match', 'Secret Scrolls', 'Papirusurile ascunse'], 'crown-of-sevens': ['match', 'Royal Cards', 'Cărțile regale'], 'crown-bell-link-40': ['match', 'Hidden Bells', 'Clopoțeii ascunși'],
  'fruit-fiesta': ['race', 'Fruit Race', 'Cursa fructelor'], 'vegas-nights-40': ['race', 'Night Race', 'Cursa nopții'], 'grape-escape': ['race', 'Vineyard Race', 'Cursa din vie'], 'blazing-fruits': ['race', 'Fire Race', 'Cursa de foc'],
  'cherry-inferno': ['pump', 'Giant Cherry', 'Cireașa uriașă'], 'lucky-lemons': ['pump', 'Giant Lemon', 'Lămâia uriașă'], 'hot-melon-5': ['pump', 'Giant Melon', 'Pepenele uriaș'], 'sweet-tumble': ['pump', 'Sugar Balloon', 'Balonul de zahăr']
};
const HERO = {"royal-crown-40": "crown", "diamond-fortune": "diamond", "golden-bell-deluxe": "bell", "star-burst-20": "nova", "blazing-sevens": "seven", "thunder-peak": "orb", "super-hot-20": "seven", "regal-crown": "crown", "candy-cascade": "c-swirl", "big-catch-reels": "buoy", "clover-stacks": "clover", "midnight-diamonds": "moon", "40-golden-bells": "gbell", "ruby-classic-15": "bar3", "neon-sevens": "seven", "treasure-vault": "key", "lucky-clover-link": "clover-coin", "desert-scroll": "scroll", "crown-of-sevens": "crown", "crown-bell-link-40": "bellcoin", "cherry-inferno": "cherry", "lucky-lemons": "lemon", "hot-melon-5": "melon", "sweet-tumble": "lollipop", "grape-escape": "grapes", "fruit-fiesta": "starfruit", "vegas-nights-40": "l-tower", "blazing-fruits": "seven"};   // the symbol each special plays with
const START = ['Gold marks can land on the symbols of a paid spin, at most one on each reel. Three or more start the special after the wins of the spin are paid; press START to play it.', 'Pe simbolurile unei rotiri plătite pot cădea semne de aur, cel mult unul pe fiecare rolă. Trei sau mai multe pornesc speciala, după ce se plătesc câștigurile rotirii; apeși START ca să o joci.'];
const TEXT = {
  rings: ['Two rings turn. The outer ring gives a prize and the inner ring multiplies it by 1, 2, 3 or 5.', 'Se învârt două inele. Cel din afară dă un premiu, iar cel dinăuntru îl înmulțește cu 1, 2, 3 sau 5.'],
  ladder: [`You climb a ladder of eight steps, from ${LAD.v[0]}× to ${LAD.v.at(-1)}×. The climb can stop after any step and pays the step it reached.`, `Urci o scară cu opt trepte, de la ${LAD.v[0]}× la ${LAD.v.at(-1)}×. Urcarea se poate opri după orice treaptă și plătește treapta la care ai ajuns.`],
  drop: [`${DROP.n} balls fall through the pins. Every ball pays the place it lands in, from ${Math.min(...DROP.v)}× in the middle to ${Math.max(...DROP.v)}× at the sides.`, `${DROP.n} bile cad printre cuie. Fiecare bilă plătește locul în care ajunge, de la ${Math.min(...DROP.v)}× la mijloc până la ${Math.max(...DROP.v)}× la margini.`],
  drums: ['Three drums stop on numbers and their sum is the prize. Two equal numbers double it, three equal numbers pay it five times.', 'Trei tamburi se opresc pe numere, iar suma lor este premiul. Două numere egale îl dublează, trei egale îl plătesc de cinci ori.'],
  match: ['Twelve closed cards hide four prizes, three cards of each. Open them one by one: the first prize found three times is paid. The cards are shuffled before you start.', 'Douăsprezece cărți închise ascund patru premii, câte trei din fiecare. Le deschizi una câte una: se plătește primul premiu găsit de trei ori. Cărțile sunt amestecate înainte să începi.'],
  race: [`Four symbols race, each with its own prize: ${RACE.v.join('×, ')}×. The prize of the winner is paid. The higher the prize, the less often it wins.`, `Se întrec patru simboluri, fiecare cu premiul lui: ${RACE.v.join('×, ')}×. Se plătește premiul câștigătorului. Cu cât premiul e mai mare, cu atât câștigă mai rar.`],
  pump: ['It grows with every breath and every breath adds a prize. It can stop growing at any moment and then pays everything collected.', 'Crește cu fiecare suflare, iar fiecare suflare adaugă un premiu. Se poate opri oricând din crescut și atunci plătește tot ce s-a strâns.']
};
const END = ['All numbers are multiples of the total stake. The special does not start again from itself.', 'Toate numerele sunt multipli ai mizei totale. Speciala nu se pornește singură din nou.'];
export const spText = (def, ro) => def.sp ? { name: def.sp[ro ? 'ro' : 'name'], text: [START, TEXT[def.sp.mode], END].map(x => x[ro ? 1 : 0]) } : null;
const at3 = (q, n) => { let s = 0; for (let k = 3; k <= n; k++) { let c = 1; for (let i = 0; i < k; i++) c = c * (n - i) / (i + 1); s += c * q ** k * (1 - q) ** (n - k); } return s; };
export function setupSpecials(RULES, target) {
  for (const [id, [mode, name, ro]] of Object.entries(SPECIALS)) {
    const d = RULES[id]; if (!d) continue; const p = SHARE * target / MODES[mode].mean; let lo = 0, hi = .5; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (at3(m, d.board.reels) < p) lo = m; else hi = m; }
    d.sp = { mode, name, ro, hero: HERO[id], q: lo, p, c: 1 - SHARE };
    if (d.sheet) { const own = d.sheet; d.sheet = o => { const z = spText(d, o.ro); return own(o) + `<section class="sp-sheet"><h3><i class="spk sheet"></i>${z.name}</h3>${z.text.map(x => `<p>${x}</p>`).join('')}</section>`; }; }
  }
}
/** after a finished paid round; pf = how much the owner's payout setting changes the pays (1 = as calibrated) */
export function addSpecial(def, r, stake, pf, rand) {
  const st = r.steps[0]; if (!st?.grid || r.done === false) return; const tk = []; for (let c = 0; c < def.board.reels; c++) if (rand() < def.sp.q) tk.push([c, Math.floor(rand() * st.grid[c].length)]);
  if (!tk.length) return; st.tk = tk; if (tk.length < 3) return;
  const g = MODES[def.sp.mode].play(rand), amount = round2(stake * g.mult * pf), last = r.steps.at(-1);
  r.steps.push({ type: 'prize', kind: 'sp', mode: def.sp.mode, ...g, grid: last.grid, wins: [{ kind: 'sp', mult: g.mult, amount }], total: amount });
  r.total = round2(r.steps.reduce((a, t) => a + t.total, 0)); r.feature = true;
}
