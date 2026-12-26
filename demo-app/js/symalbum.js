// r37.13 Symbol album (server: api/_symalbum.js): six symbols of every slot, collected when they win in a Real round.
import * as st from './store.js';
import { GAMES } from './data.js';
import { ALBUM } from './albumset.js';
import { entry } from './registry.js';
import { esc, art, toast, confetti, go } from './ui.js';
import { lang } from './i18n.js';
const t = (en, ro) => lang() === 'ro' ? ro : en, bits = (S, id) => S.sy[id] || 0, cnt = m => { let n = 0; for (; m; m >>= 1) n += m & 1; return n; };
const css = () => { if (!document.getElementById('sacss')) { const l = document.createElement('link'); l.id = 'sacss'; l.rel = 'stylesheet'; l.href = '/css/symalbum.css'; document.head.append(l); } };
const grid = (g, m) => { const img = entry(g).symbolImages || {}; return `<div class="sa-g">${ALBUM[g.id].map(([id, name], i) => `<figure class="${m >> i & 1 ? 'on' : ''}"><img src="/${String(img[id] || art(id)).replace(/^\//, '')}" alt="${esc(name)}" loading="lazy" width="72" height="72"><figcaption>${esc(name)}</figcaption></figure>`).join('')}</div>`; };
const reward = (S, id, done) => !S.on || !S.page ? '' : S.paid.includes(id) ? `<p class="sa-ok">${t('Reward collected', 'Recompensă încasată')} ✓</p>` : done ? `<button class="btn btn-gold btn-block" data-sac="${id}">${t('Collect', 'Încasează')} ${st.fmt(S.page)} Bonus</button>` : `<p class="muted">${t('Reward', 'Recompensă')}: ${st.fmt(S.page)} Bonus</p>`;
export async function albumTab(g) {
  if (!ALBUM[g.id]) return `<p class="muted">${t('This slot has no page yet.', 'Păcăneaua nu are încă o pagină.')}</p>`; css(); if (!st.me()) return `<p class="muted">${t('Sign in to collect symbols.', 'Intră în cont ca să strângi simboluri.')}</p>`;
  const S = await st.api('symAlbum'), m = bits(S, g.id); return `<h3 class="gs-h">${cnt(m)} ${t('of', 'din')} 6</h3>${grid(g, m)}<p class="muted">${t('A symbol is yours when it wins in a Real round.', 'Un simbol e al tău când câștigă într-o rundă pe Real.')}</p><button class="btn btn-ghost btn-block" data-albp>${t('Open the album', 'Deschide albumul')}</button>`;
}
export async function symbolsPage(view, { backHead }) {
  css(); view.innerHTML = `<div class="narrow" style="max-width:760px">${backHead(t('Symbol album', 'Albumul de simboluri'))}<div data-sa><div class="card"><p class="muted">${t('Loading…', 'Se încarcă…')}</p></div></div></div>`; const box = view.querySelector('[data-sa]');
  let S, f = 'go', open = null; try { S = await st.api('symAlbum'); } catch (e) { box.innerHTML = `<div class="card empty">${esc(e.message)}</div>`; return; } if (!box.isConnected) return;
  const games = GAMES.filter(g => g.enabled !== false && ALBUM[g.id] && S.ids.includes(g.id));
  const paint = () => {
    const R = games.map(g => ({ g, m: bits(S, g.id), n: cnt(bits(S, g.id)) })), done = R.filter(r => r.n === 6), some = R.filter(r => r.n > 0 && r.n < 6), tot = R.reduce((a, r) => a + r.n, 0), rows = (f === 'go' ? some : f === 'done' ? done : R).sort((a, b) => b.n - a.n), allDone = done.length === R.length;
    box.innerHTML = `<div class="card sa-top"><b class="goldtext num">${tot} / ${R.length * 6}</b><span>${t('symbols collected', 'simboluri strânse')} · ${done.length} ${t('of', 'din')} ${R.length} ${t('pages complete', 'pagini complete')}</span><i class="sa-bar"><em style="width:${tot / (R.length * 6) * 100}%"></em></i><p class="muted">${t('Every slot has a page with six symbols. A symbol is yours when it takes part in a win of a Real round. Demo rounds do not count.', 'Fiecare păcănea are o pagină cu șase simboluri. Un simbol e al tău când face parte dintr-un câștig pe Real. Rundele Demo nu se pun.')}</p>${S.on && S.all > 0 ? S.paid.includes('*') ? `<p class="sa-ok">${t('Whole album: reward collected', 'Tot albumul: recompensă încasată')} ✓</p>` : allDone ? `<button class="btn btn-gold btn-block" data-sac="*">${t('Whole album: collect', 'Tot albumul: încasează')} ${st.fmt(S.all)} Bonus</button>` : `<p>${t('Whole album', 'Tot albumul')}: <b>${st.fmt(S.all)} Bonus</b></p>` : ''}${st.me() ? '' : `<a class="btn btn-gold btn-block" href="#/auth?next=%23%2Fsymbols">${t('Sign in to start', 'Intră în cont ca să începi')}</a>`}</div>
      <div class="sa-f" role="tablist">${[['go', t('Started', 'Începute'), some.length], ['done', t('Complete', 'Complete'), done.length], ['all', t('All', 'Toate'), R.length]].map(([k, l, n]) => `<button role="tab" data-saf="${k}" aria-selected="${k === f}">${l} <small>${n}</small></button>`).join('')}</div>
      ${rows.length ? rows.map(({ g, m, n }) => { const c = entry(g).coverImage; return `<section class="card sa-p${n === 6 ? ' full' : ''}"><button class="sa-h" data-sao="${g.id}" aria-expanded="${open === g.id}">${c ? `<img src="/${c}" alt="" width="45" height="60" loading="lazy">` : ''}<span><b>${esc(g.title)}</b><i class="sa-d">${ALBUM[g.id].map((_, i) => `<em class="${m >> i & 1 ? 'on' : ''}"></em>`).join('')}</i></span><small class="num">${n}/6</small></button>${open === g.id || (n === 6 && S.on && S.page && !S.paid.includes(g.id)) ? `${open === g.id ? grid(g, m) : ''}${reward(S, g.id, n === 6)}${open === g.id ? `<a class="btn btn-ghost btn-block" href="#/game/${g.id}">${t('Play', 'Joacă')}</a>` : ''}` : ''}</section>`; }).join('') : `<div class="card empty">${f === 'done' ? t('No complete page yet.', 'Nicio pagină completă încă.') : t('Nothing here yet. Play a Real round and the first symbols will appear.', 'Nimic aici încă. Joacă o rundă pe Real și apar primele simboluri.')}</div>`}`;
  };
  if (!games.some(g => cnt(bits(S, g.id)) % 6)) f = 'all'; paint();
  box.onclick = async e => {
    const a = e.target.closest('[data-saf]'), o = e.target.closest('[data-sao]'), c = e.target.closest('[data-sac]');
    if (a) { f = a.dataset.saf; open = null; paint(); } if (o) { open = open === o.dataset.sao ? null : o.dataset.sao; paint(); }
    if (c) { c.disabled = true; try { S = await st.api('symClaim', { id: c.dataset.sac }); confetti(); toast(`+${st.fmt(S.amount)} Bonus`); paint(); } catch (x) { toast(x.message, 'red'); c.disabled = false; if (x.status === 401) go('#/auth?next=%23%2Fsymbols'); } }
  };
}
