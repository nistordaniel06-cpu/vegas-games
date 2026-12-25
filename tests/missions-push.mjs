// Weekly missions are added to settings an admin already saved; tournament alerts can be switched off per account.
process.env.VGD_LOCAL_FILE = '/tmp/vgd-mp-' + Date.now() + '.json';
import http from 'node:http';
const { default: handler } = await import('../demo-app/api/play.js');
const core = await import('../demo-app/api/_core.js');
const srv = http.createServer((q, s) => handler(q, s)).listen(0); const BASE = 'http://localhost:' + srv.address().port;
let pass = 0, fail = 0; const ok = (c, m, d = '') => { c ? pass++ : fail++; console.log((c ? 'PASS ' : 'FAIL ') + m + (c ? '' : ' — ' + d)); };
const post = async (body, tok) => (await fetch(BASE + '/api/play', { method: 'POST', headers: { 'content-type': 'application/json', ...(tok ? { authorization: 'Bearer ' + tok } : {}) }, body: JSON.stringify(body) })).json();
// old saved settings: only two missions, one switched off by the admin
const def = core.defaultSettings();
await core.putDoc('cfg', 'settings', { ...def, missions: [{ ...def.missions[0], enabled: false }, def.missions[1]] });
const s = await core.settings(true);
ok(s.missions.some(m => m.id === 'wk-wager') && s.missions.some(m => m.id === 'wk-days') && s.missions.some(m => m.id === 'wk-variety'), 'the weekly missions are added to saved settings');
ok(s.missions.find(m => m.id === def.missions[0].id).enabled === false, 'a mission the admin switched off stays off');
ok(s.missions.filter(m => m.id === def.missions[1].id).length === 1, 'no duplicates');
const pub = await post({ a: 'pub' }); ok(pub.missions.some(m => m.id === 'wk-wager'), 'players see the weekly missions', JSON.stringify(pub.missions?.map(m => m.id)));
const u = 'mp' + Date.now() % 1e6; const tok = (await post({ a: 'register', username: u, email: u + '@x.io', password: 'Secret123', confirm: 'Secret123', adult: true, dob: '1990-01-01' })).token;
let r = await post({ a: 'mission', id: 'wk-wager', step: 'opt' }, tok); ok(r.account?.missions?.['wk-wager']?.progress === 0, 'a player can join a weekly mission', JSON.stringify(r).slice(0, 120));
r = await post({ a: 'pushPrefs', tour: false }, tok); ok(r.tour === false, 'tournament alerts can be switched off', JSON.stringify(r));
r = await post({ a: 'me' }, tok); ok(r.account.tourPush === false, 'the choice is kept on the account');
r = await post({ a: 'pushPrefs', tour: true }, tok); ok(r.tour === true, 'and back on');
console.log(`\n${pass} passed, ${fail} failed`); srv.close(); process.exit(fail ? 1 : 0);
