// Unified slot shell: jackpot header, themed reels, quick stakes + full stake ladder, spin/autoplay/turbo,
// Gamble x2, free spins, Buy Bonus, paytable. Real mode plays through the server; Demo mode plays locally.
import { likeRow, likeWire } from './likes.js';
import { lang } from './i18n.js';
import { BUILD } from './build.js';
import { GAMES, JACKPOTS, TIERS, STAKES, SYMBOL_NAMES } from './data.js';
import { buildReels, spin as localSpin, PAYS, SCATTER_PAYS, FREE_SPINS, gambleDraw, rng } from './engine.js';
import { LINES } from './v2/core.js';   // r36.24: the 100 payline shapes (the first 40 are the same as before)
import * as st from './store.js';
import { sfx, holdMusic, useGameSound, syncMusic, applyMix } from './sound.js';
import { styleRow, pickStyle } from './mixer.js';
import { I } from './icons.js';
import { entry } from './registry.js';
import { createReels } from './reels.js';
import { RULES, playRound, stripsOf, kOf, replayRound, resolveRound } from './v2/index.js';
import { rulesSheet } from './v2/sheet.js';
import { logRound, roundsBox } from './rounds.js';
import { countPlay } from './reco.js';
import { onRound } from './badges.js';
import { addWager } from './levels.js';
import { TIERS as BIGS, bigWinTier, isBigWin } from './bigwin.js';
import { sceneIntro, sceneEnd, sceneBonus, sceneTotal, sceneJackpot, sceneChoice } from './freescene.js';
import { ART, BONUS_BG, winArt, lettering, gold, preload, DIGITS } from './wintext.js';
import { COUNTS, WINS, DROPS, cfgOf, stopReason, bonusStarted } from './autoplay.js';
import { noteRound, startGameTally, endGameTally, setBusyProbe, setReminder, reminderMin } from './rg.js';
import { sizeSeg, setUiSize } from './uisize.js';
import { contrastSeg, setContrast, stepStake } from './a11y.js';
import { PANEL_ICON } from './panels.js';
import { mustTag } from './mustdrop.js';
import { startAmbient } from './ambient.js';
import { isLite, watchFrames, setLite, liteSeg, applyLite } from './lite.js';
import { openSwitcher, keptBet } from './switcher.js';
import { shatter, falls, drop } from './breakfx.js';
import { noteGame, goalsPanel, missionReady } from './ingame.js';
import { btnCss, $$, esc, art, toast, modal, confirmBox, confetti, go, goReplace, lobbyTarget } from './ui.js';

const SPEED = { 1: 1, 2: .55, 3: .28 };
const SUIT_OF = { grand: 'spade', major: 'diamond', minor: 'heart', mini: 'club' };
// control art (round 12 skin); every image is decorative, the buttons keep their labels
const SK = n => `<img class="skimg" src="img/skin/${n}.webp" alt="" draggable="false">`;
const SUIT = Object.fromEntries(Object.entries(SUIT_OF).map(([k, v]) => [k, `<img class="suitimg" src="/img/sym/suit-${v}.webp" alt="">`]));
const SUIT_CH = { spade: '♠', club: '♣', heart: '♥', diamond: '♦' };
let current = null;

// near-miss hint: a short line when a feature symbol is one or two short of the trigger (display only, the round is already decided)
const NEAR = { 'crown-bell-link-40': { sym: 'bellcoin', min: 3, need: 5, name: 'BELL COIN', feat: 'HOLD & SPIN' }, 'sweet-tumble': { sym: 'lollipop', min: 2, need: 4, name: 'LOLLIPOP', feat: 'FREE SPINS' } };
export function nearMiss(id, grid, triggered) {
  const n = NEAR[id]; if (!n || triggered || !Array.isArray(grid)) return null;
  const c = grid.flat().filter(x => x === n.sym).length;
  return c >= n.min && c < n.need ? `${c}/${n.need} ${n.name}${n.need > 1 ? 'S' : ''} · ${n.need - c} MORE FOR ${n.feat}` : null;
}
const THEME_PART = { candy: 'lollipop', neon: 'bolt', reef: 'diamond', palace: 'crown', velvet: 'seven', jungle: 'clover', lanterns: 'bell' };
export function closeGame() { current?.destroy(); current = null; }
export function openGame(id, opts = {}) {
  const g = GAMES.find(x => x.id === id);
  if (!g || g.enabled === false) { toast('This slot is not available right now.'); go('#/slots'); return; }
  closeGame();
  try { const r = JSON.parse(localStorage.getItem('vg-recent') || '[]').filter(x => x !== id); r.unshift(id); localStorage.setItem('vg-recent', JSON.stringify(r.slice(0, 10))); const pl = JSON.parse(localStorage.getItem('vg-played') || '[]'); if (!pl.includes(id)) localStorage.setItem('vg-played', JSON.stringify([...pl, id])); } catch {}
  current = mount(g, opts);
}

// r36.3: scroll the quick-stake row so the chosen stake sits in the middle (instant on first show)
function centerStake(row, instant) {
  const b = row.querySelector('[aria-pressed="true"]'); if (!b) return;
  const left = b.offsetLeft - (row.clientWidth - b.offsetWidth) / 2;
  row.scrollTo({ left: Math.max(0, left), behavior: instant ? 'auto' : 'smooth' });
  stakeEdges(row);
}
// fade hints on the row's edges while more stakes are hidden that way
function stakeEdges(row) {
  const max = row.scrollWidth - row.clientWidth;
  row.classList.toggle('more-l', row.scrollLeft > 4); row.classList.toggle('more-r', row.scrollLeft < max - 4);
}

function mount(g, opts) {
  const reels = buildReels(g), reg = entry(g), set = st.settings(), S = st.state();
  useGameSound(g.id);                                      // this game's own sound theme and music
  const def = RULES[g.id];                                 // v2 rules for migrated titles, else original engine
  if (def?.bookReveal) ['cover', 'open', 'leaf'].forEach(n => { const i = new Image(); i.src = `/assets/games/bonus/gb-book-${n}.webp`; });   // r36.8: the book art is ready before the bonus
  const symName = s => (def?.symbols[s] || SYMBOL_NAMES[s] || s);
  const hasBuy = def?.buys ? false : def ? !!(def.features.buy || def.features.buyRound) : g.buy, hasGamble = def ? !!def.features.gamble : true;
  const minBet = g.minBet ?? STAKES[0], maxBet = g.maxBet ?? STAKES[STAKES.length - 1];
  const ladder = STAKES.filter(v => v >= minBet && v <= maxBet);
  let mode = opts.demo || !st.me() ? 'demo' : 'real';
  // r36.9: Ante Bet and the 'repeat last stake' button were removed at the owner's request; old saved choices are cleared
  const anteOn = false; try { localStorage.removeItem('vg-ante-' + g.id); localStorage.removeItem('vg-bet-prev'); } catch {}
  // r36.98 Special Bets (def.bets) and several features to buy (def.buys): the server reads the price again from the rules
  const wayOf = () => { const w = set.ways?.[g.id]; return def?.bets?.[w] ? w : 0; };
  const costOf = (stake, o = {}) => o.buy ? st.round2((def?.buys?.[o.buy - 1]?.cost ?? g.buyCost) * stake) : wayOf() ? st.round2(def.bets[wayOf()].cost * stake) : anteOn && def?.ante ? st.round2(def.ante.cost * stake) : stake;
  let bet = Number(localStorage.getItem('vg-bet')) || ladder[0];
  if (!ladder.includes(bet)) bet = ladder[0];
  // previous stake: one tap goes back to it ("Repeat last stake")
  let prevBet = Number(localStorage.getItem('vg-bet-prev')) || 0; if (!ladder.includes(prevBet) || prevBet === bet) prevBet = 0;
  const setBet = v => { if (v === bet) return; prevBet = bet; bet = v; localStorage.setItem('vg-bet', bet); localStorage.setItem('vg-bet-prev', prevBet); };
  let busy = false, auto = 0, lastWin = 0, alive = true, cycleTimer = 0, lb = null, albNew = false;
  let autoStart = 0;   // balance when this autoplay run began (for the 'balance drops by' rule)
  startGameTally(); setBusyProbe(() => busy || !!feature());   // the reality check waits for the round; the summary counts this visit
  const onPause = () => { auto = 0; if (alive && !busy) render(); };   // the reality check stops autoplay
  window.addEventListener('vg:pause', onPause);
  let demoGamble = 0, demoFeature = null, gambling = false;
  const COLS = def?.board.reels ?? 5, ROWS = def?.board.rows ?? 3, HIGH = ROWS * (def?.cellH || 1), FR = reg.frame;   // r37.06 HIGH: height of the board in cell widths (Vegas Twin Tables 10 has low cells, so that it fills the screen from side to side)
 
  let grid = (def ? stripsOf(def) : reels).map(strip => Array.from({ length: ROWS }, (_, k) => strip[k]));
  const NOPIC = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';   // a place outside the honeycomb
  if (def?.topRow) grid.forEach(c => { c[0] = 'hhnone'; }); if (def?.growTop) grid.forEach(c => c.fill('hhnone', 0, 3)); else if (def?.heights) grid.forEach((c, r) => c.fill('hhnone', [3, 4, 5, 5, 4, 3][r]));   // r37.07
  const symSrc = s => s === 'hhnone' ? NOPIC : reg.symbolImages[s] || art(s);

  // r36.86: the game opens as it was left: the last symbols, stake and win (this phone's copy at once, the account's if newer)
  const lastKey = () => `vg-last:${mode === 'real' ? st.me()?.username || '' : 'guest'}:${g.id}`, known = new Set([...(def ? stripsOf(def) : reels).flat(), 'hhnone']);
  const okLast = l => l && Array.isArray(l.g) && l.g.length === COLS && l.g.every(c => Array.isArray(c) && c.length === ROWS && c.every(s => known.has(s)));
  const readLast = () => { try { const l = JSON.parse(localStorage.getItem(lastKey())); return okLast(l) ? l : null; } catch { return null; } };
  let last = readLast(), touched = false;
  const useLast = l => { last = l; grid = l.g.map(c => [...c]); lastWin = l.w || 0; if (l.b && ladder.includes(l.b)) bet = l.b; };
  const saveLast = (res, stake) => { try { const sp = [...(res.round?.steps || [res])].reverse().find(x => x.grid); if (!sp || res.round?.done === false) return; localStorage.setItem(lastKey(), JSON.stringify({ g: sp.morph || sp.walk ? sp.view : sp.grid, b: bet, w: lastWin, t: Date.now(), ...(sp.bells ? { bl: sp.bells, k: res.round.k ?? kOf(def) * (g.payout ?? 100) / 100, s: stake } : {}) })); } catch {} };

  const root = document.createElement('section');
  btnCss(); root.className = 'game theme-' + reg.themeId + (g.fx ? ' fx-' + g.fx : '');
  root.setAttribute('aria-label', g.title);
  if (def?.holdOnReels) root.classList.add('gbells', ...(def.token === 'goldclover' ? ['gclover'] : []));   // r36.87: the Golden Bells family shares its look
  if (!document.querySelector('link[data-bonus]')) { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = '/css/bonus.css'; l.dataset.bonus = ''; document.head.append(l); }   // r37.07
  if (def?.boardCls) root.classList.add(def.boardCls);   // r37.06: two tables, honeycomb
  if (def?.orbArt) root.classList.add('anyw', ...(def.lord ? ['haslord'] : [])); else if (def?.buys) root.classList.add('deal');
  root.dataset.gid = g.id;   // r36.79: per-game looks in CSS (Vegas Golden Bells 40 reels)
  root.style.cssText = `--cols:${COLS};--rows:${ROWS};--tbg:${reg.theme.bg};--treel:${reg.theme.reel};--tpat:${reg.theme.pattern};--tglow:${reg.theme.glow}`;
  if (reg.background) { root.style.setProperty('--tbgimg', `url(${reg.background})`); root.classList.add('hasbg'); if (reg.backgroundWide) { root.style.setProperty('--tbgimgw', `url(${reg.backgroundWide})`); root.classList.add('haswide'); } }
  root.innerHTML = `<div class="fsban" data-fsban hidden role="status"><span class="fsb-ic">${PANEL_ICON.ticket}</span><span class="fsb-t"><b data-fsb1></b><small data-fsb2>Free spins will be used first.</small></span></div>
  <div class="g-bar">
    <button class="gb-ic bk2" data-home aria-label="Back to lobby"><img src="img/skin/back.webp" alt="" draggable="false"></button>
    <div class="mode" role="group" aria-label="Play mode"><button data-mode="demo">Demo</button><button data-mode="real">Real</button></div>
    <a class="gb-dep dep2" href="#/wallet" aria-label="Add EUR"><img src="img/skin/pluseur.webp" alt="" draggable="false"></a>
  </div>
  <header class="g-head${JACKPOTS[g.jackpot] && st.conf().jackpots?.[g.jackpot]?.enabled !== false ? '' : ' nojp'}">
    <div class="jcol">${['grand', 'major'].map(t => `<div class="jpill ${t}" title="${t.toUpperCase()}"><span class="s">${SUIT[t]}</span><b data-jp="${t}">…</b></div>`).join('')}</div>
    <div class="g-logo"><img src="img/logo-sm.webp" alt="Vegas Games" width="360" height="236"><h1>${esc(g.title)}</h1></div>
    <div class="jcol r">${['minor', 'mini'].map(t => `<div class="jpill ${t}" title="${t.toUpperCase()}"><b data-jp="${t}">…</b><span class="s">${SUIT[t]}</span></div>`).join('')}</div>
  </header>
  <div class="g-body">
    <div class="machine ${FR ? 'framed' : ''}" ${FR ? `style="${frameVars(FR, COLS, HIGH)}"` : ''}>
      <div class="fsbar" data-fsbar hidden></div>
      <div class="reels ${ROWS > 3 ? 'tall' : ''}" data-reels style="aspect-ratio:${COLS}/${(HIGH * 1.017).toFixed(3)};${reg.reelBackground ? `background-image:url(${reg.reelBackground})` : ''}">${Array.from({ length: COLS }, (_, i) => i).map(r => `<div class="reel"${def?.columns ? ` style="--n:${def.columns[r]}"` : ''}><div class="strip" data-strip="${r}"></div></div>`).join('')}</div>
      <svg class="linesvg" viewBox="0 0 ${COLS * 100} ${ROWS * 100}" preserveAspectRatio="none" data-lines></svg>
    </div>
    <div class="sr" data-live role="status" aria-live="polite"></div>
    <div class="status" aria-live="polite">
      <div><small>BALANCE</small><b data-bal>…</b></div>
      <div class="msg" data-msg>PLACE YOUR STAKE</div>
      <div class="r"><small>LAST WIN</small><b data-win>€0.00</b></div>
      <div class="fsuse" data-fsuse hidden><span class="fsn" data-fstext></span><span class="fsdiv" aria-hidden="true"></span>${sw2('data-usefree', false, 'Use free spins first')}</div>
    </div>
    <div class="gx" data-gx hidden></div>
    <div class="qbets" role="group" aria-label="Stake" data-qbets></div>
    <div class="ctrl">
      <button class="rbtn sk" data-auto aria-label="Autoplay">${SK('auto')}</button>
      <button class="spinbtn sk" data-spin aria-label="Spin">${SK('spin')}</button>
      <button class="rbtn sk" data-right aria-label="Choose stake"></button>
    </div>
    <div class="spdrow">
      <button type="button" class="goalbtn" data-goals aria-label="Stats, missions and tournament"><img src="/img/news/trophy.webp" alt="" draggable="false"></button>
      <button type="button" class="goalbtn swbtn" data-switchg aria-label="Switch game"><img src="/img/skin/switch.webp" alt="" draggable="false"></button>
      <div class="spdseg"><button type="button" class="spdbtn" data-speedbtn><img src="img/skin/speed-1.webp" alt="" width="274" height="162" draggable="false"></button></div>
      ${hasBuy ? `<button class="buybtn" data-buy></button>` : ''}
    </div>
  </div>
  <footer class="util util2">
    <button data-home aria-label="Lobby">${SK('g-home')}</button>
    <button data-info aria-label="Paytable and rules">${SK('g-info')}</button>
    <button data-full aria-label="Full screen"><svg viewBox="0 0 24 24" fill="none" stroke="url(#fgold)" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><defs><linearGradient id="fgold" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff3c4"/><stop offset="1" stop-color="#e0a93a"/></linearGradient></defs><path d="M9 3H3v6M15 3h6v6M9 21H3v-6M15 21h6v-6"/></svg></button>
    <button data-sound aria-label="Sound"></button>
    <button data-settings aria-label="Settings">${SK('g-menu')}</button>
  </footer>
  <button class="fullx" data-full hidden aria-label="Leave full screen"><svg viewBox="0 0 24 24" fill="none" stroke="#ffe9a8" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h6V3M21 9h-6V3M3 15h6v6M21 15h-6v6"/></svg></button>`;
  const autoStopBtn = document.createElement('button'); autoStopBtn.type = 'button'; autoStopBtn.className = 'autostop'; autoStopBtn.dataset.autostop = ''; autoStopBtn.hidden = true;   // always on screen while autoplay runs, above the big-win screen
  autoStopBtn.addEventListener('click', e => { e.stopPropagation(); auto = 0; render(); });
  root.append(autoStopBtn);
  if (def?.lord) { const L = document.createElement('div'); L.className = 'lord'; L.setAttribute('aria-hidden', 'true'); L.innerHTML = `<img src="/assets/slots/${g.id}/lord.webp" alt="" draggable="false"><i class="lglow"></i><svg viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M8 14 30 34 22 40 52 62 44 67 92 96 58 70 66 64 36 42 44 36z"/></svg>`; root.prepend(L); const M = L.cloneNode(true); M.classList.add('mini'); root.querySelector('.g-logo').prepend(M); }
  const GL = def?.logo || reg.logo; if (GL) { const im = root.querySelector('.g-logo>img') || root.querySelector('.g-logo img'); im.src = GL; im.alt = g.title; im.classList.add('glet', ...(def?.logo ? [] : ['wide'])); }
  // the storm lord throws a bolt (only a picture; the result is already decided)
  const cast = () => { if (def?.lord && !reduced()) $$('.lord', root).forEach(L => { L.classList.remove('cast'); void L.offsetWidth; L.classList.add('cast'); }); };
  document.body.append(root); const endAmbient = startAmbient(root, g.id, () => st.isReduced() || isLite());   // r36.89: living background
  document.body.style.overflow = 'hidden';
  const q = s => root.querySelector(s);
  const cellH = () => q('.reel').clientHeight / ROWS;

  // ---------- balance ----------
  const acct = () => st.me();
  const balance = () => mode === 'demo' ? S.guest.demo : st.total(acct());
  const setBal = v => { q('[data-bal]').textContent = st.fmt(v); };
  const feature = () => mode === 'demo' ? demoFeature : (acct()?.feature?.game === g.id ? acct().feature : null);
  const gambleable = () => mode === 'demo' ? demoGamble : (acct()?.pendingWin?.game === g.id ? acct().pendingWin.amount : 0);

  // ---------- reels ----------
  const reduced = () => st.isReduced();
  window.__reelLog = [];
  let holdStop = null;   // r36.84: the Bell bonus locks the Bells of a reel the moment that reel stops
  let gateGo = null, replaying = false;   // r36.87: the bonus waits for START; a replay of the best win
  const ctl = createReels(q('[data-reels]'), {
    strips: def ? stripsOf(def) : reels, rows: ROWS, reduced,
    symbol: s => { const tags = [def?.wild === s || (!def && g.wild && s === 'clover') ? 'wild' : '', (def?.scatters || []).some(x => (x.sym || x.id) === s) || (!def && g.scatter === s) ? 'scatter' : ''].filter(Boolean); return { src: symSrc(s), alt: symName(s) + (tags.length ? ` (${tags.join(', ')})` : '') }; },
    onStop: r => { sfx.stop(); holdStop?.(r); },
    log: (type, r, col) => window.__reelLog.push({ t: Math.round(performance.now()), type, r, col })
  });
  const drawStatic = () => ctl.draw(grid);

  // ---------- r37.07 pack N ----------
  // Vegas Rolling Ways: every reel is as tall as its symbols. Vegas Gold Train: the row above the reels shows only while a train stands there
  const wagons = () => { const T = document.createElement('div'); T.className = 'railway'; T.setAttribute('aria-hidden', 'true'); T.innerHTML = `<div class="rw-t">${[1, 2, 3, 4].map(r => `<img class="rw-w" src="/img/bonus/wagon.webp" alt="" style="left:${r / COLS * 100}%">`).join('')}<img class="rw-e" src="/img/bonus/engine.webp" alt="" style="left:${5 / COLS * 100}%"></div>`; return T; };
  function dress(g2, still) {
    if (def?.heights) g2.forEach((c, r) => q(`[data-strip="${r}"]`).parentElement.style.setProperty('--n', c.filter(s => s !== 'hhnone').length || ROWS));
    if (def?.topRow) { const R = q('[data-reels]'), on = still && g2.some(c => c[0] !== 'hhnone'); R.classList.toggle('here', on); q('.railway')?.remove(); if (on) R.append(wagons()); }
  }
  if (def?.heights || def?.topRow) {
    const d0 = ctl.draw, l0 = ctl.land, s0 = ctl.start;
    ctl.draw = g2 => { dress(g2, true); return d0(g2); }; ctl.land = (g2, t) => { dress(g2, false); return l0(g2, t); };
    ctl.start = (...a) => { if (def.topRow) { q('[data-reels]').classList.remove('here'); q('.railway')?.remove(); } q('.wayspill')?.remove(); return s0(...a); };
  }
  // r37.10 Vegas Last Midnight: a clock on the frame counts the falls; on the 4th it strikes and the cheap symbols break
  const clockPill = n => { let e = q('.clockpill'); if (!e) { e = document.createElement('div'); e.className = 'clockpill'; q('.machine').append(e); } e.innerHTML = `<img src="${symSrc('lmclock')}" alt="">` + Array.from({ length: def.midnight }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join(''); e.classList.toggle('full', n >= def.midnight); };
  async function midnight() { q('[data-msg]').textContent = 'MIDNIGHT!'; cast(); sfx.toll(0); const c = document.createElement('div'); c.className = 'midn'; c.innerHTML = `<img src="${symSrc('lmclock')}" alt=""><b>MIDNIGHT!</b>`; q('[data-reels]').append(c); await wait(set.speed === 3 ? 600 : 1150); c.remove(); }
  const waysPill = n => { let e = q('.wayspill'); if (!e) { e = document.createElement('div'); e.className = 'wayspill'; q('.machine').append(e); } e.textContent = `${n.toLocaleString('en-US')} WAYS`; e.classList.remove('bump'); void e.offsetWidth; e.classList.add('bump'); };
  async function trainIn(stp) {
    const R = q('[data-reels]'), T = wagons(), t = T.firstChild, ms = [1300, 900, 480][(set.speed || 1) - 1]; q('.railway')?.remove();
    [1, 2, 3, 4].forEach((r, i) => { const c = document.createElement('img'); c.className = 'rw-c'; c.src = symSrc(stp.grid[r][0]); c.alt = ''; c.style.left = `${r / COLS * 100}%`; t.insertBefore(c, t.children[i * 2 + 1] || null); });
    R.append(T); q('[data-msg]').textContent = 'THE TRAIN IS COMING!'; sfx.train();
    if (!reduced()) { t.classList.add('go'); await t.animate([{ transform: 'translateX(-112%)' }, { transform: 'translateX(0)' }], { duration: ms, easing: 'cubic-bezier(.15,.6,.25,1)' }).finished.catch(() => {}); t.classList.remove('go'); }
    if (!alive) return; R.classList.add('here'); T.querySelectorAll('.rw-c').forEach(e => e.remove()); sfx.land(2); await wait(set.speed === 3 ? 80 : 220);
  }
  const spd = () => [1, 1.35, 2][(set.speed || 1) - 1];
  // Vegas Mask Thief 20: the cheapest symbols fly to the Thief, new ones come in their places and the screen is paid again
  async function steal(stp) {
    clearLines(); const nm = symName(stp.stolen).toUpperCase(); q('[data-msg]').textContent = `THE THIEF TAKES: ${nm}`; const by = cellEl(...stp.by); by?.classList.add('thief'); stp.cells.forEach(([r, y]) => cellEl(r, y)?.classList.add('win')); sfx.twin(); await wait(420 / spd()); if (!alive) return;
    clearLines(); const done = reduced() ? null : await slide(stp.cells.map(c => [c, stp.by]), 520 / spd(), 26); if (!alive) return; sfx.coin(); by?.classList.remove('thief');
    ctl.draw(stp.grid); grid = stp.grid; done?.(); if (!reduced()) await Promise.all(stp.cells.map(([r, y], j) => cellEl(r, y)?.animate([{ transform: 'scale(0)' }, { transform: 'scale(1.12)', offset: .7 }, { transform: 'none' }], { duration: 300 / spd(), delay: j * 25 / spd(), fill: 'backwards', easing: 'ease-out' }).finished.catch(() => {}))); if (alive) sfx.land(stp.cells.length);
  }
  // Vegas Mine Cart 20 and Vegas Gold Magnet 25: their own board over the reels; every prize shows its amount
  let lockb = null; const lockR = (open, top) => Math.min(top, open + (open < top ? 1 : 0));
  function lockPaint(map, open, top, stake, k, fresh = [], hide = []) {
    if (!lockb) { lockb = document.createElement('div'); lockb.className = 'lockb'; lockb.setAttribute('role', 'img'); q('[data-reels]').append(lockb); }
    const rows = lockR(open, top), off = top - rows; lockb.style.gridTemplateRows = `repeat(${rows},1fr)`; lockb.style.gridTemplateColumns = `repeat(${COLS},1fr)`; lockb.dataset.rows = rows; let h = '';
    if (open < top) h += `<div class="lk-shut" style="grid-row:1"><b>${top - open} MORE ROW${top - open > 1 ? 'S' : ''}</b><small>FILL A ROW TO OPEN ONE</small></div>`;
    for (let y = top - open; y < top; y++) for (let r = 0; r < COLS; r++) { const c = r + ',' + y, v = hide.includes(c) ? null : map[c], at = `data-c="${c}" style="grid-column:${r + 1};grid-row:${y - off + 1}"`; h += v != null ? `<div class="lk on${fresh.includes(c) ? ' pop' : ''}${v >= 25 ? ' rich' : ''}" ${at}><img src="${symSrc(def.token)}" alt=""><b>${st.fmt(Math.round(v * stake * k * 100) / 100)}</b></div>` : `<div class="lk" ${at}></div>`; }
    lockb.innerHTML = h; lockb.setAttribute('aria-label', `${Object.keys(map).length} prizes, ${st.fmt(Math.round(Object.values(map).reduce((a, v) => a + v, 0) * stake * k * 100) / 100)}`);
  }
  const lockBar = (left, map, stake, k) => { const f = q('[data-fsbar]'); f.hidden = false; f.className = 'fsbar'; f.textContent = `${left === 1 ? 'LAST SPIN' : `${left} SPINS LEFT`} · ${st.fmt(Math.round(Object.values(map).reduce((a, v) => a + v, 0) * stake * k * 100) / 100)}`; };
  async function lockStep(stp, prev, stake, k) {
    const top = MATHROWS(), quick = navigator.webdriver && !window.__vgGate;
    if (prev?.type !== 'lock') {   // the bonus opens
      sfx.bonus(); $$('.bellc', root).forEach(e => e.classList.add('win')); await wait(900 / spd()); if (!alive) return;
      await bonusStart(def.bonusTitle, { sym: symSrc(def.token), cells: 5, note: `3 SPINS\nEVERY NEW ${tokenName()} BRINGS ALL 3 BACK`, skip: quick }); if (!alive) return; clearLines(); holdMusic.start(Object.keys(stp.board).length);
      lockPaint(stp.board, stp.open, top, stake, k); lockBar(stp.left, stp.board, stake, k); q('[data-msg]').textContent = `SPINS LEFT ${stp.left}`; await wait(700 / spd()); return;
    }
    const fresh = stp.fresh || [], was = prev.board, mid = stp.magnet ? stp.before : stp.board, free = fillSyms().filter(s => !['gmmagnet'].includes(s)); lockBar(Math.max(1, prev.left - 1), was, stake, k); q('[data-msg]').textContent = `SPINS LEFT ${prev.left - 1}`; sfx.spin();
    lockb.querySelectorAll('.lk:not(.on)').forEach(e => { e.classList.add('turn'); e.innerHTML = reduced() ? '' : `<i style="animation-delay:-${(Math.random() * .3).toFixed(2)}s">${[0, 1, 2].map(() => `<img src="${symSrc(free[Math.floor(Math.random() * free.length)])}" alt="">`).join('')}</i>`; });
    await wait(620 / spd()); if (!alive) return; const shown = { ...was };
    lockb.querySelectorAll('.lk.turn').forEach(e => { e.classList.remove('turn'); e.innerHTML = ''; });
    for (const c of fresh) { shown[c] = mid[c]; const e = lockb.querySelector(`[data-c="${c}"]`); if (e) { e.className = `lk on pop${mid[c] >= 25 ? ' rich' : ''}`; e.innerHTML = `<img src="${symSrc(def.token)}" alt=""><b>${st.fmt(Math.round(mid[c] * stake * k * 100) / 100)}</b>`; } const n = Object.keys(shown).length; sfx.bellLock(n); holdMusic.level(n); await wait(190 / spd()); if (!alive) return; }
    if (stp.magnet) {
      const e = lockb.querySelector(`[data-c="${stp.magnet}"]`); e.className = 'lk mag pop'; e.innerHTML = `<img src="/assets/slots/${g.id}/symbols/gmmagnet.webp" alt="">`; q('[data-msg]').textContent = 'THE MAGNET GATHERS EVERYTHING!'; sfx.magnet(); await wait(480 / spd()); if (!alive) return; const m = e.getBoundingClientRect();
      if (!reduced()) await Promise.all([...lockb.querySelectorAll('.lk.on')].map(x => { const a = x.getBoundingClientRect(); x.style.zIndex = 3; return x.animate([{ transform: 'none' }, { transform: `translate(${m.left - a.left}px,${m.top - a.top}px) scale(.3)`, opacity: .2 }], { duration: 560 / spd(), easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' }).finished.catch(() => {}); }));
      if (!alive) return; lockPaint(stp.board, stp.open, top, stake, k, [stp.magnet]); sfx.collectAll();
    }
    if (stp.more) { q('[data-msg]').textContent = 'A NEW ROW IS OPEN!'; sfx.bonus(); lockb.classList.add('opening'); lockb.querySelector('.lk-shut')?.classList.add('gone'); await wait(420 / spd()); if (!alive) return; lockb.classList.remove('opening'); lockPaint(stp.board, stp.open, top, stake, k); }
    if (stp.left) lockBar(stp.left, stp.board, stake, k); if (fresh.length || stp.magnet) q('[data-msg]').textContent = `SPINS LEFT ${stp.left}`; await wait((fresh.length || stp.magnet ? 620 : 300) / spd());
  }
  const tokenName = () => def.tokenName || (def.token === 'gmcoin' ? 'COIN' : 'CART');
  const MATHROWS = () => def.lockRows || ROWS;
  const bonusEnd = async (total, all, stake, o) => { if (!(navigator.webdriver && !window.__vgGate) && !isBigWin(all, stake)) await bonusTotal(def.bonusTitle, total, o); else await wait(600); };   // a big win has its own screen
  // Vegas Treasure Dig 25: the player digs; the server has already drawn what comes first, second, third…
  async function dig(stp, all, stake, k) {
    const quick = navigator.webdriver && !window.__vgGate, trig = round0.triggerCells || [], P = 15, amt = v => st.fmt(Math.round(v * stp.by * stake * k * 100) / 100); let sum = 0, rocks = 0; sfx.bonus(); trig.forEach(([r, y]) => cellEl(r, y)?.classList.add('win')); await wait(900 / spd()); if (!alive) return;
    await bonusStart(def.bonusTitle, { sym: symSrc('tdmap'), cells: Math.max(3, trig.length), note: `DIG UNTIL THE THIRD ROCK${stp.by > 1 ? `\nEVERY CHEST PAYS x${stp.by}` : ''}`, skip: quick }); if (!alive) return; clearLines();
    const B = document.createElement('div'); B.className = 'digb'; B.innerHTML = Array.from({ length: P }, (_, i) => `<button type="button" data-dig="${i}" aria-label="Dig in place ${i + 1}"><img src="/img/bonus/mound.webp" alt=""></button>`).join(''); q('[data-reels]').append(B); digb = B;
    const bar = () => { const f = q('[data-fsbar]'); f.hidden = false; f.className = 'fsbar'; f.textContent = `ROCKS ${rocks}/3 · FOUND ${amt(sum)}${stp.by > 1 ? ` · x${stp.by}` : ''}`; }; bar(); let self = quick || replaying;
    for (const v of stp.finds) {
      q('[data-msg]').textContent = self ? 'DIGGING…' : 'CHOOSE WHERE TO DIG'; const open = [...B.querySelectorAll('button:not(:disabled)')];
      const e = self ? (await wait(260 / spd()), open[Math.floor(Math.random() * open.length)]) : await new Promise(ok => { const t = setTimeout(() => { self = true; fin(open[0]); }, auto > 0 ? 1500 : 30000), fin = x => { clearTimeout(t); B.onclick = null; digGo = null; ok(x); }; digGo = () => fin(null); B.onclick = ev => { const x = ev.target.closest('button:not(:disabled)'); if (x) fin(x); }; });
      if (!alive || !e) return; e.disabled = true; e.classList.add('dug'); if (v) sum += v; else rocks++;
      e.innerHTML = `<img class="dg-h" src="/img/bonus/hole.webp" alt=""><img class="dg-f${v ? '' : ' rock'}" src="/img/bonus/${v ? 'chest' : 'rock'}.webp" alt="">${v ? `<b>${amt(v)}</b>` : ''}`; e.setAttribute('aria-label', v ? amt(v) : 'Rock'); if (v) sfx.coin(); else sfx.giant(); q('[data-msg]').textContent = v ? `+${amt(v)}` : `ROCK ${rocks} OF 3`; bar(); await wait((v ? 300 : 480) / spd()); if (!alive) return;
    }
    B.classList.add('over'); q('[data-msg]').textContent = `YOU FOUND ${amt(sum)}`; await wait(900 / spd()); if (!alive) return; if (sum) await bonusEnd(stp.total, all, stake, { top: `${stp.finds.filter(Boolean).length} CHEST${stp.finds.filter(Boolean).length > 1 ? 'S' : ''}${stp.by > 1 ? ` · x${stp.by}` : ''}` }); B.remove(); digb = null; root.classList.remove('freeplay');
  }
  // Vegas Tower Climb 20: the floors and their multipliers, the lit one is where you are
  const floorsBar = (f, stp, at) => { f.innerHTML = `<span>${stp.n}/${stp.of}</span>${stp.floors.map((x, j) => `<i class="flr${j + 1 === at ? ' on' : j + 1 < at ? ' was' : ''}">x${x}</i>`).join('')}`; f.setAttribute('aria-label', `Free spin ${stp.n} of ${stp.of}, floor ${at}, multiplier x${stp.floors[at - 1]}`); };
  let digb = null, digGo = null, round0 = {};

  // ---------- r37.09 packs G to J ----------
  const uncut = () => { $$('.sym.cut', root).forEach(e => { e.classList.remove('cut'); e.querySelector('.cutx')?.remove(); }); };
  { const s1 = ctl.start; ctl.start = (...a) => { uncut(); $$('.pulsel,.ladderb', root).forEach(e => e.remove()); return s1(...a); }; }
  // Vegas Neon Pulse: the lit line is drawn while the reels still turn
  function pulseLine(i) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); e.setAttribute('class', 'pulsel'); e.setAttribute('viewBox', `0 0 ${COLS * 100} ${ROWS * 100}`); e.setAttribute('preserveAspectRatio', 'none'); e.setAttribute('aria-hidden', 'true'); e.innerHTML = [1, 2].map(() => `<polyline vector-effect="non-scaling-stroke" points="${def.lineShapes[i].map((y, r) => `${(r + .5) * 100},${(y + .5) * 100}`).join(' ')}"/>`).join(''); q('[data-reels]').append(e); q('[data-msg]').textContent = `LINE ${i + 1} PAYS x3`; }
  // Vegas Jungle Slice: the cut symbols open in two halves
  async function cutSyms(list) {
    q('[data-msg]').textContent = list.length > 1 ? `${list.length} SYMBOLS CUT IN TWO!` : 'CUT IN TWO!'; sfx.slice();
    for (const [r, y] of list) { const c = cellEl(r, y), i = c?.querySelector('img'); if (!i) continue; const x = document.createElement('span'); x.className = 'cutx'; x.innerHTML = `<img src="${i.getAttribute('src')}" alt=""><img src="${i.getAttribute('src')}" alt=""><b>×2</b>`; c.append(x); c.classList.add('cut'); }
    await wait(620 / spd());
  }
  // Vegas Cherry Tide: the winning Cherries travel one reel to the right
  async function tide(stp) {
    clearLines(); q('[data-msg]').textContent = 'THE WAVE CARRIES THE CHERRIES!'; sfx.wave(); const w = document.createElement('div'); w.className = 'wavel'; w.setAttribute('aria-hidden', 'true'); if (!reduced()) q('[data-reels]').append(w);
    const done = reduced() ? null : await slide(stp.moves, 620 / spd(), 16); if (!alive) return; ctl.draw(stp.grid); grid = stp.grid; done?.(); w.remove(); sfx.land(2);
  }
  async function burnRows(rows) {
    q('[data-msg]').textContent = rows.length > 1 ? `${rows.length} ROWS BURN!` : 'THE CHILLI BURNS ITS ROW!'; sfx.fireIgnite(); const R = q('[data-reels]'), L = rows.map(y => { const e = document.createElement('div'); e.className = 'burnrow'; e.style.cssText = `top:${y / ROWS * 100}%;height:${100 / ROWS}%`; e.setAttribute('aria-hidden', 'true'); R.append(e); return e; });
    await wait(480 / spd()); L.forEach(e => { e.classList.add('out'); setTimeout(() => e.remove(), 300); });
  }
  // Vegas Crimson Belfry: the great bell strikes; every stroke adds a prize
  async function belfry(stp, all, stake, k) {
    sfx.bonus(); stp.cells.forEach(([r, y]) => cellEl(r, y)?.classList.add('win')); await wait(900 / spd()); if (!alive) return; const amt = v => st.fmt(Math.round(v * stp.by * stake * k * 100) / 100);
    await bonusStart(def.bonusTitle, { sym: symSrc('cbbell'), cells: stp.cells.length, note: `IT STRIKES UP TO 5 TIMES${stp.by > 1 ? `\nEVERY PRIZE x${stp.by}` : ''}`, skip: navigator.webdriver && !window.__vgGate }); if (!alive) return; clearLines();
    const B = document.createElement('div'); B.className = 'belfry'; B.innerHTML = `<img src="${symSrc('cbbell')}" alt=""><ul></ul><strong aria-live="polite">${amt(0)}</strong>`; q('[data-reels]').append(B); digb = B; let sum = 0; await wait(350 / spd());
    for (const [i, v] of stp.prizes.entries()) { if (!alive) return; const im = B.querySelector('img'); im.classList.remove('hit'); void im.offsetWidth; im.classList.add('hit'); sfx.toll(i); q('[data-msg]').textContent = `STROKE ${i + 1}`; await wait(320 / spd()); sum += v; B.querySelector('ul').insertAdjacentHTML('beforeend', `<li>${amt(v)}</li>`); B.querySelector('strong').textContent = amt(sum); await wait(780 / spd()); }
    if (!alive) return; q('[data-msg]').textContent = `THE BELL PAYS ${amt(sum)}`; await wait(500 / spd()); await bonusEnd(stp.total, all, stake, { top: `${stp.prizes.length} STROKE${stp.prizes.length > 1 ? 'S' : ''}${stp.by > 1 ? ` · x${stp.by}` : ''}` }); B.remove(); digb = null; root.classList.remove('freeplay');
  }
  // Vegas Sevens Ladder 5: the Sevens climb one step after the other
  async function climb(stp, stake, k) {
    const P = Object.values(def.ladder), B = document.createElement('div'); B.className = 'ladderb'; B.setAttribute('role', 'img'); B.setAttribute('aria-label', `Ladder: step ${stp.ladder} of 6`); B.innerHTML = P.map((v, i) => `<i data-s="${i + 1}"><b>${i + 4} × 7</b><span>${st.fmt(Math.round(v * stake * k * 100) / 100)}</span></i>`).reverse().join(''); q('[data-reels]').append(B); q('[data-msg]').textContent = 'THE SEVENS CLIMB!';
    for (let i = 1; i <= stp.ladder; i++) { B.querySelectorAll('i').forEach(e => e.classList.toggle('on', +e.dataset.s === i)); B.querySelector(`[data-s="${i}"]`).classList.add('was'); sfx.bellLock(4 + i * 2); await wait(300 / spd()); if (!alive) return; } await wait(700 / spd()); B.classList.add('out'); setTimeout(() => B.remove(), 300);
  }
  async function settle(next, expanded) {
    await ctl.land(next);
    if (!alive) return;
    grid = next;
    expanded.forEach(r => { [...q(`[data-strip="${r}"]`).children].forEach(c => { c.dataset.s = 'clover'; c.firstChild.src = symSrc('clover'); }); q(`[data-strip="${r}"]`).parentElement.classList.add('exp'); });
  }

  // ---------- win display ----------
  function clearLines() {
    clearInterval(cycleTimer);
    q('[data-lines]').innerHTML = ''; q('.wlayer')?.remove(); $$('.sym.wq', root).forEach(e => e.classList.remove('wq'));
    $$('.heldcell.vlabel', root).forEach(e => e.remove());
    q('.giant')?.remove(); q('.twinbox')?.remove(); $$('.gfruit', root).forEach(e => e.remove()); $$('.sym.undr', root).forEach(e => e.classList.remove('undr')); $$('.reel.under', root).forEach(e => e.classList.remove('under'));
    $$('.sym', root).forEach(e => e.classList.remove('win', 'dim'));
    $$('.reel', root).forEach(e => e.classList.remove('exp', 'fire'));
    $$('.sym.burn', root).forEach(e => e.classList.remove('burn', 'lit'));
    $$('.heldcell.fring', root).forEach(e => e.remove());
  }
  const cellEl = (r, row) => q(`[data-strip="${r}"]`).children[row + 1];
  // r36.87: winning symbols move in their own way (the seven burns, the bell swings, the crown jumps…). The picture on the reel
  // itself stays still (scaling it flickered on iPhone): a copy above it moves, and the original is hidden under the copy.
  const MOVE = s => /seven/.test(s) ? 'burn' : /bell|clover/.test(s) ? 'swing' : /crown/.test(s) ? 'jump' : /star|dollar|coin|diamond|scatter/.test(s) ? 'turn' : /bar/.test(s) ? 'shine' : 'wob';
  function winFx(cells) {
    { const G = q('.giant'); if (G) { const at = [...cells].filter(c => c.closest('.reel.under')); G.classList.toggle('win', !!at.length); G.classList.toggle('dim', !at.length); cells = new Set([...cells].filter(c => !at.includes(c))); } }   // r36.90: the giant symbol moves as one
    $$('.gfruit', root).forEach(F => { const at = [...cells].filter(c => F.cells.includes(c)); F.classList.toggle('win', !!at.length); F.classList.toggle('dim', !at.length); cells = new Set([...cells].filter(c => !at.includes(c))); });   // r37.05: a giant fruit moves as one
    if (reduced() || g.fx === 'fire') return; const R = q('[data-reels]'); let L = R.querySelector('.wlayer');
    if (!L) { L = document.createElement('div'); L.className = 'wlayer'; L.setAttribute('aria-hidden', 'true'); R.append(L); }
    const b = R.getBoundingClientRect(), want = new Map([...cells].filter(c => c.isConnected && c.querySelector('img') && !(def?.ringer && c.dataset.s === def.token)).map(c => { const i = c.querySelector('img').getBoundingClientRect(); return [`${Math.round(i.left - b.left)},${Math.round(i.top - b.top)},${c.dataset.s}`, { c, i }]; }));
    $$('.sym.wq', R).forEach(e => { if (!cells.has(e)) e.classList.remove('wq'); }); want.forEach(({ c }) => c.classList.add('wq'));
    [...L.children].forEach(e => { if (want.has(e.dataset.k)) want.delete(e.dataset.k); else e.remove(); });
    want.forEach(({ c, i }, k) => { const im = c.querySelector('img'), d = document.createElement('i'); d.className = 'wa ' + MOVE(c.dataset.s || ''); d.dataset.k = k; d.style.cssText = `left:${i.left - b.left}px;top:${i.top - b.top}px;width:${i.width}px;height:${i.height}px`; const x = im.cloneNode(); x.removeAttribute('style'); d.append(x); L.append(d); });
  }
  function showWins(res) {
    const all = [...res.wins, ...(res.scatter ? [{ ...res.scatter, scatter: true }] : [])];
    if (!all.length) return;
    let i = 0;
    const show = () => {
      const w = all[i % all.length]; i++;
      // Each cell changes class only when its role changes (win <-> dim), so the background keeps its
      // brightness while the paying lines take turns, and no fade restarts on cells that stay dimmed.
      const on = new Set((w.cells || []).map(([r, row]) => cellEl(r, row)).filter(Boolean));
      $$('.sym', root).forEach(e => { const win = on.has(e); if (e.classList.contains('win') !== win) e.classList.toggle('win', win); if (e.classList.contains('dim') === win) e.classList.toggle('dim', !win); });
      $$('.sym.subst', root).forEach(e => e.classList.remove('subst'));
      (w.subs || []).forEach(([r, row]) => cellEl(r, row)?.classList.add('subst'));
      winFx(on);
      q('[data-lines]').innerHTML = w.line != null ? `<polyline vector-effect="non-scaling-stroke" points="${(def?.lineShapes || LINES)[w.line].map((row, r) => `${(r + .5) * 100},${(row + .5) * 100}`).join(' ')}"/>` : '';
      if (w.kind === 'meter') { $$('.sym', root).forEach(e => e.classList.remove('dim')); q('[data-msg]').textContent = `METER x${w.mult} · ${st.fmt(w.base)} → ${st.fmt(Math.round((w.base + w.amount) * 100) / 100)}`; return; }
      if (w.kind === 'tour' || w.kind === 'chest' || w.kind === 'pair') { $$('.sym', root).forEach(e => e.classList.remove('dim')); q('[data-msg]').textContent = `BONUS WIN ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'expand') { q('[data-msg]').textContent = `${symName(w.sym).toUpperCase()} on ${w.count} reels · all lines = ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'corners') { q('[data-msg]').textContent = `${w.count} corners · ${symName(w.sym)} = ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'sum') { q('[data-msg]').textContent = `Sum ${w.count} · x${w.mult} = ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'catch') { q('[data-msg]').textContent = `${w.count} ${def?.catchName || 'bass'} collected${def?.catchName && w.x > 1 ? ` x${w.x}` : ''} = ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'tide') { q('[data-msg]').textContent = `Wave · ${w.count} × ${symName(w.sym)} again = ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'ladder') { q('[data-msg]').textContent = `${w.count} Sevens · step ${w.count - 3} = ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'anywhere' || w.kind === 'cluster') { const nm = symName(w.sym).replace(/ \(.*\)/, ''); q('[data-msg]').textContent = w.kind === 'cluster' ? `Cluster of ${w.count} × ${nm}${w.x > 1 && def?.columns ? ` · x${w.x}` : ''} = ${st.fmt(w.amount)}` : `${w.count} × ${nm} anywhere = ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'collect' && def?.ringer) { q('[data-msg]').textContent = `${w.count} Coin${w.count > 1 ? 's' : ''}${w.x > 1 ? ` · x${w.x}` : ''} = ${st.fmt(w.amount)}`; return; }
      if (w.kind === 'collect' || w.kind === 'dice' || w.kind === 'wheel' || w.kind === 'sp') { $$('.sym', root).forEach(e => e.classList.remove('dim')); q('[data-lines]').innerHTML = ''; q('[data-msg]').textContent = `BONUS WIN ${st.fmt(w.amount)}`; return; }
      const e = def && w.entry ? def.entries.find(x => x.id === w.entry) : null;
      const name = w.any ? 'mixed BARs' : (e?.name || symName(w.sym || w.entry)).replace(/ \(.*\)/, '');
      q('[data-msg]').textContent = w.scatter || w.kind === 'scatter' ? `${w.count} × ${symName(w.sym).replace(/ \(.*\)/, '')} anywhere = ${st.fmt(w.amount)}` : w.ways ? `${w.count} × ${name} · ${w.ways} way${w.ways > 1 ? 's' : ''} = ${st.fmt(w.amount)}` : `Line ${w.line + 1} · ${w.count} × ${name}${w.x > 1 ? ` · x${w.x}` : ''} = ${st.fmt(w.amount)}`;
    };
    // Highlight once, after the last reel is aligned and its first still frame has been drawn clear.
    clearInterval(cycleTimer);
    cycleTimer = setTimeout(() => { show(); if (all.length > 1) cycleTimer = setInterval(show, 1100); }, 34);
  }
  // Big win (20x stake and up): coins rain over the whole game while the amount counts up. Tap to skip.
  function celebrate(win, stake, title) {
    const LV = def?.tiers || BIGS, T = bigWinTier(win, stake, LV), level = Math.max(1, T.level), still = reduced();   // still = prefers-reduced-motion: no particles, no counting, no pop
    const name = title || T.name || 'BIG WIN', vis = n => Math.min(3, n); cast();
    const th = (reg.background || '').match(/theme-(\w+)\.webp/)?.[1] || { crimson: 'velvet', ember: 'velvet', royal: 'palace', olympus: 'palace' }[reg.themeId] || reg.themeId || 'temple';
    const o = document.createElement('div'); o.className = `bigwin2 l${vis(level)}${still ? ' still' : ''}`; o.dataset.level = level; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', `${name} ${st.fmt(win)}`); o.dataset.th = th;
// r36.96: titles and digits are Canva art; a Mega or Epic win starts as BIG WIN and climbs while the amount counts up
    const tiers = title ? [] : LV.slice(0, level), climb = !still && tiers.length > 1; let stage = 0;
    const setStage = n => { stage = n; const w = title || LV[n - 1].name; o.className = `bigwin2 l${vis(n)}${still ? ' still' : ''}${n > 1 && climb ? ' up' + vis(n) : ''}`; if (n > 1) cast(); o.dataset.level = level; o.querySelector('.bw-t').innerHTML = lettering(w); o.querySelector('.bw-bg').style.backgroundImage = `url(/assets/ui/win/bg-${vis(n)}.webp)`; if (climb && n > 1) { const f = o.querySelector('.bw-flash'); f.classList.remove('go'); void f.offsetWidth; f.classList.add('go'); sfx.bonus(); for (let k = 0; k < 26; k++) burst(); } };
    preload(LV.slice(0, level).map(t => ART[t.name]), DIGITS, Array.from({ length: vis(level) }, (_, k) => `bg-${k + 1}`));
    o.innerHTML = `<div class="bw-bg"></div><div class="bw-rays"></div><canvas></canvas><i class="bw-flash"></i><div class="bw-in"><b class="bw-t"></b><span class="bw-n num" data-count></span><small>TAP TO CONTINUE</small><button type="button" class="btn btn-gold btn-sm bw-share" data-bwshare>Share my win</button></div><button type="button" class="bw-skip" data-skip>Skip</button>`;
    const count = v => gold(o.querySelector('[data-count]'), st.fmt(v)); count(0);
    root.append(o);
    const cv = o.querySelector('canvas'), cx = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
    const W = cv.width = root.clientWidth * dpr, H = cv.height = root.clientHeight * dpr;
    const coin = new Image(); coin.src = '/img/ui/coin.webp';
    const part = level > 1 && !title ? 'diamond' : THEME_PART[th], ic = part ? new Image() : null; if (ic) ic.src = `/assets/ui/${part}.webp`;          // every theme rains its own symbol among the coins
    const P = [], N = still ? 0 : isLite() ? 18 : [0, 70, 110, 160][vis(level)], dur = still ? 0 : [0, 3400, 5400, 7600][vis(level)] + Math.max(0, level - 3) * 1400;
    // where the amount stands at each moment: every tier gets its own stretch, the last one eases out to the full amount
    const marks = climb ? tiers.map(k => Math.min(win, stake * k.at)).slice(1) : [], legs = [...marks, win];
    const at = p => { const n = legs.length, x = p * n, k = Math.min(n - 1, Math.floor(x)), from = k ? legs[k - 1] : 0, q = Math.min(1, x - k); return from + (legs[k] - from) * (k === n - 1 ? 1 - Math.pow(1 - q, 2.2) : q); };
    const burst = () => isLite() && P.length > 26 ? 0 : P.push({ x: W / 2, y: H * .4, vx: (Math.random() - .5) * 26 * dpr, vy: -(3 + Math.random() * 11) * dpr, r: (13 + Math.random() * 15) * dpr, a: Math.random() * 6.28, va: .1 + Math.random() * .2, once: true });
    setStage(climb ? 1 : title ? 1 : level); if (!still) for (let i = 0; i < 24; i++) burst();
    const add = () => P.push({ x: Math.random() * W, y: -40 * dpr - Math.random() * H * 1.3, vx: (Math.random() - .5) * 2 * dpr, vy: (2 + Math.random() * 4) * dpr, r: (14 + Math.random() * 16) * dpr, a: Math.random() * 6.28, va: .08 + Math.random() * .2 });
    for (let i = 0; i < N; i++) add();
    sfx.fanfare(vis(level));
    if (still) count(win);
    let done = false, counted = false, t0 = performance.now(), lastTick = 0, lastDraw = 0;
    return new Promise(resolve => {
      let end = () => { if (done) return; done = true; count(win); if (stage !== level && !title) setStage(level); o.classList.add('out'); setTimeout(() => { o.remove(); resolve(); }, 450); };
      o.querySelector('[data-bwshare]').addEventListener('click', e => { e.stopPropagation(); shareWin(g, reg, win, name).catch(() => toast('Could not make the picture.', 'red')); });   // r36.30
      o.addEventListener('click', () => { if (performance.now() - t0 > 350) end(); });
      o.querySelector('[data-skip]').addEventListener('click', e => { e.stopPropagation(); end(); });   // Skip ends at once and shows the final amount
      const onEsc = e => { if (e.key === 'Escape') { e.preventDefault(); end(); } };
      document.addEventListener('keydown', onEsc); const endOrig = end; end = () => { document.removeEventListener('keydown', onEsc); endOrig(); };
      (function frame(t) {
        const p = Math.min(1, (t - t0) / dur);
        if (!done && !still && (p === 1 || t - lastDraw > 40)) { lastDraw = t; const v = p === 1 ? win : Math.round(at(p) * 100) / 100; count(v); if (climb && stage < level && p >= stage / level) setStage(stage + 1); }
        if (!done && !still && t - lastTick > 90 && p < 1) { lastTick = t; sfx.tick(Math.floor(t / 90)); }
        cx.clearRect(0, 0, W, H);
        for (const c of P) {
          c.vy += .18 * dpr; c.x += c.vx; c.y += c.vy; c.a += c.va;
          if (c.y > H + 40 * dpr && p < .85 && !c.once) { Object.assign(c, { y: -40 * dpr, x: Math.random() * W, vy: (2 + Math.random() * 3) * dpr }); }
          const sx = Math.abs(Math.cos(c.a));
          const im = ic?.complete && c.r % 3 < 1 ? ic : coin, k = im === ic ? .7 : 1;
          if (im.complete) { cx.save(); cx.translate(c.x, c.y); cx.scale(Math.max(.12, sx), 1); cx.drawImage(im, -c.r * k, -c.r * k, c.r * 2 * k, c.r * 2 * k); cx.restore(); }
        }
        if (p >= 1 && !counted) { counted = true; sfx.coin(); setTimeout(end, still ? 2200 : 1100); }
        if (o.isConnected) requestAnimationFrame(frame);
      })(t0);
    });
  }

  // All "Use free spins first" switches (under the reels, stake drawer, settings) show one state; the banner follows the count.
  function syncFree(n) {
    document.querySelectorAll('[data-usefree],[data-uf],[data-s-free]').forEach(b => b.setAttribute('aria-checked', String(!!set.useFree)));
    const bn = q('[data-fsban]'); if (!bn) return;
    if (!(n > 0)) { bn.hidden = true; return; }
    q('[data-fsb1]').textContent = `${n} free spin${n === 1 ? '' : 's'} available`;
    q('[data-fsb2]').hidden = !set.useFree;
  }

  // One speed button for every slot: > Normal, >> Fast, >>> Turbo; the frame stays put, only the image changes.
  const SPEED_NAME = { 1: 'Normal', 2: 'Fast', 3: 'Turbo' };
  function paintSpeed() {
    const b = q('[data-speedbtn]'); if (!b) return;
    const v = SPEED_NAME[set.speed] ? set.speed : 1, nx = v >= 3 ? 1 : v + 1, img = b.firstElementChild, src = `img/skin/speed-${v}.webp`;
    if (!img.getAttribute('src').endsWith(src)) img.setAttribute('src', src);
    b.dataset.speed = v; b.setAttribute('aria-label', `Spin speed: ${SPEED_NAME[v]}. Switch to ${SPEED_NAME[nx]}.`);
  }

  // ---------- header ----------
  function paintPools() { const p = st.pools()[g.jackpot]; if (p) TIERS.forEach(t => { q(`[data-jp="${t}"]`).textContent = st.fmt(p[t]); });
    const mt = p && mustTag(st.conf().jackpots?.[g.jackpot], p);   // r36.87: the level that surely falls today, with its hour
    TIERS.forEach(t => { const el = q(`.jpill.${t}`), on = mt?.tier === t; el.classList.toggle('must', on); let x = el.querySelector('.mustt'); if (on) { if (!x) { x = document.createElement('i'); x.className = 'mustt'; x.style.fontStyle = 'normal'; el.append(x); } x.textContent = mt.text; } else x?.remove(); }); }

  // ---------- controls ----------
  function render() {
    const a = acct(), ft = feature(), locked = busy || !!ft || auto > 0;
    q('[data-switchg]').disabled = locked;
    q('[data-goals]').classList.toggle('dot', mode === 'real' && (missionReady(g.id) || albNew));
    $$('[data-mode]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    q('.mode').dataset.m = mode;                 // the two-segment art follows the current mode
    if (!busy) setBal(balance());
    q('[data-win]').textContent = st.fmt(lastWin);
    if (q('[data-prevbet]')) { const pb = q('[data-prevbet]'); const show = prevBet > 0 && prevBet !== bet && !locked; pb.hidden = !show; if (show) { pb.textContent = `↺ ${st.fmt(prevBet)}`; pb.setAttribute('aria-label', `Repeat last stake ${st.fmt(prevBet)}`); } }
    // r36.3: the quick-stake row holds every stake of this slot and scrolls left/right (swipe); the chosen stake
    // is brought to the middle only when it changes, so a player's own scrolling is never undone.
    // Controls are only rebuilt when what they show changes: render() also runs on every jackpot refresh
    // (every 5 s), and recreating images there made them blink on iPhone.
    const qb = q('[data-qbets]'), qk = ladder.join() + '|' + bet + '|' + locked;
    if (qb.dataset.k !== qk) {
      const moved = qb.dataset.bet !== String(bet); qb.dataset.k = qk; qb.dataset.bet = String(bet);
      qb.innerHTML = ladder.map(v => `<button data-stake="${v}" aria-pressed="${v === bet}" ${locked ? 'disabled' : ''}><b>${v.toFixed(2)}</b><small>STAKE €</small></button>`).join('');
      if (moved) requestAnimationFrame(() => centerStake(qb, !qb.dataset.seen));
      qb.dataset.seen = '1';
    }
    const sp = q('[data-spin]'), stopping = busy || auto > 0;
    sp.classList.toggle('stop', stopping);
    const spArt = stopping ? 'stop' : 'spin'; if (sp.dataset.art !== spArt) { sp.dataset.art = spArt; sp.innerHTML = SK(spArt); }
    sp.setAttribute('aria-label', busy ? 'Stop reels' : auto > 0 ? 'Stop autoplay' : 'Spin');
    const ab = q('[data-auto]'), ak = auto > 0 ? (auto === Infinity ? '∞' : String(auto)) : '';
    if (ab.dataset.k !== ak || !ab.firstElementChild) { ab.dataset.k = ak; if (!ab.querySelector('.skimg')) ab.innerHTML = SK('auto'); ab.querySelector('.autoN')?.remove(); if (ak) ab.insertAdjacentHTML('beforeend', `<span class="autoN">${ak}</span>`); }
    ab.classList.toggle('counting', auto > 0);
    autoStopBtn.hidden = !(auto > 0); if (auto > 0) autoStopBtn.textContent = `STOP AUTOPLAY · ${auto === Infinity ? '∞' : auto} left`;
    const rb = q('[data-right]'), gm = gambleable() > 0 && !busy && !ft && auto === 0 && !gambling;
    rb.classList.toggle('x2', gm);
    const rbArt = gm ? 'x2' : 'coins'; if (rb.dataset.art !== rbArt) { rb.dataset.art = rbArt; rb.innerHTML = SK(rbArt); }
    rb.setAttribute('aria-label', gm ? 'Gamble x2' : 'Choose stake');
    rb.disabled = !gm && locked;
    const sb = q('[data-sound]'), sk = set.sound ? 'g-sound' : 'g-mute';
    if (sb.dataset.art !== sk) { sb.dataset.art = sk; sb.innerHTML = SK(sk); }
    sb.classList.toggle('muted', !set.sound);
    paintSpeed();
    const fsb = q('[data-fsbar]');
    fsb.className = 'fsbar'; fsb.hidden = !ft; if (ft) fsb.textContent = `FREE SPINS ${ft.done}/${ft.total} · x${FREE_SPINS.mult}`;
    const haveFree = mode === 'real' && a && a.freeSpins > 0 && !ft;
    q('[data-fsuse]').hidden = !haveFree;
    if (haveFree) q('[data-fstext]').textContent = `${a.freeSpins} FREE SPIN${a.freeSpins === 1 ? '' : 'S'} · ${st.fmt(a.fsStake || .2)}`;
    syncFree(haveFree ? a.freeSpins : 0);
    renderGx();
    const buy = q('[data-buy]'); if (buy) { buy.disabled = locked; buy.innerHTML = `BUY BONUS <b>${st.fmt(g.buyCost * bet)}</b>`; }
    const an = q('[data-ante]'); if (an) { an.disabled = locked; an.setAttribute('aria-pressed', String(anteOn)); an.classList.toggle('on', anteOn); an.innerHTML = anteOn ? `ANTE BET ON <b>${st.fmt(costOf(bet))}</b>` : `ANTE BET <b>+${Math.round((def.ante.cost - 1) * 100)}%</b>`; }
  }

  // ---------- per-game extras: Neon Sevens reel pair, Grape Escape vine ----------
  const pairOf = () => { const p = set.neonPair?.[g.id]; return [0, 1, 2, 3].includes(p) ? p : 1; };
  const vineOf = () => { const sk = String(bet); return (mode === 'demo' ? S.guest.vstate?.[g.id]?.[sk] : acct()?.vstate?.[g.id]?.[sk])?.vine || 0; };
  function renderGx() {
    const gx = q('[data-gx]'); if (!def) return;
    if (def.choices) {
      gx.hidden = false; const p = pairOf();
      gx.innerHTML = `<span class="gxl">LINK REELS</span>${def.choices.map(c => `<button class="gxb ${c === p ? 'on' : ''}" data-pair="${c}" ${busy ? 'disabled' : ''} aria-pressed="${c === p}">${c + 1}–${c + 2}</button>`).join('')}`;
      $$('.reel', root).forEach((e, r) => e.classList.toggle('linked', r === p || r === p + 1));
    } else if (def.buys) paintPanel(gx);
    else if (def.stateful) {
      gx.hidden = false; const v = vineOf(); if (def.beat) { gx.innerHTML = `<span class="gxl">BEAT</span><span class="vine beat">${[0, 1, 2, 3].map(i => `<i class="${i < v ? 'on' : ''}${i === 3 ? ' x2' : ''}">${i === 3 ? '×2' : ''}</i>`).join('')}</span><span class="gxl dim">${v === 3 ? 'THE NEXT SPIN PAYS TWICE' : 'EVERY 4th SPIN PAYS TWICE'}</span>`; return fit(); }
      gx.innerHTML = `<span class="gxl">VINE</span><span class="vine">${[0, 1, 2].map(i => `<i class="${i < v ? 'on' : ''}"></i>`).join('')}</span><span class="gxl dim">${v}/3 · WILD REEL 3 AT 3/3</span>`;
    }
    fit();
  }
  // r36.98 Vegas Bonanza and Vegas Olimp Gates: buy, special bets, last results; in the free spins the same row shows how they stand
  const inf = { mult: 0, left: 0, win: 0 }, histKey = 'vg-hist:' + g.id, hist = () => { try { return JSON.parse(localStorage.getItem(histKey)) || []; } catch { return []; } };
  const pushHist = r => { try { localStorage.setItem(histKey, JSON.stringify([r, ...hist()].slice(0, 20))); } catch {} };
  const histRow = r => `<li class="${r.w >= r.c * 20 ? 'big' : r.w > 0 ? 'won' : ''}"><span>${st.fmt(r.c)}${r.t ? ` <i>${esc(r.t)}</i>` : ''}</span><b>${r.w > 0 ? st.fmt(r.w) : '–'}</b></li>`;
  function paintPanel(gx) {
    gx.hidden = false; const w = def.bets[wayOf()], lock = busy || auto > 0, h = hist(), k = [bet, w.id, lock, h.length, h[0]?.at].join();
    if (gx.dataset.k === k) return; gx.dataset.k = k;
    gx.innerHTML = `<div class="gxa"><button type="button" class="pb buyf" data-buyf ${lock ? 'disabled' : ''}><small>BUY</small><b>${def.buySpin ? 'CROWN REELS' : def.buys.length > 1 ? 'FEATURE' : def.bonusTitle ? 'BONUS' : 'FREE SPINS'}</b></button>${def.bets.length > 1 ? `<button type="button" class="pb wayb${wayOf() ? ' on' : ''}" data-ways ${lock ? 'disabled' : ''}><small>${wayOf() ? esc(w.name) : 'SPECIAL'}</small><b>${wayOf() ? st.fmt(costOf(bet)) + ' / SPIN' : 'BETS'}</b></button>` : ''}<button type="button" class="pb histb" data-hist><small>LAST</small><b>RESULTS</b></button></div>
      <div class="gxi"><span><small>${def.persist ? 'TOTAL MULTIPLIER' : 'ORBS'}</small><b data-im></b></span><span><small>SPINS LEFT</small><b data-il></b></span><span><small>SPIN WIN</small><b data-iw></b></span></div><ul class="gxh" aria-label="Last results">${h.slice(0, 7).map(histRow).join('')}</ul>`; paintInf();
  }
  function paintInf(x) { Object.assign(inf, x); const m = q('[data-im]'); if (!m) return; const t = `x${inf.mult || (def.persist ? 0 : 0)}`; if (m.textContent !== t) { m.textContent = t; m.classList.remove('bump'); void m.offsetWidth; m.classList.add('bump'); } q('[data-il]').textContent = inf.left; q('[data-iw]').textContent = st.fmt(inf.win); }
  const optCards = (list, cur, price) => `<div class="optc">${list.map((x, i) => `<button type="button" data-opt="${i}" ${cur == null ? '' : `aria-pressed="${i === cur}"`}><b>${esc(x.name)}</b><small>${esc(x.note)}</small><strong>${price(x)}</strong></button>`).join('')}</div>`;
  const NOTES = { sure: 'At least one winning line on every spin. It can pay less than the price.', crown1: 'One of the reels 2, 3, 4 is all Crowns.', crown2: 'Two of the reels 2, 3, 4 are all Crowns.', crown3: 'Reels 2, 3 and 4 are all Crowns.', normal: 'The normal game.', green: '10 free spins, all wins x3.', purple: '10 free spins with a wild reel on every spin.', red: 'Prizes stay, 3 spins, every new Safe brings them back.', double: 'Free spins almost twice as often.', orbs: 'Sugar Orbs in the normal spins too.', super: 'Free spins about 8 times as often.', free: 'Start the free spins now.', extra: 'Five spins more from the start.', plus: '10 spins; every Orb carries x20 or more.' };
  function buyMenu() {
    if (busy || auto > 0) return; const list = def.buys.map(x => ({ ...x, note: NOTES[x.id] || '' })), go = async i => { const x = list[i], cost = costOf(bet, { buy: i + 1 });
      if (mode === 'real' && !acct()) { location.hash = '#/auth'; return; }
      if (await confirmBox(x.name, `${def.buySpin ? `Play the next spin with ${x.name.toLowerCase()}` : `Start ${x.name.toLowerCase()} now`} for ${st.fmt(cost)} (${x.cost}× your stake of ${st.fmt(bet)})?`, 'Buy') && alive && !busy) { sfx.bonus(); doSpin({ buy: i + 1 }); } };
    if (list.length === 1) return go(0);
    modal(def.buySpin ? 'Buy a Crown spin' : 'Buy Feature', `<p class="vgp-note">Stake ${st.fmt(bet)}. You confirm the price on the next screen.</p>${optCards(list, null, x => st.fmt(st.round2(x.cost * bet)))}`, (b, close) => b.addEventListener('click', e => { const o = e.target.closest('[data-opt]'); if (o) { close(); go(+o.dataset.opt); } }), null, { vgp: true, center: true, cls: 'optbox pinkb' });
  }
  function wayMenu() {
    if (busy || auto > 0) return;
    modal('Special Bets', `<p class="vgp-note">Every spin costs the price shown until you change it back. Prizes count from your stake of ${st.fmt(bet)}.</p>${optCards(def.bets.map(x => ({ ...x, note: NOTES[x.id] || '' })), wayOf(), x => st.fmt(st.round2(x.cost * bet)) + ' / spin')}`, (b, close) => b.addEventListener('click', e => { const o = e.target.closest('[data-opt]'); if (!o) return; set.ways = { ...(set.ways || {}), [g.id]: +o.dataset.opt }; st.save(); sfx.click(); close(); render(); }), null, { vgp: true, center: true, cls: 'optbox cyanb' });
  }
  root.addEventListener('click', e => { const t = e.target; if (t.closest('[data-buyf]')) { sfx.click(); buyMenu(); } else if (t.closest('[data-ways]')) { sfx.click(); wayMenu(); } else if (t.closest('[data-hist]')) { sfx.click(); const h = hist(); modal('Last results', h.length ? `<ul class="gxh all">${h.map(histRow).join('')}</ul>` : '<p class="vgp-note">Play a round and its result appears here.</p>', null, null, { vgp: true, center: true, cls: 'optbox violetb' }); } });
  { const qr = q('[data-qbets]'); qr.addEventListener('scroll', () => stakeEdges(qr), { passive: true }); }   // r36.3 edge hints
  root.addEventListener('click', e => {
    const b = e.target.closest('[data-pair]'); if (!b || busy) return;
    set.neonPair = { ...(set.neonPair || {}), [g.id]: +b.dataset.pair }; st.save(); sfx.click?.(); render();
  });

  // ---------- open bonus: chest pick / vault (the player chooses; the server already fixed the outcome) ----------
  let chooser = null;
  function askChoice(round, stake, k) {
    return new Promise(resolve => {
      if (round.pending.kind === 'freechoice') {   // r36.98: three cards on the picture of the free spins
        root.style.setProperty('--fsc', `url(${reg.freeScene})`); q('[data-msg]').textContent = 'CHOOSE YOUR FREE SPINS'; const s0 = round.steps[0], [r0, y0] = s0.triggerCells[0];
        const o = sceneChoice({ img: reg.freeScene, sym: symSrc(s0.grid[r0][y0]), count: Math.min(5, round.pending.count), options: round.pending.options, still: reduced() }); chooser = o; root.append(o);
        o.querySelectorAll('[data-choose]').forEach(b => b.onclick = () => { sfx.click(); o.querySelectorAll('button').forEach(x => { x.disabled = true; }); b.classList.add('chosen'); resolve(+b.dataset.choose); }); return;
      }
      if (!chooser) { chooser = document.createElement('div'); chooser.className = 'pickboard'; q('[data-reels]').append(chooser); }
      const pd = round.pending;
      if (pd.kind === 'chests') {
        q('[data-msg]').textContent = 'PICK ONE CHEST';
        chooser.innerHTML = `<p>Each chest already holds an award. Open one:</p><div class="chests">${[0, 1, 2].map(i => `<button class="chest" data-choose="${i}" aria-label="Open chest ${i + 1}"><img src="${symSrc('v-chest')}" alt=""><span>CHEST ${i + 1}</span></button>`).join('')}</div>`;
      } else {
        const opened = pd.revealed || {};
        q('[data-msg]').textContent = Object.keys(opened).length ? 'OPEN ANOTHER TOKEN' : 'OPEN A TOKEN';
        chooser.innerHTML = `<p>Open tokens until two seals match. Pairs pay: ${Object.entries(def.pairPays).map(([c, m]) => `${symName(c).replace(' Seal', '')} ${st.fmt(Math.round(stake * m * k * 100) / 100)}`).join(' · ')}</p><div class="vault">${Array.from({ length: 9 }, (_, i) => opened[i] ? `<span class="tok open"><img src="${symSrc(opened[i])}" alt="${symName(opened[i])}"></span>` : `<button class="tok" data-choose="${i}" aria-label="Open token ${i + 1}"><img src="${symSrc('key')}" alt=""></button>`).join('')}</div>`;
      }
      chooser.querySelectorAll('[data-choose]').forEach(b => b.onclick = () => { chooser.querySelectorAll('button').forEach(x => x.disabled = true); b.classList.add('chosen'); resolve(+b.dataset.choose); });
    });
  }
  async function showChoice(stp, stake, k) {
    if (stp.type === 'pick') {
      const bs = chooser.querySelectorAll('.chest');
      bs.forEach((b, i) => { b.classList.add('open'); b.querySelector('span').textContent = st.fmt(Math.round(stake * stp.awards[i] * k * 100) / 100); if (i === stp.chosen) b.classList.add('chosen'); else b.classList.add('other'); });
      q('[data-msg]').textContent = `CHEST ${stp.chosen + 1} · ${st.fmt(stp.total)}`; sfx.jackpot(); await wait(2200);
    } else if (stp.type === 'reveal') {
      const t = chooser.querySelectorAll('.vault > *')[stp.at];
      if (t) { t.outerHTML = `<span class="tok open pop"><img src="${symSrc(stp.color)}" alt=""></span>`; }
      sfx.coin(); await wait(500);
      if (stp.wins.length) {
        const all = chooser.querySelectorAll('.vault > *');
        stp.wins[0].cells.forEach(i => all[i]?.classList.add('pair'));
        (stp.board || []).forEach((c, i) => { if (!stp.revealed[i] && all[i]) all[i].outerHTML = `<span class="tok open ghost"><img src="${symSrc(c)}" alt=""></span>`; });
        q('[data-msg]').textContent = `${symName(stp.color).toUpperCase()} PAIR · ${st.fmt(stp.total)}`; sfx.jackpot(); await wait(2400);
      }
    }
  }
  // Runs (or resumes) an open bonus until it is settled. Returns the finished round, or null if left/failed.
  async function runPending(round, stake) {
    const k = round.k ?? kOf(def) * (g.payout ?? 100) / 100;
    while (round && round.done === false && alive) {
      const choice = await askChoice(round, stake, k);
      if (!alive) return null;
      let next;
      if (mode === 'demo') {
        const p = S.guest.pending?.[g.id]; if (!p) return null;
        next = resolveRound(g.id, p.round, choice, { k });
        if (next.done) { delete S.guest.pending[g.id]; S.guest.demo = st.round2(S.guest.demo + next.total); } else p.round = next;
        st.save();
      } else {
        try {
          const x = await st.api('choose', { game: g.id, choice, at: round.steps.length }, { timeout: 15000 });
          if (x.missing) { toast('This bonus was already settled. Check your game history.'); return null; }
          next = x.round;
        } catch (e) {
          toast(e.status ? e.message : 'Connection problem. Your bonus is saved; open this game again to continue.', 'red');
          chooser?.remove(); chooser = null; return null;
        }
      }
      if (def.choiceFree) { const o = chooser; chooser = null; await wait(350); root.classList.add('freeplay'); o?.classList.add('out'); setTimeout(() => o?.remove(), 380); await present({ ...next, k, steps: next.steps.slice(round.steps.length) }, stake, st.round2(round.steps.reduce((t, x) => t + x.total, 0))); if (!alive) return null; }
      else for (const stp of next.steps.slice(round.steps.length)) await showChoice(stp, stake, k);
      round = next;
    }
    chooser?.remove(); chooser = null;
    return round;
  }

  // ---------- multi-step rounds (v2) ----------
  const overlay = (cells, cls) => cells.map(([r, row]) => {
    const reel = q(`[data-strip="${r}"]`).parentElement, box = q('[data-reels]'), a = reel.getBoundingClientRect(), b = box.getBoundingClientRect();
    const d = document.createElement('div'); d.className = 'heldcell ' + cls;
    d.style.cssText = `left:${a.left - b.left}px;top:${a.top - b.top + row * a.height / ROWS}px;width:${a.width}px;height:${a.height / ROWS}px`;
    d.innerHTML = `<img src="${symSrc(grid[r]?.[row] || 'cherry')}" alt="">`;
    box.append(d); return d;
  });
  // r36.17 Burning Hot Vegas: the Clover bursts into a ring of fire and the fire jumps to the other cells of its reel,
  // one after the other, each turning into a Clover on a burning background (original Canva art and sounds)
  async function fireExpand(reelsList, raw, sym) {
    for (const r of reelsList) {
      const col = raw?.[r] || [], start = Math.max(0, col.indexOf(sym)), order = [0, 1, 2].sort((a, b) => Math.abs(a - start) - Math.abs(b - start) || a - b);
      const reel = q(`[data-strip="${r}"]`).parentElement; reel.classList.add('exp', 'fire');
      sfx.fireIgnite();
      for (let k = 0; k < order.length; k++) {
        const row = order[k], c = cellEl(r, row);
        const ring = overlay([[r, row]], 'fring')[0]; ring.innerHTML = '<i></i>';
        if (k) sfx.fireRing(k);
        await wait(reduced() ? 60 : 300); if (!alive) return;
        c.dataset.s = sym; c.firstChild.src = symSrc(sym); c.classList.add('burn', 'lit');
        await wait(reduced() ? 40 : 200); ring.remove();
      }
      [...reel.firstElementChild.children].forEach(c => { c.dataset.s = sym; c.firstChild.src = symSrc(sym); c.classList.add('burn'); });
      sfx.fireBoom();
      await wait(reduced() ? 80 : 320);
    }
  }
  async function expand(reelsList, sym = def.wild, raw) {
    if (g.fx === 'fire' || g.fx === 'crownfire') return fireExpand(reelsList, raw, sym);   // r36.26 crownfire: only the filling Crowns burn
    for (const r of reelsList) {
      [...q(`[data-strip="${r}"]`).children].forEach(c => { c.dataset.s = sym; c.firstChild.src = symSrc(sym); });
      q(`[data-strip="${r}"]`).parentElement.classList.add('exp'); sfx.coin();
      await wait(420);
    }
  }
  // r36.90 pack 3: symbols that change after the reels stop (Gold Nails forge, Ruby Shields open)
  // r37.06 symbols that move over the board, from one place to another ([reel, row] each): copies travel above the reels
  async function slide(moves, ms, bow = 0) {
    const R = q('[data-reels]'), b = R.getBoundingClientRect(), L = document.createElement('div'); L.className = 'slidel'; L.setAttribute('aria-hidden', 'true');
    const all = moves.map(([f, t]) => { const e = cellEl(...f), i = e.querySelector('img'), o = i.getBoundingClientRect(), p = cellEl(...t).getBoundingClientRect(), a = e.getBoundingClientRect(), c = document.createElement('img'), dx = p.left - a.left, dy = p.top - a.top; c.src = i.src; c.style.cssText = `left:${o.left - b.left}px;top:${o.top - b.top}px;width:${o.width}px;height:${o.height}px`; L.append(c); return { e, c, dx, dy }; });
    R.append(L); all.forEach(x => x.e.classList.add('broke'));
    await Promise.all(all.map(({ c, dx, dy }) => c.animate([{ transform: 'none' }, { transform: `translate(${dx / 2}px,${dy / 2 - bow}px)`, offset: .5 }, { transform: `translate(${dx}px,${dy}px)` }], { duration: ms, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'forwards' }).finished.catch(() => {})));
    return () => { L.remove(); $$('.sym.broke', root).forEach(e => e.classList.remove('broke')); };
  }
  const RING8 = [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2], [1, 2], [0, 2], [0, 1]];
  async function morph(stp) {
    q('[data-msg]').textContent = stp.morphMsg || ''; const fast = set.speed === 3, els = stp.morph.map(([r, row, s]) => [cellEl(r, row), s]).filter(x => x[0]);
    els.forEach(([e]) => e.classList.add('morph')); sfx.morph(); await wait(fast ? 160 : 340); if (!alive) return;
    els.forEach(([e, s]) => { e.dataset.s = s; e.firstChild.src = symSrc(s); }); await wait(fast ? 200 : 460); els.forEach(([e]) => e.classList.remove('morph')); grid = stp.view;
  }
  // r36.90 Vegas Ember Codex: one symbol over reels 2 to 4. While they turn it is a strip of big pictures, then the real one lands
  const giantBox = G => { q('.giant')?.remove(); const box = q('[data-reels]').getBoundingClientRect(), a = q(`[data-strip="${G.reel}"]`).parentElement.getBoundingClientRect(), b = q(`[data-strip="${G.reel + G.size - 1}"]`).parentElement.getBoundingClientRect(), d = document.createElement('div'); d.className = 'giant';
    d.style.cssText = `left:${(a.left - box.left) / box.width * 100}%;width:${(b.right - a.left) / box.width * 100}%;top:${(a.top - box.top) / box.height * 100}%;height:${a.height / box.height * 100}%`; for (let r = G.reel; r < G.reel + G.size; r++) q(`[data-strip="${r}"]`).parentElement.classList.add('under'); q('[data-reels]').append(d); return d; };
  // r36.91 Vegas Sapphire Noon: a golden band around the reels that stop on the same symbols
  const twinBox = T => { q('.twinbox')?.remove(); const box = q('[data-reels]').getBoundingClientRect(), a = q(`[data-strip="${T.reel}"]`).parentElement.getBoundingClientRect(), b = q(`[data-strip="${T.reel + T.size - 1}"]`).parentElement.getBoundingClientRect(), d = document.createElement('div'); d.className = 'twinbox'; d.style.cssText = `left:${(a.left - box.left) / box.width * 100}%;width:${(b.right - a.left) / box.width * 100}%;top:0;height:100%`; q('[data-reels]').append(d); };
  // r37.05 Vegas Giant Harvest 40: one picture over the 2 x 2 places of a giant fruit
  const giantFruits = list => { const R = q('[data-reels]'), box = R.getBoundingClientRect(); for (const G of list) { const cells = [0, 1].flatMap(r => [0, 1].map(y => cellEl(G.reel + r, G.row + y))), a = cells[0].getBoundingClientRect(), b = cells[3].getBoundingClientRect(), d = document.createElement('div'); d.className = 'gfruit'; d.cells = cells; cells.forEach(c => c.classList.add('undr'));
    d.style.cssText = `left:${(a.left - box.left) / box.width * 100}%;width:${(b.right - a.left) / box.width * 100}%;top:${(a.top - box.top) / box.height * 100}%;height:${(b.bottom - a.top) / box.height * 100}%`; d.innerHTML = `<img src="${symSrc(G.sym)}" alt="${esc(symName(G.sym))}">`; R.append(d); } sfx.giant(); };
  const giantSpin = G => { const d = giantBox(G), pool = Object.keys(def.symbols).filter(s => !def.scatters.some(x => x.sym === s)).sort(() => Math.random() - .5).slice(0, 3); d.classList.add('spin'); d.innerHTML = `<div>${[...pool, pool[0]].map(s => `<img src="${symSrc(s)}" alt="">`).join('')}</div>`; };
  const giantLand = G => { const d = q('.giant') || giantBox(G); d.classList.remove('spin'); d.classList.add('land'); d.innerHTML = `<img src="${symSrc(G.sym)}" alt="${esc(symName(G.sym))}">`; sfx.giant(); };
  // value labels on cells (value bells in the base game)
  const meterPill = m => { const f = q('[data-fsbar]'); f.hidden = false; f.className = 'fsbar meterpill'; f.textContent = `METER x${m}`; void f.offsetWidth; f.classList.add('bump'); };
  const valueLabels = (values, stake, k, orb) => Object.entries(values || {}).map(([kk, v]) => {
    const [r, row] = kk.split(',').map(Number), d = overlay([[r, row]], 'vlabel')[0];
    d.style.fontSize = Math.max(10, Math.min(18, parseFloat(d.style.width) * .19)).toFixed(1) + 'px';
    if (orb) { d.classList.add('orbx'); d.innerHTML = def.orbArt ? `<img src="${symSrc(def.orbArt(v))}" alt=""><b>x${v}</b>` : `<b>x${v}</b>`; if (def.orbArt) d.classList.add('orbf'); } else d.innerHTML = `<b>${st.fmt(Math.round(v * stake * k * 100) / 100)}</b>`; return d;
  });
  // r37.02 Vegas Gem Quake: the marked places and their multipliers lie over the board
  function paintSpots(map) {
    const box = q('[data-reels]'); let L = box.querySelector('.spots'); if (!map) return L?.remove(); if (!L) { L = document.createElement('div'); L.className = 'spots'; L.setAttribute('aria-hidden', 'true'); box.append(L); }
    const a = q('[data-strip="0"]').parentElement.getBoundingClientRect(), z = q(`[data-strip="${COLS - 1}"]`).parentElement.getBoundingClientRect(), b = box.getBoundingClientRect(); L.style.cssText = `left:${a.left - b.left}px;top:${a.top - b.top}px;width:${z.right - a.left}px;height:${a.height}px`;
    const old = {}; L.querySelectorAll('i').forEach(e => { old[e.dataset.k] = e.dataset.v; });
    L.innerHTML = Object.entries(map).map(([c, v]) => { const [r, y] = c.split(',').map(Number); return `<i data-k="${c}" data-v="${v}" class="${v > 1 ? 'm' + Math.min(4, Math.ceil(Math.log2(v) / 2)) : ''}${+old[c] !== v ? ' up' : ''}" style="left:${r / COLS * 100}%;top:${y / ROWS * 100}%;width:${100 / COLS}%;height:${100 / ROWS}%">${v > 1 ? `<b>x${v}</b>` : ''}</i>`; }).join('');
  }
  // Hold & Respin board drawn over the reels
  let board = null;
  // r36.79 (def.holdOnReels, Vegas Golden Bells 40): the bonus is played on the reels: locked Bells stay with their prizes
  // (gold with an amount, purple with a jackpot), the reels spin again behind them on every respin
  // (only a picture: the server decides where Bells land), and a band under the reels counts the spins left
  const fillSyms = () => (def?.symbols ? Object.keys(def.symbols) : []).filter(x => ![tokenOf(), def?.wild, 'star', 'dollar', def?.tokenJp].includes(x));
  const tokenOf = () => def?.token || 'gbell';
  function lockBell(kk, stp, stake, k, tokenSym, pop) {
    if (board.querySelector(`[data-k="${kk}"]`)) return;
    const [r, row] = kk.split(',').map(Number), kind = stp.kinds?.[kk] || '', jp = kind.startsWith('jp:'), d = document.createElement('div');
    d.className = `hb on ${bellCls(kind)}${pop ? ' pop' : ''}`; d.dataset.k = kk; d.style.gridColumn = r + 1; d.style.gridRow = row + 1;
    d.innerHTML = `<img src="${symSrc(jp && def.tokenJp ? def.tokenJp : tokenSym)}" alt="">${kind === 'collect' ? '<i class="hbc">COLLECT</i>' : ''}<b>${bellTag(stp.board[kk], kind, stake, k)}</b>`;
    board.append(d);
    if (kind === 'collect' && pop) { board.querySelectorAll('.k-cash').forEach(e => { e.classList.remove('given'); void e.offsetWidth; e.classList.add('given'); }); sfx.collectAll(); }
  }
  // the band on the frame under the reels: spins left (outside the reel window, so it covers no Bell)
  function spinsBand(left, bump) {
    const mach = q('.machine'); let band = mach.querySelector('.hbleft');
    if (left == null) { band?.remove(); return; }
    if (!band) { band = document.createElement('div'); band.className = 'hbleft'; mach.append(band); }
    band.textContent = left ? `${left} ${left === 1 ? 'SPIN' : 'SPINS'} REMAINING` : 'LAST SPIN';
    if (bump) { band.classList.remove('bump'); void band.offsetWidth; band.classList.add('bump'); }
  }
  // r36.84 one respin: the count goes down by one, every reel that still has a free place spins behind the locked Bells and
  // stops from left to right; a Bell locks where its reel stops; any new Bell puts the count back to 3 (decided by the server)
  async function holdRespin(stp, leftBefore, stake, k, tokenSym) {
    const fresh = new Set((stp.fresh || []).map(c => c.join())), locked = new Set(Object.keys(stp.board).filter(kk => !fresh.has(kk)));
    const fill = fillSyms(), pick = () => fill[Math.floor(Math.random() * fill.length)];
    const next = Array.from({ length: COLS }, (_, r) => Array.from({ length: ROWS }, (_, row) => { const kk = r + ',' + row; return !fresh.has(kk) ? pick() : String(stp.kinds?.[kk]).startsWith('jp:') && def.tokenJp ? def.tokenJp : tokenSym; }));
    const held = next.map((_, r) => r).filter(r => next[r].every((_, row) => locked.has(r + ',' + row)));
    spinsBand(Math.max(0, leftBefore - 1)); q('[data-msg]').textContent = `RESPINS LEFT ${Math.max(0, leftBefore - 1)}`;
    holdStop = r => { let hit = false; fresh.forEach(kk => { if (+kk.split(',')[0] === r && board) { lockBell(kk, stp, stake, k, tokenSym, true); hit = true; } }); if (hit) { const n = board.querySelectorAll('.hb.on').length; holdMusic.level(n); sfx.bellLock(n); } };
    ctl.start(1, held); sfx.spin();
    try { await ctl.land(next); } finally { holdStop = null; }
    if (!alive) return;
    if (fresh.size) { await wait(350); if (!alive) return; spinsBand(stp.left, true); q('[data-msg]').textContent = `RESPINS LEFT ${stp.left}`; }
    await wait(fresh.size ? 750 : 450);
  }
  function holdBoard(stp, stake, k, tokenSym) {
    if (!board) { board = document.createElement('div'); board.className = 'holdboard' + (def?.holdOnReels ? ' onreels' : ''); q('[data-reels]').append(board); if (def?.holdOnReels) q('[data-reels]').classList.add('hbon'); }
    if (def?.holdOnReels) {   // r36.84: only the locked Bells are drawn here; behind them the real reels keep spinning
      board.style.gridTemplateRows = `repeat(${ROWS},1fr)`; board.style.gridTemplateColumns = `repeat(${COLS},1fr)`;
      for (const kk of Object.keys(stp.board)) lockBell(kk, stp, stake, k, tokenSym);
      spinsBand(stp.done ? null : stp.left);
      return;
    }
    const fresh = new Set((stp.fresh || []).map(c => c.join())), lost = new Set((stp.lost || []).map(c => c.join()));
    let html = '';
    board.style.gridTemplateRows = `repeat(${ROWS},1fr)`; board.style.gridTemplateColumns = `repeat(${COLS},1fr)`;   // r36.78: 5x4 boards too
    for (let row = 0; row < ROWS; row++) for (let r = 0; r < COLS; r++) {
      const kk = r + ',' + row, v = stp.board[kk];
      const kind = stp.kinds?.[kk] || '', tag = kind === 'mult' ? `x${v}` : kind.startsWith('jp:') ? kind.slice(3) : st.fmt(Math.round(v * stake * k * 100) / 100);
      html += v != null ? `<div class="hb on ${kind ? 'k-' + kind.split(':')[0] : ''} ${fresh.has(kk) ? 'pop' : ''} ${stp.start && stp.start.join() === kk ? 'start' : ''}" style="grid-column:${r + 1};grid-row:${row + 1}"><img src="${symSrc(tokenSym)}" alt=""><b>${tag}</b></div>`
        : lost.has(kk) ? `<div class="hb lost" style="grid-column:${r + 1};grid-row:${row + 1}"><img src="${symSrc(tokenSym)}" alt=""></div>` : `<div class="hb empty" style="grid-column:${r + 1};grid-row:${row + 1}"></div>`;
    }
    if (stp.start) {   // connection lines between orthogonal neighbours in the clover group
      let lines = '';
      for (const kk of Object.keys(stp.board)) { const [r, row] = kk.split(',').map(Number); for (const [dx, dy] of [[1, 0], [0, 1]]) if (stp.board[(r + dx) + ',' + (row + dy)] != null) lines += `<line x1="${r * 20 + 10}" y1="${row * 33.3 + 16.6}" x2="${(r + dx) * 20 + 10}" y2="${(row + dy) * 33.3 + 16.6}"/>`; }
      html += `<svg class="hblinks" viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>`;
    }
    board.innerHTML = html;
  }
  // r36.81 Vegas Golden Bells 40: what a Bell shows (amount, jackpot level or BOOST) and its colour class
  const artDir = `/assets/slots/${g.art || g.id}/`;
  const bellTag = (v, kind, stake, k) => kind === 'mult' ? `BOOST x${v}` : kind === 'extra' ? '+1 SPIN' : String(kind || '').startsWith('jp:') ? kind.slice(3) : st.fmt(Math.round(v * stake * k * 100) / 100);
  const bellCls = kind => kind === 'mult' ? 'k-boost' : kind === 'collect' ? 'k-collect' : kind === 'extra' ? 'k-extra' : String(kind || '').startsWith('jp:') ? 'k-jp k-' + kind.slice(3).toLowerCase() : 'k-cash';
  // r36.83: the labels sit in the reel cells, and the cells travel with the strip when the reels spin, so every
  // label (and a jackpot Bell's picture) is taken off before the reels move; otherwise fruits showed amounts
  function clearBells() {
    const R = q('[data-reels]'); if (!R) return;
    R.querySelectorAll('.bellv').forEach(e => e.remove());
    R.querySelectorAll('.bellc').forEach(c => { c.classList.remove('bellc', 'k-cash', 'k-jp', 'k-mini', 'k-minor', 'k-major', 'k-grand', 'k-boost'); const im = c.querySelector('img'); if (im && c.dataset.bsrc) { im.src = c.dataset.bsrc; delete c.dataset.bsrc; } });
  }
  { const st0 = ctl.start.bind(ctl); ctl.start = (...a) => { clearBells(); return st0(...a); }; }
  function bellLabels(stp, stake, k) {   // every Bell that lands shows its prize on the reels (as it will start the bonus)
    clearBells();
    for (const [kk, v] of Object.entries(stp.bells || {})) {
      const [r, row] = kk.split(',').map(Number), c = cellEl(r, row); if (!c) continue;
      const jp = typeof v === 'string', kind = jp ? v : 'cash';
      if (jp && def.tokenJp) { const im = c.querySelector('img'); if (im) { c.dataset.bsrc = im.getAttribute('src'); im.src = symSrc(def.tokenJp); } }
      if (!c.querySelector('img')?.getAttribute('src')?.includes(def.token)) continue;   // only a Bell carries a label
      c.classList.add('bellc', ...bellCls(kind).split(' '));
      const b = document.createElement('b'); b.className = 'bellv'; b.textContent = bellTag(jp ? 0 : v, kind, stake, k); c.append(b);
    }
  }
  // r36.81: 5 or more Bells: golden Bells rain over the reels before the bonus banner
  async function bellRain() {
    const o = document.createElement('div'); o.className = 'bellrain'; const n = reduced() ? 0 : 30;
    o.innerHTML = Array.from({ length: n }, () => `<img src="${symSrc(tokenOf())}" alt="" style="left:${(Math.random() * 92).toFixed(1)}%;animation-delay:${(Math.random() * .9).toFixed(2)}s;animation-duration:${(1.1 + Math.random() * .8).toFixed(2)}s;width:${(10 + Math.random() * 9).toFixed(1)}%">`).join('');
    q('[data-reels]').append(o); sfx.bonus();
    await wait(set.speed === 3 ? 700 : 1900); o.remove();
  }
  // r36.97: every bonus opens with a full-screen scene (letters and picture from Canva) and closes with one that counts up its
  // total; its picture stays behind the reels in between. START, the 30 seconds and the prizes are as before.
  const bonusImg = title => winArt(BONUS_BG[title]);
  async function bonusStart(title, { sym, cells = 1, note = '', skip = false } = {}) {
    const img = bonusImg(title); root.style.setProperty('--fsc', img ? `url(${img})` : 'var(--tbgimg)');
    if (skip) { root.classList.add('freeplay'); return; }
    const o = sceneBonus({ title, img, sym, cells, note, still: reduced() }); root.append(o);
    await startGate(o.querySelector('.sg-card')); root.classList.add('freeplay'); o.classList.add('out'); setTimeout(() => o.remove(), 380); await wait(200);
  }
  const countUp = (el, amount, T) => { const t0 = performance.now(); if (reduced()) return gold(el, st.fmt(amount)); gold(el, st.fmt(0)); (function up(t) { const p = Math.min(1, Math.max(0, (t - t0) / T)); gold(el, st.fmt(p === 1 ? amount : Math.round(amount * (1 - (1 - p) ** 2) * 100) / 100)); if (p < 1 && el.isConnected) requestAnimationFrame(up); })(t0); };
  async function bonusTotal(title, amount, { top = '', foot = '' } = {}) {
    const o = sceneTotal({ img: bonusImg(title), top, foot, still: reduced() }), fast = set.speed === 3; root.append(o); countUp(o.querySelector('.fsc-n'), amount, fast ? 500 : 1200); sfx.win(true);
    await new Promise(r => { o.onclick = r; setTimeout(r, fast ? 1400 : 2900); }); o.classList.add('out'); setTimeout(() => o.remove(), 380);
  }
  const holdTitle = () => def?.holdOnReels ? def.bonusName || 'BELL BONUS' : 'HOLD & RESPIN';
  const holdNote = () => { if (def.bonusNote) return def.bonusNote; const one = (def.bonusOne || 'Bell').toUpperCase(), sub = def.bonusSub || '3 RESPINS'; return `${sub}\nA NEW ${one} BRINGS ALL ${parseInt(sub, 10) || 3} BACK`; };
  // r36.87: a bonus does not run off by itself: it waits for START (the button here or the big spin button) and starts alone
  // only after 30 seconds. The win is already stored by the server, so waiting or leaving loses nothing.
  // Automated checks and replays go on after a moment; tests of this screen set window.__vgGate.
  async function startGate(o, label = 'START') {
    if (replaying || (navigator.webdriver && !window.__vgGate)) return wait(set.speed === 3 ? 900 : 1500);
    const b = document.createElement('div'); b.className = 'sgate'; b.innerHTML = `<button class="btn btn-gold" data-sgo>${label}</button><small data-sgt></small>`; o.append(b); o.classList.add('gated');
    // the scene covers the big Spin button: a tap on its place starts the bonus too, as it always did
    o.closest('.fscene')?.addEventListener('click', e => { const z = q('[data-spin]').getBoundingClientRect(); if (e.clientX >= z.left && e.clientX <= z.right && e.clientY >= z.top && e.clientY <= z.bottom) gateGo?.(); });
    root.classList.add('waitstart'); q('[data-msg]').textContent = 'PRESS START';
    await new Promise(r => { const end = Date.now() + (window.__vgGate > 1 ? window.__vgGate : 30000); const iv = setInterval(tick, 250);
      const fin = () => { clearInterval(iv); gateGo = null; r(); };
      function tick() { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); b.querySelector('[data-sgt]').textContent = s <= 20 ? `Starts by itself in ${s} s` : ''; if (!alive || s <= 0) fin(); }
      gateGo = () => { sfx.click(); fin(); }; b.querySelector('[data-sgo]').onclick = e => { e.stopPropagation(); gateGo?.(); }; tick(); });
    b.remove(); o.classList.remove('gated'); root.classList.remove('waitstart');
  }
  // the same START for the other bonuses (free spins, hold and respin): a small card over the reels
  async function freeGate(title, sub = '') {
    if (navigator.webdriver && !window.__vgGate) return;   // older automated checks: as before
    const o = document.createElement('div'); o.className = 'bbintro plain'; o.innerHTML = `<div class="sg-card"><b>${esc(title)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</div>`; q('[data-reels]').append(o);
    await startGate(o.firstElementChild); o.remove();
  }
  // r36.95 free spins: a full-screen scene, its picture behind the reels until the last spin, then a card with the total
  async function freeStart(stp, spins) {
    const cells = stp.triggerCells || [], [r0, y0] = cells[0] || [], sym = r0 == null ? null : stp.grid[r0][y0]; if (!sym || !symSrc(sym)) return freeGate(`${spins} FREE SPINS`);
    if (reg.freeScene) root.style.setProperty('--fsc', `url(${reg.freeScene})`);
    if (!(navigator.webdriver && !window.__vgGate)) {
      const by = def?.freeBy || def?.fsx?.spinsBy, o = sceneIntro({ id: g.id, img: reg.freeScene, sym: symSrc(sym), cells: cells.length, spins, by, still: reduced() }); gold(o.querySelector('.fsc-n'), spins); root.append(o);
      await startGate(o.querySelector('.sg-card')); root.classList.add('freeplay'); o.classList.add('out'); setTimeout(() => o.remove(), 380);
    } else root.classList.add('freeplay');
  }
  async function freeEnd(steps, stake) {
    const f = steps.filter(s => s.type === 'feature'), amount = Math.round(steps.slice(steps.indexOf(f[0])).reduce((t, s) => t + (s.total || 0), 0) * 100) / 100;   // r37.07: with the falls, thefts and multipliers after each free spin

    if (alive && amount > 0 && !(navigator.webdriver && !window.__vgGate) && !isBigWin(steps.reduce((t, s) => t + (s.total || 0), 0), stake)) {   // a big win has its own screen
      const o = sceneEnd({ img: reg.freeScene, spins: f[f.length - 1].of || f.length, amount: st.fmt(amount) }), n = o.querySelector('.fsc-n'), t0 = performance.now(), T = reduced() ? 1 : set.speed === 3 ? 450 : 900; root.append(o); sfx.win(true);
      (function up(t) { const p = Math.min(1, Math.max(0, (t - t0) / T)); gold(n, st.fmt(Math.round(amount * p * 100) / 100)); if (p < 1 && o.isConnected) requestAnimationFrame(up); })(reduced() ? t0 + 1 : t0);
      await new Promise(r => { o.onclick = r; setTimeout(r, set.speed === 3 ? 1300 : 2400); }); o.classList.add('out'); setTimeout(() => o.remove(), 380);
    }
    root.classList.remove('freeplay');
  }
  const coinShower = (amount, stp) => bonusTotal(holdTitle(), amount, { top: stp.full ? `FULL BOARD x${stp.fullMult || 1}` : '', foot: stp.pools?.length ? `+ ${stp.pools.map(l => l.toUpperCase()).join(' + ')} JACKPOT` : '' });
  // r36.8 Golden Book: the book opens, its pages flip through the symbols and stop on the special expanding symbol
  // (decided by the server/rules before; this only shows it). Art: assets/games/bonus/gb-book-*.webp (original, Canva).
  async function bookReveal(sym, spins) {
    const fast = set.speed === 3, syms = def.bookReveal.syms, img = s => `<img src="${symSrc(s)}" alt="">`;
    clearInterval(cycleTimer); clearLines();   // the trigger's line wins stop cycling under the book
    const d = document.createElement('div'); d.className = 'bookreveal'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', `Special symbol: ${symName(sym)}`);
    d.innerHTML = `<div class="br-stage closed"><img class="br-open" src="/assets/games/bonus/gb-book-open.webp" alt="">
      <div class="br-left"><small>FREE SPINS</small><b>${spins || ''}</b><span class="br-name" hidden></span></div>
      <div class="br-right"><span class="br-sym"></span></div>
      <div class="br-leaf"><img src="/assets/games/bonus/gb-book-leaf.webp" alt=""><span class="br-sym"></span></div>
      <img class="br-cover" src="/assets/games/bonus/gb-book-cover.webp" alt=""></div>`;
    q('[data-reels]').append(d);
    const stage = d.querySelector('.br-stage'), right = d.querySelector('.br-right .br-sym'), leaf = d.querySelector('.br-leaf'), leafSym = leaf.querySelector('.br-sym');
    sfx.bonus(); await wait(fast ? 350 : 700); if (!alive) return d.remove();
    stage.classList.replace('closed', 'opening'); sfx.flip(); await wait(fast ? 450 : 800); if (!alive) return d.remove();
    stage.classList.add('open');
    // pages: each flip shows a new symbol under the leaf; the last one is the special symbol
    const n = fast ? 5 : 8; let prev = syms[Math.floor(Math.random() * syms.length)];
    for (let i = 0; i < n && alive; i++) {
      let next = i === n - 1 ? sym : syms[Math.floor(Math.random() * syms.length)];
      if (next === prev && i < n - 1) next = syms[(syms.indexOf(next) + 1) % syms.length];
      leafSym.innerHTML = i ? img(prev) : ''; right.innerHTML = img(next);
      const ms = fast ? 170 : 150 + Math.round(170 * (i / (n - 1)) ** 2);   // slows down towards the last page
      leaf.style.animationDuration = ms + 'ms'; leaf.classList.remove('flip'); void leaf.offsetWidth; leaf.classList.add('flip'); sfx.flip();
      await wait(ms + 30); prev = next;
    }
    if (!alive) return d.remove();
    leaf.hidden = true; d.querySelector('.br-right').classList.add('chosen');
    const nm = d.querySelector('.br-name'); nm.hidden = false; nm.innerHTML = `SPECIAL SYMBOL<br><b>${symName(sym)}</b><br>expands on every reel`;
    q('[data-msg]').textContent = `SPECIAL SYMBOL: ${symName(sym).toUpperCase()}`; sfx.bonus();
    await wait(fast ? 1000 : 1900);
    d.classList.add('out'); await wait(300); d.remove();
    specialBadge(sym);
  }
  // the special symbol stays shown on the reels during the free spins
  function specialBadge(sym) { q('.spbadge')?.remove(); if (!sym) return; const b = document.createElement('div'); b.className = 'spbadge'; b.innerHTML = `<img src="${symSrc(sym)}" alt=""><small>SPECIAL</small>`; b.setAttribute('aria-label', `Special symbol: ${symName(sym)}`); (q('.machine') || q('[data-reels]')).append(b); }
  async function revealPick(sym) {          // Desert Scroll: the chosen animal is shown before the free spins
    const d = document.createElement('div'); d.className = 'pickreveal';
    d.innerHTML = `<small>CHOSEN SYMBOL</small><img src="${symSrc(sym)}" alt=""><b>${symName(sym)}</b><small>expands during the free spins</small>`;
    q('[data-reels]').append(d); sfx.bonus(); await wait(set.speed === 3 ? 1200 : 2000); d.remove();
  }
  // r34 Bonus Wheel: the server already decided the segment; the wheel only shows it
  const spMod = () => import('./specials.js').then(m => (m.loadCss(), m));
  async function bonusWheel(w) {
    const n = w.segments.length, seg = 360 / n, d = document.createElement('div');
    d.className = 'bwheel' + (w.fw ? ' fw' : ''); d.setAttribute('role', 'img'); d.setAttribute('aria-label', 'Bonus Wheel');
    const cols = w.fw ? ['#8f0f24', '#d9a531', '#f3e2bd', '#5c0a18', '#c98a1c', '#fff3d6'] : ['#b91c1c', '#1d4ed8', '#15803d', '#a16207', '#7e22ce', '#0e7490'];
    const grad = w.segments.map((_, i) => `${cols[i % cols.length]} ${i * seg}deg ${(i + 1) * seg}deg`).join(',');
    d.innerHTML = `<div class="bw-card"><small>${w.fw ? 'FORTUNE WHEEL' : 'BONUS WHEEL'}</small><div class="bw-disc"><div class="bw-spin" style="background:conic-gradient(${grad})">${w.segments.map((m, i) => `<i style="transform:rotate(${(i + .5) * seg}deg)"><b>x${m}</b></i>`).join('')}</div><span class="bw-pin"></span></div><div class="bw-res" aria-live="polite">&nbsp;</div></div>`;
    q('[data-reels]').append(d);
    q('[data-msg]').textContent = w.fw ? 'FORTUNE WHEEL!' : 'BONUS WHEEL!'; sfx.bonus();
    const spin = d.querySelector('.bw-spin'), fast = set.speed === 3, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const target = 360 * (fast || calm ? 2 : 5) - (w.index + .5) * seg;
    spin.style.transition = calm ? 'none' : `transform ${fast ? 1.6 : 3.8}s cubic-bezier(.12,.7,.15,1)`;
    await wait(60); spin.style.transform = `rotate(${target}deg)`;
    await wait(calm ? 200 : fast ? 1700 : 3900);
    if (!alive) { d.remove(); return; }
    d.querySelector('.bw-res').textContent = `x${w.mult} · ${st.fmt(w.amount)}`; sfx.win(true, w.mult);
    await wait(fast ? 1100 : 1900); d.remove();
  }
  // r36.94 Vegas Lucky Dice 20: the server decided both dice; two cubes tumble and stop on those faces
  const PIPS = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }, FACE = { 1: [0, 0], 2: [0, -90], 3: [-90, 0], 4: [90, 0], 5: [0, 90], 6: [0, 180] };
  async function diceThrow(s) {
    const cube = `<div class="dc">${[1, 2, 3, 4, 5, 6].map(n => `<i class="df f${n}">${PIPS[n].map(p => `<b style="grid-area:${Math.ceil(p / 3)}/${(p - 1) % 3 + 1}"></b>`).join('')}</i>`).join('')}</div>`;
    const d = document.createElement('div'); d.className = 'dicebox'; d.setAttribute('role', 'img'); d.setAttribute('aria-label', `Dice: ${s.dice[0]} and ${s.dice[1]}`); d.innerHTML = `<div class="dc-row">${cube}${cube}</div><div class="dc-res" aria-live="polite">&nbsp;</div>`; q('[data-reels]').append(d);
    const fast = set.speed === 3, ms = reduced() ? 0 : fast ? 900 : 1700, C = [...d.querySelectorAll('.dc')]; q('[data-msg]').textContent = 'ROLLING…'; sfx.dice();
    C.forEach((c, i) => { c.style.transform = `translate(${i ? 60 : -60}%,-160%) rotateX(${i ? -300 : 260}deg) rotateY(${i ? 200 : -240}deg)`; }); await wait(60);
    C.forEach((c, i) => { const [x, y] = FACE[s.dice[i]]; c.style.transition = `transform ${ms + i * 160}ms cubic-bezier(.2,.75,.25,1)`; c.style.transform = `rotateX(${x + 360 * (i ? 2 : 3) - 14}deg) rotateY(${y + 360 * (i ? 3 : 2) + 16}deg)`; });
    await wait(ms + 260); if (!alive) return d.remove(); sfx.coin();
    d.querySelector('.dc-res').innerHTML = `${s.dice[0]} + ${s.dice[1]}${s.double ? ' · <em>DOUBLE x2</em>' : ''}${s.by > 1 ? ` · x${s.by}` : ''}<b>x${s.mult} = ${st.fmt(s.total)}</b>`; sfx.win(true, s.mult);
    await wait(fast ? 1200 : 2200); d.classList.add('out'); await wait(250); d.remove();
  }
  // r36.94: a short banner over the reels (FULL SCREEN x2)
  async function flash(t) { const d = document.createElement('div'); d.className = 'flashmsg'; d.innerHTML = `<b>${esc(t)}</b>`; q('[data-reels]').append(d); await wait(set.speed === 3 ? 700 : 1300); d.remove(); }
  function teaseOf(stp) {
    if (!def?.holdOnReels || set.speed === 3 || auto > 0 && set.speed === 2) return null;
    let n = 0; for (let r = 0; r < COLS - 1; r++) { n += stp.grid[r].filter(s => s === def.token).length; if (n >= (def.trigger || 5) - 1) return { from: r + 1, ms: set.speed === 2 ? 550 : 900 }; }
    return null;
  }
  // r36.87: the biggest win again, exactly as it came; no stake, no win, the balance does not move
  async function replay(best) {
    if (busy || !best?.round || feature()) return;
    busy = true; replaying = true; auto = 0; clearLines(); render(); const keep = grid, win0 = q('[data-win]').textContent, rb = document.createElement('div'); rb.className = 'rpl'; rb.textContent = `REPLAY · ${st.fmt(best.w)}`; q('.machine').append(rb);
    try { ctl.start(1); sfx.spin(); await wait(500); await present(structuredClone(best.round), best.b); if (alive) await wait(2200); }
    catch {} finally { holdMusic.stop(); rb.remove(); replaying = false; busy = false; }
    if (!alive) return; clearLines(); grid = keep; drawStatic(); q('[data-win]').textContent = win0; q('[data-msg]').textContent = 'PLACE YOUR STAKE'; setBal(balance()); render();
  }
  // new Orbs on this screen: the lord throws a bolt; in Vegas Bonanza the row shows what they add up to
  function orbsIn(stp, prev) { const n = Object.keys(stp.values || {}).length; if (n > Object.keys(prev?.values || {}).length) { cast(); sfx.coin(); } if (!def.persist) paintInf({ mult: Object.values(stp.values || {}).reduce((a, v) => a + v, 0) }); }
  async function present(round, stake, before = null) {   // before: the round goes on after a choice; what it has paid so far
    const k = round.k ?? kOf(def) * (g.payout ?? 100) / 100;
    lockb?.remove(); lockb = null; digb?.remove(); digb = null;
    let labels = [];
    const tokenSym = def?.token || (g.id === 'lucky-clover-link' ? 'clover-coin' : 'gbell');
    const pace = def?.orbArt ? [1100, 800, 420][(set.speed || 1) - 1] : 1200; let shownTotal = before || 0, spinWin = 0, flames = [], holdLeft = 0;
    const label = { respin: 'RESPIN', replay: 'FREE REPLAY' };
    if (before == null) { root.classList.remove('freeplay'); q('.spots')?.remove(); } if (def?.orbArt) paintInf({ mult: 0, left: 0, win: 0 }); if (isBigWin(round.total || 0, stake)) preload('big', 'bg-1', DIGITS, bigWinTier(round.total, stake).level > 1 ? ['mega', 'bg-2'] : []); if (reg.freeScene && round.steps.some(x => x.type === 'feature')) { new Image().src = reg.freeScene; preload('free', 'you', DIGITS); } { const t = round.steps.some(x => x.type === 'hold') ? holdTitle() : { dice: 'DICE THROW', wheel: 'FORTUNE WHEEL' }[round.steps.find(x => x.type === 'prize')?.kind]; if (t) preload([ART[t], BONUS_BG[t]].filter(Boolean), 'bonus', DIGITS); }   // r36.95: the scene is ready before the bonus
    for (let i = 0; i < round.steps.length && alive; i++) {
      const stp = round.steps[i];
      const roll = stp.type === 'tumble';   // r36.98: the numbers stay on the Orbs until they fall
      if (!roll) { labels.forEach(l => l.remove()); labels = []; if (def?.midnight && stp.type !== 'meter') clockPill(0); }
      if (def?.orbArt) spinWin = Math.round(((['tumble', 'meter'].includes(stp.type) ? spinWin : 0) + stp.total) * 100) / 100;
      if (stp.type === 'hold') {
        clearLines();
        if (board && def?.holdOnReels) { await holdRespin(stp, holdLeft, stake, k, tokenSym); holdLeft = stp.left; if (!alive) return; continue; }
        holdLeft = stp.left;
        if (!board) { q('[data-msg]').textContent = g.id === 'lucky-clover-link' ? 'CLOVER LINK!' : def?.holdOnReels ? (def.bonusName || 'BELL BONUS') + '!' : 'HOLD & RESPIN!'; sfx.bonus(); if (def?.holdOnReels) { await bellRain(); if (!alive) return; await bonusStart(holdTitle(), { sym: symSrc(tokenSym), cells: stp.fresh?.length || def.trigger || 5, note: holdNote() }); } else await bonusStart('HOLD & RESPIN', { sym: symSrc(tokenSym), cells: stp.fresh?.length || 5, note: `${stp.left || 3} RESPINS`, skip: navigator.webdriver && !window.__vgGate }); if (!alive) return; if (def?.holdOnReels) holdMusic.start((stp.fresh || []).length); }
        else { board.querySelectorAll('.hb.empty').forEach(e => e.classList.add('shuffle')); sfx.spin(); await wait(set.speed === 3 ? 250 : 550); }
        holdBoard(stp, stake, k, tokenSym);
        if (stp.fresh?.length) sfx.coin();
        q('[data-msg]').textContent = `RESPINS LEFT ${stp.left}`;
        await wait(stp.lost?.length ? 900 : 650);
        continue;
      }
      if (stp.type === 'collect') {
        holdMusic.stop();
        holdBoard({ ...stp, fresh: [], done: true }, stake, k, tokenSym);
        board.classList.add('done');
        if (stp.fullReels && def?.holdOnReels) {   // r36.98: a reel full of Coins pays twice
          q('[data-msg]').textContent = `FULL REEL x${stp.fullMult}!`; sfx.bonus();
          for (const kk of Object.keys(stp.board)) if (stp.fullReels.includes(+kk.split(',')[0])) { const c = board.querySelector(`[data-k="${kk}"]`); if (c) { c.querySelector('b').textContent = bellTag(stp.board[kk], 'cash', stake, k); c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); } }
          await wait(set.speed === 3 ? 500 : 1200); if (!alive) return;
        }
        shownTotal = Math.round((shownTotal + stp.total) * 100) / 100;
        if (def?.holdOnReels) await coinShower(stp.total, stp);
        q('[data-msg]').textContent = `${stp.full ? (stp.fullMult ? `FULL BOARD x${stp.fullMult}! ` : 'FULL BOARD! ') : ''}BONUS WIN ${st.fmt(stp.total)}${stp.pools?.length ? ' + ' + stp.pools.map(l => l.toUpperCase()).join(' + ') : ''}`; q('[data-win]').textContent = st.fmt(shownTotal);
        sfx.win(true); await wait(1800);
        board.remove(); board = null; root.classList.remove('freeplay'); q('[data-reels]').classList.remove('hbon'); q('.machine .hbleft')?.remove();
        if (def?.holdOnReels) { ctl.draw(grid); const base = round.steps.findLast ? round.steps.findLast(x => x.bells) : round.steps.find(x => x.bells); if (base) bellLabels(base, stake, k); }   // back to the screen that started the bonus
        continue;
      }
      if (stp.type === 'tumble') {
        // winners leave, the rest fall, new symbols drop in from the top; then this screen is paid
        // r37.04: the glowing copies are taken off first (they used to cover the break), the winners burst, the rest falls by its weight
        clearInterval(cycleTimer); q('[data-lines]').innerHTML = ''; q('.wlayer')?.remove(); $$('.sym.wq', root).forEach(e => e.classList.remove('wq'));
        $$('.sym', root).forEach(e => e.classList.remove('dim', 'win'));
        const rate = [1, 1.35, 2][(set.speed || 1) - 1], rmBy = {}, calm = reduced(); (stp.removed || []).forEach(([r, row]) => { (rmBy[r] ||= []).push(row); });
        if (stp.midnight) { await midnight(); if (!alive) return; }   // r37.10
        if (stp.burn) { await burnRows(stp.burn); if (!alive) return; }   // r37.09
        const oldG = grid, hit = (stp.removed || []).map(([r, row]) => cellEl(r, row)).filter(Boolean);
        if (calm) { hit.forEach(e => e.classList.add('broke')); await wait(160); } else { sfx.shatter(hit.length); await shatter(q('[data-reels]'), hit, { rate, lite: isLite() }); }
        if (!alive) return; if (stp.spots) paintSpots(stp.spots);
        labels.forEach(l => l.remove()); ctl.draw(stp.grid); grid = stp.grid; $$('.sym.broke', root).forEach(e => e.classList.remove('broke'));
        // a multiplier that was already there falls with its Orb; a new one gets its number when it has landed
        labels = stp.values ? valueLabels(stp.values, stake, k, true) : []; const lab = Object.fromEntries(Object.keys(stp.values || {}).map((c, x) => [c, labels[x]])), moves = [], fresh = [];
        if (def?.growTop) stp.grid.forEach((col, r) => {   // r37.09 Vegas Cobalt Crater: the board is one row taller now, so every reel falls
          const kept = oldG[r].flatMap((s, y) => s === 'hhnone' || rmBy[r]?.includes(y) ? [] : [y]), top = col.findIndex(s => s !== 'hhnone'), nw = ROWS - top - kept.length;
          for (let y = top; y < ROWS; y++) { const j = y - top - nw, dist = j < 0 ? nw : y - kept[j]; if (dist > 0) moves.push({ el: cellEl(r, y), dist, r, row: y }); } });
        else for (const [r, rows] of Object.entries(rmBy)) falls(rows, ROWS).forEach((dist, row) => {
          const el = cellEl(+r, row), l = lab[r + ',' + row]; if (!el || !dist) return; moves.push({ el, dist, r: +r, row });
          if (l) { if (row < rows.length) { l.style.opacity = 0; fresh.push(l); if (def.orbArt) { const im = el.querySelector('img'); if (im) im.src = symSrc(def.orbArt(stp.values[r + ',' + row])); } } else moves.push({ el: l, dist, r: +r, row }); }
        });
        if (def?.orbArt) labels.forEach(l => l.classList.add('still'));
        if (!calm) { await drop(moves, ROWS, { rate, onLand: x => sfx.land(x) }); if (!alive) return; }
        fresh.forEach(l => { l.style.opacity = ''; if (!calm) l.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.15)' }, { transform: 'none' }], 220); });
        if (stp.walk) {   // r37.06 the Caramel walks one place and leaves a wild behind
          const done = calm ? null : await slide(stp.walk, 340 / rate, 12); if (!alive) return; ctl.draw(stp.view); grid = stp.view; done?.(); sfx.land(stp.n); }
        if (stp.ways) waysPill(stp.ways); if (def?.midnight) clockPill(stp.fall); q('[data-msg]').textContent = `TUMBLE ${stp.n}${stp.mult > 1 ? ` · x${stp.mult}` : ''}`;
        if (stp.mult > 1 && !stp.values) { const f = q('[data-fsbar]'); if (f) { f.hidden = false; f.className = 'fsbar'; f.textContent = stp.bar || `FREE SPIN · MULTIPLIER x${stp.mult}`; } }   // r33: grid free spins show the multiplier that pays this screen
        if (stp.values) { if (def.orbArt) orbsIn(stp, round.steps[i - 1]); else if (stp.meter !== round.steps[i - 1]?.meter) meterPill(stp.meter); }
        shownTotal = Math.round((shownTotal + stp.total) * 100) / 100;
        if (stp.total > 0) { sfx.win(false); showWins({ wins: stp.wins }); q('[data-win]').textContent = st.fmt(shownTotal); }
        if (def?.orbArt) paintInf({ win: spinWin });
        await wait(stp.total > 0 ? pace : 450);
        continue;
      }
      if (stp.type === 'steal') { await steal(stp); if (!alive) return; shownTotal = Math.round((shownTotal + stp.total) * 100) / 100; if (stp.total > 0) { sfx.win(false); showWins({ wins: stp.wins }); q('[data-win]').textContent = st.fmt(shownTotal); } await wait(stp.total > 0 ? 1300 : 450); if (!alive) return; continue; }   // r37.07
      if (stp.type === 'tide') { await tide(stp); if (!alive) return; shownTotal = Math.round((shownTotal + stp.total) * 100) / 100; sfx.win(false); showWins({ wins: stp.wins }); q('[data-win]').textContent = st.fmt(shownTotal); await wait(1400); if (!alive) return; continue; }   // r37.09
      if (stp.type === 'strike') { await belfry(stp, round.total, stake, k); if (!alive) return; shownTotal = Math.round((shownTotal + stp.total) * 100) / 100; q('[data-win]').textContent = st.fmt(shownTotal); q('[data-msg]').textContent = `BONUS WIN ${st.fmt(stp.total)}`; await wait(500); continue; }
      if (stp.type === 'lock') { await lockStep(stp, round.steps[i - 1], stake, k); if (!alive) return; continue; }
      if (stp.type === 'lockend' || stp.type === 'dig') {
        if (stp.type === 'dig') { round0 = { triggerCells: grid.flatMap((c, r) => c.flatMap((s, y) => s === 'tdmap' ? [[r, y]] : [])) }; await dig(stp, round.total, stake, k); if (!alive) return; }
        else { holdMusic.stop(); lockb?.classList.add('done'); sfx.collectAll(); await wait(800 / spd()); if (!alive) return; const n = Object.keys(stp.board).length; await bonusEnd(stp.total, round.total, stake, { top: n === COLS * MATHROWS() ? 'FULL BOARD' : `${n} ${tokenName()}${n > 1 ? 'S' : ''}` }); lockb?.remove(); lockb = null; root.classList.remove('freeplay'); if (!alive) return; }
        q('[data-fsbar]').hidden = true; shownTotal = Math.round((shownTotal + stp.total) * 100) / 100; q('[data-win]').textContent = st.fmt(shownTotal); q('[data-msg]').textContent = `BONUS WIN ${st.fmt(stp.total)}`; await wait(500); continue;
      }
      if (stp.type === 'ring') {   // r37.06 Vegas Ring of Sevens 5: the outer places turn one place clockwise and the screen is paid again
        clearLines(); q('[data-msg]').textContent = `RING TURN ${stp.turn}`; sfx.twin(); const done = reduced() ? null : await slide(RING8.map((f, j) => [f, RING8[(j + 1) % 8]]), 520 / [1, 1.35, 2][(set.speed || 1) - 1]); if (!alive) return;
        ctl.draw(stp.grid); grid = stp.grid; done?.(); shownTotal = Math.round((shownTotal + stp.total) * 100) / 100;
        if (stp.total > 0) { sfx.win(false); showWins({ wins: stp.wins }); q('[data-win]').textContent = st.fmt(shownTotal); q('[data-msg]').textContent = `RING TURN ${stp.turn} · +${st.fmt(stp.total)}`; }
        await wait(stp.total > 0 ? 1300 : 500); if (!alive) return; continue;
      }
      if (stp.type === 'tour') {
        clearLines(); labels.forEach(l => l.remove()); labels = [];
        let card = q('.tourcard'); if (!card) { card = document.createElement('div'); card.className = 'tourcard'; q('[data-reels]').append(card); }
        card.innerHTML = `<small>CITY TOUR · STOP ${stp.n} OF ${stp.of}</small><img src="${symSrc(stp.landmark)}" alt=""><b>${symName(stp.landmark)}</b><span class="aw">${st.fmt(stp.total)}</span><small>SUBTOTAL ${st.fmt(stp.subtotal)}</small>`;
        card.classList.remove('pop'); void card.offsetWidth; card.classList.add('pop');
        shownTotal = Math.round((shownTotal + stp.total) * 100) / 100;
        q('[data-msg]').textContent = `STOP ${stp.n} · ${st.fmt(stp.total)}`; q('[data-win]').textContent = st.fmt(shownTotal);
        sfx.coin(); await wait(set.speed === 3 ? 1100 : 1800);
        if (stp.n === stp.of) { q('[data-msg]').textContent = `TOUR WIN ${st.fmt(stp.subtotal)}`; await wait(1200); card.remove(); }
        continue;
      }
      if (stp.type === 'meter' && def?.orbArt) {   // r36.98: the Orbs are added up (and, in Vegas Olimp Gates, go into the total), then multiply the spin
        clearInterval(cycleTimer); clearLines(); labels = valueLabels(stp.values, stake, k, true); labels.forEach(l => l.classList.add('still', 'go')); cast(); sfx.bonus();
        const vs = Object.values(stp.values), box = document.createElement('div'), sums = stp.before != null ? (stp.before ? `x${stp.before} + x${stp.added}` : vs.length > 1 ? vs.map(v => 'x' + v).join(' + ') : '') : vs.length > 1 ? vs.map(v => 'x' + v).join(' + ') : '';
        box.className = 'mshow'; box.innerHTML = `${sums ? `<small>${sums}</small>` : ''}<b>x${stp.meter}</b><em>${st.fmt(stp.base)} × ${stp.meter}</em>`; q('[data-reels]').append(box);
        paintInf({ mult: stp.meter }); q('[data-msg]').textContent = `${st.fmt(stp.base)} × ${stp.meter}`; await wait([1300, 950, 600][(set.speed || 1) - 1]); if (!alive) return;
        shownTotal = Math.round((shownTotal + stp.total) * 100) / 100; box.querySelector('em').textContent = `= ${st.fmt(spinWin)}`; box.classList.add('sum'); q('[data-win]').textContent = st.fmt(shownTotal); paintInf({ win: spinWin }); q('[data-msg]').textContent = `SPIN WIN ${st.fmt(spinWin)}`; sfx.win(true);
        await wait([1200, 850, 500][(set.speed || 1) - 1]); box.classList.add('out'); setTimeout(() => box.remove(), 250);
        continue;
      }
      if (stp.type === 'meter') {
        clearInterval(cycleTimer); clearLines(); meterPill(stp.meter);
        shownTotal = Math.round((shownTotal + stp.total) * 100) / 100;
        q('[data-msg]').textContent = `METER x${stp.meter} · ${st.fmt(stp.base)} → ${st.fmt(shownTotal)}`; q('[data-win]').textContent = st.fmt(shownTotal);
        sfx.bonus(); await wait(1600);
        continue;
      }
      if (stp.type === 'prize' && stp.kind === 'sp') {   // r37.14: the new special of the 28 older slots
        clearInterval(cycleTimer); q('[data-lines]').innerHTML = ''; const nm = def.sp[lang() === 'ro' ? 'ro' : 'name'], M = await spMod(), tk = round.steps[0].tk, robot = navigator.webdriver && !window.__vgGate, top = [...def.entries].filter(e => def.symbols[e.id]).sort((a, b) => Math.max(...Object.values(b.pays || { 0: 0 })) - Math.max(...Object.values(a.pays || { 0: 0 }))).map(e => symSrc(e.id)); { const h = symSrc(def.sp.hero), i = top.indexOf(h); if (i >= 0) top.splice(i, 1); top.unshift(h); }
        await bonusStart(nm, { sym: top[0], cells: tk.length, note: lang() === 'ro' ? `${tk.length} SEMNE DE AUR` : `${tk.length} GOLD MARKS`, skip: robot }); if (!alive) return;
        await M.playSpecial({ root, step: stp, name: nm, syms: top, fmt: st.fmt, sfx, fast: set.speed === 3, calm: reduced(), auto: robot || replaying || auto > 0, wait, alive: () => alive }); if (!alive) return;
        shownTotal = Math.round((shownTotal + stp.total) * 100) / 100; q('[data-win]').textContent = st.fmt(shownTotal); q('[data-msg]').textContent = `BONUS WIN ${st.fmt(stp.total)}`;
        if (!robot && !isBigWin(round.total, stake)) await bonusTotal(nm, stp.total, { top: `x${stp.mult}` }); else await wait(400);
        root.classList.remove('freeplay'); if (!alive) return;
        continue;
      }
      if (stp.type === 'prize') {                 // r36.94: one throw of two dice or one turn of the prize wheel, started by the player
        clearInterval(cycleTimer); q('[data-lines]').innerHTML = ''; const pt = stp.kind === 'dice' ? 'DICE THROW' : 'FORTUNE WHEEL', trig = round.steps[0].triggerCells || [];
        await bonusStart(pt, { sym: trig[0] && symSrc(round.steps[0].grid[trig[0][0]][trig[0][1]]), cells: trig.length, note: stp.kind === 'dice' ? (stp.by > 1 ? `POINTS x${stp.by} · A DOUBLE COUNTS TWICE` : 'A DOUBLE COUNTS TWICE') : 'ONE TURN', skip: navigator.webdriver && !window.__vgGate }); if (!alive) return;
        if (stp.kind === 'dice') await diceThrow(stp); else await bonusWheel({ ...stp, amount: stp.total, fw: true }); if (!alive) return;
        shownTotal = Math.round((shownTotal + stp.total) * 100) / 100; q('[data-win]').textContent = st.fmt(shownTotal); q('[data-msg]').textContent = `BONUS WIN ${st.fmt(stp.total)}`;
        if (!(navigator.webdriver && !window.__vgGate) && !isBigWin(round.total, stake)) await bonusTotal(pt, stp.total, { top: stp.kind === 'dice' ? `${stp.dice[0]} + ${stp.dice[1]}${stp.double ? ' · DOUBLE x2' : ''}${stp.by > 1 ? ` · x${stp.by}` : ''}` : `x${stp.mult}` }); else await wait(500);   // a big win has its own screen
        root.classList.remove('freeplay'); if (!alive) return;
        continue;
      }
      if (stp.type === 'feature') {
        clearLines();
        labels.forEach(l => l.remove()); labels = [];
        (stp.heldReels || []).forEach(r => q(`[data-strip="${r}"]`).parentElement.classList.add('exp'));
        if (def?.orbArt) paintInf({ mult: stp.held || 0, left: stp.left - (stp.retrigger || 0), win: 0 });
        const fsb = q('[data-fsbar]'); fsb.hidden = false; fsb.className = 'fsbar'; fsb.textContent = stp.bar || `FEATURE SPIN ${stp.n}/${stp.of}`; if (stp.floors) floorsBar(fsb, stp, stp.up.length ? Math.max(1, stp.floor - stp.up.length) : stp.floor);
        q('[data-msg]').textContent = stp.heldReels ? `FEATURE SPIN ${stp.n}/${stp.of} · ${stp.heldReels.length} LOCKED` : `FREE SPIN ${stp.n}/${stp.of}`;
        await wait(stp.n === 1 ? 700 : 400);
        const shields = stp.heldCells ? overlay(stp.heldCells, stp.heldCls || 'shielded') : []; shields.forEach(e => { e.firstChild.src = symSrc(stp.heldSym); }); if (stp.heldx) shields.forEach((e, j) => { e.classList.add('still2'); const b = document.createElement('b'); b.className = 'hx'; b.textContent = 'x' + stp.heldx[stp.heldCells[j].join()]; e.append(b); });   // r36.90: locked Shields stand still while the reels turn
        if (stp.giant) giantSpin(stp.giant);
        if (def?.freeOut) ctl.without(def.freeOut);
        if (stp.twin) twinBox(stp.twin);
        ctl.start(set.speed, stp.heldReels || []); if (stp.pulse != null) pulseLine(stp.pulse);
        await ctl.land(stp.grid);
        shields.forEach(e => e.remove());
        if (!alive) return;
        grid = stp.grid; if (stp.ways) waysPill(stp.ways); if (stp.train) { await trainIn(stp); if (!alive) return; }   // r37.07
        if (stp.bells) bellLabels(stp, stake, k); if (stp.split) { await cutSyms(stp.split); if (!alive) return; }   // r37.09
        if (stp.captains?.length && stp.bells && def.collectMsg) { stp.captains.forEach(([r, row]) => cellEl(r, row)?.classList.add('win')); q('[data-msg]').textContent = stp.captains.length > 1 ? `${stp.captains.length} FISHERMEN COLLECT!` : def.collectMsg; sfx.collectAll(); await wait(800 / spd()); if (!alive) return; }
        if (stp.giant) { giantLand(stp.giant); await wait(set.speed === 3 ? 250 : 550); if (!alive) return; }
        if (stp.morph) { await morph(stp); if (!alive) return; }
        if (stp.twin) { q('[data-msg]').textContent = `${stp.twin.size} TWIN REELS`; q('.twinbox')?.classList.add('on'); sfx.twin(); await wait(set.speed === 3 ? 200 : 450); if (!alive) return; }   // r36.91
        if (stp.wildx) { labels = valueLabels(stp.wildx, stake, k, true); q('[data-msg]').textContent = `${def.wildxMsg || 'LION'} x${Object.values(stp.wildx).join(' · x')}`; def.wildxMsg ? sfx.coin() : sfx.roar(); await wait(set.speed === 3 ? 300 : 700); if (!alive) return; }   // r36.91
        if (stp.spots) paintSpots(stp.spots);
        if (stp.back) { q('[data-msg]').textContent = 'TIME TURNS BACK!'; sfx.rewind(); const R = q('[data-reels]'); R.classList.add('rewind'); await wait(set.speed === 3 ? 420 : 900); R.classList.remove('rewind'); if (!alive) return; continue; }   // r36.90: this spin did not count
        if (stp.retrigger && !stp.heldReels) { q('[data-msg]').textContent = `+${stp.retrigger} FREE SPINS · ${stp.of} IN TOTAL`; sfx.bonus(); if (def?.orbArt) { paintInf({ left: stp.left }); cast(); } await wait(1100); }   // r36.6
        if (stp.newly?.length) { q('[data-msg]').textContent = def.stickMsg || 'STACK LOCKED!'; await expand(stp.newly); }
        if (stp.up?.length) { stp.up.forEach(([r, row]) => cellEl(r, row)?.classList.add('win')); q('[data-msg]').textContent = stp.floors ? `FLOOR ${stp.floor} · x${stp.mult}` : `MULTIPLIER x${stp.mult}!`; if (stp.floors) floorsBar(q('[data-fsbar]'), stp, stp.floor); sfx.coin(); await wait(set.speed === 3 ? 350 : 800); }   // r36.89: a Rosebud raised it
        if (stp.expand?.length) { if (def?.wildMsg) { sfx.howl(); q('[data-msg]').textContent = def.wildMsg; await wait(500 / spd()); if (!alive) return; } q('[data-msg]').textContent = stp.expandMsg || `${symName(stp.pick).toUpperCase()} EXPANDS!`; await expand(stp.expand, stp.pick); }
        if (stp.mirrored?.length) {               // night spins: mirrored diamonds on the outer reels
          for (const [r, row] of stp.mirrored) { const e = cellEl(r, row); if (e) { e.dataset.s = 'm-diamond'; e.firstChild.src = symSrc('m-diamond'); e.classList.add('mirror'); } }
          grid = stp.view; q('[data-msg]').textContent = 'MIRRORED DIAMONDS'; sfx.coin(); await wait(700);
        }
        if (stp.values) { labels = valueLabels(stp.values, stake, k, !!def.orb); if (def.orbArt) orbsIn(stp); else if (def.orb && stp.meter) meterPill(stp.meter); }
        if (def?.orbArt) paintInf({ win: spinWin });
        if (stp.captains?.length && Object.keys(stp.values || {}).length) { stp.captains.forEach(([r, row]) => cellEl(r, row)?.classList.add('win')); q('[data-msg]').textContent = stp.captains.length > 1 ? 'FISHERMEN COLLECT ONCE!' : 'FISHERMAN COLLECTS!'; sfx.bonus(); await wait(800); }
        shownTotal = Math.round((shownTotal + stp.total) * 100) / 100;
        if (stp.total > 0) { sfx.win(false); showWins({ wins: stp.wins }); q('[data-win]').textContent = st.fmt(shownTotal); }
        await wait(def?.orbArt ? (stp.total > 0 ? pace : set.speed === 3 ? 250 : 550) : stp.total > 0 ? 1400 : 650);
        $$('.sym.mirror', root).forEach(e => e.classList.remove('mirror'));
        continue;
      }
      if (i) {
        clearLines();
        (stp.heldReels || []).forEach(r => { if ((stp.expanded || []).includes(r)) q(`[data-strip="${r}"]`).parentElement.classList.add('exp'); });
        q('[data-msg]').textContent = stp.say || (stp.oneMore ? 'ONE MORE CHANCE!' : label[stp.type] || 'RESPIN');
        const holds = stp.heldCells ? overlay(stp.heldCells, 'flame') : stp.lock ? overlay(Object.keys(stp.lock).map(k => k.split(',').map(Number)), 'locked') : [];
        if (stp.lock) { Object.values(stp.lock).forEach((s, j) => { holds[j].firstChild.src = symSrc(s); }); q('[data-msg]').textContent = `LOCKED · WIN SO FAR ${st.fmt(stp.won)}`; sfx.coin(); }   // r37.02
        flames.forEach(f => f.remove()); flames = [];
        (stp.heldReels || []).forEach(r => q(`[data-strip="${r}"]`).parentElement.classList.add('held'));
        await wait(450);
        ctl.start(set.speed, stp.heldReels || []);
        await ctl.land(stp.grid);
        $$('.reel.held', root).forEach(e => e.classList.remove('held'));
        holds.forEach(h => h.remove());
        if (!alive) return;
      } else if (stp.booster != null && stp.boostFrom) {
        // r36.78 Reels Booster: the reel lands with its own symbols, then turns into Crowns before the spin is paid
        await ctl.land(stp.grid.map((col, r) => r === stp.booster ? stp.boostFrom : col));
        if (!alive) return;
        q('[data-msg]').textContent = 'REELS BOOSTER!'; sfx.bonus();
        const reelEl = q(`[data-strip="${stp.booster}"]`)?.parentElement; reelEl?.classList.add('boost');
        await wait(set.speed === 3 ? 250 : 650);
        [...q(`[data-strip="${stp.booster}"]`).children].forEach(c => { c.dataset.s = def.wild; c.firstChild.src = symSrc(def.wild); });
        await wait(set.speed === 3 ? 200 : 500); reelEl?.classList.remove('boost');
        if (!alive) return;
      } else {
        clearBells(); if (stp.pulse != null) pulseLine(stp.pulse);
        // r36.87: with 4 Bells already on the screen the reels that are still turning slow down, one after the other, and glow
        const tz = teaseOf(stp); if (tz) holdStop = r => { $$('.reel.tease', root).forEach(e => e.classList.remove('tease')); if (r + 1 >= tz.from && r + 1 < COLS) { q(`[data-strip="${r + 1}"]`).parentElement.classList.add('tease'); sfx.tease(); } };
        try { await ctl.land(stp.grid, tz); } finally { if (tz) { holdStop = null; $$('.reel.tease', root).forEach(e => e.classList.remove('tease')); } }
        if (!alive) return;
        if (stp.bells) bellLabels(stp, stake, k);
      }
      grid = stp.grid; if (stp.ways) waysPill(stp.ways); if (stp.train) { await trainIn(stp); if (!alive) return; }   // r37.07
      if (!i && !stp.total) { const nm = nearMiss(g.id, stp.grid, stp.trigger); if (nm) { q('[data-msg]').textContent = nm; q('[data-msg]').dataset.near = '1'; } }
      if (stp.morph) { await morph(stp); if (!alive) return; }
      if (stp.tk) { stp.tk.forEach(([r, y]) => cellEl(r, y)?.insertAdjacentHTML('beforeend', `<i class="spk${stp.tk.length > 2 ? ' go' : ''}"></i>`)); sfx.coin(); if (stp.tk.length > 2) { spMod(); sfx.bonus(); q('[data-msg]').textContent = def.sp[lang() === 'ro' ? 'ro' : 'name'].toUpperCase() + '!'; await wait(set.speed === 3 ? 500 : 1100); if (!alive) return; } }   // r37.14 gold marks
      if (stp.giants) { giantFruits(stp.giants); if (stp.total > 0) q('[data-msg]').textContent = stp.giants.length > 1 ? 'GIANT FRUITS!' : 'GIANT FRUIT!'; await wait(set.speed === 3 ? 160 : 420); if (!alive) return; }   // r37.05
      if (stp.dice) { q('[data-msg]').textContent = `${stp.dice.join(' + ')} = ${stp.sum}`; if (stp.sumx) { stp.dice.forEach((_, r) => cellEl(r, 1)?.classList.add('win')); sfx.bonus(); await flash(`SUM ${stp.sum} · x${stp.sumx}`); } else await wait(set.speed === 3 ? 60 : 200); if (!alive) return; }
      if (stp.split) { await cutSyms(stp.split); if (!alive) return; }   // r37.09
      if (stp.ladder) { await climb(stp, stake, k); if (!alive) return; }
      if (stp.twice && stp.total > 0) { sfx.bonus(); await flash('4th SPIN · ALL WINS x2'); if (!alive) return; }
      const fresh = (stp.expanded || []).filter(r => !(stp.heldReels || []).includes(r));
      if (fresh.length) { q('[data-msg]').textContent = def.wildMsg || 'WILD REEL!'; if (def.wildMsg) { sfx.howl(); await flash(def.wildMsg); if (!alive) return; } fresh.forEach(r => q(`[data-strip="${r}"]`)?.querySelectorAll('.bellv').forEach(e => e.remove())); await expand(fresh, def.wild, stp.raw || stp.grid); }
      { const rg = def?.ringer && stp.wins.find(w => w.kind === 'collect'); if (rg) { grid.forEach((col, r) => col.forEach((s, y) => { if (s === def.ringer || s === def.token) cellEl(r, y)?.classList.add(s === def.ringer ? 'ringing' : 'win'); })); sfx.collectAll(); await flash(`${rg.x > 1 ? `CALL BELLS x${rg.x}` : 'CALL BELL'} · ${st.fmt(rg.amount)}`); $$('.sym.ringing', root).forEach(e => e.classList.remove('ringing')); if (!alive) return; } }   // r37.00
      if (stp.wildx) { labels = valueLabels(stp.wildx, stake, k, true); }   // r37.02
      if (stp.spots) paintSpots(stp.spots);
      if (stp.note && stp.total > 0) { sfx.bonus(); await flash(stp.note); if (!alive) return; }   // r37.05
      if (stp.say && stp.mult && stp.total > 0) { sfx.bonus(); await flash(`STREAK WIN x${stp.mult}`); if (!alive) return; }
      if (stp.fullx) { sfx.bonus(); await flash(`FULL SCREEN x${stp.fullx}`); if (!alive) return; }   // r36.94
      if (stp.stacked) q('[data-msg]').textContent = def.stackMsg || `${symName(stp.stack).toUpperCase()} FILLS ${stp.stacked.length} REEL${stp.stacked.length > 1 ? 'S' : ''}`;
      const wheelAmt = stp.wheel?.amount || 0, lineTotal = Math.round((stp.total - wheelAmt) * 100) / 100;
      shownTotal = Math.round((shownTotal + lineTotal) * 100) / 100;
      if (lineTotal > 0) { sfx.win(lineTotal >= stake * 10, lineTotal / stake); showWins({ wins: stp.wins.filter(w => w.kind !== 'wheel') }); q('[data-win]').textContent = st.fmt(shownTotal); }
      if (stp.wheel) { await wait(lineTotal > 0 ? 900 : 300); if (!alive) return; await bonusWheel(stp.wheel); if (!alive) return; shownTotal = Math.round((shownTotal + wheelAmt) * 100) / 100; q('[data-win]').textContent = st.fmt(shownTotal); }
      if (stp.ignite) flames = overlay(stp.ignite, 'flame');
      if (stp.values) { labels = valueLabels(stp.values, stake, k, !!def.orb); if (def.orbArt) orbsIn(stp); else if (def.orb && stp.meter) meterPill(stp.meter); }
      if (stp.vineStep) { q('[data-msg]').textContent = `VINE STEP ${stp.vine}/3`; sfx.coin(); await wait(700); }
      if (stp.trigger) { (stp.triggerCells || []).forEach(([r, row]) => cellEl(r, row)?.classList.add('win'));
        // r36.6: say how many free spins this trigger gives (retriggers are announced on their own spin)
        const ff = round.steps.find(x => x.type === 'feature'), nfs = stp.freeSpins || (ff && !ff.heldReels ? ff.of - (ff.retrigger || 0) : 0);
        q('[data-msg]').textContent = nfs > 0 ? `BONUS! ${nfs} FREE SPINS` : 'BONUS!'; sfx.bonus(); cast(); await wait(1200); if (!alive) return; if (ff) { await (nfs > 0 ? freeStart(stp, nfs) : freeGate('BONUS')); if (!alive) return; } if (stp.pick) await (def?.bookReveal ? bookReveal(stp.pick, nfs) : revealPick(stp.pick)); }
      if (i < round.steps.length - 1) await wait(stp.total > 0 ? 1300 : 500);
    }
    if (def?.freeOut) ctl.without(null);
    if (root.classList.contains('freeplay')) { await freeEnd(round.steps, stake); if (!alive) return; }
    flames.forEach(f => f.remove()); q('.spbadge')?.remove();   // r36.8: the special-symbol badge ends with the free spins
    // value labels stay on their bells until the next spin starts (clearLines removes them)
    if (round.steps.length > 1) {
      clearInterval(cycleTimer);
      if (round.total > 0) { q('[data-msg]').textContent = `ROUND WIN ${st.fmt(round.total)}`; const last = round.steps[round.steps.length - 1]; if (last.wins.length && last.type !== 'tour') showWins({ wins: last.wins }); }
    }
  }

  // ---------- spin ----------
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function doSpin(o = {}) {
    if (gambling) return;                     // the gamble screen owns the round until it closes
    if (gateGo) { gateGo(); return; }         // the big button also starts a waiting bonus
    if (busy) { ctl.hurry(); return; }        // a second press only shortens this round
    const a = acct();
    if (mode === 'real' && !a) { go('#/auth?next=' + encodeURIComponent(location.hash)); return; }
    busy = true; touched = true; clearLines();
    // what the player sees now (expanded wild reels included): an error lands back on exactly this
    const before = balance(), prev = [...root.querySelectorAll('[data-strip]')].map(el => [...el.children].slice(1).map(c => c.dataset.s));
    watchFrames(() => { endAmbient(); toast('Light mode is on: this phone was struggling. You can change it in Settings.'); });   // r36.99
    ctl.start(set.speed); sfx.spin();         // reels travel from the first frame
    render();
    let res, stake, kind, charged = 0;     // charged = what this round cost (stake, Buy Bonus price or Ante price)
    try {
      if (mode === 'demo') {
        demoGamble = 0;
        stake = demoFeature ? demoFeature.bet : bet; kind = demoFeature ? 'feature' : 'paid';
        if (!demoFeature) {
          const pay = costOf(stake, o);
          if (S.guest.demo < pay) { S.guest.demo = 5000; toast('Play balance refilled to €5,000.'); }
          S.guest.demo = st.round2(S.guest.demo - pay); addWager(pay);
        }
        if (def && !demoFeature) {
          // test hook (Practice only): window.__vgFixture = { gameId: fixture } replays a rules fixture
          const fxh = window.__vgFixture?.[g.id];
          const choice = def.choices ? pairOf() : undefined, kk = kOf(def, choice, false, anteOn && !o.buy, !!o.buy) * (g.payout ?? 100) / 100, sk = String(stake);
          const forced = window.__vgRound?.[g.id], rd = forced ? structuredClone(forced) : fxh ? replayRound(def, stake, { ...fxh, ...(def.stateful ? { state: S.guest.vstate?.[g.id]?.[sk] || fxh.state } : {}) }, kk) : playRound(g.id, stake, rng, { k: kk, choice, ante: anteOn && !o.buy, state: S.guest.vstate?.[g.id]?.[sk] || null, paid: true, buy: o.buy || false, way: o.buy ? 0 : wayOf() }), stp = rd.steps[rd.steps.length - 1];
          if (rd.nextState) { S.guest.vstate ||= {}; (S.guest.vstate[g.id] ||= {})[sk] = rd.nextState; }
          if (rd.done === false) { S.guest.pending ||= {}; S.guest.pending[g.id] = { round: rd, stake }; }
          res = { round: rd, grid: stp.grid, wins: stp.wins, scatter: null, expanded: [], total: rd.done === false ? 0 : rd.total, freeSpins: 0 };
          // r36.78: Practice pays a jackpot Bell with the starting amount of the game's jackpot (no real meter is touched)
          if (rd.pools?.length) { const sd = (JACKPOTS[g.jackpot] || JACKPOTS.bell).seed; res.jackpots = rd.pools.map(l => ({ tier: l, amount: sd[l], bell: true })); S.guest.demo = st.round2(S.guest.demo + jpAmt(res)); }
        } else res = localSpin(g, reels, stake, { mult: demoFeature ? FREE_SPINS.mult : 1 });
        S.guest.demo = st.round2(S.guest.demo + res.total);
        if (demoFeature) { demoFeature.done++; demoFeature.left--; demoFeature.win = st.round2(demoFeature.win + res.total); }
        if (res.freeSpins) { if (demoFeature) { demoFeature.left += res.freeSpins; demoFeature.total += res.freeSpins; } else demoFeature = { bet: stake, left: res.freeSpins, total: res.freeSpins, done: 0, win: 0 }; }
        res.featureEnd = null;
        if (demoFeature && demoFeature.left <= 0) { res.featureEnd = demoFeature.win; demoFeature = null; }
        demoGamble = hasGamble && res.total > 0 && kind !== 'feature' && !res.freeSpins ? res.total : 0;
        charged = kind === 'paid' ? costOf(stake, o) : 0;
        st.save();
        setBal(before - charged);
      } else {
        const nonce = (crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now()).replace(/[^\w-]/g, '');
        const tq = performance.now(); let retried = false;
        try { res = await st.api('spin', { game: g.id, bet, useFree: set.useFree, nonce, ...(o.buy ? { buy: o.buy } : wayOf() ? { way: wayOf() } : {}), ...(anteOn && def?.ante && !o.buy ? { ante: true } : {}), ...(def?.choices ? { pair: pairOf() } : {}) }, { timeout: 20000 }); }
        catch (e) {
          if (e.status) throw e;
          // lost answer: ask whether the server recorded this exact round; never place another stake
          const found = await st.api('round', { nonce }, { timeout: 8000 }).catch(() => null);
          if (!found || found.missing) throw e;
          res = found; retried = true;
        }
        // r36.68: a round whose answer took 2.5 s or more is reported (timings only), so the cause can be found
        { const net = Math.round(performance.now() - tq); if (net >= 2500) st.api('diag', { net, srv: res.srvMs ?? -1, game: g.id, conn: navigator.connection?.effectiveType || '', retried }, { timeout: 8000 }).catch(() => {}); }
        if (!alive) return;                     // left the game: nothing to show
        window.__reelLog.push({ t: Math.round(performance.now()), type: 'net', ms: Math.round(performance.now() - tq) });   // r36.57: how long the server took
        stake = res.round?.stake ?? res.stake; kind = res.kind; charged = kind === 'paid' ? res.stake : 0;
        setBal(st.total(res.account) - res.total - jpAmt(res) - (res.drop?.amount || 0));
      }
    } catch (e) {
      if (!alive) return;
      // No authoritative result: settle back on the symbols already shown, never on invented ones.
      await ctl.land(prev);
      if (!alive) return;
      busy = false; auto = 0; render();
      if (e.status === 401) { toast(e.message, 'red'); go('#/auth'); return; }
      if (e.status) { toast(e.message, 'red');  }
      else {
        toast('Connection problem. If this spin was accepted, its result is in your game history.', 'red');
        st.api('me').then(render).catch(() => {});
      }
      return;
    }
    window.__reelLog.push({ t: Math.round(performance.now()), type: 'result', grid: res.round ? res.round.steps[res.round.steps.length - 1].grid : res.grid, total: res.total });
    delete q('[data-msg]').dataset.near;
    q('[data-msg]').textContent = feature() || kind === 'feature' ? 'FREE SPINS!' : 'GOOD LUCK!';
    if (res.round) {
      await present(res.round, stake);
      if (res.round.done === false && alive) {      // open bonus: the player chooses; settled once at the end
        const fin = await runPending(res.round, stake);
        if (!alive) return;
        if (fin) { res = { ...res, round: fin, total: fin.total }; if (mode === 'demo' && hasGamble && fin.total > 0) demoGamble = fin.total; q('[data-win]').textContent = st.fmt(fin.total); q('[data-msg]').textContent = `ROUND WIN ${st.fmt(fin.total)}`; }
        else res = { ...res, total: 0 };
      }
    }
    else {
      await settle(res.grid, res.expanded);
      if (!alive) return;
      if (res.total > 0) { sfx.win(res.total >= stake * 10, res.total / stake); showWins(res); }
    }
    if (!alive) return;
    busy = false;
    lastWin = res.total; saveLast(res, stake); { const bst = res.round?.steps?.filter(x => ['collect', 'feature', 'hold', 'tour', 'prize'].includes(x.type)) || []; noteGame(g.id, mode, { stake, paid: charged, win: Math.round((res.total + jpAmt(res)) * 100) / 100, round: res.round, k: res.round?.k ?? (def ? kOf(def) * (g.payout ?? 100) / 100 : 1), ...(bst.length ? { bonus: Math.round(bst.reduce((t, x) => t + (x.total || 0), 0) * 100) / 100 } : {}) }); }
    if (def?.buys) pushHist({ c: charged, w: res.total, t: o.buy ? 'BUY' : res.round?.feature ? 'FREE SPINS' : '', at: Date.now() });
    if (mode === 'demo') logRound(g.id, stake, res.total, kind === 'feature');
    if (kind !== 'feature') countPlay(g.id);
    if (kind !== 'feature') onRound(stake, res.total);
    noteRound(charged, res.total);
    setBal(mode === 'demo' ? S.guest.demo - jpAmt(res) : st.total(acct()) - jpAmt(res) - (res.drop?.amount || 0));
    if (res.total > 0) { if (isBigWin(res.total, stake) && alive) await celebrate(res.total, stake); }
    else if (!feature() && !q('[data-msg]').dataset.near) q('[data-msg]').textContent = 'PLACE YOUR STAKE';
    if (res.freeSpins) { sfx.bonus(); toast(`${res.freeSpins} free spins! Wins x${FREE_SPINS.mult}.`); }
    if (res.album && mode === 'real') { albNew = true; if (res.album.done) toast(lang() === 'ro' ? 'Pagină completă în albumul de simboluri!' : 'Symbol album: this page is complete!'); }   // r37.13
    if (mode === 'real' && res.total > 0) lb?.poke();
    if (res.missionsDone?.length) toast('Mission complete! Claim your reward in Missions.');
    if (res.jackpots?.length) { for (const j of res.jackpots) if (alive) await jackpotWin(j); }   // r36.78 Golden Bell jackpots from the bonus
    else if (res.jackpot) await jackpotWin(res.jackpot);
    if (res.drop && alive) { sfx.bonus(); confetti(); toast(`Daily Drop! +${st.fmt(res.drop.amount)} Bonus`); setBal(st.total(acct()) - (res.jackpot ? 0 : 0)); }   // r36: surprise drop, paid as Bonus
    if (res.featureEnd != null) { await wait(500); if (alive) await celebrate(res.featureEnd, stake, 'FREE SPINS WIN'); }
    render();
    if (auto > 0) {   // the player's own stop rules (win size, balance drop, bonus)
      const why = stopReason(cfgOf(set.autoCfg), { stake, win: res.total, startBalance: autoStart, balance: balance(), bonus: kind !== 'feature' && (bonusStarted(res) || !!feature()) });
      if (why) { auto = 0; render(); toast(`Autoplay stopped: ${why}.`); q('[data-msg]').textContent = 'AUTOPLAY STOPPED'; }
    }
    if (feature()) { setTimeout(() => alive && !busy && doSpin(), 800 * (SPEED[set.speed] || 1)); return; }
    if (auto > 0) {
      if (auto !== Infinity) auto--;
      render();
      if (auto > 0) setTimeout(() => alive && auto > 0 && !busy && doSpin(), (res.total > 0 ? 1100 : 350) * (SPEED[set.speed] || 1));
    }
  }

  const jpAmt = r => r.jackpots?.length ? Math.round(r.jackpots.reduce((t, j) => t + j.amount, 0) * 100) / 100 : (r.jackpot?.amount || 0);
  async function jackpotWin(jp) {
    auto = 0; sfx.jackpot(jp.tier); confetti();
    setBal(mode === 'demo' ? S.guest.demo : st.total(acct()));
    preload('t-' + jp.tier, 'jack', 'jp-' + jp.tier, DIGITS);
    const o = sceneJackpot({ tier: jp.tier, img: winArt('jp-' + jp.tier), pool: (JACKPOTS[g.jackpot] || JACKPOTS.bell).name, still: reduced() }), btn = o.querySelector('[data-close]'); root.append(o); countUp(o.querySelector('.fsc-n'), jp.amount, 1800); btn.focus({ preventScroll: true });
    await new Promise(res => { const iv = setInterval(() => { if (!alive) end(); }, 500), key = e => { if (e.key === 'Escape') end(); }, end = () => { clearInterval(iv); removeEventListener('keydown', key); res(); }; addEventListener('keydown', key); btn.onclick = e => { e.stopPropagation(); end(); }; });
    o.classList.add('out'); setTimeout(() => o.remove(), 380);
  }

  // ---------- gamble x2 ----------
  // One gamble at a time: the x2 button is locked from the first tap until the screen closes, and every
  // request carries the round it belongs to (rid) and its own step id (sid). A repeated tap or a retry after
  // a lost answer gets the same answer back from the server, so each step counts once.
  const sidOf = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  async function gcall(args) {
    try { return await st.api('gamble', args, { timeout: 12000 }); }
    catch (e) { if (e.status) throw e; return st.api('gamble', args, { timeout: 12000 }); }   // lost answer: same ids, safe to ask again
  }
  async function gamble() {
    let amount = gambleable(); if (!amount || busy || gambling) return;
    gambling = true; render();
    const rid = mode === 'real' ? acct()?.pendingWin?.rid || null : null;
    let left = 5, waiting = false, hist = [];
    try { hist = JSON.parse(localStorage.getItem('vg-ghist') || '[]'); } catch {}
    if (mode === 'real') {
      try { const j = await gcall({ step: 'start', rid }); amount = j.gamble.amount; left = j.gamble.left; }
      catch (e) { gambling = false; if (alive) { toast(e.message, 'red'); st.api('me').then(() => alive && !busy && render()).catch(() => {}); render(); } return; }
      if (!alive) { gambling = false; return; }
    }
    else { S.guest.demo = st.round2(S.guest.demo - amount); demoGamble = 0; st.save(); }
    clearLines(); render(); setBal(balance());
    { const pre = new Image(); pre.src = '/img/ui/back-to-game.webp'; }
    const o = document.createElement('div'); o.className = 'gamble'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Gamble x2');
    root.append(o);
    const cardFace = c => `<div class="cface ${c.color}"><span class="tl">${c.rank}<br>${SUIT_CH[c.suit]}</span><span class="mid"><img class="suitimg" src="/img/sym/suit-${c.suit}.webp" alt=""></span><span class="br">${c.rank}<br>${SUIT_CH[c.suit]}</span></div>`;
    const attempts = n => `<b>${n}</b> ATTEMPT${n === 1 ? '' : 'S'} LEFT`;
    // The gamble screen is built once and then only updated: rebuilding it for every phase recreated the
    // card and its images (blank for a frame on iPhone) and re-created the card already turned, so it
    // never turned in view. Now the card turns once per pick (CSS transition on .flip) and every number
    // is a text update.
    ['spade', 'heart', 'diamond', 'club'].forEach(x => { const im = new Image(); im.src = `/img/sym/suit-${x}.webp`; });
    o.innerHTML = `<small class="gh">HISTORY</small><div class="hist" data-ghist></div>
      <div class="gcard" data-gcard><div class="in"><div class="b"><img src="img/logo-sm.webp" alt=""></div><div class="f" data-gface></div></div></div>
      <div class="gzone">
        <div class="gpick" data-gpickz><div class="gamts"><div><b class="num" data-gcur></b><small data-gcurl>CURRENT</small></div><div><b class="num" data-gnext></b><small data-gnextl>IF CORRECT</small></div></div>
          <div class="gleft" data-gleft></div>
          <div class="gbtns" data-gbtns>
            <button class="rbtn gsuit" data-pick="black" aria-label="Black"><img class="suitimg" src="/img/sym/suit-spade.webp" alt=""></button>
            <button class="rbtn take" data-take aria-label="Collect">${I.tray}</button>
            <button class="rbtn gsuit red" data-pick="red" aria-label="Red"><img class="suitimg" src="/img/sym/suit-heart.webp" alt=""></button>
          </div></div>
        <div class="glostz" data-glostz hidden><div class="glost"><span data-gchose></span><b class="num" data-glost></b></div>
          <button class="backgame img" data-back2 aria-label="Back to game"><img src="/img/ui/back-to-game.webp" alt="Back to game" draggable="false"></button></div>
      </div>
      <div class="gfoot"><span>BALANCE: <b class="num" data-gbal></b></span><span>WIN: <b class="num" data-gwin></b></span></div>`;
    const G = sel => o.querySelector(sel), gcard = G('[data-gcard]'), gface = G('[data-gface]');
    const setText = (sel, v) => { const e = G(sel); if (e.textContent !== v) e.textContent = v; };
    let histKey = '';
    const turnDown = () => {                       // back to face-down for the next pick, without a second turn in view
      if (!gcard.classList.contains('flip')) return;
      const inEl = gcard.firstElementChild; inEl.style.transition = 'none'; gcard.classList.remove('flip'); void inEl.offsetWidth; inEl.style.transition = '';
      gface.innerHTML = '';
    };
    const paint = (phase, card) => {
      const hk = hist.slice(0, 6).map(c => c.color + c.suit).join();
      if (hk !== histKey) { histKey = hk; G('[data-ghist]').innerHTML = hist.slice(0, 6).map(c => `<span class="hc ${c.color}">${SUIT_CH[c.suit]}</span>`).join(''); }
      if (card) {                                  // one turn per pick; the result is written once the card faces up
        gface.innerHTML = cardFace(card); void gcard.offsetWidth; gcard.classList.add('flip');
        clearTimeout(revealT); revealT = setTimeout(() => o.isConnected && paintTexts(phase, card), 280); return;   // r36.57: faster turn (was 460 ms)
      }
      if (phase === 'pick' && !waiting) turnDown();
      paintTexts(phase, card);
    };
    let revealT = 0;
    const paintTexts = (phase, card) => {
      const lost = phase === 'lost';
      G('[data-gpickz]').hidden = lost; G('[data-glostz]').hidden = !lost;
      if (lost) { setText('[data-gchose]', `YOU CHOSE ${card.pick.toUpperCase()}`); setText('[data-glost]', `${st.fmt(card.lost)} LOST`); }
      else {
        setText('[data-gcur]', st.fmt(amount)); setText('[data-gcurl]', phase === 'won' ? 'WON' : 'CURRENT');
        setText('[data-gnext]', st.fmt(amount * 2)); setText('[data-gnextl]', phase === 'won' ? 'NEXT' : 'IF CORRECT');
        const at = G('[data-gleft]'), ah = attempts(left); if (at.innerHTML !== ah) at.innerHTML = ah;
        G('[data-gbtns]').style.visibility = waiting ? 'hidden' : '';
      }
      setText('[data-gbal]', st.fmt(balance())); setText('[data-gwin]', st.fmt(lost ? 0 : amount));
    };
    const finish = collected => {
      if (mode === 'demo') { if (collected > 0) S.guest.demo = st.round2(S.guest.demo + collected); st.save(); }
      if (collected > 0) sfx.coin();
      lastWin = collected; o.remove(); gambling = false; render();
      q('[data-msg]').textContent = collected > 0 ? `COLLECTED ${st.fmt(collected)}` : 'PLACE YOUR STAKE';
    };
    o.addEventListener('click', async e => {
      if (e.target.closest('[data-back2]')) return finish(0);
      if (waiting) return;
      if (e.target.closest('[data-take]')) {
        waiting = true;
        if (mode === 'real') {
          try { const j = await gcall({ step: 'collect', rid, sid: sidOf() }); amount = j.collected ?? amount; }
          catch (err) { toast(err.message, 'red'); await st.api('me').catch(() => {}); return finish(0); }
        }
        return finish(amount);
      }
      const p = e.target.closest('[data-pick]'); if (!p) return;
      waiting = true; paint('pick');
      let card, won;
      if (mode === 'real') {
        try { const j = await gcall({ step: 'pick', pick: p.dataset.pick, rid, sid: sidOf() }); card = j.card; won = j.win; if (won) { amount = j.gamble.amount; left = j.gamble.left; } }
        catch (err) { toast(err.message, 'red'); o.remove(); gambling = false; await st.api('me').catch(() => {}); render(); return; }
      } else {
        const color = gambleDraw(); card = { color, suit: color === 'red' ? (rng() < .5 ? 'heart' : 'diamond') : (rng() < .5 ? 'spade' : 'club'), rank: ['A', 'K', 'Q', 'J', '10'][Math.floor(rng() * 5)] };
        won = color === p.dataset.pick; if (won) { amount = st.round2(amount * 2); left--; }
      }
      hist.unshift(card); hist = hist.slice(0, 8); localStorage.setItem('vg-ghist', JSON.stringify(hist));
      const lost = won ? 0 : amount;
      if (!won) amount = 0;
      if (won) {
        sfx.gambleWin(); paint('won', card);
        setTimeout(() => { waiting = false; if (left <= 0) finish(amount); else paint('pick'); }, 950);   // r36.57: faster (was 1.8 s); the won result stays readable ~0.65 s after the card faces up
      } else { sfx.gambleLose(); paint('lost', { ...card, pick: p.dataset.pick, lost }); setBal(balance()); }
    });
    paint('pick');
  }

  // ---------- drawers ----------
  function coins() {
    const a = acct(), fs = mode === 'real' && a?.freeSpins > 0;
    modal('Choose your stake', `<div class="vgrid" role="group" aria-label="Stake per spin">${ladder.map(v => `<button type="button" class="vopt" data-v="${v}" aria-pressed="${v === bet}">${v === bet ? '<span class="ck" aria-hidden="true">✓</span>' : ''}${st.fmt(v)}</button>`).join('')}</div>
      <p class="vgp-note">Stakes on this slot: ${st.fmt(minBet)} – ${st.fmt(maxBet)}.</p>
      ${fs ? `<div class="vgp-rule"></div><div class="fsrow"><div><b>Use free spins first</b><small>${a.freeSpins} left at ${st.fmt(a.fsStake || .2)}</small></div><span class="fsdiv" aria-hidden="true"></span>${sw2('data-uf', set.useFree, 'Use free spins first')}</div>` : ''}`, (b, close) => {
      b.addEventListener('click', e => {
        const v = e.target.closest('[data-v]'); if (v) { setBet(+v.dataset.v); sfx.click(); render(); close(); return; }
        if (e.target.closest('[data-uf]')) { set.useFree = !set.useFree; st.save(); render(); }
      });
    }, null, { vgp: true, center: true, cls: 'stakebox2', emblem: PANEL_ICON.coins, sub: 'Set your bet per spin.' });
  }
  function autoPick() {
    if (auto > 0) { auto = 0; render(); return; }
    const cfg = cfgOf(set.autoCfg);
    const chips = (attr, vals, cur, fmt) => vals.map(v => `<button type="button" class="chip" ${attr}="${v}" aria-pressed="${cur === v}">${fmt(v)}</button>`).join('');
    modal('Autoplay', `<p class="vgp-note">Stop on my own when…</p>
      <div class="arow" role="group" aria-label="Stop on a big win"><span>A single win of</span><div class="rail">${chips('data-aw', WINS, cfg.win, v => v ? `${v}× stake` : 'Off')}</div></div>
      <div class="arow" role="group" aria-label="Stop on a balance drop"><span>My balance drops by</span><div class="rail">${chips('data-ad', DROPS, cfg.drop, v => v ? st.fmt0(v) : 'Off')}</div></div>
      <div class="arow" role="group" aria-label="Stop on a bonus"><span>A bonus starts (free spins)</span><div class="rail">${chips('data-ab', [true, false], cfg.bonus, v => v ? 'Stop' : 'Keep going')}</div></div>
      <div class="vgp-rule"></div><p class="vgp-note">Choose the number of spins to start.</p>
      <div class="vgrid" role="group" aria-label="Number of autoplay spins">${COUNTS.map(n => `<button type="button" class="vopt" data-n="${n}" aria-label="${n} spins">${n}</button>`).join('')}</div>
      <p class="vgp-stop">${PANEL_ICON.stop}<span>Autoplay also stops on any jackpot, when a reality check opens, and when you tap STOP.</span></p>`, (b, close) => {
      const save = patch => { set.autoCfg = { ...cfgOf(set.autoCfg), ...patch }; st.save(); };
      const mark = (sel, el) => $$(sel, b).forEach(x => x.setAttribute('aria-pressed', String(x === el)));
      b.addEventListener('click', e => {
        const w = e.target.closest('[data-aw]'); if (w) { save({ win: +w.dataset.aw }); mark('[data-aw]', w); return; }
        const d = e.target.closest('[data-ad]'); if (d) { save({ drop: +d.dataset.ad }); mark('[data-ad]', d); return; }
        const o = e.target.closest('[data-ab]'); if (o) { save({ bonus: o.dataset.ab === 'true' }); mark('[data-ab]', o); return; }
        const x = e.target.closest('[data-n]'); if (!x) return;
        close(); auto = +x.dataset.n; autoStart = balance(); render(); doSpin();
      });
    }, null, { vgp: true, cls: 'autobox', emblem: PANEL_ICON.auto, sub: 'Play a set number of spins automatically.' });
  }
  function info() {
    if (def?.sheet) { const show = ro => modal(ro ? 'Cum se joacă' : 'How to play', def.sheet({ title: g.title, stake: bet, fmt: st.fmt, src: symSrc, ro })); return lang() === 'ro' ? import('./v2/rules-ro.js').then(show, () => show()) : show(); }
    if (def) { const show = ro => modal(ro ? 'Cum se joacă' : 'How to play', rulesSheet(def, { ro, title: g.title, stake: bet, minBet, maxBet, fmt: st.fmt, src: symSrc, jackpotName: JACKPOTS[g.jackpot] ? (st.conf().jackpots?.[g.jackpot]?.name || JACKPOTS[g.jackpot].name) : '', payout: g.payout ?? 100, choice: def.choices ? pairOf() : undefined }), b => {
      const tabs = [...b.querySelectorAll('[data-htab]')];
      const pick = t => { tabs.forEach(x => { const on = x === t; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; b.querySelector(`[data-hpanel="${x.dataset.htab}"]`).hidden = !on; }); b.scrollTop = 0; };
      tabs.forEach((t, i) => { t.tabIndex = i ? -1 : 0; t.onclick = () => pick(t); t.onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { const n = tabs[(i + d + tabs.length) % tabs.length]; pick(n); n.focus(); } }; });
    }, null, { vgp: true, cls: 'htpbox' }); return lang() === 'ro' ? import('./v2/rules-ro.js').then(show, () => show()) : show(); }
    return legacyInfo();
  }
  function legacyInfo() {
    const k = g.scale, unit = g.mode === 'ways' ? bet / 20 : bet / g.lines;
    const syms = [...g.set].sort((a, b) => (PAYS[b][5] || 0) - (PAYS[a][5] || 0));
    const pay = s => Object.entries(PAYS[s]).sort((a, b) => b[0] - a[0]).map(([n, v]) => `<tr><td>${n}×</td><td>${st.fmt(v * unit * k)}</td></tr>`).join('');
    modal(g.title + ' · Paytable', `<p class="muted">Pays in EUR for a stake of <b style="color:var(--ivory)">${st.fmt(bet)}</b>.</p><div class="paytbl">${syms.map(s => `<div><img src="${symSrc(s)}" alt=""><b>${SYMBOL_NAMES[s]}</b><table>${pay(s)}</table></div>`).join('')}</div>`, null, null, { vgp: true });
  }
  // Leave the game: stop anything scheduled (autoplay, feature auto-spins) and go to the lobby page the
  // player came from. A round already accepted by the server still settles once (doSpin checks `alive`).
  // r36.86 full screen: only the game (reels, balance, stake, spin). The phone's Back (or the corner button) returns to the
  // normal view and the game goes on. Browsers without the full-screen function (iPhone) get the same view inside the page.
  let full = false;
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  function setFull(on) { full = on; root.classList.toggle('full', on); q('.fullx').hidden = !on; root.classList.remove('compact', 'tight'); fitW = 0; requestAnimationFrame(() => alive && fit()); }
  // r36.88: a phone turned on its side gets the wide layout by itself, and the normal one when it is turned back; the corner
  // button still leaves it. Nothing is added to the history here.
  const wideMq = matchMedia('(orientation:landscape) and (max-height:600px) and (pointer:coarse)'); let autoFull = false;
  const onWide = () => { if (!alive) { wideMq.removeEventListener?.('change', onWide); return; } if (wideMq.matches && !full) { autoFull = true; setFull(true); } else if (!wideMq.matches && autoFull) { autoFull = false; setFull(false); } };
  wideMq.addEventListener?.('change', onWide); setTimeout(onWide, 0);
  function openFull() {
    if (full) return; history.pushState({ vgfull: 1 }, ''); setFull(true);
    const el = document.documentElement, rq = el.requestFullscreen || el.webkitRequestFullscreen; try { rq?.call(el, { navigationUI: 'hide' })?.catch?.(() => {}); } catch {}
  }
  const onPop = () => { if (!full) return; setFull(false); if (fsEl()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {}); };
  const onFs = () => { if (full && !autoFull && !fsEl()) history.back(); };   // left with Esc or the system gesture
  addEventListener('popstate', onPop); document.addEventListener('fullscreenchange', onFs);
  function leave(to) {
    auto = 0; clearInterval(cycleTimer);
    goReplace(to || lobbyTarget());
  }
  function settingsBox() {
    const seg = (attr, cur, items, label) => `<div class="seg3" role="radiogroup" aria-label="${label}">${items.map(([v, l]) => `<button type="button" role="radio" ${attr}="${v}" aria-checked="${cur === v}">${l}</button>`).join('')}</div>`;
    const row = (ic, label, ctl, col) => `<div class="srow${col ? ' col' : ''}"><span class="sic">${ic}</span><span class="slbl">${label}</span>${ctl}</div>`;
    modal('Game settings', `${likeRow(g.id)}<div class="srows">
      ${row(PANEL_ICON.sound, 'Sound effects', sw2('data-s-sound', set.sound, 'Sound effects'))}
      ${row(PANEL_ICON.sound, 'Background music', sw2('data-s-music', set.music !== false, 'Background music'))}
      ${row(PANEL_ICON.vibrate, 'Vibration', sw2('data-s-hap', set.haptics !== false, 'Vibration'))}
      ${row(PANEL_ICON.sound, 'Volume', '<input type="range" min="0" max="100" step="5" data-mxv="vol" aria-label="Volume" style="width:100%;min-height:44px" value="'+Math.round((Number.isFinite(+set.vol)?+set.vol:1)*100)+'">', true)}
      ${row(PANEL_ICON.sound, 'Music volume', '<input type="range" min="0" max="100" step="5" data-mxv="musicVol" aria-label="Music volume" style="width:100%;min-height:44px" value="'+Math.round((Number.isFinite(+set.musicVol)?+set.musicVol:1)*100)+'">', true)}
      ${styleRow()}
      ${row(PANEL_ICON.speed, 'Spin speed', seg('data-s-speed', set.speed || 1, [[1, 'Normal'], [2, 'Fast'], [3, 'Turbo']].map(([v, l]) => [v, l]), 'Spin speed').replaceAll('data-s-speed="', 'data-s-speed="'), true)}
      ${row(PANEL_ICON.motion, 'Motion', seg('data-s-motion', st.motionPref(), [['system', 'System'], ['standard', 'Standard'], ['reduced', 'Reduced']], 'Motion'), true)}
      ${row(PANEL_ICON.speed, 'Light mode', `<div class="seg3" role="radiogroup" aria-label="Light mode">${liteSeg('data-litev')}</div>`, true)}
      ${row(PANEL_ICON.motion, 'Display size', sizeSeg('data-uisize'), true)}

      ${row(PANEL_ICON.stake, 'Use free spins first', sw2('data-s-free', set.useFree, 'Use free spins first'))}
      ${row(PANEL_ICON.stake, 'Reality check', seg('data-s-rem', reminderMin(), [[0, 'Off'], [30, '30 min'], [60, '60 min']], 'Reality check reminder'), true)}
      ${row(PANEL_ICON.stake, 'Last 20 rounds', '<span class="fsdiv" aria-hidden="true"></span><button type="button" class="vbtn" data-s-rounds>Show</button>')}
      ${row(PANEL_ICON.stake, `Stake<b class="sval">${st.fmt(bet)}</b>`, '<span class="fsdiv" aria-hidden="true"></span><button type="button" class="vbtn" data-s-coins>Change</button>')}
    </div>
    <p class="build">Build ${BUILD}</p>
    <nav class="sgo" aria-label="Leave the game">${[['#/', 'Lobby'], ['#/slots', 'All slots'], ['#/jackpots', 'Jackpots'], ['#/wheel', 'Wheel'], ['#/menu', 'My account']].map(([h, l]) => `<button type="button" class="vbtn" data-s-go="${h}">${l}</button>`).join('')}</nav>`,
    (b, close) => (likeWire(b), b.addEventListener('input', e => { const r = e.target.closest('[data-mxv]'); if (r) { set[r.dataset.mxv] = +r.value / 100; st.save(); applyMix(); } }), b.addEventListener('click', e => {
      const t = e.target;
      const ms = t.closest('[data-mxs]'); if (ms) { pickStyle(b, ms); return; }
      const segPick = (sel, el) => $$(sel, b).forEach(x => { const on = x === el; x.setAttribute('aria-checked', on); });
      if (t.closest('[data-s-sound]')) { set.sound = !set.sound; t.closest('[data-s-sound]').setAttribute('aria-checked', set.sound); }
      if (t.closest('[data-s-music]')) { set.music = set.music === false; t.closest('[data-s-music]').setAttribute('aria-checked', set.music !== false); }
      if (t.closest('[data-s-hap]')) { set.haptics = set.haptics === false; t.closest('[data-s-hap]').setAttribute('aria-checked', set.haptics); }
      const sp = t.closest('[data-s-speed]'); if (sp) { set.speed = +sp.dataset.sSpeed; segPick('[data-s-speed]', sp); }
      const hc = t.closest('[data-contrast]'); if (hc) { setContrast(hc.dataset.contrast); segPick('[data-contrast]', hc); return; }
      const lv = t.closest('[data-litev]'); if (lv) { setLite(lv.dataset.litev); segPick('[data-litev]', lv); return; }
      const us = t.closest('[data-uisize]'); if (us) { setUiSize(us.dataset.uisize); segPick('[data-uisize]', us); return; }
      const rm = t.closest('[data-s-rem]'); if (rm) { setReminder(+rm.dataset.sRem); segPick('[data-s-rem]', rm); return; }
      const mo = t.closest('[data-s-motion]'); if (mo) { set.motion = mo.dataset.sMotion; document.documentElement.classList.toggle('reduced', st.isReduced()); segPick('[data-s-motion]', mo); }
      if (t.closest('[data-s-free]')) set.useFree = !set.useFree;
      if (t.closest('[data-s-coins]')) { close(); coins(); return; }
      if (t.closest('[data-s-rounds]')) { close(); modal('Last 20 rounds', '<div data-rbox></div>', bb => roundsBox(bb.querySelector('[data-rbox]'), mode), null, { vgp: true, cls: 'setbox' }); return; }
      const gt = t.closest('[data-s-go]'); if (gt) { close(); leave(gt.dataset.sGo); return; }
      st.save(); render(); syncMusic();
    })), null, { vgp: true, cls: 'setbox' });
  }
  async function buyBonus() {
    const cost = st.round2(g.buyCost * bet);
    if (mode === 'real' && !acct()) { go('#/auth'); return; }
    if (def?.features.buyRound) {   // played as one round: the price is charged by the spin itself
      if (!await confirmBox('Buy Bonus', `Start ${def.bonusTitle ? 'the bonus' : 'the free spins'} now for ${st.fmt(cost)} (${g.buyCost}× your stake of ${st.fmt(bet)})?`, 'Buy')) return;
      sfx.bonus(); doSpin({ buy: true }); return;
    }
    if (!await confirmBox('Buy Bonus', `Start ${FREE_SPINS.count} free spins now for ${st.fmt(cost)} (${g.buyCost}× your stake of ${st.fmt(bet)})?`, 'Buy')) return;
    if (mode === 'demo') {
      if (S.guest.demo < cost) { toast('Not enough play balance.', 'red'); return; }
      S.guest.demo = st.round2(S.guest.demo - cost); demoGamble = 0; demoFeature = { bet, left: FREE_SPINS.count, total: FREE_SPINS.count, done: 0, win: 0 }; st.save();
    } else { try { await st.api('buy', { game: g.id, bet }); } catch (e) { toast(e.message, 'red'); return; } }
    render(); sfx.bonus(); setTimeout(doSpin, 500);
  }

  // ---------- events ----------
  root.addEventListener('click', e => {
    syncMusic();                               // music starts with the first tap (browsers need a gesture)
    const t = e.target;
    if (t.closest('[data-switchg]')) { if (busy || feature() || auto > 0 || gambling) { toast('Wait until this round is over.'); return; } sfx.click(); openSwitcher(g, { demo: mode === 'demo', bet }); return; }
    if (t.closest('[data-goals]')) { sfx.click(); if (!busy) { albNew = false; render(); goalsPanel({ g, mode, replay, board: lb }); } else toast('Wait until this round is over.'); return; }
    if (t.closest('[data-full]')) { sfx.click(); if (autoFull && t.closest('.fullx')) { autoFull = false; setFull(false); return; } if (autoFull) { autoFull = false; full = false; } full ? history.back() : openFull(); return; }
    if (t.closest('[data-home]')) { leave(); return; }
    if (t.closest('[data-spin]')) { sfx.click(); if (auto > 0) { auto = 0; render(); if (!busy) return; } doSpin(); return; }
    if (t.closest('[data-auto]')) { sfx.click(); autoPick(); return; }
    if (t.closest('[data-right]')) { if (gambling) return; sfx.click(); if (gambleable() > 0 && !busy && !feature()) gamble(); else coins(); return; }
    const sb = t.closest('[data-stake]'); if (sb && !sb.disabled) { setBet(+sb.dataset.stake); sfx.click(); render(); return; }
    const mb = t.closest('[data-mode]');
    if (mb && !busy && !feature()) {
      if (mb.dataset.mode === 'real' && !st.me()) { toast('Log in to play with your account balance.'); go('#/auth?next=' + encodeURIComponent('#/game/' + g.id)); return; }
      mode = mb.dataset.mode; lastWin = 0; render(); resumeOpen(); return;
    }
    if (t.closest('[data-info]')) return info();
    if (t.closest('[data-settings]')) return settingsBox();
    if (t.closest('[data-sound]')) { set.sound = !set.sound; st.save(); render(); syncMusic(); return; }
    if (t.closest('[data-prevbet]')) { if (prevBet && !busy) { setBet(prevBet); sfx.click(); render(); } return; }
    if (t.closest('[data-speedbtn]')) { e.preventDefault(); e.stopPropagation(); set.speed = set.speed >= 3 ? 1 : (set.speed || 1) + 1; st.save(); paintSpeed(); sfx.click(); return; }
    if (t.closest('[data-usefree]')) { set.useFree = !set.useFree; st.save(); render(); return; }
    if (t.closest('[data-buy]')) { buyBonus(); return; }
    // r36.9: no Ante Bet button any more
  });
  const say = t => { const l = q('[data-live]'); if (l) { l.textContent = ''; setTimeout(() => { l.textContent = t; }, 30); } };   // screen-reader announcement
  const onKey = e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea,select,.modal,.rg-ov,.bigwin2,button:not([data-spin])')) return;
    if (e.code === 'Space') { e.preventDefault(); doSpin(); return; }
    if (e.code === 'KeyM') { e.preventDefault(); set.sound = !set.sound; st.save(); render(); syncMusic(); say(set.sound ? 'Sound on' : 'Sound off'); return; }
    if ((e.code === 'ArrowUp' || e.code === 'ArrowDown') && !busy && !feature() && auto === 0) {
      e.preventDefault(); const nb = stepStake(ladder, bet, e.code === 'ArrowUp' ? 1 : -1);
      if (nb !== bet) { setBet(nb); render(); say(`Stake ${st.fmt(nb)}`); } else say(`Stake ${st.fmt(bet)}, ${e.code === 'ArrowUp' ? 'highest' : 'lowest'} available`);
    }
  };
  document.addEventListener('keydown', onKey);
  const unsub = st.onChange(() => { paintPools(); if (!busy) render(); });
  // Size the reels to the room that is really left on this screen, so every game shows them as big as
  // possible without the buttons below running into the bottom bar (small phones included).
  let fitW = 0, fitT = 1; root.classList.toggle('rows7', ROWS > 6);
  function fit() {
    const body = q('.g-body'), m = q('.machine'), reels = q('[data-reels]');
    if (!body || !m || ctl.running) return;
    const cs = getComputedStyle(body), gap = parseFloat(cs.rowGap) || 8;
    const pc = root.classList.contains('anyw') && innerWidth >= 1000 && innerWidth > innerHeight && innerHeight >= 600;   // r36.98: on a computer the 6×5 games have their controls beside the reels
    const others = [...body.children].filter(e => e !== m && !e.hidden && e.offsetParent !== null);
    const used = others.reduce((a, e) => a + e.getBoundingClientRect().height, 0) + gap * others.length;
    let availH = body.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - used - 4;
    const asp = COLS / (HIGH * 1.017), innerW = body.clientWidth - 16;
    // r36.92: the reels take the whole width of the screen in every slot. The painted frame is drawn as a slim band around
    // them (FT px, `border-image` in app.css) instead of growing with the picture, and the controls give way step by step
    const W = body.clientWidth, side0 = pc || root.classList.contains('full') && innerWidth > innerHeight && innerHeight < 600;   // a phone on its side: the controls stand beside the reels
    if (side0) availH = body.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - 4;
    const FT = FR ? Math.round(Math.max(11, Math.min(20, Math.min(W, 640) * .034))) : 6, maxW = full || pc ? 900 : 620;
    const wide = side0 ? W - (pc ? 300 : 186) - FT * 2 : W - FT * 2 + (FR && innerW < 700 ? 6 : -2);   // on a phone the outer edge of the frame may touch the edge of the screen
    let w = Math.max(150, Math.floor(Math.min(wide, maxW, (availH - FT * 2) * asp)));
    const lvl = root.classList.contains('tight') ? 2 : root.classList.contains('compact') ? 1 : 0;
    if (lvl < 2 && w < Math.min(wide, maxW) - 1 && innerW < 700 && !side0) { root.classList.add(lvl ? 'tight' : 'compact'); fitW = 0; return requestAnimationFrame(fit); }
    // a wide board (3 rows) on a tall phone: the rows get taller with a part of the height that is still free
    // a short phone: the rows get a little lower instead, so the board still goes from one side to the other
    let tall = 1; if (innerW < 700 && !side0) { if (w < Math.min(wide, maxW) - 1) { const w2 = Math.floor(Math.min(wide, maxW, w / (COLS === 3 ? .7 : ROWS > 5 ? .72 : COLS > 5 ? .75 : .78))); tall = w / w2; w = w2; } else tall = Math.min(1.2, Math.max(1, 1 + (availH - FT * 2 - w / asp) * .72 / (w / asp))); }
    if (Math.abs(w - fitW) < 2 && Math.abs(tall - fitT) < .02) return;
    fitW = w; fitT = tall; reels.style.aspectRatio = `${COLS}/${(HIGH * 1.017 * tall).toFixed(3)}`;
    if (FR) { m.style.setProperty('--mw', w + 'px'); m.style.setProperty('--ft', FT + 'px'); }
    else { reels.style.width = w + 'px'; reels.style.margin = '0 auto'; }
  }
  // Redraw the board only when the reel box really changed size; a redraw in the middle of a win would
  // put expanded wild reels back to their single symbols.
  let roW = 0;
  const ro = new ResizeObserver(() => { fit(); const b = q('[data-reels]').getBoundingClientRect(), w = Math.round(b.width) * 4000 + Math.round(b.height); if (w !== roW && !ctl.running && !busy) { roW = w; if (touched) drawStatic(); else paintLast(); } });
  ro.observe(q('[data-reels]')); ro.observe(q('.g-body')); ro.observe(q('.status'));   // the free-spins switch in the status row takes height too
  fit();

  if (last) useLast(last); { const kb = keptBet(ladder); if (kb) bet = kb; }   // r36.99: the stake brought along from another slot
  const paintLast = () => { drawStatic(); if (last?.bl && def?.token) bellLabels({ bells: last.bl }, last.s || bet, last.k || 1); };
  paintLast(); paintPools(); render();
  if (last && lastWin) q('[data-win]').textContent = st.fmt(lastWin);
  if (mode === 'real') st.api('lastGame', { game: g.id }, { timeout: 8000 }).then(r => { if (!alive || touched || busy || !okLast(r.last) || r.last.t <= (last?.t || 0) - 3000 || (last && JSON.stringify(last.g) === JSON.stringify(r.last.g))) return; useLast(r.last); paintLast(); render(); if (lastWin) q('[data-win]').textContent = st.fmt(lastWin); }).catch(() => {});
  loadAndTeach();

  // ---------- loading screen (first visit of this game in a session) and first-time tutorial ----------
  async function loadAndTeach() {
    const syms = new Set([...(def ? Object.keys(def.symbols) : []), ...grid.flat(), ...(def ? stripsOf(def) : reels).flat(2)].filter(x => typeof x === 'string'));
    const srcs = [...[...syms].map(symSrc), reg.background, FR?.img, '/img/ui/coin.webp', '/img/ui/back-to-game.webp', ...['speed-1', 'speed-2', 'speed-3', 'spin', 'stop', 'x2', 'coins', 'auto', 'g-mute'].map(n => `img/skin/${n}.webp`)].filter(Boolean);
    const auto = navigator.webdriver && !location.hash.includes('intro');   // automated checks skip the intro
    let seen = auto; try { seen = seen || sessionStorage.getItem('vg-ld-' + g.id) === '1'; } catch {}
    let ov = null;
    if (!seen) {
      ov = document.createElement('div'); ov.className = 'gload' + (g.skin ? ' skin' : ''); if (g.skin) ov.style.setProperty('--glart', `url(/assets/games/skins/load-${g.skin}.webp)`);   // r36.29: the game's own loading art
      ov.innerHTML = `<div class="gl-in"><span class="gl-glow" aria-hidden="true"></span><img class="gl-logo" src="img/logo-sm.webp" alt="Vegas Games" width="360" height="236"><b>${esc(g.title)}</b><div class="gl-bar"><i data-glp></i></div><small data-glt>LOADING 0%</small></div>`;
      root.append(ov);
    }
    let n = 0; const t0 = performance.now();
    const one = src => new Promise(res => { const im = new Image(); im.decoding = 'async'; im.onload = () => (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(res); im.onerror = res; im.src = src; })
      .then(() => { n++; if (ov) { const p = Math.round(n / srcs.length * 100); ov.querySelector('[data-glp]').style.width = p + '%'; ov.querySelector('[data-glt]').textContent = `LOADING ${p}%`; } });
    await Promise.race([Promise.all(srcs.map(one)), wait(9000)]);
    if (ov) {
      await wait(Math.max(0, 1300 - (performance.now() - t0)));
      try { sessionStorage.setItem('vg-ld-' + g.id, '1'); } catch {}
      ov.classList.add('out'); setTimeout(() => ov.remove(), 450); await wait(300);
    }
    if (!alive) return;
    let done = auto; try { done = done || localStorage.getItem('vg-tut') === '1'; } catch {}
    if (!done && !busy) tutorial();
  }
  function tutorial() {
    const steps = [
      ['[data-qbets]', 'Choose your stake', 'Tap an amount. The stake is the cost of one spin.'],
      ['[data-spin]', 'Spin', 'Tap to spin. Tap again while the reels turn to stop them sooner.'],
      ['[data-speedbtn]', 'Spin speed', 'Tap to switch Normal → Fast → Turbo. More arrows, faster spins.'],
      ['[data-auto]', 'Autoplay', 'Let the game spin for you a set number of times.'],
      ['[data-info]', 'Paytable and rules', 'See what every symbol pays and how the bonus works.']
    ].filter(([sel]) => { const e = q(sel); return e && e.offsetParent; });
    let i = 0;
    const o = document.createElement('div'); o.className = 'gtut'; root.append(o);
    const finish = () => { try { localStorage.setItem('vg-tut', '1'); } catch {} o.remove(); };
    const show = () => {
      if (i >= steps.length) return finish();
      const [sel, title, text] = steps[i], r = q(sel).getBoundingClientRect(), R = root.getBoundingClientRect(), pad = 8;
      const top = r.top - R.top - pad, h = r.height + pad * 2, below = top + h + 150 < R.height;
      o.innerHTML = `<div class="gt-hole" style="left:${r.left - R.left - pad}px;top:${top}px;width:${r.width + pad * 2}px;height:${h}px"></div>
        <div class="gt-box" style="${below ? `top:${top + h + 12}px` : `bottom:${R.height - top + 12}px`}"><small>${i + 1} / ${steps.length}</small><b>${title}</b><p>${text}</p>
        <div class="gt-b"><button class="btn btn-ghost btn-sm" data-tskip>Skip</button><button class="btn btn-gold btn-sm" data-tnext>${i === steps.length - 1 ? 'Start playing' : 'Next'}</button></div></div>`;
    };
    o.addEventListener('click', e => { if (e.target.closest('[data-tskip]')) return finish(); if (e.target.closest('[data-tnext]')) { i++; sfx.click(); show(); } });
    show();
  }
  // free-spins banner: shown at the same moment and for as long as the old notice
  let fsbT = 0;
  if (mode === 'real' && acct()?.freeSpins > 0) {
    const bn = q('[data-fsban]'); bn.hidden = false; syncFree(acct().freeSpins);
    fsbT = setTimeout(() => { bn.classList.add('out'); setTimeout(() => { bn.hidden = true; bn.classList.remove('out'); }, 300); }, 3200);
  }
  if (feature()) setTimeout(() => alive && !busy && doSpin(), 900);
  // an open bonus (chest pick / vault) is restored exactly as it was left
  async function resumeOpen() {
    if (!def?.resolve || busy) return;
    const p = mode === 'demo' ? S.guest.pending?.[g.id] : acct()?.pending?.[g.id];
    if (!p) return;
    busy = true; auto = 0; render();
    grid = p.round.steps[0].grid; ctl.draw(grid);
    q('[data-msg]').textContent = 'YOUR BONUS IS STILL OPEN'; sfx.bonus();
    await wait(700);
    const fin = await runPending(p.round, p.stake);
    if (!alive) return;
    busy = false;
    if (fin) { lastWin = fin.total; q('[data-win]').textContent = st.fmt(fin.total); q('[data-msg]').textContent = `ROUND WIN ${st.fmt(fin.total)}`; if (isBigWin(fin.total, p.stake)) celebrate(fin.total, p.stake); }
    setBal(mode === 'demo' ? S.guest.demo : st.total(acct()));
    render();
  }
  setTimeout(resumeOpen, 400);
  root.__jackpot = jackpotWin; root.__celebrate = celebrate;   // lets tests force a result of any size
  // r37.13 a tournament on this slot: your place on the trophy button, refreshed while you play
  import('./livetour.js').then(m => { if (alive) lb = m.liveBoard(g, q('[data-goals]')); }).catch(() => {});
  return { destroy() { alive = false; lb?.stop(); endAmbient(); holdMusic.stop(); removeEventListener('popstate', onPop); document.removeEventListener('fullscreenchange', onFs); if (full && fsEl()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {}); auto = 0; window.removeEventListener('vg:pause', onPause); setBusyProbe(null); endGameTally(); useGameSound(null); clearInterval(cycleTimer); unsub(); ro.disconnect(); ctl.destroy(); document.removeEventListener('keydown', onKey); root.remove(); document.body.style.overflow = ''; } };
}

// Painted frame drawn around the reels (not the reels squeezed inside the frame), so every game gets
// the same large reel area; the frame's window insets are kept as fractions of the reel box.
function frameVars(FR, COLS, ROWS) {
  const asp = COLS / (ROWS * 1.017);
  const L = FR.il / (1 - FR.il - FR.ir), R = FR.ir / (1 - FR.il - FR.ir), T = FR.it / (1 - FR.it - FR.ib), B = FR.ib / (1 - FR.it - FR.ib);
  // r36.92 slices of the picture for the slim frame. New frames are clear in the middle: a larger slice keeps the corner stones whole.
  // The older ones carry the board inside, so they are cut exactly at the window
  const k = FR.il > .0845 && FR.aspect !== 1.6483 ? 1.75 : 1, pc = v => (v * k * 100).toFixed(2) + '%';
  return `--frame:url(${FR.img});--sl:${pc(FR.it)} ${pc(FR.ir)} ${pc(FR.ib)} ${pc(FR.il)};--sk:${k};--rep:${k > 1 ? 'round' : 'stretch'};--L:${L.toFixed(4)};--R:${R.toFixed(4)};--T:${T.toFixed(4)};--B:${B.toFixed(4)};--asp:${asp.toFixed(4)};--vt:${(1 + T + B).toFixed(4)}`;
}

// Switch with clear ON / OFF positions (used under the reels, in the stake drawer and in the settings)
function sw2(attr, on, label) {
  return `<button type="button" class="sw2" role="switch" ${attr} aria-checked="${!!on}" aria-label="${label}"><span class="sw2-on" aria-hidden="true">ON</span><span class="sw2-off" aria-hidden="true">OFF</span><i aria-hidden="true"></i></button>`;
}

// r36.30 "Share my win": a square picture (Canva frame + the game's cover + the win) to send on WhatsApp or post on
// Instagram; the phone's share sheet when it can share files, else a download. Made on the phone, nothing is uploaded.
export async function shareWin(g, reg, win, name) {
  const load = src => new Promise((res, rej) => { const im = new Image(); im.onload = () => res(im); im.onerror = rej; im.src = src; });
  const S = 1080, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
  x.drawImage(await load('/assets/games/skins/share-bg.webp'), 0, 0, S, S);
  try { const cv = await load('/' + String(reg.coverImage || '').replace(/^\//, '')); const h = 440, w = h * cv.width / cv.height; x.save(); x.shadowColor = '#000a'; x.shadowBlur = 30; x.drawImage(cv, (S - w) / 2, 220, w, h); x.restore(); } catch {}
  try { const lg = await load('/img/logo-sm.webp'); x.drawImage(lg, (S - 240) / 2, 30, 240, 240 * lg.height / lg.width); } catch {}
  const grad = y => { const gr = x.createLinearGradient(0, y - 60, 0, y + 10); gr.addColorStop(0, '#fff7cf'); gr.addColorStop(.5, '#ffd34a'); gr.addColorStop(1, '#c98a18'); return gr; };
  x.textAlign = 'center'; x.lineJoin = 'round';
  const text = (t, y, size, fill) => { x.font = `900 ${size}px Oswald, Impact, 'Arial Black', sans-serif`; x.lineWidth = size / 7; x.strokeStyle = '#3a0a00'; x.strokeText(t, S / 2, y); x.fillStyle = fill || grad(y); x.fillText(t, S / 2, y); };
  try { const a = ART[name], im = a && await load(`/assets/ui/win/${a}.webp`); if (!im) throw 0; const w = 165 * im.width / im.height; x.drawImage(im, (S - w) / 2, 640, w, 165); } catch { text(name, 790, 96); } text(st.fmt(win), 900, 110); text(g.title.toUpperCase(), 975, 44, '#fff2cf');
  x.font = '600 28px sans-serif'; x.fillStyle = '#f3e7c9'; x.fillText(location.host, S / 2, 1040);
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .9)), file = new File([blob], `vegas-games-${g.id}-win.jpg`, { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file], text: `${name} on ${g.title}!` }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = file.name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000);
  toast('Picture saved. Share it from your gallery.');
}
