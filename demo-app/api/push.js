// Scheduled job (called every 15 minutes by the database scheduler with x-push-secret):
// tells signed-in subscribers when their Champion Wheel spin is ready again (once per cooldown).
import { send, Fail, now } from './_core.js';
import { getDoc, putDoc } from './_db.js';
import { keys, allSubs, sendSub } from './_push.js';
import { safeEq } from './_core.js';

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
      const last = p.wheel?.last || 0;
      if (last + cd > now() || d.data.wheelFor === last) continue;     // not ready, or already told for this cycle
      if (await sendSub(d, { title: 'Your Champion Wheel is ready', body: 'Your free daily spin is waiting. Spin now for EUR, bonus or free spins.', url: '/#/wheel', tag: 'wheel' })) {
        sent++; await putDoc('push', d.id, { ...d.data, wheelFor: last }).catch(() => {});
      }
    }
    send(res, 200, { ok: true, checked, sent });
  } catch (e) { send(res, e.status || 500, { error: e.message }); }
}
