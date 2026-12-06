// Local persistence: accounts, balances, history, missions, wheel, limits, jackpot pools.
// Everything lives in this browser's localStorage. Credits are virtual and have no money value.
import { JACKPOTS, TIERS, MISSIONS, VIP } from './data.js';

const KEY = 'vegas-games-demo-v1';
const listeners = new Set();
const blank = () => ({ accounts: {}, session: null, guest: { demo: 5000, favorites: [] }, pools: null, settings: { sound: true, speed: 1 } });

let S;
try { S = JSON.parse(localStorage.getItem(KEY)) || blank(); } catch { S = blank(); }
S = { ...blank(), ...S };
if (!S.pools) S.pools = Object.fromEntries(Object.entries(JACKPOTS).map(([k, j]) => [k, { ...j.seed }]));

let saveTimer = 0;
export function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }, 120);
  listeners.forEach(f => f());
}
export const onChange = f => (listeners.add(f), () => listeners.delete(f));
export const state = () => S;
export const settings = () => S.settings;
export const me = () => (S.session && S.accounts[S.session.toLowerCase()]) || null;
export const round2 = v => Math.round(v * 100) / 100;
export const fmt = v => (Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const fmt0 = v => (Number(v) || 0).toLocaleString('en-US', { maximumFractionDigits: 0 });

// ---------- auth ----------
async function hash(password, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations: 120000, hash: 'SHA-256' }, key, 256);
  return [...new Uint8Array(bits)].map(b => b.toString(16).padStart(2, '0')).join('');
}
const randHex = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');

export const pwChecks = p => ({ len: p.length >= 8, num: /\d/.test(p), up: /[A-Z]/.test(p) });

export async function register({ email, username, password, adult }) {
  username = username.trim(); email = email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Error('Enter a valid email address.');
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) throw Error('Username: 3–20 letters, numbers or underscores.');
  const c = pwChecks(password);
  if (!c.len || !c.num || !c.up) throw Error('Password needs 8+ characters, 1 number and 1 uppercase letter.');
  if (!adult) throw Error('You must be 18 or older and accept the terms.');
  const id = username.toLowerCase();
  if (S.accounts[id]) throw Error('This username is taken.');
  if (Object.values(S.accounts).some(a => a.email.toLowerCase() === email.toLowerCase())) throw Error('An account with this email already exists.');
  const salt = randHex(16);
  S.accounts[id] = {
    username, email, display: username, dob: '', salt, pass: await hash(password, salt), pin: null,
    created: Date.now(), cash: 1000, bonus: 250, freeSpins: 0, fsStake: 0.2, vip: 0, favorites: [...S.guest.favorites],
    spins: [], tx: [{ at: Date.now(), type: 'Sign-up bonus', amount: 1250, note: '1,000 CR cash + 250 CR bonus' }],
    missions: {}, wheel: { last: 0, streak: 0, lastDay: '' }, days: [], jpGames: [],
    limits: { daily: 0, weekly: 0, monthly: 0, pending: null }, reminder: 0, breakUntil: 0, excludedUntil: 0,
    notes: [{ at: Date.now(), text: 'Welcome to Vegas Games! 1,250 CR are in your account. Claim the welcome package on the home page.', read: false }],
    welcome: false, avatar: Math.floor(Math.random() * 6)
  };
  S.session = username;
  save();
  return S.accounts[id];
}

export async function login({ username, password, pin }) {
  const a = S.accounts[username.trim().toLowerCase()];
  if (!a || await hash(password, a.salt) !== a.pass) throw Error('Wrong username or password.');
  if (a.excludedUntil > Date.now()) throw Error('This account is self-excluded until ' + new Date(a.excludedUntil).toLocaleDateString('en-GB') + '.');
  if (a.pin) {
    if (!pin) { const e = Error('Enter your 6-digit login PIN.'); e.needPin = true; throw e; }
    if (await hash(pin, a.salt + 'pin') !== a.pin) { const e = Error('Wrong PIN.'); e.needPin = true; throw e; }
  }
  S.session = a.username; save(); return a;
}
export function logout() { S.session = null; save(); }

export async function changePassword(current, next) {
  const a = me();
  if (await hash(current, a.salt) !== a.pass) throw Error('Your current password is not correct.');
  const c = pwChecks(next);
  if (!c.len || !c.num || !c.up) throw Error('New password needs 8+ characters, 1 number and 1 uppercase letter.');
  a.pass = await hash(next, a.salt); note('Your password was changed.'); save();
}
export async function setPin(pin) {
  const a = me();
  if (pin === null) { a.pin = null; note('Two-step login PIN turned off.'); save(); return; }
  if (!/^\d{6}$/.test(pin)) throw Error('The PIN must be 6 digits.');
  a.pin = await hash(pin, a.salt + 'pin'); note('Two-step login PIN turned on.'); save();
}

export function note(text) { const a = me(); if (!a) return; a.notes.unshift({ at: Date.now(), text, read: false }); a.notes = a.notes.slice(0, 60); save(); }
export const unread = () => me()?.notes.filter(n => !n.read).length || 0;

// ---------- balances ----------
export const total = a => round2((a?.cash || 0) + (a?.bonus || 0));
export function addTx(a, type, amount, extra = '') { a.tx.unshift({ at: Date.now(), type, amount: round2(amount), note: extra }); a.tx = a.tx.slice(0, 300); }
export function debit(a, amount) {
  if (total(a) + 1e-9 < amount) return false;
  const fromCash = Math.min(a.cash, amount);
  a.cash = round2(a.cash - fromCash); a.bonus = round2(a.bonus - (amount - fromCash));
  return true;
}
export function credit(a, amount, to = 'cash') { a[to] = round2(a[to] + amount); }

// Free credit top-ups, within the player's own limits.
export function topupUsed(a, period) {
  const now = Date.now(), span = { daily: 864e5, weekly: 7 * 864e5, monthly: 30 * 864e5 }[period];
  return a.tx.filter(t => t.type === 'Credits added' && now - t.at < span).reduce((s, t) => s + t.amount, 0);
}
export function addCredits(amount) {
  const a = me();
  amount = round2(amount);
  if (!(amount >= 1 && amount <= 5000)) throw Error('Choose between 1 and 5,000 CR.');
  applyPendingLimits(a);
  for (const p of ['daily', 'weekly', 'monthly']) {
    const lim = a.limits[p];
    if (lim && topupUsed(a, p) + amount > lim) throw Error(`This would go over your ${p} limit of ${fmt(lim)} CR.`);
  }
  credit(a, amount); addTx(a, 'Credits added', amount, 'Virtual credits, free of charge');
  save();
}

// Lower limits apply at once; higher ones after 24 hours.
export function setLimits(next) {
  const a = me(), now = Date.now(), pending = {};
  for (const p of ['daily', 'weekly', 'monthly']) {
    const v = Math.max(0, Math.round(Number(next[p]) || 0)), cur = a.limits[p];
    const lower = v !== 0 && (cur === 0 || v < cur);
    if (lower || v === cur) a.limits[p] = v; else pending[p] = v;
  }
  a.limits.pending = Object.keys(pending).length ? { at: now + 864e5, ...pending } : null;
  note(a.limits.pending ? 'Limit changes saved. Higher limits take effect in 24 hours.' : 'Your limits were updated.');
  save();
}
export function applyPendingLimits(a) {
  const p = a.limits.pending;
  if (p && Date.now() >= p.at) { for (const k of ['daily', 'weekly', 'monthly']) if (k in p) a.limits[k] = p[k]; a.limits.pending = null; save(); }
}

// ---------- VIP ----------
export function tierOf(points) { let t = VIP[0]; for (const v of VIP) if (points >= v.at) t = v; return t; }
export function nextTier(points) { return VIP.find(v => v.at > points) || null; }

// ---------- jackpots ----------
export const pools = () => S.pools;
export function tickPools() {
  for (const k of Object.keys(S.pools)) for (const t of TIERS) S.pools[k][t] = round2(S.pools[k][t] + Math.random() * { grand: .35, major: .12, minor: .03, mini: .01 }[t]);
  listeners.forEach(f => f());
}
export function contribute(group, bet) {
  const p = S.pools[group]; if (!p) return;
  p.grand = round2(p.grand + bet * .004); p.major = round2(p.major + bet * .003); p.minor = round2(p.minor + bet * .002); p.mini = round2(p.mini + bet * .001);
}
export function awardJackpot(group, tier) {
  const amount = S.pools[group][tier];
  S.pools[group][tier] = JACKPOTS[group].seed[tier];
  save();
  return amount;
}
setInterval(() => { tickPools(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }, 2500);

// ---------- favorites ----------
export function favs() { return me()?.favorites || S.guest.favorites; }
export function toggleFav(id) {
  const list = favs(), i = list.indexOf(id);
  if (i >= 0) list.splice(i, 1); else list.unshift(id);
  save(); return i < 0;
}

// ---------- missions ----------
export function missionState(a, m) {
  const s = a.missions[m.id];
  if (!s) return { status: 'available', progress: 0 };
  if (s.claimed) return { ...s, status: 'history' };
  if (s.progress >= m.goal) return { ...s, status: 'complete' };
  if (Date.now() > s.started + m.hours * 36e5) return { ...s, status: 'expired' };
  return { ...s, status: 'active' };
}
export function optIn(id) {
  const a = me(); a.missions[id] = { started: Date.now(), progress: 0, seen: [], days: [] }; save();
}
export function claimMission(m) {
  const a = me(), s = a.missions[m.id];
  if (!s || s.claimed || s.progress < m.goal) return;
  s.claimed = Date.now();
  giveReward(a, m.reward, 'Mission: ' + m.title);
  save();
}
export function giveReward(a, r, why) {
  if (r.kind === 'bonus') { credit(a, r.value, 'bonus'); addTx(a, 'Bonus', r.value, why); note(`${why}: +${fmt(r.value)} CR bonus.`); }
  if (r.kind === 'fs') { a.freeSpins += r.value; addTx(a, 'Free spins', 0, `${r.value} free spins · ${why}`); note(`${why}: +${r.value} free spins (0.20 CR each).`); }
}

const today = () => new Date().toISOString().slice(0, 10);

// Called after every real-credit spin.
export function trackSpin(a, game, bet, win, freeSpin) {
  const day = today();
  if (!a.days.includes(day)) a.days.push(day);
  if (!a.jpGames.includes(game.id)) a.jpGames.push(game.id);
  if (!freeSpin) a.vip = round2(a.vip + bet); // 1 VIP point per credit wagered
  const done = [];
  for (const m of MISSIONS) {
    const s = a.missions[m.id];
    if (!s || s.claimed || s.progress >= m.goal || Date.now() > s.started + m.hours * 36e5) continue;
    if (m.game && m.game !== game.id) continue;
    if (m.type === 'spins' && (!m.min || bet >= m.min)) s.progress++;
    if (m.type === 'wager' && !freeSpin) s.progress = round2(Math.min(m.goal, s.progress + bet));
    if (m.type === 'bigwin' && win >= bet * 10) s.progress = 1;
    if (m.type === 'days') { if (!s.days.includes(day)) s.days.push(day); s.progress = s.days.length; }
    if (m.type === 'variety') { if (!s.seen.includes(game.id)) s.seen.push(game.id); s.progress = s.seen.length; }
    if (s.progress >= m.goal) done.push(m);
  }
  done.forEach(m => note(`Mission complete: ${m.title}. Claim your reward in Missions.`));
  return done;
}
