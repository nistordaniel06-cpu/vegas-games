// r37.20 Slot duel: two players, the same slot, 20 paid spins each inside 20 minutes; the highest single multiplier (win ÷ stake)
// wins. No money is staked on the duel and nothing is paid for it: the spins are the players' own ordinary spins, read from the
// log of finished rounds, so the duel can never change a balance. All duels live in one document (duel/all).
import { Fail, now, getDoc, update, settings, gameFor, note, randHex } from './_core.js';
import { call } from './_db.js';
import { tableSettings } from './_tables.js';

export const SPINS = 20, MINUTES = 20, WAIT = 15 * 60e3;
const ID = { create: () => ({ rows: [] }) }, mask = s => { s = String(s || 'player'); if (/^Player \d{4}$/.test(s)) return s; return s.length <= 2 ? s[0] + '***' : s.slice(0, 2) + '***' + s.slice(-1); };
const open = (d, t) => d.st === 'live' || (d.st === 'wait' && t - d.at < WAIT);
export const duelOn = async () => (await tableSettings()).duel?.on !== false;
/** the first 20 paid spins of one player on the duel's slot after its start: how many, the best multiplier, its win */
async function score(u, d) {
  const ev = await call('events', { username: u, kind: 'spin', limit: 1000 }), settled = new Map();
  for (const e of ev) if (e.meta?.settles) settled.set(e.meta.settles, Number(e.win) || 0);
  const mine = ev.filter(e => { const t = Date.parse(e.at); return e.game === d.g && Number(e.stake) > 0 && !e.meta?.free && !e.meta?.bought && t >= d.start && t <= d.end; }).reverse().slice(0, SPINS);
  let x = 0, w = 0; for (const e of mine) { const win = (Number(e.win) || 0) + (settled.get(e.meta?.nonce) || 0), m = Math.round(win / Number(e.stake) * 100) / 100; if (m > x) { x = m; w = Math.round(win * 100) / 100; } }
  return { n: mine.length, x, w };
}
async function settle(d, t) {
  const [a, b] = await Promise.all([score(d.a.u, d), score(d.b.u, d)]), full = a.n >= SPINS && b.n >= SPINS;
  return { a, b, done: full || t > d.end + 4000, win: a.x > b.x ? 'a' : b.x > a.x ? 'b' : 'tie' };
}
const view = (d, u, r, title, t) => { const s = d.a.u === u ? 'a' : 'b', o = s === 'a' ? 'b' : 'a', z = r || d.res;
  return { id: d.id, game: d.g, title: title(d.g), st: d.st, at: d.at, start: d.start || 0, left: d.st === 'live' ? Math.max(0, d.end - t) : d.st === 'wait' ? Math.max(0, d.at + WAIT - t) : 0, priv: !!d.priv,
    me: z?.[s] || { n: 0, x: 0, w: 0 }, foe: d.b ? { name: mask(d[o].name), ...(z?.[o] || { n: 0, x: 0, w: 0 }), w: undefined } : null, won: d.st === 'done' ? (z.win === 'tie' ? null : z.win === s) : undefined }; };
export async function state(u) {
  const s = await settings(), title = id => (gameFor(s, id) || {}).title || id, t = now(); let D = (await getDoc('duel', 'all'))?.data?.rows || [];
  const cur = D.find(d => d.st === 'live' && (d.a.u === u || d.b?.u === u)), r = cur ? await settle(cur, t) : null;
  if (r?.done) {
    let first = false;
    const n = await update('duel', 'all', x => { first = false; const d = x.rows.find(y => y.id === cur.id); if (!d || d.st !== 'live') return { abort: true }; first = true; d.st = 'done'; d.res = { a: r.a, b: r.b, win: r.win }; d.fin = t; }, ID); if (n?.data?.rows) D = n.data.rows;
    if (first) for (const k of ['a', 'b']) await update('player', cur[k].u, p => { note(p, `Slot duel on ${title(cur.g)}: ${r.win === 'tie' ? 'a draw' : r.win === k ? 'you won' : 'you lost'} (×${r[k].x} against ×${r[k === 'a' ? 'b' : 'a'].x}).`); }).catch(() => {});
  }
  const mine = D.filter(d => d.a.u === u || d.b?.u === u), act = mine.find(d => open(d, t)), ok = g => gameFor(s, g)?.enabled !== false;
  return { on: await duelOn(), spins: SPINS, minutes: MINUTES, now: t, active: act ? view(act, u, act.st === 'live' ? r : null, title, t) : null,
    open: D.filter(d => d.st === 'wait' && !d.priv && d.a.u !== u && open(d, t) && ok(d.g)).slice(-20).reverse().map(d => ({ id: d.id, game: d.g, title: title(d.g), name: mask(d.a.name), left: d.at + WAIT - t })),
    past: mine.filter(d => d.st === 'done').slice(-10).reverse().map(d => view(d, u, null, title, t)), tally: mine.filter(d => d.st === 'done').reduce((c, d) => { const k = d.res.win === 'tie' ? 'draw' : (d.a.u === u) === (d.res.win === 'a') ? 'won' : 'lost'; c[k]++; return c; }, { won: 0, lost: 0, draw: 0 }) };
}
const trim = (x, t) => { x.rows = x.rows.filter(d => open(d, t) || (d.st === 'done' && t - d.at < 30 * 864e5)).slice(-400); };
const busy = (x, u, t) => x.rows.some(d => open(d, t) && (d.a.u === u || d.b?.u === u));
export async function create(u, name, b) {
  if (!await duelOn()) throw new Fail('Slot duels are closed right now.', 403, { code: 'closed' });
  const s = await settings(), g = gameFor(s, String(b.game || '')); if (!g || g.enabled === false) throw new Fail('This slot is not open.', 404);
  const id = randHex(3).toUpperCase(), t = now();
  await update('duel', 'all', x => { trim(x, t); if (busy(x, u, t)) throw new Fail('You already have a duel.', 409); x.rows.push({ id, g: g.id, at: t, a: { u, name }, b: null, st: 'wait', priv: !!b.priv }); }, ID);
  return state(u);
}
export async function join(u, name, b) {
  if (!await duelOn()) throw new Fail('Slot duels are closed right now.', 403, { code: 'closed' });
  const id = String(b.id || '').replace(/[^a-z0-9]/gi, '').toUpperCase().slice(0, 8), t = now(); let host = null, g = '';
  await update('duel', 'all', x => { trim(x, t); const d = x.rows.find(y => y.id === id); if (!d || d.st !== 'wait' || !open(d, t)) throw new Fail('This duel is no longer open.', 404); if (d.a.u === u) throw new Fail('This is your own duel.', 409); if (busy(x, u, t)) throw new Fail('You already have a duel.', 409);
    d.b = { u, name }; d.st = 'live'; d.start = t; d.end = t + MINUTES * 60e3; host = d.a.u; g = d.g; }, ID);
  const s = await settings(); await update('player', host, p => { note(p, `Your slot duel on ${(gameFor(s, g) || {}).title || g} has started: ${SPINS} spins in ${MINUTES} minutes.`); }).catch(() => {});
  return state(u);
}
export async function cancel(u) {
  await update('duel', 'all', x => { const d = x.rows.find(y => y.st === 'wait' && y.a.u === u); if (!d) return { abort: true }; x.rows = x.rows.filter(y => y !== d); }, ID);
  return state(u);
}
