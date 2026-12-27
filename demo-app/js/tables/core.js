// Table games: rules shared by the server (which decides every result) and the browser (which only draws them).
// Cards are 2-character strings: rank 23456789TJQKA + suit s h d c ("Ah" = ace of hearts).
// Amounts are integer cents everywhere in this file.

export const RANKS = '23456789TJQKA', SUITS = 'shdc';
export const rankOf = c => RANKS.indexOf(c[0]) + 2;          // 2..14
export const suitOf = c => c[1];
export function decks(n = 1) { const d = []; for (let k = 0; k < n; k++) for (const s of SUITS) for (const r of RANKS) d.push(r + s); return d; }
// Fisher–Yates with a uniform integer source rint(n) → 0..n-1 (crypto.randomInt on the server)
export function shuffle(a, rint) { for (let i = a.length - 1; i > 0; i--) { const j = rint(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// ---------------- Blackjack ----------------
export const BJ = {
  decks: 6,                 // six decks in the shoe
  reshuffleAt: 0.75,        // a fresh shoe once 75% of it has been dealt
  chips: [100, 500, 1000, 2500, 10000],       // €1 €5 €10 €25 €100: every stake is a whole euro, so 3:2 is exact in cents
  min: 100, max: 50000
};
// value of a hand: aces count 11 while that keeps the total at 21 or less
export function bjValue(cards) {
  let t = 0, aces = 0;
  for (const c of cards) { const r = c[0]; if (r === 'A') { aces++; t += 11; } else t += 'TJQK'.includes(r) ? 10 : Number(r); }
  while (t > 21 && aces) { t -= 10; aces--; }
  return { total: t, soft: aces > 0 };
}
export const tenValue = c => 'TJQK'.includes(c[0]);
export const isNatural = (cards, split) => !split && cards.length === 2 && bjValue(cards).total === 21;

// ---------------- European roulette ----------------
// The ONE table used for the wheel order, the colours and where the ball stops (clockwise from 0).
export const WHEEL = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
export const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export const colorOf = n => n === 0 ? 'green' : RED.has(n) ? 'red' : 'black';
export const pocketOf = n => WHEEL.indexOf(n);                 // 0..36 around the wheel
export const RL = { chips: [100, 500, 1000, 2500, 10000, 50000], min: 100, maxTotal: 50000 };   // r36.11: €100 and €500 chips
// net payout ("x to 1"): the stake comes back on top
export const PAYS = { straight: 35, split: 17, street: 11, corner: 8, line: 5, dozen: 2, column: 2, red: 1, black: 1, even: 1, odd: 1, low: 1, high: 1 };
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
// Board: 12 streets of 3 (1-2-3, 4-5-6 … 34-35-36); columns = n % 3 (1st column 1,4,…,34).
const streetStart = n => n - ((n - 1) % 3);
const adjacent = (a, b) => { if (a > b) [a, b] = [b, a]; if (a === 0) return b >= 1 && b <= 3; return (b === a + 3) || (b === a + 1 && a % 3 !== 0); };
// A bet key → the numbers it covers, or null if it is not a valid bet.
//  n:17 · sp:17-20 · st:13 (13,14,15) · tr:0-1-2 / tr:0-2-3 · c:13 (13,14,16,17) · f4 (0,1,2,3) · l:13 (13…18)
//  d:1..3 (dozens) · col:1..3 (columns) · red black even odd low high
export function betInfo(key) {
  const k = String(key || ''); let m;
  if ((m = /^n:(\d{1,2})$/.exec(k)) && +m[1] <= 36) return { type: 'straight', nums: [+m[1]] };
  if ((m = /^sp:(\d{1,2})-(\d{1,2})$/.exec(k))) { const a = +m[1], b = +m[2]; if (a < b && b <= 36 && adjacent(a, b)) return { type: 'split', nums: [a, b] }; return null; }
  if ((m = /^st:(\d{1,2})$/.exec(k))) { const a = +m[1]; if (a >= 1 && a <= 34 && a % 3 === 1) return { type: 'street', nums: [a, a + 1, a + 2] }; return null; }
  if (k === 'tr:0-1-2') return { type: 'street', nums: [0, 1, 2] };
  if (k === 'tr:0-2-3') return { type: 'street', nums: [0, 2, 3] };
  if ((m = /^c:(\d{1,2})$/.exec(k))) { const a = +m[1]; if (a >= 1 && a <= 32 && a % 3 !== 0) return { type: 'corner', nums: [a, a + 1, a + 3, a + 4] }; return null; }
  if (k === 'f4') return { type: 'corner', nums: [0, 1, 2, 3] };
  if ((m = /^l:(\d{1,2})$/.exec(k))) { const a = +m[1]; if (a >= 1 && a <= 31 && a % 3 === 1) return { type: 'line', nums: range(a, a + 5) }; return null; }
  if ((m = /^d:([123])$/.exec(k))) { const d = +m[1]; return { type: 'dozen', nums: range(d * 12 - 11, d * 12) }; }
  if ((m = /^col:([123])$/.exec(k))) { const c = +m[1]; return { type: 'column', nums: range(1, 36).filter(n => (n - 1) % 3 === c - 1) }; }
  const sets = { red: [...RED], black: range(1, 36).filter(n => !RED.has(n)), even: range(1, 36).filter(n => n % 2 === 0), odd: range(1, 36).filter(n => n % 2 === 1), low: range(1, 18), high: range(19, 36) };
  if (sets[k]) return { type: k, nums: sets[k] };
  return null;
}
// bet keys built from what the player tapped on the Numbers view
export const splitKey = (a, b) => adjacent(a, b) ? (a === 0 || b === 0 ? null : `sp:${Math.min(a, b)}-${Math.max(a, b)}`) : null;
export const streetKey = n => n >= 1 ? `st:${streetStart(n)}` : null;
export const lineKey = n => { if (n < 1) return null; const s = streetStart(n); return `l:${s <= 31 ? s : s - 3}`; };
export function cornerKey(a, b) {                     // two diagonal numbers → the 2×2 block holding both
  if (a < 1 || b < 1) return null; const lo = Math.min(a, b), hi = Math.max(a, b);
  if (hi === lo + 4 && lo % 3 !== 0) return `c:${lo}`;
  if (hi === lo + 2 && lo % 3 !== 1) return `c:${lo - 1}`;
  return null;
}
// What a set of bets returns for a result: total returned (stake + net prize) in cents.
export function rlSettle(bets, n) {
  let back = 0; const lines = [];
  for (const b of bets) { const i = betInfo(b.k); const win = i && i.nums.includes(n); const r = win ? b.c * (PAYS[i.type] + 1) : 0; back += r; lines.push({ k: b.k, c: b.c, win, back: r }); }
  return { back, lines };
}

// ---------------- Texas Hold'em ----------------
// Best 5 of 7: returns a comparable score [category, ...kickers]; categories 8 straight flush … 0 high card.
export const HAND_NAMES = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
function eval5(cs) {
  const r = cs.map(rankOf).sort((a, b) => b - a), fl = cs.every(c => c[1] === cs[0][1]);
  let st = 0; const u = [...new Set(r)];
  if (u.length === 5) { if (u[0] - u[4] === 4) st = u[0]; else if (u.join() === '14,5,4,3,2') st = 5; }
  const cnt = {}; for (const x of r) cnt[x] = (cnt[x] || 0) + 1;
  const g = Object.entries(cnt).map(([k, v]) => [v, +k]).sort((a, b) => b[0] - a[0] || b[1] - a[1]);
  if (st && fl) return [8, st];
  if (g[0][0] === 4) return [7, g[0][1], g[1][1]];
  if (g[0][0] === 3 && g[1][0] === 2) return [6, g[0][1], g[1][1]];
  if (fl) return [5, ...r];
  if (st) return [4, st];
  if (g[0][0] === 3) return [3, g[0][1], ...g.slice(1).map(x => x[1])];
  if (g[0][0] === 2 && g[1][0] === 2) return [2, g[0][1], g[1][1], g[2][1]];
  if (g[0][0] === 2) return [1, g[0][1], ...g.slice(1).map(x => x[1])];
  return [0, ...r];
}
export const cmpScore = (a, b) => { for (let i = 0; i < Math.max(a.length, b.length); i++) { const d = (a[i] || 0) - (b[i] || 0); if (d) return d; } return 0; };
export function best7(cards) {
  let best = null, five = null;
  const n = cards.length;
  for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) {
    const h = cards.filter((_, i) => i !== a && i !== b);
    if (h.length !== 5) continue;
    const s = eval5(h); if (!best || cmpScore(s, best) > 0) { best = s; five = h; }
  }
  if (n === 5) { best = eval5(cards); five = cards; }
  return { score: best, five, name: HAND_NAMES[best[0]] };
}
// r37.20 Omaha: exactly two of the player's four cards and exactly three from the board (60 ways), never one, three or four
export function bestOmaha(hole, board) {
  let best = null, five = null;
  for (let a = 0; a < hole.length; a++) for (let b = a + 1; b < hole.length; b++) for (let i = 0; i < board.length; i++) for (let j = i + 1; j < board.length; j++) for (let k = j + 1; k < board.length; k++) {
    const h = [hole[a], hole[b], board[i], board[j], board[k]], s = eval5(h); if (!best || cmpScore(s, best) > 0) { best = s; five = h; }
  }
  return { score: best, five, name: HAND_NAMES[best[0]] };
}
// Side pots from what each seat put in. contrib[i] cents, live[i] = still in the hand (not folded).
// Returns [{ amount, eligible:[seat…] }] from the main pot outwards.
export function buildPots(contrib, live) {
  const levels = [...new Set(contrib.filter((c, i) => live[i] && c > 0))].sort((a, b) => a - b);
  const pots = []; let prev = 0;
  for (const lv of levels) {
    let amount = 0; for (const c of contrib) amount += Math.max(0, Math.min(c, lv) - prev);
    const eligible = contrib.map((c, i) => i).filter(i => live[i] && contrib[i] >= lv);
    if (amount > 0) pots.push({ amount, eligible });
    prev = lv;
  }
  // chips put in above the last live level (a folded player's larger bet) belong to the last pot
  const rest = contrib.reduce((s, c) => s + Math.max(0, c - prev), 0);
  if (rest > 0) { if (pots.length) pots[pots.length - 1].amount += rest; else pots.push({ amount: rest, eligible: live.map((l, i) => l ? i : -1).filter(i => i >= 0) }); }
  // a pot only one player can win merges into nothing special: it is simply returned to that player
  return pots;
}
// Split a pot between winners in whole cents; the odd cents go one each to the winners nearest the
// dealer button going clockwise (first seat after the button first). Published in the rules.
export function splitPot(amount, winners, button, seats = 6) {
  const order = [...winners].sort((a, b) => ((a - button - 1 + seats) % seats) - ((b - button - 1 + seats) % seats));
  const base = Math.floor(amount / order.length); let odd = amount - base * order.length;
  return order.map(s => ({ seat: s, amount: base + (odd-- > 0 ? 1 : 0) }));
}

// r36.11 racetrack: announced bets made of ordinary bets (one unit = one chip of the chosen value)
export const ANNOUNCED = {
  voisins: { name: 'Voisins du Zéro', bets: ['tr:0-2-3', 'tr:0-2-3', 'sp:4-7', 'sp:12-15', 'sp:18-21', 'sp:19-22', 'sp:32-35', 'c:25', 'c:25'] },
  tiers: { name: 'Tiers du Cylindre', bets: ['sp:5-8', 'sp:10-11', 'sp:13-16', 'sp:23-24', 'sp:27-30', 'sp:33-36'] },
  orph: { name: 'Orphelins', bets: ['n:1', 'sp:6-9', 'sp:14-17', 'sp:17-20', 'sp:31-34'] },
  jeu0: { name: 'Jeu Zéro', bets: ['sp:0-3', 'sp:12-15', 'n:26', 'sp:32-35'] }
};
// the number and its neighbours on the wheel (n, 2 either side): five straight-up bets
export const neighbours = (n, k = 2) => { const i = WHEEL.indexOf(n); return Array.from({ length: 2 * k + 1 }, (_, j) => WHEEL[(i - k + j + 37) % 37]); };
