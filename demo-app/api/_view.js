// r37.21 "See it as a player": sample accounts for the owner's preview of the casino. They are made up on the spot and never stored; the
// signed link works for 15 minutes and opens nothing that belongs to a real player. The app shows them and sends no other request.
import crypto from 'node:crypto';
import { Fail, now, publicAccount, settings, DAY } from './_core.js';
const KEY = () => crypto.createHash('sha256').update('vg-viewas|' + (process.env.VGD_SECRET || 'local-dev-only')).digest(), sign = s => crypto.createHmac('sha256', KEY()).update(s).digest('hex').slice(0, 32);
export const KINDS = ['guest', 'new', 'regular', 'vip'];
export function link(kind) { if (!KINDS.includes(kind)) throw new Fail('Choose a kind of player.'); const s = `${kind}.${now() + 15 * 60e3}`; return { key: `${s}.${sign(s)}` }; }
export async function open(key, make) {
  const [kind, exp, sig] = String(key || '').split('.'), s = `${kind}.${exp}`, w = sign(s); if (!KINDS.includes(kind) || !sig || sig.length !== w.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(w)) || !(Number(exp) > now())) throw new Fail('This preview link has expired. Open a new one from the admin.', 403, { code: 'view' });
  if (kind === 'guest') return { kind, account: null }; const conf = await settings(), a = make(conf, { username: { new: 'NewPlayer', regular: 'RegularPlayer', vip: 'VipPlayer' }[kind], email: 'preview@example.com' }), v = (conf.vip || []).map(x => x.at).sort((x, y) => x - y); a.preview = true;
  if (kind !== 'new') { a.created = now() - (kind === 'vip' ? 200 : 21) * DAY; a.welcome = true; a.cash = kind === 'vip' ? 5240 : 184.6; a.bonus = kind === 'vip' ? 320 : 12.5; a.freeSpins = kind === 'vip' ? 40 : 0; a.vip = kind === 'vip' ? v[v.length - 1] || 0 : v[1] || 0; a.coins = kind === 'vip' ? 9400 : 320; a.wagT = kind === 'vip' ? 60000 : 900; a.favorites = ['royal-crown-40', 'vegas-golden-bells-40']; }
  return { kind, account: publicAccount(a) };
}
