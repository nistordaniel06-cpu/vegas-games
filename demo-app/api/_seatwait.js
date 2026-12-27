// r37.23 "Tell me when a seat is free" at full Blackjack and poker tables: one list per table, kept for 3 hours. When a seat
// of a full table becomes free, everybody on its list gets one message (first come, first served) and leaves the list.
import { Fail, getDoc, update, now, note, timeUp } from './_core.js';
import { notifyUser } from './_push.js';
const ID = 'seatw', LIFE = 3 * 36e5, MAX = 50, fresh = l => (l || []).filter(x => now() - x.at < LIFE);
export const isFull = T => Array.isArray(T?.seats) && T.seats.length > 0 && T.seats.every(Boolean);
const doc = async id => { const p = await getDoc('mpt', id) || await getDoc('pkt', id); return p?.data || null; };
async function take(id, u) { await update('cfg', ID, d => { const l = fresh(d.t[id]), n = l.filter(x => x.u !== u); if (n.length === (d.t[id] || []).length) return { abort: true }; if (n.length) d.t[id] = n; else delete d.t[id]; }); }
export async function wait(u, id, b) {
  if (b.step === 'get') return { on: fresh((await getDoc('cfg', ID))?.data.t[id]).some(x => x.u === u) };
  if (b.step === 'off') { await take(id, u); return { on: false }; }
  const T = await doc(id); if (!T?.seats) throw new Fail('This table does not exist.', 404);
  if (T.seats.some(x => x?.u === u)) return { on: false }; if (!isFull(T)) return { on: false, free: true };
  const r = await update('cfg', ID, d => { for (const k of Object.keys(d.t)) { d.t[k] = fresh(d.t[k]); if (!d.t[k].length) delete d.t[k]; } const l = d.t[id] || []; if (l.some(x => x.u === u)) return { abort: true }; if (l.length >= MAX) { throw new Fail('Too many players are waiting for this table.', 409); } d.t[id] = [...l, { u, at: now() }]; }, { create: () => ({ t: {} }) }); void r;
  if (!isFull(await doc(id))) { await take(id, u); return { on: false, free: true }; }   // a seat became free in this very moment
  return { on: true };
}
/** called by the tables right after a full table lost a player */
export async function seatFree(id, name, poker, T) {
  let list = []; const r = await update('cfg', ID, d => { list = fresh(d.t[id]); if (!d.t[id]) return { abort: true }; delete d.t[id]; }); if (r.missing || r.abort) return 0;
  let n = 0; const url = poker ? `/#/table/poker?t=${id}` : `/#/table/blackjack?live=${id}`;
  for (const x of list) {
    const p = (await getDoc('player', x.u))?.data;   // nobody is called back to play while blocked, on a break, self-excluded or at the time limit
    if (!p || ['blocked', 'closed'].includes(p.status) || p.excludedUntil > now() || p.breakUntil > now() || timeUp(p) || T.seats.some(s => s?.u === x.u)) continue;
    await update('player', x.u, a => { note(a, `A seat is free at ${name}. First come, first served.`); }); n++;
    const ro = p.lang === 'ro'; await notifyUser(x.u, { title: ro ? 'S-a eliberat un loc' : 'A seat is free', body: ro ? `${name}: primul venit îl ia.` : `${name}: first come, first served.`, url, tag: 'seat-' + id }).catch(() => {});
  }
  return n;
}
