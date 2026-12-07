// Admin API for the Vegas Games admin panel (separate site). POST /api/admin { a: action, ...args }.
// Roles: support (view, notes, messages) < admin (balances, blocks, game and promo settings) < owner (admins, maintenance, deletes).
import {
  cors, body, Fail, send, hashPw, randHex, safeEq, checkPw, newSession, readSession, endSession, endAllSessions,
  settings, saveSettings, defaultSettings, pools, poolUpdate, pid, total, note, publicAccount, events, audit,
  call, getDoc, putDoc, update, delDoc, round2, now, GAMES, TIERS, STAKES
} from './_core.js';

const ORIGINS = (process.env.ADMIN_ORIGINS || 'https://vegas-games-admin.vercel.app,https://vegasgames-admin.vercel.app,http://localhost:8766').split(',');
const RANK = { support: 1, admin: 2, owner: 3 };
const need = (adm, role) => { if (RANK[adm.role] < RANK[role]) throw new Fail('Your role can\'t do this.', 403); };
const num = (v, min, max, label) => { const n = Number(v); if (!Number.isFinite(n) || n < min || n > max) throw new Fail(`${label} must be between ${min} and ${max}.`); return n; };
const str = (v, max = 200) => String(v ?? '').trim().slice(0, max);

async function who(req) {
  const ses = await readSession(req, 'admin');
  if (!ses) throw new Fail('Please log in again.', 401);
  const d = await getDoc('admin', ses.u);
  if (!d || d.data.disabled) throw new Fail('Please log in again.', 401);
  return { ...d.data, sessionId: ses.id };
}
const pubAdmin = a => ({ username: a.username, role: a.role, created: a.created, lastLogin: a.lastLogin, disabled: !!a.disabled, mustChange: !!a.mustChange });

const A = {};

A.login = async (req, b) => {
  const id = pid(b.username), d = await getDoc('admin', id);
  if (!d || d.data.disabled || !safeEq(await hashPw(String(b.password || ''), d.data.salt), d.data.pass)) {
    await new Promise(r => setTimeout(r, 600));
    throw new Fail('Wrong username or password.', 401);
  }
  await update('admin', id, a => { a.lastLogin = now(); });
  await audit(d.data, 'login', id);
  return { token: await newSession('admin', id, 12), admin: pubAdmin(d.data) };
};
A.logout = async (req, b) => { const s = await readSession(req, 'admin'); if (b?.endpoint) await import('./_support.js').then(S => S.deviceDrop(b.endpoint)).catch(() => {}); if (s) await endSession(s.id); return { ok: true }; };
A.me = async req => ({ admin: pubAdmin(await who(req)) });
A.password = async (req, b) => {
  const adm = await who(req);
  if (!safeEq(await hashPw(String(b.current || ''), adm.salt), adm.pass)) throw new Fail('Your current password is not correct.');
  checkPw(b.next, 'New password');
  const salt = randHex(16), pass = await hashPw(b.next, salt);
  const r = await update('admin', pid(adm.username), a => { a.salt = salt; a.pass = pass; a.mustChange = false; });
  await audit(adm, 'password_change', adm.username);
  return { admin: pubAdmin(r.data) };
};

// ---------- overview ----------
A.dashboard = async req => {
  await who(req);
  const [rep, p, recent] = await Promise.all([call('report', { from: new Date(now() - 14 * 864e5).toISOString() }), pools(), call('list', { col: 'player', sort: 'updated', limit: 200 })]);
  const online = recent.rows.filter(r => now() - (r.data.lastSeen || 0) < 10 * 60e3).length;
  const today = await call('report', { from: new Date(new Date().setUTCHours(0, 0, 0, 0)).toISOString() });
  return { report: rep, today: today.totals, pools: p, online, players: rep.player_count };
};
A.report = async (req, b) => { await who(req); return call('report', { from: b.from || null, to: b.to || null }); };

// ---------- players ----------
A.players = async (req, b) => {
  await who(req);
  const r = await call('list', { col: 'player', q: str(b.q, 60), sort: b.sort || 'updated', limit: Math.min(+b.limit || 50, 200), offset: +b.offset || 0 });
  return { total: r.total, rows: r.rows.map(x => { const a = x.data; return { id: x.id, username: a.username, email: a.email, display: a.display, cash: a.cash, bonus: a.bonus, total: total(a), freeSpins: a.freeSpins, vip: a.vip, status: a.status || 'active', created: a.created, lastSeen: a.lastSeen, excludedUntil: a.excludedUntil, breakUntil: a.breakUntil }; }) };
};
A.player = async (req, b) => {
  await who(req);
  const d = await getDoc('player', pid(b.id));
  if (!d) throw new Fail('Player not found.', 404);
  const [ev, aud] = await Promise.all([call('events', { username: pid(b.id), limit: 150 }), call('audit', { target: pid(b.id), limit: 50 })]);
  return { account: { ...publicAccount(d.data), adminNotes: d.data.adminNotes || [] }, events: ev, audit: aud };
};
// Send a notification to every subscribed device (promotions, bonuses, news). Admin or owner.
A.broadcast = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const title = str(b.title).slice(0, 60), text = str(b.body).slice(0, 180), url = /^\/#\/[\w\/?=&-]*$/.test(b.url || '') ? b.url : '/#/';
  if (!title || !text) throw new Fail('Write a title and a message.');
  const P = await import('./_push.js');
  if (!P.pushReady) throw new Fail('Notifications are not configured on the server.');
  const r = await P.broadcast({ title, body: text, url, tag: 'promo-' + Date.now() }, d => b.audience === 'players' ? !!d.data.user : true);
  await audit(adm, 'broadcast', b.audience === 'players' ? 'players' : 'all', { title, url, sent: r.sent, total: r.total });
  return r;
};
A.pushStats = async req => {
  await who(req); const P = await import('./_push.js');
  let total = 0, players = 0; for await (const d of P.allSubs()) { total++; if (d.data.user) players++; }
  return { ready: P.pushReady, total, players };
};
A.adjust = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const field = ['cash', 'bonus', 'freeSpins'].includes(b.field) ? b.field : null;
  if (!field) throw new Fail('Choose cash, bonus or free spins.');
  const delta = field === 'freeSpins' ? Math.round(num(b.delta, -100000, 100000, 'Amount')) : round2(num(b.delta, -1e7, 1e7, 'Amount'));
  const reason = str(b.reason); if (!reason) throw new Fail('Write a reason.');
  const r = await update('player', pid(b.id), a => {
    const next = field === 'freeSpins' ? a.freeSpins + delta : round2(a[field] + delta);
    if (next < 0) throw new Fail('The balance can\'t go below zero.');
    a[field] = next;
    if (b.notify) note(a, `${delta >= 0 ? 'Added' : 'Removed'} by Vegas Games: ${field === 'freeSpins' ? Math.abs(delta) + ' free spins' : '€' + Math.abs(delta).toFixed(2) + (field === 'bonus' ? ' bonus' : '')}. ${reason}`);
  });
  if (r.missing) throw new Fail('Player not found.', 404);
  await events([{ kind: 'admin_adjust', username: pid(b.id), amount: field === 'freeSpins' ? 0 : delta, meta: { field, delta, reason, admin: adm.username } }]);
  await audit(adm, 'adjust_' + field, pid(b.id), { delta, reason });
  if (b.notify && delta > 0) (await import('./_push.js')).notifyUser(pid(b.id), { title: field === 'freeSpins' ? 'Free spins added' : field === 'bonus' ? 'Bonus added' : 'EUR added', body: `${field === 'freeSpins' ? delta + ' free spins' : '€' + delta.toFixed(2) + (field === 'bonus' ? ' bonus' : '')} are in your account. ${reason}`.slice(0, 180), url: '/#/wallet', tag: 'bonus' }).catch(() => {});
  return { account: publicAccount(r.data) };
};
A.status = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const status = b.status === 'blocked' ? 'blocked' : 'active', reason = str(b.reason);
  if (status === 'blocked' && !reason) throw new Fail('Write a reason for the block.');
  const r = await update('player', pid(b.id), a => { a.status = status; a.blockReason = status === 'blocked' ? reason : ''; });
  if (r.missing) throw new Fail('Player not found.', 404);
  if (status === 'blocked') await endAllSessions('player', pid(b.id));
  await audit(adm, status === 'blocked' ? 'block' : 'unblock', pid(b.id), { reason });
  return { account: publicAccount(r.data) };
};
A.note = async (req, b) => {
  const adm = await who(req), text = str(b.text, 1000); if (!text) throw new Fail('Write a note.');
  const r = await update('player', pid(b.id), a => { a.adminNotes = [{ at: now(), by: adm.username, text }, ...(a.adminNotes || [])].slice(0, 100); });
  if (r.missing) throw new Fail('Player not found.', 404);
  await audit(adm, 'note', pid(b.id), { text });
  return { account: publicAccount(r.data) };
};
A.message = async (req, b) => {
  const adm = await who(req), text = str(b.text, 500); if (!text) throw new Fail('Write a message.');
  const ids = b.all ? null : [pid(b.id)];
  if (!ids) need(adm, 'admin');
  let n = 0;
  if (ids) { const r = await update('player', ids[0], a => note(a, text)); if (r.missing) throw new Fail('Player not found.', 404); n = 1; }
  else for (let off = 0; ; off += 500) {
    const page = await call('list', { col: 'player', limit: 500, offset: off });
    for (const row of page.rows) { await update('player', row.id, a => note(a, text)); n++; }
    if (page.rows.length < 500) break;
  }
  await audit(adm, b.all ? 'message_all' : 'message', b.all ? '*' : ids[0], { text, count: n });
  if (b.push) { const P = await import('./_push.js'); const msg = { title: 'Message from Vegas Games', body: text.slice(0, 180), url: '/#/menu', tag: 'msg' }; if (ids) await P.notifyUser(ids[0], msg).catch(() => {}); else await P.broadcast(msg, d => !!d.data.user).catch(() => {}); }
  return { sent: n };
};
A.resetPassword = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const temp = 'Vg' + randHex(4) + '7';
  const d = await getDoc('player', pid(b.id)); if (!d) throw new Fail('Player not found.', 404);
  const pass = await hashPw(temp, d.data.salt);
  await update('player', pid(b.id), a => { a.pass = pass; a.pin = null; note(a, 'Your password was reset by support.'); });
  await endAllSessions('player', pid(b.id));
  await audit(adm, 'reset_password', pid(b.id));
  return { temp };
};
A.deletePlayer = async (req, b) => {
  const adm = await who(req); need(adm, 'owner');
  if (str(b.confirm) !== pid(b.id)) throw new Fail('Type the username to confirm.');
  await endAllSessions('player', pid(b.id));
  await delDoc('player', pid(b.id));
  await audit(adm, 'delete_player', pid(b.id));
  return { ok: true };
};
A.events = async (req, b) => { await who(req); return { rows: await call('events', { username: b.username ? pid(b.username) : null, kind: b.kind || null, game: b.game || null, before: b.before || null, limit: 200 }) }; };

// ---------- settings ----------
A.settings = async req => {
  await who(req);
  return { settings: await settings(true), pools: await pools(), catalog: GAMES.map(g => ({ id: g.id, title: g.title, studio: g.studio, mode: g.mode, lines: g.lines, vol: g.vol, buy: g.buy, jackpot: g.jackpot, icon: g.icon, colors: g.colors })), stakes: STAKES };
};
function cleanSection(section, v, s) {
  switch (section) {
    case 'games': {
      const out = {};
      for (const g of GAMES) {
        const c = v[g.id]; if (!c) continue;
        const minBet = num(c.minBet, STAKES[0], STAKES[STAKES.length - 1], 'Min stake'), maxBet = num(c.maxBet, minBet, STAKES[STAKES.length - 1], 'Max stake');
        out[g.id] = { enabled: !!c.enabled, badge: ['', 'HOT', 'NEW'].includes(c.badge) ? c.badge : '', order: Math.round(num(c.order, 0, 999, 'Order')), minBet, maxBet, payout: num(c.payout, 50, 120, 'Payout factor (%)'), title: str(c.title, 40) || g.title };
      }
      return { ...s.games, ...out };
    }
    case 'promos': return (Array.isArray(v) ? v : []).slice(0, 8).map(p => ({ title: str(p.title, 20), strong: str(p.strong, 30), line: str(p.line, 40), extra: str(p.extra, 12), extraSub: str(p.extraSub, 20), cta: str(p.cta, 20) || 'PLAY NOW', action: ['welcome', 'missions', 'jackpots', 'wheel', 'slots'].includes(p.action) ? p.action : 'slots', art: ['seven', 'clover', 'bell', 'crown', 'diamond', 'star', 'dollar', 'cherry'].includes(p.art) ? p.art : 'seven', enabled: !!p.enabled }));
    case 'wheel': {
      const segs = (v.segments || []).slice(0, 12).map(w => ({ id: str(w.id, 20) || randHex(3), label: str(w.label, 10), sub: str(w.sub, 14), kind: ['fs', 'bonus', 'jackpot'].includes(w.kind) ? w.kind : 'bonus', value: num(w.value, 0, 100000, 'Prize'), color: ['black', 'red', 'gold'].includes(w.color) ? w.color : 'black', weight: num(w.weight, 0, 1000, 'Weight') }));
      if (segs.length < 3) throw new Fail('The wheel needs at least 3 segments.');
      if (!segs.some(w => w.weight > 0)) throw new Fail('At least one segment needs a weight above 0.');
      return { cooldownHours: num(v.cooldownHours, 1, 168, 'Cooldown (hours)'), segments: segs };
    }
    case 'missions': return (v || []).map(m => { const base = s.missions.find(x => x.id === m.id); if (!base) return null; return { ...base, title: str(m.title, 40) || base.title, text: str(m.text, 120) || base.text, goal: num(m.goal, 1, 100000, 'Goal'), hours: num(m.hours, 1, 24 * 60, 'Hours'), reward: { kind: m.reward?.kind === 'fs' ? 'fs' : 'bonus', value: num(m.reward?.value, 1, 100000, 'Reward') }, enabled: !!m.enabled }; }).filter(Boolean);
    case 'welcome': return { signupCash: num(v.signupCash, 0, 100000, 'Sign-up cash'), signupBonus: num(v.signupBonus, 0, 100000, 'Sign-up bonus'), bonus: num(v.bonus, 0, 100000, 'Welcome bonus'), freeSpins: Math.round(num(v.freeSpins, 0, 10000, 'Free spins')), fsStake: num(v.fsStake, 0.2, 10, 'Free spin stake') };
    case 'jackpots': return Object.fromEntries(Object.entries(s.jackpots).map(([k, j]) => { const n = v[k] || j; return [k, { name: str(n.name, 40) || j.name, enabled: !!n.enabled, seed: Object.fromEntries(TIERS.map(t => [t, num(n.seed?.[t], 1, 1e7, t.toUpperCase() + ' seed')])) }]; }));
    case 'jackpotRate': return num(v, 0, 10, 'Jackpot drop rate');
    case 'vip': return s.vip.map((t, i) => ({ ...t, name: str(v[i]?.name, 20) || t.name, at: i === 0 ? 0 : num(v[i]?.at, 1, 1e9, 'Points'), mult: num(v[i]?.mult, 1, 1000, 'Multiplier') }));
    case 'maxTopup': return num(v, 1, 1e6, 'Max top-up');
    case 'maintenance': return { on: !!v.on, message: str(v.message, 200) || 'Maintenance in progress.' };
    case 'announcement': return str(v, 200);
  }
  throw new Fail('Unknown section.');
}
A.saveSettings = async (req, b) => {
  const adm = await who(req); need(adm, b.section === 'maintenance' ? 'owner' : 'admin');
  const cur = await settings(true), val = cleanSection(b.section, b.value, cur);
  const s = await saveSettings(x => { x[b.section] = val; });
  await audit(adm, 'settings_' + b.section, b.section, { value: val });
  return { settings: s };
};
A.resetSection = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  const def = defaultSettings(); if (!(b.section in def)) throw new Fail('Unknown section.');
  const s = await saveSettings(x => { x[b.section] = def[b.section]; });
  await audit(adm, 'settings_reset_' + b.section, b.section);
  return { settings: s };
};
A.setPool = async (req, b) => {
  const adm = await who(req); need(adm, 'admin');
  if (!TIERS.includes(b.tier)) throw new Fail('Unknown tier.');
  const value = round2(num(b.value, 0, 1e8, 'Value'));
  await poolUpdate(p => { if (!p[b.group]) throw new Fail('Unknown jackpot.'); p[b.group][b.tier] = value; });
  await audit(adm, 'set_pool', b.group + '.' + b.tier, { value });
  return { pools: await pools() };
};
A.audit = async (req, b) => { const adm = await who(req); need(adm, 'admin'); return { rows: await call('audit', { admin: b.admin || null, target: b.target || null, before: b.before || null, limit: 200 }) }; };

// ---------- admins ----------
A.admins = async req => { const adm = await who(req); need(adm, 'owner'); const r = await call('list', { col: 'admin', sort: 'id', limit: 200 }); return { rows: r.rows.map(x => pubAdmin(x.data)) }; };
A.saveAdmin = async (req, b) => {
  const adm = await who(req); need(adm, 'owner');
  const id = pid(b.username), role = ['support', 'admin', 'owner'].includes(b.role) ? b.role : 'support';
  if (!/^[a-z0-9_]{3,20}$/.test(id)) throw new Fail('Username: 3–20 letters, numbers or underscores.');
  const d = await getDoc('admin', id);
  if (!d) {
    checkPw(b.password);
    const salt = randHex(16);
    await putDoc('admin', id, { username: id, role, salt, pass: await hashPw(b.password, salt), created: now(), disabled: false, mustChange: true }, { create: true });
    await audit(adm, 'admin_create', id, { role });
  } else {
    if (id === pid(adm.username) && (role !== 'owner' || b.disabled)) throw new Fail('You can\'t lower or disable your own account.');
    await update('admin', id, a => { a.role = role; a.disabled = !!b.disabled; });
    if (b.password) { checkPw(b.password); const salt = randHex(16), pass = await hashPw(b.password, salt); await update('admin', id, a => { a.salt = salt; a.pass = pass; a.mustChange = true; }); }
    if (b.disabled) await endAllSessions('admin', id);
    await audit(adm, 'admin_update', id, { role, disabled: !!b.disabled, password: !!b.password });
  }
  return A.admins(req);
};

// ---------- support inbox, admin devices, notification centre, alerts ----------
const SUP = () => import('./_support.js');
const fullChat = c => ({ ...c, msgs: c.msgs, history: c.history });
A.inbox = async (req, b) => { await who(req); const S = await SUP(); return S.inbox({ filter: ['all', 'new', 'unread', 'open', 'resolved'].includes(b.filter) ? b.filter : 'all', q: str(b.q, 40) }); };
A.chatGet = async (req, b) => { await who(req); const S = await SUP(); return { chat: fullChat(await S.adminOpen(str(b.id, 80))) }; };
A.chatTake = async (req, b) => { const adm = await who(req); const S = await SUP(); const c = await S.adminTake(str(b.id, 80), adm); await audit(adm, 'support_take', c.id); return { chat: fullChat(c) }; };
A.chatReply = async (req, b) => { const adm = await who(req); const S = await SUP(); const c = await S.adminReply(str(b.id, 80), adm, b.text, b.cid); return { chat: fullChat(c) }; };
A.chatStatus = async (req, b) => { const adm = await who(req); const S = await SUP(); const c = await S.adminStatus(str(b.id, 80), adm, b.status); await audit(adm, 'support_' + c.status, c.id); return { chat: fullChat(c) }; };
A.notes = async (req, b) => { await who(req); const S = await SUP(); return { rows: await S.notes({}) }; };
A.devKey = async req => { await who(req); const P = await import('./_push.js'); return { key: await P.publicKey() }; };
A.devGet = async (req, b) => { const adm = await who(req); const S = await SUP(); return S.deviceGet(adm, b.endpoint); };
A.devSave = async (req, b) => { const adm = await who(req); const S = await SUP(); const r = await S.deviceSave(adm, b.sub, b.prefs); await audit(adm, 'device_link', r.id); return r; };
A.devTest = async (req, b) => { const adm = await who(req); const S = await SUP(); return S.deviceTest(adm, b.endpoint); };
A.devDrop = async (req, b) => { await who(req); const S = await SUP(); await S.deviceDrop(b.endpoint); return { ok: true }; };
A.alerts = async req => { await who(req); const S = await SUP(); return { rows: await S.alerts() }; };
A.alert = async (req, b) => { await who(req); const S = await SUP(); return { alert: await S.alertGet(str(b.id, 40)) }; };
A.alertStatus = async (req, b) => { const adm = await who(req); const S = await SUP(); const a = await S.alertStatus(str(b.id, 40), adm, b.status); await audit(adm, 'alert_' + b.status, a.id); return { alert: a }; };
// Demonstration only: no real suspicion source exists yet, so these create events clearly marked TEST.
A.testEvent = async (req, b) => {
  const adm = await who(req); need(adm, 'admin'); const S = await SUP();
  if (b.kind === 'alert') { const a = await S.raiseAlert({ source: 'TEST', reason: 'TEST · Multiple logins from different locations (simulated)', severity: 'high', account: str(b.account, 40) || null, test: true }); await audit(adm, 'test_alert', a.id); return { alert: a }; }
  const n = await S.adminNotify('admin', { title: 'TEST · Admin notice', body: 'TEST notice created from the admin panel', url: '#/notifications', test: true }); await audit(adm, 'test_notice', n.id); return { note: n };
};

export default async function handler(req, res) {
  cors(req, res, ORIGINS);
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (req.headers.origin && !ORIGINS.includes(req.headers.origin)) return send(res, 403, { error: 'Forbidden origin.' });
  try {
    const b = await body(req);
    const fn = A[b.a];
    if (!fn || req.method !== 'POST') throw new Fail('Unknown action.', 404);
    const adm = b.a === 'login' || b.a === 'logout' || b.a === 'me' || b.a === 'password' ? null : await who(req);
    if (adm?.mustChange) throw new Fail('Change your password first.', 428);
    send(res, 200, await fn(req, b));
  } catch (e) {
    if (!(e instanceof Fail)) console.error(e);
    send(res, e.status || 500, { error: e instanceof Fail ? e.message : 'Something went wrong. Please try again.' });
  }
}
