// r36.93: wrong-password limits, authenticator code, new devices, sessions, request limit. Own in-memory store, no server needed.
import http from 'node:http'; import fs from 'node:fs'; import crypto from 'node:crypto';
process.env.VGD_LOCAL_FILE = '/tmp/vgd-sec.json'; fs.rmSync('/tmp/vgd-sec.json', { force: true }); process.env.VGD_LIMITS = '1';
const [{ default: admin }, { default: play }, G, C, D] = await Promise.all([import('../demo-app/api/admin.js'), import('../demo-app/api/play.js'), import('../demo-app/api/_guard.js'), import('../demo-app/api/_core.js'), import('../demo-app/api/_db.js')]);
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + JSON.stringify(d))); };
const srv = http.createServer((q, r) => (q.url.includes('admin') ? admin : play)(q, r)).listen(0); await new Promise(r => srv.on('listening', r)); const U = 'http://localhost:' + srv.address().port;
const go = async (api, a, args = {}, { ip = '1.1.1.1', tok, ua = 'Mozilla/5.0 (Linux; Android 14) Chrome/120' } = {}) => { const r = await fetch(`${U}/api/${api}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-real-ip': ip, 'user-agent': ua, ...(tok ? { Authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify({ a, ...args }) }); return { s: r.status, ...(await r.json()) }; };
const did = () => crypto.randomBytes(16).toString('hex'), mk = async (u, role) => { const salt = C.randHex(16); await D.putDoc('admin', u, { username: u, role, salt, pass: await C.hashPw('Right123x', salt), created: 1, disabled: false, mustChange: false }, { create: true }); };
await mk('boss', 'owner'); await mk('helper', 'support'); const mine = did();
ok(G.totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', Math.floor(59 / 30)) === '287082' && G.totp('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ', Math.floor(1111111109 / 30)) === '081804', 'the code matches the published RFC 6238 examples');
let r = await go('admin', 'login', { username: 'boss', password: 'Right123x', did: mine }); const T1 = r.token; ok(r.s === 200 && T1, 'the right password signs in', r);
ok(!(await go('admin', 'alerts', {}, { tok: T1 })).rows.length, 'the first known device raises no alert');
{ const R = await Promise.all(Array.from({ length: 20 }, () => go('admin', 'login', { username: 'boss', password: 'guess' }, { ip: '6.6.6.6' }))); ok(R.filter(x => x.s === 401).length <= 5 && R.some(x => x.code === 'locked'), '20 guesses at the same moment: at most 5 are checked', R.map(x => x.s)); }
r = await go('admin', 'login', { username: 'boss', password: 'Right123x' }, { ip: '6.6.6.6' }); ok(r.s === 429 && r.p.m <= 15, 'while locked even the right password is refused there', r);
r = await go('admin', 'login', { username: 'boss', password: 'Right123x', did: mine }); ok(r.s === 200, 'the owner still gets in from his own connection', r);
ok((await go('admin', 'alerts', {}, { tok: T1 })).rows.some(x => /wrong attempts/.test(x.reason) && x.severity === 'high'), 'the lock shows in Alerts');
{ const real = Date.now; Date.now = () => real() + 16 * 60e3; r = await go('admin', 'login', { username: 'boss', password: 'Right123x', did: mine }, { ip: '6.6.6.6' }); Date.now = real; ok(r.s === 200, 'after 15 minutes that connection may try again', r); }
r = await go('admin', 'login', { username: 'boss', password: 'Right123x', did: did() }, { ip: '2.2.2.2', ua: 'Mozilla/5.0 (Windows NT 10.0) Firefox/121' }); const T2 = r.token;
ok((await go('admin', 'alerts', {}, { tok: T1 })).rows.some(x => /New device.*Firefox on Windows/.test(x.reason)), 'a new device raises an alert');
r = await go('admin', 'mySessions', {}, { tok: T1 }); const other = r.rows.find(x => /Firefox/.test(x.dev)); ok(other && r.rows.filter(x => x.current).length === 1, 'the signed-in devices are listed', r);
await go('admin', 'endMySession', { id: other.id }, { tok: T1 }); ok((await go('admin', 'me', {}, { tok: T2 })).s === 401, 'a device can be signed out from another one');
ok((await go('admin', 'code2Start', { password: 'nope' }, { tok: T1 })).s === 400, 'the phone code needs the password first');
const st = await go('admin', 'code2Start', { password: 'Right123x' }, { tok: T1 }), step = () => Math.floor(Date.now() / 30e3); ok(/^otpauth:\/\/totp\//.test(st.uri) && st.secret.length === 32, 'a key is made for the authenticator app');
ok((await go('admin', 'login', { username: 'boss', password: 'Right123x', did: mine })).s === 200, 'until it is confirmed the sign-in stays as before');
ok((await go('admin', 'code2On', { code: '000000' }, { tok: T1 })).code === 'bad2', 'a wrong code does not switch it on');
const c0 = G.totp(st.secret, step()), on = await go('admin', 'code2On', { code: c0 }, { tok: T1 }); ok(on.codes?.length === 10 && on.admin.code2, 'the right code switches it on, with 10 recovery codes', on);
const raw = fs.readFileSync('/tmp/vgd-sec.json', 'utf8'); ok(!raw.includes(st.secret) && !on.codes.some(c => raw.includes(c)) && !raw.includes('6.6.6.6') && !raw.includes(mine), 'key, codes, addresses and device numbers are not stored in the clear');
r = await go('admin', 'login', { username: 'boss', password: 'Right123x', did: mine }); ok(r.code === 'need2' && !r.token, 'now the password alone is not enough', r);
r = await go('admin', 'login', { username: 'boss', password: 'Right123x', code: c0, did: mine }); ok(r.code === 'bad2', 'a code already used is refused', r);
r = await go('admin', 'login', { username: 'boss', password: 'Right123x', code: G.totp(st.secret, step() + 1), did: mine }); ok(r.token, 'password and a fresh code sign in', r); const T3 = r.token;
r = await go('admin', 'login', { username: 'boss', password: 'Right123x', code: on.codes[0].toLowerCase(), did: mine }); ok(r.token, 'a recovery code signs in', r);
r = await go('admin', 'login', { username: 'boss', password: 'Right123x', code: on.codes[0], did: mine }); ok(r.code === 'bad2', 'but only once', r);
{ const S = []; for (let i = 0; i < 9; i++) { S.push((await go('admin', 'login', { username: 'boss', password: 'Right123x', code: '12345' + i, did: did() }, { ip: '7.7.7.7' })).code); await go('admin', 'login', { username: 'boss', password: 'Right123x' }, { ip: '7.7.7.7' }); } ok(S.filter(x => x === 'bad2').length <= 5 && S.at(-1) === 'locked', 'guessing the code is stopped too, also with the password sent in between', S); }
ok((await go('admin', 'code2Off', { password: 'Right123x', code: on.codes[1] }, { tok: T3 })).admin?.code2 === false, 'it can be switched off with password and code');
ok((await go('admin', 'admins', {}, { tok: (await go('admin', 'login', { username: 'helper', password: 'Right123x', did: did() }, { ip: '3.3.3.3' })).token })).s === 403, 'roles still hold');
ok((await go('admin', 'constructor')).s === 404 && (await go('play', 'constructor')).s === 404, 'only real actions can be called');
// players
r = await go('play', 'register', { username: 'player1', email: 'p1@x.co', password: 'Player123', confirm: 'Player123', adult: true, dob: '1990-01-01', did: mine }); const P1 = r.token; ok(P1 && !JSON.stringify(r.account).includes('devs'), 'a player signs up; the device list is not sent out', r);
{ const S = []; for (let i = 0; i < 7; i++) S.push((await go('play', 'login', { username: 'player1', password: 'x' + i }, { ip: '8.8.8.8' })).s); ok(S.filter(x => x === 400).length === 5 && S.at(-1) === 429, 'player sign-in: 5 wrong tries, then a pause', S); }
r = await go('play', 'login', { username: 'player1', password: 'Player123', did: did() }, { ip: '9.9.9.9' }); ok(r.token && /New sign-in/.test(JSON.stringify(r.account)) || /New sign-in/.test(JSON.stringify(await go('play', 'me', {}, { tok: P1 }))), 'the player is told about a sign-in from a new device');
await go('play', 'pin', { pin: '123456' }, { tok: P1 }); r = await go('play', 'login', { username: 'player1', password: 'Player123', did: mine }, { ip: '4.4.4.4' }); ok(r.needPin, 'a PIN is still asked for', r);
r = await go('play', 'login', { username: 'player1', password: 'Player123', pin: '123456', did: mine }, { ip: '4.4.4.4' }); ok(r.token, 'and accepted', r);
{ const S = []; for (let i = 0; i < 24; i++) S.push((await go('play', 'register', { username: 'bulk' + i, email: `b${i}@x.co`, password: 'Player123', confirm: 'Player123', adult: true, dob: '1990-01-01' }, { ip: '5.5.5.5' })).s); ok(S.filter(x => x === 200).length <= 20 && S.at(-1) === 429, 'mass sign-ups from one connection are stopped', S); }
{ const S = await Promise.all(Array.from({ length: 120 }, () => go('play', 'me', {}, { tok: P1 }))); ok(S.some(x => x.s === 429) && S.filter(x => x.s === 200).length >= 50, 'a flood of requests is slowed down', S.filter(x => x.s === 200).length); }
{ await new Promise(q => setTimeout(q, 3500)); const S = []; for (let i = 0; i < 40; i++) { S.push((await go('play', 'me', {}, { tok: P1 })).s); await new Promise(q => setTimeout(q, 100)); } ok(S.every(x => x === 200), 'ten requests a second, faster than turbo play, are never slowed down', S); }
srv.close(); console.log(`\n${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
