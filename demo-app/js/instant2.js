// r37.13 More instant games (server: api/_instant2.js): Vegas Jacks and Vegas Deuces (video poker), Vegas Keno, High Card, Lucky Line, Three Dice.
// Loaded when one of them is opened. The server decides every round; this page only shows it. English, or Romanian when the player chose it.
import { $, $$, toast, go } from './ui.js';
import { tapi, eur, uid, cardHtml, reduced } from './tables/shell.js';
import { sfx, haptic } from './sound.js';
import { lang } from './i18n.js';
import * as st from './store.js';
import { winFx, die3, roll3 } from './instant-fx.js';
import { betRow as row, x2 } from './instant.js';

const t = (en, ro) => lang() === 'ro' ? ro : en, wait = ms => new Promise(r => setTimeout(r, reduced() ? Math.min(ms, 40) : ms));
const sv = (k, v) => { try { localStorage.setItem(k, String(v)); } catch {} }, ld = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
const err = e => { toast(e.message, 'red'); if (e.status === 401) go('#/auth?next=' + encodeURIComponent(location.hash)); };
let meT; const refreshMe = () => { clearTimeout(meT); meT = setTimeout(() => st.api('me').catch(() => {}), 500); };
const betRow = (S, f, name = t('Bet', 'Miză')) => { const b = row(S, f); return { ...b, html: b.html.replace('<small>Bet</small>', `<small>${name}</small>`) }; };
const css = () => { if (!$('#ig2css')) { const l = document.createElement('link'); l.id = 'ig2css'; l.rel = 'stylesheet'; l.href = '/css/instant2.css'; document.head.append(l); return new Promise(r => { l.onload = l.onerror = r; }); } };
const won = r => { if (r.back > 0) { winFx(null, r.back, r.stake); if (r.back <= r.stake) sfx.coin?.(); else (r.back >= r.stake * 10 ? () => sfx.win(true, r.back / r.stake) : () => sfx.win())(); haptic('medium'); } else sfx.lose(); refreshMe(); };
const foot = (B, go, extra = '') => `<div class="i2-ctl">${extra}${B.html}<button class="btn btn-gold igx-go" data-go>${go}</button></div>`;

const HANDS = { royal: ['Royal flush', 'Chintă roială'], wildroyal: ['Wild royal flush', 'Chintă roială cu wild'], fourdeuces: ['Four deuces', 'Patru doiari'], five: ['Five of a kind', 'Cinci la fel'], sflush: ['Straight flush', 'Chintă de culoare'], four: ['Four of a kind', 'Careu'], full: ['Full house', 'Full'], flush: ['Flush', 'Culoare'], straight: ['Straight', 'Chintă'], three: ['Three of a kind', 'Trei la fel'], twopair: ['Two pair', 'Două perechi'], jacks: ['Jacks or better', 'Pereche de J sau mai mare'] };
const hand = h => h ? t(...HANDS[h]) : '';

// ===================== video poker =====================
function poker(root, s, S, setBal, game) {
  let V = s.vp?.game === game ? s.vp : null, hold = new Set(), busy = false; const other = s.vp && s.vp.game !== game && !s.vp.done, T = s.table, B = betRow(S, () => paint());
  root.innerHTML = `<div class="i2-pay" data-pay></div><div class="vp-msg" data-msg aria-live="polite"></div><div class="vp-cards" data-cards></div>${foot(B, '')}`; B.wire(root);
  const live = () => V && !V.done;
  function paint(fresh) {
    S.lock = !!live(); const stake = live() ? V.stake : S.stake;
    $('[data-pay]', root).innerHTML = T.map(([h, m]) => `<div class="${V?.hand === h ? 'on' : ''}"><span>${hand(h)}</span><b class="num">${eur(stake * m)}</b></div>`).join('');
    $('[data-cards]', root).innerHTML = [0, 1, 2, 3, 4].map(i => `<button class="vp-c${hold.has(i) ? ' held' : ''}${fresh?.includes(i) ? ' in' : ''}" style="--i:${i}" data-i="${i}" ${live() ? '' : 'disabled'} aria-pressed="${hold.has(i)}">${cardHtml(V?.cards[i] || null)}<span>${hold.has(i) ? t('HELD', 'PĂSTRAT') : ''}</span></button>`).join('');
    $('[data-msg]', root).innerHTML = live() ? `<b>${V.hand ? hand(V.hand) : t('Tap the cards to keep', 'Atinge cărțile pe care le păstrezi')}</b>` : V?.done ? (V.back ? `<b class="w">${hand(V.hand)} · +${eur(V.back)}</b>` : `<b>${t('No win. Deal again', 'Fără câștig. Mai încearcă')}</b>`) : `<b>${t('Press DEAL', 'Apasă DEAL')}</b>`;
    $('[data-go]', root).innerHTML = live() ? `${t('DRAW', 'SCHIMBĂ')}<small>${t(`${5 - hold.size} new card${hold.size === 4 ? '' : 's'}`, hold.size === 4 ? '1 carte nouă' : `${5 - hold.size} cărți noi`)}</small>` : `DEAL<small class="num">${eur(S.stake)}</small>`;
  }
  root.addEventListener('click', e => { const c = e.target.closest('[data-i]'); if (!c || !live() || busy) return; const i = +c.dataset.i; hold.has(i) ? hold.delete(i) : hold.add(i); sfx.flip(); paint(); });
  $('[data-go]', root).onclick = async () => {
    if (busy) return; busy = true;
    try {
      if (live()) { const h = [...hold], j = await tapi('vpDraw', { hold: h, id: V.id }), n = [0, 1, 2, 3, 4].filter(i => !hold.has(i)); V = j.round; hold = new Set(); paint(n); n.forEach((_, i) => setTimeout(() => sfx.deal(), i * 90)); await wait(120 * n.length + 180); setBal(j.balance); won(V); }
      else { const j = await tapi('vpDeal', { stake: S.stake, game, k: uid() }); V = j.round; hold = new Set(); setBal(j.balance); paint([0, 1, 2, 3, 4]); for (let i = 0; i < 5; i++) setTimeout(() => sfx.deal(), i * 90); await wait(450); }
    } catch (e) { err(e); } finally { busy = false; }
  };
  if (other) { root.innerHTML = `<div class="igx-msg"><p>${t('You have a hand in progress in the other video poker game.', 'Ai o mână începută la celălalt joc de video poker.')}</p><a class="btn btn-gold" href="#/instant/${s.vp.game}">${t('Go to that hand', 'Mergi la mâna începută')}</a></div>`; return; }
  paint();
}

// ===================== keno =====================
function keno(root, s, S, setBal) {
  let picks = ld('vg-kn', '').split(',').map(Number).filter(n => n >= 1 && n <= 80).slice(0, 10), last = null, busy = false; const B = betRow(S, () => paint());
  root.innerHTML = `<div class="kn-strip" data-strip></div><div class="kn-g" data-g><span class="kn-fly" data-fly aria-hidden="true"></span>${Array.from({ length: 80 }, (_, i) => `<button data-n="${i + 1}">${i + 1}</button>`).join('')}</div>${foot(B, '', `<div class="i2-row"><button class="chip" data-q>${t('Quick pick', 'Alege tu')}</button><span class="i2-info" data-info></span><button class="chip" data-clr>${t('Clear', 'Șterge')}</button></div>`)}`; B.wire(root);
  function paint(shown) {
    const D = last ? new Set(shown || last.drawn) : new Set(), n = picks.length, P = s.keno[n] || {}, hits = last ? picks.filter(x => D.has(x)).length : -1;
    $$('[data-n]', root).forEach(b => { const v = +b.dataset.n; b.className = (picks.includes(v) ? 'kp' : '') + (D.has(v) ? ' kd' : ''); b.setAttribute('aria-pressed', picks.includes(v)); });
    $('[data-strip]', root).innerHTML = n ? Object.entries(P).map(([k, m]) => `<div class="${+k === hits ? 'on' : ''}"><small>${k} ${t('of', 'din')} ${n}</small><b class="num">${x2(m).replace('.00x', 'x')}</b></div>`).join('') : `<p>${t('Choose 1 to 10 numbers', 'Alege între 1 și 10 numere')}</p>`;
    $('[data-info]', root).innerHTML = last && !shown ? (last.back ? `<b class="w">${last.hits} ${t(last.hits === 1 ? 'hit' : 'hits', last.hits === 1 ? 'nimerit' : 'nimerite')} · +${eur(last.back)}</b>` : `<b>${last.hits} ${t(last.hits === 1 ? 'hit' : 'hits', last.hits === 1 ? 'nimerit' : 'nimerite')}</b>`) : `<b>${n} ${t('of 10 chosen', 'din 10 alese')}</b>`;
    const g = $('[data-go]', root); g.disabled = !n || busy; g.innerHTML = `${t('PLAY', 'JOACĂ')}<small class="num">${eur(S.stake)}</small>`;
  }
  const save = () => { last = null; sv('vg-kn', picks.join()); paint(); };
  root.addEventListener('click', e => { if (busy) return; const b = e.target.closest('[data-n]'); if (b) { const v = +b.dataset.n; if (picks.includes(v)) picks = picks.filter(x => x !== v); else if (picks.length < 10) picks.push(v); else return toast(t('10 numbers at most', 'Cel mult 10 numere')); sfx.click(); save(); }
    if (e.target.closest('[data-clr]')) { picks = []; save(); } if (e.target.closest('[data-q]')) { const n = picks.length || 8, a = Array.from({ length: 80 }, (_, i) => i + 1); picks = Array.from({ length: n }, () => a.splice(Math.floor(Math.random() * a.length), 1)[0]); sfx.click(); save(); } });
  $('[data-go]', root).onclick = async () => { if (busy || !picks.length) return; busy = true; S.lock = true; try { const j = await tapi('knPlay', { stake: S.stake, picks }), r = j.round; last = r; setBal(j.balance - r.back); for (let i = 1; i <= 20; i++) { paint(r.drawn.slice(0, i)); const fy = $('[data-fly]', root); fy.innerHTML = `<i class="kb${(r.drawn[i - 1] - 1) / 16 | 0}">${r.drawn[i - 1]}</i>`; const hit = picks.includes(r.drawn[i - 1]); hit ? sfx.coin() : sfx.tick(i); await wait(hit ? 190 : 115); if (!root.isConnected) return; } $('[data-fly]', root).innerHTML = ''; busy = false; paint(); setBal(j.balance); won(r); } catch (e) { last = null; err(e); } finally { busy = false; S.lock = false; if (root.isConnected) paint(); } };
  paint();
}

// ===================== higher or lower =====================
function hilo(root, s, S, setBal) {
  let H = s.hl, end = null, busy = false; const B = betRow(S, () => paint());
  root.innerHTML = `<div class="hl-log" data-log></div><div class="hl-mid"><button class="hl-b hi" data-d="hi"></button><div class="hl-card" data-card></div><button class="hl-b lo" data-d="lo"></button></div><div class="vp-msg" data-msg aria-live="polite"></div>${foot(B, '', `<div class="i2-row"><button class="chip" data-skip></button></div>`)}`; B.wire(root);
  function paint(anim) {
    const R = H || end, live = !!H; S.lock = live; const c = R?.card, v = c ? '23456789TJQKA'.indexOf(c[0]) : 5;
    $('[data-card]', root).innerHTML = cardHtml(c || null); $('[data-card]', root).className = 'hl-card' + (anim ? ' in' : '') + (end ? (end.back ? ' good' : ' bad') : '');
    $('[data-log]', root).innerHTML = (R?.log || []).slice(-9).map(x => `<span>${cardHtml(x.c)}<i class="${x.d}">${x.d === 'hi' ? '▲' : x.d === 'lo' ? '▼' : '»'}</i></span>`).join('');
    const btn = (d, a, m, p) => { const b = $(`[data-d=${d}]`, root); b.disabled = !live; b.innerHTML = `<i>${d === 'hi' ? '▲' : '▼'}</i><b>${a}</b>${live ? `<span class="num">${x2(m)}</span><small class="num">${Math.round(p * 1000) / 10}%</small>` : ''}`; };
    btn('hi', v === 12 ? t('Same', 'La fel') : v === 0 ? t('Higher', 'Mai mare') : t('Higher or same', 'Mai mare sau la fel'), R?.hi, R?.pHi); btn('lo', v === 0 ? t('Same', 'La fel') : v === 12 ? t('Lower', 'Mai mică') : t('Lower or same', 'Mai mică sau la fel'), R?.lo, R?.pLo);
    $('[data-msg]', root).innerHTML = live ? `<b>${H.n ? `${H.n} ${t('right', 'ghicite')} · ${x2(H.mult)}` : t('What is the next card?', 'Cum va fi cartea următoare?')}</b>` : end ? (end.back ? `<b class="w">${t('Collected', 'Ai încasat')} ${eur(end.back)}</b>` : `<b>${t('Wrong card. Try again', 'Ai greșit. Mai încearcă')}</b>`) : `<b>${t('Press START', 'Apasă START')}</b>`;
    const k = $('[data-skip]', root); k.textContent = `${t('Skip card', 'Sari cartea')} (${live ? H.skips : 10})`; k.disabled = !live || !H.skips;
    const g = $('[data-go]', root); g.disabled = live && !H.n; g.classList.toggle('bail', live && H.n > 0); g.innerHTML = live ? `${t('COLLECT', 'ÎNCASEAZĂ')}<small class="num">${H.n ? eur(Math.floor(H.stake * H.mult)) : t('guess one card first', 'ghicește întâi o carte')}</small>` : `START<small class="num">${eur(S.stake)}</small>`;
  }
  const run = async f => { if (busy) return; busy = true; try { const j = await f(), r = j.round; if (r.done) { end = r; H = null; won(r); } else { if (H && r.n > H.n) sfx.coin(); else sfx.deal(); H = r; end = null; } setBal(j.balance); paint(true); } catch (e) { err(e); } finally { busy = false; } };
  root.addEventListener('click', e => { const d = e.target.closest('[data-d]'); if (d && H) run(() => tapi('hlPick', { dir: d.dataset.d, n: H.log.length })); if (e.target.closest('[data-skip]') && H) run(() => tapi('hlSkip', { n: H.log.length })); });
  $('[data-go]', root).onclick = () => run(() => H ? tapi('hlCash') : tapi('hlStart', { stake: S.stake, k: uid() })); paint();
}

// ===================== one number =====================
function dice(root, s, S, setBal) {
  let p = Math.max(2, Math.min(95, +ld('vg-dc', 50) || 50)), dir = ld('vg-dd', 'over') === 'under' ? 'under' : 'over', last = null, busy = false; const log = [], B = betRow(S, () => paint()), mult = () => Math.floor(9700 / p + 1e-7) / 100;
  root.innerHTML = `<div class="dc-log" data-log></div><div class="dc-num num" data-num>0.00</div><div class="dc-bar"><div class="dc-fill" data-fill></div><i data-mark></i><input type="range" min="2" max="95" data-p aria-label="${t('Win chance', 'Șansa de câștig')}"></div><div class="dc-sc num"><span>0</span><span>25</span><span>50</span><span>75</span><span>100</span></div><div class="dc-st"><div><small>${t('Win chance', 'Șansa')}</small><b class="num" data-ch></b></div><div><small>${t('Pays', 'Plătește')}</small><b class="num" data-mu></b></div><div><small>${t('Win', 'Câștig')}</small><b class="num" data-wi></b></div></div>${foot(B, '', `<div class="i2-row"><button class="chip" data-dir="under"></button><button class="chip" data-dir="over"></button></div>`)}`; B.wire(root); const R = $('[data-p]', root);
  function paint() {
    const line = dir === 'over' ? 100 - p : p; R.value = dir === 'over' ? 97 - p : p; $('[data-fill]', root).style.cssText = dir === 'over' ? `left:${line}%;right:0` : `left:0;right:${100 - line}%`; root.style.setProperty('--line', line + '%');
    $('[data-ch]', root).textContent = p + '%'; $('[data-mu]', root).textContent = x2(mult()); $('[data-wi]', root).textContent = eur(Math.floor(S.stake * mult() + 1e-6));
    $$('[data-dir]', root).forEach(b => { const o = b.dataset.dir === 'over'; b.textContent = `${o ? t('Over', 'Peste') : t('Under', 'Sub')} ${o ? 100 - p : p}`; b.setAttribute('aria-pressed', b.dataset.dir === dir); });
    const m = $('[data-mark]', root); m.style.display = last ? '' : 'none'; if (last) m.style.left = last.n + '%'; m.className = last?.back ? 'w' : ''; $('[data-num]', root).className = 'dc-num num' + (last ? last.back ? ' w' : ' l' : '');
    $('[data-log]', root).innerHTML = log.slice(0, 9).map(x => `<span class="num ${x.back ? 'w' : ''}">${x.n.toFixed(2)}</span>`).join(''); const g = $('[data-go]', root); g.innerHTML = `${t('ROLL', 'ARUNCĂ')}<small class="num">${eur(S.stake)}</small>`; g.disabled = busy;
  }
  R.oninput = () => { if (busy) return paint(); p = Math.max(2, Math.min(95, dir === 'over' ? 97 - +R.value : +R.value)); last = null; $('[data-num]', root).textContent = '0.00'; sv('vg-dc', p); paint(); };
  root.addEventListener('click', e => { const b = e.target.closest('[data-dir]'); if (b && !busy) { dir = b.dataset.dir; last = null; sv('vg-dd', dir); $('[data-num]', root).textContent = '0.00'; sfx.click(); paint(); } });
  $('[data-go]', root).onclick = async () => { if (busy) return; busy = true; S.lock = true; last = null; paint(); try { const j = await tapi('dcRoll', { stake: S.stake, p, dir }), r = j.round, el = $('[data-num]', root); setBal(j.balance - r.back); for (let i = 0; i < 9; i++) { el.textContent = (Math.random() * 100).toFixed(2); sfx.tick(i); await wait(45); if (!root.isConnected) return; } el.textContent = r.n.toFixed(2); last = r; log.unshift(r); setBal(j.balance); won(r); } catch (e) { err(e); } finally { busy = false; S.lock = false; if (root.isConnected) paint(); } };
  paint();
}

// ===================== three dice =====================
const PIP = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }, die = (n, c = '') => `<span class="d6 ${c}${n === 1 || n === 4 ? ' r' : ''}" aria-label="${n}">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(i => `<i${PIP[n].includes(i) ? ' class="o"' : ''}></i>`).join('')}</span>`;
function dice3(root, s, S, setBal) {
  let bets = {}, prev = null, last = null, busy = false; const B = betRow(S, () => paint(), t('Chip', 'Jeton')), P = s.d3, sum = b => Object.values(b).reduce((a, x) => a + x, 0), mx = k => Array.isArray(P[k]) ? `${P[k][1]}–${P[k][3]}x` : P[k] + 'x';
  const c = (k, h, cls = '') => `<button class="d3-s ${cls}" data-k="${k}"><span>${h}</span><small class="num">${mx(k)}</small><em class="num"></em></button>`, six = [1, 2, 3, 4, 5, 6];
  root.innerHTML = `<div class="d3-top"><div class="d3-dome" data-dice>${[1, 3, 6].map(n => die3(n)).join('')}</div><div class="d3-res" data-msg aria-live="polite"></div></div><div class="d3-b"><div class="d3-r r4">${c('small', `${t('SMALL', 'MIC')}<u>4–10</u>`)}${c('odd', t('ODD', 'IMPAR'))}${c('even', t('EVEN', 'PAR'))}${c('big', `${t('BIG', 'MARE')}<u>11–17</u>`)}</div><div class="d3-r r7">${[4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map(n => c('t' + n, n, 'n')).join('')}</div><h4>${t('One number', 'Un număr')}</h4><div class="d3-r r6">${six.map(n => c('n' + n, die(n))).join('')}</div><h4>${t('Pair', 'Pereche')}</h4><div class="d3-r r6">${six.map(n => c('p' + n, die(n) + die(n))).join('')}</div><h4>${t('Three the same', 'Trei la fel')}</h4><div class="d3-r r7">${six.map(n => c('x' + n, die(n) + die(n) + die(n))).join('')}${c('any', t('ANY', 'ORICE'))}</div></div>${foot(B, '', `<div class="i2-row"><button class="chip" data-clr>${t('Clear', 'Șterge')}</button><span class="i2-info" data-tot></span><button class="chip" data-rep>${t('Repeat', 'Repetă')}</button></div>`)}`; B.wire(root);
  function paint() {
    $$('[data-k]', root).forEach(b => { const v = bets[b.dataset.k], w = last?.wins[b.dataset.k]; $('em', b).textContent = v ? eur(v).replace(/[,.]00(?=\D*$)/, '') : ''; b.classList.toggle('on', !!v); b.classList.toggle('win', !!w); });
    const T = sum(bets); $('[data-tot]', root).innerHTML = `<b>${t('Total', 'Total')} ${eur(T)}</b>`; $('[data-rep]', root).disabled = !prev || busy; $('[data-clr]', root).disabled = !T || busy; const g = $('[data-go]', root); g.disabled = !T || busy; g.innerHTML = `${t('ROLL', 'ARUNCĂ')}<small class="num">${T ? eur(T) : t('place a chip first', 'pune întâi un jeton')}</small>`;
    $('[data-msg]', root).innerHTML = last ? `<b>${last.dice.reduce((a, x) => a + x, 0)}</b><span class="${last.back ? 'w' : ''}">${last.back ? '+' + eur(last.back) : t('No win', 'Fără câștig')}</span>` : `<span>${t('Tap the table to place chips', 'Atinge masa ca să pui jetoane')}</span>`;
  }
  root.addEventListener('click', e => { if (busy) return; const b = e.target.closest('[data-k]'); if (b) { if (last) { last = null; } if (sum(bets) + S.stake > S.conf.max) return toast(`${t('At most', 'Cel mult')} ${eur(S.conf.max)}`); bets[b.dataset.k] = (bets[b.dataset.k] || 0) + S.stake; sfx.chipPlace(); paint(); } if (e.target.closest('[data-clr]')) { bets = {}; last = null; paint(); } if (e.target.closest('[data-rep]') && prev) { bets = { ...prev }; last = null; sfx.chipPlace(); paint(); } });
  $('[data-go]', root).onclick = async () => { if (busy || !sum(bets)) return; busy = true; S.lock = true; last = null; paint(); const D = $('[data-dice]', root); try { const j = await tapi('d3Roll', { bets }), r = j.round; prev = { ...bets }; setBal(j.balance - r.back); D.classList.add('roll'); sfx.ballDrop(); roll3(D, r.dice); for (let i = 0; i < 9; i++) { sfx.tick(i); await wait(125); if (!root.isConnected) return; } D.classList.remove('roll'); last = r; setBal(j.balance); won(r); } catch (e) { err(e); D.classList.remove('roll'); } finally { busy = false; S.lock = false; if (root.isConnected) paint(); } };
  paint();
}

export const SCREENS = { jacks: (r, s, S, b) => poker(r, s, S, b, 'jacks'), deuces: (r, s, S, b) => poker(r, s, S, b, 'deuces'), keno, hilo, dice, dice3 };
export const load = css;
const VPR = (en, ro) => t(`<p>Press <b>DEAL</b> for five cards from one deck of 52. Tap the cards you want to keep and press <b>DRAW</b>: the others are changed once. The five cards you then hold are paid by the table.</p>${en}`, `<p>Apasă <b>DEAL</b> și primești cinci cărți dintr-un pachet de 52. Atinge cărțile pe care le păstrezi și apasă <b>SCHIMBĂ</b>: celelalte se schimbă o singură dată. Cele cinci cărți rămase se plătesc după tabel.</p>${ro}`);
export const RULES2 = {
  jacks: () => VPR('<p>The smallest win is a pair of jacks, queens, kings or aces and gives your stake back.</p>', '<p>Cel mai mic câștig este o pereche de J, Q, K sau A, care îți dă miza înapoi.</p>'),
  deuces: () => VPR('<p>All four deuces (2) are wild: each stands in for any card. The smallest win is three of a kind.</p>', '<p>Toți cei patru doiari (2) sunt wild: țin locul oricărei cărți. Cel mai mic câștig este trei la fel.</p>'),
  keno: () => t('<p>Choose 1 to 10 numbers of 80 and press <b>PLAY</b>. The game draws 20 numbers. The strip on top shows what each count of hits pays for the numbers you chose. With 10 numbers, no hit at all pays too.</p>', '<p>Alege între 1 și 10 numere din 80 și apasă <b>JOACĂ</b>. Jocul extrage 20 de numere. Banda de sus arată cât plătește fiecare număr de nimeriri. Dacă ai ales 10 numere, plătește și când nu nimerești niciunul.</p>'),
  hilo: () => t('<p>Press <b>START</b> and guess if the next card is higher or lower; the same rank counts as right on both sides, except next to a 2 or an ace, where the button says what wins. Aces are high. Every right guess raises the multiplier: less likely guesses raise it more. <b>COLLECT</b> after any right guess. A wrong guess loses the stake. Every card comes from a full deck. You can skip 10 cards in a round; after 20 right guesses the round is paid by itself.</p>', '<p>Apasă <b>START</b> și ghicește dacă următoarea carte e mai mare sau mai mică; aceeași valoare e bună în ambele părți, în afară de 2 și de as, unde butonul spune ce câștigă. Asul e cel mai mare. Fiecare carte ghicită crește multiplicatorul, mai mult când șansa e mai mică. Poți apăsa <b>ÎNCASEAZĂ</b> după orice carte ghicită. Dacă greșești, pierzi miza. Fiecare carte vine dintr-un pachet complet. Poți sări 10 cărți pe rundă; după 20 ghicite, runda se plătește singură.</p>'),
  dice: () => t('<p>Move the line to choose your chance, from 2% to 95%, and play <b>Over</b> or <b>Under</b> it. The game draws a number from 0.00 to 99.99. If it falls on your side you win the stake times the multiplier shown. A smaller chance pays more.</p>', '<p>Mută linia ca să alegi șansa, de la 2% la 95%, și joacă <b>Peste</b> sau <b>Sub</b> ea. Jocul extrage un număr între 0.00 și 99.99. Dacă e de partea ta, câștigi miza înmulțită cu multiplicatorul arătat. O șansă mai mică plătește mai mult.</p>'),
  dice3: () => t('<p>Choose a chip, tap the places you want and press <b>ROLL</b>. Three dice are thrown. Every number on the table is what you get back for that chip, stake included.</p><p>Small, Big, Odd and Even lose when all three dice are the same. One number pays 2x, 3x or 12x when it shows on one, two or three dice. A pair wins with two or three of that number.</p>', '<p>Alege un jeton, atinge locurile dorite și apasă <b>ARUNCĂ</b>. Se aruncă trei zaruri. Fiecare număr de pe masă arată cât primești pentru acel jeton, cu tot cu miză.</p><p>Mic, Mare, Par și Impar pierd când toate zarurile sunt la fel. Un număr plătește 2x, 3x sau 12x dacă apare pe unul, două sau trei zaruri. Perechea câștigă cu două sau trei zaruri cu acel număr.</p>')
};
export const detail = r => r.game === 'jacks' || r.game === 'deuces' ? hand(r.detail.hand) || t('no win', 'fără câștig') : r.game === 'keno' ? `${r.detail.hits} ${t('of', 'din')} ${r.detail.n}` : r.game === 'hilo' ? `${r.detail.n} ${t('right', 'ghicite')}` : r.game === 'dice' ? `${(+r.detail.n).toFixed(2)}` : r.detail.dice;
