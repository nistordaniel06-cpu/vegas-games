// r37.15 Casino games shown or hidden from the admin (Games → Tables, live, instant).
// One switch per game, the same ones the games already used to refuse new rounds: cfg/tables (single tables, instant games)
// and cfg/live (one entry per live table) + `_hide`: the whole live casino ('all') or one live game ('roulette', …).
// Off = gone from every page for the players and refused by the server. A round that is already open can always be finished.
import { Fail, getDoc, update } from './_core.js';
import { tableSettings, dropCache, INSTANT_IDS } from './_tables.js';
import { LIVE, liveOverrides, dropLive, famOf, schedNow } from './_mp.js';

export const FAMS = Object.keys(LIVE);
const SOLO = { blackjack: 'blackjack', roulette: 'roulette', poker: 'poker' };
const liveTables = f => LIVE[f];
/** what the players must not see: 'blackjack' 'roulette' 'poker' · 'in:<game>' · 'live' · 'live:<game>' · 'lt:<table>' */
export async function hidden(fresh) {
  if (fresh) { dropCache(); dropLive(); }
  const [t, o] = await Promise.all([tableSettings(fresh), liveOverrides()]), h = new Set(o._hide || []), out = [];
  for (const k of Object.keys(SOLO)) if (!t[k].on || (k === 'poker' && !t.poker.tables.some(x => x.on))) out.push(k);
  if (!t.poker.on || !t.poker.tables.some(x => x.on && x.omaha)) out.push('omaha'); if (t.duel?.on === false) out.push('duel');   // r37.20
  for (const k of INSTANT_IDS) if (t.instant?.[k]?.on === false) out.push('in:' + k);
  let any = false;
  for (const f of FAMS) {
    const off = h.has('all') || h.has(f); let one = false;
    for (const b of liveTables(f)) if (off || (r => r ? r.m === 'closed' : o[b.id]?.on === false)(schedNow(o._sched?.[b.id]))) out.push('lt:' + b.id); else one = true;
    if (one) any = true; else out.push('live:' + f);
  }
  if (!any) out.push('live');
  return out;
}
/** admin: every switch as it was set, so hiding the whole live casino does not forget what was off before */
export async function switches() {
  dropCache(); dropLive();
  const [t, o] = await Promise.all([tableSettings(true), liveOverrides()]), h = new Set(o._hide || []);
  return { solo: { ...Object.fromEntries(Object.keys(SOLO).map(k => [k, !!t[k].on])), omaha: t.poker.tables.some(x => x.on && x.omaha), duel: t.duel?.on !== false }, instant: Object.fromEntries(INSTANT_IDS.map(k => [k, t.instant?.[k]?.on !== false])), live: !h.has('all'),
    fams: FAMS.map(f => ({ id: f, on: !h.has(f), tables: liveTables(f).map(b => ({ id: b.id, name: b.name, on: o[b.id]?.on !== false })) })) };
}
export async function setSwitch(key, on) {
  const [a, b] = String(key).split(':'); on = !!on;
  const tab = async fn => { const cur = await tableSettings(true); await update('cfg', 'tables', d => { if (!d.blackjack) Object.assign(d, structuredClone(cur)); fn(d); }, { create: () => structuredClone(cur) }); };
  const liv = fn => update('cfg', 'live', fn, { create: () => ({}) });
  if (a === 'duel' && !b) await tab(d => { d.duel = { on }; });
  else if (a === 'omaha' && !b) { const cur = await tableSettings(true); await tab(d => { d.poker = { ...cur.poker, ...d.poker, v: 2, tables: cur.poker.tables.map(x => x.omaha ? { ...x, on } : x) }; }); }
  else if (a in SOLO && !b) await tab(d => { d[a].on = on; });
  else if (a === 'in' && (b === '*' || INSTANT_IDS.includes(b))) await tab(d => { d.instant ||= {}; for (const k of b === '*' ? INSTANT_IDS : [b]) d.instant[k] = { ...d.instant[k], on }; });
  else if (a === 'live' && (!b || FAMS.includes(b))) await liv(d => { const s = new Set(d._hide || []); on ? s.delete(b || 'all') : s.add(b || 'all'); d._hide = [...s]; });
  else if (a === 'lt' && FAMS.some(f => liveTables(f).some(x => x.id === b))) await liv(d => { d[b] = { ...d[b], on }; });
  else throw new Fail('Unknown game.');
  dropCache(); dropLive();
}
/** rounds the player started and has not finished, only in games that are hidden now: the Casino page offers them */
export async function unfinished(u) {
  const h = new Set(await hidden()), out = [], g = (await getDoc('tg', u))?.data || {}, add = (k, href) => { if (h.has(k)) out.push({ k, href }); };
  if (g.bj?.status === 'play') add('blackjack', '#/table/blackjack?solo');
  if (g.mf && !g.mf.done) add('in:mines', '#/instant/mines');
  if (g.vp && !g.vp.done) add('in:' + g.vp.game, '#/instant/' + g.vp.game);
  if (g.hl && !g.hl.done) add('in:hilo', '#/instant/hilo');
  if (g.tc && !g.tc.done) add('in:tcp', '#/instant/tcp');
  if (g.rd && !g.rd.done) add('in:reddog', '#/instant/reddog'); if (g.sd && !g.sd.done) add('in:stud', '#/instant/stud');   // r37.21
  if (h.has('poker')) for (const t of (await tableSettings()).poker.tables) if ((await getDoc('pkt', t.id))?.data?.seats?.some(s => s?.u === u)) add('poker', '#/table/poker?t=' + t.id);
  for (const f of ['blackjack']) for (const b of liveTables(f)) if (h.has('lt:' + b.id) && famOf(b.game) === f && (await getDoc('mpt', b.id))?.data?.seats?.some?.(s => s?.u === u)) add('lt:' + b.id, `#/table/blackjack?live=${b.id}`);
  return out;
}
