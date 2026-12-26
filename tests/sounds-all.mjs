// Sound check for the whole casino: every slot (24) and table (3) has its own theme; every game's events render
// (Chrome OfflineAudioContext, so this is emulation of the audio engine, not a listening test on a phone).
// node tests/sounds-all.mjs [outDir]   -> writes one demo WAV and one music WAV per game
import { chromium } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { GAMES } from '../demo-app/js/data.js';
import { SLOT_IDS, TABLE_THEMES } from '../demo-app/js/engine5/audio/slot-themes.js'; import { THEMES } from '../demo-app/js/engine5/audio/themes.js';
const OUT = process.argv[2] || '/tmp/out/sounds-all', PORT = 8793;
fs.mkdirSync(OUT, { recursive: true });
let pass = 0, fail = 0; const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + e.message.split('\n')[0]); } };
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/#/`); await p.waitForTimeout(800);
const ids = [...SLOT_IDS, ...Object.keys(TABLE_THEMES)];
const EVENTS = ['spinStart', 'reelStop', 'win', 'bigWin', 'megaWin', 'special', 'gambleWin', 'gambleLose', 'scatter', 'coin', 'tick'];
const r = await p.evaluate(async ([ids, EVENTS]) => {
  const { AudioManager } = await import('/js/engine5/audio/audio-manager.js');
  const RATE = 22050, out = {};
  const stat = buf => { const d = buf.getChannelData(0); let s = 0, pk = 0, z = 0, last = 0, prev = 0; for (let i = 0; i < d.length; i++) { const v = d[i]; s += v * v; if (Math.abs(v) > pk) pk = Math.abs(v); if (Math.abs(v) > 0.01) last = i; if (i && (v >= 0) !== (prev >= 0)) z++; prev = v; } return { rms: Math.sqrt(s / d.length), peak: pk, dur: last / RATE, zcr: z / d.length }; };
  const wav = buf => { const d = buf.getChannelData(0), n = d.length, v = new DataView(new ArrayBuffer(44 + n * 2)); const w = (o, s) => [...s].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0))); w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, n * 2, true); for (let i = 0; i < n; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, d[i])) * 32767, true); let s = ''; const u = new Uint8Array(v.buffer); for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  for (const id of ids) {
    const per = {};
    for (const ev of EVENTS) { const ctx = new OfflineAudioContext(1, RATE * 6, RATE), a = new AudioManager(id, { ctx, storage: null }); a.play(ev, ev === 'win' ? 4 : ev === 'reelStop' ? 2 : 1, 0.05); per[ev] = stat(await ctx.startRendering()); }
    const ctx = new OfflineAudioContext(1, RATE * 24, RATE), a = new AudioManager(id, { ctx, storage: null });
    a.play('spinStart', 0, 0.2); [0, 1, 2, 3, 4].forEach(i => a.play('reelStop', i, 1 + i * 0.25)); a.play('win', 3, 3.5); a.play('bigWin', 20, 6); a.play('megaWin', 80, 10); a.play('special', 0, 15.5); a.play('gambleWin', 0, 19); a.play('gambleLose', 0, 20); a.play('coin', 0, 21); a.play('tick', 0, 21.5);
    const demo = await ctx.startRendering();
    const mctx = new OfflineAudioContext(1, RATE * 21, RATE), m = new AudioManager(id, { ctx: mctx, storage: null }); m.renderMusic(0.1, Math.ceil(20 / (240 / m.theme.music.bpm)));
    const mus = await mctx.startRendering();
    out[id] = { events: per, demo: wav(demo), music: wav(mus), music_stat: stat(mus), demo_stat: stat(demo) };
  }
  return out;
}, [ids, EVENTS]);
await ok('every slot of the catalog has its own theme, plus roulette, blackjack and poker', () => {
const slots = GAMES.map(g => g.id);   // r37.14: a slot's theme is in slot-themes.js or in themes.js
  for (const id of slots) assert.ok(SLOT_IDS.includes(id) || THEMES[id], id + ' has no theme');
  const own = new Map(); for (const id of slots) { const t = THEMES[id] || id; own.set(t, [...(own.get(t) || []), id]); } const shared = [...own.values()].filter(x => x.length > 1).map(x => x.sort().join(' ')); assert.deepEqual(shared.map(x => x.split(' ').every(y => /^burning-/.test(y)) || x.split(' ').every(y => /^vegas-golden-bells-/.test(y))), [true, true], 'only the Burning and the Golden Bells families share a theme: ' + shared.join(' | '));
  for (const t of ['roulette', 'blackjack', 'poker']) assert.ok(TABLE_THEMES[t], t);
});
await ok('every event of every game renders sound (not silent) and does not clip', () => {
  for (const [id, x] of Object.entries(r)) {
    for (const [ev, s] of Object.entries(x.events)) { assert.ok(s.peak > 0.02, `${id}/${ev} silent (peak ${s.peak})`); assert.ok(s.peak <= 1.0, `${id}/${ev} clips (${s.peak})`); }
    assert.ok(x.music_stat.rms > 0.002, id + ' music silent'); assert.ok(x.demo_stat.peak <= 1);
    fs.writeFileSync(`${OUT}/${id}-effects.wav`, Buffer.from(x.demo, 'base64')); fs.writeFileSync(`${OUT}/${id}-music.wav`, Buffer.from(x.music, 'base64'));
  }
});
await ok('no two games sound the same: spin, win, big win, mega win, special and music all differ', () => {
  for (const ev of ['spinStart', 'win', 'bigWin', 'megaWin', 'special']) { const sig = ids.map(i => `${r[i].events[ev].rms.toFixed(5)}:${r[i].events[ev].zcr.toFixed(4)}:${r[i].events[ev].dur.toFixed(2)}`); assert.equal(new Set(sig).size, ids.length, ev + ' repeats between games'); }
  const ms = ids.map(i => `${r[i].music_stat.rms.toFixed(5)}:${r[i].music_stat.zcr.toFixed(4)}`); assert.equal(new Set(ms).size, ids.length, 'music repeats');
});
await ok('a bigger win sounds bigger: mega lasts longer than big, big longer than a normal win (every game)', () => {
  for (const id of ids) { const e = r[id].events; assert.ok(e.bigWin.dur > e.win.dur, `${id}: big ${e.bigWin.dur} <= win ${e.win.dur}`); assert.ok(e.megaWin.dur > e.bigWin.dur, `${id}: mega ${e.megaWin.dur} <= big ${e.bigWin.dur}`); }
});
await ok('no page errors', () => assert.equal(errs.length, 0, errs.join('|')));
console.log(`${pass}/${pass + fail} passed — WAV files in ${OUT}`);
await b.close(); srv.kill(); process.exit(fail ? 1 : 0);
