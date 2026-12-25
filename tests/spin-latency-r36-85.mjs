// r36.85: how long a real spin waits when the data service hangs now and then, and that nothing is lost by answering
// early. A fake data service (the local store behind HTTP, 25 ms per call, a share of the calls hanging 1.5 s) feeds a
// real API process. node tests/spin-latency-r36-85.mjs [path of another demo-app to compare]
import http from 'node:http'; import { spawn } from 'node:child_process'; import path from 'node:path'; import fs from 'node:fs';
const HERE = path.dirname(new URL(import.meta.url).pathname), APP = path.resolve(process.argv[2] || HERE + '/../demo-app'), N = +process.env.N || 250, HANG = 0.02;
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const F = `/tmp/lat-${process.pid}.json`; process.env.VGD_LOCAL_FILE = F;
const DB = await import(HERE + '/../demo-app/api/_db.js');   // no service variables here: the local store
let seed = 42; const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648; let hang = 0, open = 0, wrong = null;
const svc = http.createServer(async (q, r) => { let b = ''; for await (const c of q) b += c; const { p_op, p_args } = JSON.parse(b); open++;
  const h = rnd() < hang ? 1500 : 0, late = h && rnd() < .5;   // half of the hangs come after the write was already done
  await new Promise(x => setTimeout(x, 25 + (late ? 0 : h)));
  try { const v = await DB.call(p_op, p_args); if (late) await new Promise(x => setTimeout(x, h)); r.end(JSON.stringify(v ?? null)); } catch (e) { r.statusCode = 400; r.end(JSON.stringify({ message: e.message })); } open--; }).listen(0);
await new Promise(r => svc.on('listening', r));
// the API in its own process, with Vercel's "keep working after the answer" available
const boot = `globalThis[Symbol.for('@vercel/request-context')] = { get: () => ({ waitUntil: p => { Promise.resolve(p).catch(() => {}); } }) }; process.argv[2] = ${JSON.stringify(APP)}; process.argv[3] = '8799'; await import(${JSON.stringify(HERE + '/serve.mjs')});`;
const api = spawn('node', ['--input-type=module', '-e', boot, 'x', APP, '8799'], { env: { ...process.env, VGD_SUPABASE_URL: `http://127.0.0.1:${svc.address().port}`, VGD_SUPABASE_KEY: 'k', VGD_SECRET: 's' }, stdio: ['ignore', 'ignore', 'pipe'] });
let err = ''; api.stderr.on('data', d => { err += d; });
await new Promise(r => setTimeout(r, 1500));
const post = async (b, tok) => { const r = await fetch('http://127.0.0.1:8799/api/play', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:8765', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(b) }); return { status: r.status, ...(await r.json()) }; };
const u = 'lat' + process.pid, reg = await post({ a: 'register', username: u, email: u + '@test.local', password: 'Passw0rd!x', confirm: 'Passw0rd!x', password2: 'Passw0rd!x', dob: '1990-01-01', age: true, terms: true, adult: true, dob: '1990-01-01' }); if (!reg.token) { console.log('register', reg); process.exit(1); }
{ const d = await DB.getDoc('player', u); d.data.cash = 5000; await DB.putDoc('player', u, d.data, { if_version: d.version }); }
const pools0 = (await DB.getDoc('cfg', 'pools'))?.data; hang = HANG;
let bal = 5000 + ((await DB.getDoc('player', u)).data.bonus || 0), ms = [], stake = 0, bad = 0;
for (let i = 0; i < N; i++) {
  const t = performance.now(), nonce = `lat-${process.pid}-${i}`, r = await post({ a: 'spin', game: 'vegas-golden-bells-40', bet: 2, nonce }, reg.token); ms.push(performance.now() - t);
  if (r.status !== 200) { bad++; console.log(r); if (bad > 3) break; continue; }
  stake += 2; bal = Math.round((bal - 2 + r.total + (r.jackpot?.amount || 0) + (r.jackpots || []).reduce((x, j) => x + j.amount, 0) + (r.drop?.amount || 0)) * 100) / 100;
  const got = Math.round((r.account.cash + r.account.bonus) * 100) / 100; if (got !== bal) { bad++; if (!wrong) wrong = { i, got, bal, r: r.total }; bal = got; }
}
hang = 0; while (open) await new Promise(r => setTimeout(r, 50)); await new Promise(r => setTimeout(r, 2500));
const s = [...ms].sort((a, b) => a - b), q = p => Math.round(s[Math.floor(s.length * p)]);
console.log(`wait per spin: median ${q(.5)} ms · 95% ${q(.95)} ms · 99% ${q(.99)} ms · worst ${Math.round(s.at(-1))} ms · over 1 s: ${ms.filter(x => x > 1000).length} of ${N}`);
const ev = (await DB.call('events', { username: u, kind: 'spin', limit: 1000 })), nn = ev.map(e => e.meta.nonce);
ok(!bad, 'every answer carries the right balance (stake out, win in)', JSON.stringify(wrong));
ok(nn.length === N && new Set(nn).size === N, `every spin is in the history exactly once (${nn.length} of ${N})`);
const acc = (await DB.getDoc('player', u)).data; ok(Math.round((acc.cash + acc.bonus) * 100) / 100 === bal, 'the stored balance is the one shown');
const p1 = (await DB.getDoc('cfg', 'pools')).data, seedG = 0; const add = p1.bell.grand - (pools0?.bell.grand ?? 90000 * seedG); if (pools0) ok(Math.abs(add - stake * .004) < 0.011 * N, 'the jackpot meter got its share of every stake', String(add));
const again = await post({ a: 'spin', game: 'vegas-golden-bells-40', bet: 2, nonce: `lat-${process.pid}-${N - 1}` }, reg.token); ok(again.replayed && Math.round((again.account.cash + again.account.bonus) * 100) / 100 === bal, 'the same spin sent twice is not charged twice');
ok((await post({ a: 'spin', game: 'vegas-golden-bells-40', bet: 2 }, 'a'.repeat(64))).status === 401, 'a wrong session is refused');
{ const out = await post({ a: 'logout' }, reg.token); ok((await post({ a: 'spin', game: 'vegas-golden-bells-40', bet: 2, nonce: 'after-logout' }, reg.token)).status === 401, 'after signing out the account cannot spin (the read-ahead is only a hint)', JSON.stringify(out)); }
if (process.env.MAXMED) ok(q(.5) < +process.env.MAXMED, 'median under ' + process.env.MAXMED);
if (err) console.log('stderr:', err.slice(0, 300)); api.kill(); fs.rmSync(F, { force: true }); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
