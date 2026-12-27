// Client state. Real-mode accounts live on the server (/api/play); this file keeps a copy of the
// logged-in account, the public settings and the jackpot meters. Demo mode stays in this browser.
import { setCovers, ownCover } from './registry.js';
import { GAMES, JACKPOTS, MISSIONS, VIP, WHEEL, PROMOS } from './data.js';
import { setLang, pickLang, money } from './i18n.js';

const KEY = 'vegas-games-demo-v2';
const listeners = new Set();
const blank = () => ({ token: null, account: null, guest: { demo: 5000, favorites: [] }, settings: { sound: true, speed: 1, useFree: true, motion: 'system', motionV: 2 } });
let S;
let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch {}
// r37.21 the owner's preview ("see it as a player"): a sample account from the server; nothing is read from or written to the account of this browser
export let VIEW = null; try { const u = new URLSearchParams(location.search), q = u.get('viewas'); if (q) { sessionStorage.setItem('vg-view', q); sessionStorage.setItem('vg-viewl', u.get('l') === 'ro' ? 'ro' : 'en'); history.replaceState(null, '', location.pathname + location.hash); } VIEW = sessionStorage.getItem('vg-view'); } catch {}
if (VIEW) { let l = 'en'; try { l = sessionStorage.getItem('vg-viewl') || 'en'; } catch {} raw = { settings: { motionV: 2, ...raw?.settings, lang: l } }; }
export const viewEnd = () => { try { sessionStorage.removeItem('vg-view'); } catch {} location.href = '/'; };
try { S = { ...blank(), ...raw }; } catch { S = blank(); }
S.settings = { ...blank().settings, ...S.settings };
// Motion v1 had 'standard' (still followed the phone's Reduce Motion) and 'reduced'. v2 adds an explicit
// System / Standard / Reduced choice: old 'standard' behaved like System, so it becomes 'system';
// an old explicit 'reduced' is kept.
if (!VIEW && raw?.settings && raw.settings.motionV !== 2) { if (S.settings.motion !== 'reduced') S.settings.motion = 'system'; S.settings.motionV = 2; try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
let pub = { promos: PROMOS, wheel: { cooldownHours: 24, segments: WHEEL }, missions: MISSIONS.filter(m => !m.off), vip: VIP, welcome: { signupCash: 1000, signupBonus: 250, bonus: 2500, freeSpins: 400, fsStake: 0.2 }, jackpots: JACKPOTS, maintenance: { on: false }, announcement: '', maxTopup: 5000 };
let P = Object.fromEntries(Object.entries(JACKPOTS).map(([k, j]) => [k, { ...j.seed }]));

export function save() {
  if (!VIEW) try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  listeners.forEach(f => f());
}
export const onChange = f => (listeners.add(f), () => listeners.delete(f));
export const state = () => S;
export const settings = () => S.settings;
export const motionPref = () => ['system', 'standard', 'reduced'].includes(S.settings.motion) ? S.settings.motion : 'system';
// Reduced = short reveal instead of rolling reels. System follows the phone's Reduce Motion setting.
export const isReduced = () => { const m = motionPref(); return m === 'reduced' || (m === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches); };
export const conf = () => pub;
const setHide = h => { if (h && h.join() !== (pub.casino?.hide || []).join()) { pub.casino = { hide: h }; dispatchEvent(new Event('vg:hide')); } };
export const tcov = id => { const c = ownCover('t:' + id); return c ? '/' + c : `/assets/tables/${id}-cover.webp`; };   // r37.20 cover of a table or instant game
export const hid = k => (pub.casino?.hide || []).includes(k);   // r37.15: a casino game the owner has hidden
export const me = () => S.account;
export const round2 = v => Math.round(v * 100) / 100;
// amounts in the chosen language (EUR always): €1,234.50 · 1.234,50 € · 1 234,50 €
export const fmt = v => money(v);
export const fmt0 = v => money(Math.round(Number(v) || 0), undefined, 0);
// Language: the account's choice when signed in (kept on the server), else this browser's choice.
export const langPref = () => pickLang(S.account?.lang || S.settings.lang || 'en');
let roP = null;
export function applyLang() {
  setLang(langPref()); if (typeof document === 'undefined') return;   // Romanian: the texts written straight into the pages are swapped by js/ro.js, loaded only then
  if (langPref() === 'ro') (roP ||= import('./ro.js')).then(m => langPref() === 'ro' && m.startRo()).catch(() => { roP = null; }); else roP?.then(m => langPref() !== 'ro' && m.stopRo()).catch(() => {});
}
export async function saveLang(l) {
  S.settings.lang = pickLang(l); save(); applyLang();
  if (S.token) await api('profile', { lang: S.settings.lang });
  applyLang();
}
applyLang();
export const applyHide = () => { if (typeof document !== 'undefined') document.documentElement.classList.toggle('nobal', !!S.settings.hideBal); };   // r37.24 the balance as dots
export const EYE = () => { const h = !!S.settings.hideBal; return `<button type="button" class="eyeb" data-eyeb aria-pressed="${h}" aria-label="${h ? 'Show my balance' : 'Hide my balance'}"><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.600-6.500 10-6.500S22 12 22 12s-3.600 6.500-10 6.500S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${h ? '<path d="M4 4l16 16"/>' : ''}</svg></button>`; };
applyHide();
export const applySuits = () => { if (typeof document !== 'undefined') document.documentElement.classList.toggle('s4', !!S.settings.suits4); }; applySuits();   // r37.23 four-colour cards
export const total = a => round2((a?.cash || 0) + (a?.bonus || 0));

// ---------- server ----------
export class ApiError extends Error {}
export const offline = e => e instanceof ApiError && !e.status;
export async function api(a, args = {}, opts = {}) {
  if (VIEW && !['pub', 'pools', 'viewAs'].includes(a)) { if (a === 'me' && S.account) return { account: S.account }; const e = new ApiError('This is a preview: nothing is played or saved.'); e.code = 'view'; e.status = 409; throw e; }
  let r;
  const ac = new AbortController(), to = opts.timeout ? setTimeout(() => ac.abort(), opts.timeout) : 0;
  try {
    r = await fetch('/api/play', { method: 'POST', signal: ac.signal, headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}) }, body: JSON.stringify({ a, ...args }) });
  } catch { throw new ApiError('No connection. Check your internet and try again.'); }
  finally { clearTimeout(to); }
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && S.token) { S.token = null; S.account = null; save(); }
  if (!r.ok) { const e = new ApiError(j.error || 'Something went wrong.'); e.status = r.status; e.needPin = j.needPin; e.code = j.code; e.p = j.p; throw e; }
  if (j.account) { S.account = j.account; if (j.account.lang && j.account.lang !== S.settings.lang) { S.settings.lang = j.account.lang; } save(); applyLang(); }
  return j;
}
function applyPub(j) {
  pub = { ...pub, ...j }; setCovers(pub.covers);
  if (j.pools) P = j.pools;
  for (const g of GAMES) {
    const c = j.games?.[g.id]; if (!c) continue;
    g.enabled = c.enabled !== false; g.badge = c.badge ?? g.badge; g.order = c.order ?? 0; g.title = c.title || g.title;
    g.minBet = c.minBet ?? g.minBet ?? 0.2; g.maxBet = c.maxBet ?? g.maxBet ?? 100; g.payout = c.payout ?? 100; g.jackpot = c.jackpot || 'vegas';   // r36.73: the owner picks each slot's jackpot
  }
  GAMES.sort((x, y) => (x.order ?? 0) - (y.order ?? 0));
}
const viewBar = kind => { const b = document.createElement('div'); b.className = 'viewbar'; b.setAttribute('role', 'status'); b.innerHTML = `<span><b>Preview</b> <i></i></span><button type="button">Close</button>`; b.querySelector('i').textContent = { guest: 'A visitor without an account', new: 'A new player', regular: 'A regular player', vip: 'A VIP player' }[kind] || 'This preview link has expired. Open a new one from the admin.'; b.querySelector('button').onclick = viewEnd; document.body.append(b); };
let mtNow = null; export const onClock = f => { mtNow = f; };   // r37.26
export async function init() {
  // the public settings and the account are asked for at the same time (two round trips in a row slowed the first screen)
  const early = window.__pre?.pub; if (window.__pre) window.__pre.pub = null;   // used once
  const earlyPub = early ? early.then(r => { if (!r.ok) throw new Error('pub'); return r.j; }) : null;
  const [pub, mine] = await Promise.allSettled([earlyPub ? earlyPub.catch(() => api('pub')) : api('pub'), VIEW ? api('viewAs', { key: VIEW }) : S.token ? api('me') : Promise.resolve()]);
  if (VIEW) { if (mine.status === 'fulfilled') { S.account = mine.value.account; viewBar(mine.value.kind); } else { try { sessionStorage.removeItem('vg-view'); } catch {} viewBar(''); } }
  if (pub.status === 'fulfilled') applyPub(pub.value);
  if (mine.status === 'rejected' && mine.reason?.status === 401) { S.token = null; S.account = null; }
  save();
  setInterval(async () => { try { const j = await api('pools'); P = j.pools; setHide(j.hide); if (j.mt) { const o = JSON.stringify([pub.maintenance?.on, pub.maintenance?.message, pub.maintenance?.plan]); pub.maintenance = j.mt; mtNow?.(j.mt.now); if (o !== JSON.stringify([j.mt.on, j.mt.message, j.mt.plan])) dispatchEvent(new Event('vg:mt')); } listeners.forEach(f => f()); } catch {} }, 5000);
  setInterval(() => { if (S.token && document.visibilityState === 'visible') api('me').catch(() => {}); }, 60000);
}
export const visibleGames = () => GAMES.filter(g => g.enabled !== false);

// ---------- auth ----------
export const pwChecks = p => ({ len: p.length >= 8, mix: /\d/.test(p) && /[A-Za-z]/.test(p), up: /[A-Z]/.test(p) });
export async function register(f) { const j = await api('register', { ...f, did: deviceId() }); S.token = j.token; save(); return j.account; }
// r36.93: a random number that lets the server recognise this browser at sign-in (it stores only a scrambled form of it)
export function deviceId() { let d = ''; try { d = localStorage.getItem('vg-did') || ''; if (!/^[a-f0-9]{32}$/.test(d)) { d = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('vg-did', d); } } catch {} return d; }
export async function login(f) { const j = await api('login', { ...f, did: deviceId() }); S.token = j.token; save(); return j.account; }
export async function passkeyIn(f) { const j = await api('pkIn', { ...f, did: deviceId() }); S.token = j.token; save(); return j.account; }   // r37.23
export async function logout() { try { await api('logout'); } catch {} S.token = null; S.account = null; save(); }

export const unread = () => me()?.notes?.filter(n => !n.read).length || 0;

// ---------- VIP ----------
export function tierOf(points) { const v = pub.vip || VIP; let t = v[0]; for (const x of v) if (points >= x.at) t = x; return t; }
export function nextTier(points) { return (pub.vip || VIP).find(v => v.at > points) || null; }
export function topupUsed(a, period) {
  const span = { daily: 864e5, weekly: 7 * 864e5, monthly: 30 * 864e5 }[period];
  return round2((a.credits || []).filter(c => Date.now() - c.at < span).reduce((s, c) => s + c.amount, 0));
}

// ---------- jackpots ----------
export const pools = () => P;
export const setPools = p => { if (p) { P = p; listeners.forEach(f => f()); } };

// ---------- favorites ----------
export function favs() { return me()?.favorites || S.guest.favorites; }
export function toggleFav(id) {
  const list = favs(), i = list.indexOf(id), on = i < 0;
  if (on) list.unshift(id); else list.splice(i, 1);
  if (me()) api('profile', { fav: id }).catch(() => {});
  save(); return on;
}

// ---------- missions ----------
export function missionState(a, m) {
  const s = a.missions?.[m.id];
  if (!s) return { status: 'available', progress: 0 };
  if (s.claimed) return { ...s, status: 'history' };
  if (s.progress >= m.goal) return { ...s, status: 'complete' };
  if (Date.now() > s.started + m.hours * 36e5) return { ...s, status: 'expired' };
  return { ...s, status: 'active' };
}
