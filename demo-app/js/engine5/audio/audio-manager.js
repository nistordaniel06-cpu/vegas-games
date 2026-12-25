// AudioManager: the one audio API of the five games (Web Audio, no files, no libraries).
//   const audio = new AudioManager('sweet-tumble');
//   await audio.unlock();            // from a tap/click (browsers block audio before a gesture)
//   audio.startMusic(); audio.onSpinStart(); audio.onReelStop(2); audio.onWin(12.5) ...
// Events: onSpinStart, onReelStop(i), onWildExpand, onWin(multiple), onBigWin(multiple), onSpecial, onScatter,
//         onGambleWin, onGambleLose, onTumble, onSymbolPop, onBombLand, onExplosion, onFireworks, onHoldLock, onHoldRespin, onBonusEnd.
// Win tiers: onWin(multiple of the bet) picks win / big (>=10x) / mega (>=50x) for the game's own theme.
import { Synth } from './synth.js';
import { THEMES, DEFAULT } from './themes.js';
import { themeFor } from './slot-themes.js';
import { LOBBY_MUSIC, startAmbience } from './lobby.js';

export const TIERS = { big: 10, mega: 50 };
const WIN_EVENTS = new Set(['win', 'bigWin', 'megaWin', 'tick', 'coin']);
export const winTier = m => m >= TIERS.mega ? 'megaWin' : m >= TIERS.big ? 'bigWin' : 'win';
const KEY = 'vg5:audio';

export class AudioManager {
  /** @param {string} gameId @param {{ctx?:BaseAudioContext, storage?:Storage, volume?:number}} [opts] ctx: inject an OfflineAudioContext (tests, previews) */
  constructor(gameId, opts = {}) {
    this.gameId = gameId; this.theme = { ...DEFAULT, ...(THEMES[gameId] || themeFor(gameId) || {}) };
    this.ctx = opts.ctx || null; this.outNode = opts.out || null; this.volume = opts.volume ?? 0.8;
    this.storage = opts.storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.muted = this._load();
    this.lobby = opts.lobby !== false;                         // background = the casino lobby ambience; { lobby:false } plays the game's own loop
    this.musicOn = false; this._bar = 0; this._timer = null; this._next = 0; this._amb = null;
    this.log = [];                                             // events played, newest last (tests, debugging)
    if (this.ctx) this._build();
  }
  _load() { try { return this.storage?.getItem(KEY) === 'muted'; } catch { return false; } }
  _save() { try { this.storage?.setItem(KEY, this.muted ? 'muted' : 'on'); } catch { /* storage may be blocked: the mute still works for this visit */ } }
  _build() {
    const c = this.ctx; this.master = c.createGain(); this.master.gain.value = this.muted ? 0 : this.volume;
    const comp = c.createDynamicsCompressor(); this.master.connect(comp); comp.connect(this.outNode || c.destination);
    this.music = c.createGain(); this.music.gain.value = 0.55; this.music.connect(this.master);
    this.S = new Synth(c, this.master); this.M = new Synth(c, this.music);
  }
  /** create/resume the audio context. Call from a user gesture. Returns false when audio is not available. */
  async unlock() {
    if (!this.ctx) {
      const C = globalThis.AudioContext || globalThis.webkitAudioContext; if (!C) return false;
      this.ctx = new C(); this._build();
    }
    if (this.ctx.state === 'suspended') await this.ctx.resume();
    return true;
  }
  get ready() { return !!this.ctx && !this.muted; }
  setMuted(m) {
    this.muted = !!m; this._save();
    if (this.master) { const g = this.master.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(this.muted ? 0 : this.volume, t, 0.03); }
  }
  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  /** play a theme event now (or at `at` seconds on the context clock) */
  play(name, arg, at) {
    this.log.push(name);
    if (!this.ctx || this.muted) return false;
    const fn = this.theme[name]; if (typeof fn !== 'function') return false;
    let S = this.S;
    // r36.22: a theme with long win music (cutOnSpin) plays each win on its own bus, faded out when the next spin
    // starts, so a win never keeps playing under the next round
    if (this.theme.cutOnSpin) {
      if (name === 'spinStart') this.cut();
      else if (WIN_EVENTS.has(name)) {
        const g = this.ctx.createGain(); g.connect(this.master); S = new Synth(this.ctx, g); S._noise = this.S.noiseBuf(); S._r = this.S._r;
        (this._cuts ||= []).push(g);
      }
    }
    const lv = this.theme.level?.[name];   // r37.08: a sound measured too loud or too quiet next to the other games
    if (lv) { const g = this.ctx.createGain(); g.gain.value = lv; g.connect(S.out); const Q = new Synth(this.ctx, g); Q._noise = S.noiseBuf(); Q._r = S._r; S = Q; }
    fn(S, at ?? this.ctx.currentTime + 0.01, arg); return true;
  }
  /** fade out the win music still playing (themes with cutOnSpin) */
  cut() {
    if (!this.ctx || !this._cuts?.length) return;
    const t = this.ctx.currentTime, gs = this._cuts; this._cuts = [];
    gs.forEach(g => { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.setTargetAtTime(0, t, 0.04); });
    setTimeout(() => gs.forEach(g => { try { g.disconnect(); } catch { /* already gone */ } }), 500);
  }
  onSpinStart() { return this.play('spinStart'); }
  onReelStop(i = 0) { return this.play('reelStop', i); }
  onWildExpand() { return this.play('wildExpand'); }
  onWin(multiple = 1) { return this.play(winTier(multiple), multiple); }
  onBigWin(multiple = TIERS.big) { return this.play(multiple >= TIERS.mega ? 'megaWin' : 'bigWin', multiple); }
  onSpecial() { return this.play('special'); }
  onScatter() { return this.play('scatter'); }
  onGambleWin() { return this.play('gambleWin'); }
  onGambleLose() { return this.play('gambleLose'); }
  onTumble() { return this.play('tumble'); }
  onSymbolPop() { return this.play('pop'); }
  onBombLand() { return this.play('bombLand'); }
  onExplosion() { return this.play('explosion'); }
  onFireworks() { return this.play('fireworks'); }
  onHoldLock() { return this.play('holdLock'); }
  onHoldRespin() { return this.play('holdRespin'); }
  onBonusEnd() { return this.play('bonusEnd'); }
  onCoin() { return this.play('coin'); }
  onTick(i = 0) { return this.play('tick', i); }

  // ---- background music: a looping bar generator scheduled a little ahead of the clock ----
  startMusic() {
    if (this.musicOn || !this.ctx) return; this.musicOn = true; this._bar = 0; this._next = this.ctx.currentTime + 0.1;
    if (this.lobby) { try { this._amb = startAmbience(this.ctx, this.music, this.M); } catch { this._amb = null; } }   // the room sound is a bonus: the lounge loop still plays without it
    const tick = () => {
      if (!this.musicOn) return;
      const m = this.lobby ? LOBBY_MUSIC : this.theme.music, spb = 60 / m.bpm;
      while (this._next < this.ctx.currentTime + 1.2) { if (!this.muted) m.bar(this.M, this._next, this._bar % m.bars, spb); this._next += spb * 4; this._bar++; }
    };
    tick(); this._timer = setInterval(tick, 250);
  }
  stopMusic() { this.musicOn = false; if (this._timer) clearInterval(this._timer); this._timer = null; if (this._amb) { try { this._amb.stop(); } catch {} this._amb = null; } }
  /** offline rendering of the lobby ambience: room sound plus `bars` bars of the lounge loop, from t */
  renderLobby(t, bars) { const spb = 60 / LOBBY_MUSIC.bpm, dur = bars * spb * 4; for (let i = 0; i < bars; i++) LOBBY_MUSIC.bar(this.M, t + i * spb * 4, i % LOBBY_MUSIC.bars, spb); startAmbience(this.ctx, this.music, this.M, { offline: true, t0: t }).render(t, dur); return dur; }
  /** schedule `bars` bars of the music from t (offline rendering) */
  renderMusic(t, bars) { const m = this.theme.music, spb = 60 / m.bpm; for (let i = 0; i < bars; i++) m.bar(this.M, t + i * spb * 4, i % m.bars, spb); return bars * spb * 4; }
}
