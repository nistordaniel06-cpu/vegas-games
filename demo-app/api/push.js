// Scheduled job (called every 15 minutes by the database scheduler with x-push-secret):
// tells signed-in subscribers when their Champion Wheel spin is ready again (once per cooldown).
import { send, Fail, now } from './_core.js';
import { getDoc, putDoc } from './_db.js';
import { keys, allSubs, sendSub } from './_push.js';
import { safeEq } from './_core.js';
import * as TR from './_tour.js';

export default async function handler(req, res) {
  try {
    const secret = (await keys()).cron;
    if (!secret || !safeEq(req.headers['x-push-secret'] || '', secret)) throw new Fail('Not allowed.', 403);
    const cfg = (await getDoc('cfg', 'settings'))?.data || {};
    const cd = ((cfg.wheel?.cooldownHours) || 24) * 36e5;
    let checked = 0, sent = 0;
    const cache = new Map();
    for await (const d of allSubs()) {
      if (!d.data.user) continue;
      checked++;
      let p = cache.get(d.data.user);
      if (p === undefined) { p = (await getDoc('player', d.data.user))?.data || null; cache.set(d.data.user, p); }
      if (!p || p.status === 'blocked') continue;
      // tournament alerts (on unless the player switched them off): prize waiting, and the last day of the week
      if (p.tourPush !== false) {
        let T = cache.get('tour:' + d.data.user); if (T === undefined) { T = await TR.state(d.data.user).catch(() => null); cache.set('tour:' + d.data.user, T); }
        const due = T?.prev?.due || 0, wk = T?.week, endsSoon = T && T.endsAt - now() < 864e5 && (T.tables.me || T.slots.me);
        if (due > 0 && d.data.tourPrize !== T.prev.week) {
          if (await sendSub(d, { title: 'Your tournament prize is waiting', body: 'You placed last week. Claim your play credits now.', url: '/#/tournaments', tag: 'tour' })) { sent++; d.data.tourPrize = T.prev.week; await putDoc('push', d.id, d.data).catch(() => {}); }
        } else if (endsSoon && d.data.tourEnd !== wk) {
          if (await sendSub(d, { title: 'Tournament ends within 24 hours', body: 'You are on the board. Play now to improve your place.', url: '/#/tournaments', tag: 'tour' })) { sent++; d.data.tourEnd = wk; await putDoc('push', d.id, d.data).catch(() => {}); }
        }
      }
      const last = p.wheel?.last || 0;
      if (last + cd > now() || d.data.wheelFor === last) continue;     // not ready, or already told for this cycle
      if (await sendSub(d, { title: 'Your Champion Wheel is ready', body: 'Your free daily spin is waiting. Spin now for EUR, bonus or free spins.', url: '/#/wheel', tag: 'wheel' })) {
        sent++; await putDoc('push', d.id, { ...d.data, wheelFor: last }).catch(() => {});
      }
    }
    await import('./_instant3.js').then(h => h.bgSweep()).catch(e => console.error('bingo', e.message));   // r37.14: pays finished bingo draws to players who left
    await import('./_instant4.js').then(h => h.dySweep()).catch(e => console.error('derby', e.message));   // r37.21: pays finished races to players who left
    await import('./_instant5.js').then(h => h.klSweep()).catch(e => console.error('keno live', e.message));   // r37.24
    await import('./_mp.js').then(h => h.settleClosed(true)).catch(e => console.error('live', e.message));   // r37.15, r37.17: rounds that nobody watches any more, private tables too
    await import('./_poker.js').then(h => h.sweep()).catch(e => console.error('poker', e.message));
    const watch = await import('./_health.js').then(h => h.watchTick()).catch(e => { console.error('watch', e.message); return null; });   // r36.99
    const backup = await import('./_safety.js').then(h => h.backupTick()).catch(e => { console.error('backup', e.message); return null; });   // r37.03
    await import('./_extras2.js').then(x => x.sweepPics()).catch(e => console.error('pics', e.message));   // r37.25
    await import('./_extras3.js').then(x => x.spaceTick()).catch(e => console.error('space', e.message));   // r37.26
    await import('./_safety.js').then(h => h.drillTick()).catch(e => console.error('drill', e.message));   // r37.24
    send(res, 200, { ok: true, checked, sent, watch, backup });
  } catch (e) { send(res, e.status || 500, { error: e.message }); }
}
