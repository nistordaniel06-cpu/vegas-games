// r36.75 live Blackjack table chat (engine) and the deal allowance: quick phrases, typed text with a filter, rate limit, admin remove
import fs from 'node:fs';
process.env.VGD_LOCAL_FILE = '/tmp/chat-r36-75.json'; try { fs.unlinkSync(process.env.VGD_LOCAL_FILE); } catch {}
let clock = 1_800_000_000_000; Date.now = () => clock; const adv = ms => { clock += ms; };
const MP = await import('../demo-app/api/_mp.js');
const { putDoc, getDoc } = await import('../demo-app/api/_core.js');
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'ok   ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const prof = u => ({ name: u.toUpperCase(), av: 1, pic: false });
for (const u of ['a', 'b', 'c']) { await putDoc('tg', u, { px: [], seats: {}, hist: [] }); await putDoc('player', u, { username: u, cash: 1000, bonus: 0, real: 0 }); }
const id = 'bj1', st = async u => (await MP.state(u, prof(u), id)).table;
const err = async f => { try { await f(); return null; } catch (e) { return e; } };
const clean = MP.chatClean;
ok(clean('see www.example.com now') === 'see *** now', 'links are hidden', clean('see www.example.com now'));
ok(clean('mail me a.b@x.ro') === 'mail me ***', 'e-mails are hidden', clean('mail me a.b@x.ro'));
ok(!/\d{3}/.test(clean('call 0722 123 456')), 'phone numbers are hidden', clean('call 0722 123 456'));
ok(!/fuck/i.test(clean('fuck this')) && !/pula/i.test(clean('ce pula mea')), 'rude words (EN + RO) are hidden', clean('fuck this') + ' | ' + clean('ce pula mea'));
ok(clean('ce prostie de mana, matase') === 'ce prostie de mana, matase', 'normal Romanian words stay', clean('ce prostie de mana, matase'));
ok(clean('x'.repeat(300)).length <= 120, 'long text is cut', String(clean('x'.repeat(300)).length));
await MP.bjSitPack('a', prof('a'), id, { seat: 2 }); await MP.bjSitPack('b', prof('b'), id, { seat: 5 });
let r = await MP.chat('a', prof('a'), id, { p: 0 });
let T = r.table; ok(T.chat?.length === 1 && T.chat[0].t === 'Good luck!' && T.chat[0].q && T.chat[0].me && T.chat[0].s === 2, 'a quick phrase is posted with the seat', JSON.stringify(T.chat));
ok(!('u' in T.chat[0]), 'players do not get user names, only the display name', JSON.stringify(T.chat[0]));
let e = await err(() => MP.chat('a', prof('a'), id, { text: 'again' })); ok(e?.status === 429, 'a second message within 2.5 s is refused', e?.message);
adv(3000); r = await MP.chat('a', prof('a'), id, { text: 'call me 0722123456 fuck' }); const last = r.table.chat.at(-1);
ok(!/\d{4}|fuck/i.test(last.t) && last.t.includes('***'), 'typed text arrives filtered', last.t);
e = await err(() => MP.chat('b', prof('b'), id, { text: '   ' })); ok(e?.status === 400, 'an empty message is refused');
e = await err(() => MP.chat('b', prof('b'), id, { text: 'http://x.io' })); ok(e?.status === 400, 'a message that is only a link is refused', e?.message);
for (let i = 0; i < 6; i++) { adv(2600); await MP.chat('a', prof('a'), id, { p: 1 }); }
adv(2600); e = await err(() => MP.chat('a', prof('a'), id, { p: 2 })); ok(e?.status === 429, 'more than 8 messages a minute is refused', e?.message);
adv(61000); r = await MP.chat('a', prof('a'), id, { p: 3 }); ok(r.table.chat.at(-1).t === 'Wow!', 'after a minute the player can write again');
T = await st('b'); ok(T.chat.length === 9 && T.chat.every(m => !m.me), 'other players see the same messages, not as theirs', String(T.chat.length));
const live = (await MP.adminLive()).find(t => t.id === id); ok(live.chat.length === 9 && live.chat[0].u === 'a', 'admin sees the chat with user names');
const gone = await MP.chatDelete(id, live.chat[1].id); ok(gone?.u === 'a' && gone.t.includes('***'), 'admin remove returns the removed message');
T = await st('b'); const rm = T.chat.find(m => m.id === live.chat[1].id); ok(rm.del && rm.t === '', 'players see it as removed, without its text');
ok(await MP.chatDelete(id, 'nope') === null, 'removing a missing message does nothing');
for (let i = 0; i < 40; i++) { adv(61000); await MP.chat('c', prof('c'), id, { p: i % 8 }); }
const d = (await getDoc('mpt', id)).data; ok(d.chat.length === 40, 'the table keeps only the last 40 messages', String(d.chat.length));
T = await st('c'); ok(T.chat.length === 30 && T.chat.every(m => m.s === -1), 'players get the last 30; a player not seated has no seat', String(T.chat.length));
// deal allowance: the insurance or first-turn clock starts only after the cards have been dealt on screen
{
  const id2 = 'bj2'; await MP.bjSitPack('a', prof('a'), id2, { seat: 0 }); await MP.bjSitPack('b', prof('b'), id2, { seat: 1 });
  let X; for (let i = 0; i < 20; i++) { X = (await MP.state('a', prof('a'), id2)).table; await MP.state('b', prof('b'), id2); if (X.phase === 'bet' && X.left > 12000) break; adv(4000); }
  await MP.bjBetPack('a', id2, { bet: 1000, rid: 'q1' }); await MP.bjBetPack('b', id2, { bet: 1000, rid: 'q2' });
  adv(X.left + 50); X = (await MP.state('a', prof('a'), id2)).table;
  const dealMs = (2 * 2 + 2) * 340 + 600;
  ok(['play', 'ins'].includes(X.phase) && X.left > (X.phase === 'ins' ? 10000 : 15000) + dealMs - 1500, 'the first clock includes the time the deal takes on screen', `${X.phase} ${X.left}`); }
console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
