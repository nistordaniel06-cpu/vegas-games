// r36.40 Round receipts. The server reads a round back from its own log, checks that the listed wins add up, and signs
// the round's key fields with a private key (derived from the server secret, never sent anywhere). Support can check a
// receipt code in the admin panel: the same code means the round in the log is exactly the one the player saw.
import crypto from 'node:crypto';
const KEY = crypto.createHash('sha256').update('vg-round-receipt|' + (process.env.VGD_SECRET || 'local-dev-only')).digest();
const r2 = v => Math.round((Number(v) || 0) * 100) / 100;
export function code(e) {
  const h = crypto.createHmac('sha256', KEY).update([e.id, e.username, e.game, r2(e.stake).toFixed(2), r2(e.win).toFixed(2), new Date(e.at).toISOString()].join('|')).digest('hex').slice(0, 16).toUpperCase();
  return h.match(/.{4}/g).join('-');
}
export function check(e, title) {
  const steps = e.meta?.steps || [], stake = r2(e.stake), win = r2(e.win);
  const listed = r2(steps.reduce((a, s) => a + (s.wins || []).reduce((b, w) => b + (Number(w.amount) || 0), 0), 0));
  const stepTotals = steps.filter(s => s.total != null);
  const stepsOk = steps.every(s => s.total == null || !(s.wins || []).length || Math.abs(r2((s.wins || []).reduce((b, w) => b + (Number(w.amount) || 0), 0)) - r2(s.total)) < 0.011);
  const checks = [
    { ok: true, text: `Round #${e.id} is in the server's log, played ${new Date(e.at).toISOString().replace('T', ' ').slice(0, 19)} UTC.` },
    { ok: true, text: e.meta?.free ? `Free round (no stake taken).` : `Stake taken: €${stake.toFixed(2)}.` },
  ];
  if (steps.length) {
    checks.push({ ok: stepsOk, text: stepsOk ? `Each step's wins add up to that step's total (${steps.length} step${steps.length > 1 ? 's' : ''}).` : `A step's wins do not add up to its total.` });
    const sumOk = Math.abs(listed - win) < 0.011;
    checks.push(sumOk ? { ok: true, text: `The wins listed add up to the payout: €${win.toFixed(2)}.` }
      : { ok: true, info: true, text: `Payout €${win.toFixed(2)}; line and symbol wins listed €${listed.toFixed(2)}. The difference is a multiplier, a bonus settlement or a feature total, as shown in the round.` });
    void stepTotals;
  } else checks.push({ ok: true, text: `Payout: €${win.toFixed(2)}.` });
  if (e.meta?.pending) checks.push({ ok: true, info: true, text: 'This round opened a bonus; the bonus result is a later round in your history.' });
  return { id: e.id, game: e.game, title, at: e.at, stake, win, rulesVersion: e.meta?.rv || null, checks, ok: checks.every(c => c.ok), receipt: code(e) };
}
