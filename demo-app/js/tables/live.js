// Live Tables lobby: the roulette and blackjack tables where several players share one round.
// The list refreshes every few seconds with how many people are at each table.
import { tapi, eur, esc, tt } from './shell.js';

export async function mount(ctx) {
  const { stage } = ctx;
  let stopped = false, pollT = 0;
  ctx.onDestroy.push(() => { stopped = true; clearTimeout(pollT); });
  ctx.rules = {};
  let D = null, tick = 0, pvGame = 'roulette', pvStakes = 'low';
  const mineKey = 'vg-pv', mine = () => { try { return JSON.parse(localStorage.getItem(mineKey) || '[]').filter(x => Date.now() - x.at < 12 * 36e5); } catch { return []; } };
  const remember = r => { try { localStorage.setItem(mineKey, JSON.stringify([{ id: r.id, game: r.game, name: r.name, at: Date.now() }, ...mine().filter(x => x.id !== r.id)].slice(0, 5))); } catch {} };
  const go = r => { location.hash = `#/table/${r.game}?live=${r.id}`; };
  async function paint() {
    let L;
    try { L = await tapi('mpLobby'); if (!stopped) { const w = await tapi('state'); ctx.setBal(w.demo); } } catch (e) { if (!stopped) ctx.err(e); return; }
    if (!stopped && tick++ % 5 === 0) { try { D = (await tapi('tour')).daily; } catch {} }
    if (stopped) return;
    const inp = stage.querySelector('[data-pvjoin] input');
    if (inp && (inp.value || document.activeElement === inp)) { pollT = setTimeout(paint, 4000); return; }      // do not wipe a code that is being typed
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
      <h2 class="lv-h">${tt('pv.h')}</h2><div class="lv-pv"><p class="tg-note">${tt('pv.sub')}</p>
        <div class="lv-seg" data-g>${['roulette', 'blackjack'].map(g => `<button type="button" data-v="${g}" aria-pressed="${g === pvGame}">${tt(g === 'roulette' ? 'pv.rl' : 'pv.bj')}</button>`).join('')}</div>
        <div class="lv-seg" data-s>${['low', 'high'].map(g => `<button type="button" data-v="${g}" aria-pressed="${g === pvStakes}">${tt('pv.' + g)}</button>`).join('')}</div>
        <button class="tg-btn gold" data-pvnew>${tt('pv.open')}</button>
        <form class="lv-code" data-pvjoin><input name="c" maxlength="7" autocomplete="off" autocapitalize="characters" placeholder="${tt('pv.code')}" aria-label="${tt('pv.code')}"><button class="tg-btn sm">${tt('pv.join')}</button></form>
        ${mine().length ? `<h3 class="lv-h3">${tt('pv.mine')}</h3><ul class="pk-tables">${mine().map(x => `<li><a class="pk-trow lv-row" href="#/table/${x.game}?live=${x.id}"><span class="lv-ic ${x.game}" aria-hidden="true"></span><span class="pk-tn"><b>${esc(x.name)}</b><small>${x.id.slice(2).toUpperCase()}</small></span><span class="tg-btn sm gold">${tt('l.open')}</span></a></li>`).join('')}</ul>` : ''}
        <p class="tg-note">${tt('pv.exp')}</p></div>
      <h2 class="lv-h">${tt('dl.h')}</h2><div class="lv-day">${D?.top?.length ? `<ol>${D.top.map(r => `<li${r.me ? ' class="me"' : ''}><i>${r.rank}</i><span>${esc(r.name)}</span><b>+${eur(r.net)}</b></li>`).join('')}</ol>` : `<p class="tg-note">${tt('dl.none')}</p>`}${D?.me ? `<p class="tg-note">${tt('dl.you', { r: D.me.rank, x: eur(D.me.net) })}</p>` : ''}</div>
      <p class="tg-note">${tt('demoNote')}</p></div>`;
    stage.querySelectorAll('[data-g] button').forEach(b => b.onclick = () => { pvGame = b.dataset.v; paint(); });
    stage.querySelectorAll('[data-s] button').forEach(b => b.onclick = () => { pvStakes = b.dataset.v; paint(); });
    stage.querySelector('[data-pvnew]').onclick = async () => { try { const r = await tapi('mpPvCreate', { game: pvGame, stakes: pvStakes }); remember(r); go(r); } catch (e) { ctx.err(e); } };
    stage.querySelector('[data-pvjoin]').onsubmit = async e => { e.preventDefault(); try { const r = await tapi('mpPvJoin', { code: e.target.c.value }); remember(r); go(r); } catch (er) { ctx.err(er); } };
    pollT = setTimeout(paint, 4000);
  }
  await paint();
}
