// Casino lobby ambience (background music of every game): renders offline, is audible but quiet, never clips, and runs live
// without errors; the music switch stops it. Chrome OfflineAudioContext / AudioContext: emulation of the audio engine, not a listening test on a phone.
import { chromium } from 'playwright-core';
import './age-patch.mjs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const PORT = 8794; let pass = 0, fail = 0;
const ok = async (m, f) => { try { await f(); pass++; console.log('PASS ' + m); } catch (e) { fail++; console.log('FAIL ' + m + ' — ' + e.message.split('\n')[0]); } };
const srv = spawn('node', [new URL('./serve.mjs', import.meta.url).pathname, new URL('../demo-app', import.meta.url).pathname, String(PORT)], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 900));
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message));
await p.goto(`http://localhost:${PORT}/#/`); await p.waitForTimeout(800);
const r = await p.evaluate(async () => {
  const { AudioManager } = await import('/js/engine5/audio/audio-manager.js');
  const RATE = 32000, out = { games: {} };
  const stat = buf => { const d = buf.getChannelData(0); let s = 0, pk = 0, z = 0; for (let i = 0; i < d.length; i++) { s += d[i] * d[i]; pk = Math.max(pk, Math.abs(d[i])); if (i && (d[i] < 0) !== (d[i - 1] < 0)) z++; } return { rms: Math.sqrt(s / d.length), pk, zcr: z / d.length }; };
  for (const id of ['sweet-tumble', 'golden-book', 'crown-bell-link-40', 'thunder-peak']) {
    const ctx = new OfflineAudioContext(2, RATE * 24, RATE), a = new AudioManager(id, { ctx, storage: null }); a.renderLobby(0.1, 6);
    out.games[id] = stat(await ctx.startRendering());
  }
  // r36.23: a casino floor — the lounge swing (104 bpm, 16 bars) and machines placed left and right (the two channels differ)
  { const { LOBBY_MUSIC } = await import('/js/engine5/audio/lobby.js'); out.music = [LOBBY_MUSIC.bpm, LOBBY_MUSIC.bars];
    const ctx = new OfflineAudioContext(2, RATE * 20, RATE), a = new AudioManager('sweet-tumble', { ctx, storage: null }); a.renderLobby(0.1, 8);
    const bf = await ctx.startRendering(), L = bf.getChannelData(0), Rr = bf.getChannelData(1); let dif = 0, all = 0; for (let i = 0; i < L.length; i++) { dif += (L[i] - Rr[i]) ** 2; all += (L[i] + Rr[i]) ** 2; } out.side = dif / all; }
  // live: start, run for a moment, stop
  const live = new AudioManager('sweet-tumble', { storage: null }); await live.unlock(); live.startMusic(); const t0 = live.ctx.currentTime;
  await new Promise(r => setTimeout(r, 1500)); out.liveAdvanced = live.ctx.currentTime > t0 + 0.5; out.liveOn = live.musicOn && !!live._amb;
  live.stopMusic(); out.liveStopped = !live.musicOn && !live._amb; await live.ctx.close();
  return out;
});
await ok('lobby ambience is audible but quiet in every game (-48 .. -22 dBFS RMS) and never clips', () => { for (const [id, s] of Object.entries(r.games)) { const db = 20 * Math.log10(s.rms); assert.ok(db > -48 && db < -22, id + ' ' + db.toFixed(1) + ' dB'); assert.ok(s.pk < 0.9, id + ' peak ' + s.pk); } });
await ok('every game plays the same lobby ambience as its background', () => { const v = Object.values(r.games).map(s => s.rms.toFixed(4)); assert.equal(new Set(v).size, 1, v.join()); });
await ok('r36.23: lounge swing at 104 bpm over 16 bars, and the machines sound from left and right', () => { assert.deepEqual(r.music, [104, 16]); assert.ok(r.side > 0.01, 'stereo ' + r.side); });
await ok('live: the room sound starts, the clock runs, and stopMusic ends it', () => { assert.ok(r.liveAdvanced && r.liveOn && r.liveStopped, JSON.stringify([r.liveAdvanced, r.liveOn, r.liveStopped])); });
await ok('no page errors', () => assert.equal(errs.length, 0, errs[0]));
await b.close(); srv.kill(); console.log(`${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
