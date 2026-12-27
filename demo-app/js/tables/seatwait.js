// r37.23 the button "Tell me when a seat is free" at a full Blackjack or poker table. Without notifications the message comes to the inbox.
import { tapi, toast, tt } from './shell.js';
import { pushState, enablePush } from '../pwa.js';
export function seatWait(ctx, id, repaint) {
  const S = { on: false, asked: false, busy: false };
  return {
    /** call while the table is full: asks once what the server knows */
    ask() { if (S.asked) return; S.asked = true; tapi('seatWait', { table: id, step: 'get' }).then(r => { if (r.on !== S.on) { S.on = r.on; repaint(); } }).catch(() => {}); },
    reset() { S.asked = false; S.on = false; },
    html: () => `<button class="tg-btn ${S.on ? 'ghost' : 'gold'} sw-b" data-sw aria-pressed="${S.on}">${tt(S.on ? 'sw.off' : 'sw.on')}</button>`, get on() { return S.on; },
    wire(box) { const b = box.querySelector('[data-sw]'); if (b) b.onclick = async () => { if (S.busy) return; S.busy = true; b.disabled = true;
      try {
        if (S.on) { S.on = (await tapi('seatWait', { table: id, step: 'off' })).on; toast(tt('sw.gone')); }
        else { const p = await pushState().catch(() => ''), push = p === 'on' || (p === 'off' && await enablePush()), r = await tapi('seatWait', { table: id, step: 'on' }); S.on = !!r.on; toast(tt(r.free ? 'sw.free' : push ? 'sw.push' : 'sw.inbox')); }
      } catch (e) { ctx.err(e); } finally { S.busy = false; repaint(); } }; }
  };
}
