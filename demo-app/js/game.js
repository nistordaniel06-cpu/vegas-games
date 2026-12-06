// Full-screen slot view: jackpot meters, 5x3 reels, stakes, spin/autoplay/speed, gamble x2, free spins, Buy Bonus, paytable.
import { GAMES, JACKPOTS, TIERS, TIER_ODDS, STAKES, SYMBOL_NAMES } from './data.js';
import { buildReels, spin, LINES, PAYS, SCATTER_PAYS, FREE_SPINS, gambleDraw, rng } from './engine.js';
import * as st from './store.js';
import { sfx } from './sound.js';
import { I } from './icons.js';
import { $, $$, esc, art, toast, modal, confirmBox, confetti, go } from './ui.js';

const SPEED = { 1: 1, 2: .55, 3: .28 };
let current = null;

export function closeGame() { current?.destroy(); current = null; }

export function openGame(id, opts = {}) {
  const g = GAMES.find(x => x.id === id);
  if (!g) { go('#/slots'); return; }
  closeGame();
  current = mount(g, opts);
}

function mount(g, opts) {
  const reels = buildReels(g);
  const S = st.state(), set = st.settings();
  let mode = opts.demo || !st.me() ? 'demo' : 'real';
  let bet = Number(localStorage.getItem('vg-demo-bet')) || 0.2;
  if (!STAKES.includes(bet)) bet = 0.2;
  let busy = false, quick = false, auto = 0, lastWin = 0, gambleable = 0, feature = null, useFree = true, alive = true;
  let grid = reels.map(strip => [0, 1, 2].map(k => strip[k]));
  let shownBalance = null, cycleTimer = 0;

  const root = document.createElement('section');
  root.className = 'game';
  root.setAttribute('aria-label', g.title);
  root.style.setProperty('--g1', g.colors[0]); root.style.setProperty('--g2', g.colors[1]);
  root.innerHTML = `
  <div class="g-top">
    <button class="back" data-back aria-label="Back to lobby">${I.back}</button>
    <div class="t"><img src="img/logo-sm.webp" alt="Vegas Games"><span>${esc(g.title)}</span></div>
    <div class="mode" role="group" aria-label="Play mode"><button data-mode="demo">Demo</button><button data-mode="real">Real</button></div>
    <a class="btn btn-gold btn-sm" href="#/wallet" data-topup aria-label="Get credits">+ CR</a>
  </div>
  <div class="g-body">
    <div class="jmeters" aria-label="${esc(JACKPOTS[g.jackpot].name)}">${TIERS.map(t => `<div class="meter ${t}"><small>${t.toUpperCase()}</small><b data-jp="${t}">…</b></div>`).join('')}</div>
    <div class="machine">
      <div class="fsbar" data-fsbar hidden></div>
      <div class="reels" data-reels>${[0, 1, 2, 3, 4].map(r => `<div class="reel"><div class="strip" data-strip="${r}"></div></div>`).join('')}</div>
      <svg class="linesvg" viewBox="0 0 500 300" preserveAspectRatio="none" data-lines></svg>
    </div>
    <div class="status" aria-live="polite">
      <div><small>BALANCE</small><b data-bal>…</b></div>
      <div class="msg" data-msg>GOOD LUCK!</div>
      <div class="r"><small>LAST WIN</small><b data-win>0.00</b></div>
    </div>
    <div class="fsuse" data-fsuse hidden><span data-fstext></span><button class="switch" role="switch" data-usefree aria-label="Use free spins"></button></div>
    <div class="stakes" role="group" aria-label="Stake">${STAKES.map(v => `<button data-stake="${v}"><small>STAKE</small>${st.fmt(v)}</button>`).join('')}</div>
    <div class="ctrl">
      <button class="rbtn green" data-auto aria-label="Autoplay">${I.auto}<span class="lbl2">AUTO</span></button>
      <button class="spinbtn" data-spin aria-label="Spin">${I.spin}</button>
      <button class="rbtn" data-gamble aria-label="Gamble x2" disabled>x2<span class="lbl2">GAMBLE</span></button>
    </div>
  </div>
  <div class="util">
    <button data-home aria-label="Lobby">${I.home}</button>
    <button data-info aria-label="Paytable and rules">${I.info}</button>
    <button data-sound aria-label="Sound"></button>
    <button class="spd" data-speed aria-label="Spin speed"></button>
    ${g.buy ? `<button class="buybtn" data-buy>BUY BONUS</button>` : ''}
    <button data-settings aria-label="Settings">${I.gear}</button>
  </div>`;
  document.body.append(root);
  document.body.style.overflow = 'hidden';

  const q = s => root.querySelector(s);
  const cellH = () => q('.reel').clientHeight / 3;

  // ---------- balance ----------
  const acct = () => st.me();
  const balance = () => mode === 'demo' ? S.guest.demo : st.total(acct());
  function setBalanceDisplay(v) { shownBalance = v; q('[data-bal]').textContent = st.fmt(v); }

  // ---------- reels ----------
  const symHTML = s => `<div class="sym" data-s="${s}"><img src="${art(s)}" alt="${esc(SYMBOL_NAMES[s] || s)}"></div>`;
  function drawStatic() {
    const h = cellH();
    root.style.setProperty('--cell', h + 'px');
    grid.forEach((col, r) => { const sEl = q(`[data-strip="${r}"]`); sEl.style.transition = 'none'; sEl.style.transform = 'translateY(0)'; sEl.innerHTML = col.map(symHTML).join(''); });
  }
  function animate(next, expanded) {
    clearLines();
    const h = cellH(), f = SPEED[set.speed] || 1;
    root.style.setProperty('--cell', h + 'px');
    const ends = [];
    next.forEach((col, r) => {
      const sEl = q(`[data-strip="${r}"]`), strip = reels[r], fill = 14 + r * 4;
      const filler = Array.from({ length: fill }, () => strip[Math.floor(rng() * strip.length)]);
      sEl.innerHTML = [...col, ...filler, ...grid[r]].map(symHTML).join('');
      sEl.style.transition = 'none';
      sEl.style.transform = `translateY(${-(fill + 3) * h}px)`;
      sEl.getBoundingClientRect();
      const dur = (600 + r * 220) * f;
      sEl.style.transition = `transform ${dur}ms cubic-bezier(.2,.75,.25,1.03)`;
      sEl.style.transform = 'translateY(0)';
      ends.push(new Promise(res => { const t = setTimeout(res, dur + 40); sEl.addEventListener('transitionend', () => { clearTimeout(t); res(); }, { once: true }); }).then(() => { if (alive) { sfx.stop(); sEl.innerHTML = col.map(symHTML).join(''); sEl.style.transition = 'none'; sEl.style.transform = 'translateY(0)'; } }));
    });
    grid = next;
    return Promise.all(ends).then(() => {
      expanded.forEach(r => { q(`[data-strip="${r}"]`).innerHTML = ['clover', 'clover', 'clover'].map(symHTML).join(''); q(`[data-strip="${r}"]`).parentElement.classList.add('exp'); });
    });
  }
  function speedUp() {
    $$('.strip', root).forEach(sEl => {
      const m = getComputedStyle(sEl).transform;
      if (!m || m === 'none') return;
      sEl.style.transition = 'none'; sEl.style.transform = m; sEl.getBoundingClientRect();
      sEl.style.transition = 'transform 140ms ease-out'; sEl.style.transform = 'translateY(0)';
    });
  }

  // ---------- win display ----------
  function clearLines() {
    clearInterval(cycleTimer);
    q('[data-lines]').innerHTML = '';
    $$('.sym', root).forEach(e => e.classList.remove('win', 'dim'));
    $$('.reel', root).forEach(e => e.classList.remove('exp'));
  }
  const cellEl = (r, row) => q(`[data-strip="${r}"]`).children[row];
  function showWins(res) {
    const all = [...res.wins, ...(res.scatter ? [{ ...res.scatter, scatter: true }] : [])];
    if (!all.length) return;
    let i = 0;
    const show = () => {
      const w = all[i % all.length]; i++;
      $$('.sym', root).forEach(e => { e.classList.add('dim'); e.classList.remove('win'); });
      w.cells.forEach(([r, row]) => { const e = cellEl(r, row); e?.classList.remove('dim'); e?.classList.add('win'); });
      const svg = q('[data-lines]');
      svg.innerHTML = w.line != null ? `<polyline vector-effect="non-scaling-stroke" points="${LINES[w.line].map((row, r) => `${(r + .5) * 100},${(row + .5) * 100}`).join(' ')}"/>` : '';
      const name = (SYMBOL_NAMES[w.sym] || w.sym).replace(/ \(.*\)/, '');
      q('[data-msg]').textContent = w.scatter ? `${w.count} × ${name} scatter = ${st.fmt(w.amount)}`
        : w.ways ? `${w.count} × ${name} · ${w.ways} ways = ${st.fmt(w.amount)}`
        : `Line ${w.line + 1} · ${w.count} × ${name} = ${st.fmt(w.amount)}`;
    };
    show();
    if (all.length > 1) cycleTimer = setInterval(show, 1100);
  }

  // ---------- jackpot meters ----------
  function paintPools() { const p = st.pools()[g.jackpot]; TIERS.forEach(t => { q(`[data-jp="${t}"]`).textContent = st.fmt(p[t]); }); }

  // ---------- render controls ----------
  function render() {
    const a = acct();
    $$('[data-mode]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    $$('[data-stake]', root).forEach(b => { b.setAttribute('aria-pressed', String(+b.dataset.stake === bet)); b.disabled = busy || !!feature || auto > 0; });
    if (!busy) setBalanceDisplay(balance());
    q('[data-win]').textContent = st.fmt(lastWin);
    const sp = q('[data-spin]');
    sp.classList.toggle('stop', busy || auto > 0);
    sp.innerHTML = busy || auto > 0 ? 'STOP' : I.spin;
    sp.setAttribute('aria-label', busy ? 'Stop reels' : auto > 0 ? 'Stop autoplay' : 'Spin');
    const ab = q('[data-auto]');
    ab.innerHTML = (auto > 0 ? `<span style="color:#9cff5a;font:800 18px/1 var(--fd)">${auto === Infinity ? '∞' : auto}</span>` : I.auto) + '<span class="lbl2">AUTO</span>';
    q('[data-gamble]').disabled = busy || !gambleable || auto > 0 || !!feature;
    q('[data-sound]').innerHTML = set.sound ? I.sound : I.mute;
    const spd = q('[data-speed]'); spd.dataset.s = set.speed; spd.textContent = { 1: '▸▸', 2: '▸▸▸', 3: '▸▸▸▸' }[set.speed];
    spd.setAttribute('aria-label', 'Spin speed: ' + { 1: 'normal', 2: 'fast', 3: 'turbo' }[set.speed]);
    const fsb = q('[data-fsbar]');
    fsb.hidden = !feature; if (feature) fsb.textContent = `FREE SPINS ${feature.done}/${feature.total} · x${FREE_SPINS.mult}`;
    const fu = q('[data-fsuse]'), haveFree = mode === 'real' && a && a.freeSpins > 0 && !feature;
    fu.hidden = !haveFree;
    if (haveFree) { q('[data-fstext]').textContent = `🎁 ${a.freeSpins} free spins at 0.20 CR`; q('[data-usefree]').setAttribute('aria-checked', String(useFree)); }
    const buy = q('[data-buy]'); if (buy) { buy.disabled = busy || !!feature || auto > 0; buy.innerHTML = `BUY<br>${st.fmt(g.buyCost * bet)}`; buy.setAttribute('aria-label', `Buy bonus for ${st.fmt(g.buyCost * bet)} CR`); }
  }

  // ---------- spin ----------
  async function doSpin() {
    if (busy) { quick = true; speedUp(); return; }
    const a = acct();
    if (mode === 'real') {
      if (!a) { go('#/auth'); return; }
      if (a.breakUntil > Date.now()) { toast('You are on a break until ' + new Date(a.breakUntil).toLocaleString('en-GB') + '.', 'red'); auto = 0; render(); return; }
    }
    let stake = bet, free = false, mult = 1;
    if (feature) { stake = feature.bet; free = true; mult = FREE_SPINS.mult; }
    else if (mode === 'real' && useFree && a.freeSpins > 0) { stake = a.fsStake || 0.2; free = 'reward'; }
    if (!free) {
      if (mode === 'demo') {
        if (S.guest.demo < stake) { S.guest.demo = 5000; toast('Demo balance refilled to 5,000 CR.'); }
        S.guest.demo = st.round2(S.guest.demo - stake);
      } else if (!st.debit(a, stake)) {
        auto = 0; render();
        toast('Not enough credits. Add free credits in your wallet.', 'red');
        return;
      }
    } else if (free === 'reward') a.freeSpins--;
    gambleable = 0; busy = true; quick = false;
    const before = balance();
    sfx.spin();
    const res = spin(g, reels, stake, { mult });
    const win = res.total;
    // settle at once, show after the reels stop
    if (mode === 'demo') S.guest.demo = st.round2(S.guest.demo + win);
    else {
      st.credit(a, win);
      a.spins.unshift({ at: Date.now(), game: g.id, stake: free ? 0 : stake, win, note: free === 'reward' ? 'Free spin' : feature ? 'Bonus free spin' : '' });
      a.spins = a.spins.slice(0, 300);
      if (!free) st.contribute(g.jackpot, stake);
      st.trackSpin(a, g, stake, win, !!free);
    }
    let jp = null;
    if (mode === 'real' && !free && rng() < 0.0006 + stake * 0.0002) {
      let x = rng() * 100; jp = TIERS.find(t => (x -= TIER_ODDS[t]) < 0) || 'mini';
    }
    if (feature) { feature.done++; feature.left--; feature.win = st.round2(feature.win + win); }
    if (res.freeSpins) {
      if (feature) { feature.left += res.freeSpins; feature.total += res.freeSpins; }
      else feature = { bet: stake, left: res.freeSpins, total: res.freeSpins, done: 0, win: 0 };
    }
    st.save();
    setBalanceDisplay(before);
    q('[data-msg]').textContent = feature ? 'FREE SPINS!' : 'GOOD LUCK!';
    render();
    await animate(res.grid, res.expanded);
    if (!alive) return;
    busy = false;
    lastWin = win;
    if (win > 0) {
      sfx.win(win >= stake * 10); showWins(res);
      if (!feature && !res.freeSpins) gambleable = win;
      if (win >= stake * 20) bigWin(win);
    } else if (!feature) q('[data-msg]').textContent = 'PLACE YOUR STAKE';
    if (res.freeSpins) { sfx.jackpot(); toast(`${res.freeSpins} free spins! Wins x${FREE_SPINS.mult}.`); }
    if (jp) await jackpotWin(jp);
    if (feature && feature.left <= 0) {
      const tot = feature.win; feature = null;
      await new Promise(r => setTimeout(r, 600));
      showFeatureEnd(tot);
    }
    render();
    if (feature) { setTimeout(() => alive && !busy && doSpin(), 700 * (SPEED[set.speed] || 1)); return; }
    if (auto > 0) {
      if (auto !== Infinity) auto--;
      render();
      if (auto > 0) setTimeout(() => alive && auto > 0 && !busy && doSpin(), (win > 0 ? 1100 : 350) * (SPEED[set.speed] || 1));
    }
  }

  function bigWin(win) {
    const o = document.createElement('div'); o.className = 'bigwin';
    o.innerHTML = `<b>BIG WIN</b><span>${st.fmt(win)} CR</span>`;
    q('.machine').append(o); setTimeout(() => o.remove(), 2200);
  }
  function showFeatureEnd(tot) {
    const o = document.createElement('div'); o.className = 'bigwin';
    o.innerHTML = `<b>FREE SPINS WIN</b><span>${st.fmt(tot)} CR</span>`;
    q('.machine').append(o); setTimeout(() => o.remove(), 2600);
  }

  async function jackpotWin(tier) {
    const a = acct(), amount = st.awardJackpot(g.jackpot, tier);
    st.credit(a, amount); st.addTx(a, 'Jackpot', amount, `${tier.toUpperCase()} · ${JACKPOTS[g.jackpot].name}`);
    st.note(`You won the ${tier.toUpperCase()} jackpot: ${st.fmt(amount)} CR!`);
    st.save(); auto = 0; sfx.jackpot(); confetti();
    await new Promise(res => modal(`${tier.toUpperCase()} JACKPOT!`, `<div style="text-align:center"><img src="${art(JACKPOTS[g.jackpot].icon)}" alt="" style="width:90px;margin:0 auto"><p style="font:800 40px/1.1 var(--fd)" class="goldtext">${st.fmt(amount)} CR</p><p class="muted">${esc(JACKPOTS[g.jackpot].name)} · added to your balance</p><button class="btn btn-gold btn-block" data-close>Collect</button></div>`, null, res));
    setBalanceDisplay(balance());
  }

  // ---------- gamble x2 ----------
  function gamble() {
    if (!gambleable || busy) return;
    let amount = gambleable, left = 5, wait = false;
    gambleable = 0; clearLines();
    if (mode === 'demo') S.guest.demo = st.round2(S.guest.demo - amount); else { const a = acct(); st.debit(a, amount); st.addTx(a, 'Gamble', -amount, g.title); }
    st.save(); render();
    let hist = []; try { hist = JSON.parse(localStorage.getItem('vg-demo-ghist') || '[]'); } catch {}
    const o = document.createElement('div'); o.className = 'gamble'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-label', 'Gamble');
    root.append(o);
    const paint = (card, flip, winTxt) => {
      o.innerHTML = `<small class="muted" style="font:800 12px/1 var(--fd);letter-spacing:.1em">HISTORY</small>
      <div class="hist"><img src="${art('back-red')}" alt="">${hist.slice(0, 5).map(c => `<img src="${art(c === 'red' ? 'face-heart' : 'face-spade')}" alt="${c}">`).join('')}</div>
      <div style="position:relative"><div class="gcard ${flip ? 'flip' : ''}"><div class="in"><div class="b"></div><div class="f" style="background-image:url(${art(card === 'red' ? 'face-heart' : 'face-spade')})"></div></div></div>
      ${winTxt ? `<div style="position:absolute;inset:0;display:grid;place-items:center"><span class="gwin">${winTxt}</span></div>` : ''}</div>
      <div class="gamts"><div><b>${st.fmt(amount)}</b><small>CURRENT WIN</small></div><div><b>${st.fmt(amount * 2)}</b><small>GAMBLE TO WIN</small></div></div>
      <div class="muted" style="font:800 13px/1 var(--fd);letter-spacing:.06em">ATTEMPTS LEFT <span style="color:var(--gold-2)">${left}</span></div>
      <div class="gbtns" ${wait ? 'style="visibility:hidden"' : ''}>
        <button class="rbtn" data-pick="black" aria-label="Black">${`<img src="${art('suit-spade')}" alt="">`}</button>
        <button class="rbtn take spinbtn collect" data-take aria-label="Collect">${I.tray}</button>
        <button class="rbtn" data-pick="red" aria-label="Red">${`<img src="${art('suit-heart')}" alt="">`}</button>
      </div>
      <div class="muted" style="font-size:12px">Pick the colour of the next card. Right doubles the win, wrong loses it.</div>`;
    };
    const finish = () => {
      if (amount > 0) { if (mode === 'demo') S.guest.demo = st.round2(S.guest.demo + amount); else { const a = acct(); st.credit(a, amount); st.addTx(a, 'Gamble collect', amount, g.title); } sfx.coin(); }
      lastWin = amount; st.save(); o.remove(); render();
      q('[data-msg]').textContent = amount > 0 ? `COLLECTED ${st.fmt(amount)}` : 'PLACE YOUR STAKE';
    };
    o.addEventListener('click', e => {
      if (wait) return;
      if (e.target.closest('[data-take]')) return finish();
      const p = e.target.closest('[data-pick]'); if (!p) return;
      const card = gambleDraw(); wait = true; hist.unshift(card); hist = hist.slice(0, 8); localStorage.setItem('vg-demo-ghist', JSON.stringify(hist));
      paint(card, false);
      requestAnimationFrame(() => requestAnimationFrame(() => o.querySelector('.gcard').classList.add('flip')));
      setTimeout(() => {
        if (card === p.dataset.pick) {
          amount = st.round2(amount * 2); left--; sfx.win(false); paint(card, true, 'WIN');
          setTimeout(() => { wait = false; if (left <= 0) finish(); else paint(null, false); }, 1000);
        } else { amount = 0; sfx.lose(); paint(card, true); setTimeout(finish, 1300); }
      }, 500);
    });
    paint(null, false);
  }

  // ---------- autoplay ----------
  function autoPick() {
    if (auto > 0) { auto = 0; render(); return; }
    const old = q('.autopick'); if (old) { old.remove(); return; }
    const p = document.createElement('div'); p.className = 'autopick'; p.setAttribute('role', 'menu');
    p.innerHTML = [10, 25, 50, 100, '∞'].map(n => `<button data-n="${n}">${n}</button>`).join('');
    root.append(p);
    p.addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (!b) return; p.remove(); auto = b.dataset.n === '∞' ? Infinity : +b.dataset.n; render(); doSpin(); });
  }

  // ---------- info ----------
  function info() {
    const lineBet = bet / g.lines, wayBet = bet / 20, k = g.scale, unit = g.mode === 'ways' ? wayBet : lineBet;
    const syms = [...g.set].sort((a, b) => (PAYS[b][5] || 0) - (PAYS[a][5] || 0));
    const pay = s => Object.entries(PAYS[s]).sort((a, b) => b[0] - a[0]).map(([n, v]) => `<tr><td>${n}×</td><td>${st.fmt(v * unit * k)}</td></tr>`).join('');
    const scat = g.scatter ? `<div><img src="${art(g.scatter)}" alt=""><b>${SYMBOL_NAMES[g.scatter]}</b><table>${Object.entries(SCATTER_PAYS[g.scatter]).sort((a, b) => b[0] - a[0]).map(([n, v]) => `<tr><td>${n}×</td><td>${st.fmt(v * bet * k)}</td></tr>`).join('')}</table></div>` : '';
    const wild = g.wild ? `<div><img src="${art('clover')}" alt=""><b>Four-Leaf Clover</b><span class="muted" style="text-align:center">Wild on reels 2–4${g.expand ? ', expands to fill the reel' : ''}. Replaces all symbols except scatters.</span></div>` : '';
    const lines = g.mode === 'lines' ? `<h3 style="margin:18px 0 8px">Paylines (${g.lines})</h3><div class="lines-g">${LINES.slice(0, g.lines).map((l, i) => `<figure><svg viewBox="0 0 52 32">${[0, 1, 2, 3, 4].map(r => [0, 1, 2].map(row => `<rect x="${1 + r * 10}" y="${1 + row * 10}" width="9" height="9" rx="1.5" fill="${l[r] === row ? '#F5B82E' : '#2a2018'}"/>`).join('')).join('')}</svg>Line ${i + 1}</figure>`).join('')}</div>` : '';
    modal(g.title + ' · Paytable', `
      <p class="muted">Values in credits for the current stake of <b style="color:var(--ivory)">${st.fmt(bet)} CR</b>. ${g.mode === 'ways' ? 'All 243 ways pay from the leftmost reel, on adjacent reels.' : `Wins pay on ${g.lines} lines, left to right from the first reel.`}</p>
      <div class="paytbl">${wild}${scat}${syms.map(s => `<div><img src="${art(s)}" alt=""><b>${SYMBOL_NAMES[s]}</b><table>${pay(s)}</table></div>`).join('')}</div>
      ${lines}
      <h3 style="margin:18px 0 6px">Features</h3>
      <ul class="muted" style="padding-left:18px">
        ${g.freeSpins ? `<li>3 or more Dollar scatters award ${FREE_SPINS.count} free spins. All free-spin wins are multiplied by ${FREE_SPINS.mult}. Free spins can be retriggered.</li>` : ''}
        ${g.buy ? `<li>Buy Bonus starts the free spins at once for ${g.buyCost}× the stake.</li>` : ''}
        <li>Gamble x2: after a win, pick red or black. Guess the colour of the next card to double the win, up to 5 times.</li>
        <li>${esc(JACKPOTS[g.jackpot].name)}: GRAND, MAJOR, MINOR and MINI can drop at random on any paid spin in Real mode. The meters grow with every stake.</li>
        <li>Malfunction voids all pays and plays. Wins shown are added to the balance at the end of each spin.</li>
      </ul>
      <p class="notice">Vegas Games is a virtual-credits entertainment demo. Credits have no cash value and can't be bought or paid out.</p>`);
  }

  function settingsBox() {
    modal('Game settings', `
      <div class="row"><span>Sound effects</span><button class="switch" role="switch" data-s-sound aria-checked="${set.sound}"></button></div>
      <div class="row"><span>Spin speed</span><div style="display:flex;gap:6px">${[[1, 'Normal'], [2, 'Fast'], [3, 'Turbo']].map(([v, l]) => `<button class="chip" data-s-speed="${v}" aria-pressed="${set.speed === v}">${l}</button>`).join('')}</div></div>
      <div class="row"><span>Use free spins first</span><button class="switch" role="switch" data-s-free aria-checked="${useFree}"></button></div>`,
      b => b.addEventListener('click', e => {
        const t = e.target;
        if (t.closest('[data-s-sound]')) { set.sound = !set.sound; t.setAttribute('aria-checked', set.sound); }
        const sp = t.closest('[data-s-speed]'); if (sp) { set.speed = +sp.dataset.sSpeed; $$('[data-s-speed]', b).forEach(x => x.setAttribute('aria-pressed', String(x === sp))); }
        if (t.closest('[data-s-free]')) { useFree = !useFree; t.setAttribute('aria-checked', useFree); }
        st.save(); render();
      }));
  }

  async function buyBonus() {
    const cost = st.round2(g.buyCost * bet);
    if (mode === 'real' && !acct()) { go('#/auth'); return; }
    if (!await confirmBox('Buy Bonus', `Start ${FREE_SPINS.count} free spins now for ${st.fmt(cost)} CR (${g.buyCost}× your stake of ${st.fmt(bet)} CR)?`, 'Buy')) return;
    if (mode === 'demo') { if (S.guest.demo < cost) { toast('Not enough demo credits.', 'red'); return; } S.guest.demo = st.round2(S.guest.demo - cost); }
    else { const a = acct(); if (!st.debit(a, cost)) { toast('Not enough credits.', 'red'); return; } st.addTx(a, 'Buy Bonus', -cost, g.title); }
    feature = { bet, left: FREE_SPINS.count, total: FREE_SPINS.count, done: 0, win: 0 };
    st.save(); render(); sfx.jackpot();
    setTimeout(doSpin, 500);
  }

  // ---------- events ----------
  root.addEventListener('click', e => {
    const t = e.target;
    if (t.closest('[data-back],[data-home]')) { auto = 0; history.length > 1 ? history.back() : go('#/'); return; }
    if (t.closest('[data-spin]')) { sfx.click(); if (auto > 0 && !busy) { auto = 0; render(); return; } if (auto > 0) { auto = 0; } doSpin(); return; }
    if (t.closest('[data-auto]')) { sfx.click(); autoPick(); return; }
    if (t.closest('[data-gamble]')) { sfx.click(); gamble(); return; }
    const sb = t.closest('[data-stake]'); if (sb && !sb.disabled) { bet = +sb.dataset.stake; localStorage.setItem('vg-demo-bet', bet); sfx.click(); render(); return; }
    const mb = t.closest('[data-mode]');
    if (mb && !busy && !feature) {
      if (mb.dataset.mode === 'real' && !st.me()) { toast('Log in to play with your account credits.'); go('#/auth'); return; }
      mode = mb.dataset.mode; gambleable = 0; lastWin = 0; render(); return;
    }
    if (t.closest('[data-info]')) return info();
    if (t.closest('[data-settings]')) return settingsBox();
    if (t.closest('[data-sound]')) { set.sound = !set.sound; st.save(); render(); return; }
    if (t.closest('[data-speed]')) { set.speed = set.speed % 3 + 1; st.save(); render(); toast({ 1: 'Normal speed', 2: 'Fast speed', 3: 'Turbo speed' }[set.speed]); return; }
    if (t.closest('[data-usefree]')) { useFree = !useFree; render(); return; }
    if (t.closest('[data-buy]')) { buyBonus(); return; }
    if (!t.closest('.autopick,[data-auto]')) q('.autopick')?.remove();
  });
  const onKey = e => { if (e.code === 'Space' && !e.target.closest('input,textarea,.modal')) { e.preventDefault(); doSpin(); } };
  document.addEventListener('keydown', onKey);
  const unsub = st.onChange(() => { paintPools(); if (!busy) render(); });
  const ro = new ResizeObserver(() => { if (!busy) drawStatic(); });
  ro.observe(q('[data-reels]'));

  drawStatic(); paintPools(); render();
  if (mode === 'real' && acct()?.freeSpins > 0) toast(`You have ${acct().freeSpins} free spins. They are used first.`);
  return { destroy() { alive = false; auto = 0; clearInterval(cycleTimer); unsub(); ro.disconnect(); document.removeEventListener('keydown', onKey); root.remove(); document.body.style.overflow = ''; } };
}
