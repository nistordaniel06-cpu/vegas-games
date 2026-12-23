// Welcome gift for Demo play: 3 days with growing play credits, then a comeback gift after a few days away.
// Play credits are not money. Everything lives in the player's own device storage (guest.welcome); nothing is sent to a server.
import * as st from './store.js';
import { modal, confetti } from './ui.js';
import { termsPending } from './legal.js';
export const WELCOME = [1000, 2000, 3000], BACK = 1500, BACK_AFTER = 3;
const dayNo = d => Math.floor(Date.parse(d + 'T00:00:00Z') / 864e5);
/** what to offer today: { kind:'welcome', day, amount } | { kind:'back', away, amount } | null */
export function welcomeOffer(g, today) {
  const w = g.welcome || { day: 0, last: null, seen: null };
  if (w.last === today) return null;
  if (w.day < WELCOME.length) return { kind: 'welcome', day: w.day + 1, amount: WELCOME[w.day] };
  const away = w.seen ? dayNo(today) - dayNo(w.seen) : 0;
  if (away >= BACK_AFTER && w.back !== today) return { kind: 'back', away, amount: BACK };
  return null;
}
export function claimWelcome(g, offer, today) {
  const w = (g.welcome ||= { day: 0, last: null, seen: null });
  g.demo = st.round2((g.demo || 0) + offer.amount);
  if (offer.kind === 'welcome') { w.day = offer.day; w.last = today; } else { w.back = today; w.last = today; }
  w.seen = today; st.save();
}
export function markSeen(g, today) { const w = (g.welcome ||= { day: 0, last: null, seen: null }); if (w.seen !== today) { w.seen = today; st.save(); } }
const cards = (cur, done) => `<div class="daily">${WELCOME.map((v, i) => `<div class="dd ${i + 1 < cur || (done && i + 1 === cur) ? 'got' : ''} ${i + 1 === cur ? 'cur' : ''}"><small>DAY ${i + 1}</small><img src="/img/daily/coins.webp" alt="" draggable="false"><b>${st.fmt(v)}</b></div>`).join('')}</div>`;
let shown = false;
export function maybeWelcome() {
  const g = st.state().guest; if (!g || st.me() || shown || document.querySelector('.modal,.game') || termsPending()) return;
  const today = new Date().toISOString().slice(0, 10);
  try { if (sessionStorage.getItem('vg-daily') === today) return; } catch {}
  const offer = welcomeOffer(g, today);
  if (!offer) { markSeen(g, today); return; }
  shown = true; try { sessionStorage.setItem('vg-daily', today); } catch {}
  const body = offer.kind === 'welcome'
    ? `<p class="muted" style="text-align:center;margin:0 0 10px">${offer.day === 1 ? 'Welcome to Vegas Games! Your first three days come with extra play credits.' : `Day ${offer.day} of your welcome gift: a bigger bonus every day.`}</p><div data-w>${cards(offer.day, false)}</div>`
    : `<p style="text-align:center;margin:0 0 12px;font-size:17px">Welcome back! It has been ${offer.away} days.<br><span class="muted" style="font-size:14px">Here are some play credits to get you going again.</span></p>`;
  setTimeout(() => {
    if (document.querySelector('.modal,.game')) { shown = false; try { sessionStorage.removeItem('vg-daily'); } catch {} return; }
    modal(offer.kind === 'welcome' ? 'Welcome gift' : 'Welcome back', `${body}<button class="btn btn-gold btn-block" data-wclaim>Collect +${st.fmt(offer.amount)} play credits</button>`, (b, close) => {
      b.querySelector('[data-wclaim]').onclick = e => {
        e.target.disabled = true; claimWelcome(g, offer, today); confetti();
        if (offer.kind === 'welcome') b.querySelector('[data-w]').innerHTML = cards(offer.day, true);
        e.target.textContent = `+${st.fmt(offer.amount)} added`; setTimeout(close, 1300);
      };
    }, null, { center: true, cls: 'dailybox' });
  }, 700);
}
