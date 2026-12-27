// r37.20 the drawn dealer of each table: an invented character (own Canva art), who talks in a bubble and, when the phone has a
// voice for the player's language, out loud. It only repeats what the table already shows; it never decides or knows anything more.
import { esc, st, reduced } from './shell.js';
import { L } from './tt.js';
import { vol } from '../sound.js';
const WHO = { roulette: 'roulette', blackjack: 'blackjack', baccarat: 'baccarat', holdem: 'holdem', wheel: 'wheel', poker: 'poker' };
export const voiceOn = () => st.settings().sound !== false && st.settings().voice !== false;
// ---------- the voice: the phone's own speech, only with a voice of the right language (English words are never read by a Romanian voice)
const SS = () => window.speechSynthesis || null;
const pick = () => { const v = SS()?.getVoices?.() || [], l = L() ? 'ro' : 'en', m = v.filter(x => String(x.lang).toLowerCase().startsWith(l)); return m.find(x => x.localService) || m[0] || null; };
export const hasVoice = () => !!pick();
let lastSaid = '';
export function speak(text) {
  const s = SS(); if (!s || !voiceOn() || document.hidden || !vol()) return; const v = pick(); if (!v) return;
  try { s.cancel(); const u = new SpeechSynthesisUtterance(lastSaid = String(text).replace(/[·–—]/g, ', ').replace(/\s+/g, ' ')); u.voice = v; u.lang = v.lang; u.rate = 1.06; u.volume = Math.min(1, vol()); s.speak(u); } catch {}
}
export const hush = () => { try { SS()?.cancel(); } catch {} };
export function dealer(ctx) {
  const g = WHO[ctx.game]; if (!g) return; const q = s => ctx.stage.querySelector(s);
  const el = document.createElement('div'); el.className = 'dlr dlr-' + g; el.innerHTML = `<img src="/assets/tables/dealers/${g}.webp" alt="" draggable="false"><p class="dlr-b" aria-hidden="true" hidden></p>`;
  const show = () => ctx.root.classList.toggle('nodlr', st.settings().dealer === false); show();
  // behind the table where there is room for it; next to the wheel show; behind the roulette wheel while it turns
  const at = { roulette: () => q('.rl-mid'), blackjack: () => q('.lb-area') || q('.lx-area'), baccarat: () => q('.lx-area'), holdem: () => q('.lx-area'), wheel: () => q('.lx-area'), poker: () => q('.pk-table') }[g]();
  if (!at) return; if (g === 'roulette' || g === 'poker') at.prepend(el); else at.before(el);
  let t1 = 0, t2 = 0; const b = el.querySelector('.dlr-b');
  ctx.dlr = {
    refresh: show,
    /** text: what is said; mood: 'deal' leans forward, 'happy' jumps, 'sorry' tilts; mute: shown but not spoken */
    say(text, mood = '', { mute = false } = {}) {
      if (!ctx.alive || !text) return; b.innerHTML = esc(text).replace(/(\d)[–-](\d)/g, '$1\u2060–\u2060$2'); b.hidden = false; clearTimeout(t1); t1 = setTimeout(() => { b.hidden = true; }, 2600);
      if (!mute) speak(text); if (mood) ctx.dlr.mood(mood);
    },
    mood(m) { if (reduced()) return; el.classList.remove('deal', 'happy', 'sorry'); void el.offsetWidth; el.classList.add(m); clearTimeout(t2); t2 = setTimeout(() => el.classList.remove(m), 1500); }
  };
  ctx.onDestroy.push(() => { clearTimeout(t1); clearTimeout(t2); hush(); });
  if (ctx.dlrQ) { ctx.dlr.say(...ctx.dlrQ); ctx.dlrQ = null; }
}
