import * as C from '../demo-app/js/tables/core.js';
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; if (!c) console.log('FAIL ' + m + ' — ' + d); };
ok(C.WHEEL.length === 37 && new Set(C.WHEEL).size === 37, 'wheel has 37 distinct pockets');
ok(C.RED.size === 18 && C.colorOf(0) === 'green' && C.colorOf(17) === 'black' && C.colorOf(32) === 'red', 'colours');
// neighbours on the wheel alternate red/black
ok(C.WHEEL.slice(1).every((n, i, a) => i === 0 || C.colorOf(n) !== C.colorOf(a[i - 1])), 'wheel alternates colours');
ok(C.decks(6).length === 312, 'six decks');
ok(C.bjValue(['As', 'Kd']).total === 21 && C.bjValue(['As', 'As', '9c']).total === 21 && C.bjValue(['As', '6d']).soft && !C.bjValue(['Ts', '6d', 'As']).soft, 'bj values');
// roulette example: 5 € red + 1 € on 17 → 17 is black: red loses, 17 pays 35:1 → returned 36 €, net +30 €
const r = C.rlSettle([{ k: 'red', c: 500 }, { k: 'n:17', c: 100 }], 17); ok(r.back === 3600 && r.back - 600 === 3000, 'example 17', r.back);
const z = C.rlSettle([{ k: 'red', c: 500 }, { k: 'even', c: 500 }, { k: 'd:1', c: 500 }, { k: 'n:0', c: 100 }], 0); ok(z.back === 3600, 'zero: outside bets lose, 0 pays 35:1', z.back);
for (const [k, n] of [['sp:17-20', 2], ['st:13', 3], ['c:13', 4], ['l:13', 6], ['d:2', 12], ['col:3', 12], ['f4', 4], ['tr:0-1-2', 3]]) ok(C.betInfo(k)?.nums.length === n, 'bet ' + k);
for (const k of ['sp:3-4', 'sp:17-19', 'c:3', 'st:2', 'n:37', 'l:34', 'x']) ok(!C.betInfo(k), 'invalid ' + k);
ok(C.cornerKey(13, 17) === 'c:13' && C.cornerKey(14, 16) === 'c:13' && C.cornerKey(3, 5) === 'c:2' && C.cornerKey(3, 7) === null, 'corner keys', C.cornerKey(14, 16));
ok(C.splitKey(17, 20) === 'sp:17-20' && C.splitKey(3, 4) === null && C.lineKey(35) === 'l:31', 'split/line keys');
const E = c => C.best7(c);
ok(E(['As', 'Ks', 'Qs', 'Js', 'Ts', '2d', '3c']).score[0] === 8, 'royal');
ok(E(['As', '2d', '3c', '4h', '5s', 'Kd', 'Qc']).score.join() === '4,5', 'wheel straight');
ok(C.cmpScore(E(['Ah', 'Ad', 'Kc', 'Kd', '2s', '3s', '9h']).score, E(['Ah', 'Ad', 'Kc', 'Kd', '2s', '3s', 'Qh']).score) < 0, 'kicker');
ok(C.cmpScore(E(['As', 'Ad', '7c', '7d', '7s', '2c', '3h']).score, E(['Kc', 'Kh', '7c', '7d', '7s', '2c', '3h']).score) > 0, 'full house compare');
const pots = C.buildPots([5000, 2000, 5000, 1000], [true, true, true, false]);
ok(JSON.stringify(pots) === JSON.stringify([{ amount: 7000, eligible: [0, 1, 2] }, { amount: 6000, eligible: [0, 2] }]), 'side pots', JSON.stringify(pots));
const sp = C.splitPot(101, [4, 1], 3, 6); ok(sp[0].seat === 4 && sp[0].amount === 51 && sp[1].amount === 50, 'odd chip to first winner after button', JSON.stringify(sp));
console.log(`${pass} passed, ${fail} failed`);
