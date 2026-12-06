// Vegas Games demo: hash router and every page except the slot view (game.js).
import { GAMES, CATEGORIES, QUICK, STUDIOS, TOP10, JACKPOTS, TIERS, VIP, WHEEL, MISSIONS, PROMOS } from './data.js';
import * as st from './store.js';
import { sfx } from './sound.js';
import { I } from './icons.js';
import { $, $$, esc, art, go, toast, modal, confirmBox, tile, cover, confetti, timeLeft, when } from './ui.js';
import { openGame, closeGame } from './game.js';

const view = $('#view');
const byId = id => GAMES.find(g => g.id === id);
const AV = ['#8a0f14', '#7a4a00', '#0f5132', '#1e3a8a', '#5b21b6', '#7c2d12'];
const initials = a => esc((a.display || a.username).slice(0, 2).toUpperCase());
const avatar = a => a ? `<span class="avatar" style="background:${AV[a.avatar % 6]}" aria-hidden="true">${initials(a)}</span>` : `<span class="avatar" aria-hidden="true">${I.user}</span>`;
let cleanup = [];
const later = f => cleanup.push(f);
const onView = (type, f) => { view.addEventListener(type, f); later(() => view.removeEventListener(type, f)); };

// ---------------- shell ----------------
const NAV = [
  ['#/', 'Home', 'home'], ['#/slots', 'Slots', 'slots'], ['#/jackpots', 'Jackpots', 'trophy'], ['#/wheel', 'Champion Wheel', 'wheel'],
  ['#/missions', 'Slot Missions', 'medal'], ['#/vip', 'VIP Club', 'crown'], ['#/wallet', 'Wallet', 'wallet'], ['#/menu', 'My Account', 'user']
];
const TABS = [['#/', 'Home', 'home'], ['#/slots', 'Slots', 'slots'], ['#/jackpots', 'Jackpots', 'trophy'], ['#/wheel', 'Wheel', 'wheel'], ['#/menu', 'Menu', 'menu']];

function routeBase() { const h = location.hash.split('?')[0] || '#/'; return '#/' + (h.slice(2).split('/')[0] || ''); }
function shell() {
  const base = routeBase(), cur = h => (h === base || (h === '#/menu' && ['#/account', '#/auth', '#/notifications'].includes(base))) ? 'aria-current="page"' : '';
  const a = st.me();
  $('[data-side]').innerHTML = `<a href="#/" aria-label="Vegas Games home" style="min-height:auto;padding:0"><img class="logo" src="img/logo.webp" alt="Vegas Games"></a>
    ${NAV.map(([h, t, i]) => `<a href="${h}" ${cur(h)}>${I[i]}<span>${t}</span></a>`).join('')}
    <button data-chat>${I.support}<span>Live Support</span></button>
    <a href="#/account/limits">${I.hand}<span>Responsible Gaming</span></a>
    <div class="sp"></div>
    ${a ? `<button data-logout>${I.logout}<span>Log out</span></button>` : `<a class="btn btn-gold" href="#/auth?tab=register" style="justify-content:center;color:#0A0806">Register</a><a class="btn btn-ghost" href="#/auth" style="justify-content:center">Log in</a>`}
    <p class="muted" style="font-size:12px;padding:8px 4px 0">Virtual credits only. No real money. 18+</p>`;
  $('[data-tabs]').innerHTML = TABS.map(([h, t, i]) => `<a href="${h}" ${cur(h)}>${I[i]}<span>${t}</span>${h === '#/menu' && st.unread() ? `<span class="dot">${st.unread()}</span>` : ''}</a>`).join('');
  $('[data-top]').innerHTML = `<a href="#/" aria-label="Home"><img class="logo" src="img/logo-sm.webp" alt="Vegas Games"></a>
    <form class="search" role="search" data-topsearch><label class="sr" for="tq">Search slots</label><input id="tq" name="q" placeholder="Search slots" autocomplete="off">${I.search}</form>
    <span class="grow"></span>
    ${a ? `<a class="balance" href="#/wallet" aria-label="Balance, get credits"><span class="num" data-topbal>${st.fmt(st.total(a))}</span><span class="cur">CR</span><span class="plus" aria-hidden="true">+</span></a>
      <a href="#/notifications" aria-label="Notifications" style="position:relative;display:grid;place-items:center;width:40px;height:40px;color:var(--gold-1)">${I.bell.replace('<svg', '<svg width="24" height="24"')}${st.unread() ? `<span class="dot" style="top:0;right:0">${st.unread()}</span>` : ''}</a>
      <a href="#/menu" aria-label="My account">${avatar(a)}</a>`
    : `<a class="btn btn-ghost btn-sm" href="#/auth">Log in</a><a class="btn btn-gold btn-sm" href="#/auth?tab=register">Register</a>`}`;
  $('.fab').innerHTML = I.chatFill;
}
document.addEventListener('submit', e => {
  if (e.target.matches('[data-topsearch]')) { e.preventDefault(); go('#/slots?q=' + encodeURIComponent(e.target.q.value.trim())); }
});
document.addEventListener('click', async e => {
  const f = e.target.closest('[data-fav]');
  if (f) { e.preventDefault(); const on = st.toggleFav(f.dataset.fav); f.setAttribute('aria-pressed', on); f.setAttribute('aria-label', (on ? 'Remove from' : 'Add to') + ' favorites'); toast(on ? 'Added to favorites' : 'Removed from favorites'); return; }
  if (e.target.closest('[data-chat]')) { openChat(); return; }
  if (e.target.closest('[data-logout]')) { if (await confirmBox('Log out', 'Log out of Vegas Games on this device?', 'Log out')) { st.logout(); toast('You are logged out.'); go('#/'); } }
});
st.onChange(() => {
  const a = st.me(), b = $('[data-topbal]');
  if (a && b && !document.querySelector('.game')) b.textContent = st.fmt(st.total(a));
  $$('[data-pool]').forEach(el => { const [g, t] = el.dataset.pool.split('.'); el.textContent = st.fmt(st.pools()[g][t]); });
});

// ---------------- router ----------------
function parse() {
  const [path, qs] = (location.hash.slice(1) || '/').split('?');
  return { parts: path.split('/').filter(Boolean), q: new URLSearchParams(qs || '') };
}
function render() {
  cleanup.forEach(f => f()); cleanup = [];
  const { parts, q } = parse(), [p0, p1] = parts;
  if (p0 !== 'game') closeGame();
  const a = st.me();
  if (a) st.applyPendingLimits(a);
  shell();
  const need = () => { if (!st.me()) { go('#/auth?next=' + encodeURIComponent(location.hash)); return true; } };
  const pages = {
    undefined: home, slots: () => slots(q), jackpots, wheel, missions, vip, menu, notifications,
    auth: () => auth(q), wallet: () => need() || wallet(),
    account: () => need() || ({ details, verification, security, history: historyPage, limits }[p1] || menu)(),
    page: () => info(p1)
  };
  if (p0 === 'game') {
    if (!view.innerHTML.trim()) slots(new URLSearchParams());
    openGame(p1, { demo: q.has('demo') });
    return;
  }
  (pages[p0] || home)();
  view.focus({ preventScroll: true });
  scrollTo(0, 0);
}
addEventListener('hashchange', render);

// ---------------- home ----------------
function home() {
  const a = st.me();
  const newest = GAMES.filter(g => g.badge === 'NEW');
  const popular = GAMES.filter(g => g.badge === 'HOT').concat(GAMES.filter(g => !g.badge)).slice(0, 12);
  const jpTotal = () => Object.keys(JACKPOTS).map(k => `<span>${JACKPOTS[k].name.toUpperCase()} · GRAND <b data-pool="${k}.grand">${st.fmt(st.pools()[k].grand)}</b> CR</span>`).join('');
  view.innerHTML = `
  <section class="hero" aria-roledescription="carousel" aria-label="Promotions">
    <div class="hero-track" data-track>${PROMOS.map((p, i) => `<div class="slide" role="group" aria-roledescription="slide" aria-label="${i + 1} of ${PROMOS.length}">
      <div><div class="t"><span class="goldtext">${p.title}</span><br><b class="goldtext">${p.strong}</b></div>
      <div class="s">${p.line}</div>${p.extra ? `<div class="x goldtext" style="margin-top:8px">${p.extra}</div><div class="s" style="margin-top:2px">${p.extraSub}</div>` : ''}
      <button class="btn btn-gold" data-promo="${p.action}">${p.cta}</button></div>
      <img class="art" src="${art(p.art)}" alt=""></div>`).join('')}</div>
    <div class="hero-dots">${PROMOS.map((_, i) => `<button data-dot="${i}" aria-label="Show promotion ${i + 1}"></button>`).join('')}</div>
  </section>
  <div class="jtick" aria-label="Live jackpots"><div class="jtick-in">${jpTotal()}${jpTotal()}</div></div>
  <section class="sec"><div class="quick">${QUICK.map(c => `<a href="#/slots?cat=${c.id}"><span class="c"><img src="${art(c.icon)}" alt=""></span>${c.name}</a>`).join('')}
    <a href="#/jackpots"><span class="c"><img src="${art('bell')}" alt=""></span>Jackpots</a><a href="#/missions"><span class="c"><img src="${art('star')}" alt=""></span>Missions</a></div></section>
  <section class="sec"><div class="sec-h"><h2>Top 10 <span class="goldtext">Slots</span></h2><a href="#/slots">View all</a></div>
    <div class="rail top10">${TOP10.map((id, i) => `<div class="item"><span class="rank" aria-hidden="true">${i + 1}</span>${tile(byId(id))}</div>`).join('')}</div></section>
  <section class="sec"><div class="sec-h"><h2>Popular slots</h2><a href="#/slots">View all</a></div><div class="grid">${popular.map(g => tile(g)).join('')}</div></section>
  <section class="sec"><div class="sec-h"><h2>Studios</h2></div><div class="studios">${STUDIOS.map(s => `<a href="#/slots?studio=${encodeURIComponent(s)}">${s}</a>`).join('')}</div></section>
  <section class="sec"><div class="sec-h"><h2>New <span class="goldtext">releases</span></h2><a href="#/slots">View all</a></div><div class="rail">${newest.map(g => tile(g)).join('')}</div></section>
  <section class="sec"><div class="sec-h"><h2>Jackpot slots</h2><a href="#/jackpots">Jackpots</a></div><div class="rail">${GAMES.filter(g => g.jackpot === 'cards').map(g => tile(g)).join('')}</div></section>
  <section class="sec"><div class="sec-h"><h2>Big wins</h2><span class="muted" style="font-size:12px">Simulated feed</span></div>
    <div class="wins" aria-label="Simulated big wins feed"><ul>${winsFeed()}</ul></div></section>
  ${footer()}`;
  // carousel
  let i = 0, x0 = null;
  const track = $('[data-track]'), dots = $$('[data-dot]');
  const show = n => { i = (n + PROMOS.length) % PROMOS.length; track.style.transform = `translateX(${-i * 100}%)`; dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i))); };
  show(0);
  const timer = setInterval(() => show(i + 1), 6000); later(() => clearInterval(timer));
  dots.forEach(d => d.onclick = () => show(+d.dataset.dot));
  track.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  track.addEventListener('touchend', e => { if (x0 == null) return; const dx = e.changedTouches[0].clientX - x0; if (Math.abs(dx) > 40) show(i + (dx < 0 ? 1 : -1)); x0 = null; });
  $$('[data-promo]').forEach(b => b.onclick = () => promo(b.dataset.promo));
}
function promo(action) {
  if (action === 'missions') return go('#/missions');
  if (action === 'jackpots') return go('#/jackpots');
  const a = st.me();
  if (!a) { toast('Register to claim the welcome package.'); return go('#/auth?tab=register'); }
  if (a.welcome) { toast('You already claimed the welcome package.'); return; }
  a.welcome = true; st.credit(a, 2500, 'bonus'); a.freeSpins += 400;
  st.addTx(a, 'Welcome package', 2500, '2,500 CR bonus + 400 free spins');
  st.note('Welcome package claimed: 2,500 CR bonus and 400 free spins (0.20 CR each).');
  st.save(); confetti(); sfx.jackpot();
  modal('Welcome to Vegas Games!', `<p style="text-align:center;font:800 34px/1.1 var(--fd)" class="goldtext">2,500 CR + 400 FREE SPINS</p><p class="muted" style="text-align:center">Free spins are used first, at 0.20 CR each, on any slot.</p><a class="btn btn-gold btn-block" href="#/slots" data-close>Play now</a>`);
  shell();
}
const NAMES = ['Lucky***7', 'Mar***a', 'Dan***x', 'Vik***r', 'Ale***9', 'Sun***y', 'Rex***1', 'Ion***a', 'Kai***o', 'Bea***t', 'Gol***d', 'Max***2'];
function winsFeed() {
  const r = n => Math.floor(Math.random() * n);
  const items = Array.from({ length: 12 }, () => { const g = GAMES[r(GAMES.length)], v = [180, 420, 960, 1500, 2350, 5200][r(6)] + r(99) + r(100) / 100; return `<li><img src="${art(g.icon)}" alt=""><span><b>${st.fmt(v)} CR</b> · ${esc(NAMES[r(NAMES.length)])}<br><span class="muted">${esc(g.title)}</span></span></li>`; });
  return items.join('') + items.join('');
}
function footer() {
  return `<footer class="foot"><img src="img/logo-sm.webp" alt="Vegas Games">
    <nav aria-label="Footer"><a href="#/page/about">About</a><a href="#/page/terms">Terms</a><a href="#/page/privacy">Privacy</a><a href="#/page/responsible">Responsible Gaming</a><a href="#/account/limits">Limits</a><button data-chat style="color:var(--silver)">Support</button></nav>
    <div><span class="age" aria-label="18 plus">18+</span></div>
    <p>Vegas Games is an entertainment demo. All balances are virtual credits (CR) with no cash value. Credits can't be bought, sold or paid out. Game titles and studios are fictional.</p>
    <p>© ${new Date().getFullYear()} Vegas Games</p></footer>`;
}

// ---------------- slots catalog ----------------
function slots(q) {
  let cat = q.get('cat') || 'all', studio = q.get('studio') || '', text = q.get('q') || '';
  const quickName = QUICK.find(c => c.id === cat && !CATEGORIES.some(x => x.id === cat))?.name;
  view.innerHTML = `<h1 class="page-title"><span class="goldtext">Slots</span></h1>
    <div class="searchbox">${I.search}<label class="sr" for="sq">Search slots</label><input id="sq" type="search" placeholder="Search slots or studios" value="${esc(text)}" autocomplete="off"></div>
    <div class="rail" style="margin-top:12px" role="group" aria-label="Categories">${CATEGORIES.map(c => `<button class="pill" data-cat="${c.id}">${c.id === 'fav' ? I.heart.replace('<svg', '<svg width="18" height="18"') : ''}${c.name}</button>`).join('')}${quickName ? `<button class="pill" data-cat="${cat}">${quickName}</button>` : ''}</div>
    <div class="rail" style="margin-top:8px" role="group" aria-label="Studios"><button class="chip" data-studio="">All studios</button>${STUDIOS.map(s => `<button class="chip" data-studio="${esc(s)}">${esc(s)}</button>`).join('')}</div>
    <p class="muted" data-count style="margin:12px 2px 8px;font-size:14px"></p>
    <div class="grid" data-grid></div>${footer()}`;
  const paint = () => {
    const t = text.toLowerCase(), fav = st.favs();
    const list = GAMES.filter(g => {
      if (studio && g.studio !== studio) return false;
      if (t && !(g.title + ' ' + g.studio).toLowerCase().includes(t)) return false;
      if (cat === 'all') return true;
      if (cat === 'fav') return fav.includes(g.id);
      if (cat === 'clover') return g.wild || g.icon === 'clover';
      if (cat === 'crown' || cat === 'diamond') return g.icon === cat || g.set.includes(cat) && g.icon !== 'seven';
      return g.tags.includes(cat);
    });
    $$('[data-cat]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.cat === cat)));
    $$('[data-studio]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.studio === studio)));
    $('[data-count]').textContent = `${list.length} slot${list.length === 1 ? '' : 's'}`;
    $('[data-grid]').innerHTML = list.length ? list.map(g => tile(g, { acts: true })).join('')
      : `<div class="empty" style="grid-column:1/-1">${cat === 'fav' ? 'No favorites yet. Tap the heart on any slot to save it here.' : 'No slots match your search.'}</div>`;
  };
  const sync = () => history.replaceState(null, '', '#/slots?' + new URLSearchParams(Object.entries({ cat, studio, q: text }).filter(([, v]) => v && v !== 'all')));
  $('#sq').addEventListener('input', e => { text = e.target.value.trim(); paint(); sync(); });
  onView('click', e => {
    const c = e.target.closest('[data-cat]'); if (c) { cat = c.dataset.cat; paint(); sync(); }
    const s = e.target.closest('[data-studio]'); if (s) { studio = s.dataset.studio; paint(); sync(); }
  });
  paint();
}

// ---------------- jackpots ----------------
function jackpots() {
  const p = st.pools();
  view.innerHTML = `<h1 class="page-title"><span class="goldtext">Jackpots</span></h1>
  <p class="muted" style="text-align:center;margin-top:-8px">Every paid spin in Real mode grows the meters and can drop a jackpot at random.</p>
  <div class="jgrid">${Object.entries(JACKPOTS).map(([k, j]) => `<section class="jcard">
    <h2><img src="${art(j.icon)}" alt=""><span class="goldtext">${j.name}</span></h2>
    <div class="meters">${TIERS.map(t => `<div class="meter ${t}"><small>${t.toUpperCase()}</small><b data-pool="${k}.${t}">${st.fmt(p[k][t])}</b></div>`).join('')}</div>
    <div class="rail">${GAMES.filter(g => g.jackpot === k).map(g => tile(g)).join('')}</div></section>`).join('')}</div>
  <section class="sec card"><h2 style="font-size:20px">How jackpots work</h2><ul class="muted" style="padding-left:18px">
    <li>Each group has four meters: GRAND, MAJOR, MINOR and MINI.</li><li>A small part of every Real-mode stake is added to the group's meters.</li>
    <li>When a jackpot drops, the meter goes back to its starting value.</li><li>Demo mode can't win jackpots.</li></ul></section>${footer()}`;
}

// ---------------- champion wheel ----------------
const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);
function wheel() {
  const a = st.me(), pts = a?.vip || 0, tier = st.tierOf(pts), next = st.nextTier(pts);
  const idx = VIP.indexOf(tier), pct = next ? (idx + (pts - tier.at) / (next.at - tier.at)) / (VIP.length - 1) * 100 : 100;
  const N = WHEEL.length, seg = 360 / N, C = { black: '#161010', red: '#8a0f14', gold: '#c98a16' };
  const arc = i => { const a0 = (i * seg - seg / 2 - 90) * Math.PI / 180, a1 = ((i + 1) * seg - seg / 2 - 90) * Math.PI / 180; return `M100 100 L${100 + 100 * Math.cos(a0)} ${100 + 100 * Math.sin(a0)} A100 100 0 0 1 ${100 + 100 * Math.cos(a1)} ${100 + 100 * Math.sin(a1)}Z`; };
  const left = a ? a.wheel.last + 864e5 - Date.now() : 0;
  const streak = a ? (a.wheel.lastDay === dayKey() || a.wheel.lastDay === dayKey(new Date(Date.now() - 864e5)) ? a.wheel.streak : 0) : 0;
  view.innerHTML = `<h1 class="page-title"><span class="goldtext">Champion Wheel</span></h1>
  <div class="tiers" aria-label="VIP tier ${tier.name}"><div class="names">${VIP.map(v => `<span class="${v === tier ? 'on' : ''}">${v.name}</span>`).join('')}</div>
    <div class="track"><i style="width:${pct}%"></i></div><div class="mults">${VIP.map(v => `<span>x${v.mult}</span>`).join('')}</div></div>
  <p class="muted" style="text-align:center;margin:-6px 0 6px">${a ? `${tier.name} · bonus prizes x${tier.mult}${next ? ` · ${st.fmt0(next.at - pts)} VIP points to ${next.name}` : ''}` : 'Log in to spin once every 24 hours.'}</p>
  <div class="streak" aria-label="Daily streak ${streak} of 7">${Array.from({ length: 7 }, (_, k) => `<span class="${k < streak ? 'on' : ''}">${k + 1}</span>`).join('')}</div>
  <div class="wheelbox"><div class="ring"></div><div class="bulbs" data-bulbs>${Array.from({ length: 24 }, (_, k) => { const t = k / 24 * 2 * Math.PI; return `<i style="left:${50 + 47 * Math.sin(t)}%;top:${50 - 47 * Math.cos(t)}%"></i>`; }).join('')}</div>
    <div class="wheel" data-wheel><svg viewBox="0 0 200 200" role="img" aria-label="Prize wheel">${WHEEL.map((w, i) => `<path d="${arc(i)}" fill="${C[w.color]}" stroke="#f5b82e" stroke-width=".8"/>
      <g transform="rotate(${i * seg} 100 100)"><text x="100" y="${w.kind === 'jackpot' ? 32 : 34}" text-anchor="middle" fill="${w.color === 'gold' ? '#2a1200' : '#FFE07D'}" font-family="Oswald,Impact,sans-serif" font-weight="700" font-size="${w.kind === 'jackpot' ? 11 : 17}">${w.label}</text>
      <text x="100" y="${w.kind === 'jackpot' ? 44 : 46}" text-anchor="middle" fill="${w.color === 'gold' ? '#2a1200' : '#fff8eb'}" font-family="Oswald,Impact,sans-serif" font-size="7">${w.sub}</text></g>`).join('')}</svg></div>
    <div class="hub">VG</div>
    <svg class="pointer" viewBox="0 0 40 50" aria-hidden="true"><path d="M20 50 2 8a18 18 0 0 1 36 0z" fill="#b81d24" stroke="#ffe07d" stroke-width="3"/></svg></div>
  <button class="spinnow" data-spinw ${a && left > 0 ? 'disabled' : ''}>SPIN NOW</button>
  <div class="cooldown" data-cool aria-live="polite">${a ? (left > 0 ? 'NEXT SPIN IN ' + timeLeft(left) : 'YOUR FREE SPIN IS READY') : ''}</div>
  <section class="sec card"><h2 style="font-size:20px">Prizes</h2><p class="muted">Free spins are played at 0.20 CR on any slot. Bonus credits are multiplied by your VIP tier (x${tier.mult}). JACKPOT pays the current Lucky Clover MINI meter. Spin every day to build your streak.</p></section>${footer()}`;
  if (a && left > 0) { const t = setInterval(() => { const l = a.wheel.last + 864e5 - Date.now(); $('[data-cool]').textContent = l > 0 ? 'NEXT SPIN IN ' + timeLeft(l) : 'YOUR FREE SPIN IS READY'; if (l <= 0) { $('[data-spinw]').disabled = false; clearInterval(t); } }, 1000); later(() => clearInterval(t)); }
  let rot = 0;
  $('[data-spinw]').onclick = () => {
    const a = st.me();
    if (!a) { toast('Log in to spin the Champion Wheel.'); return go('#/auth?next=' + encodeURIComponent('#/wheel')); }
    if (a.wheel.last + 864e5 > Date.now()) return;
    let x = Math.random() * WHEEL.reduce((s, w) => s + w.weight, 0), i = WHEEL.findIndex(w => (x -= w.weight) < 0);
    if (i < 0) i = 0;
    const w = WHEEL[i], today = dayKey(), yday = dayKey(new Date(Date.now() - 864e5));
    a.wheel.streak = a.wheel.lastDay === yday ? Math.min(7, a.wheel.streak + 1) : a.wheel.lastDay === today ? a.wheel.streak : 1;
    a.wheel.last = Date.now(); a.wheel.lastDay = today;
    let msg;
    if (w.kind === 'jackpot') { const v = st.awardJackpot('clover', 'mini'); st.credit(a, v); st.addTx(a, 'Jackpot', v, 'Champion Wheel · MINI'); msg = `MINI JACKPOT: ${st.fmt(v)} CR`; }
    else if (w.kind === 'bonus') { const v = w.value * tier.mult; st.giveReward(a, { kind: 'bonus', value: v }, 'Champion Wheel'); msg = `${st.fmt(v)} BONUS CR`; }
    else { st.giveReward(a, { kind: 'fs', value: w.value }, 'Champion Wheel'); msg = `${w.value} FREE SPINS`; }
    st.save();
    const btn = $('[data-spinw]'); btn.disabled = true; $('[data-bulbs]').classList.add('blink'); sfx.wheel();
    rot += 360 * 6 + ((360 - i * seg - (rot % 360)) % 360 + 360) % 360 + (Math.random() - .5) * seg * .6;
    $('[data-wheel]').style.transform = `rotate(${rot}deg)`;
    setTimeout(() => {
      $('[data-bulbs]')?.classList.remove('blink'); confetti(); sfx.jackpot();
      modal('You won!', `<p style="text-align:center;font:800 38px/1.1 var(--fd)" class="goldtext">${msg}</p><p class="muted" style="text-align:center">Streak: day ${a.wheel.streak} of 7. Come back in 24 hours.</p><a class="btn btn-gold btn-block" href="#/slots" data-close>Play slots</a>`, null, () => routeBase() === '#/wheel' && render());
    }, 5600);
  };
}

// ---------------- missions ----------------
function missions() {
  const a = st.me();
  let tab = sessionStorage.getItem('vg-mtab') || 'available';
  view.innerHTML = `<div class="banner">SLOT MISSIONS</div>
    <div class="tabsbar" role="tablist">${['available', 'active', 'complete', 'expired', 'history'].map(t => `<button role="tab" data-tab="${t}">${t === 'complete' ? 'Completed' : t[0].toUpperCase() + t.slice(1)}</button>`).join('')}</div>
    <div data-list></div>${footer()}`;
  const paint = () => {
    $$('[data-tab]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === tab)));
    const list = MISSIONS.map(m => ({ m, s: a ? st.missionState(a, m) : { status: 'available', progress: 0 } })).filter(x => x.s.status === tab);
    $('[data-list]').innerHTML = list.length ? list.map(({ m, s }) => {
      const pct = Math.min(100, s.progress / m.goal * 100), end = s.started ? s.started + m.hours * 36e5 : 0;
      const btn = s.status === 'available' ? `<button class="btn btn-gold" data-opt="${m.id}">Opt in</button>`
        : s.status === 'active' ? `<a class="btn btn-red" href="${m.game ? '#/game/' + m.game : '#/slots'}">Play</a>`
        : s.status === 'complete' ? `<button class="btn btn-gold" data-claim="${m.id}">Claim</button>` : '';
      return `<article class="mcard"><div class="mtop"><img src="${art(m.icon)}" alt=""><div><h3>${m.title}</h3><p>${m.text}</p></div>
        <div class="reward"><b class="goldtext">${m.reward.value}</b><small>${m.reward.kind === 'fs' ? 'FREE SPINS' : 'BONUS CR'}</small></div></div>
        <div class="mbot"><div>${m.goal <= 10 ? `<div class="pips">${Array.from({ length: m.goal }, (_, k) => `<span class="${k < s.progress ? 'on' : ''}">${k + 1}</span>`).join('')}</div>` : `<div class="pbar"><i style="width:${pct}%"></i><span>${st.fmt0(s.progress)} / ${st.fmt0(m.goal)}</span></div>`}
          <div class="timer" ${s.status === 'active' ? `data-end="${end}"` : ''}>${s.status === 'active' ? 'ENDS IN ' + timeLeft(end - Date.now()) : s.status === 'available' ? `${m.hours >= 48 ? m.hours / 24 + ' DAYS' : m.hours + ' HOURS'} TO COMPLETE` : s.status === 'history' ? 'CLAIMED ' + when(s.claimed) : s.status === 'expired' ? 'EXPIRED' : 'READY TO CLAIM'}</div></div>${btn}</div></article>`;
    }).join('') : `<div class="empty">${{ available: 'You have opted in to every mission.', active: 'No active missions. Opt in from Available.', complete: 'No completed missions waiting.', expired: 'No expired missions.', history: 'Claimed missions show up here.' }[tab]}</div>`;
  };
  onView('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; sessionStorage.setItem('vg-mtab', tab); paint(); }
    const o = e.target.closest('[data-opt]'); if (o) { if (!st.me()) { toast('Log in to join missions.'); return go('#/auth?next=' + encodeURIComponent('#/missions')); } st.optIn(o.dataset.opt); toast('Mission started. Good luck!'); tab = 'active'; paint(); }
    const c = e.target.closest('[data-claim]'); if (c) { st.claimMission(MISSIONS.find(m => m.id === c.dataset.claim)); confetti(); sfx.coin(); toast('Reward added to your account.'); shell(); paint(); }
  });
  const t = setInterval(() => $$('[data-end]').forEach(el => { el.textContent = 'ENDS IN ' + timeLeft(+el.dataset.end - Date.now()); }), 1000); later(() => clearInterval(t));
  paint();
}

// ---------------- VIP ----------------
function vip() {
  const a = st.me(), pts = a?.vip || 0, tier = st.tierOf(pts), next = st.nextTier(pts);
  view.innerHTML = `<h1 class="page-title"><span class="goldtext">VIP Club</span></h1>
    <div class="card" style="text-align:center"><p class="muted" style="margin:0">Your tier</p><p style="font:800 40px/1.1 var(--fd);margin:4px 0" class="goldtext">${a ? tier.name.toUpperCase() : 'GUEST'}</p>
    <p class="muted">${a ? `${st.fmt0(pts)} VIP points${next ? ` · ${st.fmt0(next.at - pts)} to ${next.name}` : ' · top tier reached'}` : 'Log in and play in Real mode to earn VIP points.'}</p>
    ${next ? `<div class="bar"><i style="width:${Math.min(100, (pts - tier.at) / (next.at - tier.at) * 100)}%"></i></div>` : ''}</div>
    <div class="card"><table class="tbl"><thead><tr><th>Tier</th><th>Points</th><th class="r">Wheel bonus</th></tr></thead><tbody>
    ${VIP.map(v => `<tr${v === tier && a ? ' style="color:var(--gold-2)"' : ''}><td><b>${v.name}</b></td><td>${st.fmt0(v.at)}+</td><td class="r">x${v.mult}</td></tr>`).join('')}</tbody></table>
    <p class="muted" style="font-size:13px">You earn 1 VIP point for every credit staked in Real mode. Free spins don't earn points.</p></div>
    <a class="btn btn-gold btn-block" href="#/wheel" style="margin-top:14px">Spin the Champion Wheel</a>${footer()}`;
}

// ---------------- auth ----------------
function auth(q) {
  if (st.me()) return go('#/menu');
  let tab = q.get('tab') === 'register' ? 'register' : 'login', needPin = false;
  const next = q.get('next') || '#/';
  const paint = () => {
    view.innerHTML = `<div class="narrow"><div class="banner">${tab === 'register' ? 'JOIN AND GET 1,250 CR FREE' : 'WELCOME BACK'}</div>
    <div class="card"><div class="seg" role="tablist"><button role="tab" data-t="login" aria-selected="${tab === 'login'}">Log in</button><button role="tab" data-t="register" aria-selected="${tab === 'register'}">Register</button></div>
    <form data-form novalidate>${tab === 'register' ? `
      <label class="lbl" for="em">Email</label><input class="inp" id="em" name="email" type="email" autocomplete="email" required>
      <label class="lbl" for="un">Username</label><input class="inp" id="un" name="username" autocomplete="username" required>
      <label class="lbl" for="pw">Password</label><div class="pw"><input class="inp" id="pw" name="password" type="password" autocomplete="new-password" required><button type="button" data-eye aria-label="Show password">${I.eye}</button></div>
      <div class="checks" data-checks></div>
      <label class="cb"><input type="checkbox" name="adult"><span>I am 18 or older and I accept the <a href="#/page/terms" style="color:var(--gold-1)">Terms</a> and <a href="#/page/privacy" style="color:var(--gold-1)">Privacy Policy</a>. I understand credits are virtual.</span></label>`
      : `<label class="lbl" for="un">Username</label><input class="inp" id="un" name="username" autocomplete="username" required>
      <label class="lbl" for="pw">Password</label><div class="pw"><input class="inp" id="pw" name="password" type="password" autocomplete="current-password" required><button type="button" data-eye aria-label="Show password">${I.eye}</button></div>
      ${needPin ? `<label class="lbl" for="pin">6-digit login PIN</label><input class="inp" id="pin" name="pin" inputmode="numeric" maxlength="6" autocomplete="one-time-code">` : ''}`}
      <div class="err" role="alert" data-err></div>
      <button class="btn btn-gold btn-block" type="submit">${tab === 'register' ? 'Create account' : 'Log in'}</button></form>
    <p class="muted" style="text-align:center;font-size:13px;margin-bottom:0">${tab === 'register' ? 'Accounts are stored only in this browser.' : 'Forgot your password? Accounts live only in this browser, so a lost password can\'t be recovered. Register a new account instead.'}</p></div>
    <p class="notice" style="margin-top:14px">Vegas Games uses virtual credits only. No deposits, no payouts, no real money.</p></div>`;
    $$('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; needPin = false; paint(); });
    $('[data-eye]').onclick = () => { const i = $('#pw'); i.type = i.type === 'password' ? 'text' : 'password'; };
    const checks = () => { const c = st.pwChecks($('#pw').value), row = (ok, t) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓' : '•'} ${t}</span>`; $('[data-checks]').innerHTML = row(c.len, '8+ characters') + row(c.num, '1 number') + row(c.up, '1 uppercase letter'); };
    if (tab === 'register') { checks(); $('#pw').oninput = checks; }
    $('[data-form]').onsubmit = async e => {
      e.preventDefault();
      const f = e.target, btn = f.querySelector('[type=submit]'); btn.disabled = true; $('[data-err]').textContent = '';
      try {
        if (tab === 'register') { await st.register({ email: f.email.value, username: f.username.value, password: f.password.value, adult: f.adult.checked }); toast('Account created. 1,250 CR added!'); confetti(); }
        else { await st.login({ username: f.username.value, password: f.password.value, pin: f.pin?.value }); toast('Welcome back!'); }
        go(next);
      } catch (err) {
        btn.disabled = false;
        if (err.needPin && !needPin) { needPin = true; const u = f.username.value, p = f.password.value; paint(); $('#un').value = u; $('#pw').value = p; $('#pin').focus(); }
        $('[data-err]').textContent = err.message;
      }
    };
  };
  paint();
}

// ---------------- account ----------------
function menu() {
  const a = st.me();
  const infoLinks = `<a href="#/page/responsible">${I.hand}Responsible gaming<span class="chev">${I.chev}</span></a><a href="#/page/terms">${I.info}Terms &amp; conditions<span class="chev">${I.chev}</span></a><a href="#/page/privacy">${I.shield}Privacy policy<span class="chev">${I.chev}</span></a><button data-chat>${I.support}Live support<span class="chev">${I.chev}</span></button>`;
  if (!a) {
    view.innerHTML = `<div class="narrow"><div class="card" style="text-align:center"><img src="img/logo-sm.webp" alt="" style="width:180px;margin:0 auto"><h2 style="font-size:24px;margin-top:8px">Join Vegas Games</h2>
      <p class="muted">Register free and get 1,250 CR, daily wheel spins and missions.</p><div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><a class="btn btn-ghost" href="#/auth">Log in</a><a class="btn btn-gold" href="#/auth?tab=register">Register</a></div></div>
      <div class="card list">${infoLinks}</div>${footer()}</div>`;
    return;
  }
  const tier = st.tierOf(a.vip), n = st.unread();
  view.innerHTML = `<div class="narrow">
    <div class="card"><div class="dash-h">${avatar(a)}<div><h2 style="font-size:22px">${esc(a.display)}</h2><span class="muted">@${esc(a.username)} · <span class="goldtext" style="font-weight:800">${tier.name}</span></span></div></div>
      <div class="tiles4"><a href="#/wallet">${I.wallet}Wallet</a><a href="#/missions">${I.medal}Missions</a><a href="#/wheel">${I.wheel}Wheel</a><a href="#/notifications">${I.bell}Inbox${n ? `<span class="dot">${n}</span>` : ''}</a></div></div>
    <div class="card balcard"><span class="muted">Total balance</span><div class="big"><span class="goldtext num">${st.fmt(st.total(a))}</span> <span style="font-size:20px">CR</span></div>
      <div class="split"><span>Cash <b>${st.fmt(a.cash)}</b></span><span>Bonus <b>${st.fmt(a.bonus)}</b></span></div>
      ${a.freeSpins ? `<p class="muted" style="margin:10px 0 0">🎁 ${a.freeSpins} free spins ready</p>` : ''}<a class="btn btn-gold btn-block" href="#/wallet" style="margin-top:14px">Get credits</a></div>
    <div class="card list">
      <a href="#/account/details">${I.user}Account details<span class="chev">${I.chev}</span></a>
      <a href="#/account/verification">${I.id}Verification<span class="chev">${I.chev}</span></a>
      <a href="#/account/security">${I.lock}Security &amp; 2-step login<span class="chev">${I.chev}</span></a>
      <a href="#/account/history">${I.history}Game &amp; transaction history<span class="chev">${I.chev}</span></a>
      <a href="#/account/limits">${I.hand}Limits &amp; self-exclusion<span class="chev">${I.chev}</span></a>
      <a href="#/vip">${I.crown}VIP Club<span class="chev">${I.chev}</span></a>
      ${infoLinks}
      <button data-logout>${I.logout}Log out</button></div>${footer()}</div>`;
}
const backHead = (title, to = '#/menu') => `<div style="display:flex;align-items:center;gap:8px;margin-bottom:12px"><a href="${to}" aria-label="Back" style="display:grid;place-items:center;width:44px;height:44px;color:var(--gold-1)">${I.back}</a><h1 style="font-size:26px;text-transform:uppercase">${title}</h1></div>`;

function wallet() {
  const a = st.me();
  const used = p => st.topupUsed(a, p);
  view.innerHTML = `<div class="narrow">${backHead('Wallet')}
    <div class="card balcard"><span class="muted">Total balance</span><div class="big"><span class="goldtext num">${st.fmt(st.total(a))}</span> <span style="font-size:20px">CR</span></div>
      <div class="split"><span>Cash <b>${st.fmt(a.cash)}</b></span><span>Bonus <b>${st.fmt(a.bonus)}</b></span></div>
      <p class="muted" style="margin:10px 0 0;font-size:13px">Bonus credits are used after cash. ${a.freeSpins ? `You also have ${a.freeSpins} free spins.` : ''}</p></div>
    <div class="card"><h2 style="font-size:20px">Get credits</h2><p class="muted" style="margin-top:4px">Virtual credits are free. Pick an amount to add.</p>
      <div class="amounts">${[50, 100, 250, 500, 1000].map(v => `<button class="pill" data-amt="${v}">${v}</button>`).join('')}</div>
      <label class="lbl" for="amt">Amount (CR)</label><input class="inp" id="amt" inputmode="decimal" value="100">
      <div class="err" role="alert" data-err></div><button class="btn btn-gold btn-block" data-add>Add credits</button>
      <p class="muted" style="font-size:13px;margin-bottom:0">Today: ${st.fmt(used('daily'))} CR added${a.limits.daily ? ` of your ${st.fmt(a.limits.daily)} CR daily limit` : ''}. <a href="#/account/limits" style="color:var(--gold-1)">Set limits</a></p></div>
    <div class="card"><div class="sec-h" style="margin:0"><h2 style="font-size:20px">Recent activity</h2><a href="#/account/history">All</a></div>${txTable(a.tx.slice(0, 8))}</div>
    <p class="notice">Credits have no cash value. There are no deposits, payment methods or withdrawals in Vegas Games.</p></div>`;
  $$('[data-amt]').forEach(b => b.onclick = () => { $('#amt').value = b.dataset.amt; $$('[data-amt]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); });
  $('[data-add]').onclick = () => {
    try { st.addCredits(Number($('#amt').value.replace(',', '.'))); sfx.coin(); toast(`${st.fmt(+$('#amt').value.replace(',', '.'))} CR added.`); render(); }
    catch (e) { $('[data-err]').textContent = e.message; }
  };
}
const txTable = list => list.length ? `<table class="tbl"><thead><tr><th>When</th><th>Type</th><th class="r">CR</th></tr></thead><tbody>${list.map(t => `<tr><td>${when(t.at)}</td><td>${esc(t.type)}${t.note ? `<br><span class="muted" style="font-size:12px">${esc(t.note)}</span>` : ''}</td><td class="r num" style="color:${t.amount < 0 ? '#ff7a7a' : t.amount > 0 ? 'var(--ok)' : 'inherit'}">${t.amount > 0 ? '+' : ''}${st.fmt(t.amount)}</td></tr>`).join('')}</tbody></table>` : '<div class="empty">No activity yet.</div>';

function details() {
  const a = st.me();
  view.innerHTML = `<div class="narrow">${backHead('Account details')}<form class="card" data-f>
    <label class="lbl">Username</label><input class="inp" value="${esc(a.username)}" disabled>
    <label class="lbl" for="dn">Display name</label><input class="inp" id="dn" name="display" value="${esc(a.display)}" maxlength="24">
    <label class="lbl" for="em">Email</label><input class="inp" id="em" name="email" type="email" value="${esc(a.email)}">
    <label class="lbl" for="dob">Date of birth</label><input class="inp" id="dob" name="dob" type="date" value="${esc(a.dob)}">
    <label class="lbl">Avatar colour</label><div style="display:flex;gap:8px">${AV.map((c, i) => `<button type="button" data-av="${i}" aria-label="Colour ${i + 1}" aria-pressed="${a.avatar === i}" style="width:40px;height:40px;border-radius:50%;background:${c};border:2px solid ${a.avatar === i ? 'var(--gold-1)' : '#ffffff22'}"></button>`).join('')}</div>
    <div class="err" role="alert" data-err></div><button class="btn btn-gold btn-block">Save changes</button>
    <p class="muted" style="font-size:13px;margin-bottom:0">Member since ${new Date(a.created).toLocaleDateString('en-GB')}</p></form></div>`;
  let av = a.avatar;
  $$('[data-av]').forEach(b => b.onclick = () => { av = +b.dataset.av; $$('[data-av]').forEach(x => { x.setAttribute('aria-pressed', String(x === b)); x.style.borderColor = x === b ? 'var(--gold-1)' : '#ffffff22'; }); });
  $('[data-f]').onsubmit = e => {
    e.preventDefault(); const f = e.target;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.value.trim())) { $('[data-err]').textContent = 'Enter a valid email address.'; return; }
    if (f.dob.value) { const age = (Date.now() - new Date(f.dob.value)) / (365.25 * 864e5); if (age < 18) { $('[data-err]').textContent = 'You must be 18 or older.'; return; } }
    a.display = f.display.value.trim() || a.username; a.email = f.email.value.trim(); a.dob = f.dob.value; a.avatar = av;
    st.save(); toast('Details saved.'); shell();
  };
}
function verification() {
  view.innerHTML = `<div class="narrow">${backHead('Verification')}<div class="card" style="text-align:center">${I.check.replace('<svg', '<svg width="56" height="56" style="color:var(--ok)"')}
    <h2 style="font-size:22px;margin-top:8px">No verification needed</h2>
    <p class="muted">Vegas Games uses virtual credits only. Nothing can be bought or paid out, so we never ask for ID documents, proof of address or payment details.</p>
    <p class="muted">Never send identity documents to anyone claiming to be Vegas Games support.</p></div>
    <div class="card"><div class="row"><span>Email</span><span class="muted">Saved</span></div><div class="row"><span>Age confirmation (18+)</span><span style="color:var(--ok)">Confirmed at sign-up</span></div><div class="row" style="border:0"><span>Identity documents</span><span class="muted">Not required</span></div></div></div>`;
}
function security() {
  const a = st.me();
  view.innerHTML = `<div class="narrow">${backHead('Security')}
    <form class="card" data-pw><h2 style="font-size:20px">Change password</h2>
      <label class="lbl" for="cp">Current password</label><input class="inp" id="cp" type="password" autocomplete="current-password">
      <label class="lbl" for="np">New password</label><input class="inp" id="np" type="password" autocomplete="new-password"><div class="checks" data-checks></div>
      <div class="err" role="alert" data-err1></div><button class="btn btn-gold btn-block">Update password</button></form>
    <div class="card"><div class="row" style="border:0"><div><h2 style="font-size:20px">2-step login PIN</h2><p class="muted" style="margin:4px 0 0;font-size:14px">Ask for a 6-digit PIN after your password when you log in.</p></div>
      <button class="switch" role="switch" data-pin aria-checked="${!!a.pin}" aria-label="2-step login PIN"></button></div><div data-pinbox></div></div>
    <div class="card"><h2 style="font-size:20px">Active sessions</h2><div class="row" style="border:0"><span>This browser<br><span class="muted" style="font-size:13px">${esc(navigator.platform || 'Device')} · now</span></span><button class="btn btn-dark btn-sm" data-logout>Log out</button></div></div></div>`;
  const checks = () => { const c = st.pwChecks($('#np').value), row = (ok, t) => `<span class="${ok ? 'ok' : ''}">${ok ? '✓' : '•'} ${t}</span>`; $('[data-checks]').innerHTML = row(c.len, '8+ characters') + row(c.num, '1 number') + row(c.up, '1 uppercase letter'); };
  checks(); $('#np').oninput = checks;
  $('[data-pw]').onsubmit = async e => { e.preventDefault(); try { await st.changePassword($('#cp').value, $('#np').value); toast('Password updated.'); e.target.reset(); checks(); $('[data-err1]').textContent = ''; } catch (err) { $('[data-err1]').textContent = err.message; } };
  $('[data-pin]').onclick = async () => {
    if (a.pin) { if (await confirmBox('Turn off PIN', 'Log in with your password only?', 'Turn off')) { await st.setPin(null); toast('PIN turned off.'); render(); } return; }
    $('[data-pinbox]').innerHTML = `<label class="lbl" for="pn">Choose a 6-digit PIN</label><input class="inp" id="pn" inputmode="numeric" maxlength="6" autocomplete="off"><div class="err" role="alert" data-err2></div><button class="btn btn-gold btn-block" data-savepin>Turn on</button>`;
    $('#pn').focus();
    $('[data-savepin]').onclick = async () => { try { await st.setPin($('#pn').value.trim()); toast('PIN turned on.'); render(); } catch (err) { $('[data-err2]').textContent = err.message; } };
  };
}
function historyPage() {
  const a = st.me(); let tab = 'spins';
  view.innerHTML = `<div class="narrow" style="max-width:760px">${backHead('History')}<div class="tabsbar" role="tablist"><button role="tab" data-t="spins">Game rounds</button><button role="tab" data-t="tx">Transactions</button></div><div class="card" data-box></div></div>`;
  const paint = () => {
    $$('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab)));
    $('[data-box]').innerHTML = tab === 'tx' ? txTable(a.tx.slice(0, 100)) : a.spins.length ? `<table class="tbl"><thead><tr><th>When</th><th>Slot</th><th class="r">Stake</th><th class="r">Win</th></tr></thead><tbody>${a.spins.slice(0, 100).map(s => `<tr><td>${when(s.at)}</td><td>${esc(byId(s.game)?.title || s.game)}${s.note ? `<br><span class="muted" style="font-size:12px">${s.note}</span>` : ''}</td><td class="r num">${st.fmt(s.stake)}</td><td class="r num" style="color:${s.win > 0 ? 'var(--ok)' : 'inherit'}">${st.fmt(s.win)}</td></tr>`).join('')}</tbody></table>
      <p class="muted" style="font-size:13px">Showing the last ${Math.min(100, a.spins.length)} rounds in Real mode.</p>` : '<div class="empty">No Real-mode rounds yet.</div>';
  };
  $$('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; paint(); });
  paint();
}
function limits() {
  const a = st.me(); st.applyPendingLimits(a);
  const p = a.limits.pending;
  view.innerHTML = `<div class="narrow">${backHead('Responsible gaming')}
    <form class="card" data-lim><h2 style="font-size:20px">Credit top-up limits</h2><p class="muted" style="margin-top:4px;font-size:14px">Cap how many free credits you can add. Lower limits apply at once, higher limits after 24 hours. 0 = no limit.</p>
      ${['daily', 'weekly', 'monthly'].map(k => `<label class="lbl" for="l-${k}">${k[0].toUpperCase() + k.slice(1)} limit (CR)</label><input class="inp" id="l-${k}" name="${k}" inputmode="numeric" value="${a.limits[k]}">
        <p class="muted" style="font-size:12px;margin:4px 0 0">Used: ${st.fmt(st.topupUsed(a, k))} CR${p && k in p ? ` · changes to ${st.fmt0(p[k])} on ${when(p.at)}` : ''}</p>`).join('')}
      <button class="btn btn-gold btn-block" style="margin-top:14px">Save limits</button></form>
    <div class="card"><h2 style="font-size:20px">Reality check</h2><p class="muted" style="margin-top:4px;font-size:14px">Get a reminder of how long you've been playing.</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${[[0, 'Off'], [15, '15 min'], [30, '30 min'], [60, '60 min']].map(([v, l]) => `<button class="chip" data-rem="${v}" aria-pressed="${a.reminder === v}">${l}</button>`).join('')}</div></div>
    <div class="card"><h2 style="font-size:20px">Take a break</h2><p class="muted" style="margin-top:4px;font-size:14px">${a.breakUntil > Date.now() ? `You're on a break until ${when(a.breakUntil)}. Spins in Real mode are paused.` : 'Pause Real-mode play for a while. You can still browse.'}</p>
      ${a.breakUntil > Date.now() ? '' : `<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px">${[[1, '24 hours'], [7, '7 days'], [30, '30 days']].map(([d, l]) => `<button class="btn btn-dark btn-sm" data-break="${d}">${l}</button>`).join('')}</div>`}</div>
    <div class="card" style="border-color:var(--red-1)"><h2 style="font-size:20px">Self-exclusion</h2><p class="muted" style="margin-top:4px;font-size:14px">Lock your account for 6 months or longer. You will be logged out and can't log in until it ends. This can't be undone early.</p>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">${[[182, '6 months'], [365, '1 year']].map(([d, l]) => `<button class="btn btn-red btn-sm" data-excl="${d}">${l}</button>`).join('')}</div></div>
    <p class="notice">If gaming stops being fun, talk to someone you trust, or visit <a href="https://www.begambleaware.org" target="_blank" rel="noopener" style="color:var(--gold-1)">BeGambleAware</a> or <a href="https://www.gamblingtherapy.org" target="_blank" rel="noopener" style="color:var(--gold-1)">Gambling Therapy</a> for free, confidential help.</p></div>`;
  $('[data-lim]').onsubmit = e => { e.preventDefault(); const f = e.target; st.setLimits({ daily: f.daily.value, weekly: f.weekly.value, monthly: f.monthly.value }); toast(a.limits.pending ? 'Saved. Higher limits apply in 24 hours.' : 'Limits saved.'); render(); };
  $$('[data-rem]').forEach(b => b.onclick = () => { a.reminder = +b.dataset.rem; sessionStart = Date.now(); st.save(); toast(a.reminder ? `Reminder every ${a.reminder} minutes.` : 'Reminder off.'); render(); });
  $$('[data-break]').forEach(b => b.onclick = async () => { if (await confirmBox('Take a break', `Pause Real-mode play for ${b.textContent}? You can't end the break early.`, 'Start break')) { a.breakUntil = Date.now() + b.dataset.break * 864e5; st.note('Break started until ' + when(a.breakUntil) + '.'); st.save(); render(); } });
  $$('[data-excl]').forEach(b => b.onclick = async () => { if (await confirmBox('Self-exclude', `Lock your account for ${b.textContent}? You will be logged out now and can't log in until ${new Date(Date.now() + b.dataset.excl * 864e5).toLocaleDateString('en-GB')}.`, 'Lock account')) { a.excludedUntil = Date.now() + b.dataset.excl * 864e5; st.logout(); toast('Your account is locked.'); go('#/'); } });
}
function notifications() {
  const a = st.me();
  if (!a) return go('#/auth');
  view.innerHTML = `<div class="narrow">${backHead('Notifications')}<div class="card">${a.notes.length ? a.notes.map(n => `<div class="row" style="align-items:flex-start;padding:12px 0"><span>${n.read ? '' : '<span style="color:var(--red-1)">● </span>'}${esc(n.text)}</span><span class="muted" style="font-size:12px;white-space:nowrap">${when(n.at)}</span></div>`).join('') : '<div class="empty">No notifications.</div>'}</div></div>`;
  a.notes.forEach(n => n.read = true); st.save(); setTimeout(shell, 50);
}

// ---------------- static pages ----------------
const PAGES = {
  about: ['About Vegas Games', `<p>Vegas Games is a slots entertainment demo. It has original slot games from fictional studios, jackpots, a daily Champion Wheel, missions and a VIP club.</p><p>Everything runs in your browser. Accounts, balances and history are stored on this device only.</p>`],
  terms: ['Terms & conditions', `<ol><li>Vegas Games is for entertainment only and for adults aged 18 or older.</li><li>All balances are virtual credits (CR). Credits have no cash value and can't be bought, sold, transferred or paid out.</li><li>Prizes from the wheel, missions and jackpots are virtual credits or free spins.</li><li>Game results are random. Malfunction voids all pays and plays.</li><li>Data is stored only in this browser. Clearing site data deletes your account.</li><li>Game titles, studios and characters are fictional.</li></ol>`],
  privacy: ['Privacy policy', `<p>Vegas Games stores your username, email, hashed password and play history in this browser's local storage. Nothing is sent to a server.</p><p>Passwords and PINs are stored as salted PBKDF2 hashes. Clear your browser's site data to delete everything.</p>`],
  responsible: ['Responsible gaming', `<p>Play for fun, set limits and take breaks. Use <a href="#/account/limits" style="color:var(--gold-1)">Limits &amp; self-exclusion</a> to set top-up limits, reminders, breaks or a full self-exclusion.</p><p>Signs to watch: playing longer than planned, chasing losses, hiding play from others, feeling anxious when not playing.</p><p>Free, confidential help: <a href="https://www.begambleaware.org" target="_blank" rel="noopener" style="color:var(--gold-1)">BeGambleAware</a>, <a href="https://www.gamblingtherapy.org" target="_blank" rel="noopener" style="color:var(--gold-1)">Gambling Therapy</a>.</p>`]
};
function info(id) {
  const [t, html] = PAGES[id] || PAGES.about;
  view.innerHTML = `<div class="narrow">${backHead(t, st.me() ? '#/menu' : '#/')}<div class="card" style="line-height:1.6">${html}</div>${footer()}</div>`;
}

// ---------------- support chat ----------------
const BOT = [
  [/credit|balance|top.?up|deposit|money/i, 'Credits are virtual and free. Open Wallet and tap "Get credits". There are no deposits or payouts.'],
  [/withdraw|cash ?out|payout/i, 'Vegas Games has no withdrawals: credits have no cash value.'],
  [/wheel|spin.*day/i, 'You can spin the Champion Wheel once every 24 hours. Bonus prizes are multiplied by your VIP tier.'],
  [/mission/i, 'Open Slot Missions, opt in, then play. When the bar is full, claim your reward under Completed.'],
  [/free ?spin/i, 'Free spins play at 0.20 CR on any slot in Real mode and are used before your balance.'],
  [/jackpot/i, 'Jackpots can drop on any paid spin in Real mode. Each stake grows the GRAND, MAJOR, MINOR and MINI meters.'],
  [/password|pin|log ?in|account/i, 'Change your password or turn on the 6-digit login PIN in My Account → Security. Accounts live only in this browser.'],
  [/limit|break|exclu|addict|stop/i, 'Set limits, reminders, breaks or self-exclusion in My Account → Limits & self-exclusion. You can also reach BeGambleAware for free help.'],
  [/vip|tier|point/i, 'You get 1 VIP point per credit staked in Real mode. Tiers: Amateur, Pro, Champion, Master, Invincible.'],
  [/demo/i, 'Demo mode uses a separate 5,000 CR play balance and doesn\'t touch your account.']
];
function openChat() {
  const log = [{ me: false, t: 'Hi! I\'m the Vegas Games assistant. How can I help?' }];
  modal('Live support', `<div class="chat"><div class="msgs" data-msgs aria-live="polite"></div>
    <div class="quickr">${['Get credits', 'Free spins', 'Champion Wheel', 'Jackpots', 'Limits', 'Password'].map(q => `<button class="chip" data-q>${q}</button>`).join('')}</div>
    <form class="chatin" data-cf><label class="sr" for="cm">Message</label><input class="inp" id="cm" placeholder="Type a message" autocomplete="off"><button class="btn btn-gold">Send</button></form></div>`, b => {
    const paint = () => { const m = $('[data-msgs]', b); m.innerHTML = log.map(x => `<div class="msg ${x.me ? 'me' : 'bot'}">${esc(x.t)}</div>`).join(''); m.scrollTop = m.scrollHeight; };
    const ask = t => { if (!t.trim()) return; log.push({ me: true, t }); paint(); setTimeout(() => { log.push({ me: false, t: (BOT.find(([r]) => r.test(t)) || [0, 'Thanks! I can help with credits, free spins, the wheel, missions, jackpots, VIP, security and limits. What do you need?'])[1] }); paint(); }, 600); };
    $$('[data-q]', b).forEach(q => q.onclick = () => ask(q.textContent));
    $('[data-cf]', b).onsubmit = e => { e.preventDefault(); const i = $('#cm', b); ask(i.value); i.value = ''; };
    paint();
  });
}

// ---------------- reality check ----------------
let sessionStart = Date.now(), lastRemind = Date.now();
setInterval(() => {
  const a = st.me(); if (!a?.reminder) return;
  if (Date.now() - lastRemind >= a.reminder * 6e4) { lastRemind = Date.now(); const m = Math.round((Date.now() - sessionStart) / 6e4); toast(`Reality check: you've been playing for ${m} minutes. Take a break if you need one.`); }
}, 15000);

render();
