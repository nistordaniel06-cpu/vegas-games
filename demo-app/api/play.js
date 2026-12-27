// Player API: POST /api/play { a: action, ...args } with "Authorization: Bearer <token>" once logged in.
// Every Real-mode balance change happens here; the browser only shows results.
import * as GU from './_guard.js';
import * as SF from './_safety.js';
import { buildReels, spin as engineSpin, gambleDraw, FREE_SPINS } from '../js/engine.js';
import * as SY from './_symalbum.js';
import * as PK from './_perks.js';
import { RULES, playRound, kOf, resolveRound, publicRound } from '../js/v2/index.js';
import {
  cors, body, Fail, send, hashPw, randHex, rand, safeEq, checkPw, newSession, readSession, endSession, userHint, afterAnswer,
  settings, playSettings, gameFor, pools, creditWin, eligible, poolUpdate, pid, total, debit, note, tierOf, publicAccount, topupUsed, applyPendingLimits, cbRoll, weekMon, timeUp, tlimit, setTlimit, pingPlay,
  events, getDoc, putDoc, update, round2, now, DAY, STAKES, TIERS, liveBanners, devLabel, listSessions, rgCheck, rgTrack, rgUse, setRgLimits, applyPendingRg, RG_P, defaultFooter
} from './_core.js';
import { badgeOf, CASHBACK, CASHBACK_CAP } from '../js/data.js';
import { LANG_IDS } from '../js/i18n.js';
import * as PR from './_promo.js';
import * as DB from './_db.js';
import { mustOn, mustState, mustChance } from '../js/mustdrop.js';

const reelCache = new Map();
const reelsOf = g => { if (!reelCache.has(g.id)) reelCache.set(g.id, buildReels(g)); return reelCache.get(g.id); };
const dayKey = (t = now()) => new Date(t).toISOString().slice(0, 10);

// sign-up gift (play money): the owner can switch it off in the panel (Promotions → Welcome & sign-up)
const gift = s => s.welcome.signupOn === false ? { cash: 0, bonus: 0 } : { cash: s.welcome.signupCash || 0, bonus: s.welcome.signupBonus || 0 };
function newAccount(s, { username, email }) {
  const g = gift(s);
  return {
    username, email, display: username, dob: '', created: now(), status: 'active', blockReason: '',
    cash: g.cash, bonus: g.bonus, freeSpins: 0, fsStake: s.welcome.fsStake, vip: 0,
    favorites: [], missions: {}, wheel: { last: 0, streak: 0, lastDay: '' }, daily: { lastDay: '', streak: 0 }, days: [], jpGames: [], credits: [],
    limits: { daily: 0, weekly: 0, monthly: 0, pending: null }, reminder: 0, breakUntil: 0, excludedUntil: 0,
    notes: [{ at: now(), text: g.cash + g.bonus > 0 ? `Welcome to Vegas Games! €${(g.cash + g.bonus).toFixed(2)} are in your account.` : 'Welcome to Vegas Games!', read: false }],
    welcome: false, avatar: Math.floor(Math.random() * 6), feature: null, gamble: null, pendingWin: null, lastSeen: now(), adminNotes: []
  };
}

async function me(req) {
  const ses = await readSession(req, 'player');
  if (!ses) throw new Fail('Please log in again.', 401);
  return ses;
}
function playable(a, s) {
  if (s.maintenance?.on) throw new Fail(s.maintenance.message || 'Maintenance in progress.', 503);
  if (a.status === 'blocked' || a.status === 'closed') throw new Fail('Your account is blocked. Contact support.', 403);
  if (a.excludedUntil > now()) throw new Fail('Your account is self-excluded.', 403);
  if (a.breakUntil > now()) throw new Fail('You are on a break until ' + new Date(a.breakUntil).toUTCString() + '.', 403);
  if (timeUp(a)) throw new Fail('You reached your daily time limit. You can play again tomorrow.', 403, { code: 'timelimit' });
}
// Ends an unfinished gamble by paying it out.
function settleGamble(a) {
  if (a.gamble && a.gamble.amount > 0) creditWin(a, a.gamble.amount, a.gamble.share || 0);
  a.gamble = null; a.pendingWin = null;
}

function trackSpin(s, a, game, bet, win, freeSpin, bonus) {
  const day = dayKey();
  if (!a.days.includes(day)) a.days = [...a.days, day].slice(-60);
  if (!a.jpGames.includes(game.id)) a.jpGames.push(game.id);
  if (!freeSpin) a.vip = round2(a.vip + bet);
  const done = [];
  for (const m of s.missions) {
    const st = a.missions[m.id];
    if (!st || st.claimed || st.progress >= m.goal || now() > st.started + m.hours * 36e5) continue;
    if (m.game && m.game !== game.id || m.games && !m.games.includes(game.id)) continue;
    if (m.type === 'bonus' && bonus && !freeSpin) st.progress++;   // r36.87: bonuses started
    if (m.type === 'spins' && (!m.min || bet >= m.min)) st.progress++;
    if (m.type === 'wager' && !freeSpin) st.progress = round2(Math.min(m.goal, st.progress + bet));
    if (m.type === 'bigwin' && win >= bet * 10) st.progress = 1;
    if (m.type === 'days') { if (!st.days.includes(day)) st.days.push(day); st.progress = st.days.length; }
    if (m.type === 'variety') { if (!st.seen.includes(game.id)) st.seen.push(game.id); st.progress = st.seen.length; }
    if (st.progress >= m.goal) done.push(m);
  }
  done.forEach(m => note(a, `Mission complete: ${m.title}. Claim your reward in Missions.`));
  return done.map(m => m.id);
}
function giveReward(a, r, why, ev) {
  if (r.kind === 'bonus') { a.bonus = round2(a.bonus + r.value); note(a, `${why}: +€${r.value.toFixed(2)} bonus.`); ev.push({ kind: 'bonus', username: a.username, amount: r.value, meta: { why } }); }
  if (r.kind === 'fs') { a.freeSpins += r.value; note(a, `${why}: +${r.value} free spins (€${a.fsStake.toFixed(2)} each).`); ev.push({ kind: 'bonus', username: a.username, amount: 0, meta: { why, freeSpins: r.value } }); }
}

const ANTE_BET = false;   // r36.9: Ante Bet switched off for every slot (owner's request)
const A = {};

A.pub = async () => {
  const [s, cc, hide, cov] = await Promise.all([playSettings(), import('./_cashier.js').then(C => C.cashierConfig()).catch(() => null), import('./_casino.js').then(C => C.hidden()).catch(() => []), import('./_covers.js').then(C => C.covers()).catch(() => ({}))]), news = await import('./_news.js').then(N => N.pub()).catch(() => null);   // r37.27
  const mailReset = (await HL()).mailOn();   // r36.99: the sign-in page offers the email link only when it can be sent
  const games = Object.fromEntries(Object.entries(s.games).map(([id, c]) => [id, { enabled: c.enabled, badge: badgeOf(id, c), order: c.order, minBet: c.minBet, maxBet: c.maxBet, title: c.title, jackpot: c.jackpot || 'vegas', payout: gameFor(s, id)?.payout ?? c.payout ?? 100 }]));
  // r37.04: the page says "real money" only while the wallet takes deposits; the two older footer notes that denied it are replaced
  const cash = !!cc?.enabled && !cc.test, F = /^Vegas Games is play-money entertainment\./.test(s.footer?.note || '') ? { ...s.footer, note: defaultFooter().note } : s.footer;
  return { games, ...(news ? { news } : {}), casino: { hide }, covers: cov, cash, mailReset, lobby: s.lobby, footer: F, season: ['christmas', 'easter', 'newyear'].includes(s.season) ? s.season : 'none', home: { hidden: s.home?.hidden || [] }, gotm: s.gotm?.id && gameFor(s, s.gotm.id)?.enabled !== false ? { id: s.gotm.id, note: s.gotm.note || '' } : null, shop: s.shop?.on ? { on: true, perEuro: s.shop.perEuro, perMission: s.shop.perMission, items: (s.shop.items || []).filter(x => x.on) } : { on: false }, refer: { on: !!s.refer?.on && (s.refer.inviter > 0 || s.refer.friend > 0) }, ticker: { on: s.ticker?.on !== false }, calendar: { on: !!s.calendar?.on && s.calendar.days.some(v => v > 0), days: s.calendar?.days || [] }, banners: liveBanners(s).map(({ id, first, img, title, strong, line, cta, link }) => ({ id, first, img, title, strong, line, cta, link })), promos: s.promos.filter(p => p.enabled), wheel: s.wheel, missions: s.missions.filter(m => m.enabled), welcome: s.welcome, sessionSummary: s.sessionSummary, vip: s.vip, jackpots: s.jackpots, maintenance: s.maintenance, announcement: s.announcement, maxTopup: s.maxTopup, pools: await pools() };
};
A.pools = async () => { const [p, hide] = await Promise.all([pools(), import('./_casino.js').then(C => C.hidden()).catch(() => null)]); const m = (await settings()).maintenance; return { pools: p, ...(hide ? { hide } : {}), mt: { on: m.on, message: m.message, plan: m.plan, now: now() } }; };   // r37.15: open apps learn what was hidden or shown

A.register = async (req, b) => {
  const s = await settings();
  if (s.maintenance?.on) throw new Fail(s.maintenance.message, 503);
  const username = String(b.username || '').trim(), email = String(b.email || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Fail('Enter a valid email address.');
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) throw new Fail('Username: 3–20 letters, numbers or underscores.');
  checkPw(b.password);
  if (b.password !== b.confirm) throw new Fail('Passwords must match.');
  if (!b.adult) throw new Fail('You must be 18 or older and accept the terms.');
  const dob = SF.checkDob(b.dob);   // r37.03: the server works out the age
  await GU.signupLimit(req);
  const id = pid(username);
  const dupe = await import('./_db.js').then(m => m.call('list', { col: 'player', q: email, limit: 20 }));
  if (dupe.rows.some(r => String(r.data.email).toLowerCase() === email.toLowerCase())) throw new Fail('An account with this email already exists.');
  const a = newAccount(s, { username, email }); a.dob = dob; SF.seeNet(a, req);
  if (b.ref) { const rid = pid(String(b.ref).slice(0, 20)); if (rid && rid !== id && (await getDoc('player', rid))) { a.refBy = rid; a.refN = 0; } }   // r36.46 invited by a friend
  a.salt = randHex(16); a.pass = await hashPw(b.password, a.salt); GU.seeDevice(a, req, b);
  try { await putDoc('player', id, a, { create: true }); } catch { throw new Fail('This username is taken.'); }
  { const g = gift(s); await events([{ kind: 'register', username: id }, ...(g.cash + g.bonus > 0 ? [{ kind: 'bonus', username: id, amount: g.cash + g.bonus, meta: { why: 'Sign-up' } }] : [])]); }
  // admin notice from an existing event source: a new registration
  await import('./_support.js').then(S => S.adminNotify('admin', { title: 'New player', body: `${username} created an account`, url: `#/players/${encodeURIComponent(id)}`, ref: 'reg-' + id })).catch(() => {});
  return { token: await newSession('player', id, 24 * 30, { dev: devLabel(req) }), account: publicAccount(a) };
};

A.login = async (req, b) => {
  const id = pid(b.username), d = await getDoc('player', id);
  // r36.93: 5 wrong tries (password or PIN) → 15 minutes pause
  let bad = null;
  const ok = await GU.guarded(req, 'player', id, async () => {
    if (!(await GU.checkPass(d?.data, b.password))) return false;
    if (d.data.pin && b.pin && !safeEq(await hashPw(String(b.pin), d.data.salt + 'pin'), d.data.pin)) { bad = 'pin'; return false; }
    return d.data.pin && !b.pin ? 'more' : true;
  }, { known: GU.knows(d?.data, b) });
  if (!ok) throw bad ? new Fail('Wrong PIN.', 400, { needPin: true }) : new Fail('Wrong username or password.');
  const a = d.data; mayEnter(a);
  if (a.pin) {
    if (!b.pin) throw new Fail('Enter your 6-digit login PIN.', 400, { needPin: true });
  }
  if (a.totp?.on) { if (!b.code) throw new Fail('Enter the 6-digit code from your phone.', 401, { code: 'need2' }); await SF.useCode2(req, id, b.code); }   // r37.03
  return enter(req, id, a, b);
};
// r37.23 the same doors for the password and for the passkey
function mayEnter(a) {
  if (a.status === 'closed') throw new Fail('This account was closed by its owner. Contact support to reopen it.', 403);
  if (a.status === 'blocked') throw new Fail('This account is blocked' + (a.blockReason ? ': ' + a.blockReason : '.'), 403);
  if (a.excludedUntil > now()) throw new Fail('This account is self-excluded until ' + new Date(a.excludedUntil).toLocaleDateString('en-GB') + '.', 403);
}
async function enter(req, id, a, b, also) {
  await update('player', id, x => { also?.(x); x.lastSeen = now(); SF.seeNet(x, req); if (GU.seeDevice(x, req, b)) note(x, `New sign-in on your account from ${devLabel(req)}. If this was not you, change your password.`); });
  return { token: await newSession('player', id, 24 * 30, { dev: devLabel(req) }), account: publicAccount(a) };
}
const PKY = () => import('./_passkey.js');
A.pkStart = async req => (await PKY()).signStart(req);
A.pkIn = async (req, b) => { const r = await (await PKY()).signCheck(req, b); mayEnter(r.a); return enter(req, r.u, r.a, b, r.used); };
A.passkey = async (req, b) => (await PKY()).manage(req, await me(req), b);
A.like = async (req, b) => { const { u } = await me(req); await (await import('./_extras.js')).like(u, b); return { account: publicAccount((await getDoc('player', u)).data) }; };   // r37.24
A.ignore = async (req, b) => { const { u } = await me(req); await (await import('./_extras.js')).ignore(u, b); return { account: publicAccount((await getDoc('player', u)).data) }; };
A.statement = async (req, b) => (await import('./_period.js')).statement((await me(req)).u, b.month);

A.logout = async req => { const ses = await readSession(req, 'player'); if (ses) await endSession(ses.id); return { ok: true }; };

A.me = async req => {
  const ses = await me(req);
  const r = await update('player', ses.u, a => { applyPendingLimits(a); a.lastSeen = now(); });
  if (r.missing) throw new Fail('Please log in again.', 401);
  if (r.data.status === 'blocked' || r.data.status === 'closed') throw new Fail('This account is blocked.', 401);
  return { account: publicAccount(r.data) };
};

let warmAt = 0;   // r36.57: 0 = first request of this server instance (cold start), for the slow-spin log
A.spin = async (req, b) => {
  const T0 = Date.now(), cold = !warmAt; warmAt = T0; const tm = {};
  const hint = userHint(req), ahead = hint ? getDoc('player', hint) : null; ahead?.catch(() => {});   // r36.85: the account is read while the session is checked
  const [ses, s] = await Promise.all([me(req), playSettings()]), g = gameFor(s, b.game); tm.auth = Date.now() - T0;
  if (!g || !g.enabled) throw new Fail('This slot is not available right now.');
  const reels = reelsOf(g), def = RULES[g.id], nonce = /^[\w-]{8,64}$/.test(b.nonce || '') ? b.nonce : null;
  let res, info, ev = [], round = null, refPay = null;
  const r = await update('player', ses.u, a => {
    // the same request again (retry after a lost answer): return the stored round, no new stake
    const seen = nonce && (a.rounds || []).find(x => x.nonce === nonce);
    if (seen) return { abort: true, replay: seen.res };
    playable(a, s); ev = [];
    if (def && a.pending?.[g.id]) throw new Fail('Your bonus in this game is still open. Finish it first.', 409);
    if (a.gamble || a.pendingWin) settleGamble(a);
    let stake = Number(b.bet), kind = 'paid', mult = 1;
    let buy = false, cost = null, ante = false, way = 0;
    let gk = g, share = 0;   // the game as this round pays it · share of the stake paid with withdrawable Cash
    if (a.feature) {
      if (a.feature.game !== g.id) throw new Fail(`Finish your free spins in ${gameFor(s, a.feature.game)?.title || 'the other slot'} first.`);
      stake = a.feature.bet; kind = 'feature'; mult = FREE_SPINS.mult;
      if (a.feature.pf != null) gk = { ...g, payout: a.feature.pf, payoutRev: a.feature.prv ?? 0, scale: g.baseScale * a.feature.pf / 100 };   // free spins pay with the factor they started with
    } else if (b.useFree && a.freeSpins > 0) { stake = a.fsStake || 0.2; kind = 'reward'; a.freeSpins--; }
    else {
      if (!STAKES.includes(stake) || stake < g.minBet || stake > g.maxBet) throw new Fail(`Stakes on this slot go from €${g.minBet.toFixed(2)} to €${g.maxBet.toFixed(2)}.`);
      // Buy Bonus played as one round (Sweet Tumble): the player pays the bonus price instead of the stake
      if (b.buy) {
        if (!def?.features.buyRound) throw new Fail('Buy Bonus is not available on this slot.');
        // r36.98: a game can sell several features (def.buys); the app only names one, the price is always read here
        buy = def.buys ? b.buy === true ? 1 : Number(b.buy) : true; const o = def.buys ? def.buys[buy - 1] : null; if (def.buys && !(Number.isInteger(buy) && o)) throw new Fail('Choose one of the features on offer.');
        cost = round2((o ? o.cost : def.buyCost) * stake);
      } else if (b.way && def?.bets) {   // Special Bets (r36.98): a dearer spin with its own reels
        way = Number(b.way); if (!Number.isInteger(way) || !def.bets[way]) throw new Fail('Choose one of the bets on offer.');
        cost = round2(def.bets[way].cost * stake);
      }
      // Ante Bet: the player pays the ante price and the bonus scatter is more likely (own calibrated pay factor)
      if (b.ante && ANTE_BET) {   // r36.9: Ante Bet removed; an old app asking for it plays a normal spin at the normal stake
        if (!def?.ante || buy) throw new Fail('Ante Bet is not available on this slot.');
        if (s.mechOff?.[g.id]) throw new Fail('Ante Bet is not available on this slot right now.');
        ante = true; cost = round2(def.ante.cost * stake);
      }
      rgCheck(a, cost ?? stake);   // r36.43 loss / wager limits
      const d = debit(a, cost ?? stake); if (!d) throw new Fail('Not enough balance. Deposit EUR in your wallet.', 402);
      share = d.share;
    }
    if (def && kind !== 'feature') {
      // v2 rules: the round carries its exact steps and payout breakdown
      const choice = def.choices ? (def.choices.includes(Number(b.pair)) ? Number(b.pair) : 1) : undefined;
      const noFeature = !!((def.fs || def.gfs || def.fsx || def.wheel || def.sp) && s.mechOff?.[g.id]);   // bonus feature switched off by the admin (own calibrated pay factor)
      const k = kOf(def, choice, noFeature, ante, buy) * (g.payout ?? 100) / 100, sk = String(stake);
      round = playRound(g.id, stake, rand, { k, choice, noFeature, state: a.vstate?.[g.id]?.[sk] || null, paid: kind === 'paid', buy, way, ante });
      if (round.nextState) { a.vstate ||= {}; (a.vstate[g.id] ||= {})[sk] = round.nextState; }
      if (round.done === false) { a.pending ||= {}; a.pending[g.id] = { round, k, stake, kind, nonce: nonce || String(now()), at: now(), pf: g.payout, prv: g.payoutRev, share }; }
      const full = round; round = publicRound(round);
      const st = round.steps[round.steps.length - 1];
      res = { grid: st.grid, wins: st.wins, scatter: null, expanded: [], total: full.done === false ? 0 : round.total, freeSpins: 0 };
    } else res = engineSpin(gk, reels, stake, { rand, mult });   // original rules (and unfinished legacy free spins)
    const win = res.total;
    creditWin(a, win, share);
    rgTrack(a, kind === 'paid' ? (cost ?? stake) : 0, win);
    let jp = null;
    if (kind === 'paid' && s.jackpots[g.jackpot] && s.jackpots[g.jackpot].enabled !== false && rand() < (0.0006 + Math.min(stake, 100) * 0.0002) * (s.jackpotRate ?? 1)) {
      let x = rand() * 100; jp = TIERS.find(t => (x -= { grand: 1, major: 6, minor: 23, mini: 70 }[t]) < 0) || 'mini';
    }
    if (a.feature) { a.feature.done++; a.feature.left--; a.feature.win = round2(a.feature.win + win); }
    let featureEnd = null;
    if (res.freeSpins) {
      if (a.feature) { a.feature.left += res.freeSpins; a.feature.total += res.freeSpins; }
      else a.feature = { game: g.id, bet: stake, left: res.freeSpins, total: res.freeSpins, done: 0, win: 0, pf: g.payout, prv: g.payoutRev };
    }
    if (a.feature && a.feature.left <= 0) { featureEnd = a.feature.win; a.feature = null; }
    a.pendingWin = win > 0 && kind !== 'feature' && !res.freeSpins && (!def || def.features.gamble) ? { amount: win, game: g.id, rid: nonce || ('r' + now().toString(36) + Math.random().toString(36).slice(2, 8)), share } : null;
    const done = trackSpin(s, a, g, cost ?? stake, win, kind !== 'paid', !!round?.feature);
    // r36.46 invite a friend: after the friend's paid rounds both get Bonus (amounts set by the owner, off by default)
    if (kind === 'paid' && a.refBy && !a.refDone) {
      a.refN = (a.refN || 0) + 1; const R = s.refer || {};
      if (R.on && a.refN >= (R.rounds || 50) && (R.inviter > 0 || R.friend > 0)) {
        a.refDone = now(); if (R.friend > 0) { a.bonus = round2((a.bonus || 0) + R.friend); note(a, `Invite a friend: +€${R.friend.toFixed(2)} bonus.`); ev.push({ kind: 'bonus', username: ses.u, amount: R.friend, meta: { why: 'Invite a friend', role: 'friend', wallet: 'bonus' } }); }
        refPay = R.inviter > 0 ? { u: a.refBy, amount: R.inviter, max: R.max || 10 } : null;
      }
    }
    if (kind === 'paid') { const dk = PR.dayKey(); if (a.wheelX?.day !== dk) a.wheelX = { day: dk, n: 0, used: false }; a.wheelX.n++; }   // r36: paid spins today, for the extra wheel spin
    const meta = { ...(kind === 'paid' ? {} : { free: kind }), ...(nonce ? { nonce } : {}), pf: gk.payout, prv: gk.payoutRev };   // payout factor and its version used by this round
    if (round) Object.assign(meta, { rv: round.v, ...(round.done === false ? { pending: true } : {}), ...(round.choice != null ? { pair: round.choice } : {}), steps: round.steps.map(x => ({ type: x.type, grid: x.grid, stops: x.stops, wins: x.wins.map(w => ({ kind: w.kind, line: w.line, sym: w.sym, entry: w.entry, count: w.count, amount: w.amount })), total: x.total })) });
    ev.push({ kind: 'spin', username: ses.u, game: g.id, stake: kind === 'paid' ? (cost ?? stake) : 0, win, meta: buy ? { ...meta, bought: true, bet: stake, ...(def.buys ? { feature: def.buys[buy - 1].id } : {}) } : way ? { ...meta, way: def.bets[way].id, bet: stake } : ante ? { ...meta, ante: true, bet: stake } : meta });
    // r36.88: one extra row for every bonus (its pay, the stake), read only by the admin's per-game report
    if (round?.feature && round.done !== false) ev.push({ kind: 'feature', username: ses.u, game: g.id, amount: round2(round.steps.filter(x => ['collect', 'feature', 'hold', 'tour', 'meter', 'tumble', 'steal', 'lockend', 'dig'].includes(x.type)).reduce((t, x) => t + (x.total || 0), 0)), meta: { bet: stake, ...(kind === 'paid' ? {} : { free: kind }) } });
    const alb = round ? SY.collect(a, g.id, round) : null;   // r37.13 symbol album
    info = { alb, stake: cost ?? stake, kind, win, jp, done, featureEnd, share, pools: round?.pools || null, bet: stake };   // r36.78 pools: jackpot levels won by Bells in the bonus
    // r36.86: the last screen of this game (picture, stake, win), so the player finds the game as it was left, on any phone
    { const sp = [...(round?.steps || [res])].reverse().find(x => x.grid); if (sp && round?.done !== false) { a.last = { ...(a.last || {}), [g.id]: { g: sp.morph ? sp.view : sp.grid, b: kind === 'reward' ? undefined : stake, w: win, t: now(), ...(sp.bells ? { bl: sp.bells, k: kOf(def, undefined, false, ante, buy) * (g.payout ?? 100) / 100, s: stake } : {}) } };
      const ids = Object.keys(a.last); if (ids.length > 15) for (const x of ids.sort((m, n) => a.last[m].t - a.last[n].t).slice(0, ids.length - 15)) delete a.last[x]; } }
    if (nonce) a.rounds = [{ nonce, res: { game: g.id, v2: !!round, round, grid: res.grid, wins: res.wins, scatter: res.scatter, expanded: res.expanded, total: res.total, freeSpins: res.freeSpins, stake, kind, featureEnd, jackpot: null, missionsDone: done } }, ...(a.rounds || [])].slice(0, 8);
  }, { first: ahead && hint === ses.u ? ahead : null });
  if (r.replay) { const cur = await getDoc('player', ses.u); return { ...r.replay, replayed: true, account: publicAccount(cur.data) }; }
  const a = r.data; tm.round = Date.now() - T0;
  // r36.57: after the round is stored, the jackpot meters, the weekly tournament, event tournaments and the daily drop
  // do not depend on each other, so they run at the same time (they used to run one after the other and each one
  // is a storage round trip or two: the reels kept spinning while the player waited for all of them)
  let jackpot = null, drop = null, jackpots = null;
  // r36.68: the round's own history rows are written at the same time as the side work (one storage round trip less
  // before the answer); rows the side work adds (a jackpot, an invite bonus) follow after it
  // r36.85: none of this changes the result, so the answer does not wait for it: the round and the balance are stored, the
  // history rows, the meters' contribution and the tournaments are written right after (history is tried again when the
  // storage answered with an error, i.e. nothing was written; a lost answer is not repeated, so no row is ever doubled)
  const hist = rows => events(rows).catch(e => { if (!/^Storage error/.test(e.message)) throw e; return new Promise(r => setTimeout(r, 400)).then(() => events(rows)); }).catch(e => console.error('history-lost', JSON.stringify(rows.map(x => ({ kind: x.kind, u: x.username, game: x.game, stake: x.stake, win: x.win, amount: x.amount, nonce: x.meta?.nonce }))), e.message));
  const evP = ev.length ? hist(ev.splice(0)) : null, later = [];
  // r36.78 Vegas Golden Bells 40: jackpot Bells in the bonus pay the levels they show from the game's jackpot meters
  // (Vegas Golden Bell by default), each meter going back to its seed. A game without a jackpot group, or with its
  // group switched off, pays fixed multiples of the stake instead (MINI 20×, MINOR 50×, MAJOR 250×, GRAND 1000×).
  if (info.pools?.length) {
    const FIX = { mini: 20, minor: 50, major: 250, grand: 1000 }, grp = s.jackpots[g.jackpot], on = grp && grp.enabled !== false;
    jackpots = [];
    if (on) await poolUpdate(p => { const q = p[g.jackpot]; jackpots = []; for (const lv of info.pools) { const amt = q ? round2(q[lv]) : round2(FIX[lv] * info.bet); jackpots.push({ tier: lv, amount: amt, bell: true }); if (q) q[lv] = grp.seed[lv]; } });
    else jackpots = info.pools.map(lv => ({ tier: lv, amount: round2(FIX[lv] * info.bet), bell: true }));
    const sumJ = round2(jackpots.reduce((t, j) => t + j.amount, 0));
    if (sumJ > 0) {
      await update('player', ses.u, x => { creditWin(x, sumJ, info.share); rgTrack(x, 0, sumJ); for (const j of jackpots) note(x, `Golden Bell: you won the ${j.tier.toUpperCase()} jackpot: €${j.amount.toFixed(2)}!`); });
      for (const j of jackpots) ev.push({ kind: 'jackpot', username: ses.u, game: g.id, amount: j.amount, meta: { tier: j.tier, group: on ? g.jackpot : 'fixed', bell: true } });
      Object.assign(a, (await getDoc('player', ses.u)).data);
    }
  }
  if (info.kind === 'paid') {
    // jackpot meters: contribution, and the drop if one hit (only then does the answer wait for the meters)
    // r36.87 jackpot with an hour: the chosen level surely falls every day by that hour (js/mustdrop.js). Decided inside the
    // same atomic update of the meters, so it can fall once a day for one player only
    const must = !info.jp && mustOn(s.jackpots[g.jackpot]);
    const meters = poolUpdate(p => {
      if (must) jackpot = null;
        const q = p[g.jackpot]; if (!q) return;
        q.grand = round2(q.grand + info.stake * .004); q.major = round2(q.major + info.stake * .003); q.minor = round2(q.minor + info.stake * .002); q.mini = round2(q.mini + info.stake * .001);
        if (info.jp) { jackpot = { tier: info.jp, amount: q[info.jp] }; q[info.jp] = s.jackpots[g.jackpot].seed[info.jp]; }
        else if (must) { const M = s.jackpots[g.jackpot].must, d = mustState(M, q, now()); if (d.open && info.stake >= (M.min || 0) && rand() < mustChance(d.left)) { jackpot = { tier: M.tier, amount: q[M.tier], must: true }; q[M.tier] = s.jackpots[g.jackpot].seed[M.tier]; q.mustDay = d.day; } }
      }).catch(() => null).then(async () => {
        if (!jackpot) return;
        await update('player', ses.u, x => { creditWin(x, jackpot.amount, info.share); rgTrack(x, 0, jackpot.amount); note(x, `You won the ${jackpot.tier.toUpperCase()} jackpot: €${jackpot.amount.toFixed(2)}!`); const rr = nonce && (x.rounds || []).find(y => y.nonce === nonce); if (rr) rr.res.jackpot = jackpot; });
        ev.push({ kind: 'jackpot', username: ses.u, game: g.id, amount: jackpot.amount, meta: { tier: jackpot.tier, group: g.jackpot, ...(jackpot.must ? { must: true } : {}) } });
      });
    later.push(import('./_tour.js').then(m => m.recordSlot(ses.u, a.display, info.stake, info.win, now(), g.id)).catch(() => {}),
      // r36: event tournaments and the daily surprise drops (paid spins only)
      PR.recordEventSlot(s, ses.u, a.display, g.id, info.stake, info.win).catch(() => {}));
    if (!info.jp && !must) later.push(meters);
    await Promise.all([
      info.jp || must ? meters : null,
      PR.tryDrop(s, ses.u, a.anon || a.display, g.id, info.stake, payBonus).catch(() => null).then(d => { drop = d; })
    ]);
    if (jackpot || drop) Object.assign(a, (await getDoc('player', ses.u)).data);   // the account with the jackpot / drop paid in
  }
  tm.side = Date.now() - T0;
  if (refPay) {   // the inviter's Bonus, at most `max` friends a month
    const mk = new Date(now()).toISOString().slice(0, 7); let paid = false;
    await update('player', refPay.u, x => { const c = x.refPaid?.m === mk ? x.refPaid : { m: mk, n: 0 }; if (c.n >= refPay.max) return { abort: true }; c.n++; x.refPaid = c; x.bonus = round2((x.bonus || 0) + refPay.amount); note(x, `Your friend ${a.display || ses.u} started playing: +€${refPay.amount.toFixed(2)} bonus.`); paid = true; }).catch(() => {});
    if (paid) ev.push({ kind: 'bonus', username: refPay.u, amount: refPay.amount, meta: { why: 'Invite a friend', role: 'inviter', friend: ses.u, wallet: 'bonus' } });
  }
  if (evP) later.push(evP); if (ev.length) later.push(hist(ev));
  await afterAnswer(Promise.all(later));
  tm.total = Date.now() - T0;
  if (tm.total > 1200) {
    console.warn('spin-slow', JSON.stringify({ game: g.id, cold, ...tm }));   // r36.57: shows up in the Vercel runtime logs
    // r36.68: those logs are kept for one hour only, so the slow round is also kept for the admin panel, with the
    // storage calls it waited for (the slowest three)
    const calls = DB.CALLS.filter(c => c.at >= T0);
    slowNote({ kind: 'server', u: ses.u, game: g.id, cold, ...tm, n: calls.length, top: calls.sort((x, y) => y.ms - x.ms).slice(0, 3).map(c => c.op + ' ' + c.ms) });
  }
  // admin notice from an existing event source: a jackpot drop
  if (jackpot) await import('./_support.js').then(S => S.adminNotify('admin', { title: 'Jackpot won', body: `${ses.u} won the ${jackpot.tier.toUpperCase()} jackpot (€${jackpot.amount.toFixed(2)})`, url: `#/players/${encodeURIComponent(ses.u)}`, ref: 'jp-' + Date.now() })).catch(() => {});
  return { game: g.id, v2: !!round, round, grid: res.grid, wins: res.wins, scatter: res.scatter, expanded: res.expanded, total: res.total, freeSpins: res.freeSpins,
    stake: info.stake, kind: info.kind, featureEnd: info.featureEnd, jackpot, ...(jackpots?.length ? { jackpots } : {}), ...(info.alb ? { album: info.alb } : {}), drop, missionsDone: info.done, account: publicAccount(a), srvMs: tm.total };
};
// r36.68: slow rounds kept for the admin panel (the last 80; nothing about the result, only the timings). Written after
// the answer when the platform allows it, so the note itself never slows a round down.
function slowNote(row) {
  const p = update('diag', 'slow', d => { d.rows = [{ at: now(), ...row }, ...(d.rows || [])].slice(0, 80); }, { create: () => ({ rows: [] }) }).catch(() => {});
  try { globalThis[Symbol.for('@vercel/request-context')]?.get?.()?.waitUntil?.(p); } catch {}
}
// the app reports a round whose answer took long to arrive (≥ 2.5 s on the phone), with the server's own time for it:
// the difference is the network or a cold start
A.diag = async (req, b) => {
  const ses = await me(req), net = Math.round(Number(b.net)), srv = Math.round(Number(b.srv));
  if (!(net >= 2500 && net < 120000)) return { ok: true };
  slowNote({ kind: 'client', u: ses.u, game: String(b.game || '').replace(/[^\w-]/g, '').slice(0, 40), total: net, srv: srv >= 0 && srv < 120000 ? srv : null, conn: String(b.conn || '').replace(/[^\w.-]/g, '').slice(0, 12), retried: !!b.retried });
  return { ok: true };
};
// r36: pays play money as Bonus on the account (tournament prizes for slots, daily drops), with a note
async function payBonus(u, amount, why) { await update('player', u, x => { x.bonus = round2(x.bonus + amount); note(x, `${why}: +€${amount.toFixed(2)} bonus.`); }); }
const meOpt = async req => { const ses = await readSession(req, 'player'); return ses ? ses.u : null; };
A.promos = async req => { const u = await meOpt(req), s = await settings(); const [ev, dr, pop] = await Promise.all([PR.eventsState(s, u), PR.dropsState(s), PR.popular()]); return { events: ev, drops: dr, popular: pop, metrics: PR.METRICS }; };
// r37.13 the live board of the tournaments on one slot (asked every few seconds while that slot is open)
A.evBoard = async (req, b) => { const u = await meOpt(req), s = await settings(), id = String(b.game || ''), t = now(), ev = (s.events || []).filter(e => e.on !== false && e.kind === 'slots' && e.games.includes(id) && e.end > t - 6e5); return { now: t, events: ev.length ? await PR.eventsState({ ...s, events: ev }, u) : [] }; };
A.symAlbum = async req => { const u = await meOpt(req), s = await settings(); return SY.albumState(u ? (await getDoc('player', u))?.data : null, s, id => gameFor(s, id)?.enabled !== false); };
A.symClaim = async (req, b) => { const ses = await me(req), s = await settings(), id = String(b.id || ''); let amount = 0; const r = await update('player', ses.u, a => { amount = SY.claim(a, s, id, x => gameFor(s, x)?.enabled !== false, note); }); await SY.logClaim(ses.u, id, amount); return { amount, ...SY.albumState(r.data, s, x => gameFor(s, x)?.enabled !== false), account: publicAccount(r.data) }; };
A.eventClaim = async (req, b) => { const ses = await me(req), s = await settings(); const r = await PR.eventClaim(s, ses.u, String(b.id || ''), payBonus); const a = (await getDoc('player', ses.u)).data; return { ...r, account: publicAccount(a) }; };

const RANKS = ['A', 'K', 'Q', 'J', '10'];
A.gamble = async (req, b) => {
  const ses = await me(req);
  let out;
  const r = await update('player', ses.u, a => {
    // Every step is tied to the round it belongs to (rid) and carries its own id, so a repeated tap or a
    // retried request returns the answer already given instead of acting twice or reporting a stale error.
    const rid = typeof b.rid === 'string' ? b.rid.slice(0, 80) : null, sid = typeof b.sid === 'string' ? b.sid.slice(0, 80) : null;
    if (b.step === 'start') {
      if (rid && a.gamble?.rid === rid) { out = { gamble: a.gamble, again: true }; return; }
      if (!a.pendingWin) throw new Fail(rid && a.gambleLast?.rid === rid ? 'This win has already been gambled.' : 'There is no win to gamble.', 409);
      if (rid && a.pendingWin.rid && a.pendingWin.rid !== rid) throw new Fail('That win is from an earlier round and can no longer be gambled.', 409);
      const amt = a.pendingWin.amount;
      if (a.cash + 1e-9 < amt) { a.pendingWin = null; throw new Fail('This win can no longer be gambled.'); }
      const realTaken = Math.min(eligible(a), Math.floor(amt * (a.pendingWin.share || 0) * 100 + 1e-6) / 100);
      a.cash = round2(a.cash - amt); a.real = round2(Math.max(0, (a.real || 0) - realTaken));
      a.gamble = { amount: amt, left: 5, game: a.pendingWin.game, start: amt, rid: a.pendingWin.rid || rid, share: amt > 0 ? realTaken / amt : 0 }; a.pendingWin = null;
      out = { gamble: a.gamble };
    } else if (sid && a.gambleLast?.sid === sid) {
      out = { ...a.gambleLast.out, again: true };
    } else if (b.step === 'pick') {
      if (!a.gamble) throw new Fail('No gamble in progress.', 409);
      const color = gambleDraw(rand), suit = color === 'red' ? (rand() < .5 ? 'heart' : 'diamond') : (rand() < .5 ? 'spade' : 'club');
      const card = { color, suit, rank: RANKS[Math.floor(rand() * RANKS.length)] };
      const win = color === b.pick;
      const before = a.gamble.amount;
      if (win) { a.gamble.amount = round2(a.gamble.amount * 2); a.gamble.left--; }
      out = { card, win, before, gamble: { ...a.gamble } };
      if (!win) { out.gamble.amount = 0; a.gamble = null; }
      else if (a.gamble.left <= 0) { creditWin(a, a.gamble.amount, a.gamble.share || 0); out.collected = a.gamble.amount; a.gamble = null; }
      out.ev = { kind: 'gamble', username: ses.u, game: out.gamble.game, stake: before, win: win ? before * 2 : 0 };
      if (sid) a.gambleLast = { sid, rid: out.gamble.rid, out: { card, win, before, gamble: out.gamble, collected: out.collected } };
    } else {
      out = { collected: a.gamble?.amount || 0 };
      if (sid) a.gambleLast = { sid, rid: a.gamble?.rid, out: { collected: out.collected } };
      settleGamble(a);
    }
  });
  if (out.ev) { await events([out.ev]); delete out.ev; }
  return { ...out, account: publicAccount(r.data) };
};

// One player choice inside an open bonus (chest pick, vault token). The round was fixed by the server
// when it opened; a repeated request for the same step returns the round unchanged. Paid once, at the end.
A.choose = async (req, b) => {
  const ses = await me(req), s = await settings(), g = gameFor(s, b.game);
  if (!g || !RULES[g.id]?.resolve) throw new Fail('This slot has no open bonus.');
  let out = null, ev = [];
  const r = await update('player', ses.u, a => {
    const p = a.pending?.[g.id];
    if (!p) return { abort: true, gone: true };
    if (Number(b.at) !== p.round.steps.length) { out = { round: publicRound(p.round), stake: p.stake, unchanged: true }; return; }
    let next;
    try { next = resolveRound(g.id, p.round, b.choice, { k: p.k, rand }); } catch (e) { throw new Fail(e.message); }
    if (next.done) {
      creditWin(a, next.total, p.share || 0); rgTrack(a, 0, next.total);
      delete a.pending[g.id];
      a.pendingWin = next.total > 0 && RULES[g.id].features.gamble ? { amount: next.total, game: g.id, rid: p.nonce, share: p.share || 0 } : null;   // Gamble x2 after a bonus round too
      const rr = (a.rounds || []).find(x => x.nonce === p.nonce); if (rr) Object.assign(rr.res, { round: next, total: next.total });
      ev = [{ kind: 'spin', username: ses.u, game: g.id, stake: 0, win: next.total, meta: { settles: p.nonce, ...(p.kind === 'paid' ? {} : { free: p.kind }), rv: next.v, pf: p.pf, prv: p.prv, steps: next.steps.slice(1).map(x => ({ type: x.type, wins: (x.wins || []).map(w => ({ kind: w.kind, sym: w.sym, mult: w.mult, amount: w.amount })), total: x.total })) } }];
      if (RULES[g.id].choiceFree) ev.push({ kind: 'feature', username: ses.u, game: g.id, amount: round2(next.steps.slice(1).reduce((t, x) => t + (x.total || 0), 0)), meta: { bet: p.stake, choice: next.choice, ...(p.kind === 'paid' ? {} : { free: p.kind }) } });   // r36.98: for the admin's bonus report
    } else p.round = next;
    out = { round: publicRound(next), stake: p.stake };
  });
  if (r.gone) { const cur = await getDoc('player', ses.u); return { missing: true, account: publicAccount(cur.data) }; }
  await events(ev);
  return { ...out, account: publicAccount(r.data) };
};

// Look up a round by its nonce (after a lost connection). Never places a stake.
A.round = async (req, b) => {
  const ses = await me(req), d = await getDoc('player', ses.u);
  const seen = (d.data.rounds || []).find(x => x.nonce === b.nonce);
  return seen ? { ...seen.res, replayed: true, account: publicAccount(d.data) } : { missing: true };
};

A.buy = async (req, b) => {
  const ses = await me(req), s = await playSettings(), g = gameFor(s, b.game);
  if (!g || !g.enabled || !g.buy || (RULES[g.id] && !RULES[g.id].features.buy)) throw new Fail('Buy Bonus is not available on this slot.');
  const bet = Number(b.bet);
  if (!STAKES.includes(bet) || bet < g.minBet || bet > g.maxBet) throw new Fail('Choose a valid stake.');
  const cost = round2(g.buyCost * bet);
  const r = await update('player', ses.u, a => {
    playable(a, s);
    if (a.gamble || a.pendingWin) settleGamble(a);
    if (a.feature) throw new Fail('Free spins are already running.');
    rgCheck(a, cost);   // r36.43
    if (!debit(a, cost)) throw new Fail('Not enough balance.', 402);
    rgTrack(a, cost, 0);
    a.feature = { game: g.id, bet, left: FREE_SPINS.count, total: FREE_SPINS.count, done: 0, win: 0, pf: g.payout, prv: g.payoutRev };
    a.vip = round2(a.vip + cost);
  });
  await events([{ kind: 'buy', username: ses.u, game: g.id, stake: cost, meta: { bet } }]);
  return { account: publicAccount(r.data) };
};

// Free self top-up is gone: Cash comes only from approved deposits (and play). An older app that still
// calls this gets a refusal and no balance change.
A.credits = async req => {
  await me(req);
  throw new Fail('Adding EUR directly is no longer available. Create a deposit request in your wallet.', 410, { code: 'topup_gone' });
};

A.limits = async (req, b) => {
  const ses = await me(req);
  if (b.kind === 'loss' || b.kind === 'wager') {   // r36.43
    const r = await update('player', ses.u, a => { applyPendingRg(a); const L = setRgLimits(a, b.kind === 'loss' ? 'llim' : 'wlim', b); note(a, L.pending ? `${b.kind === 'loss' ? 'Loss' : 'Wager'} limits saved. Higher limits take effect in 48 hours.` : `Your ${b.kind} limits were updated.`); });
    return { account: publicAccount(r.data) };
  }
  const r = await update('player', ses.u, a => {
    const pending = {};
    for (const p of ['daily', 'weekly', 'monthly']) {
      const v = Math.max(0, Math.round(Number(b[p]) || 0)), cur = a.limits[p];
      const lower = v !== 0 && (cur === 0 || v < cur);
      if (lower || v === cur) a.limits[p] = v; else pending[p] = v;
    }
    a.limits.pending = Object.keys(pending).length ? { at: now() + 2 * DAY, ...pending } : null;
    note(a, a.limits.pending ? 'Limit changes saved. Higher limits take effect in 48 hours.' : 'Your limits were updated.');
  });
  return { account: publicAccount(r.data) };
};

A.rgPing = async req => {           // heartbeat from a visible page, about once a minute: the server counts the playing time itself
  const ses = await me(req);
  const r = await update('player', ses.u, a => { pingPlay(a); tlimit(a); });
  if (r.missing) throw new Fail('Please log in again.', 401);
  return { limit: r.data.tlim, played: r.data.tplay.ms };
};
A.rg = async (req, b) => { // reminder, break, self-exclusion
  const ses = await me(req);
  const r = await update('player', ses.u, a => {
    if (b.timeLimit != null) { if (![0, 60, 120, 180].includes(+b.timeLimit)) throw new Fail('Invalid time limit.'); setTlimit(a, +b.timeLimit); }
    if (b.reminder != null) a.reminder = [0, 15, 30, 60].includes(+b.reminder) ? +b.reminder : 0;
    if (b.breakDays) { if (![1, 7, 30].includes(+b.breakDays)) throw new Fail('Invalid break.'); a.breakUntil = now() + b.breakDays * DAY; note(a, 'Break started.'); }
    if (b.excludeDays) { if (![182, 365].includes(+b.excludeDays)) throw new Fail('Invalid period.'); a.excludedUntil = now() + b.excludeDays * DAY; }
  });
  if (b.excludeDays) { const ses2 = await readSession(req, 'player'); if (ses2) await endSession(ses2.id); }
  await events(b.excludeDays ? [{ kind: 'rg', username: ses.u, meta: { excludeDays: b.excludeDays } }] : b.breakDays ? [{ kind: 'rg', username: ses.u, meta: { breakDays: b.breakDays } }] : []);
  return { account: publicAccount(r.data) };
};

A.perks = async req => { const u = await meOpt(req), s = await settings(); return PK.perksOf(u ? (await getDoc('player', u))?.data : null, s); };   // r37.14
A.perkClaim = async (req, b) => { const ses = await me(req), s = await settings(), r = await PK.claimPerk(ses.u, s, String(b.id || ''), playable); return { amount: r.amount, ...PK.perksOf(r.a, s), account: publicAccount(r.a) }; };
A.cashback = async req => {          // pays last week's VIP cashback once, as Bonus
  const ses = await me(req), s = await settings(); let amount = 0, ev = [];
  const r = await update('player', ses.u, a => {
    playable(a, s); cbRoll(a); const p = a.cbPrev;
    if (!p || p.claimed || p.wk !== weekMon(now() - 7 * DAY)) throw new Fail('There is no cashback to claim.', 409, { code: 'none' });
    const tier = tierOf(s, a.vip), loss = Math.max(0, round2(p.out - p.in));
    amount = round2(Math.min(loss * (CASHBACK[tier.id] || 0), CASHBACK_CAP));
    p.claimed = true; if (amount <= 0) throw new Fail('There is no cashback to claim.', 409, { code: 'none' });
    a.bonus = round2(a.bonus + amount); note(a, `VIP cashback: €${amount.toFixed(2)} Bonus for last week (${tier.name}).`);
    ev = [{ kind: 'bonus', username: ses.u, amount, meta: { why: 'VIP cashback', week: p.wk, tier: tier.id } }];
  });
  if (r.missing) throw new Fail('Please log in again.', 401);
  await events(ev);
  return { claimed: amount, account: publicAccount(r.data) };
};

A.wheel = async req => {
  const ses = await me(req), s = await settings();
  const segs = s.wheel.segments, cd = (s.wheel.cooldownHours || 24) * 36e5;
  let out, ev = [];
  const r = await update('player', ses.u, a => {
    playable(a, s); ev = [];
    const xa = s.wheel.extraAfter ?? 100, xs = a.wheelX, extra = a.wheel.last + cd > now() && xa > 0 && xs?.day === PR.dayKey() && xs.n >= xa && !xs.used;
    const bought = a.wheel.last + cd > now() && !extra && (a.wheelBuy || 0) > 0;   // r36.51 a spin bought in the VG Coins shop
    if (a.wheel.last + cd > now() && !extra && !bought) throw new Fail('Your next free spin is not ready yet.');
    if (extra) a.wheelX.used = true;
    if (bought) a.wheelBuy -= 1;
    let x = rand() * segs.reduce((t, w) => t + w.weight, 0), i = segs.findIndex(w => (x -= w.weight) < 0); if (i < 0) i = 0;
    const w = segs[i], today = dayKey(), yday = dayKey(now() - DAY), tier = tierOf(s, a.vip);
    a.wheel.streak = a.wheel.lastDay === yday ? Math.min(7, a.wheel.streak + 1) : a.wheel.lastDay === today ? a.wheel.streak : 1;
    if (!extra && !bought) { a.wheel.last = now(); a.wheel.lastDay = today; }
    out = { index: i, seg: w, mult: tier.mult };
    if (w.kind === 'bonus') { out.value = w.value * tier.mult; giveReward(a, { kind: 'bonus', value: out.value }, 'Champion Wheel', ev); }
    if (w.kind === 'fs') { out.value = w.value; giveReward(a, { kind: 'fs', value: w.value }, 'Champion Wheel', ev); }
  });
  ev.forEach(e => e.kind = 'wheel');
  if (out.seg.kind === 'jackpot') {
    let amount = 0;
    await poolUpdate(p => { amount = p.vegas?.mini || 250; if (p.vegas) p.vegas.mini = s.jackpots.vegas.seed.mini; });   // r36.73: the wheel's MINI comes from Vegas Jackpot
    const r2 = await update('player', ses.u, a => { a.cash = round2(a.cash + amount); note(a, `Champion Wheel MINI jackpot: €${amount.toFixed(2)}!`); });
    out.value = amount; Object.assign(r.data, r2.data);
    ev.push({ kind: 'jackpot', username: ses.u, amount, meta: { tier: 'mini', group: 'vegas', from: 'wheel' } });
  }
  await events(ev);
  return { ...out, account: publicAccount(r.data) };
};

// Daily login bonus: one claim per UTC day; claiming on consecutive days climbs a 7-day ladder.
const DAILY = [{ kind: 'bonus', value: 0.5 }, { kind: 'bonus', value: 1 }, { kind: 'fs', value: 5 }, { kind: 'bonus', value: 2 }, { kind: 'bonus', value: 3 }, { kind: 'fs', value: 15 }, { kind: 'bonus', value: 10 }];
A.daily = async (req, b) => {
  const ses = await me(req), s = await settings(), table = s.daily?.rewards?.length === 7 ? s.daily.rewards : DAILY;
  if (s.daily?.enabled === false) throw new Fail('The daily bonus is switched off right now.');
  if (b.step !== 'claim') return { rewards: table };
  let ev = [], out;
  const r = await update('player', ses.u, a => {
    playable(a, s); ev = [];
    const d = a.daily || { lastDay: '', streak: 0 }, today = dayKey(), yday = dayKey(now() - DAY);
    if (d.lastDay === today) throw new Fail('You already collected today\'s bonus. Come back tomorrow.');
    d.streak = d.lastDay === yday ? (d.streak % 7) + 1 : 1; d.lastDay = today; a.daily = d;
    out = { day: d.streak, reward: table[d.streak - 1] };
    giveReward(a, out.reward, `Daily bonus, day ${d.streak}`, ev);
  });
  ev.forEach(e => e.kind = 'bonus');
  await events(ev);
  return { ...out, rewards: table, account: publicAccount(r.data) };
};

// r37.19 missions of the tables and instant games: counted from the log of finished rounds, so no game has to know about them.
// Called when the Missions page opens and before a claim; it only ever counts rounds after the mission was joined.
async function missionSync(u, s) {
  const p = (await getDoc('player', u))?.data, open = s.missions.filter(m => { const x = p?.missions?.[m.id]; return m.enabled && m.on && x && !x.claimed && (x.progress || 0) < m.goal; });
  if (!open.length) return null;
  const { INSTANT_IDS } = await import('./_tables.js'), db = await import('./_db.js'), rows = (await db.call('events', { username: u, kind: 'table', limit: 1000 })).map(e => ({ g: e.game, at: Date.parse(e.at), stake: Number(e.stake) || 0, win: Number(e.win) || 0 }));
  const count = (m, x) => { const on = m.on === 'instant' ? INSTANT_IDS : m.on, end = x.started + m.hours * 36e5, r = rows.filter(e => on.includes(e.g) && e.at >= x.started && e.at <= end && e.stake >= (m.min || 0)); return Math.min(m.goal, m.type === 'twins' ? r.filter(e => e.win > e.stake).length : m.type === 'tvariety' ? new Set(r.map(e => e.g === 'bju' ? 'blackjack' : e.g)).size : r.length); };
  const next = open.map(m => [m, count(m, p.missions[m.id])]).filter(([m, n]) => n > (p.missions[m.id].progress || 0)); if (!next.length) return null;
  return update('player', u, a => { for (const [m, n] of next) { const x = a.missions?.[m.id]; if (!x || x.claimed || n <= (x.progress || 0)) continue; x.progress = n; if (n >= m.goal) note(a, `Mission complete: ${m.title}. Claim your reward in Missions.`); } });
}
A.missionSync = async req => { const ses = await me(req), r = await missionSync(ses.u, await settings()); return r ? { account: publicAccount(r.data) } : { ok: true }; };
A.mission = async (req, b) => {
  const ses = await me(req), s = await settings(), m = s.missions.find(x => x.id === b.id && x.enabled);
  if (!m) throw new Fail('Mission not found.');
  if (b.step !== 'opt' && m.on) await missionSync(ses.u, s);
  let ev = [];
  const r = await update('player', ses.u, a => {
    ev = [];
    if (b.step === 'opt') { if (a.missions[m.id]) throw new Fail(a.missions[m.id].claimed ? 'You already finished this mission.' : 'You already joined this mission.', 409); a.missions[m.id] = { started: now(), progress: 0, seen: [], days: [] }; }
    else {
      const st = a.missions[m.id];
      if (!st || st.claimed || st.progress < m.goal) throw new Fail('This mission is not complete yet.');
      st.claimed = now(); giveReward(a, m.reward, 'Mission: ' + m.title, ev);
      if (s.shop?.on && s.shop.perMission > 0) { a.coins = (a.coins || 0) + Math.round(s.shop.perMission); note(a, `Mission: ${m.title}: +${Math.round(s.shop.perMission)} VG Coins.`); }
    }
  });
  ev.forEach(e => e.kind = 'mission');
  await events(ev);
  return { account: publicAccount(r.data) };
};

A.welcome = async req => {
  const ses = await me(req), s = await settings();
  let ev = [];
  const r = await update('player', ses.u, a => {
    if (a.welcome) throw new Fail('You already claimed the welcome package.');
    a.welcome = true; a.bonus = round2(a.bonus + s.welcome.bonus); a.freeSpins += s.welcome.freeSpins;
    note(a, `Welcome package claimed: €${s.welcome.bonus.toFixed(2)} bonus and ${s.welcome.freeSpins} free spins.`);
    ev = [{ kind: 'bonus', username: ses.u, amount: s.welcome.bonus, meta: { why: 'Welcome package', freeSpins: s.welcome.freeSpins } }];
  });
  await events(ev);
  return { account: publicAccount(r.data) };
};

// r36.86: the last screen of one game on this account (picture only: nothing here can change a balance)
A.lastGame = async (req, b) => { const ses = await me(req), d = await getDoc('player', ses.u); return { last: d?.data?.last?.[String(b.game || '')] || null }; };
// r36.86: the Terms version this account accepted, and when
A.terms = async (req, b) => { const ses = await me(req), v = String(b.v || ''); if (!/^\d{4}-\d\d-\d\d$/.test(v)) throw new Fail('Unknown version.'); const r = await update('player', ses.u, a => { if ((a.termsV || '') >= v) return { abort: true }; a.termsV = v; a.termsAt = now(); }); return r.data ? { account: publicAccount(r.data) } : { ok: true }; };
A.profile = async (req, b) => {
  const ses = await me(req);
  // r36.99: with password links by email, whoever holds the address holds the account, so changing it asks for the password
  if (b.email != null && (await HL()).mailOn()) { const d = await getDoc('player', ses.u); if (String(b.email).trim().toLowerCase() !== String(d.data.email || '').toLowerCase() && !(await GU.guarded(req, 'playerpw', ses.u, () => GU.checkPass(d.data, b.password)))) throw new Fail(b.password ? 'Your current password is not correct.' : 'Enter your current password to change the email.', 400, { code: 'needpw' }); }
  const r = await update('player', ses.u, a => {
    if (b.email != null) { if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(b.email).trim())) throw new Fail('Enter a valid email address.'); a.email = String(b.email).trim(); }
    if (b.display != null) a.display = String(b.display).trim().slice(0, 24) || a.username;
    if (b.dob && b.dob !== a.dob) { if (a.dob) throw new Fail('Your date of birth is already saved. Contact support to correct it.', 409, { code: 'dobset' }); a.dob = SF.checkDob(b.dob); }   // r37.03: once
    if (b.avatar != null) a.avatar = Math.max(0, Math.min(15, Math.round(+b.avatar)));   // r36.34: 16 portraits
    if (b.portrait != null) a.portrait = !!b.portrait;
    if (b.frame != null) { const f = String(b.frame); if (f && !(a.frames || []).includes(f)) throw new Fail('Get this frame in the shop first.'); a.frame = f; }   // r36.51
    if (b.fav) { const i = a.favorites.indexOf(b.fav); if (i >= 0) a.favorites.splice(i, 1); else a.favorites.unshift(String(b.fav)); }
    if (b.notesRead) a.notes.forEach(n => n.read = true);
    if (b.lang != null) a.lang = LANG_IDS.includes(b.lang) ? b.lang : 'en';   // menus, wallet and messages; amounts stay EUR
  });
  if (b.anon != null) { bigCache.at = 0; recentCache.at = 0; return { account: publicAccount(await (await X2()).setHidden(ses.u, !!b.anon)) }; }   // r37.25
  return { account: publicAccount(r.data) };
};

const X3 = () => import('./_extras3.js');
A.findRounds = async (req, b) => { const ses = await me(req), r = await (await X3()).findRounds(ses.u, b); return { ...r, rows: r.rows.map(({ username, ...e }) => e) }; };   // r37.26
A.myBonuses = async req => (await X3()).myBonuses((await me(req)).u);
A.unlock = async (req, b) => {   // the app lock on this phone: the login PIN or the password
  const ses = await me(req), d = await getDoc('player', ses.u), pin = b.pin != null;
  const ok = await GU.guarded(req, 'playerpw', ses.u, async () => pin ? /^\d{6}$/.test(String(b.pin)) && !!d.data.pin && safeEq(await hashPw(String(b.pin), d.data.salt + 'pin'), d.data.pin) : GU.checkPass(d.data, b.password));
  if (!ok) throw new Fail(pin ? 'Wrong PIN.' : 'Wrong password.', 400, { code: 'pw' }); return { ok: true };
};
A.password = async (req, b) => {
  const ses = await me(req), d = await getDoc('player', ses.u);
  if (!(await GU.guarded(req, 'playerpw', ses.u, () => GU.checkPass(d.data, b.current)))) throw new Fail('Your current password is not correct.');
  checkPw(b.next, 'New password');
  const pass = await hashPw(b.next, d.data.salt);
  await update('player', ses.u, a => { a.pass = pass; note(a, 'Your password was changed.'); });
  return { ok: true };
};

A.pin = async (req, b) => {
  const ses = await me(req), d = await getDoc('player', ses.u);
  let pin = null;
  if (b.pin != null) { if (!/^\d{6}$/.test(String(b.pin))) throw new Fail('The PIN must be 6 digits.'); pin = await hashPw(String(b.pin), d.data.salt + 'pin'); }
  const r = await update('player', ses.u, a => { a.pin = pin; note(a, pin ? 'Two-step login PIN turned on.' : 'Two-step login PIN turned off.'); });
  return { account: publicAccount(r.data) };
};

// ---------- r36.31: recent wins on the home page (real rounds, names masked, cached 60 s) ----------
const X2 = () => import('./_extras2.js');
const mask = u => { u = String(u || 'player'); return u.length <= 2 ? u[0] + '***' : u.slice(0, 2) + '***' + u.slice(-1); };
let recentCache = { at: 0, rows: [] };
A.recentWins = async () => {
  const s = await settings(); if (s.ticker?.on === false) return { rows: [] };
  const min = Math.max(1, Number(s.ticker?.min) || 10);
  if (now() - recentCache.at < 60000 && recentCache.min === min) return { rows: recentCache.rows };
  const H = await (await X2()).hiddenNames(), ev = await (await import('./_db.js')).call('events', { kind: 'spin', limit: 400 });
  const title = id => (gameFor(s, id) || {}).title || id;
  const rows = ev.filter(e => Number(e.win) >= min && e.game && gameFor(s, e.game)?.enabled !== false).slice(0, 15).map(e => ({ name: H[e.username] || mask(e.username), game: e.game, title: title(e.game), win: round2(Number(e.win)), at: e.at }));
  recentCache = { at: now(), min, rows }; return { rows };
};
// ---------- r36.32: my stats (read-only, from the player's last 1,000 rounds) ----------
A.viewAs = async (req, b) => (await import('./_view.js')).open(b.key, newAccount);   // r37.21 the owner's preview, sample accounts only
A.played = async req => { const ses = await me(req), ev = await (await import('./_db.js')).call('events', { username: ses.u, kind: 'spin', limit: 1000 }); return { games: [...new Set(ev.map(e => e.game).filter(Boolean))] }; };   // r37.21 "Surprise me"
A.myStats = async req => {
  const ses = await me(req), db = await import('./_db.js');
  const ev = await db.call('events', { username: ses.u, kind: 'spin', limit: 1000 });
  const s = await settings(), title = id => (gameFor(s, id) || {}).title || id;
  let staked = 0, won = 0, big = null, secs = 0; const per = {};
  const asc = [...ev].reverse();
  asc.forEach((e, i) => {
    const st = Number(e.stake) || 0, w = Number(e.win) || 0; staked += st; won += w; if (e.game) per[e.game] = (per[e.game] || 0) + 1;
    if (w > 0 && (!big || w > big.win)) big = { win: round2(w), game: e.game, title: title(e.game), at: e.at, x: st > 0 ? round2(w / st) : null };
    if (i) { const gap = (Date.parse(e.at) - Date.parse(asc[i - 1].at)) / 1000; secs += gap > 0 && gap < 120 ? gap : 6; } else secs += 6;
  });
  const fav = Object.entries(per).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id, n]) => ({ game: id, title: title(id), rounds: n }));
  // r37.19 tables and instant games too, one row per day (Romanian days) and per game
  const tb = await db.call('events', { username: ses.u, kind: 'table', limit: 1000 }), all = [...ev, ...tb], day = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' });
  const lim = [ev, tb].filter(x => x.length >= 1000).map(x => Date.parse(x[x.length - 1].at)), since = Math.max(0, ...lim), D = {}, G = {}, S = { slots: { rounds: 0, staked: 0, won: 0 }, tables: { rounds: 0, staked: 0, won: 0 } };
  for (const e of all) { const a = Number(e.stake) || 0, w = Number(e.win) || 0, d = day(e.at), t = e.kind === 'spin' ? 'slots' : 'tables'; S[t].rounds++; S[t].staked += a; S[t].won += w; if (Date.parse(e.at) < since) continue;
    (D[d] ||= { day: d, rounds: 0, staked: 0, won: 0, secs: 0 }).rounds++; D[d].staked += a; D[d].won += w; (G[e.game] ||= { game: e.game, title: t === 'slots' ? title(e.game) : null, rounds: 0, staked: 0, won: 0 }).rounds++; G[e.game].staked += a; G[e.game].won += w; }
  for (const e of tb) { const a = Number(e.stake) || 0, w = Number(e.win) || 0; if (w > 0 && (!big || w > big.win)) big = { win: round2(w), game: e.game, title: null, at: e.at, x: a > 0 ? round2(w / a) : null }; }
  let prevT = 0; secs = 0; for (const [t, d] of all.map(e => [Date.parse(e.at), day(e.at)]).sort((a, b) => a[0] - b[0])) { const g = (t - prevT) / 1000, x = g > 0 && g < 120 ? g : g === 0 ? 0 : 6; prevT = t; secs += x; if (D[d] && t >= since) D[d].secs += x; }
  const days = Array.from({ length: 14 }, (_, i) => { const d = day(now() - (13 - i) * DAY), x = D[d]; return { day: d, rounds: x?.rounds || 0, staked: round2(x?.staked || 0), won: round2(x?.won || 0), minutes: Math.round((x?.secs || 0) / 60) }; });
  const games = Object.values(G).sort((a, b) => b.rounds - a.rounds).slice(0, 6).map(g => ({ ...g, staked: round2(g.staked), won: round2(g.won) })), sp = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, { rounds: v.rounds, staked: round2(v.staked), won: round2(v.won) }]));
  return { rounds: ev.length, capped: ev.length >= 1000, from: asc[0]?.at || null, staked: round2(staked), won: round2(won), biggest: big, favorites: fav, minutes: Math.round(secs / 60), days, games, split: sp };
};
// ---------- r36.33: 7-day gift calendar (Bonus; amounts set by the owner, off by default) ----------
const roDay = (t = Date.now()) => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' });
const calState = (a, today = roDay()) => { const c = a.cal || {}, yest = roDay(Date.parse(today + 'T12:00:00Z') - DAY); const claimed = c.last === today; const next = claimed ? c.day : c.last === yest ? (c.day % 7) + 1 : 1; return { day: next, claimed, last: c.last || null }; };
A.calendar = async req => { const s = await settings(), on = !!s.calendar?.on && s.calendar.days.some(v => v > 0); let st = null; try { const ses = await me(req); st = calState((await getDoc('player', ses.u)).data); } catch {} return { on, days: s.calendar?.days || [], state: st }; };
A.calClaim = async req => {
  const ses = await me(req), s = await settings();
  if (!s.calendar?.on || !s.calendar.days.some(v => v > 0)) throw new Fail('The gift calendar is closed right now.');
  let out = null;
  await update('player', ses.u, x => {
    const c = calState(x); if (c.claimed) throw new Fail('Today\'s gift is already open. Come back tomorrow.', 409);
    const amount = round2(Math.max(0, Number(s.calendar.days[c.day - 1]) || 0));
    x.cal = { day: c.day, last: roDay() }; if (amount > 0) { x.bonus = round2((x.bonus || 0) + amount); note(x, `Gift calendar day ${c.day}: +€${amount.toFixed(2)} bonus.`); }
    out = { day: c.day, amount };
  });
  if (out.amount > 0) await events([{ kind: 'bonus', username: ses.u, amount: out.amount, meta: { why: 'Gift calendar', day: out.day, wallet: 'bonus' } }]).catch(() => {});
  const a = (await getDoc('player', ses.u)).data;
  return { ...out, account: publicAccount(a), state: calState(a) };
};

// ---------- r36.45: signed-in devices ----------
A.sessions = async req => {
  const ses = await me(req), list = await listSessions('player', ses.u);
  return { rows: list.sort((a, b) => (b.id === ses.id) - (a.id === ses.id) || (b.at || 0) - (a.at || 0)).map(x => ({ id: x.id, dev: x.dev || 'Earlier sign-in', at: x.at || null, exp: x.exp, current: x.id === ses.id })) };
};
A.sessionEnd = async (req, b) => {
  const ses = await me(req), list = await listSessions('player', ses.u), id = String(b.id || '');
  if (b.others) { let n = 0; for (const x of list) if (x.id !== ses.id) { await endSession(x.id); n++; } return { ended: n }; }
  if (!list.some(x => x.id === id)) throw new Fail('This device is not signed in.', 404);
  await endSession(id); return { ended: 1, self: id === ses.id };
};
// ---------- r36.46: promo codes and invite a friend ----------
A.promoRedeem = async (req, b) => {
  const ses = await me(req), s = await settings(), code = String(b.code || '').trim().toUpperCase();
  const c = (s.promoCodes || []).find(x => x.code === code), day = new Date(now()).toISOString().slice(0, 10);
  if (!c || !c.on || (c.from && day < c.from) || (c.to && day > c.to) || !(c.amount > 0 || c.spins > 0)) throw new Fail('This code is not valid.', 404);
  const db = await import('./_db.js'); let out = null;
  await db.updateMany([['cfg', 'pcuses'], ['player', ses.u]], datas => {
    if (!datas[0]) datas[0] = {}; const [u, a] = datas;
    if (!a) throw new Fail('Account not found.', 404);
    if ((a.codes || []).includes(code)) throw new Fail('You already used this code.', 409);
    const used = u[code] || 0; if (c.uses > 0 && used >= c.uses) throw new Fail('This code has been used up.', 409);
    a.codes = [...(a.codes || []), code].slice(-200);
    if (c.amount > 0) a.bonus = round2((a.bonus || 0) + c.amount);
    if (c.spins > 0) { a.freeSpins = (a.freeSpins || 0) + c.spins; a.fsStake = a.fsStake || s.welcome?.fsStake || 0.2; }
    note(a, `Promo code ${code}: ${[c.amount > 0 ? `+€${c.amount.toFixed(2)} bonus` : '', c.spins > 0 ? `${c.spins} free spins` : ''].filter(Boolean).join(' and ')}.`);
    u[code] = used + 1;
    out = { code, amount: c.amount || 0, spins: c.spins || 0 };
  });
  if (!out) throw new Fail('Please try again.');
  await events([{ kind: 'bonus', username: ses.u, amount: out.amount, meta: { why: 'Promo code', code, spins: out.spins, wallet: 'bonus' } }]).catch(() => {});
  return { ...out, account: publicAccount((await getDoc('player', ses.u)).data) };
};
A.referInfo = async req => {
  const ses = await me(req), s = await settings(), R = s.refer || {}, db = await import('./_db.js');
  const ev = await db.call('events', { username: ses.u, kind: 'bonus', limit: 200 }).catch(() => []);
  const got = ev.filter(e => e.meta?.why === 'Invite a friend' && e.meta?.role === 'inviter');
  return { on: !!R.on && (R.inviter > 0 || R.friend > 0), code: ses.u, inviter: R.inviter || 0, friend: R.friend || 0, rounds: R.rounds || 50, max: R.max || 10, joined: got.length, earned: round2(got.reduce((t, e) => t + (+e.amount || 0), 0)) };
};
// ---------- r36.43: what the player used of the loss / wager limits in the current periods ----------
A.rgUsage = async req => {
  const ses = await me(req); const a = (await getDoc('player', ses.u)).data; applyPendingRg(a); const u = rgUse(a);
  return { used: Object.fromEntries(RG_P.map(p => [p, { staked: u[p].s, lost: Math.max(0, round2(u[p].s - u[p].w)) }])), loss: a.llim || { daily: 0, weekly: 0, monthly: 0, pending: null }, wager: a.wlim || { daily: 0, weekly: 0, monthly: 0, pending: null } };
};
// ---------- r36.37: big wins on Home, from real rounds only (≥ 20× the stake, or ≥ €100), names masked ----------
let bigCache = { at: 0, rows: [] };
A.bigWins = async () => {
  if (now() - bigCache.at < 60000) return { rows: bigCache.rows };
  const s = await settings(), db = await import('./_db.js'), title = id => (gameFor(s, id) || {}).title || id;
  const H = await (await X2()).hiddenNames(), [sp, jp] = await Promise.all([db.call('events', { kind: 'spin', limit: 1000 }), db.call('events', { kind: 'jackpot', limit: 20 })]);
  const big = e => { const w = Number(e.win) || 0, st = Number(e.stake) || 0; return w > 0 && (w >= 100 || (st > 0 && w / st >= 20)); };
  const rows = [...sp.filter(e => e.game && big(e)).map(e => ({ name: H[e.username] || mask(e.username), game: e.game, title: title(e.game), win: round2(+e.win), x: +e.stake > 0 ? Math.round(e.win / e.stake) : null, at: e.at })),
    ...jp.map(e => ({ name: H[e.username] || mask(e.username), game: e.game, title: title(e.game), win: round2(+e.amount), jackpot: e.meta?.tier || 'jackpot', at: e.at }))]
    .filter(r => gameFor(s, r.game)?.enabled !== false).sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, 12);
  bigCache = { at: now(), rows }; return { rows };
};
// ---------- r36.39: the last jackpot winners (real drops, names masked) ----------
A.jpWinners = async () => {
  const s = await settings(), title = id => (gameFor(s, id) || {}).title || id;
  const H = await (await X2()).hiddenNames(), ev = await (await import('./_db.js')).call('events', { kind: 'jackpot', limit: 10 });
  return { rows: ev.map(e => ({ name: H[e.username] || mask(e.username), game: e.game, title: title(e.game), tier: e.meta?.tier || '', amount: round2(+e.amount), at: e.at })) };
};
// ---------- r36.38: Daily Tournament (server, real players) ----------
A.dtour = async req => { const u = await meOpt(req), s = await settings(); return (await import('./_tour.js')).dailyState(u, s.dtour?.prizes || [0, 0, 0]); };
A.dtourClaim = async req => {
  const ses = await me(req), s = await settings(), T = await import('./_tour.js');
  const r = await T.dailyClaim(ses.u, s.dtour?.prizes || [0, 0, 0]);
  await payBonus(ses.u, r.amount, `Daily Tournament ${r.day}, place ${r.rank}`);
  await events([{ kind: 'bonus', username: ses.u, amount: r.amount, meta: { why: 'Daily Tournament', day: r.day, rank: r.rank, wallet: 'bonus' } }]).catch(() => {});
  return { ...r, account: publicAccount((await getDoc('player', ses.u)).data) };
};
// ---------- r36.40: verify a round — the server reads it back from its own log, checks the sums and signs a receipt ----------
A.verifyRound = async (req, b) => {
  const ses = await me(req), id = Math.floor(Number(b.id)); if (!(id > 0)) throw new Fail('Choose a round from your history.');
  const [e] = await (await import('./_db.js')).call('events', { username: ses.u, kind: 'spin', before: id + 1, limit: 1 });
  if (!e || Number(e.id) !== id) throw new Fail('This round is not in your history.', 404);
  const R = await import('./_receipt.js'); return R.check(e, (gameFor(await settings(), e.game) || {}).title || e.game);
};
// ---------- r36.41: banner taps for the admin's daily report (counts only, no player data) ----------
const bSeen = new Map();
A.bclick = async (req, b) => {
  const id = String(b.id || '').slice(0, 40); if (!/^[\w-]+$/.test(id)) return { ok: false };
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0] + '|' + id, t = bSeen.get(ip); if (t && now() - t < 30000) return { ok: true }; bSeen.set(ip, now()); if (bSeen.size > 5000) bSeen.clear();
  const dk = new Date(now()).toISOString().slice(0, 10);
  await update('cfg', 'bclicks', d => { const x = (d[dk] ||= {}); x[id] = (x[id] || 0) + 1; for (const k of Object.keys(d)) if (k < new Date(now() - 40 * DAY).toISOString().slice(0, 10)) delete d[k]; }, { create: () => ({}) }).catch(() => {});
  return { ok: true };
};

// ---------- r36.51: VG Coins shop ----------
const CHEST = [{ kind: 'fs', value: 5, w: 40 }, { kind: 'fs', value: 10, w: 30 }, { kind: 'fs', value: 20, w: 12 }, { kind: 'wheel', value: 1, w: 18 }];
A.shopBuy = async (req, b) => {
  const ses = await me(req), s = await settings();
  if (!s.shop?.on) throw new Fail('The shop is closed right now.');
  const it = (s.shop.items || []).find(x => x.id === b.id && x.on); if (!it) throw new Fail('This item is not in the shop.');
  let ev = [], got;
  const r = await update('player', ses.u, a => {
    playable(a, s); ev = [];
    if (it.kind === 'frame' && (a.frames || []).includes(it.value)) throw new Fail('You already have this frame.');
    if ((a.coins || 0) < it.price) throw new Fail(`You need ${it.price - (a.coins || 0)} more VG Coins.`, 400, { code: 'coins' });
    a.coins -= it.price;
    let g = it;
    if (it.kind === 'chest') { let x = rand() * CHEST.reduce((t, c) => t + c.w, 0); g = CHEST.find(c => (x -= c.w) < 0) || CHEST[0]; }
    got = { kind: g.kind, value: g.value };
    if (g.kind === 'fs' || g.kind === 'bonus') giveReward(a, { kind: g.kind, value: g.value }, 'VG Coins shop', ev);
    if (g.kind === 'wheel') { a.wheelBuy = (a.wheelBuy || 0) + g.value; note(a, 'VG Coins shop: +1 Champion Wheel spin.'); }
    if (g.kind === 'frame') { a.frames = [...(a.frames || []), g.value]; a.frame = g.value; note(a, `VG Coins shop: new avatar frame.`); }
    a.coinLog = [{ at: now(), id: it.id, price: it.price }, ...(a.coinLog || [])].slice(0, 30);
  });
  ev.forEach(e => e.kind = 'bonus');
  await events([...ev, { kind: 'shop', username: ses.u, amount: 0, meta: { item: it.id, price: it.price, got } }]);
  return { got, account: publicAccount(r.data) };
};

// ---------- r36.51: the player's own data (GDPR) and closing the account ----------
A.myData = async req => {
  const ses = await me(req), a = (await getDoc('player', ses.u)).data, { call } = await import('./_db.js');
  const [rows, devs] = await Promise.all([call('events', { username: ses.u, before: null, limit: 1000 }), listSessions('player', ses.u)]);
  const { salt, pass, pin, devs: _known, nets: _nets, totp: _t, pk, adminNotes, pending, rounds, gambleLast, depIdem, wdIdem, ...acc } = a;
  return { exported: new Date().toISOString(), about: 'Your Vegas Games data: profile, settings, balances and limits, plus the last 1,000 records of your activity (rounds, payments, bonuses).', account: { ...acc, pin: !!pin, passkeys: (pk || []).map(k => ({ device: k.label, at: k.at, last: k.last })) }, devices: devs.map(x => ({ dev: x.dev || '', at: x.at || null })), activity: rows };
};
A.closeAccount = async (req, b) => {
  const ses = await me(req), d = await getDoc('player', ses.u);
  if (!d || !(await GU.guarded(req, 'playerpw', ses.u, () => GU.checkPass(d.data, b.password)))) throw new Fail('Wrong password.', 400, { code: 'pw' });
  await update('player', ses.u, a => {
    if ((a.cash || 0) > 0.004 || (a.reserved || 0) > 0.004) throw new Fail('Withdraw your Cash first. An account with Cash or a withdrawal in progress can\'t be closed.', 400, { code: 'cash' });
    a.status = 'closed'; a.closedAt = now(); a.closeReason = String(b.reason || '').slice(0, 80);
    a.bonus = 0; a.freeSpins = 0; a.email = ''; a.dob = ''; a.nets = []; a.totp = null; a.pk = []; a.display = a.username; a.portrait = false; a.payout = null;
  });
  await (await import('./_support.js')).wipePics('p:' + ses.u).catch(() => {});
  for (const x of await listSessions('player', ses.u)) await endSession(x.id);
  await events([{ kind: 'rg', username: ses.u, meta: { closed: true, reason: String(b.reason || '').slice(0, 80) } }]);
  return { closed: true };
};

A.history = async (req, b) => {
  const ses = await me(req);
  const rows = await (await import('./_db.js')).call('events', { username: ses.u, kind: b.kind === 'spins' ? 'spin' : null, before: b.before || null, limit: 100 });
  return { rows: b.kind === 'spins' ? rows : rows.filter(e => e.kind !== 'spin') };
};

// ---------- notifications ----------
A.pushKey = async () => ({ key: await (await import('./_push.js')).publicKey() });
A.pushSub = async (req, b) => {
  const P = await import('./_push.js');
  if (!P.pushReady) throw new Fail('Notifications are not available right now.');
  const ses = await readSession(req, 'player').catch(() => null);
  try { await P.saveSub(b.sub, ses?.u || null); } catch { throw new Fail('This browser could not turn on notifications.'); }
  return { ok: true, linked: !!ses };
};
A.pushPrefs = async (req, b) => {      // tournament alerts on/off (the browser subscription itself is the consent to notifications)
  const ses = await me(req);
  const r = await update('player', ses.u, a => { a.tourPush = b.tour !== false; });
  if (r.missing) throw new Fail('Please log in again.', 401);
  return { tour: r.data.tourPush !== false };
};
A.pushUnsub = async (req, b) => { const P = await import('./_push.js'); if (b.endpoint) await P.dropSub(b.endpoint).catch(() => {}); return { ok: true }; };

// ---------- deposits by transfer (see _cashier.js). Only the owner of a request can see or change it. ----------
A.dep = async (req, b) => {
  const ses = await me(req), C = await import('./_cashier.js');
  let out;
  if (b.step === 'create') out = await C.playerCreate(ses.u, b);
  else if (b.step === 'sent') out = await C.playerSent(ses.u, b);
  else if (b.step === 'cancel') out = await C.playerCancel(ses.u, b);
  else if (b.step === 'payout') out = await C.playerPayout(ses.u, b);
  else if (b.step === 'withdraw') { const a = (await getDoc('player', ses.u)).data; await SF.kycGate(a, Number(b.cents) || 0); if (a.totp?.on) { if (!b.code) throw new Fail('Enter the 6-digit code from your phone.', 401, { code: 'need2' }); await SF.useCode2(req, ses.u, b.code); } out = await C.playerWithdraw(ses.u, b); }
  else return C.playerGet(ses.u);
  return { ...out, ...(await C.playerGet(ses.u)) };
};

A.code2 = async (req, b) => SF.code2(req, await me(req), b);          // r37.03 code from the phone
A.kyc = async (req, b) => SF.kycPlayer(await me(req), b);

// ---------- live support (player side). Signed-in players use their account; visitors use their own secret. ----------
A.chat = async (req, b) => {
  const S = await import('./_support.js');
  const ses = await readSession(req, 'player').catch(() => null);
  const id = S.chatIdFor(ses?.u, ses ? null : b.gs);
  const name = ses ? (await getDoc('player', ses.u))?.data.display || ses.u : 'Visitor ' + id.slice(2, 6).toUpperCase();
  if (b.step === 'send') return { chat: S.playerView(await S.playerSend(id, { user: ses?.u || null, name, text: b.text, cid: b.cid, pic: ses ? b.pic : null })) };
  if (b.step === 'pic') return (await X2()).getPic(b.pic, id);   // r37.25: only a picture of this conversation
  if (b.step === 'read') return { chat: S.playerView(await S.playerRead(id)) };
  return { chat: S.playerView(await S.playerGet(id)) };
};

// ---------- r36.99 errors on the phone, password by email, best rounds (see _health.js) ----------
const HL = () => import('./_health.js');
A.err = async (req, b) => { const ses = await readSession(req, 'player').catch(() => null); return (await HL()).errReport(req, b, ses?.u || null); };
A.srch = async (req, b) => { const ses = await readSession(req, 'player').catch(() => null); await (await X2()).searchMiss(ses?.u || GU.deviceOf(b) || GU.ipOf(req), b.q); return { ok: true }; };   // r37.25
A.forgot = async (req, b) => (await HL()).forgot(req, b);
A.resetPw = async (req, b) => (await HL()).resetPw(b);
A.album = async req => { const ses = await me(req), s = await settings(); return (await HL()).album(ses.u, id => (gameFor(s, id) || {}).title || id); };
// r37.20 slot duels (_duel.js): no stake and no prize, the players' own spins are compared
const DU = () => import('./_duel.js'), duName = async u => { const p = (await getDoc('player', u))?.data; return String(p?.anon || p?.display || u).slice(0, 16); };
A.duel = async req => (await DU()).state((await me(req)).u);
A.duelNew = async (req, b) => { const { u } = await me(req); return (await DU()).create(u, await duName(u), b); };
A.duelJoin = async (req, b) => { const { u } = await me(req); return (await DU()).join(u, await duName(u), b); };
A.duelCancel = async req => (await DU()).cancel((await me(req)).u);
A.albumRound = async (req, b) => { const ses = await me(req); return (await HL()).albumRound(ses.u, b.id); };

export default async function handler(req, res) {
  cors(req, res, '*');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  try {
    const b = req.method === 'GET' ? Object.fromEntries(new URL(req.url, 'http://x').searchParams) : await body(req);
    const fn = Object.hasOwn(A, b.a) ? A[b.a] : null;
    GU.throttle(req); if (['login', 'register', 'password', 'closeAccount', 'dep', 'chat', 'promo', 'promoCode', 'err', 'srch', 'forgot', 'resetPw', 'code2', 'kyc', 'pkStart', 'pkIn', 'passkey', 'statement', 'findRounds', 'myBonuses', 'unlock'].includes(b.a)) GU.throttle(req, 'slow', 1, 15);
    if (!fn) throw new Fail('Unknown action.', 404);
    send(res, 200, await fn(req, b));
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    send(res, e.status || 500, { error: e instanceof Fail ? e.message : 'Something went wrong. Please try again.', needPin: e.needPin || undefined, code: e instanceof Fail ? e.code : undefined, p: e instanceof Fail ? e.p : undefined });
  }
}
