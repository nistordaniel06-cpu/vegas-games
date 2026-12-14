// Live Tables lobby: the roulette and blackjack tables where several players share one round.
// The list refreshes every few seconds with how many people are at each table.
import { tapi, eur, esc, tt } from './shell.js';

export async function mount(ctx) {
  const { stage } = ctx;
  let stopped = false, pollT = 0;
  ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); });
  ctx.rules = {};
  async function paint() {
    let L;
    try { L = await tapi('mpLobby'); if (!stopped) { const w = await tapi('state'); ctx.setBal(w.demo); } } catch (e) { if (!stopped) ctx.err(e); return; }
    if (stopped) return;
    const row = t => {
      const bj = t.game === 'blackjack';
      return `<li><a href="#/table/${t.game}?live=${t.id}" class="pk-trow lv-row">
        <span class="lv-ic ${t.game}" aria-hidden="true"></span>
        <span class="pk-tn"><b>${esc(t.name)}</b><small>${tt(bj ? 'bj' : 'rl')} · ${eur(t.min)}–${eur(t.max)}</small></span>
        <span class="pk-ts"><i>${bj ? tt('l.seats', { n: t.players, m: t.seats }) : tt('l.pl', { n: t.players })}</i>${t.mine ? `<em>${tt('l.you')}</em>` : ''}</span>
        <span class="tg-btn sm gold">${t.on === false ? tt('closed').split('.')[0] : tt('l.open')}</span></a></li>`;
    };
    stage.innerHTML = `<div class="pk-lobby lv-lobby"><h1>${tt('live')}</h1><img class="lv-hero" src="/assets/games/banners/banner-live.webp" alt="" draggable="false"><p class="tg-note">${tt('l.sub')}</p>
      <h2 class="lv-h">${tt('rl')}</h2><ul class="pk-tables">${L.tables.filter(t => t.game === 'roulette').map(row).join('')}</ul>
      <h2 class="lv-h">${tt('bj')}</h2><ul class="pk-tables">${L.tables.filter(t => t.game === 'blackjack').map(row).join('')}</ul>
      <p class="tg-note">${tt('demoNote')}</p></div>`;
    pollT = setTimeout(paint, 4000);
  }
  await paint();
}
