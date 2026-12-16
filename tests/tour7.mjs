// Update 7: weekly tournament boards, week rollover, prizes paid once (engine level, time mocked).
import fs from 'node:fs';
process.env.VGD_LOCAL_FILE = '/tmp/tour7-db.json'; try { fs.unlinkSync(process.env.VGD_LOCAL_FILE); } catch {}
let clock = Date.UTC(2026, 11, 14, 12); Date.now = () => clock;                  // Monday 14 Dec 2026
const TR = await import('../demo-app/api/_tour.js'); const { putDoc, getDoc } = await import('../demo-app/api/_core.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
for (const u of ['a', 'b', 'c', 'd']) { await putDoc('tg', u, { px: [], seats: {}, hist: [] }); await putDoc('player', u, { cash: 1000, bonus: 0, real: 0 }); }
ok(TR.weekKey(clock) === TR.weekKey(clock + 6 * 864e5 - 13 * 36e5) && TR.weekKey(clock) !== TR.weekKey(clock + 7 * 864e5), 'a week runs Monday to Sunday');
await TR.recordSlot('a', 'Ann', 1, 50); await TR.recordSlot('a', 'Ann', 1, 20); await TR.recordSlot('b', 'Bob', 0.5, 100); await TR.recordSlot('c', 'Cy', 0.1, 500); await TR.recordSlot('d', 'Di', 1, 0);
let S = await TR.state('a');
ok(S.slots.count === 2, 'stakes under €0.20 and zero wins do not enter', String(S.slots.count));
ok(S.slots.top[0].name === 'Bob' && S.slots.top[0].m === 200 && S.slots.me.rank === 2 && S.slots.me.m === 50, 'ranking by best multiple; a lower later win does not replace the best');
await TR.recordTable([{ u: 'a', net: 3000 }, { u: 'b', net: -500 }, { u: 'c', net: 1000 }], { a: 'Ann', b: 'Bob', c: 'Cy' }); await TR.recordTable([{ u: 'c', net: 4000 }], {});
S = await TR.state('c'); ok(S.tables.top.length === 2 && S.tables.top[0].name === 'Cy' && S.tables.top[0].net === 5000, 'table board sums chips won and hides players who are down');
ok(!JSON.stringify(S).includes('"u"'), 'the board never exposes account ids');
ok(S.prev === null || S.prev.due === 0, 'no prize before the week ends');
let e = null; try { await TR.claim('c'); } catch (x) { e = x; } ok(e && e.code === 'none', 'claiming in the same week is refused');
clock += 7 * 864e5; S = await TR.state('c');
ok(S.prev.due === 2500 + 5000 - 2500 + 0 || S.prev.due > 0, 'next week: prizes are due', JSON.stringify(S.prev));
const cashOf = async u => Math.round((await getDoc('player', u)).data.cash * 100); const before = await cashOf('c'); const r = await TR.claim('c');
ok(await cashOf('c') === before + r.claimed && r.claimed === S.prev.due, 'prize credited to the account balance');
e = null; try { await TR.claim('c'); } catch (x) { e = x; } ok(e && e.code === 'none', 'a prize is paid once');
ok((await TR.state('c')).prev.due === 0 && (await TR.state('c')).slots.count === 0, 'new week starts with empty boards');
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
