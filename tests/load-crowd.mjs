// r37.19 a full house: N players at once at every kind of game (slots, roulette, blackjack, baccarat, hold'em, wheel, poker), for S seconds.
// Local copy only, never production. The server runs with a storage delay (VGD_LOCAL_LAG ms a call), so two players really do meet on the same table.
// Checks: errors, refusals, answer times, and that every cent is explained: money at the end = money at the start + results in the log.
// node tests/load-crowd.mjs [players=100] [seconds=120] [lag=12]
import { spawn } from 'node:child_process'; import fs from 'node:fs';
const N = +process.argv[2] || 100, SEC = +process.argv[3] || 120, LAG = process.argv[4] || '12', FILE = '/tmp/crowd-' + Date.now() + '.json', BASE = 'http://localhost:8771', root = new URL('..', import.meta.url).pathname;
const srv = spawn('node', [root + 'tests/serve.mjs', root + 'demo-app', '8771'], { stdio: 'inherit', env: { ...process.env, VGD_LOCAL_FILE: FILE, VGD_LOCAL_LAZY: '1', VGD_LOCAL_LAG: LAG, VGD_SECRET: 'dev-secret-dev-secret-dev-secret-1234', VGD_LIMITS: 'off' } });
await new Promise(r => setTimeout(r, 1500));
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (d ? ' — ' + d : '')); }, sleep = ms => new Promise(r => setTimeout(r, ms));
const stat = {}, errs = {}, BZ = {}; let busy = 0;
const post = async (kind, path, body, tok) => {
  const t0 = performance.now(), r = await fetch(BASE + path, { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) }), j = await r.json().catch(() => ({}));
  (stat[kind] ||= []).push(performance.now() - t0); if (r.status === 503 || /busy/i.test(j.error || '')) busy++, (BZ[kind + ' ' + r.status + ' ' + j.error] = (BZ[kind + ' ' + r.status + ' ' + j.error] || 0) + 1); else if (r.status >= 500 || (r.status >= 400 && r.status !== 409 && !/closed|too late|bets|not your turn|round|seat/i.test(j.error || ''))) errs[`${kind} ${r.status} ${String(j.error).slice(0, 70)}`] = (errs[`${kind} ${r.status} ${String(j.error).slice(0, 70)}`] || 0) + 1;
  return j;
};
const P = []; for (let i = 0; i < N; i += 10) P.push(...await Promise.all(Array.from({ length: Math.min(10, N - i) }, async (_, q) => { const u = 'cr' + (i + q) + Math.random().toString(36).slice(2, 6), r = await post('register', '/api/play', { a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' }); return { u, tok: r.token }; })));
ok(P.every(p => p.tok), `${N} players registered`);
const bal = async p => (await post('state', '/api/table', { a: 'state' }, p.tok)).demo; for (const p of P) p.b0 = await bal(p);
let end = Date.now() + SEC * 1000; const live = () => Date.now() < end, rid = () => Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
const T = (p, a, b = {}, kind = a) => post(kind, '/api/table', { a, ...b }, p.tok);
const poll = (p, table, f) => (async () => { const sid = rid(); while (live()) { const s = (await T(p, 'mpState', { table, sid }, 'poll')).table; if (s) await f(s, sid); await sleep(900 + Math.random() * 300); } await T(p, 'mpLeave', { table, sid }, 'leave'); })();
const once = () => { const seen = new Set(); return k => seen.has(k) ? false : (seen.add(k), true); };
const ROLE = {
  slots: async p => { const G = ['blazing-sevens', 'royal-crown-40', 'candy-cascade', 'vegas-golden-bells-20', 'vegas-bonanza']; let i = 0; while (live()) { await post('spin', '/api/play', { a: 'spin', game: G[(p.i + i++ >> 3) % G.length], bet: 0.2, useFree: false, nonce: 'n' + rid() }, p.tok); await sleep(1800 + Math.random() * 1200); } },
  roulette: p => { const o = once(), t = p.k % 2 ? 'rl1' : 'rl3'; return poll(p, t, async s => { if (s.phase === 'bet' && o(s.roundId)) await T(p, 'mpRlBet', { table: t, bets: [{ k: p.i % 2 ? 'red' : 'black', c: 100 }, { k: 'n:' + p.i % 37, c: 100 }], rid: rid() }, 'bet'); }); },
  blackjack: p => { const o = once(), t = 'bj1'; return poll(p, t, async (s, sid) => { if (s.me < 0) { const f = s.seats.findIndex(x => !x); if (f >= 0) await T(p, 'mpBjSit', { table: t, seat: f, sid }, 'sit'); return; } if (s.phase === 'bet' && o(s.roundId)) await T(p, 'mpBjBet', { table: t, bet: 500, rid: rid() }, 'bet'); else if (s.options) await T(p, 'mpBjAct', { table: t, act: Math.random() < .3 ? 'hit' : 'stand', round: s.roundId, turn: s.turnNo, rid: rid() }, 'act'); }); },
  baccarat: p => { const o = once(), t = p.k % 2 ? 'ba1' : 'ba3'; return poll(p, t, async s => { if (s.phase === 'bet' && o(s.roundId)) await T(p, 'mpAct', { table: t, act2: 'bet', bets: { [['player', 'banker', 'tie'][p.i % 3]]: 200 }, rid: rid() }, 'bet'); }); },
  holdem: p => { const o = once(), t = 'ch1'; return poll(p, t, async s => { if (s.phase === 'bet' && o(s.roundId)) await T(p, 'mpAct', { table: t, act2: 'bet', bets: { ante: 200 }, rid: rid() }, 'bet'); else if (s.phase === 'decide' && o('d' + s.roundId)) await T(p, 'mpAct', { table: t, act2: 'decide', d: p.i % 3 ? 'call' : 'fold', round: s.roundId, rid: rid() }, 'act'); }); },
  wheel: p => { const o = once(), t = 'wh1'; return poll(p, t, async s => { if (s.phase === 'bet' && o(s.roundId)) await T(p, 'mpAct', { table: t, act2: 'bet', bets: { 1: 100, chest: 100 }, rid: rid() }, 'bet'); }); },
  poker: async p => { const id = p.k % 2 ? 'p1' : 'p2', o = once(), sid = rid(); while (live()) { const s = (await T(p, 'pkState', { table: id, sid }, 'poll')).table; if (s) { if (s.me < 0) { const f = s.seats.findIndex(x => !x); if (f >= 0) await T(p, 'pkJoin', { table: id, seat: f, amount: s.minBuy, k: rid() }, 'sit'); } else if (s.options && s.hand && o(s.hand.id + s.hand.turn)) await T(p, 'pkAct', { table: id, hand: s.hand.id, turn: s.hand.turn, act: s.options.check || s.options.canCheck ? 'check' : Math.random() < .7 ? 'call' : 'fold' }, 'act'); } await sleep(900 + Math.random() * 300); } await T(p, 'pkLeave', { table: id, sid }, 'leave'); }
};
const plan = Object.entries({ slots: .4, roulette: .14, baccarat: .12, wheel: .1, holdem: .09, blackjack: .08, poker: .07 }).flatMap(([r, f]) => Array(Math.round(N * f)).fill(r)); while (plan.length < N) plan.push('slots');
P.forEach((p, i) => { p.i = i; p.role = plan[i]; p.k = plan.slice(0, i).filter(r => r === plan[i]).length; });
end = Date.now() + SEC * 1000; const t0 = Date.now(); await Promise.all(P.map(p => ROLE[p.role](p))); const took = (Date.now() - t0) / 1000, during = Object.fromEntries(Object.entries(stat).map(([k, v]) => [k, v.length]));
await sleep(3000); const W = P.slice(0, 1)[0]; for (let i = 0; i < 40; i++) { for (const t of ['rl1', 'rl3', 'bj1', 'ba1', 'ba3', 'ch1', 'wh1']) await T(W, 'mpPoke', { table: t }, 'settle'); for (const t of ['p1', 'p2']) await T(W, 'pkState', { table: t }, 'settle'); await sleep(1500); }   // the last rounds end
await sleep(1500); for (const p of P) p.b1 = await bal(p);
await sleep(1500); const db = JSON.parse(fs.readFileSync(FILE, 'utf8')), diff = [], rounds = {};
for (const p of P) { let d = 0; for (const e of db.events) if (e.username === p.u) { if (e.kind === 'spin' || e.kind === 'table') { d += Math.round((e.win - e.stake) * 100); rounds[p.role] = (rounds[p.role] || 0) + 1; } else if (['jackpot', 'bonus', 'mission', 'drop', 'cashback'].includes(e.kind) && e.kind !== 'bonus') d += Math.round((e.win || e.amount || 0) * 100); } p.d = p.b1 - p.b0 - d; if (p.d) diff.push(`${p.role} ${p.u}: ${p.d}`); }
const q = (v, x) => { const s = [...v].sort((a, b) => a - b); return Math.round(s[Math.min(s.length - 1, Math.floor(s.length * x))]); };
console.log(`\n${N} players, ${Math.round(took)} s, storage delay ${LAG} ms a call`); for (const [k, v] of Object.entries(stat)) if (k !== 'settle' && k !== 'state') console.log(`  ${k.padEnd(9)} ${String(v.length).padStart(5)} calls  p50 ${q(v, .5)} ms  p95 ${q(v, .95)} ms  max ${q(v, 1)} ms`);
const calls = Object.entries(during).filter(([k]) => !['register', 'state'].includes(k)).reduce((t, [, n]) => t + n, 0); console.log('  rounds', JSON.stringify(rounds), '· errors', JSON.stringify(errs), '· busy', busy, JSON.stringify(BZ), 'of', calls, '·', Math.round(calls / took), 'calls a second\n');
ok(!Object.keys(errs).length, 'no unexpected error', JSON.stringify(errs)); ok(busy / calls < .01, 'fewer than 1% of the calls refused as busy', (busy / calls * 100).toFixed(2) + '%');
ok(P.every(p => p.b1 >= 0), 'nobody is below zero'); ok(!diff.length, 'every cent is explained by the log, for each player', diff.slice(0, 6).join('; ')); ok(Object.keys(rounds).length === 7, 'all seven kinds of games were played', JSON.stringify(rounds));
for (const [k, lim] of [['poll', 900], ['bet', 1500], ['spin', 1200]]) ok(q(stat[k], .95) < lim, `95% of "${k}" answers under ${lim} ms`, q(stat[k], .95) + ' ms');
console.log(`\n${pass} passed, ${fail} failed`); srv.kill(); process.exit(fail ? 1 : 0);
