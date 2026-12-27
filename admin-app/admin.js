// Vegas Games admin panel. Talks to the casino's admin API; the session token lives in sessionStorage.
// the new panel (vegasgames-admin) talks to the new site (vegasgames); the old panel keeps the old one
import { t, setLang, lang, LANGS, pickLang, money, dateTime, num } from './i18n.js';
// r36.48: no pinch or double-tap zoom (owner's choice). Android follows the viewport tag; iOS Safari ignores
// user-scalable=no, so its pinch gesture is stopped here and double-tap zoom by touch-action in the CSS.
['gesturestart', 'gesturechange', 'gestureend'].forEach(t => document.addEventListener(t, e => e.preventDefault(), { passive: false }));
document.addEventListener('touchmove', e => { if (e.touches.length > 1 || (e.scale && e.scale !== 1)) e.preventDefault(); }, { passive: false });

const INSTANT_G = [['crash', 'Rocket Rush'], ['mines', 'Mine Field'], ['plinko', 'Gold Drop'], ['jacks', 'Vegas Jacks'], ['deuces', 'Vegas Deuces'], ['keno', 'Vegas Keno'], ['hilo', 'High Card'], ['dice', 'Lucky Line'], ['dice3', 'Three Dice'], ['dt', 'Dragon Tiger'], ['tcp', 'Vegas Three Card'], ['scratch', 'Scratch Cards'], ['bingo', 'Vegas Bingo'], ['derby', 'Vegas Derby'], ['rbingo', 'Reel Bingo'], ['reddog', 'Red Dog'], ['stud', 'Vegas Stud'], ['kenolive', 'Keno Live']];   // r37.13
const LOCAL = /^(localhost|127\.0\.0\.1)$/.test(location.hostname), NEW = location.hostname === 'vegasgames-admin.vercel.app';
// a preview of this panel (branch URL) talks to the preview of the casino on the same branch (test data only)
const PV = /^vegas-games-admin-git-([a-z0-9-]+)-4-men\.vercel\.app$/.exec(location.hostname);
const CASINO = LOCAL ? `http://${location.hostname}:8765/` : NEW ? 'https://vegasgames.vercel.app/' : PV ? `https://vegas-games-demo-git-${PV[1]}-4-men.vercel.app/` : 'https://vegas-games-demo.vercel.app/';
const API = CASINO + 'api/admin';
const app = document.getElementById('app');
const $ = (q, el = document) => el.querySelector(q), $$ = (q, el = document) => [...el.querySelectorAll(q)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// amounts and dates follow the panel language (EUR always)
const eur = v => money(v);
const int = v => num(v);
const when = v => dateTime(v);
setLang(localStorage.getItem('vga-lang') || 'en');
const RANK = { support: 1, admin: 2, owner: 3 };
const AV = ['#8a0f14', '#7a4a00', '#0f5132', '#1e3a8a', '#5b21b6', '#7c2d12', '#155e75', '#86198f'];
const KIND = { spin: 'Spin', credit: 'Added EUR', deposit: 'Deposit (transfer)', bonus: 'Bonus', wheel: 'Wheel', mission: 'Mission', jackpot: 'Jackpot', buy: 'Buy Bonus', gamble: 'Gamble', admin_adjust: 'Admin adjust', register: 'Registered', rg: 'Responsible play' };

// the installed app (Vegas Admin) keeps you signed in between launches; a browser tab keeps the session per tab
const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const TOK = STANDALONE ? localStorage : sessionStorage;
let token = TOK.getItem('vga-token') || sessionStorage.getItem('vga-token'), me = null, catalog = [], cache = {};
const can = role => me && RANK[me.role] >= RANK[role];
// r37.26: the owner may tick only some areas for a colleague (the server checks every action too)
const AREA_OF = { dashboard: 'reports', support: 'support', alerts: 'system', players: 'players', p360: 'players', cashier: 'cashier', activity: 'players', reports: 'reports', daily: 'reports', games: 'games', lobby: 'games', tables: 'games', promos: 'promos', bonuses: 'promos', news: 'promos', wheel: 'promos', events: 'promos', missions: 'promos', jackpots: 'games', vip: 'promos', messages: 'players', audit: 'system', health: 'system', safety: 'system', launch: 'system' };
const has = a => !me?.allow || me.role === 'owner' || me.allow.includes(a), pg = id => can(NAV.find(n => n[0] === id)?.[3] || 'support') && (!AREA_OF[id] || has(AREA_OF[id])), homeOf = () => pg('dashboard') ? 'dashboard' : 'handover';
const HX = () => ({ api, LR, $, $$, busy, toast, esc, when, me, modal, eur, int, can, confirmBox, counts: n => { counts = { ...(counts || {}), handover: n }; paintCounts(); } }), X2 = () => import('./extras2.js');

async function api(a, args = {}) {
  let r;
  try { r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: JSON.stringify({ a, ...args }) }); }
  catch { const e = new Error(t('e.offline')); e.offline = true; throw e; }
  let j = {}; try { j = await r.json(); } catch {}
  if (r.status === 401 && a !== 'login') { token = null; TOK.removeItem('vga-token'); sessionStorage.removeItem('vga-token'); me = null; render(); }
  if (r.status === 428) { me && (me.mustChange = true); render(); }
  if (!r.ok) { const e = new Error(errText(j)); e.code = j.code; e.p = j.p; e.changes = j.changes; e.status = r.status; throw e; }
  if (j.admin) { me = j.admin; applyLang(); }
  return j;
}
// server errors with a code are shown in the panel language
function errText(j) {
  if (!j.code) return j.error || 'Request failed.';
  const p = { ...(j.p || {}) };
  if (j.code === 'state') { p.state = t('s.' + p.state).toLowerCase(); p.by = p.by ? t('e.by', { who: p.by }) : ''; }
  const k = 'e.' + j.code, out = t(k, p); return out === k ? j.error : out;
}
function applyLang() { const l = pickLang(me?.lang || localStorage.getItem('vga-lang')); try { localStorage.setItem('vga-lang', l); } catch {} setLang(l); }
function toast(t, kind = '') {
  let box = $('.toasts'); if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); document.body.append(box); }
  const e = document.createElement('div'); e.className = 'toast ' + kind; e.textContent = t; box.append(e); setTimeout(() => e.remove(), 3500);
}
function modal(title, html, mount) {
  const w = document.createElement('div'); w.className = 'modal';
  w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="hd"><h2>${esc(title)}</h2><button class="x" data-x aria-label="Close">×</button></div><div class="bd">${html}</div></div>`;
  const close = () => { w.remove(); document.removeEventListener('keydown', k); };
  const k = e => { if (e.key === 'Escape') close(); };
  w.addEventListener('click', e => { if (e.target === w || e.target.closest('[data-x]')) close(); });
  document.addEventListener('keydown', k); document.body.append(w);
  mount?.($('.bd', w), close);
  return close;
}
const confirmBox = (title, text, ok = 'Confirm') => new Promise(res => {
  let yes = false;
  const close = modal(title, `<p>${esc(text)}</p><div class="row" style="justify-content:flex-end"><button class="btn btn-dark" data-no>Cancel</button><button class="btn btn-red" data-yes>${esc(ok)}</button></div>`, (b, c) => {
    $('[data-no]', b).onclick = () => c(); $('[data-yes]', b).onclick = () => { yes = true; c(); };
  });
  const iv = setInterval(() => { if (!document.contains($('.modal [data-yes]')) ) { clearInterval(iv); res(yes); } }, 100);
  void close;
});
const busy = async (btn, fn) => { if (btn) btn.disabled = true; try { return await fn(); } catch (e) { toast(e.message, 'red'); } finally { if (btn) btn.disabled = false; } };

// ---------------- login ----------------
// r36.93: a random number that lets the server recognise this browser (it keeps only a scrambled form of it)
function deviceId() { let d = ''; try { d = localStorage.getItem('vga-did') || ''; if (!/^[a-f0-9]{32}$/.test(d)) { d = [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''); localStorage.setItem('vga-did', d); } } catch {} return d; }
function loginView(err = '') {
  app.innerHTML = `<div class="login"><div class="box card"><img class="logo" src="img/logo-sm.webp" alt="Vegas Games"><h1 class="goldtext">ADMIN PANEL</h1><p class="muted">Staff only. All actions are logged.</p>
    <form data-f><label class="lbl" for="u">Username</label><input class="inp" id="u" name="u" autocomplete="username" required>
    <label class="lbl" for="p">Password</label><input class="inp" id="p" name="p" type="password" autocomplete="current-password" required>
    <div data-c2 hidden><label class="lbl" for="code">${LR('6-digit code from your phone (or a recovery code)', 'Codul de 6 cifre din telefon (sau un cod de rezervă)')}</label><input class="inp" id="code" name="code" inputmode="text" autocomplete="one-time-code" maxlength="12" autocapitalize="characters"></div>
    <div class="err" role="alert">${esc(err)}</div><button class="btn btn-red btn-block" style="margin-top:6px">Sign in</button></form></div></div>`;
  $('[data-f]').onsubmit = async e => {
    e.preventDefault(); const f = e.target, b = $('button', f); b.disabled = true;
    try { const j = await api('login', { username: f.u.value, password: f.p.value, code: f.code.value.trim() || undefined, did: deviceId() }); token = j.token; TOK.setItem('vga-token', token); me = j.admin; const next = sessionStorage.getItem('vga-next'); sessionStorage.removeItem('vga-next'); if (next && next !== location.hash) location.hash = next; else if (!next) location.hash = '#/dashboard'; render(); }
    catch (err) { b.disabled = false; const two = err.code === 'need2' || err.code === 'bad2'; if (two) { $('[data-c2]', f).hidden = false; f.code.value = ''; f.code.focus(); } $('.err', f).textContent = err.code === 'need2' ? '' : err.message; }
  };
}
function changePwView() {
  app.innerHTML = `<div class="login"><div class="box card"><img class="logo" src="img/logo-sm.webp" alt=""><h1 class="goldtext">SET YOUR PASSWORD</h1><p class="muted">Choose a new password before you continue.</p>
    <form data-f><label class="lbl" for="c">Current (temporary) password</label><input class="inp" id="c" type="password" autocomplete="current-password">
    <label class="lbl" for="n">New password</label><input class="inp" id="n" type="password" autocomplete="new-password"><p class="muted" style="text-align:left;font-size:12px;margin:4px 0">8+ characters, 1 number, 1 uppercase letter.</p>
    <div class="err" role="alert"></div><button class="btn btn-gold btn-block">Save password</button></form>
    <button class="btn btn-dark btn-block" style="margin-top:8px" data-out>Log out</button></div></div>`;
  $('[data-f]').onsubmit = async e => { e.preventDefault(); try { const j = await api('password', { current: $('#c').value, next: $('#n').value }); me = j.admin; toast('Password saved.'); render(); } catch (err) { $('.err').textContent = err.message; } };
  $('[data-out]').onclick = logout;
}
async function logout() {
  // this phone stops receiving notifications for this account
  let endpoint = null; try { const sub = await (await navigator.serviceWorker?.getRegistration())?.pushManager.getSubscription(); if (sub) { endpoint = sub.endpoint; await sub.unsubscribe(); } } catch {}
  try { await api('logout', { endpoint }); } catch {}
  token = null; TOK.removeItem('vga-token'); sessionStorage.removeItem('vga-token'); me = null; render();
}

// ---------------- shell ----------------
const NAV = [
  ['dashboard', 'Dashboard', '▦', 'support'], ['handover', 'Shift handover', '🤝', 'support'], ['support', 'Support inbox', '💬', 'support'], ['alerts', 'Alerts', '⚠', 'support'], ['notifications', 'Notifications', '🔔', 'support'], ['players', 'Players', '👤', 'support'], ['p360', 'Player 360', '🔎', 'support'], ['cashier', 'Cashier', '🏦', 'support'], ['activity', 'Activity', '⚡', 'support'], ['reports', 'Reports', '📈', 'support'], ['daily', 'Daily report', '📅', 'admin'],
  ['games', 'Games', '🎰', 'admin'], ['lobby', 'Lobby', '🏠', 'admin'], ['tables', 'Table games', '🃏', 'support'], ['promos', 'Promotions', '🎁', 'admin'], ['news', "What's new", '📣', 'admin'], ['bonuses', 'Bonuses', '💶', 'admin'], ['wheel', 'Champion Wheel', '🎡', 'admin'], ['events', 'Tournaments & drops', '🏆', 'admin'], ['missions', 'Missions', '🏅', 'admin'],
  ['jackpots', 'Jackpots', '♠', 'admin'], ['vip', 'VIP tiers', '👑', 'admin'], ['messages', 'Messages', '✉', 'support'], ['audit', 'Audit log', '🧾', 'admin'], ['health', 'App health', '🩺', 'support'], ['safety', 'Safety', '🛟', 'admin'], ['launch', 'General test', '✅', 'support'],
  ['admins', 'Admins', '🛡', 'owner'], ['settings', 'Settings', '⚙', 'support']
];
const navName = id => t('nav.' + id);
function shell(title) {
  const page = (location.hash.slice(2).split('/')[0]) || 'dashboard';
  app.innerHTML = `<div class="shell"><nav class="side" aria-label="Admin">
    <a href="${CASINO}" target="_blank" rel="noopener" style="min-height:auto;padding:0;display:block"><img class="logo" src="img/logo-sm.webp" alt="Vegas Games"></a><div class="tag">ADMIN PANEL</div><button class="side-x" data-menux aria-label="${LR('Close menu', 'Închide meniul')}">×</button>${PV || LOCAL ? `<div class="pvtag">${t('shell.preview')}</div>` : ''}
    <button class="side-search" data-find>🔍 ${LR('Find anything…', 'Caută orice…')}</button>
    ${NAV_GROUPS.map(([gt, ids]) => { const items = NAV.filter(n => ids.includes(n[0]) && pg(n[0])); return items.length ? `<div class="navg">${esc(gt())}</div>` + items.map(([id, , ic]) => `<a href="#/${id}" ${page === id ? 'aria-current="page"' : ''}>${navIcon(id, ic)}<span class="nl">${navName(id)}<small>${esc(hint(id))}</small></span>${id === 'support' || id === 'alerts' || id === 'cashier' || id === 'handover' ? `<span class="navn" data-navn="${id}" hidden></span>` : ''}</a>`).join('') : ''; }).join('')}
    <div class="sp"></div><div class="me">${t('shell.signed')} <b>${esc(me.username)}</b><br><span class="badge b-gold">${me.role.toUpperCase()}</span> <button class="btn btn-sm btn-dark" data-out style="margin-left:6px">${t('shell.logout')}</button></div></nav>
    <div class="main"><header class="topbar"><button class="menu-btn" data-menu aria-label="Menu">☰</button><h1>${esc(title)}</h1><span class="grow"></span><button class="btn btn-sm btn-dark find-btn" data-find aria-label="${LR('Find a setting', 'Caută o setare')}">🔍</button><a class="btn btn-sm btn-ghost" href="${CASINO}" target="_blank" rel="noopener">${t('shell.open')}</a></header>
    ${hint(page) ? `<p class="pghint">${esc(hint(page))}</p>` : ''}
    <div class="content" id="c"><div class="empty">Loading…</div></div></div>
    <nav class="tabbar" aria-label="${LR('Main', 'Principal')}">${TABS.filter(([id]) => pg(id)).map(([id, en, ro]) => `<a href="#/${id}" ${page === id ? 'aria-current="page"' : ''}>${navIcon(id)}<span>${LR(en, ro)}</span><i class="navn" data-tabn="${id}" hidden></i></a>`).join('')}<button data-menu2>${'<span class="ic tmenu" aria-hidden="true">☰</span>'}<span>${LR('All', 'Toate')}</span><i class="navn" data-tabn="more" hidden></i></button></nav></div>`;
  $('[data-out]').onclick = logout;
  $('[data-menu]').onclick = $('[data-menu2]').onclick = () => { const o = $('.side').classList.toggle('open'); document.body.classList.toggle('menu-open', o); };
  $('[data-menux]').onclick = () => { $('.side').classList.remove('open'); document.body.classList.remove('menu-open'); };
  document.body.classList.remove('menu-open');
  $$('[data-find]').forEach(b => b.onclick = () => { $('.side').classList.remove('open'); finder(); });
  $$('.side a').forEach(a => a.addEventListener('click', () => { $('.side').classList.remove('open'); document.body.classList.remove('menu-open'); }));
  paintCounts();
  return $('#c');
}

// ---------------- r36.55 easier to use: grouped menu, "find a setting", jump bar, Save always in reach ----------------
const LR = (en, ro) => lang() === 'ro' ? ro : en;
// r36.84: a picture (Canva) and one plain sentence for every page; the five pages used most sit in a bar at the bottom on phones
const PIC = { dashboard: 'chart', support: 'chat', alerts: 'alert', players: 'player', cashier: 'cashier', reports: 'chart', games: 'slot', lobby: 'banner', promos: 'gift', wheel: 'wheel', events: 'trophy', bonuses: 'cashier', jackpots: 'crown', settings: 'gear' };
const navIcon = (id, ic) => PIC[id] ? `<img class="ic icp" src="img/ic/${PIC[id]}.webp" alt="" width="30" height="30">` : `<span class="ic" aria-hidden="true">${ic || NAV.find(n => n[0] === id)?.[2] || ''}</span>`;
const TABS = [['dashboard', 'Home', 'Acasă'], ['players', 'Players', 'Jucători'], ['cashier', 'Cashier', 'Casierie'], ['games', 'Games', 'Jocuri']];
const HINT = {
  news: ['Write what changed in the casino', 'Scrie ce s-a schimbat în cazinou'],
  handover: ['Notes for the next colleague', 'Note pentru colegul care urmează'],
  bonuses: ['What bonuses cost you, level and birthday rewards, bonus for a group of players', 'Cât te costă bonusurile, recompense de nivel și zi de naștere, bonus pentru un grup de jucători'],
  safety: ['Safety copies, linked accounts, documents to check', 'Copii de siguranță, conturi legate, acte de verificat'], launch: ['40 steps on three phones before opening', '40 de pași pe trei telefoane înainte de deschidere'],
  health: ['Errors on the players’ phones and slots that pay more or less than they should', 'Erori de pe telefoanele jucătorilor și jocuri care plătesc altfel decât trebuie'],
  dashboard: ['What needs you now and how the casino is doing', 'Ce ai de făcut acum și cum merge cazinoul'], support: ['Answer players in chat', 'Răspunzi jucătorilor pe chat'], alerts: ['Things to check: unusual wins, errors', 'De verificat: câștiguri neobișnuite, erori'],
  notifications: ['Everything sent to you', 'Tot ce ai primit'], players: ['Find a player, change balance, block', 'Cauți un jucător, modifici soldul, blochezi'], p360: ['One player: money, games, limits', 'Un jucător: bani, jocuri, limite'],
  cashier: ['Approve deposits and withdrawals', 'Aprobi depuneri și retrageri'], activity: ['Live list of what players do', 'Ce fac jucătorii, în direct'], reports: ['Stakes, wins and result per period', 'Mize, câștiguri și rezultat pe perioade'], daily: ['One day: every game and its return', 'O zi: fiecare joc și cât a plătit'],
  games: ['Tap a game to change its name, stakes or payout', 'Apasă pe un joc ca să-i schimbi numele, mizele sau plata'], lobby: ['Home page: banners, top 10, rows, footer', 'Prima pagină: bannere, top 10, rânduri, subsol'], tables: ['Roulette, blackjack, poker, instant games', 'Ruletă, blackjack, poker, jocuri instant'],
  promos: ['Welcome bonus, promo codes, invites', 'Bonus de bun venit, coduri, invitații'], wheel: ['Prizes on the wheel', 'Premiile de pe roată'], events: ['Tournaments and surprise prizes', 'Turnee și premii surpriză'], missions: ['Tasks that give players rewards', 'Sarcini cu recompense pentru jucători'],
  jackpots: ['Meters, chance and which games feed them', 'Contoare, șansă și ce jocuri le alimentează'], vip: ['Levels, points and cashback', 'Niveluri, puncte și cashback'], messages: ['Write to one player or to everyone', 'Scrii unui jucător sau tuturor'], audit: ['Who changed what and when', 'Cine ce a schimbat și când'],
  admins: ['Staff accounts and roles', 'Conturi de personal și roluri'], settings: ['Password, language, maintenance', 'Parolă, limbă, mentenanță']
};
const hint = id => HINT[id] ? LR(...HINT[id]) : '';
const NAV_GROUPS = [
  [() => LR('Every day', 'Zi de zi'), ['dashboard', 'handover', 'support', 'alerts', 'notifications', 'cashier', 'activity', 'reports', 'daily']],
  [() => LR('Players', 'Jucători'), ['players', 'p360', 'messages']],
  [() => LR('Casino', 'Cazinou'), ['games', 'lobby', 'tables', 'jackpots']],
  [() => LR('Promotions', 'Promoții'), ['news', 'bonuses', 'promos', 'wheel', 'events', 'missions', 'vip']],
  [() => LR('System', 'Sistem'), ['health', 'safety', 'launch', 'audit', 'admins', 'settings']]
];
// every setting a search can find: [page hash, heading to scroll to ('' = top of the page), title, extra words (English and Romanian)]
const FIND = [
  ['#/bonuses', '', 'What bonuses cost', 'cost bonusuri cat ma costa roata misiuni turnee cashback'], ['#/bonuses', 'Level and birthday', 'Level and birthday rewards', 'nivel zi de nastere recompense'], ['#/bonuses', 'Campaign', 'Campaign for a group of players', 'campanie grup jucatori noi vip activi mesaj bonus'],
  ['#/lobby', 'Top 10 Slots', 'Top 10 Slots', 'top zece home acasa'], ['#/lobby', 'Recommended for you', 'Recommended for new players', 'recomandate jucatori noi'],
  ['#/lobby', 'Categories', 'Categories (slot rows)', 'categorii randuri'], ['#/lobby', 'Recent wins', 'Recent wins bar', 'castiguri recente bara ticker'],
  ['#/lobby', 'Daily gift calendar', 'Daily gift calendar', 'cadou zilnic calendar'], ['#/lobby', 'Daily Tournament prizes', 'Daily Tournament prizes', 'turneu zilnic premii'],
  ['#/lobby', 'Footer', 'Footer (bottom of every page)', 'subsol jos linkuri copyright 18+ termeni'], ['#/lobby', 'VG Coins shop', 'VG Coins shop', 'magazin monede rame shop'],
  ['#/lobby', 'Game of the month', 'Game of the month', 'jocul lunii'], ['#/lobby', 'Home page sections', 'Home page sections (show / hide)', 'sectiuni home ascunde arata bare'],
  ['#/lobby', 'Seasonal theme', 'Seasonal theme (Christmas, New Year, Easter)', 'tema craciun paste revelion anul nou sarbatori'], ['#/lobby', 'Banners on the home page', 'Banners on the home page', 'bannere carusel slide poze'],
  ['#/games', '', 'Games: titles, badges, on/off', 'jocuri sloturi titlu insigna'], ['#/games', 'pay more or less', 'Slot payout (return)', 'plata rtp returnare'],
  ['#/games', 'Highest stake', 'Highest stake on every slot', 'miza maxima'], ['#/games', 'Bonus features', 'Bonus features', 'functii bonus rotiri'],
  ['#/tables/settings', 'Instant games', 'Instant games: Rocket Rush, Mine Field, Gold Drop, video poker, keno, dice', 'jocuri instant crash mines plinko racheta video poker keno zaruri high card lucky line three dice jacks deuces'],
  ['#/games/casino', '', 'Hide or show live casino, tables and instant games', 'ascunde arata opreste porneste live casino mese ruleta blackjack baccarat hold em wheel instant hide show'],
  ['#/tables/now', '', 'Live tables now: who is playing, what is staked', 'mese live acum cine joaca pariat monitor'], ['#/tables/now', 'Slow rounds', 'Slow rounds (why a spin takes long)', 'runde lente rotire dureaza incet viteza'],
  ['#/tables/settings', 'Blackjack', 'Blackjack table', 'masa blackjack'], ['#/tables/settings', 'Hold’em', 'Poker (Texas Hold’em)', 'poker'], ['#/tables/settings', '', 'Table games settings (roulette, limits)', 'ruleta mese limite'],
  ['#/promos', 'Welcome', 'Welcome & sign-up bonus', 'bun venit bonus inregistrare'], ['#/promos', 'Session summary', 'Session summary', 'rezumat sesiune'],
  ['#/promos', 'Announcement', 'Announcement & wallet', 'anunt portofel'], ['#/promos', 'HOME CAROUSEL', 'Promotions carousel', 'promotii carusel'],
  ['#/promos', 'Promo codes', 'Promo codes', 'coduri promotionale'], ['#/promos', 'Invite a friend', 'Invite a friend', 'invita prieten recomandare'],
  ['#/wheel', '', 'Champion Wheel', 'roata noroc rotire'], ['#/events', '', 'Tournaments', 'turnee'], ['#/events', 'Daily surprise drops', 'Daily surprise drops', 'drop surpriza'],
  ['#/missions', '', 'Missions', 'misiuni'], ['#/jackpots', '', 'Jackpots', 'jackpot'], ['#/vip', '', 'VIP tiers & cashback', 'vip niveluri cashback'],
  ['#/cashier', '', 'Cashier: deposits & withdrawals', 'casierie depuneri retrageri banca iban'], ['#/players', '', 'Players', 'jucatori cont blocare'],
  ['#/messages', 'Push notification', 'Push notification to everyone', 'notificare push'], ['#/messages', 'Message one player', 'Message one player', 'mesaj jucator'],
  ['#/support', '', 'Support inbox (chat)', 'suport chat'], ['#/reports', '', 'Reports', 'rapoarte'], ['#/reports', 'Report per game', 'Report per game', 'raport joc speciala bonus returnat'], ['#/daily', 'Check a round receipt', 'Check a round receipt', 'verificare runda chitanta'],
  ['#/settings', 'Maintenance mode|Mentenanță', 'Maintenance: now or at a set hour', 'mentenanta inchis programata ora inchide'], ['#/settings', 'My password', 'My password', 'parola'], ['#/settings', 'Notifications on this phone', 'Notifications on this phone', 'notificari telefon'],
  ['#/admins', '', 'Staff accounts & roles', 'admini personal roluri'], ['#/audit', '', 'Audit log', 'jurnal'], ['#/alerts', '', 'Alerts', 'alerte'],
  ['#/safety', 'Safety copy', 'Safety copy (backup)', 'copie de siguranta backup descarca refacere'], ['#/safety', 'Linked accounts', 'Linked accounts', 'conturi legate duble abuz dispozitiv'], ['#/safety', 'Documents', 'Documents to check (identity)', 'acte buletin verificare kyc'], ['#/launch', '', 'General test (40 steps)', 'proba generala test lansare telefoane'],
  ['#/health', 'Game watch', 'Game watch: does every slot pay what it should', 'paza jocurilor plata rtp verde rosu'], ['#/health', 'Errors on phones', 'Errors on phones', 'erori telefoane defect bug'], ['#/health', 'Password by email', 'Password by email', 'parola uitata email resend'],
  ['#/news', '', "What's new: write it yourself", 'noutati scrie modificari anunt fereastra ce e nou update'], ['#/handover', '', 'Shift handover: notes for the next colleague', 'predare tura nota coleg de facut'], ['#/health', 'Space left for data|Cât spațiu mai ai', 'Space left for data', 'spatiu date limita supabase stocare plin'], ['#/bonuses', 'Campaign for a group|Campanie pentru un grup', 'What a campaign brought', 'rezultat campanie a meritat bonus'], ['#/admins', '', 'What each colleague may open', 'drepturi angajati casier permisiuni'],
  ['#/reports', 'New players, step by step|Drumul jucătorului nou', 'New players, step by step', 'drumul jucatorului nou inscriere depunere unde se opresc palnie'], ['#/reports', 'Searches with no result|Ce caută și nu găsesc', 'Searches with no result', 'cauta nu gasesc cautari fara rezultat jocuri lipsa'], ['#/health', 'Errors on phones|Erori pe telefoane', 'Errors, missing files and freezes on phones', 'erori telefoane blocaje fisiere lipsa'],
  ['#/dashboard', "This month's target|Ținta lunii", "This month's target", 'tinta lunii obiectiv plan cat mai am'], ['#/reports', 'File for the accountant|Fișier pentru contabil', 'File for the accountant (Excel)', 'contabil excel export depuneri retrageri luna'], ['#/reports', 'What players like|Ce le place jucătorilor', 'What players like', 'place jucatorilor like dislike apreciate'], ['#/tables/mp', '', 'Hours of the live tables', 'program orar mese live deschis inchis seara'], ['#/safety', 'Safety copy|Copie de siguranță', 'Full test of the safety copy', 'proba copie siguranta backup verificare completa'], ['#/reports', 'Compare periods|Compară perioadele', 'Compare periods: this week and last week', 'comparatie perioade saptamana trecuta luna trecuta crestere scadere'], ['#/reports', 'Busy hours|Orele aglomerate', 'Busy hours: when players play', 'ore aglomerate cand joaca zile varf'], ['#/games', '', 'Change the picture of a slot', 'poza coperta imagine joc telefon'], ['#/games/casino', '', 'Omaha, slot duel, pictures of tables and instant games', 'omaha duel poza mese instant'],
  ['#/tables/risk', '', 'Risk now: the most the live tables could pay', 'risc acum pierdere maxima mese live limita alerta'], ['#/dashboard', 'See the casino|Vezi cazinoul', 'See the casino as a player', 'vezi ca jucator previzualizare vip nou'], ['#/reports', 'PDF', 'PDF report', 'raport pdf luna ziua descarca']
];
const norm = x => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function finder() {
  const w = document.createElement('div'); w.className = 'find-w';
  w.innerHTML = `<div class="find" role="dialog" aria-modal="true" aria-label="${LR('Find a setting', 'Caută o setare')}"><div class="find-h"><input class="inp" data-q placeholder="${LR('Game or setting… (golden bells, footer)', 'Joc sau setare… (golden bells, subsol)')}" autocomplete="off"><button class="btn btn-dark btn-sm" data-x aria-label="Close">×</button></div><div class="find-r" data-r></div></div>`;
  document.body.appendChild(w);
  const close = () => w.remove(), q = $('[data-q]', w), r = $('[data-r]', w);
  const paint = () => {
    const words = norm(q.value).split(/\s+/).filter(Boolean);
    const hits = FIND.filter(f => { return pg(f[0].split('/')[1]) && words.every(x => norm(f[2] + ' ' + f[3] + ' ' + navName(f[0].split('/')[1])).includes(x)); });
    const gm = words.length && can('admin') && has('games') ? catalog.filter(g => { const h = norm(gameTitle(g.id) + ' ' + g.id); return words.every(x => h.includes(x)); }).slice(0, 8) : [];
    r.innerHTML = (gm.map(g => `<button class="find-i find-g" data-g="${g.id}"><img src="${coverOf(g.id)}" alt="" loading="lazy"><span><b>${esc(gameTitle(g.id))}</b><small>${esc(navName('games'))}</small></span></button>`).join('') + hits.slice(0, 30).map((f, i) => `<button class="find-i" data-i="${FIND.indexOf(f)}"><b>${esc(f[2])}</b><small>${esc(navName(f[0].split('/')[1]))}</small></button>`).join('')) || `<p class="muted" style="padding:10px">${LR('Nothing found.', 'Nimic găsit.')}</p>`;
  };
  q.oninput = paint; paint(); setTimeout(() => q.focus(), 50); if (can('admin') && !catalog.length) loadSettings().then(paint).catch(() => {});
  w.onclick = e => { if (e.target === w || e.target.closest('[data-x]')) return close(); const gb = e.target.closest('[data-g]'); if (gb) { close(); return openGame(gb.dataset.g); } const b = e.target.closest('[data-i]'); if (b) { close(); goTo(FIND[+b.dataset.i]); } };
  w.onkeydown = e => { if (e.key === 'Escape') close(); if (e.key === 'Enter') r.querySelector('.find-i')?.click(); };
}
const ownPic = id => cache.covers?.[id] ? `${CASINO}api/cover?g=${encodeURIComponent(id)}&v=${cache.covers[id]}` : '';   // r37.20 a picture put from the phone
const coverOf = id => ownPic(id) || `${CASINO}assets/slots/${id}/cover.webp`;
const loadCovers = async () => { try { cache.covers = (await api('covers')).covers; } catch { cache.covers ||= {}; } };
const editCover = async (id, name, url, done) => (await import('./extras.js')).coverEditor({ id, name, url, own: !!cache.covers?.[id], x: { modal, api, toast, busy, esc, LR, $ }, done: v => { cache.covers = v; done(); } });
// open Games on one slot (from the search)
function openGame(id) {
  const show = () => { const r = $(`tr[data-id="${id}"]`); if (!r) return false; r.hidden = false; r.classList.add('open'); r.scrollIntoView({ block: 'center' }); r.classList.add('flash'); setTimeout(() => r.classList.remove('flash'), 1800); return true; };
  if (location.hash === '#/games' && show()) return;
  location.hash = '#/games'; let n = 0; const iv = setInterval(() => { if (show() || ++n > 60) clearInterval(iv); }, 150);
}
function goTo([hash, head]) {
  const find = () => { if (!head) { scrollTo({ top: 0 }); return true; } const h = [...document.querySelectorAll('#c h2, #c h3')].find(x => head.split('|').some(y => norm(x.textContent).includes(norm(y)))); if (!h) return false; const card = h.closest('.card') || h; if (h.closest('details')) h.closest('details').open = true; card.scrollIntoView({ behavior: 'smooth', block: 'start' }); card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 2000); return true; };
  if (location.hash === hash) { find(); return; }
  location.hash = hash; let n = 0; const iv = setInterval(() => { if (find() || ++n > 40) clearInterval(iv); }, 150);
}
// runs after every page: a "jump to" bar on long pages, Save buttons that stay in reach, a marker for unsaved changes
let helperObs = null;
function helpers() {
  const c = $('#c'); if (!c) return;
  const run = () => {
    // Save buttons: the row that holds them sticks to the bottom of the screen while its card is in view
    $$('.card button', c).forEach(b => { if (/^(save|salveaz)/i.test(b.textContent.trim()) && !b.closest('.modal,.sheet')) { const row = b.parentElement; if (row && !row.classList.contains('stick') && !row.classList.contains('card') && !row.closest('table') && row.offsetHeight < 140) row.classList.add('stick'); } });
    // jump bar on pages with many sections
    const heads = $$(':scope .card > h2, :scope .card > h3, :scope > .card h2:first-child', c).filter((h, i, a) => a.indexOf(h) === i && h.textContent.trim().length > 1 && !h.closest('[data-bi],details'));
    const old = $('.jumpbar', c);
    if (heads.length >= 4 && !old) {
      const bar = document.createElement('nav'); bar.className = 'jumpbar'; bar.setAttribute('aria-label', LR('Sections on this page', 'Secțiunile paginii'));
      bar.innerHTML = heads.map((h, i) => `<button data-j="${i}">${esc(h.textContent.trim().replace(/\s+/g, ' ').slice(0, 34))}</button>`).join('');
      bar.onclick = e => { const b = e.target.closest('[data-j]'); if (!b) return; const card = heads[+b.dataset.j].closest('.card') || heads[+b.dataset.j]; const dt = heads[+b.dataset.j].closest('details'); if (dt) dt.open = true; card.scrollIntoView({ behavior: 'smooth', block: 'start' }); card.classList.add('flash'); setTimeout(() => card.classList.remove('flash'), 1600); };
      c.prepend(bar);
    }
  };
  run();
  helperObs?.disconnect(); let tmo; helperObs = new MutationObserver(() => { clearTimeout(tmo); tmo = setTimeout(run, 120); }); helperObs.observe(c, { childList: true, subtree: true });
  // unsaved changes: the card's Save button lights up until it is pressed
  c.oninput = c.onchange = e => { const card = e.target.closest('.card'); if (!card || e.target.closest('[data-q],.jumpbar')) return; const b = [...card.querySelectorAll('button')].find(x => /^(save|salveaz)/i.test(x.textContent.trim())); if (b) b.classList.add('unsaved'); };
  c.addEventListener('click', e => { const b = e.target.closest('button'); if (b && /^(save|salveaz)/i.test(b.textContent.trim())) b.classList.remove('unsaved'); if (e.target.closest('.switch')) { const card = e.target.closest('.card'); const sb = card && [...card.querySelectorAll('button')].find(x => /^(save|salveaz)/i.test(x.textContent.trim())); if (sb) sb.classList.add('unsaved'); } }, true);
}
let topBtn = null;
addEventListener('scroll', () => { if (!topBtn) { topBtn = document.createElement('button'); topBtn.className = 'totop'; topBtn.setAttribute('aria-label', 'Back to top'); topBtn.textContent = '↑'; topBtn.onclick = () => scrollTo({ top: 0, behavior: 'smooth' }); document.body.appendChild(topBtn); } topBtn.classList.toggle('on', scrollY > 900); }, { passive: true });

// ---------------- router ----------------
async function render() {
  if (!token) { const h = location.hash; if (h && h !== '#/' && h !== '#/dashboard') sessionStorage.setItem('vga-next', h); return loginView(); }
  if (!me) { try { me = (await api('me')).admin; applyLang(); } catch { return loginView(); } }
  if (me.mustChange) return changePwView();
  const [p0, p1, p2] = location.hash.slice(2).split('/');
  if (p0 === 'deposits') return location.replace('#/cashier' + (p1 ? '/dep/' + p1 : ''));   // older links
  const SFP = f => async () => { const m = await import('./safety.js'); return m.pages({ $, $$, api, esc, LR, shell, navName, modal, busy, toast, when, eur, can, me })[f](); };
  const pages = { safety: SFP('safety'), launch: SFP('launch'), health: healthPage, lobby: lobbyPage, events: eventsPage, bonuses: bonusPage, dashboard, daily: dailyPage, support: () => supportPage(p1 ? decodeURIComponent(p1) : null), alerts: () => alertsPage(p1 || null), notifications: notesPage, players: () => p1 ? player(decodeURIComponent(p1)) : players(), p360: () => p360Page(p1 ? decodeURIComponent(p1) : null), cashier: () => p1 && p2 ? cashierItem(p1 === 'wd' ? 'wd' : 'dep', decodeURIComponent(p2)) : cashierPage(p1), activity, reports, games: () => p1 === 'casino' ? casinoGames() : games(), tables: () => tablesPage(p1 || 'settings'), promos, wheel, missions, jackpots, vip, messages, audit, admins, settings, news: async () => { const c = shell(navName('news')), s = await loadSettings(), m = await import('./newsedit.js'); await m.newsPageAdmin(c, { ...HX(), casino: CASINO, games: catalog.map(g => [g.id, s.games[g.id]?.title || g.title]).sort((a, b) => a[1].localeCompare(b[1])) }); }, handover: async () => (await X2()).handPage(shell(navName('handover')), HX()) };
  const page = pages[p0] ? p0 : homeOf();
  if (!pg(page)) { location.hash = '#/' + homeOf(); return; }
  stopLive(); paintNav();
  try { await pages[page](); } catch (e) { const c = $('#c'); if (c) c.innerHTML = `<div class="notice red">${esc(e.message)}</div>`; }
  helpers();
}
addEventListener('hashchange', render);
async function loadSettings(force) { if (!cache.settings || force) { const j = await api('settings'); cache.settings = j.settings; cache.pools = j.pools; cache.promoUses = j.promoUses || {}; cache.homeSections = j.homeSections || []; catalog = j.catalog; cache.top10Default = j.top10Default; cache.adminCats = j.adminCats; cache.bannerArt = j.bannerArt; cache.bannerLinks = j.bannerLinks; cache.stakes = j.stakes; } return cache.settings; }
const gameTitle = id => cache.settings?.games?.[id]?.title || catalog.find(g => g.id === id)?.title || id || '—';

// ---------------- dashboard ----------------
async function dashboard() {
  const c = shell(navName('dashboard'));
  const [d] = await Promise.all([api('dashboard'), loadSettings()]);
  const t = d.report.totals, td = d.today, ggr = t.stake - t.win;
  const days = d.report.days, max = Math.max(1, ...days.map(x => Math.max(x.stake, x.win)));
  const quick = [['games', 'Games', 'Jocuri'], ['lobby', 'Home page & banners', 'Prima pagină și bannere'], ['promos', 'Promotions', 'Promoții'], ['jackpots', 'Jackpots', 'Jackpoturi'], ['players', 'Players', 'Jucători'], ['cashier', 'Cashier', 'Casierie'], ['support', 'Chat', 'Chat'], ['wheel', 'Wheel', 'Roata']].filter(([id]) => pg(id));
  // r37.14 the payout guard: slots that lose money, and slots that pay far less than they should
  const odd = d.odd || [], oddBox = (list, cls, h, tx) => list.length ? `<div class="card payguard ${cls}" data-payguard="${cls}"><h2>${h}</h2><p class="muted">${tx}</p><div class="pg-l">${list.slice(0, 40).map(x => `<span${x.on ? '' : ' class="off"'}><b>${esc(gameTitle(x.game))}</b> ${x.pct}%${x.on ? '' : ' · ' + LR('off', 'oprit')}</span>`).join('')}</div><a class="btn ${cls === 'over' ? 'btn-gold' : 'btn-dark'}" href="#/games">${LR('Open Games', 'Deschide Jocuri')}</a></div>` : '';
  c.innerHTML = `<div class="card" data-hand hidden style="margin-bottom:12px"></div><section class="today" data-today><div class="empty">${LR('Loading…', 'Se încarcă…')}</div></section><div class="card" data-goal style="margin:12px 0"></div><div class="todo" data-todo></div>${oddBox(odd.filter(x => x.ret >= 1), 'over', LR('Slots that lose money', 'Păcănele care pierd bani'), LR('They are set to pay back 100% or more, so players win more than they stake on average. Set them to 100% (the calibrated value).', 'Sunt setate să plătească înapoi 100% sau mai mult, deci jucătorii câștigă în medie mai mult decât mizează. Pune plata pe 100% (valoarea calibrată).'))}${oddBox(odd.filter(x => x.ret < 1), 'low', LR('Slots that pay very little', 'Păcănele care plătesc foarte puțin'), LR('Their payout is under 90% of the calibrated value. Players notice this quickly.', 'Plata lor e sub 90% din valoarea calibrată. Jucătorii observă repede.'))}
  <div class="quick">${quick.map(([id, en, ro]) => `<a href="#/${id}">${navIcon(id)}<b>${LR(en, ro)}</b></a>`).join('')}</div>
  <div class="card" data-viewas style="margin-top:12px"></div><h2 class="sect">${LR('How the casino is doing', 'Cum merge cazinoul')}</h2><div class="kpis">
    <div class="kpi"><small>${LR('Players', 'Jucători')}</small><b class="num">${int(d.players)}</b><span class="muted">${int(d.online)} ${LR('online now', 'conectați acum')}</span></div>
    <div class="kpi"><small>${LR('14 days · staked', '14 zile · mizat')}</small><b class="num">${eur(t.stake)}</b><span class="muted">${int(t.spins)} ${LR('spins', 'rotiri')}</span></div>
    <div class="kpi"><small>${LR('14 days · house result', '14 zile · rezultatul casei')}</small><b class="num ${ggr >= 0 ? 'ok' : 'bad'}">${eur(ggr)}</b><span class="muted">return ${t.stake ? (t.win / t.stake * 100).toFixed(1) : '0.0'}%</span></div>
    <div class="kpi"><small>${LR('14 days · new players', '14 zile · jucători noi')}</small><b class="num">${int(t.registrations)}</b><span class="muted">${LR('today', 'azi')} ${int(td.registrations)}</span></div>
    <div class="kpi"><small>${LR('14 days · bonuses given', '14 zile · bonusuri date')}</small><b class="num">${eur(t.bonus)}</b><span class="muted">${LR('EUR added', 'EUR adăugați')} ${eur(t.credits)}</span></div></div>
  <div class="grid2"><div class="card"><div class="row"><h2 class="grow">Last 14 days</h2><div class="legend"><span><i style="background:var(--gold-1)"></i>Staked</span><span><i style="background:#b81d24"></i>Won</span></div></div>
    ${days.length ? `<div class="chart">${days.map(x => `<div class="col" title="${x.day}: staked ${eur(x.stake)}, won ${eur(x.win)}, ${x.spins} spins"><div class="bars"><i class="s" style="height:${x.stake / max * 100}%"></i><i class="w" style="height:${x.win / max * 100}%"></i></div><small>${x.day.slice(5)}</small></div>`).join('')}</div>` : '<div class="empty">No play yet.</div>'}</div>
    <div class="card"><h2>Jackpot meters</h2>${Object.entries(d.pools).map(([k, p]) => `<p style="margin:8px 0 6px;font-weight:800">${esc(cache.settings.jackpots[k]?.name || k)}</p><div class="meters">${['grand', 'major', 'minor', 'mini'].map(t => `<div class="meter"><small>${t.toUpperCase()}</small><b class="num">${eur(p[t])}</b></div>`).join('')}</div>`).join('')}</div></div>
  <div class="grid2"><div class="card"><h2>Top games (14 days)</h2>${gamesTable(d.report.games.slice(0, 10))}</div><div class="card"><h2>Top players (14 days)</h2>${topPlayers(d.report.top_players.slice(0, 10))}</div></div>`;
  paintCounts(); X2().then(m => m.handTop($('[data-hand]', c), HX())).catch(() => {}); await today();
  import('./extras.js').then(m => { m.goalCard($('[data-goal]', c), { api, LR, $, $$, busy, toast, eur, int, can }); return m; }).then(m => m.viewCard($('[data-viewas]', c), { api, LR, $$, toast, CASINO })).catch(() => {});
  liveT = setInterval(() => { if (!document.hidden) today(); }, 30000);
}
// r37.19 the day at a glance: made for the phone, first thing on the first page, refreshed every 30 seconds (Romanian day)
async function today() {
  const box = $('[data-today]'); if (!box) return;
  let j; try { j = await api('today'); } catch (e) { if (!box.dataset.ok) box.innerHTML = `<div class="notice red">${esc(e.message)}</div>`; return; }
  if (!box.isConnected) return; box.dataset.ok = 1;
  const house = x => x.stake - x.win, sum = house(j.slots) + house(j.tables), q = j.queue, wait = q.dep + q.wd + q.pay, plus = b => b ? '+' : '';
  const k = (h, ic, l, v, s, cls = '') => `<a class="td-k ${cls}" href="#/${h}">${navIcon(ic)}<small>${l}</small><b class="num">${v}</b><span>${s}</span></a>`;
  box.innerHTML = `<div class="td-h"><h2>${LR('Today', 'Azi')}</h2><span>${LR('Updated', 'Actualizat')} ${hm(j.at)}</span></div><div class="td-g">
    ${k('players', 'players', LR('Players now', 'Jucători acum'), int(j.online), LR(`${int(j.atTables)} at the tables`, `${int(j.atTables)} la mese`), j.online ? 'live' : '')}
    ${k('players', 'players', LR('Active today', 'Activi azi'), int(j.active) + plus(j.activeMore), LR(`${int(j.fresh)} new accounts`, `${int(j.fresh)} conturi noi`))}
    ${k('cashier', 'cashier', LR('Deposits today', 'Depuneri azi'), eur(j.deposits), q.dep ? LR(`${q.dep} to approve`, `${q.dep} de aprobat`) : LR('nothing waiting', 'nimic în așteptare'), q.dep ? 'warn' : '')}
    ${k('cashier', 'cashier', LR('Withdrawals today', 'Retrageri azi'), eur(j.withdrawals), q.wd || q.pay ? LR(`${q.wd} to approve, ${q.pay} to pay`, `${q.wd} de aprobat, ${q.pay} de plătit`) : LR('nothing waiting', 'nimic în așteptare'), q.wd || q.pay ? 'warn' : '')}
    ${k('games', 'games', LR('Slots · house result', 'Păcănele · rezultat'), `<i class="${house(j.slots) < 0 ? 'bad' : 'ok'}">${eur(house(j.slots))}</i>`, LR(`${int(j.slots.rounds)} spins, ${eur(j.slots.stake)} staked`, `${int(j.slots.rounds)} rotiri, ${eur(j.slots.stake)} mizați`))}
    ${k('tables', 'tables', LR('Tables and instant · house result', 'Mese și instant · rezultat'), `<i class="${house(j.tables) < 0 ? 'bad' : 'ok'}">${eur(house(j.tables))}</i>`, LR(`${int(j.tables.rounds)}${plus(j.tables.more)} rounds, ${eur(j.tables.stake)} staked`, `${int(j.tables.rounds)}${plus(j.tables.more)} runde, ${eur(j.tables.stake)} mizați`))}
  </div><p class="td-s">${LR('House result today', 'Rezultatul casei azi')}: <b class="${sum < 0 ? 'bad' : 'ok'}">${eur(sum)}</b> · ${LR('Bonuses given', 'Bonusuri date')}: <b>${eur(j.bonus)}</b>${wait ? ` · <a href="#/cashier">${LR(`${wait} waiting in Cashier`, `${wait} așteaptă în Casierie`)}</a>` : ''}</p>`;
}
const gamesTable = rows => rows.length ? `<div class="tblwrap"><table><thead><tr><th>Game</th><th class="r">Spins</th><th class="r">Players</th><th class="r">Staked</th><th class="r">Won</th><th class="r">Return</th></tr></thead><tbody>${rows.map(g => `<tr><td>${esc(gameTitle(g.game))}</td><td class="r num">${int(g.spins)}</td><td class="r num">${int(g.players)}</td><td class="r num">${eur(g.stake)}</td><td class="r num">${eur(g.win)}</td><td class="r num">${g.stake ? (g.win / g.stake * 100).toFixed(1) + '%' : '—'}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No data.</div>';
const topPlayers = rows => rows.length ? `<div class="tblwrap"><table><thead><tr><th>Player</th><th class="r">Spins</th><th class="r">Staked</th><th class="r">Won</th></tr></thead><tbody>${rows.map(p => `<tr class="link" data-go="#/players/${encodeURIComponent(p.username)}"><td>${esc(p.username)}</td><td class="r num">${int(p.spins)}</td><td class="r num">${eur(p.stake)}</td><td class="r num">${eur(p.win)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No data.</div>';
document.addEventListener('click', e => { const g = e.target.closest('[data-go]'); if (g) location.hash = g.dataset.go; });

// ---------------- players ----------------
let pq = { q: '', sort: 'updated', offset: 0 };
async function players() {
  const c = shell(navName('players'));
  c.innerHTML = `<div class="toolbar"><input class="inp" data-q placeholder="Search username, email or name" value="${esc(pq.q)}"><select class="inp" data-sort style="min-width:160px">${[['updated', 'Recently active'], ['created', 'Newest'], ['balance', 'Highest balance'], ['vip', 'Most VIP points'], ['id', 'Username A–Z']].map(([v, l]) => `<option value="${v}" ${pq.sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select><span class="muted" data-total></span></div><div class="card"><div data-list><div class="empty">Loading…</div></div><div class="pager"><button class="btn btn-sm btn-dark" data-prev>‹ Prev</button><button class="btn btn-sm btn-dark" data-next>Next ›</button></div></div>`;
  const load = async () => {
    const j = await api('players', { ...pq, limit: 50 });
    $('[data-total]').textContent = `${int(j.total)} players`;
    $('[data-list]').innerHTML = j.rows.length ? `<div class="tblwrap"><table><thead><tr><th>Player</th><th>Email</th><th>Status</th><th class="r">Cash</th><th class="r">Bonus</th><th class="r">Free spins</th><th class="r">VIP pts</th><th>Last seen</th><th>Joined</th></tr></thead><tbody>
      ${j.rows.map(p => `<tr class="link" data-go="#/players/${encodeURIComponent(p.id)}"><td><b>${esc(p.username)}</b>${p.display !== p.username ? `<br><span class="muted">${esc(p.display)}</span>` : ''}${p.anon ? `<br><span class="badge b-dim">${LR('shown as', 'apare ca')} ${esc(p.anon)}</span>` : ''}</td><td>${esc(p.email)}</td><td>${status(p)}</td><td class="r num">${eur(p.cash)}</td><td class="r num">${eur(p.bonus)}</td><td class="r num">${int(p.freeSpins)}</td><td class="r num">${int(p.vip)}</td><td>${when(p.lastSeen)}</td><td>${when(p.created)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No players found.</div>';
    $('[data-prev]').disabled = pq.offset === 0; $('[data-next]').disabled = pq.offset + 50 >= j.total;
  };
  let t; $('[data-q]').oninput = e => { clearTimeout(t); t = setTimeout(() => { pq.q = e.target.value.trim(); pq.offset = 0; load(); }, 300); };
  $('[data-sort]').onchange = e => { pq.sort = e.target.value; pq.offset = 0; load(); };
  $('[data-prev]').onclick = () => { pq.offset = Math.max(0, pq.offset - 50); load(); };
  $('[data-next]').onclick = () => { pq.offset += 50; load(); };
  await load();
}
const status = p => p.status === 'closed' ? '<span class="badge b-dim">CLOSED BY PLAYER</span>' : p.status === 'blocked' ? '<span class="badge b-bad">BLOCKED</span>' : p.excludedUntil > Date.now() ? '<span class="badge b-bad">SELF-EXCLUDED</span>' : p.breakUntil > Date.now() ? '<span class="badge b-dim">ON BREAK</span>' : '<span class="badge b-ok">ACTIVE</span>';

async function player(id) {
  const c = shell('Player');
  await loadSettings();
  const j = await api('player', { id }), a = j.account;
  let tab = 'activity';
  c.innerHTML = `<p><a href="#/players">‹ All players</a></p>
  <div class="card"><div class="ph"><span class="av" style="background:${AV[a.avatar % 8]}">${esc((a.display || a.username).slice(0, 2).toUpperCase())}</span><div class="grow"><h2>${esc(a.display)} <span class="muted" style="font-size:15px">@${esc(a.username)}</span></h2>
    <div class="muted">${esc(a.email)} · joined ${when(a.created)} · last seen ${when(a.lastSeen)} · ${status(a)} ${a.pin ? '<span class="badge b-gold">2-STEP PIN</span>' : ''}</div>${a.blockReason ? `<div class="bad">Block reason: ${esc(a.blockReason)}</div>` : ''}</div>
    <div class="row">${can('admin') ? `<button class="btn btn-gold btn-sm" data-adj>${t('b.adjust')}</button>${a.status === 'closed' ? '<button class="btn btn-dark btn-sm" data-unblock>Reopen account</button>' : a.status === 'blocked' ? '<button class="btn btn-dark btn-sm" data-unblock>Unblock</button>' : '<button class="btn btn-red btn-sm" data-block>Block</button>'}<button class="btn btn-dark btn-sm" data-reset>Reset password</button>` : ''}<button class="btn btn-dark btn-sm" data-msg>Message</button>${can('owner') ? '<button class="btn btn-dark btn-sm bad" data-del>Delete</button>' : ''}</div></div>
    <div class="bal"><div class="kpi"><small>Cash</small><b class="num">${eur(a.cash)}</b><span class="muted">${t('cx.eligible')}: ${eur(Math.max(0, Math.min(a.real || 0, a.cash || 0)))}</span>${(a.cash || 0) - Math.max(0, Math.min(a.real || 0, a.cash || 0)) > 0.004 ? `<span class="badge b-red" title="${esc(t('cx.unverified'))}">⚑ ${eur((a.cash || 0) - Math.max(0, Math.min(a.real || 0, a.cash || 0)))}</span>` : ''}</div><div class="kpi"><small>🔒 ${t('cx.reserved')}</small><b class="num">${eur(a.reserved || 0)}</b></div><div class="kpi"><small>Bonus</small><b class="num">${eur(a.bonus)}</b></div><div class="kpi"><small>Free spins</small><b class="num">${int(a.freeSpins)}</b><span class="muted">at ${eur(a.fsStake)}</span></div><div class="kpi"><small>VIP points</small><b class="num">${int(a.vip)}</b></div></div></div>
  <div class="grid2"><div class="card"><h2>Responsible play</h2><table><tbody>
    <tr><td>Top-up limits (day / week / month)</td><td class="r">${['daily', 'weekly', 'monthly'].map(k => a.limits[k] ? eur(a.limits[k]) : 'none').join(' / ')}</td></tr>
    <tr><td>Reality check</td><td class="r">${a.reminder ? a.reminder + ' min' : 'off'}</td></tr>
    <tr><td>Daily time limit (today played)</td><td class="r">${(() => { const t = new Date().toISOString().slice(0, 10), T = a.tlim, l = T ? (T.cur !== T.next && (T.at ? Date.now() >= T.at : T.day !== t) ? T.next : T.cur) : 0, m = a.tplay?.day === t ? Math.floor(a.tplay.ms / 6e4) : 0; return l ? `${l / 60} h · ${m} min${m >= l ? ' · reached' : ''}` : 'off'; })()}</td></tr>
    <tr><td>Break until</td><td class="r">${a.breakUntil > Date.now() ? when(a.breakUntil) : '—'}</td></tr>
    <tr><td>Self-excluded until</td><td class="r">${a.excludedUntil > Date.now() ? when(a.excludedUntil) : '—'}</td></tr>
    <tr><td>${LR('Date of birth', 'Data nașterii')}</td><td class="r">${esc(a.dob || '—')} ${can('admin') ? `<button class="btn btn-sm btn-dark" data-dob>${LR('Correct', 'Corectează')}</button>` : ''}</td></tr>
    <tr><td>${LR('Code from the phone', 'Cod din telefon')}</td><td class="r">${a.code2 ? `${LR('on', 'pornit')} ${can('admin') ? `<button class="btn btn-sm btn-dark" data-c2off>${LR('Turn off', 'Oprește')}</button>` : ''}` : LR('off', 'oprit')}</td></tr>
    ${a.payout?.hold > Date.now() ? `<tr><td>${LR('New withdrawal account', 'Cont nou pentru retrageri')}</td><td class="r">${LR('withdrawals wait until', 'retragerile așteaptă până la')} ${when(a.payout.hold)} ${can('admin') && has('cashier') ? `<button class="btn btn-sm btn-dark" data-ibf>${LR('Open now', 'Deschide acum')}</button>` : ''}</td></tr>` : ''}
    <tr><td>${LR('Identity document', 'Act de identitate')}</td><td class="r">${a.kyc ? { ok: LR('verified', 'verificat'), no: LR('refused', 'refuzat'), sent: LR('to check', 'de verificat') }[a.kyc.st] : '—'}</td></tr>
    <tr><td>Welcome package</td><td class="r">${a.welcome ? 'claimed' : 'not claimed'}</td></tr>
    <tr><td>Wheel streak / last spin</td><td class="r">${a.wheel?.streak || 0} · ${when(a.wheel?.last)}</td></tr>
    <tr><td>Running free-spins feature</td><td class="r">${a.feature ? `${esc(gameTitle(a.feature.game))} · ${a.feature.left} left` : '—'}</td></tr></tbody></table>
    <p class="muted" style="font-size:12px;margin-bottom:0">Self-exclusion and breaks are set by the player and can't be lifted here.</p></div>
    <div class="card"><h2>Staff notes</h2><form class="row" data-note><input class="inp grow" name="t" placeholder="Add a private note (players don't see it)" maxlength="1000"><button class="btn btn-gold btn-sm">Add</button></form>
      <div style="margin-top:8px">${(a.adminNotes || []).map(n => `<div style="padding:8px 0;border-bottom:1px solid #ffffff0d"><b>${esc(n.by)}</b> <span class="muted">${when(n.at)}</span><br>${esc(n.text)}</div>`).join('') || '<div class="empty">No notes.</div>'}</div></div></div>
  <div class="card" data-pdeps><h2>${t('dep.playerList')}</h2><div class="empty">…</div></div>
  <div class="card"><div class="tabs" role="tablist">${[['activity', 'Activity'], ['missions', 'Missions'], ['inbox', 'Player inbox'], ['audit', 'Staff actions']].map(([k, l]) => `<button role="tab" data-t="${k}">${l}</button>`).join('')}</div><div data-box></div></div>`;
  const paint = () => {
    $$('[data-t]').forEach(b => b.setAttribute('aria-selected', String(b.dataset.t === tab)));
    const box = $('[data-box]');
    if (tab === 'activity') box.innerHTML = eventsTable(j.events, false) + `<p><button class="btn btn-dark btn-sm" data-csv="activity">Download CSV</button></p>`;
    if (tab === 'missions') box.innerHTML = Object.keys(a.missions || {}).length ? `<table><thead><tr><th>Mission</th><th>Started</th><th class="r">Progress</th><th>Claimed</th></tr></thead><tbody>${Object.entries(a.missions).map(([mid, s]) => { const m = cache.settings.missions.find(x => x.id === mid); return `<tr><td>${esc(m?.title || mid)}</td><td>${when(s.started)}</td><td class="r">${s.progress} / ${m?.goal ?? '?'}</td><td>${s.claimed ? when(s.claimed) : '—'}</td></tr>`; }).join('')}</tbody></table>` : '<div class="empty">No missions joined.</div>';
    if (tab === 'inbox') box.innerHTML = (a.notes || []).map(n => `<div style="padding:8px 0;border-bottom:1px solid #ffffff0d">${n.read ? '' : '<span class="bad">● </span>'}${esc(n.text)} <span class="muted">${when(n.at)}</span></div>`).join('') || '<div class="empty">Empty.</div>';
    if (tab === 'audit') box.innerHTML = auditTable(j.audit) + `<p><button class="btn btn-dark btn-sm" data-csv="audit">Download CSV</button></p>`;
    box.querySelector('[data-csv]')?.addEventListener('click', e => csvDownload(`${a.username}-${e.target.dataset.csv}.csv`, e.target.dataset.csv === 'audit' ? (j.audit || []) : (j.events || [])));
  };
  $$('[data-t]').forEach(b => b.onclick = () => { tab = b.dataset.t; paint(); }); paint();
  api('playerDeposits', { id }).then(r => { const box = $('[data-pdeps]'); if (box) box.innerHTML = `<h2>${t('dep.playerList')}</h2>${depTable(r.rows, false)}`; }).catch(e => { const box = $('[data-pdeps]'); if (box) box.innerHTML = `<div class="notice red">${esc(e.message)}</div>`; });
  $('[data-note]').onsubmit = e => { e.preventDefault(); const t = e.target.t.value.trim(); if (!t) return; busy(null, async () => { await api('note', { id, text: t }); toast('Note added.'); player(id); }); };
  $('[data-msg]').onclick = () => modal('Message to ' + a.username, `<p class="muted">Shows up in the player's notifications inbox.</p><textarea class="inp" rows="4" data-t maxlength="500"></textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-gold" data-s>Send</button></div>`, (b, close) => {
    $('[data-s]', b).onclick = e => busy(e.target, async () => { await api('message', { id, text: $('[data-t]', b).value }); toast('Message sent.'); close(); player(id); });
  });
  $('[data-ibf]')?.addEventListener('click', () => modal(LR('Open withdrawals now', 'Deschide retragerile acum'), `<p class="muted">${LR('Only if you are sure the player changed the IBAN. Call or write to them first.', 'Doar dacă ești sigur că jucătorul a schimbat IBAN-ul. Sună-l sau scrie-i întâi.')}</p><label class="lbl">${LR('How did you check?', 'Cum ai verificat?')}</label><input class="inp" data-w maxlength="200"><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-s>${LR('Open now', 'Deschide acum')}</button></div>`, (b, close) => { $('[data-s]', b).onclick = e => busy(e.target, async () => { await api('ibanFree', { id, why: $('[data-w]', b).value }); toast(LR('Withdrawals are open.', 'Retragerile sunt deschise.')); close(); player(id); }); }));
  $('[data-adj]')?.addEventListener('click', () => modal('Adjust balance · ' + a.username, `
    <label class="lbl">What</label><select class="inp" data-f><option value="cash">Cash (€)</option><option value="bonus">Bonus (€)</option><option value="freeSpins">Free spins</option></select>
    <label class="lbl">Amount (use minus to remove, e.g. -50)</label><input class="inp" data-d inputmode="decimal" placeholder="100">
    <label class="lbl">Reason (kept in the audit log)</label><input class="inp" data-r maxlength="200" placeholder="Goodwill after support ticket">
    <label class="row" style="margin-top:10px"><input type="checkbox" data-n checked> Tell the player in their inbox</label>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-s>Apply</button></div>`, (b, close) => {
    $('[data-s]', b).onclick = e => busy(e.target, async () => { await api('adjust', { id, field: $('[data-f]', b).value, delta: Number($('[data-d]', b).value.replace(',', '.')), reason: $('[data-r]', b).value, notify: $('[data-n]', b).checked }); toast('Balance updated.'); close(); player(id); });
  }));
  $('[data-block]')?.addEventListener('click', () => modal('Block ' + a.username, `<p class="muted">The player is logged out at once and can't sign in until unblocked.</p><label class="lbl">Reason (the player sees it)</label><input class="inp" data-r maxlength="200"><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-red" data-s>Block</button></div>`, (b, close) => {
    $('[data-s]', b).onclick = e => busy(e.target, async () => { await api('status', { id, status: 'blocked', reason: $('[data-r]', b).value }); toast('Player blocked.'); close(); player(id); });
  }));
  // r37.03: corrections that need a reason; both go to the audit log and the player gets a message
  $('[data-dob]')?.addEventListener('click', () => modal(LR('Date of birth', 'Data nașterii') + ' · ' + a.username, `<label class="lbl">${LR('Date of birth', 'Data nașterii')}</label><input class="inp" type="date" data-d value="${esc(a.dob || '')}"><label class="lbl">${LR('Why (which document you saw)', 'Motivul (ce act ai văzut)')}</label><input class="inp" data-w maxlength="200"><button class="btn btn-gold btn-block" style="margin-top:12px" data-s>${LR('Save', 'Salvează')}</button>`, (b, close) => { $('[data-s]', b).onclick = e => busy(e.target, async () => { await api('setDob', { id, dob: $('[data-d]', b).value, why: $('[data-w]', b).value }); close(); toast(LR('Saved.', 'Salvat.')); player(id); }); }));
  $('[data-c2off]')?.addEventListener('click', () => modal(LR('Turn off the phone code', 'Oprește codul din telefon') + ' · ' + a.username, `<p class="muted">${LR('Only when the player lost the phone and the recovery codes. They are signed out everywhere.', 'Doar când jucătorul a pierdut telefonul și codurile de rezervă. E deconectat de peste tot.')}</p><label class="lbl">${LR('How did you check that it is really the player?', 'Cum ai verificat că e chiar jucătorul?')}</label><input class="inp" data-w maxlength="200"><button class="btn btn-red btn-block" style="margin-top:12px" data-s>${LR('Turn off', 'Oprește')}</button>`, (b, close) => { $('[data-s]', b).onclick = e => busy(e.target, async () => { await api('code2Player', { id, why: $('[data-w]', b).value }); close(); toast(LR('Turned off.', 'Oprit.')); player(id); }); }));
  $('[data-unblock]')?.addEventListener('click', async e => { if (await confirmBox('Unblock', `Let ${a.username} sign in and play again?`, 'Unblock')) busy(e.target, async () => { await api('status', { id, status: 'active' }); toast('Player unblocked.'); player(id); }); });
  $('[data-reset]')?.addEventListener('click', async e => { if (await confirmBox('Reset password', `Create a temporary password for ${a.username}? Their login PIN is turned off and they are logged out everywhere.`, 'Reset')) busy(e.target, async () => { const r = await api('resetPassword', { id }); modal('Temporary password', `<p>Give this password to <b>${esc(a.username)}</b> through a trusted channel. They should change it in Security after signing in.</p><p style="font:700 24px var(--fd);text-align:center" class="goldtext">${esc(r.temp)}</p>`); }); });
  $('[data-del]')?.addEventListener('click', () => modal('Delete ' + a.username, `<p class="bad">This deletes the account permanently. Play history stays in reports.</p><label class="lbl">Type the username to confirm</label><input class="inp" data-c><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-red" data-s>Delete permanently</button></div>`, (b, close) => {
    $('[data-s]', b).onclick = e => busy(e.target, async () => { await api('deletePlayer', { id, confirm: $('[data-c]', b).value.trim().toLowerCase() }); toast('Player deleted.'); close(); location.hash = '#/players'; });
  }));
}
const evAmt = e => e.kind === 'spin' ? `${eur(e.stake)} → ${eur(e.win)}` : e.kind === 'buy' ? '−' + eur(e.stake) : e.kind === 'gamble' ? `${eur(e.stake)} → ${eur(e.win)}` : e.amount ? eur(e.amount) : (e.meta?.freeSpins ? e.meta.freeSpins + ' FS' : '—');
const evNote = e => [e.game ? gameTitle(e.game) : '', e.meta?.why, e.meta?.reason, e.meta?.tier ? e.meta.tier.toUpperCase() : '', e.meta?.free ? 'free spin' : '', e.meta?.admin ? 'by ' + e.meta.admin : ''].filter(Boolean).join(' · ');
const eventsTable = (rows, showUser = true) => rows.length ? `<div class="tblwrap"><table><thead><tr><th>When</th>${showUser ? '<th>Player</th>' : ''}<th>Type</th><th>Details</th><th class="r">Amount</th></tr></thead><tbody>${rows.map(e => `<tr><td>${when(e.at)}</td>${showUser ? `<td>${e.username ? `<a href="#/players/${encodeURIComponent(e.username)}">${esc(e.username)}</a>` : '—'}</td>` : ''}<td>${esc(KIND[e.kind] || e.kind)}</td><td class="muted">${esc(evNote(e))}</td><td class="r num">${evAmt(e)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No events.</div>';
const auditTable = rows => rows.length ? `<div class="tblwrap"><table><thead><tr><th>When</th><th>Staff</th><th>Action</th><th>Target</th><th>Details</th></tr></thead><tbody>${rows.map(t => `<tr><td>${when(t.at)}</td><td>${esc(t.admin)} <span class="badge b-dim">${esc(t.role)}</span></td><td>${esc(t.action)}</td><td>${esc(t.target || '')}</td><td class="muted" style="max-width:420px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${esc(JSON.stringify(t.detail))}">${esc(JSON.stringify(t.detail)).slice(0, 160)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nothing logged.</div>';

// ---------------- activity ----------------
async function activity() {
  const c = shell(navName('activity'));
  await loadSettings();
  const f = { kind: '', username: '', game: '' };
  c.innerHTML = `<div class="toolbar"><select class="inp" data-k><option value="">All types</option>${Object.entries(KIND).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select><input class="inp" data-u placeholder="Player username"><select class="inp" data-g><option value="">All games</option>${catalog.map(g => `<option value="${g.id}">${esc(gameTitle(g.id))}</option>`).join('')}</select><button class="btn btn-dark btn-sm" data-r>Refresh</button></div><div class="card" data-box><div class="empty">Loading…</div></div>`;
  const load = async () => { const j = await api('events', f); $('[data-box]').innerHTML = eventsTable(j.rows); };
  $('[data-k]').onchange = e => { f.kind = e.target.value; load(); };
  $('[data-g]').onchange = e => { f.game = e.target.value; load(); };
  let t; $('[data-u]').oninput = e => { clearTimeout(t); t = setTimeout(() => { f.username = e.target.value.trim(); load(); }, 350); };
  $('[data-r]').onclick = load;
  await load();
}

// CSV export of a list of records (staff reports); nested values are written as JSON, formulas are defused for spreadsheets
function csvDownload(name, rows) {
  const keys = [...new Set(rows.flatMap(r => Object.keys(r)))];
  const cell = v => { let t = v == null ? '' : typeof v === 'object' ? JSON.stringify(v) : String(v); if (/^[=+\-@]/.test(t)) t = "'" + t; return /[",\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t; };
  const csv = [keys.join(','), ...rows.map(r => keys.map(k => cell(r[k])).join(','))].join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + csv], { type: 'text/csv' })); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}
// ---------------- reports ----------------
async function reports() {
  const c = shell(navName('reports'));
  await loadSettings();
  const iso = d => d.toISOString().slice(0, 10);
  let from = iso(new Date(Date.now() - 29 * 864e5)), to = iso(new Date());
  c.innerHTML = `<div class="toolbar"><label>From <input class="inp" type="date" data-from value="${from}"></label><label>To <input class="inp" type="date" data-to value="${to}"></label><button class="btn btn-gold btn-sm" data-run>Run</button><button class="btn btn-dark btn-sm" data-csv>Export CSV</button></div><div data-out><div class="empty">Loading…</div></div><div class="card" style="margin-top:12px" data-cmp></div><div class="card" style="margin-top:12px" data-pdf></div>${can('admin') ? '<div class="card" style="margin-top:12px" data-ledg></div>' : ''}${can('admin') ? '<div class="card" style="margin-top:12px" data-pathc></div>' : ''}<div class="card" style="margin-top:12px" data-srchc></div><div class="card" style="margin-top:12px" data-likesc></div><div class="card" style="margin-top:12px" data-hours></div>`;
  import('./extras.js').then(m => { m.pdfCard($('[data-pdf]', c), { api, LR, $$, busy, toast, range: () => [$('[data-from]', c).value, $('[data-to]', c).value] }); if ($('[data-ledg]', c)) m.ledgerCard($('[data-ledg]', c), { api, LR, $, busy, toast }); if ($('[data-pathc]', c)) m.pathCard($('[data-pathc]', c), { api, LR, $, $$, esc, busy, int, when }); m.searchCard($('[data-srchc]', c), { api, LR, $, $$, esc, busy, int, when, can }); m.likesCard($('[data-likesc]', c), { api, LR, $, esc, title: id => id.startsWith('in:') ? (INSTANT_G.find(x => x[0] === id.slice(3)) || [])[1] || id : gameTitle(id) }); m.compareCard($('[data-cmp]', c), { api, LR, $, $$, esc, eur, int }); m.hoursCard($('[data-hours]', c), { api, LR, $, $$, busy, eur }); }).catch(() => {});
  let last = null;
  const run = async () => {
    from = $('[data-from]').value; to = $('[data-to]').value;
    const r = last = await api('report', { from: from + 'T00:00:00Z', to: new Date(Date.parse(to + 'T00:00:00Z') + 864e5).toISOString() });
    const t = r.totals;
    $('[data-out]').innerHTML = `<div class="kpis"><div class="kpi"><small>Spins</small><b class="num">${int(t.spins)}</b></div><div class="kpi"><small>Active players</small><b class="num">${int(t.players)}</b></div><div class="kpi"><small>Staked</small><b class="num">${eur(t.stake)}</b></div><div class="kpi"><small>Won</small><b class="num">${eur(t.win)}</b></div><div class="kpi"><small>House result</small><b class="num ${t.stake - t.win >= 0 ? 'ok' : 'bad'}">${eur(t.stake - t.win)}</b><span class="muted">return ${t.stake ? (t.win / t.stake * 100).toFixed(2) : '0'}%</span></div><div class="kpi"><small>Jackpots paid</small><b class="num">${eur(t.jackpots)}</b></div><div class="kpi"><small>Bonuses</small><b class="num">${eur(t.bonus)}</b></div><div class="kpi"><small>New players</small><b class="num">${int(t.registrations)}</b></div></div>
      <div class="card"><h2>By day</h2>${r.days.length ? `<div class="tblwrap"><table><thead><tr><th>Day</th><th class="r">Spins</th><th class="r">Players</th><th class="r">New</th><th class="r">Staked</th><th class="r">Won</th><th class="r">House</th></tr></thead><tbody>${r.days.map(d => `<tr><td>${d.day}</td><td class="r num">${int(d.spins)}</td><td class="r num">${int(d.players)}</td><td class="r num">${int(d.registrations)}</td><td class="r num">${eur(d.stake)}</td><td class="r num">${eur(d.win)}</td><td class="r num ${d.stake - d.win >= 0 ? 'ok' : 'bad'}">${eur(d.stake - d.win)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No data.</div>'}</div>
      <div class="grid2"><div class="card"><h2>Games</h2>${gamesTable(r.games)}</div><div class="card"><h2>Top players</h2>${topPlayers(r.top_players)}</div></div>`;
  };
  $('[data-run]').onclick = e => busy(e.target, run);
  $('[data-csv]').onclick = () => {
    if (!last) return;
    const rows = [['day', 'spins', 'players', 'new_players', 'staked_eur', 'won_eur', 'house_eur'], ...last.days.map(d => [d.day, d.spins, d.players, d.registrations, d.stake, d.win, (d.stake - d.win).toFixed(2)])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([rows.map(r => r.join(',')).join('\n')], { type: 'text/csv' })); a.download = `vegas-games-report-${from}-${to}.csv`; a.click();
  };
  await run();
  await gamesReport(c);
}

// ---------------- Player 360 ----------------
const P3_KIND = { spin: 'Spin', buy: 'Bonus buy', gamble: 'Gamble' };
async function p360Page(id) {
  const c = shell(navName('p360'));
  const search = () => `<div class="card"><form class="toolbar" data-p3-form autocomplete="off"><input class="inp" data-p3-q placeholder="Player id, username, alias or email" aria-label="Find a player" minlength="2" required><button class="btn btn-gold btn-sm" type="submit">Find</button></form><div data-p3-found></div></div>`;
  if (!id) {
    c.innerHTML = search();
    $('[data-p3-form]', c).onsubmit = e => { e.preventDefault(); busy($('button', e.target), async () => {
      const j = await api('p360Search', { q: $('[data-p3-q]', c).value });
      $('[data-p3-found]', c).innerHTML = j.rows.length ? `<div class="tblwrap"><table><thead><tr><th>Player</th><th>Email</th><th>Status</th><th>Last seen</th></tr></thead><tbody>${j.rows.map(r => `<tr class="link" data-p3-hit data-go="#/p360/${encodeURIComponent(r.id)}"><td><b>${esc(r.username)}</b>${r.display && r.display !== r.username ? `<br><span class="muted">${esc(r.display)}</span>` : ''}</td><td>${esc(r.email)}</td><td>${status(r)}</td><td>${when(r.lastSeen)}</td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No player found.</div>';
    }); };
    return;
  }
  const j = await api('p360', { id }), pr = j.profile, L = j.limits, V = j.vip;
  const rowsHtml = rows => rows.map(r => `<tr data-p3-round><td>${when(Date.parse(r.at))}</td><td>${P3_KIND[r.kind] || esc(r.kind)}${r.bonus ? ' <span class="badge b-gold">BONUS</span>' : ''}</td><td>${esc(r.game || '—')}</td><td class="r num">${eur(r.stake)}</td><td class="r num">${eur(r.win)}</td><td class="r num ${r.net < 0 ? 'bad' : ''}">${eur(r.net)}</td></tr>`).join('');
  c.innerHTML = `<p><a href="#/p360">‹ New search</a></p>
  <div class="card" data-p3-head><div class="ph"><span class="av" style="background:${AV[0]}">${esc((pr.display || pr.username).slice(0, 2).toUpperCase())}</span><div class="grow"><h2>${esc(pr.display)} <span class="muted" style="font-size:15px">@${esc(pr.username)}</span></h2>
    <div class="muted">${esc(pr.email)} · joined ${when(pr.created)} · last seen ${when(pr.lastSeen)} · ${status({ status: pr.status })} ${pr.pin ? '<span class="badge b-gold">2-STEP PIN</span>' : ''}</div>${pr.blockReason ? `<div class="bad">Block reason: ${esc(pr.blockReason)}</div>` : ''}</div>
    <div class="row"><a class="btn btn-dark btn-sm" href="#/players/${encodeURIComponent(pr.id)}">Open account tools</a></div></div></div>
  <div class="kpis" data-p3-kpis><div class="kpi"><small>Cash</small><b class="num">${eur(j.wallet.cash)}</b></div><div class="kpi"><small>Bonus</small><b class="num">${eur(j.wallet.bonus)}</b></div><div class="kpi"><small>Free spins</small><b class="num">${int(j.wallet.freeSpins)}</b></div>
    <div class="kpi"><small>Rounds${j.totals.capped ? ' (last ' + int(j.totals.rounds) + ')' : ''}</small><b class="num">${int(j.totals.rounds)}</b></div><div class="kpi"><small>Staked</small><b class="num">${eur(j.totals.staked)}</b></div><div class="kpi"><small>Won</small><b class="num">${eur(j.totals.won)}</b></div></div>
  <div class="grid2">
    <div class="card" data-p3-limits><h2>Limits &amp; responsible play</h2><div class="kv"><table><tbody>
      <tr><td>Top-up limits (day / week / month)</td><td class="r">${['daily', 'weekly', 'monthly'].map(k => L.topup[k] ? eur(L.topup[k]) : 'none').join(' / ')}</td></tr>
      <tr><td>Reality check</td><td class="r">${L.reminderMin ? L.reminderMin + ' min' : 'off'}</td></tr>
      <tr><td>Daily time limit (played today)</td><td class="r">${L.timeLimitMin ? `${L.timeLimitMin / 60} h · ${L.playedTodayMin} min` : 'off'}</td></tr>
      <tr><td>Break until</td><td class="r">${L.breakUntil ? when(L.breakUntil) : '—'}</td></tr>
      <tr><td>Self-excluded until</td><td class="r">${L.excludedUntil ? when(L.excludedUntil) : '—'}</td></tr></tbody></table></div></div>
    <div class="card" data-p3-vip><h2>VIP level</h2><p><span class="badge b-gold">${esc(V.tier.name)}</span> · ${int(V.points)} points</p><p class="muted">${V.next ? `${int(V.next.left)} points to ${esc(V.next.name)}` : 'Top level reached.'}</p>
      <h2 style="margin-top:14px">Bank details</h2><p data-p3-iban>${j.payout ? `${esc(j.payout.holder)} · <span class="num">${esc(j.payout.iban)}</span>` : '<span class="muted">none saved</span>'}</p></div></div>
  <div class="grid2">
    <div class="card" data-p3-missions><h2>Missions</h2>${j.missions.length ? `<div class="kv"><table><tbody>${j.missions.map(m => `<tr><td>${esc(m.title)}</td><td class="r num">${int(m.progress)} / ${int(m.goal)}</td><td class="r">${m.claimed ? '<span class="badge b-ok">CLAIMED</span>' : m.progress >= m.goal ? '<span class="badge b-gold">DONE</span>' : m.expired ? '<span class="badge b-dim">EXPIRED</span>' : '<span class="badge b-dim">IN PROGRESS</span>'}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No missions started.</p>'}
      <p class="muted" style="margin-top:10px">${esc(j.badges.note)}</p></div>
    <div class="card" data-p3-notes><h2>Internal notes</h2>${j.canNotes ? `<form data-p3-nform class="toolbar"><input class="inp" data-p3-ntext maxlength="1000" placeholder="Write a note for the team" aria-label="Internal note"><button class="btn btn-gold btn-sm" type="submit">Add note</button></form><div data-p3-nlist>${notesHtml(j.notes)}</div>` : '<p class="muted" data-p3-nolock>Internal notes are visible to admins and owners only.</p>'}</div></div>
  <div class="card" data-p3-rounds><div class="toolbar"><h2 class="grow">Rounds</h2>${j.canExport ? '<button class="btn btn-dark btn-sm" data-p3-csv>Export CSV</button>' : ''}</div>
    ${j.rounds.rows.length ? `<div class="tblwrap"><table><thead><tr><th>When</th><th>Type</th><th>Game</th><th class="r">Stake</th><th class="r">Win</th><th class="r">Net</th></tr></thead><tbody data-p3-rows>${rowsHtml(j.rounds.rows)}</tbody></table></div>` : '<div class="empty">No rounds yet.</div>'}
    <div class="toolbar" style="margin-top:10px"><button class="btn btn-dark btn-sm" data-p3-more ${j.rounds.next ? '' : 'hidden'}>Older rounds</button><span class="muted" data-p3-count>${j.rounds.rows.length} shown</span></div></div>`;
  let next = j.rounds.next, shown = j.rounds.rows.length;
  $('[data-p3-more]', c)?.addEventListener('click', e => busy(e.target, async () => {
    const r = await api('p360Rounds', { id, before: next });
    $('[data-p3-rows]', c).insertAdjacentHTML('beforeend', rowsHtml(r.rows)); shown += r.rows.length; next = r.next;
    $('[data-p3-count]', c).textContent = `${shown} shown`; if (!next) e.target.hidden = true;
  }));
  $('[data-p3-csv]', c)?.addEventListener('click', e => busy(e.target, async () => {
    const r = await api('p360Export', { id });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + r.csv], { type: 'text/csv' })); a.download = r.name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    toast(`${int(r.rows)} rounds exported.`);
  }));
  $('[data-p3-nform]', c)?.addEventListener('submit', e => { e.preventDefault(); busy($('button', e.target), async () => {
    const r = await api('p360Note', { id, text: $('[data-p3-ntext]', c).value }); $('[data-p3-ntext]', c).value = ''; $('[data-p3-nlist]', c).innerHTML = notesHtml(r.notes); toast('Note added.');
  }); });
}
const notesHtml = n => (n || []).length ? `<div class="kv"><table><tbody>${n.map(x => `<tr data-p3-note><td class="muted" style="white-space:nowrap">${when(x.at)}<br>${esc(x.by)}</td><td>${esc(x.text)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No notes yet.</p>';

// ---------------- r36.99 app health: game watch, errors on phones, password mails ----------------
const WATCH = { ok: ['b-ok', 'GREEN', 'VERDE'], edge: ['b-gold', 'YELLOW', 'GALBEN'], bad: ['b-bad', 'RED', 'ROȘU'], few: ['b-dim', 'TOO FEW ROUNDS', 'PREA PUȚINE RUNDE'] };
const ef = { kind: '', phone: '' };   // r37.25
async function healthPage() {
  const c = shell(navName('health')), L = LR; let days = 7;
  c.innerHTML = `${can('admin') ? `<div class="card" data-watch><h2>${L('Game watch', 'Paza jocurilor')}</h2><p class="muted">${L('What every slot really paid, next to what it should pay with its own setting. Green: normal luck for that many rounds. Yellow: at the edge. Red: outside it, and an alert is sent. No slot is ever changed from here by itself.', 'Cât a plătit de fapt fiecare joc, lângă cât trebuie să plătească la setarea lui. Verde: noroc normal pentru atâtea runde. Galben: la limită. Roșu: în afara ei, și primești o alertă. Niciun joc nu se schimbă singur de aici.')}</p>
    <div class="toolbar"><div class="sup-tabs" data-wd>${[[1, L('Today', 'Azi')], [7, L('7 days', '7 zile')], [30, L('30 days', '30 zile')]].map(([d, l]) => `<button data-d="${d}" aria-selected="${d === days}">${l}</button>`).join('')}</div></div><div data-wout><p class="muted">Loading…</p></div></div>` : ''}
    <div class="card" data-errs><h2>${L('Errors on phones', 'Erori pe telefoane')}</h2><p class="muted">${L('The same error is one row with a count. The text is cleaned: no passwords, codes, messages or amounts. “Freeze”: the screen did not answer for over 2.5 seconds (an iPhone cannot measure it).', 'Aceeași eroare apare o singură dată, cu numărătoare. Textul este curățat: fără parole, coduri, mesaje sau sume. „Blocaj”: ecranul nu a răspuns peste 2,5 secunde (iPhone nu poate măsura asta).')}</p><div data-eout><p class="muted">Loading…</p></div></div>
    ${can('admin') ? '<div class="card" data-space></div>' : ''}<div class="card" data-mail><h2>${L('Password by email', 'Parolă uitată pe email')} <span data-mb></span></h2><p class="muted" data-mt></p></div>`;
  const watch = async () => { const w = await api('watch', { days }), box = $('[data-wout]', c); if (!box) return; const p = v => (v * 100).toFixed(1) + '%';
    box.innerHTML = w.rows.length ? `<div class="tblwrap"><table><thead><tr><th>${L('Game', 'Joc')}</th><th></th><th class="r">${L('Rounds', 'Runde')}</th><th class="r">${L('Paid', 'A plătit')}</th><th class="r">${L('Should pay', 'Trebuie')}</th><th class="r">${L('Normal range', 'Marjă normală')}</th></tr></thead><tbody>${w.rows.map(g => { const s = WATCH[g.status]; return `<tr data-w="${g.status}"><td>${esc(g.title)}${g.lucky ? `<br><small class="muted">${L('one win of', 'un singur câștig de')} ${eur(g.lucky)}</small>` : ''}</td><td><span class="badge ${s[0]}">${L(s[1], s[2])}</span></td><td class="r num">${int(g.rounds)}</td><td class="r num">${p(g.paid)}</td><td class="r num">${p(g.want)}</td><td class="r num">${g.status === 'few' ? '—' : `${p(Math.max(0, g.want - g.margin))} – ${p(g.want + g.margin)}`}</td></tr>`; }).join('')}</tbody></table></div><p class="muted" style="font-size:13px">${L(`Colours start at ${w.minRounds} paid rounds. Free rounds and jackpots are left out.`, `Culorile apar de la ${w.minRounds} runde plătite. Rundele gratuite și jackpoturile nu se numără.`)}${w.since ? ` ${L('Only the last', 'Doar ultimele')} ${int(w.rounds)} ${L('rounds, since', 'runde, de la')} ${when(w.since)}.` : ''}</p>` : `<div class="empty">${L('No paid rounds in this period.', 'Nicio rundă plătită în perioada asta.')}</div>`; };
  const errs = j => { const box = $('[data-eout]', c); if (!box) return; const list = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${esc(k)} (${n})`).join(', '), rank = { new: 0, back: 0, done: 1 }, all = j.rows, KN = { error: L('Errors', 'Erori'), file: L('Missing files', 'Fișiere lipsă'), freeze: L('Freezes', 'Blocaje') }, kd = r => r.kind || 'error', PH = [...new Set(all.flatMap(r => Object.keys(r.phones || {})))].sort(), rows = all.filter(r => (!ef.kind || kd(r) === ef.kind) && (!ef.phone || r.phones?.[ef.phone])).sort((a, b) => rank[a.status] - rank[b.status] || b.last - a.last);
    const days = [...Array(14)].map((_, i) => new Date(Date.now() - (13 - i) * 864e5).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' })), bars = r => { const v = days.map(d => r.days?.[d] || 0), mx = Math.max(1, ...v); return r.days ? `<span class="er-d" role="img" aria-label="${L('Last 14 days', 'Ultimele 14 zile')}: ${v.join(', ')}">${v.map((n, i) => `<i title="${days[i]}: ${n}" style="height:${n ? Math.max(18, n / mx * 100) : 4}%"${n ? '' : ' class="z"'}></i>`).join('')}</span>` : ''; };
    const tools = all.length ? `<div class="er-t"><div class="sup-tabs">${[['', L('All', 'Toate')], ...Object.entries(KN)].map(([k, l]) => `<button type="button" data-ek="${k}" aria-selected="${ef.kind === k}">${l} (${all.filter(r => !k || kd(r) === k).length})</button>`).join('')}</div>${PH.length > 1 ? `<select class="inp" data-ep aria-label="${L('Phone', 'Telefon')}"><option value="">${L('Every phone', 'Orice telefon')}</option>${PH.map(p => `<option${ef.phone === p ? ' selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}</div>` : '';
    box.innerHTML = tools + (rows.length ? rows.map(r => `<div class="row" data-er="${r.id}" style="padding:12px 0;border-top:1px solid #ffffff1c;align-items:flex-start;gap:12px;${r.status === 'done' ? 'opacity:.55' : ''}"><div class="grow" style="min-width:0"><b style="overflow-wrap:anywhere">${esc(r.msg.replace(/^Missing file: /, () => L('Missing file: ', 'Fișier lipsă: ')).replace(/^The screen froze for (\d+) seconds$/, (m, n) => L(m, `Ecranul s-a blocat ${n} secunde`)))}</b> ${r.status === 'back' ? `<span class="badge b-bad">${L('CAME BACK', 'A REVENIT')}</span>` : r.status === 'done' ? `<span class="badge b-ok">${L('SOLVED', 'REZOLVAT')}</span>` : ''}<br><small class="muted" style="overflow-wrap:anywhere">${esc(r.at)} · ${esc(r.build)}</small><br><small>${L('Game', 'Joc')}: ${list(r.games) || esc(r.page || '—')} · ${L('Phones', 'Telefoane')}: ${list(r.phones)}</small>${r.steps ? `<br><small>${L('Pages before', 'Paginile dinainte')}: ${esc(r.steps)}</small>` : ''}${bars(r) || '<br>'}<small class="muted">${when(r.first)} → ${when(r.last)}</small></div><div style="text-align:right;flex:none"><b class="num" style="font-size:22px">${int(r.n)}×</b><br><small class="muted">${int(r.players)} ${r.players === 1 ? L('player', 'jucător') : L('players', 'jucători')}</small>${can('admin') ? `<br><button class="btn btn-sm ${r.status === 'done' ? 'btn-dark' : 'btn-gold'}" style="margin-top:6px" data-ok="${r.status === 'done' ? 'new' : 'done'}">${r.status === 'done' ? L('Reopen', 'Redeschide') : L('Solved', 'Rezolvat')}</button>` : ''}</div></div>`).join('') : `<div class="empty">${all.length ? L('Nothing of this kind.', 'Nimic de felul ăsta.') : L('No errors reported. 👍', 'Nicio eroare raportată. 👍')}</div>`);
    $$('[data-ek]', box).forEach(b => b.onclick = () => { ef.kind = b.dataset.ek; errs(j); }); $('[data-ep]', box)?.addEventListener('change', e => { ef.phone = e.target.value; errs(j); });
    $$('[data-ok]', box).forEach(b => b.onclick = () => busy(b, async () => errs(await api('errorStatus', { id: b.closest('[data-er]').dataset.er, status: b.dataset.ok }))));
    $('[data-mb]', c).innerHTML = j.mail ? `<span class="badge b-ok">${L('ON', 'PORNIT')}</span>` : `<span class="badge b-dim">${L('OFF', 'OPRIT')}</span>`; $('[data-mt]', c).textContent = j.mail ? L('Players can ask for a link by email. It works once, for 30 minutes.', 'Jucătorii pot cere un link pe email. Merge o singură dată, 30 de minute.') : L('Needs an email service: until its key and sending address are set, players are sent to support, as before.', 'Are nevoie de un serviciu de email: până când îi punem cheia și adresa de trimitere, jucătorii sunt trimiși la suport, ca până acum.'); };
  $('[data-wd]', c)?.addEventListener('click', e => { const b = e.target.closest('[data-d]'); if (!b) return; days = +b.dataset.d; $$('[data-d]', c).forEach(x => x.setAttribute('aria-selected', String(x === b))); busy(b, watch); });
  if (can('admin')) X2().then(m => m.spaceCard($('[data-space]', c), HX())).catch(() => {});
  await Promise.all([can('admin') ? watch() : null, api('errors').then(errs)]);
}
// ---------------- daily report ----------------
const pct = v => v == null ? '—' : (v * 100).toFixed(1) + '%';
const RTP_BADGE = { ok: '<span class="badge b-gold">OK</span>', few: '<span class="badge b-dim">TOO FEW ROUNDS</span>', high: '<span class="badge b-bad">ABOVE TARGET</span>', low: '<span class="badge b-bad">BELOW TARGET</span>' };
// r36.88: one table with every game: stakes, wins, return, and how often the bonus came (1, 7 or 30 days)
async function gamesReport(host) {
  const L = LR, box = document.createElement('div'); box.className = 'card'; box.dataset.grep = ''; box.style.marginBottom = '14px'; host.prepend(box); let days = 7, last = null, sort = 'stake', q = '';
  const COLS = [['rounds', L('Rounds', 'Runde')], ['stake', L('Staked', 'Mizat')], ['win', L('Won', 'Câștigat')], ['result', L('House', 'Casa')], ['rtp', L('Return', 'Returnat')], ['every', L('Bonus once in', 'Specială la')], ['bonusAvg', L('Bonus average', 'Specială, medie')], ['bonusTop', L('Best bonus', 'Cea mai mare')]];
  box.innerHTML = `<h2>${L('Report per game', 'Raport pe fiecare joc')}</h2><div class="toolbar"><div class="sup-tabs" data-gd>${[[1, L('Today', 'Azi')], [7, L('7 days', '7 zile')], [30, L('30 days', '30 zile')]].map(([d, l]) => `<button data-d="${d}" aria-selected="${d === days}">${l}</button>`).join('')}</div><input class="inp" type="search" data-gs placeholder="${L('Search a game…', 'Caută un joc…')}" aria-label="${L('Search a game', 'Caută un joc')}" style="max-width:220px"><button class="btn btn-dark btn-sm" data-gcsv>Export CSV</button></div><div data-gout><div class="empty">Loading…</div></div>`;
  const x = v => v == null ? '—' : v + '×', cell = (g, k) => k === 'rounds' ? int(g[k]) : ['stake', 'win', 'result'].includes(k) ? eur(g[k]) : k === 'rtp' ? `${pct(g.rtp)}${g.status === 'few' ? '' : ' ' + RTP_BADGE[g.status]}` : k === 'every' ? (g.every ? `${int(g.every)} <small class="muted">(${int(g.bonuses)})</small>` : '—') : x(g[k]);
  const paint = () => { const rows = last.games.filter(g => norm(g.title).includes(norm(q))).sort((a, b) => sort === 'every' ? (a.every ?? 1e9) - (b.every ?? 1e9) : (b[sort] ?? -1e9) - (a[sort] ?? -1e9));
    $('[data-gout]', box).innerHTML = rows.length ? `<div class="tblwrap"><table><thead><tr><th>${L('Game', 'Joc')}</th>${COLS.map(([k, l]) => `<th class="r"><button class="linkb" data-so="${k}" aria-pressed="${k === sort}">${l}${k === sort ? ' ▾' : ''}</button></th>`).join('')}</tr></thead><tbody>${rows.map(g => `<tr><td>${esc(g.title)}</td>${COLS.map(([k]) => `<td class="r num">${cell(g, k)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="muted" style="font-size:13px">${last.from} – ${last.to} (UTC). ${L('Bonus amounts are multiples of the stake. Bonuses are counted from release r36.88 on, so older days show none.', 'Sumele din specială sunt în mize. Specialele se numără de la versiunea r36.88, deci zilele mai vechi nu au.')}</p>` : `<div class="empty">${L('No rounds in this period.', 'Nicio rundă în perioada asta.')}</div>`; };
  const load = async () => { last = await api('gamesReport', { days }); paint(); };
  box.onclick = async e => { const d = e.target.closest('[data-d]'), so = e.target.closest('[data-so]'); if (d) { days = +d.dataset.d; $$('[data-d]', box).forEach(y => y.setAttribute('aria-selected', String(y === d))); busy(d, load); } else if (so) { sort = so.dataset.so; paint(); } else if (e.target.closest('[data-gcsv]') && last) csvDownload(`vegas-games-per-game-${last.from}-${last.to}.csv`, last.games.map(g => ({ game: g.game, title: g.title, rounds: g.rounds, players: g.players, staked_eur: g.stake, won_eur: g.win, house_eur: g.result, return: g.rtp, design_return: g.target, bonuses: g.bonuses, bonus_every: g.every, bonus_average_x: g.bonusAvg, best_bonus_x: g.bonusTop }))); };
  $('[data-gs]', box).oninput = e => { q = e.target.value; if (last) paint(); };
  try { await load(); } catch (e) { $('[data-gout]', box).innerHTML = `<div class="empty">${esc(e.message)}</div>`; }
}
async function dailyPage() {
  const c = shell(navName('daily'));
  const iso = d => d.toISOString().slice(0, 10);
  let day = iso(new Date()), last = null;
  c.innerHTML = `<div class="toolbar"><label>Day (UTC) <input class="inp" type="date" data-dr-day value="${day}"></label><button class="btn btn-gold btn-sm" data-dr-run>Show</button><button class="btn btn-dark btn-sm" data-dr-csv>Export CSV</button><button class="btn btn-red btn-sm" data-dr-alerts>Send deviation alerts</button></div><div data-dr-out><div class="muted">Loading…</div></div>`;
  const run = async () => {
    day = $('[data-dr-day]').value || day;
    const r = last = await api('dailyReport', { day }), t = r.totals;
    $('[data-dr-out]').innerHTML = `<div class="kpis">
      <div class="kpi"><small>Active players</small><b class="num">${int(t.players)}</b><span class="muted">${int(t.registrations)} new</span></div>
      <div class="kpi"><small>Rounds</small><b class="num">${int(t.rounds)}</b></div>
      <div class="kpi"><small>Total stake</small><b class="num">${eur(t.stake)}</b><span class="muted">won ${eur(t.win)}</span></div>
      <div class="kpi"><small>Measured return</small><b class="num">${pct(t.rtp)}</b><span class="muted">house ${eur(t.stake - t.win)}</span></div></div>
    ${r.alerts.length ? `<div class="notice" style="margin:12px 0;border-color:#b81d24"><b>${r.alerts.length} game${r.alerts.length > 1 ? 's' : ''} outside the expected return (7 days)</b><br>${r.alerts.map(a => `${esc(a.title)}: ${pct(a.rtp)} measured, design ${pct(a.target)} (${int(a.spins)} rounds)`).join('<br>')}</div>` : `<div class="notice" style="margin:12px 0">No game is outside its expected return over the last 7 days.</div>`}
    <div class="card"><h2>Games on ${esc(r.day)}</h2>${r.games.length ? `<div class="tblwrap"><table><thead><tr><th>Game</th><th class="r">Rounds</th><th class="r">Players</th><th class="r">Staked</th><th class="r">Won</th><th class="r">Return</th><th class="r">Design</th><th class="r">7 days</th><th>Status</th></tr></thead><tbody>${r.games.map(g => `<tr class="${g.week.status === 'high' || g.week.status === 'low' ? 'bad' : ''}"><td><b>${esc(g.title)}</b></td><td class="r num">${int(g.spins)}</td><td class="r num">${int(g.players)}</td><td class="r num">${eur(g.stake)}</td><td class="r num">${eur(g.win)}</td><td class="r num">${pct(g.rtp)}</td><td class="r num">${pct(g.target)}</td><td class="r num">${pct(g.week.rtp)}<br><span class="muted">${int(g.week.spins)} rounds</span></td><td>${RTP_BADGE[g.week.status]}</td></tr>`).join('')}</tbody></table></div>` : '<div class="muted">No rounds were played this day.</div>'}
      <p class="muted" style="font-size:13px">Return = won ÷ staked. A game is flagged only when its 7-day return is further from the design target than ordinary luck allows (at least ${r.minSpins} rounds). Amounts in EUR.</p></div>
    <div class="card" data-dr-eng><h2>Banners and Bonus on ${esc(r.day)}</h2>
      <h3 style="margin:6px 0">Banner taps</h3>${(r.banners || []).length ? `<div class="tblwrap"><table><thead><tr><th>Banner</th><th>On</th><th class="r">Taps</th></tr></thead><tbody>${r.banners.map(b => `<tr><td>${esc(b.title || b.id)}</td><td>${b.on ? 'Yes' : 'No'}</td><td class="r num">${int(b.taps)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No banners.</p>'}
      <h3 style="margin:12px 0 6px">Bonus given</h3>${(r.bonus || []).length ? `<div class="tblwrap"><table><thead><tr><th>Reason</th><th class="r">Times</th><th class="r">Players</th><th class="r">Amount</th></tr></thead><tbody>${r.bonus.map(b => `<tr><td>${esc(b.why)}</td><td class="r num">${int(b.times)}</td><td class="r num">${int(b.players)}</td><td class="r num">${eur(b.amount)}</td></tr>`).join('')}</tbody></table></div>` : '<p class="muted">No Bonus given that day.</p>'}</div>
    <div class="card"><h2>Last 7 days</h2><div class="tblwrap"><table><thead><tr><th>Day</th><th class="r">Rounds</th><th class="r">Players</th><th class="r">Staked</th><th class="r">Won</th><th class="r">Return</th></tr></thead><tbody>${r.days.map(d => `<tr><td>${d.day}</td><td class="r num">${int(d.rounds)}</td><td class="r num">${int(d.players)}</td><td class="r num">${eur(d.stake)}</td><td class="r num">${eur(d.win)}</td><td class="r num">${pct(d.rtp)}</td></tr>`).join('')}</tbody></table></div></div>`;
  };
  $('[data-dr-run]').onclick = e => busy(e.target, run);
  $('[data-dr-csv]').onclick = () => { if (last) csvDownload(`vegas-games-daily-${last.day}.csv`, last.games.map(g => ({ day: last.day, game: g.game, rounds: g.spins, players: g.players, staked_eur: g.stake, won_eur: g.win, return: g.rtp, design_return: g.target, week_rounds: g.week.spins, week_return: g.week.rtp, status: g.week.status }))); };
  $('[data-dr-alerts]').onclick = e => busy(e.target, async () => { const j = await api('dailyAlerts', { day }); toast(j.found ? `${j.raised} new alert(s) sent to the Alerts inbox (${j.found} found).` : 'Nothing to report: every game is inside its band.'); });
  await run();
  // r36.40: check a round receipt a player sent (round number + code)
  const rc = document.createElement('div'); rc.className = 'card'; rc.style.marginTop = '12px';
  rc.innerHTML = `<h2>Check a round receipt</h2><p class="muted" style="font-size:13px">Players can open Verify on any round in their history and send you the round number and the receipt code.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap"><input class="inp" data-rc-id inputmode="numeric" placeholder="Round number" style="width:150px"><input class="inp" data-rc-code placeholder="XXXX-XXXX-XXXX-XXXX" style="width:220px"><button class="btn btn-gold btn-sm" data-rc-go>Check</button></div><div data-rc-out style="margin-top:8px"></div>`;
  c.appendChild(rc);
  $('[data-rc-go]', rc).onclick = e => busy(e.target, async () => {
    const j = await api('checkReceipt', { id: $('[data-rc-id]', rc).value.replace(/\D/g, ''), code: $('[data-rc-code]', rc).value }), o = $('[data-rc-out]', rc);
    o.innerHTML = !j.found ? '<span class="badge b-bad">NOT FOUND</span> No round with this number.' : `${j.match ? '<span class="badge b-gold">MATCH</span> The code is correct: this round is unchanged in the log.' : '<span class="badge b-bad">NO MATCH</span> The code does not belong to this round.'}<div class="muted" style="margin-top:6px">#${j.round.id} · ${esc(j.round.username)} · ${esc(j.round.game)} · ${when(j.round.at)} · stake ${eur(j.round.stake)} · win ${eur(j.round.win)}</div>`;
  });
}

// ---------------- settings sections ----------------
async function save(section, value, btn) {
  return busy(btn, async () => { const j = await api('saveSettings', { section, value }); cache.settings = j.settings; toast('Saved. Players see it within a minute.'); });
}
// r37.15 Games → Tables, live, instant: one switch per game, saved at once. Off = the players do not see it and cannot start a round.
const gamesTabs = k => `<div class="sup-tabs cg-tabs">${[['', LR('Slots', 'Sloturi')], ['/casino', LR('Tables, live, instant', 'Mese, live, instant')]].map(([p, l]) => `<a href="#/games${p}" aria-selected="${p === k}">${l}</a>`).join('')}</div>`;
async function casinoGames() {
  const c = shell(navName('games'));
  const LG = { roulette: LR('Live roulette', 'Ruletă live'), blackjack: LR('Live blackjack', 'Blackjack live'), baccarat: LR('Baccarat', 'Baccarat'), holdem: "Casino Hold'em", wheel: LR('Wheel show', 'Roata live') };
  const IC = { roulette: 'roulette', blackjack: 'cards', baccarat: 'cards', holdem: 'chips', wheel: 'wheel' }, SOLO = [['roulette', LR('European roulette', 'Ruletă europeană')], ['blackjack', LR('Blackjack (alone with the dealer)', 'Blackjack (singur cu dealerul)')], ['poker', 'Texas Hold’em'], ['omaha', 'Omaha'], ['duel', LR('Slot duel (two players, no prize)', 'Duel la sloturi (doi jucători, fără premiu)')]];
  const PC = { roulette: 'roulette', blackjack: 'blackjack', poker: 'poker', omaha: 'omaha', 'live:baccarat': 'baccarat', 'live:holdem': 'choldem', 'live:wheel': 'wheelshow' }, pcOf = k => k.startsWith('in:') ? k.slice(3) : PC[k], pcUrl = p => ownPic('t:' + p) || `${CASINO}assets/tables/${p}-cover.webp`;
  const paint = d => {
    const dis = can('admin') ? '' : ' disabled', sw = (key, on, name) => `<button class="switch" role="switch" data-cg="${key}" aria-checked="${on}" aria-label="${esc(name)}"${dis}></button>`;
    const row = (key, on, name, img, sub = '', off = false) => `<div class="cg-row${on && !off ? '' : ' isoff'}">${img ? (p => { const i = `<img src="${p ? pcUrl(p) : CASINO + img}" alt="" loading="lazy" width="44" height="44">`; return p && can('admin') ? `<button class="cg-pic" data-pic="${p}" data-n="${esc(name)}" aria-label="${LR('Change the picture', 'Schimbă poza')}: ${esc(name)}">${i}</button>` : i; })(pcOf(key)) : '<i></i>'}<span><b>${esc(name)}</b><small>${sub || (on && !off ? LR('Players see it', 'Jucătorii îl văd') : LR('Hidden', 'Ascuns'))}</small></span>${sw(key, on, name)}</div>`;
    const inOn = Object.values(d.instant).filter(Boolean).length;
    c.innerHTML = `${gamesTabs('/casino')}<div class="notice" style="margin-bottom:12px">${LR('Switch a game off and the players no longer see it on any page. A change is saved at once and shows within about 15 seconds. Rounds already started can be finished, and no money is lost.', 'Oprești un joc și jucătorii nu-l mai văd pe nicio pagină. Schimbarea se salvează imediat și apare în cam 15 secunde. Rundele începute se pot termina și nu se pierd bani.')} ${LR('Tap a picture with ✎ to change it.', 'Apasă pe o poză cu ✎ ca s-o schimbi.')}</div>
    <div class="card cg"><div class="cg-row cg-h${d.live ? '' : ' isoff'}"><img src="${CASINO}assets/ui/live.webp" alt="" width="44" height="44"><span><b>${LR('Live casino', 'Cazinou live')}</b><small>${d.live ? LR('Switch off to hide all live tables at once', 'Oprește ca să ascunzi toate mesele live deodată') : LR('All live tables are hidden', 'Toate mesele live sunt ascunse')}</small></span>${sw('live', d.live, LR('Live casino', 'Cazinou live'))}</div>
      ${d.fams.map(f => { const n = f.tables.filter(t => t.on).length, off = !d.live, vis = !off && f.on ? n : 0; return `${row('live:' + f.id, f.on, LG[f.id], `assets/ui/${IC[f.id]}.webp`, vis ? LR(`${vis} of ${f.tables.length} tables shown`, `${vis} din ${f.tables.length} ${f.tables.length === 1 ? 'masă' : 'mese'} la vedere`) : LR('Hidden', 'Ascuns'), !vis)}${f.tables.length > 1 ? `<details class="cg-sub"${open.has(f.id) ? ' open' : ''} data-fam="${f.id}"><summary>${LR('Tables one by one', 'Mese, una câte una')}</summary>${f.tables.map(t => row('lt:' + t.id, t.on, t.name, '', '', off || !f.on)).join('')}</details>` : ''}`; }).join('')}</div>
    <div class="card cg" style="margin-top:12px"><h2>${LR('Table games', 'Jocuri de masă')}</h2>${SOLO.map(([k, n]) => row(k, d.solo[k], n, `assets/ui/${{ poker: 'chips', omaha: 'cards', duel: 'trophy' }[k] || IC[k]}.webp`)).join('')}</div>
    <div class="card cg" style="margin-top:12px"><div class="cg-row cg-h${inOn ? '' : ' isoff'}"><img src="${CASINO}assets/shop/coin.webp" alt="" width="44" height="44"><span><b>${LR('Instant games', 'Jocuri instant')}</b><small>${LR(`${inOn} of ${INSTANT_G.length} shown`, `${inOn} din ${INSTANT_G.length} la vedere`)}</small></span>${sw('in:*', inOn > 0, LR('All instant games', 'Toate jocurile instant'))}</div>${INSTANT_G.map(([k, n]) => row('in:' + k, d.instant[k], n, `assets/tables/${k}-cover.webp`)).join('')}</div>
    <p class="muted" style="margin-top:12px">${LR('Stakes, limits and poker tables are in', 'Mizele, limitele și mesele de poker sunt în')} <a href="#/tables/settings">${esc(navName('tables'))}</a>.</p>`;
    $$('[data-fam]', c).forEach(x => x.ontoggle = () => x.open ? open.add(x.dataset.fam) : open.delete(x.dataset.fam));
    $$('[data-pic]', c).forEach(b => b.onclick = () => editCover('t:' + b.dataset.pic, b.dataset.n, pcUrl(b.dataset.pic), () => paint(d)));
    $$('[data-cg]', c).forEach(b => b.onclick = async () => {
      const on = b.getAttribute('aria-checked') !== 'true', key = b.dataset.cg, name = b.getAttribute('aria-label');
      if (!on && (key === 'live' || key === 'in:*') && !await confirmBox(name, LR('Hide all of them from the players?', 'Le ascunzi pe toate jucătorilor?'), LR('Hide', 'Ascunde'))) return;
      $$('[data-cg]', c).forEach(x => { x.disabled = true; });
      try { const j = await api('casinoShow', { key, on }); toast(on ? LR(`${name}: shown again`, `${name}: se vede din nou`) : LR(`${name}: hidden`, `${name}: ascuns`)); paint(j); } catch (e) { toast(e.message, 'red'); paint(d); }
    });
  }, open = new Set();
  const [d0] = await Promise.all([api('casinoGames'), loadCovers()]); paint(d0);
}
async function games() {
  const c = shell(navName('games'));
  const [s] = await Promise.all([loadSettings(true), loadCovers()]), st = cache.stakes;
  const opt = (v, cur) => st.map(x => `<option value="${x}" ${x === cur ? 'selected' : ''}>€${x.toFixed(2)}</option>`).join('');
  const list = [...catalog].sort((a, b) => (s.games[a.id].order ?? 0) - (s.games[b.id].order ?? 0));
  const L = { o: LR('Place in the lobby', 'Locul în lobby'), t: LR('Name', 'Nume'), k: LR('Type', 'Tip'), b: LR('Badge', 'Etichetă'), mn: LR('Min stake', 'Miza minimă'), mx: LR('Max stake', 'Miza maximă') };
  c.innerHTML = `${gamesTabs('')}<div class="gtools"><input class="inp" type="search" data-gq placeholder="${LR('Search a game…', 'Caută un joc…')}" aria-label="${LR('Search a game', 'Caută un joc')}">
    <div class="sup-tabs" data-gf>${[['all', LR('All', 'Toate')], ['on', LR('On', 'Pornite')], ['off', LR('Off', 'Oprite')], ['new', 'NEW'], ['bell', 'Golden Bell'], ['pay', LR('Payout changed', 'Plată modificată')], ['over', LR('Loses money', 'Pierde bani')]].map(([k, l], i) => `<button data-k="${k}" aria-selected="${!i}">${l}</button>`).join('')}</div></div>
  <details class="card bulk" data-bulk><summary><h2>${LR('Change all games at once', 'Schimbă toate jocurile deodată')}</h2><span class="muted">${LR('Payout and highest stake', 'Plata și miza maximă')}</span></summary><div class="notice" style="margin:10px 0">${t('g.notice')}</div><h3 style="margin:0 0 6px">Make every slot pay more or less</h3><div class="muted" style="margin-bottom:8px">Sets the payout factor of all slots at once (50–120%). 100% = the calibrated maths (return about 95.5%). Above about 105% the return goes over 100%: players win more than they stake on average and the house loses money. Players never see these numbers. Check the table, then Save (you will see the effect before it applies).</div>
    <div class="row" style="flex-wrap:wrap;gap:8px"><input class="inp" data-allp type="number" min="50" max="120" step="1" value="100" style="width:90px" aria-label="Payout factor for all slots">${[90, 100, 103, 105, 110, 120].map(v => `<button class="btn btn-dark btn-sm" data-preset="${v}">${v}%</button>`).join('')}<button class="btn btn-gold btn-sm" data-applyall>Apply to all slots</button><span class="muted" data-allrx></span></div>
    <h3 style="margin:14px 0 6px">Highest stake on every slot</h3><div class="muted" style="margin-bottom:8px">Players can pick stakes up to this amount (the list goes €100, €150, €200, €250, €300, €400, €500). Each slot can still be changed in the table below. Press Save to apply.</div>
    <div class="row" style="flex-wrap:wrap;gap:8px"><select class="inp" data-allmax style="width:120px">${st.filter(x => x >= 1).map(x => `<option value="${x}" ${x === 100 ? 'selected' : ''}>€${x.toFixed(2)}</option>`).join('')}</select><button class="btn btn-gold btn-sm" data-applymax>Set max stake on all slots</button></div></details>
  <div class="card gcard"><table class="gtable"><thead><tr><th>${LR('Game', 'Joc')}</th><th>${LR('On', 'Pornit')}</th>${can('admin') ? `<th>${LR('Picture', 'Poza')}</th>` : ''}<th>${L.o}</th><th>${L.t}</th><th>${L.k}</th><th>${L.b}</th><th>${L.mn}</th><th>${L.mx}</th><th>${t('g.payout')}</th></tr></thead><tbody>
  ${list.map(g => { const x = s.games[g.id]; return `<tr data-id="${g.id}" data-jp="${esc(x.jackpot || '')}"><td class="g-head"><button data-more aria-expanded="false"><img src="${coverOf(g.id)}" alt="" loading="lazy" decoding="async" width="56" height="56"><span><b data-nm>${esc(x.title)}</b><small data-sum></small></span><i class="chev" aria-hidden="true">›</i></button></td><td class="g-on"><button class="switch" role="switch" data-en aria-checked="${x.enabled}" aria-label="${esc(x.title)}"></button></td>${can('admin') ? `<td data-l="${LR('Picture', 'Poza')}"><button class="btn btn-dark btn-sm" data-pic>${LR('Change', 'Schimbă')}</button></td>` : ''}<td data-l="${L.o}"><input class="inp sm" style="width:64px" data-o type="number" min="0" value="${x.order}"></td><td data-l="${L.t}"><input class="inp sm" data-t value="${esc(x.title)}" maxlength="40"><div class="muted" style="font-size:11px">${esc(g.studio)} · ${g.id}</div></td><td data-l="${L.k}" class="muted" style="font-size:12px"><span>${g.mode === 'ways' ? '243 ways' : g.lines + ' lines'} · ${g.vol}${g.buy ? ' · buy' : ''}<br>${esc(x.jackpot || g.jackpot)} jackpot</span></td><td data-l="${L.b}"><select class="inp sm" data-b>${['', 'HOT', 'NEW'].map(b => `<option value="${b}" ${x.badge === b ? 'selected' : ''}>${b || '—'}</option>`).join('')}</select></td><td data-l="${L.mn}"><select class="inp sm" data-min>${opt(0, x.minBet)}</select></td><td data-l="${L.mx}"><select class="inp sm" data-max>${opt(0, x.maxBet)}</select></td><td data-l="${t('g.payout')}"><span class="payw"><input class="inp sm" style="width:80px" data-p type="number" min="50" max="120" step="1" value="${x.payout}" data-was="${x.payout}" aria-label="${esc(t('g.payout') + ' · ' + x.title)}"> %<span class="muted rtpx" data-rx="${g.target || 0.955}" style="display:block;font-size:11px;white-space:nowrap"></span>${x.payoutRev ? `<div class="muted" style="font-size:11px">${t('g.version')} ${x.payoutRev}</div>` : ''}</span></td></tr>`; }).join('')}
  </tbody></table><div class="empty" data-gnone hidden>${LR('No game matches.', 'Niciun joc găsit.')}</div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-dark" data-reset>${LR('Reset', 'Resetează')}</button><button class="btn btn-gold btn-ic" data-save><img src="img/btn/save-games.webp" alt="">${t('g.save')}</button></div></div>`;
  // one line under every name, kept in step with the fields; tap a game to open its settings
  const sum = r => { const v = q => $(q, r).value; $('[data-nm]', r).textContent = v('[data-t]') || r.dataset.id; $('[data-sum]', r).textContent = `€${(+v('[data-min]')).toFixed(2)} – €${(+v('[data-max]')).toFixed(0)} · ${LR('pays', 'plătește')} ${v('[data-p]')}%${v('[data-b]') ? ' · ' + v('[data-b]') : ''}`; r.classList.toggle('lossy', (+$('[data-rx]', r)?.dataset.rx || .955) * v('[data-p]') / 100 >= 1); r.classList.toggle('isoff', $('[data-en]', r).getAttribute('aria-checked') !== 'true'); };
  const grows = $$('tr[data-id]', c); grows.forEach(r => { sum(r); r.addEventListener('input', () => sum(r)); r.addEventListener('change', () => sum(r)); });
  $$('[data-more]', c).forEach(b => b.onclick = () => { const r = b.closest('tr'), o = r.classList.toggle('open'); b.setAttribute('aria-expanded', String(o)); if (o && innerWidth <= 1250) r.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
  $$('[data-pic]', c).forEach(b => b.onclick = () => { const r = b.closest('tr'), id = r.dataset.id; editCover(id, gameTitle(id), coverOf(id), () => { $('.g-head img', r).src = coverOf(id); }); });
  let gf = 'all';
  const filt = () => { const w = norm($('[data-gq]').value).split(/\s+/).filter(Boolean); let n = 0; grows.forEach(r => { const on = $('[data-en]', r).getAttribute('aria-checked') === 'true', h = norm($('[data-t]', r).value + ' ' + r.dataset.id);
    const ok = w.every(x => h.includes(x)) && ({ all: true, on, off: !on, new: $('[data-b]', r).value === 'NEW', bell: r.dataset.jp === 'bell', pay: +$('[data-p]', r).value !== 100, over: r.classList.contains('lossy') })[gf]; r.hidden = !ok; if (ok) n++; }); $('[data-gnone]').hidden = !!n; };
  $('[data-gq]').oninput = filt;
  $$('[data-gf] button').forEach(b => b.onclick = () => { gf = b.dataset.k; $$('[data-gf] button').forEach(x => x.setAttribute('aria-selected', String(x === b))); filt(); });
  const mech = catalog.filter(g => g.mech);
  if (mech.length) {                             // r33: bonus features per slot. Off = scatters still pay, no free spins; the slot gets its own pay factor so the return stays on target.
    const card = document.createElement('div'); card.className = 'card'; card.style.marginTop = '12px';
    card.innerHTML = `<h3 style="margin:0 0 6px">Bonus features</h3><div class="muted" style="margin-bottom:10px">Switch a slot's bonus round off or on. Off: no free spins start (scatters still pay) and the slot uses its own calibrated pay factor, so the target return stays the same. Takes effect on the next round.</div><div class="tblwrap"><table><thead><tr><th>On</th><th>Slot</th><th>Feature</th></tr></thead><tbody>${mech.map(g => `<tr data-mech="${g.id}"><td><button class="switch" role="switch" data-mon aria-checked="${!s.mechOff?.[g.id]}" aria-label="${esc(g.title)} bonus"></button></td><td>${esc(gameTitle(g.id))}</td><td>${esc(g.mech)}</td></tr>`).join('')}</tbody></table></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-msave>Save bonus features</button></div>`;
    c.appendChild(card);
    $$('[data-mon]', card).forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
    const rep = document.createElement('div'); rep.className = 'card'; rep.style.marginTop = '12px'; rep.innerHTML = `<h3 style="margin:0 0 6px">Bonus slots: observed vs theoretical return</h3><div class="muted">Loading…</div>`; c.appendChild(rep);
    api('mechReport').then(j => {
      const st = { ok: ['OK', ''], high: ['High', 'color:#e5484d'], low: ['Low', 'color:#e5484d'], few: ['Too few rounds', 'opacity:.7'] };
      rep.innerHTML = `<h3 style="margin:0 0 6px">Bonus slots: observed vs theoretical return</h3><div class="muted" style="margin-bottom:10px">Live rounds ${esc(j.from)} to ${esc(j.to)} against the design target and the simulation (10 million rounds per slot). The allowed band is 3.5 standard errors; below ${j.minSpins} rounds a live figure says nothing. Admin only: players never see any of this.</div><div class="tblwrap"><table><thead><tr><th>Slot</th><th>Bonus</th><th class="r">Target</th><th class="r">Simulated</th><th class="r">Live rounds</th><th class="r">Live return</th><th class="r">Band ±</th><th>Status</th></tr></thead><tbody>${j.rows.map(r => `<tr><td>${esc(r.title)}<div class="muted" style="font-size:11px">${r.sim ? 'bonus about every ' + r.sim.bonusEvery + ' rounds · ' + esc(r.sim.volatility) + ' volatility · max ' + r.sim.maxX + '×' : ''}</div></td><td>${r.bonusOn ? 'On' : 'Off'}</td><td class="r num">${pct(r.target)}</td><td class="r num">${r.sim ? pct(r.sim.rtp) + ' <span class="muted">±' + (r.sim.se * 100).toFixed(2) + '</span>' : '—'}</td><td class="r num">${r.spins}</td><td class="r num">${r.rtp == null ? '—' : pct(r.rtp)}</td><td class="r num">${r.band == null ? '—' : (r.band * 100).toFixed(1)}</td><td style="${st[r.status]?.[1] || ''}">${st[r.status]?.[0] || ''}</td></tr>`).join('')}</tbody></table></div>`;
    }).catch(() => { rep.innerHTML = `<h3 style="margin:0 0 6px">Bonus slots: observed vs theoretical return</h3><div class="muted">The report could not be loaded.</div>`; });
    $('[data-msave]', card).onclick = e => { const off = {}; $$('tr[data-mech]', card).forEach(r => { if ($('[data-mon]', r).getAttribute('aria-checked') !== 'true') off[r.dataset.mech] = true; }); save('mechOff', off, e.target); };
  }
  // approximate return per slot (admin only): the slot's design return × the payout factor
  const rx = inp => { const sp = inp.parentElement.querySelector('[data-rx]'); if (!sp) return; const r = +sp.dataset.rx * (+inp.value || 0) / 100; sp.textContent = `≈ ${(r * 100).toFixed(1)}% return`; sp.style.color = r > 1 ? '#e5484d' : ''; };
  $$('[data-p]').forEach(i => { rx(i); i.addEventListener('input', () => rx(i)); });
  const allrx = () => { const v = +$('[data-allp]').value || 0; $('[data-allrx]').textContent = `≈ ${(0.955 * v).toFixed(1)}% return on most slots`; $('[data-allrx]').style.color = 0.955 * v > 100 ? '#e5484d' : ''; };
  allrx(); $('[data-allp]').addEventListener('input', allrx);
  $$('[data-preset]').forEach(b => b.onclick = () => { $('[data-allp]').value = b.dataset.preset; allrx(); });
  $('[data-applymax]').onclick = () => { const v = +$('[data-allmax]').value; $$('tr[data-id]').forEach(r => { const mx = $('[data-max]', r), mn = $('[data-min]', r); if (mx) mx.value = String(v); if (mn && +mn.value > v) mn.value = String(v); }); grows.forEach(sum); toast(`Max stake €${v.toFixed(2)} set on every slot. Press Save to apply.`); };
  $('[data-applyall]').onclick = () => { const v = Math.max(50, Math.min(120, Math.round(+$('[data-allp]').value || 100))); $$('[data-p]').forEach(i => { i.value = v; rx(i); }); grows.forEach(sum); toast(`Payout factor ${v}% set on every slot. Press Save to apply.`); };
  $$('[data-en]').forEach(b => b.onclick = () => { b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); const r = b.closest('tr[data-id]'); if (r) sum(r); });
  $('[data-save]').onclick = e => {
    const v = {}; $$('tr[data-id]').forEach(r => { v[r.dataset.id] = { enabled: $('[data-en]', r).getAttribute('aria-checked') === 'true', order: +$('[data-o]', r).value, title: $('[data-t]', r).value, badge: $('[data-b]', r).value, minBet: +$('[data-min]', r).value, maxBet: +$('[data-max]', r).value, payout: +$('[data-p]', r).value }; });
    saveGames(v, e.currentTarget);
  };
  $('[data-reset]').onclick = async e => { if (await confirmBox('Reset games', 'Put every slot back to its default title, badge, stakes and payout?', 'Reset')) saveGames(null, e.target); };
}
// Save games: when a payout factor changes, show its effect on a known combination of each changed slot
// (server preview, same engine), ask for confirmation, then save. Every change is a new version + audit row.
async function saveGames(v, btn, confirmPayout = false, confirmOver = false) {
  return busy(btn, async () => {
    try {
      const j = v ? await api('saveSettings', { section: 'games', value: v, confirmPayout, confirmOver }) : await api('resetSection', { section: 'games', confirmPayout });
      cache.settings = j.settings; toast(t('g.saved')); games();
    } catch (e) {
      if (e.code === 'confirm_over') {   // r37.14: a second, separate yes, with a box to tick
        const li = e.changes.map(x => `<li><b>${esc(gameTitle(x.game))}</b>: ${x.to}% · ${LR('gives back about', 'dă înapoi cam')} ${(x.ret * 100).toFixed(0)} ${LR('of every €100 staked', 'din fiecare 100 € mizați')}${x.why === 'on' ? ' · ' + LR('you are switching it on', 'tocmai o pornești') : ''}</li>`).join('');
        let y = false; modal(LR('These slots will lose money', 'Aceste păcănele vor pierde bani'), `<div class="notice pg-n">${LR('Players would win more than they stake on average. The house pays the difference.', 'Jucătorii ar câștiga în medie mai mult decât mizează. Diferența o plătește cazinoul.')}</div><ul style="margin:10px 0 0 18px;max-height:40vh;overflow:auto">${li}</ul><label class="row" style="gap:10px;margin:14px 0"><input type="checkbox" data-pgk style="width:22px;height:22px"> <span>${LR('I understand and want this', 'Am înțeles și vreau asta')}</span></label><div class="row" style="justify-content:flex-end;gap:8px"><button class="btn btn-gold" data-pgno>${LR('Do not save', 'Nu salva')}</button><button class="btn btn-dark" data-pgy disabled>${LR('Save anyway', 'Salvează oricum')}</button></div>`, (b, close) => { $('[data-pgk]', b).onchange = q => { $('[data-pgy]', b).disabled = !q.target.checked; }; $('[data-pgno]', b).onclick = close; $('[data-pgy]', b).onclick = () => { y = true; close(); }; });
        await new Promise(res => { const iv = setInterval(() => { if (!document.querySelector('.modal [data-pgy]')) { clearInterval(iv); res(); } }, 100); });
        if (!y) return toast(LR('Not saved.', 'Nu s-a salvat.')); btn.disabled = false; return saveGames(v, btn, true, true);
      }
      if (e.code !== 'confirm_payout') throw e;
      // r36.6: Confirm / Cancel come first (on a phone the list of 29 slots pushed them off screen and the change was
      // never saved); with many slots only a summary + the first 3 examples are shown, the full list stays folded
      const stake = 1, few = e.changes.length <= 3, shown = e.changes.slice(0, 3);
      const rows = await Promise.all(shown.map(c => api('payoutPreview', { game: c.game, stake, pcts: [c.from, c.to] }).then(p => ({ ...c, p })).catch(() => ({ ...c, p: null }))));
      const line = r => { const a = r.p?.rows.find(x => x.pct === r.from), b = r.p?.rows.find(x => x.pct === r.to); const w = b?.wins?.[0]; return `<tr><td><b>${esc(gameTitle(r.game))}</b><div class="muted" style="font-size:12px">${t('g.known')}${w ? `: ${w.count ? w.count + ' × ' : ''}${esc(w.entry || '')}` : ''}${r.p?.name ? ' · ' + esc(r.p.name) : ''}</div></td><td class="r num">${r.from}% → <b>${r.to}%</b></td><td class="r num">${a ? eur(a.total) : '—'} → <b>${b ? eur(b.total) : '—'}</b></td></tr>`; };
      const groups = {}; e.changes.forEach(c => { const k = `${c.from}% → ${c.to}%`; groups[k] = (groups[k] || 0) + 1; });
      const summary = `<p style="font-size:17px;margin:4px 0 10px"><b>${e.changes.length === 1 ? esc(gameTitle(e.changes[0].game)) : e.changes.length + ' slots'}</b>: ${Object.entries(groups).map(([k, n]) => `${e.changes.length > 1 ? n + ' × ' : ''}<b>${k}</b>`).join(', ')}</p>`;
      const acts = `<div class="row" style="justify-content:flex-end;gap:8px;margin:6px 0 12px"><button class="btn btn-dark" data-no>${t('b.cancel')}</button><button class="btn btn-gold btn-ic" data-yes><img src="img/btn/save-games.webp" alt="">${t('b.confirm')}</button></div>`;
      const table = `<p class="muted">${t('g.confirmText', { stake: eur(stake) })}</p><div class="tblwrap"><table><thead><tr><th>${t('nav.games')}</th><th class="r">${t('g.payout')}</th><th class="r">${t('g.pays')}</th></tr></thead><tbody>${rows.map(line).join('')}</tbody></table></div>`;
      const all = few ? '' : `<details style="margin-top:8px"><summary class="muted">All ${e.changes.length} slots</summary><ul style="margin:6px 0 0 18px">${e.changes.map(c => `<li>${esc(gameTitle(c.game))}: ${c.from}% → <b>${c.to}%</b></li>`).join('')}</ul></details>`;
      const ok = await new Promise(res => { let y = false; modal(t('g.confirmTitle'), summary + acts + table + all, (b, close) => { $('[data-no]', b).onclick = close; $('[data-yes]', b).onclick = () => { y = true; close(); }; });
        const iv = setInterval(() => { if (!document.querySelector('.modal [data-yes]')) { clearInterval(iv); res(y); } }, 100); });
      if (!ok) toast('Not saved: the payout factors did not change.');
      if (ok) { btn.disabled = false; return saveGames(v, btn, true); }
    }
  });
}
// r36.27 Lobby: what players see on the home page and in the Slots categories. Empty = the automatic lobby as before.
async function lobbyPage() {
  const c = shell(navName('lobby'));
  const s = await loadSettings(true), L = s.lobby || { top10: [], recoNew: [], cats: {} }, def = cache.top10Default || [], CATS = cache.adminCats || [];
  const CAT_NAMES = { popular: 'Popular', new: 'New', fruit: 'Classic Fruits', jackpot: 'Jackpot', bonus: 'Bonus Games', buy: 'Bonus Buy', hold: 'Hold & Spin', tumble: 'Tumbles & Ways' };
  const name = id => catalog.find(g => g.id === id)?.title || s.games[id]?.title || id;
  const off = id => s.games[id]?.enabled === false;
  const opts = cur => `<option value="">—</option>` + catalog.map(g => `<option value="${g.id}" ${g.id === cur ? 'selected' : ''}>${esc(s.games[g.id]?.title || g.title)}${off(g.id) ? ' (off)' : ''}</option>`).join('');
  const top = L.top10?.length ? L.top10 : def;
  const cats = JSON.parse(JSON.stringify(L.cats || {}));
  let cat = CATS[0] || 'popular';
  c.innerHTML = `<div class="notice" style="margin-bottom:12px">Arrange the lobby. Nothing here changes a game; slots switched off in Games stay hidden everywhere. Leave a list empty to keep the automatic lobby.</div>
  <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 6px">Top 10 Slots</h3><div class="muted" style="margin-bottom:8px">The row on the home page and the order of the Popular category. ${L.top10?.length ? 'Your own order is in use.' : 'The default order is in use.'}</div>
    <div class="lb-top" style="display:grid;gap:6px">${Array.from({ length: 10 }, (_, i) => `<label class="row" style="gap:8px"><b style="width:28px">#${i + 1}</b><select class="inp" data-top="${i}" style="flex:1">${opts(top[i])}</select></label>`).join('')}</div>
    <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn btn-dark btn-sm" data-topdef>Use the default order</button></div></div>
  <div class="card" style="margin-bottom:12px"><h3 style="margin:0 0 6px">Recommended for you · new players</h3><div class="muted" style="margin-bottom:8px">Shown to players who have not played yet. After a few rounds the row follows what each player plays (as before). Leave empty to show nothing to new players.</div>
    <div style="display:grid;gap:6px">${Array.from({ length: 4 }, (_, i) => `<label class="row" style="gap:8px"><b style="width:28px">${i + 1}</b><select class="inp" data-rec="${i}" style="flex:1">${opts(L.recoNew?.[i])}</select></label>`).join('')}</div></div>
  <div class="card"><h3 style="margin:0 0 6px">Categories</h3><div class="muted" style="margin-bottom:8px">The categories fill themselves from each slot's features. Here you can add a slot to a category or take it out. "Auto" = placed by its features.</div>
    <div class="row" style="flex-wrap:wrap;gap:6px;margin-bottom:10px" data-cats>${CATS.map(id => `<button class="btn btn-dark btn-sm" data-cat="${id}">${CAT_NAMES[id] || id}</button>`).join('')}</div>
    <div class="tblwrap"><table><thead><tr><th style="width:64px">In</th><th>Slot</th></tr></thead><tbody data-catrows></tbody></table></div></div>
  <div class="row" style="justify-content:flex-end;gap:8px;margin-top:12px"><button class="btn btn-dark" data-lreset>Reset the lobby</button><button class="btn btn-gold" data-lsave>Save lobby</button></div>`;
  const state = id => { const o = cats[cat] || {}, auto = (catalog.find(g => g.id === id)?.autoCats || []).includes(cat); return { auto, on: (auto && !(o.remove || []).includes(id)) || (o.add || []).includes(id), added: (o.add || []).includes(id), removed: (o.remove || []).includes(id) }; };
  const paintCats = () => {
    $$('[data-cat]', c).forEach(b => { b.classList.toggle('btn-gold', b.dataset.cat === cat); b.classList.toggle('btn-dark', b.dataset.cat !== cat); });
    $('[data-catrows]', c).innerHTML = catalog.map(g => { const x = state(g.id); return `<tr data-cid="${g.id}"><td><button class="switch" role="switch" data-cin aria-checked="${x.on}" aria-label="In ${esc(CAT_NAMES[cat] || cat)}"></button></td><td style="white-space:normal">${esc(s.games[g.id]?.title || g.title)}${off(g.id) ? ' <span class="muted">(off)</span>' : ''}<div class="muted" style="font-size:12px">${x.added ? 'Added by you' : x.removed ? 'Taken out by you' : x.auto ? 'Auto' : ''}</div></td></tr>`; }).join('');
  };
  $('[data-cats]', c).onclick = e => { const b = e.target.closest('[data-cat]'); if (b) { cat = b.dataset.cat; paintCats(); } };
  $('[data-catrows]', c).onclick = e => {
    const b = e.target.closest('[data-cin]'); if (!b) return; const id = b.closest('tr').dataset.cid, x = state(id), on = !x.on, o = cats[cat] ||= { add: [], remove: [] };
    o.add = (o.add || []).filter(v => v !== id); o.remove = (o.remove || []).filter(v => v !== id);
    if (on && !x.auto) o.add.push(id); if (!on && x.auto) o.remove.push(id);
    paintCats();
  };
  $('[data-topdef]', c).onclick = () => { $$('[data-top]', c).forEach((sel, i) => { sel.value = def[i] || ''; }); toast('Default order set. Press Save lobby to apply.'); };
  $('[data-lsave]', c).onclick = e => {
    const pick = sel => [...new Set($$(sel, c).map(x => x.value).filter(Boolean))];
    let top10 = pick('[data-top]'); if (top10.join() === def.slice(0, 10).join()) top10 = [];
    save('lobby', { top10, recoNew: pick('[data-rec]'), cats }, e.currentTarget).then(() => lobbyPage());
  };
  $('[data-lreset]', c).onclick = async e => { if (await confirmBox('Reset the lobby', 'Go back to the automatic Top 10, no picks for new players and no category changes?', 'Reset')) busy(e.target, async () => { const j = await api('resetSection', { section: 'lobby' }); cache.settings = j.settings; toast('Lobby reset.'); lobbyPage(); }); };
  paintCats();
  bannersCard(c, s);
  // r36.31 recent wins ticker, r36.33 gift calendar
  const tk = s.ticker || { on: true, min: 10 }, cal = s.calendar || { on: false, days: [0, 0, 0, 0, 0, 0, 0] };
  const more = document.createElement('div'); more.innerHTML = `<div class="card" style="margin-top:12px"><h3 style="margin:0 0 6px">Recent wins on the home page</h3><div class="muted" style="margin-bottom:8px">A moving line with real wins from the last rounds, names hidden (for example "an***a won €120 on Shining Vegas 10").</div>
      <div class="row" style="gap:10px;flex-wrap:wrap"><button class="switch" role="switch" data-tkon aria-checked="${tk.on !== false}" aria-label="Show recent wins"></button><label class="row" style="gap:6px">Smallest win shown €<input class="inp" data-tkmin type="number" min="1" step="1" value="${tk.min ?? 10}" style="width:90px"></label><button class="btn btn-gold btn-sm" data-tksave style="margin-left:auto">Save</button></div></div>
    <div class="card" style="margin-top:12px"><h3 style="margin:0 0 6px">Daily gift calendar (7 days)</h3><div class="notice" style="margin-bottom:8px">This gives players real Bonus money: choose the amounts with care. A player opens one gift a day; skipping a day starts again at day 1. 0 = no gift that day.</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(90px,1fr));gap:6px">${cal.days.map((v, i) => `<label class="muted" style="font-size:12px">Day ${i + 1} €<input class="inp" data-cald="${i}" type="number" min="0" max="1000" step="0.5" value="${v}"></label>`).join('')}</div>
      <div class="row" style="gap:10px;margin-top:8px"><button class="switch" role="switch" data-calon aria-checked="${!!cal.on}" aria-label="Calendar on"></button><span>${cal.on ? 'On' : 'Off'}</span><button class="btn btn-gold btn-sm" data-calsave style="margin-left:auto">Save calendar</button></div></div>`;
  // r36.38 Daily Tournament prizes (real players; Bonus for places 1-3, 0 = no prize)
  const dz = (s.dtour?.prizes || [0, 0, 0]);
  more.insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:12px" data-dtcard><h3 style="margin:0 0 6px">Daily Tournament prizes</h3><div class="notice" style="margin-bottom:8px">The board shows real players only. Places 1-3 collect these amounts as Bonus the next day. This is real Bonus money: choose with care. 0 = no prize.</div>
      <div class="row" style="gap:8px;flex-wrap:wrap">${['1st', '2nd', '3rd'].map((l, i) => `<label class="muted" style="font-size:12px">${l} €<input class="inp" data-dtp="${i}" type="number" min="0" max="10000" step="0.5" value="${dz[i]}" style="width:100px"></label>`).join('')}<button class="btn btn-gold btn-sm" data-dtsave style="margin-left:auto">Save prizes</button></div></div>`);
  // r36.53 Footer (bottom of every page)
  const FD = { logo: true, age: true, ageText: '18+', build: true, links: [], note: '', copy: '', ...(s.footer || {}) };
  let FL = (FD.links || []).map(l => ({ ...l }));
  more.insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:12px" data-footcard><h3 style="margin:0 0 6px">Footer (bottom of every page)</h3><div class="notice" style="margin-bottom:8px">Plain text only. A link goes to a casino page (for example <code>#/page/terms</code>), to the support chat (<code>chat</code>) or to an address starting with <code>https://</code>. In the copyright line, <code>{year}</code> becomes the current year.</div>
    <div class="row" style="gap:14px;flex-wrap:wrap;align-items:center">${[['logo', 'Logo'], ['age', '18+ badge'], ['build', 'Build number']].map(([k, l]) => `<span class="row" style="gap:6px"><button class="switch" role="switch" data-fsw="${k}" aria-checked="${FD[k] !== false}" aria-label="${l}"></button><span>${l}</span></span>`).join('')}
      <label class="muted" style="font-size:12px">Badge text<input class="inp" data-fage maxlength="8" value="${esc(FD.ageText || '18+')}" style="width:80px"></label></div>
    <div style="margin-top:8px;display:grid;gap:8px" data-flinks></div>
    <div class="row" style="margin-top:6px"><button class="btn btn-dark btn-sm" data-fadd>+ Add link</button></div>
    <label class="lbl" style="margin-top:8px">Note<textarea class="inp" rows="3" data-fnote maxlength="600">${esc(FD.note || '')}</textarea></label>
    <label class="lbl">Copyright line<input class="inp" data-fcopy maxlength="120" value="${esc(FD.copy || '')}"></label>
    <div class="row" style="justify-content:flex-end;gap:8px;margin-top:8px"><button class="btn btn-dark btn-sm" data-freset>Reset to default</button><button class="btn btn-gold btn-sm" data-fsave>Save footer</button></div></div>`);
  const fcard = $('[data-footcard]', more);
  const fread = () => { FL = $$('[data-fl]', fcard).map(r => ({ on: $('[data-flon]', r).getAttribute('aria-checked') === 'true', label: $('[data-fll]', r).value, href: $('[data-flh]', r).value.trim() })); };
  const fpaint = () => { $('[data-flinks]', fcard).innerHTML = FL.map((l, i) => `<div data-fl="${i}" style="display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:6px;align-items:center;padding:8px;border:1px solid var(--line,#3a2a14);border-radius:10px"><button class="switch" role="switch" data-flon aria-checked="${l.on !== false}" aria-label="Show ${esc(l.label)}"></button><input class="inp sm" data-fll maxlength="40" value="${esc(l.label)}" aria-label="Link text"><span style="white-space:nowrap"><button class="btn btn-dark btn-sm" data-flup aria-label="Move up" ${i ? '' : 'disabled'}>↑</button> <button class="btn btn-dark btn-sm" data-fldn aria-label="Move down" ${i < FL.length - 1 ? '' : 'disabled'}>↓</button> <button class="btn btn-dark btn-sm" data-flrm aria-label="Remove">✕</button></span><label class="muted" style="grid-column:1/-1;font-size:12px">Goes to<input class="inp sm" data-flh maxlength="300" value="${esc(l.href)}" placeholder="#/page/… or chat or https://…"></label></div>`).join('') || '<p class="muted">No links.</p>'; };
  fpaint();
  fcard.addEventListener('click', async e => {
    const sw = e.target.closest('[data-fsw],[data-flon]'); if (sw) { sw.setAttribute('aria-checked', String(sw.getAttribute('aria-checked') !== 'true')); return; }
    const row = e.target.closest('[data-fl]'), i = row ? +row.dataset.fl : -1;
    if (e.target.closest('[data-flup]')) { fread(); [FL[i - 1], FL[i]] = [FL[i], FL[i - 1]]; fpaint(); }
    if (e.target.closest('[data-fldn]')) { fread(); [FL[i + 1], FL[i]] = [FL[i], FL[i + 1]]; fpaint(); }
    if (e.target.closest('[data-flrm]')) { fread(); FL.splice(i, 1); fpaint(); }
    if (e.target.closest('[data-fadd]')) { fread(); if (FL.length >= 12) return toast('At most 12 links.', 'red'); FL.push({ on: true, label: 'New link', href: '#/page/about' }); fpaint(); }
    if (e.target.closest('[data-fsave]')) { fread(); const on = k => $(`[data-fsw="${k}"]`, fcard).getAttribute('aria-checked') === 'true'; try { await save('footer', { logo: on('logo'), age: on('age'), build: on('build'), ageText: $('[data-fage]', fcard).value, links: FL, note: $('[data-fnote]', fcard).value, copy: $('[data-fcopy]', fcard).value }, e.target.closest('button')); } catch (er) { toast(er.message, 'red'); } }
    if (e.target.closest('[data-freset]') && await confirmBox('Reset the footer', 'Put the footer back to its default links and text?', 'Reset')) { try { const j = await api('resetSection', { section: 'footer' }); cache.settings = j.settings; toast('Footer reset.'); render(); } catch (er) { toast(er.message, 'red'); } }
  });
  // r36.51 VG Coins shop
  const SH = s.shop || { on: false, perEuro: 1, perMission: 50, items: [] }, CASH = CASINO.replace(/\/$/, '');
  more.insertAdjacentHTML('beforeend', `<div class="card" style="margin-top:12px" data-shopcard><h3 style="margin:0 0 6px">VG Coins shop</h3><div class="notice" style="margin-bottom:8px">Players earn VG Coins for every €1 they stake and for each mission they claim, and spend them here. Free spins, wheel spins and Bonus items are real rewards: choose prices with care. Coins have no cash value.</div>
      <div class="row" style="gap:10px;flex-wrap:wrap;align-items:flex-end"><button class="switch" role="switch" data-shon aria-checked="${!!SH.on}" aria-label="Shop on"></button><span>${SH.on ? 'On' : 'Off'}</span>
      <label class="muted" style="font-size:12px">Coins per €1 staked<input class="inp" data-shpe type="number" min="0" max="100" step="0.1" value="${SH.perEuro}" style="width:110px"></label>
      <label class="muted" style="font-size:12px">Coins per mission<input class="inp" data-shpm type="number" min="0" max="10000" step="1" value="${SH.perMission}" style="width:110px"></label></div>
      <div class="tblwrap" style="margin-top:8px"><table><thead><tr><th>On</th><th></th><th>Item</th><th>Gives</th><th>Price (coins)</th></tr></thead><tbody>${(SH.items || []).map(x => `<tr data-shi="${esc(x.id)}"><td><button class="switch" role="switch" data-shion aria-checked="${!!x.on}" aria-label="${esc(x.name)}"></button></td><td><img src="${CASH}/assets/shop/${esc(x.img)}.webp" alt="" width="32" height="32"></td><td><input class="inp sm" data-shn maxlength="30" value="${esc(x.name)}"></td><td>${x.kind === 'fs' ? `<input class="inp sm" data-shv type="number" min="1" max="500" step="1" value="${x.value}" style="width:70px"> free spins` : x.kind === 'bonus' ? `€<input class="inp sm" data-shv type="number" min="0.5" max="500" step="0.5" value="${x.value}" style="width:70px"> Bonus` : x.kind === 'chest' ? '5-20 free spins or a wheel spin' : x.kind === 'wheel' ? '1 wheel spin' : 'Avatar frame'}</td><td><input class="inp sm" data-shp type="number" min="1" max="1000000" step="1" value="${x.price}" style="width:100px"></td></tr>`).join('')}</tbody></table></div>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn btn-gold btn-sm" data-shsave>Save shop</button></div></div>`);
  $$('[data-shon],[data-shion]', more).forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
  $('[data-shsave]', more).onclick = e => save('shop', { on: $('[data-shon]', more).getAttribute('aria-checked') === 'true', perEuro: +$('[data-shpe]', more).value, perMission: +$('[data-shpm]', more).value, items: $$('[data-shi]', more).map(r => ({ id: r.dataset.shi, on: $('[data-shion]', r).getAttribute('aria-checked') === 'true', name: $('[data-shn]', r).value, value: $('[data-shv]', r) ? +$('[data-shv]', r).value : undefined, price: +$('[data-shp]', r).value })) }, e.currentTarget);
  // r36.50 Game of the month
  const G = s.gotm || { id: '', note: '' }, slots = (cache.catalog || []).length ? cache.catalog : Object.entries(s.games || {}).map(([id, g]) => ({ id, title: g.title || id }));
  more.insertAdjacentHTML('afterbegin', `<div class="card" style="margin-top:12px" data-gotmcard><h3 style="margin:0 0 6px">Game of the month</h3><div class="muted" style="margin-bottom:8px">A big card on the player's Home page with the slot you choose. None = no card.</div>
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="muted" style="font-size:12px">Slot<select class="inp" data-gotm style="min-width:220px"><option value="">None</option>${slots.map(g => `<option value="${esc(g.id)}" ${g.id === G.id ? 'selected' : ''}>${esc(g.title || g.id)}</option>`).join('')}</select></label>
      <label class="muted" style="font-size:12px;flex:1;min-width:200px">Short line (optional)<input class="inp" data-gotmn maxlength="120" value="${esc(G.note || '')}" placeholder="e.g. New this month: 100 lines of fire"></label>
      <button class="btn btn-gold btn-sm" data-gotmsave>Save</button></div></div>`);
  // r36.47 Home page sections: switch any bar or row off (the casino keeps working without it)
  const hid = new Set(s.home?.hidden || []), HS = cache.homeSections || [];
  more.insertAdjacentHTML('afterbegin', `<div class="card" style="margin-top:12px" data-hscard><h3 style="margin:0 0 6px">Home page sections</h3><div class="muted" style="margin-bottom:8px">Switch off any bar or row on the player's Home page. On = shown. Sections with no content (for example Your favorites for a new player) stay hidden anyway.</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px">${HS.map(([id, label]) => `<label class="row" style="gap:8px;border:0;padding:4px 0"><button type="button" class="switch" role="switch" data-hsw="${id}" aria-checked="${!hid.has(id)}" aria-label="${esc(label)}"></button><span>${esc(label)}</span></label>`).join('')}</div>
      <div class="row" style="justify-content:flex-end;margin-top:8px;gap:8px"><button class="btn btn-dark btn-sm" data-hsall>Show all</button><button class="btn btn-gold btn-sm" data-hssave>Save sections</button></div></div>`);
  // r36.42 seasonal theme
  const sea = s.season || 'none', CAS = CASINO.replace(/\/$/, '');
  more.insertAdjacentHTML('afterbegin', `<div class="card" style="margin-top:12px" data-seacard><h3 style="margin:0 0 6px">Seasonal theme</h3><div class="muted" style="margin-bottom:8px">Switch the whole casino into a Christmas or Easter look: backdrop, a garland under the top bar, light snow or petals and a greeting first in the home carousel. Games and tables stay as they are. Off = the casino as always.</div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px">${[['none', 'Off', ''], ['christmas', 'Christmas', '/assets/seasons/christmas/hero.webp'], ['easter', 'Easter', '/assets/seasons/easter/hero.webp'], ['newyear', 'New Year', '/assets/seasons/newyear/hero.webp']].map(([k, l, img]) => `<label class="card" style="padding:8px;cursor:pointer;margin:0;${k === sea ? 'border-color:#d9a441' : ''}"><input type="radio" name="season" value="${k}" ${k === sea ? 'checked' : ''}> <b>${l}</b>${img ? `<img src="${CAS}${img}" alt="" style="width:100%;border-radius:8px;margin-top:6px;aspect-ratio:16/9;object-fit:cover">` : '<div class="muted" style="font-size:12px;margin-top:6px">No theme</div>'}</label>`).join('')}</div>
      <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn btn-gold btn-sm" data-seasave>Save theme</button></div></div>`);
  c.appendChild(more);
  $('[data-gotmsave]', more).onclick = e => save('gotm', { id: $('[data-gotm]', more).value, note: $('[data-gotmn]', more).value }, e.currentTarget);
  $$('[data-hsw]', more).forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
  $('[data-hsall]', more).onclick = () => $$('[data-hsw]', more).forEach(b => b.setAttribute('aria-checked', 'true'));
  $('[data-hssave]', more).onclick = e => save('home', { hidden: $$('[data-hsw]', more).filter(b => b.getAttribute('aria-checked') !== 'true').map(b => b.dataset.hsw) }, e.currentTarget);
  $('[data-seasave]', more).onclick = e => save('season', ($('input[name=season]:checked', more) || {}).value || 'none', e.currentTarget);
  $('[data-dtsave]', more).onclick = async e => {
    const prizes = $$('[data-dtp]', more).map(i => +i.value || 0), tot = prizes.reduce((a, b) => a + b, 0);
    if (tot > 0 && !(await confirmBox('Daily Tournament prizes', `Up to €${tot.toFixed(2)} Bonus can be paid every day (places 1-3). Save these prizes?`, 'Save'))) return;
    save('dtour', { prizes }, e.currentTarget);
  };
  $$('[data-tkon],[data-calon]', more).forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
  $('[data-tksave]', more).onclick = e => save('ticker', { on: $('[data-tkon]', more).getAttribute('aria-checked') === 'true', min: +$('[data-tkmin]', more).value }, e.currentTarget);
  $('[data-calsave]', more).onclick = async e => {
    const days = $$('[data-cald]', more).map(i => +i.value || 0), on = $('[data-calon]', more).getAttribute('aria-checked') === 'true', tot = days.reduce((a, b) => a + b, 0);
    if (on && tot > 0 && !(await confirmBox('Gift calendar', `Players can get up to €${tot.toFixed(2)} Bonus each per 7 days. Switch the calendar on?`, 'Switch on'))) return;
    save('calendar', { on, days }, e.currentTarget);
  };
}
// r36.28 banners in the home carousel: picture from the gallery, texts, where it leads, dates, before or after the promotions
function bannersCard(c, s) {
  const art0 = cache.bannerArt || {}, links = cache.bannerLinks || [], list = JSON.parse(JSON.stringify(s.banners || []));
  const art = Object.fromEntries(Object.entries(art0).map(([k, v]) => [k, /^\//.test(v) ? CASINO.replace(/\/$/, '') + v : v]));   // r36.55 pictures live on the casino, not on the admin
  const LN = { '#/slots': 'Slots', '#/casino': 'Casino', '#/jackpots': 'Jackpots', '#/promotions': 'Promotions', '#/tournaments': 'Tournaments', '#/daily': 'Daily tournament', '#/missions': 'Missions', '#/wheel': 'Wheel', '#/table/live': 'Live tables' };
  const targets = [...links.map(l => [l, LN[l] || l]), ...catalog.map(g => ['#/game/' + g.id, 'Game: ' + (s.games[g.id]?.title || g.title)])];
  const card = document.createElement('div'); card.className = 'card'; card.style.marginTop = '12px';
  const row = (b, i) => `<div class="card" data-bi="${i}" style="margin:8px 0;padding:10px;background:#0006">
    <div class="row" style="gap:8px;align-items:flex-start;flex-wrap:wrap"><img src="${esc(art[b.img] || '')}" alt="" style="width:150px;aspect-ratio:16/9;object-fit:cover;border-radius:8px">
      <div style="flex:1;min-width:200px;display:grid;gap:6px">
        <div class="row" style="gap:8px"><button class="switch" role="switch" data-bon aria-checked="${!!b.on}" aria-label="Show this banner"></button><span>${b.on ? 'Shown' : 'Hidden'}</span><label class="row" style="gap:6px;margin-left:auto"><input type="checkbox" data-bfirst ${b.first ? 'checked' : ''}> before the promotions</label></div>
        <select class="inp" data-bimg>${Object.keys(art).map(k => `<option value="${k}" ${k === b.img ? 'selected' : ''}>Picture: ${k}</option>`).join('')}</select>
        <div class="row" style="gap:6px"><input class="inp" data-btitle maxlength="24" placeholder="Title" value="${esc(b.title || '')}"><input class="inp" data-bstrong maxlength="24" placeholder="Big text" value="${esc(b.strong || '')}"></div>
        <input class="inp" data-bline maxlength="40" placeholder="Small line" value="${esc(b.line || '')}">
        <div class="row" style="gap:6px"><input class="inp" data-bcta maxlength="18" placeholder="Button" value="${esc(b.cta || '')}"><select class="inp" data-blink>${(targets.some(t => t[0] === b.link) ? targets : [[b.link, b.link], ...targets]).map(([v, n]) => `<option value="${esc(v)}" ${v === b.link ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></div>
        <div class="row" style="gap:6px"><label class="muted" style="font-size:12px">From <input class="inp" type="date" data-bfrom value="${esc(b.from || '')}"></label><label class="muted" style="font-size:12px">To <input class="inp" type="date" data-bto value="${esc(b.to || '')}"></label><button class="btn btn-dark btn-sm" data-bdel style="margin-left:auto">Delete</button></div>
      </div></div></div>`;
  const read = () => $$('[data-bi]', card).map(r => ({ id: list[+r.dataset.bi]?.id, on: $('[data-bon]', r).getAttribute('aria-checked') === 'true', first: $('[data-bfirst]', r).checked, img: $('[data-bimg]', r).value, title: $('[data-btitle]', r).value, strong: $('[data-bstrong]', r).value, line: $('[data-bline]', r).value, cta: $('[data-bcta]', r).value, link: $('[data-blink]', r).value, from: $('[data-bfrom]', r).value, to: $('[data-bto]', r).value }));
  const paint = () => {
    card.innerHTML = `<h3 style="margin:0 0 6px">Banners on the home page</h3><div class="muted" style="margin-bottom:8px">Your own slides in the carousel at the top of the home page, with a picture from the gallery, short texts and a button that opens a game or a section. Empty dates = always. Up to 8.</div>
      <div data-blist>${list.map(row).join('') || '<div class="muted">No banners.</div>'}</div>
      <div class="row" style="justify-content:flex-end;gap:8px;margin-top:8px"><button class="btn btn-dark" data-badd ${list.length >= 8 ? 'disabled' : ''}>Add banner</button><button class="btn btn-gold" data-bsave>Save banners</button></div>`;
    $$('[data-bon]', card).forEach(b => b.onclick = () => { b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); b.nextElementSibling.textContent = b.getAttribute('aria-checked') === 'true' ? 'Shown' : 'Hidden'; });
    $$('[data-bimg]', card).forEach(sel => sel.onchange = () => { sel.closest('[data-bi]').querySelector('img').src = art[sel.value]; });
    $$('[data-bdel]', card).forEach(b => b.onclick = () => { const keep = read(); keep.splice(+b.closest('[data-bi]').dataset.bi, 1); list.splice(0, list.length, ...keep); paint(); });
    $('[data-badd]', card).onclick = () => { const keep = read(); list.splice(0, list.length, ...keep, { on: true, first: false, img: Object.keys(art)[0], title: 'NEW', strong: 'SLOTS', line: '', cta: 'PLAY NOW', link: '#/slots', from: '', to: '' }); paint(); };
    $('[data-bsave]', card).onclick = e => save('banners', read(), e.currentTarget).then(() => { cache.settings && (s.banners = cache.settings.banners); });
  };
  paint(); c.appendChild(card);
}
async function promos() {
  const c = shell(navName('promos'));
  const s = await loadSettings(true);
  const arts = ['seven', 'clover', 'bell', 'crown', 'diamond', 'star', 'dollar', 'cherry'], acts = ['welcome', 'missions', 'jackpots', 'wheel', 'slots'];
  const slide = (p, i) => `<div class="card" data-slide><div class="row"><h2 class="grow">Slide ${i + 1}</h2><label class="row">Shown <button class="switch" role="switch" data-en aria-checked="${p.enabled !== false}"></button></label><button class="btn btn-sm btn-dark" data-rm>Remove</button></div>
    <div class="form">${[['title', 'Big text', 20], ['strong', 'Second big line', 30], ['line', 'Sub line', 40], ['extra', 'Extra big (e.g. + 400)', 12], ['extraSub', 'Extra small (e.g. FREE SPINS)', 20], ['cta', 'Button text', 20]].map(([k, l, m]) => `<div><label class="lbl">${l}</label><input class="inp" data-k="${k}" maxlength="${m}" value="${esc(p[k] || '')}"></div>`).join('')}
    <div><label class="lbl">Button opens</label><select class="inp" data-k="action">${acts.map(a => `<option ${p.action === a ? 'selected' : ''}>${a}</option>`).join('')}</select></div>
    <div><label class="lbl">Picture</label><select class="inp" data-k="art">${arts.map(a => `<option ${p.art === a ? 'selected' : ''}>${a}</option>`).join('')}</select></div></div></div>`;
  const w = s.welcome;
  c.innerHTML = `<div class="grid2"><div class="card"><h2>Welcome &amp; sign-up</h2><div class="form">
      <div class="row" style="grid-column:1/-1"><label class="grow">Sign-up gift on <span class="muted">(play money for new accounts; off = new players start at €0)</span></label><button class="switch" role="switch" data-gift aria-checked="${w.signupOn !== false}"></button></div>
      <div><label class="lbl">Sign-up cash (€)</label><input class="inp" data-w="signupCash" type="number" min="0" value="${w.signupCash}"></div>
      <div><label class="lbl">Sign-up bonus (€)</label><input class="inp" data-w="signupBonus" type="number" min="0" value="${w.signupBonus}"></div>
      <div><label class="lbl">Welcome package bonus (€)</label><input class="inp" data-w="bonus" type="number" min="0" value="${w.bonus}"></div>
      <div><label class="lbl">Welcome free spins</label><input class="inp" data-w="freeSpins" type="number" min="0" value="${w.freeSpins}"></div>
      <div><label class="lbl">Free spin stake (€)</label><input class="inp" data-w="fsStake" type="number" min="0.2" step="0.1" value="${w.fsStake}"></div></div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-sw>Save</button></div></div>
    <div class="card"><h2>Session summary</h2><div class="muted" style="margin-bottom:10px">A pop-up with time played, rounds, staked, won and net result, shown while a player is in a game after the hours below (counted from when the page was opened). Never in the middle of a round.</div><div class="form">
      <div class="row" style="grid-column:1/-1"><label class="grow">Show the session summary</label><button class="switch" role="switch" data-ssum aria-checked="${s.sessionSummary?.on !== false}"></button></div>
      <div style="grid-column:1/-1"><label class="lbl">After how many hours of play (comma separated, e.g. 1, 3, 6, 12)</label><input class="inp" data-ssh value="${esc((s.sessionSummary?.hours || [1, 3, 6, 12]).join(', '))}"></div></div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-sss>Save</button></div></div>
    <div class="card"><h2>Announcement &amp; wallet</h2><label class="lbl">Banner text on every page (empty = hidden)</label><input class="inp" data-ann maxlength="200" value="${esc(s.announcement)}">
      <label class="lbl">Most a player can add at once (€)</label><input class="inp" data-mx type="number" min="1" value="${s.maxTopup}">
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-sa>Save</button></div></div></div>
    <div class="row" style="margin:18px 0 10px"><h2 class="grow" style="font-size:20px">HOME CAROUSEL</h2><button class="btn btn-dark btn-sm" data-add>+ Add slide</button><button class="btn btn-gold" data-ss>Save slides</button></div><div data-slides>${s.promos.map(slide).join('')}</div>`;
  const bind = () => { $$('[data-slide] [data-en]').forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true'))); $$('[data-rm]').forEach(b => b.onclick = () => b.closest('[data-slide]').remove()); };
  bind();
  $('[data-add]').onclick = () => { $('[data-slides]').insertAdjacentHTML('beforeend', slide({ title: 'NEW', strong: 'PROMOTION', line: '', cta: 'PLAY NOW', action: 'slots', art: 'seven', enabled: true }, $$('[data-slide]').length)); bind(); };
  $('[data-ss]').onclick = e => save('promos', $$('[data-slide]').map(el => ({ ...Object.fromEntries($$('[data-k]', el).map(i => [i.dataset.k, i.value])), enabled: $('[data-en]', el).getAttribute('aria-checked') === 'true' })), e.target);
  $('[data-gift]').onclick = e => e.currentTarget.setAttribute('aria-checked', String(e.currentTarget.getAttribute('aria-checked') !== 'true'));
  $('[data-sw]').onclick = e => save('welcome', { ...Object.fromEntries($$('[data-w]').map(i => [i.dataset.w, +i.value])), signupOn: $('[data-gift]').getAttribute('aria-checked') === 'true' }, e.target);
  $('[data-ssum]').onclick = e => e.currentTarget.setAttribute('aria-checked', String(e.currentTarget.getAttribute('aria-checked') !== 'true'));
  $('[data-sss]').onclick = e => save('sessionSummary', { on: $('[data-ssum]').getAttribute('aria-checked') === 'true', hours: $('[data-ssh]').value }, e.target);
  $('[data-sa]').onclick = async e => { await save('announcement', $('[data-ann]').value, e.target); await save('maxTopup', +$('[data-mx]').value, null); };
  // r36.46 promo codes and invite a friend (Bonus; amounts set by the owner)
  const pc = s.promoCodes || [], uses = cache.promoUses || {}, R = s.refer || { on: false, inviter: 0, friend: 0, rounds: 50, max: 10 };
  const box = document.createElement('div');
  const row = c => `<div class="card" data-pc style="margin:8px 0;padding:10px"><div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end">
      <button class="switch" role="switch" data-pon aria-checked="${!!c.on}" aria-label="Code on"></button>
      <label class="muted" style="font-size:12px">Code<input class="inp" data-p="code" value="${esc(c.code || '')}" style="width:130px;text-transform:uppercase" maxlength="20"></label>
      <label class="muted" style="font-size:12px">Bonus €<input class="inp" data-p="amount" type="number" min="0" max="1000" step="0.5" value="${c.amount || 0}" style="width:90px"></label>
      <label class="muted" style="font-size:12px">Free spins<input class="inp" data-p="spins" type="number" min="0" max="500" value="${c.spins || 0}" style="width:80px"></label>
      <label class="muted" style="font-size:12px">Max uses (0 = no cap)<input class="inp" data-p="uses" type="number" min="0" value="${c.uses || 0}" style="width:100px"></label>
      <label class="muted" style="font-size:12px">From<input class="inp" data-p="from" type="date" value="${c.from || ''}"></label>
      <label class="muted" style="font-size:12px">To<input class="inp" data-p="to" type="date" value="${c.to || ''}"></label>
      <span class="muted" style="font-size:12px">Used: ${int(uses[c.code] || 0)}</span><button class="btn btn-dark btn-sm" data-pdel>Delete</button></div></div>`;
  box.innerHTML = `<div class="card" style="margin-top:12px" data-pccard><h3 style="margin:0 0 6px">Promo codes</h3><div class="notice" style="margin-bottom:8px">A player types the code once in Wallet → Promo code and gets the Bonus and/or free spins. This is real Bonus money: choose the amounts and the number of uses with care.</div>
      <div data-pcl>${pc.map(row).join('')}</div><div class="row" style="gap:8px;margin-top:8px"><button class="btn btn-dark btn-sm" data-padd>+ Add code</button><button class="btn btn-gold btn-sm" data-psave style="margin-left:auto">Save codes</button></div></div>
    <div class="card" style="margin-top:12px" data-refcard><h3 style="margin:0 0 6px">Invite a friend</h3><div class="notice" style="margin-bottom:8px">Each player gets a personal invite link. When the friend has played the set number of paid rounds, both get Bonus. Off until you switch it on.</div>
      <div class="row" style="gap:8px;flex-wrap:wrap;align-items:flex-end"><button class="switch" role="switch" data-ron aria-checked="${!!R.on}" aria-label="Invite a friend on"></button>
      <label class="muted" style="font-size:12px">Inviter gets €<input class="inp" data-r="inviter" type="number" min="0" max="1000" step="0.5" value="${R.inviter}" style="width:90px"></label>
      <label class="muted" style="font-size:12px">Friend gets €<input class="inp" data-r="friend" type="number" min="0" max="1000" step="0.5" value="${R.friend}" style="width:90px"></label>
      <label class="muted" style="font-size:12px">After paid rounds<input class="inp" data-r="rounds" type="number" min="1" value="${R.rounds}" style="width:90px"></label>
      <label class="muted" style="font-size:12px">Max friends a month<input class="inp" data-r="max" type="number" min="1" value="${R.max}" style="width:90px"></label>
      <button class="btn btn-gold btn-sm" data-rsave style="margin-left:auto">Save</button></div></div>`;
  c.appendChild(box);
  const sw = el => el.onclick = () => el.setAttribute('aria-checked', String(el.getAttribute('aria-checked') !== 'true'));
  const wire = () => { $$('[data-pon]', box).forEach(sw); $$('[data-pdel]', box).forEach(b => b.onclick = () => b.closest('[data-pc]').remove()); };
  wire(); sw($('[data-ron]', box));
  $('[data-padd]', box).onclick = () => { $('[data-pcl]', box).insertAdjacentHTML('beforeend', row({ code: '', on: false, amount: 0, spins: 0, uses: 100 })); wire(); };
  $('[data-psave]', box).onclick = e => save('promoCodes', $$('[data-pc]', box).map(el => ({ ...Object.fromEntries($$('[data-p]', el).map(i => [i.dataset.p, i.type === 'number' ? +i.value : i.value])), on: $('[data-pon]', el).getAttribute('aria-checked') === 'true' })), e.currentTarget);
  $('[data-rsave]', box).onclick = async e => {
    const v = { ...Object.fromEntries($$('[data-r]', box).map(i => [i.dataset.r, +i.value || 0])), on: $('[data-ron]', box).getAttribute('aria-checked') === 'true' };
    if (v.on && (v.inviter > 0 || v.friend > 0) && !(await confirmBox('Invite a friend', `Each invited friend can cost up to €${(v.inviter + v.friend).toFixed(2)} Bonus (inviter + friend). Switch it on?`, 'Switch on'))) return;
    save('refer', v, e.currentTarget);
  };
}
async function wheel() {
  const c = shell(navName('wheel'));
  const s = await loadSettings(true), wl = s.wheel;
  const row = w => `<tr data-seg><td><select class="inp sm" data-k="kind">${[['fs', 'Free spins'], ['bonus', 'Bonus €'], ['jackpot', 'MINI jackpot']].map(([v, l]) => `<option value="${v}" ${w.kind === v ? 'selected' : ''}>${l}</option>`).join('')}</select></td><td><input class="inp sm" data-k="value" type="number" min="0" value="${w.value}" style="width:90px"></td><td><select class="inp sm" data-k="color">${['black', 'red', 'gold'].map(v => `<option ${w.color === v ? 'selected' : ''}>${v}</option>`).join('')}</select></td><td><input class="inp sm" data-k="weight" type="number" min="0" value="${w.weight}" style="width:80px"></td><td class="prob" data-p></td><td><button class="btn btn-sm btn-dark" data-rm>✕</button></td></tr>`;
  c.innerHTML = `<div class="card"><div class="row"><div><label class="lbl">Hours between free spins</label><input class="inp" data-cd type="number" min="1" max="168" value="${wl.cooldownHours}" style="width:120px"></div><div><label class="lbl">Extra spin after paid spins today (0 = off)</label><input class="inp" data-xa type="number" min="0" max="10000" value="${wl.extraAfter ?? 100}" style="width:120px"></div><p class="muted grow" style="margin:28px 0 0">Bonus prizes are multiplied by the player's VIP tier. Chance = weight ÷ total weight.</p></div>
    <div class="tblwrap" style="margin-top:10px"><table><thead><tr><th>Prize</th><th>Value</th><th>Colour</th><th>Weight</th><th>Chance</th><th></th></tr></thead><tbody data-rows>${wl.segments.map(row).join('')}</tbody></table></div>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-dark btn-sm" data-add>+ Segment</button><button class="btn btn-dark" data-reset>Reset</button><button class="btn btn-gold" data-save>Save wheel</button></div></div>`;
  const probs = () => { const rows = $$('[data-seg]'), tot = rows.reduce((t, r) => t + (+$('[data-k=weight]', r).value || 0), 0); rows.forEach(r => { $('[data-p]', r).textContent = tot ? ((+$('[data-k=weight]', r).value || 0) / tot * 100).toFixed(1) + '%' : '—'; }); };
  const bind = () => { $$('[data-rm]').forEach(b => b.onclick = () => { b.closest('tr').remove(); probs(); }); $$('[data-k=weight]').forEach(i => i.oninput = probs); probs(); };
  bind();
  $('[data-add]').onclick = () => { $('[data-rows]').insertAdjacentHTML('beforeend', row({ kind: 'fs', value: 10, color: 'black', weight: 10 })); bind(); };
  $('[data-save]').onclick = e => save('wheel', { cooldownHours: +$('[data-cd]').value, extraAfter: +$('[data-xa]').value, segments: $$('[data-seg]').map((r, i) => { const o = Object.fromEntries($$('[data-k]', r).map(x => [x.dataset.k, x.type === 'number' ? +x.value : x.value])); return { id: 'seg' + i, ...o, label: o.kind === 'jackpot' ? 'JACKPOT' : o.kind === 'bonus' ? '€' + o.value : String(o.value), sub: o.kind === 'jackpot' ? 'MINI' : o.kind === 'bonus' ? 'BONUS' : 'FREE SPINS' }; }) }, e.target);
  $('[data-reset]').onclick = async e => { if (await confirmBox('Reset wheel', 'Put the default prizes back?', 'Reset')) busy(e.target, async () => { await api('resetSection', { section: 'wheel' }); toast('Wheel reset.'); wheel(); }); };
}
async function missions() {
  const c = shell(navName('missions'));
  const s = await loadSettings(true);
  c.innerHTML = `<div class="card"><div class="tblwrap"><table><thead><tr><th>On</th><th>Title</th><th>Description</th><th>Goal</th><th>Hours</th><th>Reward</th></tr></thead><tbody>
    ${s.missions.map(m => `<tr data-m="${m.id}"><td><button class="switch" role="switch" data-en aria-checked="${m.enabled !== false}"></button></td><td><input class="inp sm" data-k="title" value="${esc(m.title)}" maxlength="40"><div class="muted" style="font-size:11px">${m.on ? LR('tables / instant games', 'mese / jocuri instant') : m.type}${m.game ? ' · ' + esc(gameTitle(m.game)) : ''}</div></td><td><input class="inp sm" data-k="text" value="${esc(m.text)}" maxlength="120"></td><td><input class="inp sm" type="number" data-k="goal" value="${m.goal}" style="width:80px"></td><td><input class="inp sm" type="number" data-k="hours" value="${m.hours}" style="width:80px"></td><td class="row" style="flex-wrap:nowrap"><select class="inp sm" data-rk><option value="fs" ${m.reward.kind === 'fs' ? 'selected' : ''}>Free spins</option><option value="bonus" ${m.reward.kind === 'bonus' ? 'selected' : ''}>Bonus €</option></select><input class="inp sm" type="number" data-rv value="${m.reward.value}" style="width:80px"></td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-save>Save missions</button></div></div>`;
  $$('[data-en]').forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
  $('[data-save]').onclick = e => save('missions', $$('[data-m]').map(r => ({ id: r.dataset.m, enabled: $('[data-en]', r).getAttribute('aria-checked') === 'true', ...Object.fromEntries($$('[data-k]', r).map(x => [x.dataset.k, x.type === 'number' ? +x.value : x.value])), reward: { kind: $('[data-rk]', r).value, value: +$('[data-rv]', r).value } })), e.target);
}
async function jackpots() {
  const c = shell(navName('jackpots'));
  const s = await loadSettings(true), p = cache.pools, T = ['grand', 'major', 'minor', 'mini'];
  c.innerHTML = `<div class="card"><div class="row"><div><label class="lbl">Drop rate (1 = normal, 0 = jackpots off, 2 = twice as often)</label><input class="inp" data-rate type="number" min="0" max="10" step="0.1" value="${s.jackpotRate}" style="width:140px"></div><span class="grow"></span><button class="btn btn-gold" data-sr style="margin-top:22px">Save rate</button></div></div>
  ${Object.entries(s.jackpots).map(([k, j]) => `<div class="card" data-j="${k}"><div class="row"><input class="inp grow" data-name value="${esc(j.name)}" maxlength="40" style="max-width:340px"><label class="row">Active <button class="switch" role="switch" data-en aria-checked="${j.enabled !== false}"></button></label></div>
    <table style="margin-top:10px"><thead><tr><th>Tier</th><th>Starting value (seed)</th><th>Current meter</th><th></th></tr></thead><tbody>${T.map(t => `<tr><td><b>${t.toUpperCase()}</b></td><td><input class="inp sm" type="number" min="1" data-seed="${t}" value="${j.seed[t]}" style="width:140px"></td><td><input class="inp sm" type="number" min="0" step="0.01" data-cur="${t}" value="${p[k]?.[t] ?? j.seed[t]}" style="width:140px"></td><td><button class="btn btn-sm btn-dark" data-setp="${t}">Set meter</button> <button class="btn btn-sm btn-dark" data-rst="${t}" title="Back to the starting value">Reset</button></td></tr>`).join('')}</tbody></table>
    <div class="row" style="justify-content:flex-end;margin-top:8px"><button class="btn btn-sm btn-red" data-rstall>Reset all 4 meters of ${esc(j.name)}</button></div>
    <div class="must" style="margin-top:12px;padding-top:12px;border-top:1px solid #ffffff14"><label class="row"><button class="switch" role="switch" data-mu-on aria-checked="${!!j.must?.on}"></button><b>${LR('Falls every day by a set hour', 'Cade sigur în fiecare zi până la o oră')}</b></label>
      <p class="muted" style="margin:6px 0;font-size:13px">${LR('The meter below surely falls once a day by this hour (Bucharest time): if nobody has won it, the first spin after the hour does. Players see the hour next to the meter. Every day this costs the value of that meter, so check its starting value first.', 'Contorul ales cade sigur o dată pe zi până la ora asta (ora României): dacă nu l-a câștigat nimeni, îl ia prima rotire de după oră. Jucătorii văd ora lângă contor. Te costă zilnic valoarea contorului, așa că verifică întâi valoarea lui de pornire.')}</p>
      <div class="row"><select class="inp" data-mu-tier style="max-width:120px">${['mini', 'minor'].map(t => `<option value="${t}" ${(j.must?.tier || 'mini') === t ? 'selected' : ''}>${t.toUpperCase()}</option>`).join('')}</select><select class="inp" data-mu-hour style="max-width:120px">${Array.from({ length: 23 }, (_, i) => i + 1).map(h => `<option value="${h}" ${(j.must?.hour ?? 21) === h ? 'selected' : ''}>${String(h).padStart(2, '0')}:00</option>`).join('')}</select><label class="row">${LR('Smallest stake €', 'Miza minimă €')} <input class="inp" data-mu-min type="number" min="0" max="100" step="0.1" value="${j.must?.min ?? 0.2}" style="max-width:90px"></label></div></div></div>`).join('')}
  <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-save>Save names, seeds and status</button></div>
  <div class="card" style="margin-top:16px" data-jpg><div class="row"><h2 class="grow">Slots in each jackpot</h2><input class="inp" data-jpq placeholder="Search a slot" style="max-width:220px"></div>
    <p class="muted">Each slot feeds one jackpot: its paid spins grow that jackpot's meters and can drop it. "None" = the slot has no jackpot. A slot moved to the other jackpot starts feeding it from its next spin; the meters themselves do not move.</p>
    <div class="row" style="gap:8px;margin:8px 0">${Object.entries(s.jackpots).map(([k, j]) => `<span class="badge">${esc(j.name)}: <b data-jpc="${k}">0</b></span>`).join('')}<span class="badge">None: <b data-jpc="none">0</b></span><span class="grow"></span>
      ${Object.entries(s.jackpots).map(([k, j]) => `<button class="btn btn-sm btn-dark" data-jpall="${k}">All to ${esc(j.name)}</button>`).join('')}</div>
    <div class="tblwrap"><table><thead><tr><th>Slot</th>${Object.values(s.jackpots).map(j => `<th>${esc(j.name)}</th>`).join('')}<th>None</th></tr></thead><tbody>
    ${((catalog || []).length ? catalog : Object.entries(s.games || {}).map(([id, g]) => ({ id, title: g.title || id }))).map(g => { const cur = s.games[g.id]?.jackpot || 'vegas'; return `<tr data-jpgid="${g.id}" data-t="${esc((g.title || g.id).toLowerCase())}"><td>${esc(s.games[g.id]?.title || g.title || g.id)}</td>${[...Object.keys(s.jackpots), 'none'].map(k => `<td><input type="radio" name="jp-${g.id}" value="${k}" ${cur === k ? 'checked' : ''} aria-label="${esc(g.title || g.id)}: ${k}"></td>`).join('')}</tr>`; }).join('')}</tbody></table></div>
    <div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-gold" data-jpsave>Save slots</button></div></div>`;
  const jpCount = () => { const n = {}; $$('[data-jpgid]').forEach(r => { const v = $('input:checked', r)?.value; n[v] = (n[v] || 0) + 1; }); $$('[data-jpc]').forEach(b => { b.textContent = n[b.dataset.jpc] || 0; }); };
  jpCount(); $('[data-jpg]').addEventListener('change', jpCount);
  $('[data-jpq]').oninput = e => { const q = e.target.value.trim().toLowerCase(); $$('[data-jpgid]').forEach(r => { r.hidden = q && !r.dataset.t.includes(q); }); };
  $$('[data-jpall]').forEach(b => b.onclick = () => { $$('[data-jpgid]').forEach(r => { if (!r.hidden) $(`input[value="${b.dataset.jpall}"]`, r).checked = true; }); jpCount(); });
  $('[data-jpsave]').onclick = e => busy(e.target, async () => { const map = Object.fromEntries($$('[data-jpgid]').map(r => [r.dataset.jpgid, $('input:checked', r).value])); const r = await api('setJpGames', { map }); cache.settings = r.settings; toast('Slots saved. They feed their jackpot from the next spin.'); });
  const reset = (el, tier, btn) => { const name = $('[data-name]', el).value; if (!confirm(tier ? `Reset ${tier.toUpperCase()} of ${name} to its starting value?` : `Reset all 4 meters of ${name} to their starting values?`)) return; busy(btn, async () => { const r = await api('resetPool', { group: el.dataset.j, tier }); cache.pools = r.pools; for (const t of T) { const i = $(`[data-cur=${t}]`, el); if (i) i.value = r.pools[el.dataset.j][t]; } toast('Jackpot reset.'); }); };
  $$('[data-rst]').forEach(b => b.onclick = e => reset(b.closest('[data-j]'), b.dataset.rst, e.target));
  $$('[data-rstall]').forEach(b => b.onclick = e => reset(b.closest('[data-j]'), '', e.target));
  $$('[data-en]').forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
  $('[data-sr]').onclick = e => save('jackpotRate', +$('[data-rate]').value, e.target);
  $$('[data-mu-on]').forEach(x => x.onclick = () => x.setAttribute('aria-checked', String(x.getAttribute('aria-checked') !== 'true')));
  $('[data-save]').onclick = e => save('jackpots', Object.fromEntries($$('[data-j]').map(el => [el.dataset.j, { name: $('[data-name]', el).value, enabled: $('[data-en]', el).getAttribute('aria-checked') === 'true', seed: Object.fromEntries(T.map(t => [t, +$(`[data-seed=${t}]`, el).value])), must: { on: $('[data-mu-on]', el).getAttribute('aria-checked') === 'true', tier: $('[data-mu-tier]', el).value, hour: +$('[data-mu-hour]', el).value, min: +$('[data-mu-min]', el).value } }])), e.target);
  $$('[data-setp]').forEach(b => b.onclick = e => { const el = b.closest('[data-j]'), t = b.dataset.setp; busy(e.target, async () => { const r = await api('setPool', { group: el.dataset.j, tier: t, value: +$(`[data-cur=${t}]`, el).value }); cache.pools = r.pools; toast('Meter updated.'); }); });
}
async function vip() {
  const c = shell(navName('vip'));
  const s = await loadSettings(true);
  c.innerHTML = `<div class="card"><p class="muted">Players get 1 VIP point per €1 staked in Real mode. The multiplier boosts bonus prizes on the Champion Wheel.</p><table><thead><tr><th>Tier</th><th>Name</th><th>Points needed</th><th>Wheel multiplier</th></tr></thead><tbody>${s.vip.map((v, i) => `<tr data-v><td>${i + 1}</td><td><input class="inp sm" data-k="name" value="${esc(v.name)}" maxlength="20"></td><td><input class="inp sm" type="number" data-k="at" value="${v.at}" ${i === 0 ? 'disabled' : ''}></td><td><input class="inp sm" type="number" data-k="mult" value="${v.mult}"></td></tr>`).join('')}</tbody></table>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-save>Save tiers</button></div></div>`;
  $('[data-save]').onclick = e => save('vip', $$('[data-v]').map(r => Object.fromEntries($$('[data-k]', r).map(x => [x.dataset.k, x.type === 'number' ? +x.value : x.value]))), e.target);
}
async function messages() {
  const c = shell(navName('messages'));
  c.innerHTML = `${can('admin') ? `<div class="card"><h2>Push notification</h2><p class="muted">Sent to phones and browsers that turned on Vegas Games notifications. Use it for promotions, bonuses and news.</p><p class="muted" data-pstat>Loading devices…</p>
    <div class="grid2"><label class="lbl">Title<input class="inp" data-pt maxlength="60" placeholder="Weekend bonus is live"></label><label class="lbl">Opens<select class="inp" data-pu><option value="/#/">Home</option><option value="/#/wheel">Champion Wheel</option><option value="/#/missions">Missions</option><option value="/#/jackpots">Jackpots</option><option value="/#/wallet">Wallet</option><option value="/#/slots">Slots</option></select></label></div>
    <label class="lbl">Message<textarea class="inp" rows="2" data-pb maxlength="180" placeholder="Claim 50 free spins on Royal Crown 40 until Sunday."></textarea></label>
    <div class="row" style="justify-content:flex-end;margin-top:10px;gap:10px"><select class="inp" data-pa style="max-width:220px"><option value="all">Every device</option><option value="players">Signed-in players only</option></select><button class="btn btn-gold" data-ps>Send notification</button></div></div>` : ''}
  <div class="card"><h2>Message one player</h2><div class="row"><input class="inp" data-u placeholder="Username" style="max-width:220px"><input class="inp grow" data-t1 maxlength="500" placeholder="Message"><label class="chk"><input type="checkbox" data-p1 checked> Also as notification</label><button class="btn btn-gold" data-s1>Send</button></div></div>
  ${can('admin') ? `<div class="card"><h2>Message every player</h2><p class="muted">Goes to every player's inbox. Use it for news and maintenance notices.</p><textarea class="inp" rows="3" data-t2 maxlength="500"></textarea><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-red" data-s2>Send to all</button></div></div>` : ''}`;
  $('[data-s1]').onclick = e => busy(e.target, async () => { await api('message', { id: $('[data-u]').value, text: $('[data-t1]').value, push: $('[data-p1]').checked }); toast('Message sent.'); $('[data-t1]').value = ''; });
  if ($('[data-pstat]')) api('pushStats').then(r => { $('[data-pstat]').textContent = r.ready ? `${r.total} devices subscribed (${r.players} signed in).` : 'Notifications are not configured on the server yet.'; }).catch(e => { $('[data-pstat]').textContent = e.message; });
  $('[data-ps]')?.addEventListener('click', async e => { if (await confirmBox('Send notification', `Send "${$('[data-pt]').value}" to ${$('[data-pa]').value === 'players' ? 'signed-in players' : 'every subscribed device'}?`, 'Send')) busy(e.target, async () => { const r = await api('broadcast', { title: $('[data-pt]').value, body: $('[data-pb]').value, url: $('[data-pu]').value, audience: $('[data-pa]').value }); toast(`Delivered to ${r.sent} of ${r.total} devices.`); }); });
  $('[data-s2]')?.addEventListener('click', async e => { if (await confirmBox('Send to all', 'Send this message to every player?', 'Send')) busy(e.target, async () => { const r = await api('message', { all: true, text: $('[data-t2]').value, push: true }); toast(`Sent to ${r.sent} players.`); $('[data-t2]').value = ''; }); });
}
async function audit() {
  const c = shell(navName('audit'));
  const j = await api('audit', {});
  c.innerHTML = `<div class="card">${auditTable(j.rows)}</div>`;
}
async function admins() {
  const c = shell(navName('admins')), RX = await X2();
  const j = await api('admins');
  c.innerHTML = `<div class="card"><h2>Staff accounts</h2><div class="tblwrap"><table><thead><tr><th>Username</th><th>Role</th><th>Status</th><th>Last login</th><th>Created</th><th></th></tr></thead><tbody>${j.rows.map(a => `<tr><td><b>${esc(a.username)}</b>${a.mustChange ? ' <span class="badge b-dim">must set password</span>' : ''}</td><td><span class="badge b-gold">${a.role.toUpperCase()}</span><br><small class="muted">${esc(RX.rightsText(a, LR))}</small></td><td>${a.disabled ? '<span class="badge b-bad">DISABLED</span>' : '<span class="badge b-ok">ACTIVE</span>'}${a.code2 ? ` <span class="badge b-gold">${LR('PHONE CODE', 'COD TELEFON')}</span>` : ''}</td><td>${when(a.lastLogin)}</td><td>${when(a.created)}</td><td><button class="btn btn-sm btn-dark" data-edit="${esc(a.username)}">Edit</button></td></tr>`).join('')}</tbody></table></div>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-new>+ New admin</button></div></div>
  <div class="card"><h2>Roles</h2><table><tbody><tr><td><b>Support</b></td><td class="muted">Dashboard, players (view), notes, messages to one player, activity, reports.</td></tr><tr><td><b>Admin</b></td><td class="muted">Everything in Support, plus balances, blocks, password resets, games, promotions, wheel, missions, jackpots, VIP, messages to all, audit log.</td></tr><tr><td><b>Owner</b></td><td class="muted">Everything, plus staff accounts, maintenance mode and deleting players.</td></tr></tbody></table></div>`;
  const form = a => modal(a ? 'Edit ' + a.username : 'New admin', `
    <label class="lbl">Username</label><input class="inp" data-u value="${esc(a?.username || '')}" ${a ? 'disabled' : ''} maxlength="20">
    <label class="lbl">Role</label><select class="inp" data-r>${['support', 'admin', 'owner'].map(r => `<option ${a?.role === r ? 'selected' : ''}>${r}</option>`).join('')}</select>
    ${RX.rightsHtml(a, LR)}
    <label class="lbl">${a ? 'New temporary password (optional)' : 'Temporary password'}</label><input class="inp" data-p type="text" autocomplete="off" placeholder="8+ chars, 1 number, 1 uppercase">
    ${a ? `<label class="row" style="margin-top:10px"><input type="checkbox" data-d ${a.disabled ? 'checked' : ''}> Disabled (can't sign in)</label>${a.code2 && a.username !== me.username ? `<label class="row" style="margin-top:10px"><input type="checkbox" data-c2off> ${LR('Remove the phone code (lost phone)', 'Scoate codul din telefon (telefon pierdut)')}</label>` : ''}` : ''}
    <p class="muted" style="font-size:12px">They must choose their own password at first sign-in.</p>
    <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-s>Save</button></div>`, (b, close) => { const allow = RX.rightsWire(b, { $, $$ });
    $('[data-s]', b).onclick = e => busy(e.target, async () => { await api('saveAdmin', { allow: allow(), username: $('[data-u]', b).value, role: $('[data-r]', b).value, password: $('[data-p]', b).value || undefined, disabled: $('[data-d]', b)?.checked || false, code2Off: $('[data-c2off]', b)?.checked || undefined }); toast('Saved.'); close(); admins(); });
  });
  $('[data-new]').onclick = () => form(null);
  $$('[data-edit]').forEach(b => b.onclick = () => form(j.rows.find(a => a.username === b.dataset.edit)));
}
async function settings() {
  const c = shell(navName('settings'));
  const s = can('admin') ? await loadSettings(true) : null;
  c.innerHTML = `<div class="card"><h2 class="h-ic"><img src="img/btn/language.webp" alt="">${t('lang.title')}</h2><p class="muted">${t('lang.intro')}</p>
    <div class="langs" role="radiogroup" aria-label="${t('lang.title')}">${LANGS.map(([id, name]) => `<button class="btn btn-dark" role="radio" aria-checked="${id === lang()}" data-lang="${id}" lang="${id}">${name}</button>`).join('')}</div><p class="muted" style="font-size:12px;margin-bottom:0">${t('lang.partial')}</p></div>
  ${can('owner') ? '<div class="card" data-maint></div>' : ''}
  <div class="card" data-devcard><h2>Notifications on this phone</h2><p class="muted">Loading…</p></div>
  <div class="card" data-c2card><h2>${LR('Code from your phone', 'Cod din telefon')}</h2></div>
  <div class="card" data-sescard><h2>${LR('Signed-in devices', 'Dispozitive conectate')}</h2><p class="muted">Loading…</p></div>
  <div class="card"><h2>My password</h2><div class="form"><div><label class="lbl">Current password</label><input class="inp" type="password" data-c autocomplete="current-password"></div><div><label class="lbl">New password</label><input class="inp" type="password" data-n autocomplete="new-password"></div></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-sp>Change password</button></div></div>
  <div class="card"><h2>About this panel</h2><p class="muted">Casino: <a href="${CASINO}" target="_blank" rel="noopener">${CASINO}</a>. Balances are EUR. Every staff action is written to the audit log. Admin sessions end after 12 hours.</p></div>`;
  $$('[data-lang]').forEach(b => b.onclick = () => busy(b, async () => { const l = b.dataset.lang; localStorage.setItem('vga-lang', l); await api('prefs', { lang: l }); toast(t('lang.saved')); render(); }));
  if (can('owner')) X2().then(m => m.maintCard($('[data-maint]', c), s.maintenance, HX())).catch(() => {});
  $('[data-sp]').onclick = e => busy(e.target, async () => { await api('password', { current: $('[data-c]').value, next: $('[data-n]').value }); toast('Password changed.'); $('[data-c]').value = $('[data-n]').value = ''; });
  deviceCard($('[data-devcard]')); code2Card($('[data-c2card]')); sessionCard($('[data-sescard]'));
}
// ---- r36.93: devices signed in with this staff account ----
async function sessionCard(box, j) {
  try { j ||= await api('mySessions'); } catch (e) { box.innerHTML = `<h2>${LR('Signed-in devices', 'Dispozitive conectate')}</h2><p class="muted">${esc(e.message)}</p>`; return; }
  if (!box.isConnected) return;
  box.innerHTML = `<h2>${LR('Signed-in devices', 'Dispozitive conectate')}</h2><p class="muted">${LR('A new device raises an alert. If you do not know one, sign it out and change your password.', 'Un dispozitiv nou trimite o alertă. Dacă nu recunoști unul, deconectează-l și schimbă-ți parola.')}</p>
    ${j.rows.map(r => `<div class="row" data-ses style="padding:8px 0;border-top:1px solid #ffffff14"><span class="grow"><b>${esc(r.dev)}</b> ${r.current ? `<span class="badge b-ok">${LR('THIS DEVICE', 'ACEST DISPOZITIV')}</span>` : ''}<br><small class="muted">${r.at ? when(r.at) : ''}</small></span>${r.current ? '' : `<button class="btn btn-sm btn-dark" data-end="${esc(r.id)}">${LR('Sign out', 'Deconectează')}</button>`}</div>`).join('')}
    ${j.rows.length > 1 ? `<button class="btn btn-red btn-block" style="margin-top:10px" data-end="others">${LR('Sign out all other devices', 'Deconectează toate celelalte')}</button>` : ''}`;
  $$('[data-end]', box).forEach(b => b.onclick = () => busy(b, async () => { sessionCard(box, await api('endMySession', { id: b.dataset.end })); toast(LR('Signed out.', 'Deconectat.')); }));
}
// ---- r36.93: a code from an authenticator app at sign-in ----
function code2Card(box) {
  const on = me.code2;
  box.innerHTML = `<h2>${LR('Code from your phone', 'Cod din telefon')} <span class="badge ${on ? 'b-ok' : 'b-dim'}">${on ? LR('ON', 'PORNIT') : LR('OFF', 'OPRIT')}</span></h2>
    <p class="muted">${on ? LR('Signing in needs your password and a code from your authenticator app.', 'La intrare ai nevoie de parolă și de un cod din aplicația de coduri.') : LR('With this on, a stolen password alone is not enough to get in. You need any authenticator app on your phone.', 'Când e pornit, o parolă furată nu mai ajunge pentru a intra. Ai nevoie de orice aplicație de tip authenticator pe telefon.')}</p>
    <div class="row" style="justify-content:flex-end"><button class="btn ${on ? 'btn-dark' : 'btn-gold'}" data-c2go>${on ? LR('Turn off', 'Oprește') : LR('Turn on', 'Pornește')}</button></div>`;
  $('[data-c2go]', box).onclick = () => on ? code2Off(box) : code2On(box);
}
function code2Off(box) {
  modal(LR('Turn off the phone code', 'Oprește codul din telefon'), `<label class="lbl">${LR('Password', 'Parola')}</label><input class="inp" type="password" data-pw autocomplete="current-password"><label class="lbl">${LR('Code from your phone or a recovery code', 'Codul din telefon sau un cod de rezervă')}</label><input class="inp" data-cd autocomplete="one-time-code" maxlength="12"><button class="btn btn-red btn-block" style="margin-top:12px" data-ok>${LR('Turn off', 'Oprește')}</button>`, (b, close) => {
    $('[data-ok]', b).onclick = e => busy(e.target, async () => { await api('code2Off', { password: $('[data-pw]', b).value, code: $('[data-cd]', b).value }); close(); code2Card(box); toast(LR('The phone code is off.', 'Codul din telefon e oprit.')); });
  });
}
function code2On(box) {
  modal(LR('Turn on the phone code', 'Pornește codul din telefon'), `<label class="lbl">${LR('Your password', 'Parola ta')}</label><input class="inp" type="password" data-pw autocomplete="current-password"><button class="btn btn-gold btn-block" style="margin-top:12px" data-ok>${LR('Continue', 'Continuă')}</button>`, (b, close) => {
    $('[data-ok]', b).onclick = e => busy(e.target, async () => {
      const j = await api('code2Start', { password: $('[data-pw]', b).value }), { default: qrcode } = await import('./qrcode.js'), q = qrcode(0, 'M'); q.addData(j.uri); q.make();
      b.innerHTML = `<p>${LR('1. Add the account to your authenticator app.', '1. Adaugă contul în aplicația de coduri.')}</p><p><a class="btn btn-gold btn-block" data-open href="${esc(j.uri)}">${LR('Open in the app on this phone', 'Deschide în aplicația de pe acest telefon')}</a></p>
        <div style="background:#fff;border-radius:10px;padding:8px;width:210px;max-width:70%;margin:10px auto" data-qr>${q.createSvgTag({ scalable: true, margin: 2 })}</div>
        <p class="muted" style="font-size:12px;text-align:center">${LR('Or type this key by hand:', 'Sau scrie manual cheia:')}<br><code data-key style="word-break:break-all;user-select:all;font-size:14px">${esc(j.secret.replace(/(.{4})/g, '$1 ').trim())}</code></p>
        <label class="lbl">${LR('2. Type the 6-digit code the app shows', '2. Scrie codul de 6 cifre din aplicație')}</label><input class="inp" data-cd inputmode="numeric" maxlength="7" autocomplete="one-time-code"><button class="btn btn-gold btn-block" style="margin-top:12px" data-ok2>${LR('Confirm', 'Confirmă')}</button>`;
      $('[data-ok2]', b).onclick = e2 => busy(e2.target, async () => {
        const r = await api('code2On', { code: $('[data-cd]', b).value });
        b.innerHTML = `<p><b>${LR('The phone code is on. Save these 10 recovery codes now.', 'Codul din telefon e pornit. Salvează acum aceste 10 coduri de rezervă.')}</b></p><p class="muted">${LR('Each one works once, if you lose your phone. They are not shown again.', 'Fiecare merge o singură dată, dacă pierzi telefonul. Nu mai apar a doua oară.')}</p><pre data-codes style="font-size:16px;line-height:1.7;text-align:center;user-select:all">${r.codes.join('\n')}</pre><button class="btn btn-dark btn-block" data-cp>${LR('Copy', 'Copiază')}</button><button class="btn btn-gold btn-block" style="margin-top:8px" data-done>${LR('I saved them', 'Le-am salvat')}</button>`;
        $('[data-cp]', b).onclick = () => navigator.clipboard?.writeText(r.codes.join('\n')).then(() => toast(LR('Copied.', 'Copiat.')), () => {}); $('[data-done]', b).onclick = close; code2Card(box); sessionCard($('[data-sescard]'));
      });
    });
  });
}


// ---------------- cashier: deposits to check · withdrawals to approve · approved to pay · history ----------------
const DSTATES = ['review', 'clarify', 'awaiting', 'approved', 'rejected', 'cancelled', 'pending', 'paid'];
const sKey = d => d.kind === 'wd' && d.status === 'approved' ? 's.approvedWd' : 's.' + d.status;
const dState = d => `<span class="dstate ds-${d.kind === 'wd' && d.status === 'approved' ? 'review' : d.status}">${t(sKey(d))}</span>`;
const itemLink = d => `#/cashier/${d.kind === 'wd' ? 'wd' : 'dep'}/${encodeURIComponent(d.id)}`;
const depTable = (rows, showUser = true) => rows.length ? `<div class="tblwrap"><table><thead><tr><th></th><th>${t('dep.col.ref')}</th>${showUser ? `<th>${t('dep.col.player')}</th>` : ''}<th>${t('dep.col.method')} / ${t('cx.dest')}</th><th>${t('dep.col.status')}</th><th>${t('dep.col.created')}</th><th class="r">${t('dep.col.amount')}</th></tr></thead><tbody>
  ${rows.map(d => `<tr class="link" data-go="${itemLink(d)}"><td><span class="cxic ${d.kind}" title="${t(d.kind === 'wd' ? 'cx.wd' : 'cx.dep')}">${d.kind === 'wd' ? '↑' : '↓'}</span></td><td><a href="${itemLink(d)}"><b class="num">${esc(d.id)}</b></a></td>${showUser ? `<td><a href="#/players/${encodeURIComponent(d.username)}">${esc(d.username)}</a></td>` : ''}<td>${d.kind === 'wd' ? `<span class="num">${esc(d.dest?.iban || '')}</span>` : t('m.' + d.method)}${d.terms?.test ? ' <span class="badge b-red">TEST</span>' : ''}</td><td>${dState(d)}</td><td>${when(d.created)}</td><td class="r num"><b>${eur(d.cents / 100)}</b>${d.kind === 'wd' && d.feeCents ? `<div class="muted">${t('cx.net')}: ${eur(d.netCents / 100)}</div>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${t('cx.nothing')}</div>`;
const CXL = [['deposits', 'cx.deposits', '↓'], ['withdrawals', 'cx.withdrawals', '↑'], ['topay', 'cx.topay', '€'], ['history', 'cx.history', '🕘']];
let cq = { q: '', type: '', status: '', period: '' };
async function cashierPage(list) {
  list = CXL.some(x => x[0] === list) ? list : 'deposits';
  const c = shell(navName('cashier'));
  c.innerHTML = `<p class="muted" style="margin:0 0 12px">${t('cx.intro')}</p>
    <div class="cxtiles" role="tablist">${CXL.map(([k, l, ic]) => `<a role="tab" href="#/cashier/${k}" aria-selected="${k === list}" class="cxtile"><span class="ic" aria-hidden="true">${ic}</span><span>${t(l)}</span><b class="num" data-cxn="${k}">…</b></a>`).join('')}</div>
    <div class="card">${list === 'history' ? `<div class="cxf"><input class="inp" type="search" data-cq placeholder="${esc(t('dep.search'))}" value="${esc(cq.q)}" aria-label="${esc(t('dep.search'))}">
      <select class="inp" data-cf="type" aria-label="${t('cx.type')}"><option value="">${t('cx.type')}</option><option value="dep">${t('cx.dep')}</option><option value="wd">${t('cx.wd')}</option></select>
      <select class="inp" data-cf="status" aria-label="${t('cx.state')}"><option value="">${t('cx.state')}</option>${DSTATES.map(x => `<option value="${x}">${t('s.' + x)}</option>`).join('')}</select>
      <select class="inp" data-cf="period" aria-label="${t('cx.period')}"><option value="">${t('cx.period')}</option>${['7d', '30d', '90d'].map(x => `<option value="${x}">${t('cx.' + x)}</option>`).join('')}</select></div>` : ''}
      <div class="row" style="justify-content:space-between;margin-bottom:8px"><h2 style="margin:0">${t(CXL.find(x => x[0] === list)[1])} <span class="muted" data-cxtotal></span></h2><span class="muted">${list === 'history' ? t('cx.newest') : t('cx.oldest')}</span></div>
      <div data-dlist><div class="empty">…</div></div></div>
    ${can('admin') ? `<div class="card" data-cfg><h2>${t('dep.settings')}</h2><div class="empty">…</div></div>` : ''}`;
  $$('[data-cf]').forEach(sel => { sel.value = cq[sel.dataset.cf]; sel.onchange = () => { cq[sel.dataset.cf] = sel.value; load().catch(e => toast(e.message, 'red')); }; });
  const load = async () => {
    const j = await api('deposits', { list, ...(list === 'history' ? cq : {}) });
    $('[data-dlist]').innerHTML = depTable(j.rows); $('[data-cxtotal]').textContent = `(${j.rows.length})`;
    const n = { deposits: j.counts.deposits, withdrawals: j.counts.withdrawals, topay: j.counts.toPay, history: j.counts.history };
    for (const k in n) { const e = $(`[data-cxn="${k}"]`); if (e) e.textContent = n[k]; }
  };
  let qt = 0; $('[data-cq]')?.addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { cq.q = e.target.value.trim(); load().catch(x => toast(x.message, 'red')); }, 300); });
  await load();
  liveT = setInterval(() => { if (!document.hidden) load().catch(() => {}); }, 20000);
  if (can('admin')) cashierCard($('[data-cfg]'));
}

async function cashierItem(kind, id) {
  const c = shell(navName('cashier'));
  const paint = async () => {
    const j = await api('deposit', { id, kind }), d = j.dep, p = j.player, tm = d.terms || {};
    const canDecide = can('admin'), wd = d.kind === 'wd';
    const open = wd ? ['pending', 'approved'].includes(d.status) : ['awaiting', 'review', 'clarify'].includes(d.status);
    const row = (k, v) => v ? `<tr><td class="muted">${k}</td><td>${v}</td></tr>` : '';
    const btn = (act, cls, img, label) => `<button class="btn ${cls} btn-ic" data-act="${act}"><img src="img/btn/${img}.webp" alt="">${label}</button>`;
    const actions = !canDecide ? `<p class="muted">${t('dep.readonly')}</p>` : !open ? '' : wd
      ? (d.status === 'pending' ? btn('approve', 'btn-ok', 'approve', t('cx.approveWd')) + btn('reject', 'btn-red', 'reject', t('dep.reject')) : btn('paid', 'btn-ok', 'approve', t('cx.paid')) + btn('reject', 'btn-red', 'reject', t('dep.reject')))
      : (d.status === 'review' ? btn('approve', 'btn-ok', 'approve', t('dep.approve')) + btn('clarify', 'btn-warn', 'clarify', t('dep.clarify')) : `<p class="muted">${t('dep.waitPlayer')}</p>`) + btn('reject', 'btn-red', 'reject', t('dep.reject'));
    c.innerHTML = `<a class="btn btn-sm btn-dark" href="#/cashier/${wd ? (d.status === 'approved' ? 'topay' : 'withdrawals') : 'deposits'}">← ${navName('cashier')}</a>
    <div class="grid2" style="margin-top:10px"><div class="card"><div class="row" style="justify-content:space-between"><h2 class="num" style="margin:0"><span class="cxic ${d.kind}">${wd ? '↑' : '↓'}</span> ${esc(d.id)}</h2>${dState(d)}</div>
      <div class="depamt num">${eur(d.cents / 100)}</div>
      <table><tbody>${row(t('dep.col.player'), `<a href="#/players/${encodeURIComponent(d.username)}">${esc(d.username)}</a>${p?.status === 'blocked' ? ' <span class="badge b-red">BLOCKED</span>' : ''}`)}
        ${row(t('dep.col.currency'), 'EUR')}${wd ? row(t('cx.fee'), eur((d.feeCents || 0) / 100)) + row(t('cx.net'), `<b>${eur(d.netCents / 100)}</b>`) + row(t('cx.dest'), `${esc(d.dest?.holder || '')}<br><b class="num">${esc(d.dest?.iban || '')}</b>`) : row(t('dep.col.method'), t('m.' + d.method))}
        ${tm.test ? row('', '<span class="badge b-red">TEST</span>') : ''}
        ${row(t('dep.col.created'), when(d.created))}${row(t('dep.col.sent'), d.sentAt ? when(d.sentAt) : '')}${row(t('dep.col.decided'), d.decidedAt ? `${when(d.decidedAt)} · ${esc(d.decidedBy || '')}` : d.paidAt ? `${when(d.paidAt)} · ${esc(d.paidBy || '')}` : d.approvedAt ? `${when(d.approvedAt)} · ${esc(d.approvedBy || '')}` : '')}
        ${row(t('dep.col.payref'), d.payRef ? `<b class="num">${esc(d.payRef)}</b>` : '')}${row(t('dep.playerNote'), d.playerNote ? esc(d.playerNote) : '')}
        ${row(t('dep.balance'), p ? `Cash <b class="num">${eur(p.cash)}</b> · ${t('cx.eligible')} <b class="num">${eur(p.eligible)}</b> · 🔒 <b class="num">${eur(p.reserved)}</b> · Bonus <b class="num">${eur(p.bonus)}</b>` : '—')}</tbody></table>
      <details style="margin-top:8px"><summary class="muted">${t('dep.terms')}</summary><table><tbody>${['beneficiary', 'iban', 'bic', 'bank', 'link', 'label'].map(k => tm[k] ? row(k.toUpperCase(), esc(tm[k])) : '').join('')}${tm.minCents ? row('Min / Max', `${eur(tm.minCents / 100)} / ${eur(tm.maxCents / 100)}`) : ''}${tm.minWithdrawCents ? row(t('cx.minWd'), eur(tm.minWithdrawCents / 100)) : ''}${tm.feeBp != null ? row(t('cx.feePct'), (tm.feeBp / 100) + '%') : ''}${row('Settings version', String(tm.rev ?? '—'))}</tbody></table></details>
      <div class="decide">${actions}</div></div>
      <div class="card"><h2 class="h-ic"><img src="img/btn/history.webp" alt="">${t('b.history')}</h2><ol class="dtl">${(d.history || []).map(h => `<li><div><b>${h.from ? t(sKey({ kind: d.kind, status: h.from })) + ' → ' : ''}${t(sKey({ kind: d.kind, status: h.to }))}</b> <span class="muted">${when(h.at)} · ${esc(h.by)}${h.role ? ' (' + esc(h.role) + ')' : ''}</span></div>${h.note ? `<q>${esc(h.note)}</q>` : ''}${h.payRef ? `<div class="muted">${t('dep.col.payref')}: <b class="num">${esc(h.payRef)}</b></div>` : ''}</li>`).join('')}</ol>
        <h2 style="margin-top:14px">${t('dep.audit')}</h2>${auditTable(j.audit)}</div></div>`;
    $$('[data-act]', c).forEach(b => b.onclick = () => decide(b.dataset.act, d));
  };
  const decide = (act, d) => {
    const wd = d.kind === 'wd', amount = eur(d.cents / 100);
    const field = (id, label, area) => `<label class="lbl" for="${id}">${label}</label>${area ? `<textarea class="inp" id="${id}" data-v rows="3" maxlength="300"></textarea>` : `<input class="inp" id="${id}" data-v maxlength="60" autocomplete="off">`}`;
    const body = wd
      ? act === 'approve' ? `<p>${esc(t('cx.approveWdText'))}</p><p><b>${eur(d.netCents / 100)}</b> → ${esc(d.dest?.holder || '')} · <span class="num">${esc(d.dest?.iban || '')}</span></p>`
        : act === 'paid' ? `<p>${esc(t('cx.paidText'))}</p><p><b>${eur(d.netCents / 100)}</b> → <span class="num">${esc(d.dest?.iban || '')}</span></p>${field('pref', t('cx.transferRef'))}`
        : `<p class="muted">${t('cx.rejectWdText')}</p>${field('pr', t('dep.reason'), true)}`
      : act === 'approve' ? `<p>${esc(t('dep.approveText', { amount, player: d.username, ref: d.id }))}</p>${field('pref', t('dep.payRef'))}`
        : act === 'clarify' ? `<p class="muted">${t('dep.clarifyText')}</p>${field('pq', t('dep.question'), true)}`
        : `<p class="muted">${t('dep.rejectText')}</p>${field('pr', t('dep.reason'), true)}`;
    const title = wd ? { approve: t('cx.approveWd'), paid: t('cx.paid'), reject: t('dep.reject') }[act] : { approve: t('dep.approveTitle'), clarify: t('dep.clarify'), reject: t('dep.reject') }[act];
    const img = act === 'paid' ? 'approve' : act;
    modal(title, `${body}<div class="err" role="alert" data-err></div><div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-dark" data-x>${t('b.cancel')}</button><button class="btn ${act === 'reject' ? 'btn-red' : act === 'clarify' ? 'btn-warn' : 'btn-ok'} btn-ic" data-ok><img src="img/btn/${img}.webp" alt="">${t('b.confirm')}</button></div>`, (b, close) => {
      setTimeout(() => ($('[data-v]', b) || $('[data-ok]', b))?.focus(), 50);
      $('[data-ok]', b).onclick = async e => {
        const v = $('[data-v]', b)?.value.trim() || '', go = e.currentTarget; go.disabled = true; go.setAttribute('aria-busy', 'true'); $('[data-err]', b).textContent = '';
        try {
          if (wd) await api('wdDecide', { id: d.id, action: act, ...(act === 'paid' ? { payRef: v } : { note: v }) });
          else await api('depDecide', { id: d.id, action: act, ...(act === 'approve' ? { payRef: v } : { note: v }) });
          close(); toast(wd ? t('cx.done.' + { approve: 'approved', paid: 'paid', reject: 'rejected' }[act]) : t('dep.done.' + { approve: 'approved', clarify: 'clarify', reject: 'rejected' }[act])); paintNav(); await paint();
        } catch (x) { $('[data-err]', b).textContent = x.message; if (x.status === 409) paint().catch(() => {}); }
        finally { go.disabled = false; go.removeAttribute('aria-busy'); }
      };
    });
  };
  await paint();
}

// owner: payment details (IBAN / Revolut link), limits and quick amounts
async function cashierCard(box) {
  const j = await api('cashier'), cf = j.config, own = can('owner'), dis = own ? '' : 'disabled';
  const sw = (k, v, label) => `<label class="row"><button type="button" class="switch" role="switch" data-sw="${k}" aria-checked="${!!v}" ${dis} aria-label="${esc(label)}"></button>${esc(label)}</label>`;
  const inp = (k, label, v, extra = '') => `<div><label class="lbl" for="cf-${k}">${label}</label><input class="inp" id="cf-${k}" data-c="${k}" value="${esc(v)}" ${dis} ${extra}></div>`;
  box.innerHTML = `<h2>${t('dep.settings')}</h2><p class="muted">${t('dep.settingsIntro')}</p>
    ${Object.entries(j.missing).filter(([m, l]) => cf[m]?.on && l.length).map(([m, l]) => `<div class="notice red" style="margin-bottom:8px">${t('dep.missing', { method: t('m.' + m), list: l.join(', ') })}</div>`).join('')}
    <div class="row wrap" style="gap:16px">${sw('enabled', cf.enabled, t('dep.enabled'))}${sw('wdOn', cf.wdOn, t('cx.wdOn'))}${sw('test', cf.test, t('dep.testMode'))}</div>
    <h3 style="margin:14px 0 6px">${t('m.bank')}</h3>${sw('bank.on', cf.bank.on, t('m.bank'))}
    <div class="form">${inp('bank.beneficiary', t('cx.beneficiary'), cf.bank.beneficiary, 'maxlength="70"')}${inp('bank.iban', 'IBAN', cf.bank.iban, 'maxlength="42"')}${inp('bank.bic', 'BIC / SWIFT', cf.bank.bic, 'maxlength="11"')}${inp('bank.bank', t('cx.bank'), cf.bank.bank, 'maxlength="60"')}</div>
    <h3 style="margin:14px 0 6px">${t('cx.link')}</h3>${sw('revolut.on', cf.revolut.on, t('cx.link'))}
    <div class="form">${inp('revolut.link', 'https://revolut.me/…', cf.revolut.link, 'maxlength="120"')}${inp('revolut.label', t('cx.linkLabel'), cf.revolut.label, 'maxlength="30"')}</div>
    <h3 style="margin:14px 0 6px">€</h3>
    <div class="form">${inp('presets', t('cx.packages'), cf.presets.map(x => x / 100).join(', '))}${inp('min', 'Min (€)', cf.minCents / 100, 'inputmode="decimal"')}${inp('max', 'Max (€)', cf.maxCents / 100, 'inputmode="decimal"')}
      ${inp('minWd', t('cx.minWd'), (cf.minWithdrawCents ?? 1000) / 100, 'inputmode="decimal"')}${inp('fee', t('cx.feePct'), (cf.feeBp || 0) / 100, 'inputmode="decimal"')}${inp('hours', 'Note to players', cf.hours, 'maxlength="160"')}</div>
    ${own ? `<div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-csave>${t('b.save')}</button></div>` : ''}`;
  $$('[data-sw]', box).forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
  $('[data-csave]', box)?.addEventListener('click', e => busy(e.target, async () => {
    const v = k => $(`[data-c="${k}"]`, box).value, on = k => $(`[data-sw="${k}"]`, box).getAttribute('aria-checked') === 'true', num = x => Number(String(x).replace(',', '.')), cents = x => Math.round(num(x) * 100);
    await api('cashierSave', { config: { enabled: on('enabled'), wdOn: on('wdOn'), test: on('test'), minCents: cents(v('min')), maxCents: cents(v('max')), presets: v('presets').split(/[;\s]+|,\s*/).filter(Boolean).map(cents), hours: v('hours'),
      minWithdrawCents: cents(v('minWd')), feeBp: Math.round(num(v('fee')) * 100),
      bank: { on: on('bank.on'), beneficiary: v('bank.beneficiary'), iban: v('bank.iban'), bic: v('bank.bic'), bank: v('bank.bank') }, revolut: { on: on('revolut.on'), link: v('revolut.link'), label: v('revolut.label') } } });
    toast(t('dep.saved')); cashierCard(box);
  }));
}

// ---------------- live polling & nav badges ----------------
let liveT = 0, navT = 0;
const stopLive = () => { clearInterval(liveT); liveT = 0; };
// what waits for you: red numbers in the menu and in the bottom bar, and the "to do" list on the first page
let counts = null;
function paintCounts() {
  if (!counts) return;
  const set = (sel, n) => { const e = $(sel); if (e) { e.hidden = !n; e.textContent = n > 99 ? '99+' : n; } };
  for (const [id, n] of Object.entries(counts)) set(`[data-navn="${id}"]`, n);
  const rest = counts.support + counts.alerts, all = rest + counts.cashier;
  set('[data-tabn="cashier"]', counts.cashier); set('[data-tabn="more"]', rest); $('[data-menu]')?.classList.toggle('dot', !!all);
  const box = $('[data-todo]'); if (!box) return;
  const items = [['cashier', counts.cashier, LR('to approve in Cashier', 'de aprobat în Casierie')], ['support', counts.support, LR('unread chat messages', 'mesaje necitite pe chat')], ['alerts', counts.alerts, LR('new alerts', 'alerte noi')]].filter(x => x[1]);
  box.innerHTML = items.length ? items.map(([id, n, l]) => `<a href="#/${id}">${navIcon(id)}<span><b>${n}</b> ${esc(l)}</span><i>›</i></a>`).join('') : `<div class="done">✓ ${LR('Nothing is waiting for you.', 'Nu ai nimic de rezolvat acum.')}</div>`;
}
async function paintNav() {
  clearTimeout(navT); if (!token || !me) return;
  try {
    const [ib, al, dc] = await Promise.all([has('support') ? api('inbox', { filter: 'all' }) : { counts: { unread: 0 } }, has('system') ? api('alerts') : { rows: [] }, has('cashier') ? api('depCount').catch(() => ({ review: 0 })) : { review: 0 }]), hd = await api('handover').catch(() => ({ unseen: 0 }));
        counts = { support: ib.counts.unread, alerts: al.rows.filter(a => a.status === 'new').length, cashier: dc.review, handover: hd.unseen }; paintCounts();
  } catch {}
  navT = setTimeout(paintNav, 20000);
}
const hm = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
const dayOr = t => new Date(t).toDateString() === new Date().toDateString() ? hm(t) : new Date(t).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }) + ' ' + hm(t);
const ST = { new: ['New', 'b-gold'], open: ['In progress', 'b-blue'], resolved: ['Resolved', 'b-dim'] };

// ---------------- support inbox ----------------
let sq = { filter: 'all', q: '' }; const pics = new Map();   // r37.25
async function supportPage(id) {
  const c = shell(navName('support'));
  const mobile = matchMedia('(max-width:900px)').matches;
  c.innerHTML = `<div class="sup ${id ? 'has-conv' : ''}">
    <section class="sup-list" ${mobile && id ? 'hidden' : ''}><div class="sup-tools"><div class="sup-tabs" role="tablist">${[['all', 'All'], ['new', 'New'], ['unread', 'Unread'], ['open', 'In progress'], ['resolved', 'Resolved']].map(([k, t]) => `<button role="tab" data-sf="${k}" aria-selected="${sq.filter === k}">${t} <span data-cnt="${k}"></span></button>`).join('')}</div>
      <input class="inp" type="search" data-sq placeholder="Search by player" value="${esc(sq.q)}" aria-label="Search by player"></div><div data-rows><div class="empty">Loading…</div></div></section>
    <section class="sup-conv" data-conv ${!id ? (mobile ? 'hidden' : '') : ''}>${id ? '<div class="empty">Loading…</div>' : '<div class="empty">Choose a conversation.</div>'}</section></div>`;
  const rowsEl = $('[data-rows]', c);
  const loadList = async () => {
    const j = await api('inbox', sq);
    Object.entries(j.counts).forEach(([k, v]) => { const e = $(`[data-cnt="${k}"]`, c); if (e) e.textContent = v ? `(${v})` : ''; });
    rowsEl.innerHTML = j.rows.length ? j.rows.map(r => `<a class="sup-row ${r.id === id ? 'cur' : ''} ${r.unread ? 'unr' : ''}" href="#/support/${encodeURIComponent(r.id)}"><span class="sup-ic" aria-hidden="true">💬</span><span class="sup-m"><b>${esc(r.name)}${r.guest ? ' <span class="badge b-dim">visitor</span>' : ''}</b><small>${r.lastRole === 'agent' ? 'You: ' : r.lastRole === 'bot' ? 'Assistant: ' : ''}${esc(r.lastText || '—')}</small></span><span class="sup-r"><small>${dayOr(r.lastAt)}</small><span class="badge ${ST[r.status][1]}">${ST[r.status][0]}</span>${r.unread ? `<span class="sup-n" aria-label="${r.unread} unread">${r.unread}</span>` : ''}</span></a>`).join('') : '<div class="empty">No conversations here.</div>';
  };
  $$('[data-sf]', c).forEach(b => b.onclick = () => { sq.filter = b.dataset.sf; $$('[data-sf]', c).forEach(x => x.setAttribute('aria-selected', x === b)); loadList(); });
  let qt = 0; $('[data-sq]', c).oninput = e => { clearTimeout(qt); qt = setTimeout(() => { sq.q = e.target.value; loadList(); }, 300); };
  await loadList();
  let draft = '';
  const conv = $('[data-conv]', c);
  const paintConv = ch => {
    const keepDraft = $('[data-rt]', conv)?.value ?? draft;
    const mine = ch.assignee === me.username;
    conv.innerHTML = `<div class="conv-h">${mobile ? '<a class="btn btn-sm btn-dark" href="#/support" aria-label="Back to inbox">← Inbox</a>' : ''}<div class="grow"><h2>${esc(ch.name)}</h2><small class="muted">${ch.user ? `<a href="#/players/${encodeURIComponent(ch.user)}">@${esc(ch.user)}</a>` : 'Visitor (not signed in)'} · <span class="badge ${ST[ch.status][1]}">${ST[ch.status][0]}</span> · ${ch.assignee ? `Assigned to <b>${esc(ch.assignee)}</b>` : 'Not assigned'}${ch.botPaused ? ' · assistant paused' : ' · assistant answering'}</small></div>
      ${!mine ? `<button class="btn btn-sm btn-gold" data-take>Take over</button>` : ''}</div>
      <div class="conv-msgs" data-cm>${ch.msgs.map(m => `<div class="am ${m.role}"><div class="am-h"><b>${m.role === 'player' ? esc(ch.name) : m.role === 'bot' ? 'Vegas Assistant' : esc(m.author) + ' · Support'}</b><small>${dayOr(m.at)}</small></div><div class="am-b">${m.pic ? `<button type="button" class="am-pic" data-pic="${esc(m.pic)}" aria-label="${LR('Open the picture', 'Deschide poza')}">${pics.has(m.pic) ? `<img src="${pics.get(m.pic)}" alt="">` : '…'}</button>` : m.gone ? `<i class="muted">${LR('Picture no longer kept', 'Poza nu mai e păstrată')}</i>` : ''}${esc(m.text)}</div></div>`).join('')}</div>
      <form class="conv-in" data-rf><label class="sr" for="rt">Reply</label><input class="inp" id="rt" data-rt placeholder="Type your reply…" maxlength="2000" autocomplete="off" value="${esc(keepDraft)}"><button class="btn btn-gold" aria-label="Send reply">Send</button></form>
      <div class="row conv-act">${ch.status !== 'resolved' ? '<button class="btn btn-ghost grow" data-res>✓ Resolve</button>' : '<button class="btn btn-dark grow" data-reopen>Reopen</button>'}</div>
      <details class="conv-hist"><summary>History (${ch.history.length})</summary><ul>${ch.history.slice().reverse().map(h => `<li>${dayOr(h.at)} · <b>${esc(h.by)}</b> ${esc(h.action)}${h.note ? ` (${esc(h.note)})` : ''}</li>`).join('')}</ul></details>`;
    conv.dataset.st = ch.status; conv.dataset.as = ch.assignee || '';
    const m = $('[data-cm]', conv); m.scrollTop = m.scrollHeight;
    $$('[data-pic]', conv).forEach(b => { const put = src => { b.innerHTML = '<img alt="">'; b.firstChild.src = src; m.scrollTop = m.scrollHeight; }; if (!pics.has(b.dataset.pic)) api('chatPic', { id, pic: b.dataset.pic }).then(j => { pics.set(b.dataset.pic, j.src); put(j.src); }).catch(e => { b.textContent = e.message; }); b.onclick = () => pics.has(b.dataset.pic) && modal(LR('Picture from the player', 'Poza de la jucător'), '<img data-big alt="" style="display:block;max-width:100%;max-height:75vh;margin:auto;border-radius:10px">', x => { $('[data-big]', x).src = pics.get(b.dataset.pic); }); });
    $('[data-take]', conv)?.addEventListener('click', e => busy(e.target, async () => { paintConv((await api('chatTake', { id })).chat); loadList(); }));
    $('[data-res]', conv)?.addEventListener('click', e => busy(e.target, async () => { paintConv((await api('chatStatus', { id, status: 'resolved' })).chat); loadList(); toast('Marked resolved.'); }));
    $('[data-reopen]', conv)?.addEventListener('click', e => busy(e.target, async () => { paintConv((await api('chatStatus', { id, status: 'open' })).chat); loadList(); }));
    $('[data-rf]', conv).onsubmit = async e => {
      e.preventDefault(); const i = $('[data-rt]', conv), text = i.value.trim(); if (!text) return;
      const cid = conv.dataset.cid || (conv.dataset.cid = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8));
      const btn = $('button', e.target); btn.disabled = true;
      try { const j = await api('chatReply', { id, text, cid }); delete conv.dataset.cid; draft = ''; i.value = ''; paintConv(j.chat); loadList(); }
      catch (err) { toast(err.message + ' Your reply is kept — tap Send to try again.', 'red'); btn.disabled = false; }   // same id on retry: saved once
    };
  };
  if (id) {
    try { paintConv((await api('chatGet', { id })).chat); paintNav(); } catch (e) { conv.innerHTML = `<div class="notice red">${esc(e.message)}</div>`; }
  }
  liveT = setInterval(async () => {
    if (document.hidden) return;
    try { await loadList(); const inp = $('[data-rt]', conv); if (id && !(inp && document.activeElement === inp)) { const j = await api('chatGet', { id }); if (j.chat.msgs.length !== $$('.am', conv).length || j.chat.status !== conv.dataset.st || j.chat.assignee !== conv.dataset.as) paintConv(j.chat); } } catch {}
  }, 5000);
}

// ---------------- alerts ----------------
const AST = { new: ['New', 'b-gold'], review: ['In review', 'b-blue'], resolved: ['Resolved', 'b-dim'], false_positive: ['False positive', 'b-dim'] };
async function alertsPage(id) {
  const c = shell(navName('alerts'));
  if (id) {
    const a = (await api('alert', { id })).alert;
    const paint = a => { c.innerHTML = `<a class="btn btn-sm btn-dark" href="#/alerts">← All alerts</a><div class="card" style="margin-top:10px">${a.test ? '<span class="badge b-red">TEST</span> ' : ''}<span class="badge ${AST[a.status][1]}">${AST[a.status][0]}</span> <span class="badge b-${a.severity === 'high' ? 'red' : a.severity === 'medium' ? 'gold' : 'dim'}">${a.severity.toUpperCase()}</span>
      <h2 style="margin-top:10px">${esc(a.reason)}</h2><table><tbody><tr><td class="muted">Source</td><td>${esc(a.source)}</td></tr><tr><td class="muted">When</td><td>${when(a.at)}</td></tr><tr><td class="muted">Account</td><td>${a.account ? `<a href="#/players/${encodeURIComponent(a.account)}">${esc(a.account)}</a> <span class="muted">(account decisions are made on the player page)</span>` : '—'}</td></tr></tbody></table>
      <div class="row" style="margin-top:12px;flex-wrap:wrap;gap:8px"><button class="btn btn-gold" data-as="review">In review</button><button class="btn btn-ghost" data-as="resolved">Resolved</button><button class="btn btn-dark" data-as="false_positive">False positive</button></div>
      <h3 style="margin-top:16px">History</h3><ul class="muted">${a.history.slice().reverse().map(h => `<li>${when(h.at)} · <b>${esc(h.by)}</b> → ${AST[h.status][0]}</li>`).join('')}</ul></div>`;
      $$('[data-as]', c).forEach(b => b.onclick = e => busy(e.target, async () => { paint((await api('alertStatus', { id, status: b.dataset.as })).alert); paintNav(); toast('Status saved.'); })); };
    return paint(a);
  }
  const j = await api('alerts');
  c.innerHTML = `<div class="notice">No part of the casino raises suspicion alerts yet. New sources will plug into the same list. ${can('admin') ? '<button class="btn btn-sm btn-dark" data-test style="margin-left:8px">Create TEST alert</button>' : ''}</div>
    <div class="card">${j.rows.length ? `<div class="tblwrap"><table><thead><tr><th>When</th><th>Reason</th><th>Account</th><th>Severity</th><th>Status</th></tr></thead><tbody>${j.rows.map(a => `<tr class="link" data-go="#/alerts/${a.id}"><td>${when(a.at)}</td><td>${a.test ? '<span class="badge b-red">TEST</span> ' : ''}${esc(a.reason)}</td><td>${esc(a.account || '—')}</td><td>${a.severity}</td><td><span class="badge ${AST[a.status][1]}">${AST[a.status][0]}</span></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">No alerts.</div>'}</div>`;
  $('[data-test]', c)?.addEventListener('click', e => busy(e.target, async () => { const r = await api('testEvent', { kind: 'alert' }); location.hash = '#/alerts/' + r.alert.id; }));
}

// ---------------- notification centre ----------------
async function notesPage() {
  const c = shell(navName('notifications'));
  const j = await api('notes');
  const ic = { support: '💬', alert: '⚠', admin: '🔔' };
  c.innerHTML = `<p class="muted">Everything sent to staff phones is also kept here, so nothing is lost when notifications are off or the phone is offline.</p>
    ${can('admin') ? '<div class="row" style="margin-bottom:10px"><button class="btn btn-sm btn-dark" data-tn>Create TEST admin notice</button></div>' : ''}
    <div class="card">${j.rows.length ? j.rows.map(n => `<a class="nrow" href="${esc(n.url)}"><span class="sup-ic" aria-hidden="true">${ic[n.kind]}</span><span class="sup-m"><b>${n.test ? '<span class="badge b-red">TEST</span> ' : ''}${esc(n.title)}</b><small>${esc(n.body)}</small></span><small class="muted">${dayOr(n.at)}</small></a>`).join('') : '<div class="empty">No notifications yet.</div>'}</div>`;
  $('[data-tn]', c)?.addEventListener('click', e => busy(e.target, async () => { await api('testEvent', { kind: 'admin' }); toast('TEST notice sent.'); notesPage(); }));
}

// ---------------- this phone: install & push ----------------
const swReg = () => 'serviceWorker' in navigator ? navigator.serviceWorker.register('/sw.js').catch(() => null) : Promise.resolve(null);
swReg();
navigator.serviceWorker?.addEventListener('message', e => {
  if (e.data?.type === 'open' && e.data.url) { const u = new URL(e.data.url); if (u.hash) location.hash = u.hash; }
  if (e.data?.type === 'push') paintNav();
});
const b64u = s => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, c => c.charCodeAt(0)); };
async function deviceCard(el) {
  const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const reg = supported ? await swReg() : null;
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  const dev = sub ? await api('devGet', { endpoint: sub.endpoint }).catch(() => ({ linked: false })) : { linked: false };
  const perm = supported ? Notification.permission : 'unsupported';
  const PL = { granted: 'Allowed', denied: 'Blocked — allow notifications for this site in the phone settings', default: 'Not asked yet', unsupported: 'Not supported in this browser' };
  const p = dev.prefs || { support: true, alert: true, admin: true, preview: false };
  el.innerHTML = `<h2>Notifications on this phone</h2>
    <p class="muted">Permission: <b>${PL[perm]}</b> · This phone: <b>${dev.linked ? 'linked to ' + esc(me.username) : 'not linked'}</b>${STANDALONE ? '' : ' · Tip: install “Vegas Admin” from the browser menu (Add to Home screen / Install app) for a separate app window.'}</p>
    <div class="dev-prefs">${[['support', 'New support message'], ['alert', 'Security alerts'], ['admin', 'Other admin notices'], ['preview', 'Show message text on the lock screen']].map(([k, t]) => `<label class="row"><button class="switch" role="switch" data-pk="${k}" aria-checked="${!!p[k]}" aria-label="${t}"></button><span>${t}</span></label>`).join('')}</div>
    <div class="row" style="margin-top:12px;gap:8px;flex-wrap:wrap">${dev.linked ? '<button class="btn btn-gold" data-dt>Send test notification</button><button class="btn btn-dark" data-doff>Turn off on this phone</button>' : `<button class="btn btn-gold" data-don ${!supported || perm === 'denied' ? 'disabled' : ''}>Enable notifications on this phone</button>`}</div>`;
  const prefs = () => Object.fromEntries($$('[data-pk]', el).map(b => [b.dataset.pk, b.getAttribute('aria-checked') === 'true']));
  $$('[data-pk]', el).forEach(b => b.onclick = async () => { b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')); if (dev.linked) { const s2 = await reg.pushManager.getSubscription(); if (s2) await api('devSave', { sub: s2.toJSON(), prefs: prefs() }).then(() => toast('Saved.')).catch(e => toast(e.message, 'red')); } });
  $('[data-don]', el)?.addEventListener('click', e => busy(e.target, async () => {
    const ok = await Notification.requestPermission(); if (ok !== 'granted') { toast('Notifications were not allowed.', 'red'); return deviceCard(el); }
    const { key } = await api('devKey');
    const s2 = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(key) });
    await api('devSave', { sub: s2.toJSON(), prefs: prefs() }); toast('Notifications are on for this phone.'); deviceCard(el);
  }));
  $('[data-dt]', el)?.addEventListener('click', e => busy(e.target, async () => { const s2 = await reg.pushManager.getSubscription(); await api('devTest', { endpoint: s2?.endpoint }); toast('Test sent. It should arrive in a few seconds.'); }));
  $('[data-doff]', el)?.addEventListener('click', e => busy(e.target, async () => { const s2 = await reg.pushManager.getSubscription(); if (s2) { await api('devDrop', { endpoint: s2.endpoint }); await s2.unsubscribe(); } toast('Notifications turned off on this phone.'); deviceCard(el); }));
}

render();

// ---------------- table games: Blackjack, European roulette, Texas Hold'em ----------------
// Settings (on/off, stake limits, poker blinds and buy-ins), live poker tables, rounds, chip movements.
// A round keeps the rules it started with; a poker table takes new settings between hands.
async function tablesPage(tab) {
  const c = shell(navName('tables'));
  const ro = lang() === 'ro', L = (en, r) => ro ? r : en, cents = v => eur((Number(v) || 0) / 100);
  const tabs = [['settings', L('Settings', 'Setări')], ['live', L('Poker tables', 'Mese de poker')], ['mp', L('Live tables', 'Mese live')], ['now', L('Live now', 'Acum live')], ['risk', L('Risk now', 'Risc acum')], ['rounds', L('Rounds', 'Runde')], ['ops', L('Operations', 'Operațiuni')]];
  c.innerHTML = `<div class="notice" style="margin-bottom:12px">${L('Table games play from the player’s account balance (Cash, then Bonus), the same wallet as the slots. The slots Payout factor does not apply here.', 'Jocurile de masă se joacă din soldul contului (Cash, apoi Bonus), același portofel ca la sloturi. Payout factor de la sloturi nu se aplică aici.')}</div>
    <div class="seg" style="margin-bottom:12px">${tabs.map(([k, l]) => `<a class="btn btn-sm ${k === tab ? 'btn-gold' : 'btn-dark'}" href="#/tables/${k}">${l}</a>`).join(' ')}</div><div data-tb></div>`;
  const box = $('[data-tb]');
  if (tab === 'risk') { await (await import('./extras.js')).riskPage(box, { api, LR, $, busy, esc, eur, toast, can }); return; }   // r37.21
  if (tab === 'settings') {
    const { settings: s } = await api('tables');
    const sw = (k, on) => `<button class="switch" role="switch" data-sw="${k}" aria-checked="${!!on}"></button>`;
    const e = v => (v / 100).toFixed(2);
    box.innerHTML = `<div class="grid2">
      <div class="card"><h2>Blackjack</h2><div class="row"><label class="grow">${L('Open to players', 'Deschis jucătorilor')}</label>${sw('bj', s.blackjack.on)}</div>
        <div class="form"><div><label class="lbl">${L('Min stake (€, whole euros)', 'Miză minimă (€, euro întregi)')}</label><input class="inp" data-f="bjMin" type="number" min="1" step="1" value="${e(s.blackjack.min)}"></div>
        <div><label class="lbl">${L('Max stake (€)', 'Miză maximă (€)')}</label><input class="inp" data-f="bjMax" type="number" min="1" step="1" value="${e(s.blackjack.max)}"></div></div>
        <p class="muted">${L('Six decks · dealer stands on all 17 · peek · natural 3:2 · one split · double on any two cards.', 'Șase pachete · dealerul stă la orice 17 · verificare blackjack · natural 3:2 · un split · dublare pe primele două cărți.')}</p></div>
      <div class="card"><h2>${L('European roulette', 'Ruletă europeană')}</h2><div class="row"><label class="grow">${L('Open to players', 'Deschis jucătorilor')}</label>${sw('rl', s.roulette.on)}</div>
        <div class="form"><div><label class="lbl">${L('Min total per spin (€)', 'Total minim pe rotire (€)')}</label><input class="inp" data-f="rlMin" type="number" min="1" step="1" value="${e(s.roulette.min)}"></div>
        <div><label class="lbl">${L('Max total per spin (€)', 'Total maxim pe rotire (€)')}</label><input class="inp" data-f="rlMax" type="number" min="1" step="1" value="${e(s.roulette.maxTotal)}"></div></div>
        <p class="muted">${L('Single zero, 37 pockets, standard payouts (35:1 … 1:1).', 'Un singur zero, 37 de buzunare, plăți standard (35:1 … 1:1).')}</p></div></div>
      <div class="card" style="margin-top:12px"><div class="row"><h2 class="grow">${L('Poker: Hold’em and Omaha', 'Poker: Hold’em și Omaha')}</h2><label>${L('Open', 'Deschis')}</label>${sw('pk', s.poker.on)}</div>
        <p class="muted">${L('Rake 0% in this version. New blinds and buy-ins apply from the next hand.', 'Comision 0% în această versiune. Blindurile și buy-in-urile noi se aplică de la mâna următoare.')} ${L('Omaha = 4 cards in hand, the raise is limited by the pot.', 'Omaha = 4 cărți în mână, creșterea e limitată de pot.')}</p>
        <div class="tblwrap"><table><thead><tr><th>${L('On', 'Activ')}</th><th>Id</th><th>${L('Name', 'Nume')}</th><th>${L('Game', 'Joc')}</th><th>SB €</th><th>BB €</th><th>${L('Min buy-in €', 'Buy-in min €')}</th><th>${L('Max buy-in €', 'Buy-in max €')}</th><th>${L('Turn (s)', 'Tură (s)')}</th></tr></thead><tbody>
        ${s.poker.tables.map(t => `<tr data-pt><td>${sw('t', t.on)}</td><td><input class="inp sm" style="width:60px" data-k="id" value="${esc(t.id)}"></td><td><input class="inp sm" data-k="name" value="${esc(t.name)}"></td><td><select class="inp sm" data-k="game" aria-label="${L('Game', 'Joc')}"><option value="">Hold’em</option><option value="o"${t.omaha ? ' selected' : ''}>Omaha</option></select></td>
          ${[['sb', t.sb], ['bb', t.bb], ['minBuy', t.minBuy], ['maxBuy', t.maxBuy]].map(([k, v]) => `<td><input class="inp sm" style="width:84px" type="number" step="0.01" data-k="${k}" value="${e(v)}"></td>`).join('')}
          <td><input class="inp sm" style="width:60px" type="number" min="10" max="60" data-k="turnSec" value="${t.turnSec}"></td></tr>`).join('')}
        </tbody></table></div></div>
      <div class="card" style="margin-top:12px"><h2>${L('Instant games', 'Jocuri instant')}</h2>
        <p class="muted">${L('Eighteen games: switch each one on or off. The server decides every round. House edge about 3–5%.', 'Optsprezece jocuri: pornește-l sau oprește-l pe fiecare. Serverul decide fiecare rundă. Avantajul casei e în jur de 3–5%.')}</p>
        <div class="row" style="gap:14px;flex-wrap:wrap">${INSTANT_G.map(([k, n]) => `<span class="row" style="gap:6px">${sw('in-' + k, (s.instant || {})[k]?.on !== false)}<label>${n}</label></span>`).join('')}</div>
        <div class="form"><div><label class="lbl">${L('Min stake (€)', 'Miză minimă (€)')}</label><input class="inp" data-f="inMin" type="number" min="0.1" step="0.1" value="${e((s.instant || {}).min ?? 10)}"></div>
        <div><label class="lbl">${L('Max stake (€)', 'Miză maximă (€)')}</label><input class="inp" data-f="inMax" type="number" min="0.1" step="0.1" value="${e((s.instant || {}).max ?? 10000)}"></div>
        <div><label class="lbl">${L('Max win per round (€)', 'Câștig maxim pe rundă (€)')}</label><input class="inp" data-f="inWin" type="number" min="1" step="1" value="${e((s.instant || {}).maxWin ?? 1000000)}"></div></div></div>
      <div class="row" style="justify-content:flex-end;margin-top:12px">${can('admin') ? `<button class="btn btn-gold" data-save>${L('Save', 'Salvează')}</button>` : `<span class="muted">${L('Admins can change these settings.', 'Adminii pot schimba aceste setări.')}</span>`}</div>`;
    $$('[data-sw]', box).forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
    const on = k => $(`[data-sw="${k}"]`, box).getAttribute('aria-checked') === 'true', f = k => Math.round(+$(`[data-f="${k}"]`, box).value * 100);
    $('[data-save]', box)?.addEventListener('click', ev => busy(ev.currentTarget, async () => {
      const tables = $$('[data-pt]', box).map(r => { const g = k => $(`[data-k="${k}"]`, r).value; return { on: $('[data-sw="t"]', r).getAttribute('aria-checked') === 'true', id: g('id'), name: g('name'), sb: Math.round(+g('sb') * 100), bb: Math.round(+g('bb') * 100), minBuy: Math.round(+g('minBuy') * 100), maxBuy: Math.round(+g('maxBuy') * 100), turnSec: +g('turnSec'), ...(g('game') ? { omaha: true } : {}) }; });
      await api('tablesSave', { settings: { blackjack: { on: on('bj'), min: f('bjMin'), max: f('bjMax') }, roulette: { on: on('rl'), min: f('rlMin'), maxTotal: f('rlMax') }, poker: { on: on('pk'), tables }, instant: { ...Object.fromEntries(INSTANT_G.map(([k]) => [k, { on: on('in-' + k) }])), min: f('inMin'), max: f('inMax'), maxWin: f('inWin') } } });
      toast(L('Saved. Rounds in progress keep the rules they started with.', 'Salvat. Rundele în curs păstrează regulile cu care au început.'));
    }));
  } else if (tab === 'mp') {
    const [{ tables }, X] = await Promise.all([api('liveTables'), import('./extras.js')]), e = v => (v / 100).toFixed(0);
    box.innerHTML = `<div class="card"><p class="muted">${L('Multiplayer roulette and blackjack. A closed table accepts no new bets or seats; players can still leave and get an open bet back. Changes apply from the next round and are written to the audit log.', 'Ruletă și blackjack multiplayer. O masă închisă nu mai primește pariuri sau locuri noi; jucătorii pot pleca și își recuperează pariul deschis. Modificările se aplică de la runda următoare și intră în jurnalul de audit.')}</p>
      <div class="tblwrap"><table><thead><tr><th>${L('Open', 'Deschis')}</th><th>${L('Table', 'Masă')}</th><th>${L('Min € (total)', 'Min € (total)')}</th><th>${L('Max €', 'Max €')}</th><th>${L('Hours', 'Program')}</th><th>${L('Round', 'Rundă')}</th><th>${L('Phase', 'Fază')}</th><th>${L('Players', 'Jucători')}</th></tr></thead><tbody>
      ${tables.map(t => `<tr data-lt="${esc(t.id)}"><td><button class="switch" role="switch" data-on aria-checked="${t.on}"></button></td><td>${esc(t.name)} <span class="muted">${esc(t.game)}</span>${t.hid ? ` <a class="badge" href="#/games/casino">${L('hidden in Games', 'ascunsă din Jocuri')}</a>` : ''}</td>
        <td><input class="inp sm" style="width:90px" type="number" min="1" step="1" data-min value="${e(t.base.min)}"></td><td><input class="inp sm" style="width:90px" type="number" min="1" step="1" data-max value="${e(t.base.max)}"></td><td class="sc-c" data-sc>${can('admin') ? `<button class="btn btn-dark btn-sm" data-sced="${esc(t.id)}">${t.sched.length ? L('Change', 'Schimbă') : L('Set hours', 'Pune program')}</button>` : ''}<small>${t.sched.map(r => esc(X.schedText(r, LR))).join('<br>')}${t.ruleNow ? `<br><b class="${t.open ? 'ok' : 'bad'}">${t.open ? L('Now: open by timetable', 'Acum: deschisă după program') : L('Now: closed by timetable', 'Acum: închisă după program')}</b>` : ''}</small></td>
        <td>${t.round}</td><td>${esc(t.phase || '—')}</td><td>${t.players.length ? t.players.map(u => `<a href="#/players/${encodeURIComponent(u)}">${esc(u)}</a>`).join(', ') : '—'}</td></tr>`).join('')}</tbody></table></div>
      ${can('admin') ? `<div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-gold" data-save>${L('Save', 'Salvează')}</button></div>` : ''}</div>`;
    $$('[data-sced]', box).forEach(b => b.onclick = () => X.schedSheet(tables.find(t => t.id === b.dataset.sced), { api, LR, $, $$, modal, busy, toast, esc }, () => render()));
    $$('[data-on]', box).forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
    $('[data-save]', box)?.addEventListener('click', ev => busy(ev.currentTarget, async () => {
      const out = {}; $$('[data-lt]', box).forEach(r => { out[r.dataset.lt] = { on: $('[data-on]', r).getAttribute('aria-checked') === 'true', min: Math.round(+$('[data-min]', r).value * 100), max: Math.round(+$('[data-max]', r).value * 100) }; });
      await api('liveSave', { tables: out }); toast(L('Saved.', 'Salvat.'));
    }));
  } else if (tab === 'now') {
    // r36.68: who is at the live tables right now and what is staked in the open round; refreshes by itself.
    // Below it, the rounds whose answer was slow (timings only), to find out why a spin sometimes takes seconds.
    const PH = { ins: L('insurance', 'asigurare'), bet: L('betting', 'pariuri'), play: L('playing', 'în joc'), spin: L('spinning', 'se învârte'), deal: L('dealing', 'se împart cărți'), result: L('result', 'rezultat') };
    box.innerHTML = `<div class="card"><div class="row"><h2 class="grow">${L('Live tables now', 'Mesele live acum')}</h2><span class="muted" data-nowat></span></div><div data-now><div class="empty">Loading…</div></div></div>
      <div class="card" style="margin-top:12px"><h2>${L('Players at the tables', 'Jucătorii de la mese')}</h2><p class="muted">${L('Free the seat works like the player leaving: a bet before the cards goes back, a hand in play is finished, poker chips return to the account.', 'Eliberează locul funcționează ca și cum jucătorul ar pleca: pariul dinainte de cărți se întoarce, mâna începută se termină, fișele de la poker revin în cont.')}</p><div data-seats><div class="empty">Loading…</div></div></div>
      <div class="card" style="margin-top:12px"><h2>${L('Table chat', 'Chat la mese')}</h2><p class="muted">${L('The last messages at each live table. Links, e-mails, phone numbers and rude words are hidden automatically; Remove takes a message off the table for everyone.', 'Ultimele mesaje de la fiecare masă live. Linkurile, adresele de e-mail, numerele de telefon și cuvintele urâte sunt ascunse automat; Șterge scoate mesajul de pe masă pentru toți.')}</p><div data-chat><div class="empty">Loading…</div></div></div>
      <div class="card" style="margin-top:12px"><h2>${L('Slow rounds', 'Runde lente')}</h2><p class="muted">${L('A slot round is listed here when the server needed more than 1.2 s for it, or when the player’s phone waited 2.5 s or more for the answer. Only timings are kept (the last 80). “Phone” minus “Server” is the network or a cold start.', 'O rundă de slot apare aici când serverul a avut nevoie de peste 1,2 s, sau când telefonul jucătorului a așteptat răspunsul 2,5 s sau mai mult. Se păstrează doar timpii (ultimele 80). „Telefon” minus „Server” înseamnă rețeaua sau o pornire la rece.')}</p><div data-slow><div class="empty">Loading…</div></div></div>`;
    { const c = $('[data-seats]', box).closest('.card'); c.style.margin = '0 0 12px'; box.prepend(c); }
    const paintNow = async () => {
      const { tables, poker = [] } = await api('liveTables', { poker: 1 }); if (!document.contains(box)) return;
      const act = tables.filter(t => t.players.length), tot = tables.reduce((n, t) => n + (t.staked || 0), 0), ppl = new Set(tables.flatMap(t => t.players)).size;
      $('[data-nowat]', box).textContent = `${ppl} ${L('players', 'jucători')} · ${cents(tot)} ${L('staked now', 'pariați acum')}`;
      $('[data-now]', box).innerHTML = `<div class="tblwrap"><table><thead><tr><th>${L('Table', 'Masă')}</th><th>${L('Phase', 'Fază')}</th><th>${L('Players', 'Jucători')}</th><th>${L('Betting', 'Pariază')}</th><th>${L('Staked this round', 'Pariat runda asta')}</th></tr></thead><tbody>
        ${[...act, ...tables.filter(t => !t.players.length)].map(t => `<tr${t.players.length ? '' : ' class="muted"'}><td>${esc(t.name)}${t.on && !t.hid ? '' : ` <span class="badge">${L('closed', 'închisă')}</span>`}</td>
          <td>${esc(PH[t.phase] || t.phase || '—')}${t.left ? ` · ${Math.ceil(t.left / 1000)}s` : ''}</td>
          <td>${t.seats ? `<b>${t.players.length}/${t.seats}</b> ` : t.players.length ? `<b>${t.players.length}</b> ` : ''}${t.players.length ? t.players.map(u => `<a href="#/players/${encodeURIComponent(u)}">${esc(u)}</a>`).join(', ') : '—'}</td>
          <td>${t.bettors || '—'}</td><td>${t.staked ? cents(t.staked) : '—'}</td></tr>`).join('')}</tbody></table></div>`;
      // r37.18 every player at a table, live and poker, with the button that frees the seat
      const ago = ms => ms < 15000 ? `<span class="badge b-ok">${L('here', 'prezent')}</span>` : `<span class="badge b-dim">${L('silent', 'tăcut')} ${Math.round(ms / 1000)}s</span>`;
      const ppl2 = [...poker.flatMap(t => (t.seats || []).map((x, i) => x && { kind: 'poker', id: t.id, name: `${t.omaha ? 'Omaha' : 'Texas Hold’em'} · ${t.name}`, u: x.u, seat: i + 1, ago: x.ago, amt: `${L('chips', 'fișe')} ${cents(x.stack)}`, st: x.leaving ? L('leaving after the hand', 'pleacă după mână') : x.sitOut ? L('sitting out', 'pauză') : '' })).filter(Boolean),
        ...tables.flatMap(t => (t.who || []).map(x => ({ kind: 'live', id: t.id, name: t.name, u: x.u, seat: x.seat, ago: x.ago, amt: x.bet ? `${L('bet', 'pariu')} ${cents(x.bet)}` : '—', st: '' })))];
      $('[data-seats]', box).innerHTML = ppl2.length ? `<div class="tblwrap"><table><thead><tr><th>${L('Player', 'Jucător')}</th><th>${L('Table', 'Masă')}</th><th>${L('Seat', 'Loc')}</th><th>${L('At the table', 'La masă')}</th><th>${L('State', 'Stare')}</th><th></th></tr></thead><tbody>
        ${ppl2.map(x => `<tr data-pl="${esc(x.u)}"><td><a href="#/players/${encodeURIComponent(x.u)}">${esc(x.u)}</a></td><td>${esc(x.name)}</td><td>${x.seat || '—'}</td><td>${x.amt}</td><td>${ago(x.ago)} ${esc(x.st)}</td><td>${can('admin') ? `<button class="btn btn-red btn-sm" data-free="${esc(x.u)}" data-ft="${esc(x.id)}" data-fk="${x.kind}">${L('Free the seat', 'Eliberează locul')}</button>` : ''}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${L('Nobody is at a table right now.', 'Nu e nimeni la mese acum.')}</div>`;
      // r36.75 table chat, newest first, with Remove
      const msgs = tables.flatMap(t => (t.chat || []).map(m => ({ ...m, table: t.id, tname: t.name }))).sort((x, y) => y.at - x.at).slice(0, 40);
      const cbox = $('[data-chat]', box);
      cbox.innerHTML = msgs.length ? `<div class="tblwrap"><table><thead><tr><th>${L('When', 'Când')}</th><th>${L('Table', 'Masă')}</th><th>${L('Player', 'Jucător')}</th><th>${L('Message', 'Mesaj')}</th><th></th></tr></thead><tbody>
        ${msgs.map(m => `<tr${m.del ? ' class="muted"' : ''}><td>${when(m.at)}</td><td>${esc(m.tname)}</td><td><a href="#/players/${encodeURIComponent(m.u)}">${esc(m.u)}</a></td><td>${m.del ? `<i>${L('removed', 'șters')}</i>` : esc(m.t)}</td>
          <td>${m.del ? '' : `<button class="btn btn-red btn-sm" data-chatdel="${esc(m.id)}" data-chattbl="${esc(m.table)}">${L('Remove', 'Șterge')}</button>`}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty">${L('No messages at the live tables yet.', 'Niciun mesaj la mesele live încă.')}</div>`;
    };
    box.addEventListener('click', async e => {
      const f = e.target.closest('[data-free]');
      if (f) {
        if (!await confirmBox(L('Free this seat?', 'Eliberezi locul?'), L(`${f.dataset.free} leaves the table. The money at the table goes back to the account by the rules of the game.`, `${f.dataset.free} pleacă de la masă. Banii de la masă revin în cont, după regulile jocului.`), L('Free the seat', 'Eliberează locul'))) return;
        f.disabled = true; try { await api('tableFree', { kind: f.dataset.fk, table: f.dataset.ft, username: f.dataset.free }); toast(L('Seat freed.', 'Loc eliberat.')); await paintNow(); } catch (err) { f.disabled = false; toast(err.message); } return;
      }
      const d = e.target.closest('[data-chatdel]'); if (!d) return;
      d.disabled = true;
      try { await api('chatDelete', { table: d.dataset.chattbl, id: d.dataset.chatdel }); toast(L('Message removed.', 'Mesaj șters.')); await paintNow(); }
      catch (err) { d.disabled = false; toast(err.message); }
    });
    const paintSlow = async () => {
      const { rows } = await api('slowRounds'); if (!document.contains(box)) return;
      const sec = v => v == null ? '—' : (v / 1000).toFixed(1) + ' s';
      $('[data-slow]', box).innerHTML = rows.length ? `<div class="tblwrap"><table><thead><tr><th>${L('When', 'Când')}</th><th>${L('Player', 'Jucător')}</th><th>${L('Game', 'Joc')}</th><th>${L('Phone', 'Telefon')}</th><th>${L('Server', 'Server')}</th><th>${L('Details', 'Detalii')}</th></tr></thead><tbody>
        ${rows.map(r => `<tr><td>${when(r.at)}</td><td><a href="#/players/${encodeURIComponent(r.u)}">${esc(r.u)}</a></td><td>${esc(r.game || '')}</td><td>${r.kind === 'client' ? sec(r.total) : '—'}</td><td>${sec(r.kind === 'client' ? r.srv : r.total)}</td>
          <td class="muted">${r.kind === 'client' ? esc([r.conn && L('network ', 'rețea ') + r.conn, r.retried && L('answer lost, asked again', 'răspuns pierdut, cerut din nou')].filter(Boolean).join(' · ')) : esc([r.cold && L('cold start', 'pornire la rece'), `login ${r.auth} · round ${r.round} · extras ${r.side} ms`, r.n != null && `${r.n} ${L('storage calls', 'apeluri stocare')}`, (r.top || []).join(', ')].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty">${L('No slow round recorded yet.', 'Nicio rundă lentă înregistrată încă.')}</div>`;
    };
    await Promise.all([paintNow(), paintSlow()]);
    liveT = setInterval(() => { if (!document.hidden && document.contains(box)) { paintNow().catch(() => {}); } }, 4000);
  } else if (tab === 'live') {
    const { live } = await api('tables');
    box.innerHTML = live.map(t => `<div class="card" style="margin-bottom:10px"><div class="row"><h2 class="grow">${esc(t.name)} <span class="muted">(${esc(t.id)})</span></h2><span class="muted">${cents(t.sb)} / ${cents(t.bb)} · ${t.on ? L('open', 'deschisă') : L('closed', 'închisă')}</span></div>
      <p>${t.hand ? `${L('Hand', 'Mâna')} #${t.hand.no} · ${esc(t.hand.id)} · ${esc(t.hand.street)} · ${L('pot', 'pot')} ${cents(t.hand.pot)}${t.hand.ended ? ' · ' + L('ended', 'încheiată') : ''}` : L('No hand running.', 'Nicio mână în desfășurare.')}</p>
      <div class="tblwrap"><table><thead><tr><th>${L('Seat', 'Loc')}</th><th>${L('Player', 'Jucător')}</th><th>${L('Stack', 'Stack')}</th></tr></thead><tbody>${(t.seats || []).map((x, i) => x ? `<tr><td>${i + 1}</td><td><a href="#/players/${encodeURIComponent(x.u)}">${esc(x.u)}</a>${x.sitOut ? ' · ' + L('sitting out', 'pauză') : ''}</td><td>${cents(x.stack)}</td></tr>` : '').join('') || `<tr><td colspan="3" class="muted">${L('Empty', 'Goală')}</td></tr>`}</tbody></table></div>
      <p class="muted">${L('Hole cards are never shown here.', 'Cărțile private nu apar aici.')}</p></div>`).join('');
  } else {
    const isR = tab === 'rounds';
    box.innerHTML = `<div class="card"><div class="row" style="gap:8px;flex-wrap:wrap"><input class="inp" style="max-width:200px" data-u placeholder="${L('Player', 'Jucător')}">${isR ? `<select class="inp" style="max-width:180px" data-g><option value="">${L('All games', 'Toate jocurile')}</option><option value="blackjack">Blackjack</option><option value="roulette">${L('Roulette', 'Ruletă')}</option><option value="poker">Poker</option></select>` : ''}<button class="btn btn-dark btn-sm" data-go>${L('Show', 'Afișează')}</button></div><div data-rows style="margin-top:10px"></div></div>`;
    const load = async () => {
      const j = await api(isR ? 'tableRounds' : 'tableOps', { username: $('[data-u]', box).value.trim() || null, game: $('[data-g]', box)?.value || null });
      const kind = { pk_in: L('Poker buy-in', 'Buy-in poker'), pk_out: L('Poker cash-out', 'Retur poker'), tdemo: L('Demo refill', 'Reîncărcare Demo') };
      $('[data-rows]', box).innerHTML = j.rows.length ? `<div class="tblwrap"><table><thead><tr><th>${L('When', 'Când')}</th><th>${L('Player', 'Jucător')}</th>${isR ? `<th>${L('Game', 'Joc')}</th><th>${L('Round', 'Rundă')}</th><th>${L('Stake', 'Miză')}</th><th>${L('Returned', 'Restituit')}</th><th>Net</th><th>${L('Detail', 'Detalii')}</th>` : `<th>${L('Operation', 'Operațiune')}</th><th>${L('Table', 'Masă')}</th><th>${L('Amount', 'Sumă')}</th><th>ID</th>`}</tr></thead><tbody>
        ${j.rows.map(r => isR ? `<tr><td>${dateTime(r.at)}</td><td><a href="#/players/${encodeURIComponent(r.username)}">${esc(r.username)}</a></td><td>${esc(r.game)}</td><td>${esc(r.meta?.round || '')}${r.meta?.table ? ' · ' + esc(r.meta.table) : ''}</td><td>${eur(r.stake)}</td><td>${eur(r.win)}</td><td>${eur(r.win - r.stake)}</td><td class="muted" style="font-size:12px">${r.game === 'roulette' ? L('ball ', 'bila ') + r.meta?.n : r.game === 'blackjack' ? esc((r.meta?.hands || []).map(h => h.cards.join(' ') + ' ' + h.result).join(' | ') + ' · D ' + (r.meta?.dealer || []).join(' ')) : L('seat ', 'loc ') + ((r.meta?.seat ?? 0) + 1)}</td></tr>`
          : `<tr><td>${dateTime(r.at)}</td><td><a href="#/players/${encodeURIComponent(r.username)}">${esc(r.username)}</a></td><td>${kind[r.kind] || esc(r.kind)}${r.meta?.why ? ' · ' + esc(r.meta.why) : ''}</td><td>${esc(r.meta?.table || '—')}</td><td>${eur(r.amount)}</td><td class="muted">${esc(r.meta?.tid || '')}</td></tr>`).join('')}</tbody></table></div>` : `<p class="muted">${L('Nothing yet.', 'Nimic încă.')}</p>`;
    };
    $('[data-go]', box).onclick = load; await load();
  }
}

// ---------------- r36: tournaments (events) and daily drops ----------------
// r37.14 what bonuses cost, level and birthday rewards, campaigns
async function bonusPage() {
  const c = shell(navName('bonuses')), s = await loadSettings(true), P = s.perks || {}, L = LR, sw = (k, on, tx) => `<div class="row" style="grid-column:1/-1"><label class="grow">${tx}</label><button class="switch" role="switch" data-psw="${k}" aria-checked="${!!on}" aria-label="${tx}"></button></div>`;
  const WHY = { 'Champion Wheel': 'Roata campionilor', 'Welcome package': 'Pachet de bun venit', 'Sign-up': 'Cadou la înscriere', 'Tournament prize': 'Premii de turneu', 'Daily Tournament': 'Turneu zilnic', 'VIP cashback': 'Cashback VIP', 'Symbol album': 'Album de simboluri', 'Cash drops': 'Premii surpriză', 'Gift calendar': 'Calendar de cadouri', 'Promo code': 'Coduri promo', 'Invite a friend': 'Invită un prieten', 'Level reward': 'Recompense de nivel', Birthday: 'Zi de naștere', Campaign: 'Campanii', Other: 'Altele' }, why = w => L(w, WHY[w] || w), GR = { new: L('New players (last 7 days)', 'Jucători noi (ultimele 7 zile)'), active: L('Active (played in the last 7 days)', 'Activi (au jucat în ultimele 7 zile)'), vip: L('VIP (above the first level)', 'VIP (peste primul nivel)'), all: L('Everyone', 'Toți') };
  c.innerHTML = `<div class="card" data-bc><div class="row"><h2 class="grow">${L('What bonuses cost', 'Cât te costă bonusurile')}</h2></div><div class="sup-tabs" data-bd>${[[1, L('Today', 'Azi')], [7, L('7 days', '7 zile')], [30, L('30 days', '30 de zile')], [90, L('90 days', '90 de zile')]].map(([d, t]) => `<button data-d="${d}" aria-selected="${d === 30}">${t}</button>`).join('')}</div><div data-bout><div class="empty">Loading…</div></div></div>
    <div class="card" data-perks style="margin-top:14px"><h2>${L('Level and birthday rewards', 'Recompense de nivel și de ziua de naștere')}</h2><p class="muted">${L('Paid in Bonus; the player collects them on the VIP page. Off until you turn them on. Levels already reached can be collected too, once each.', 'Se dau în Bonus; jucătorul le încasează din pagina VIP. Sunt oprite până le pornești tu. Se pot încasa și nivelurile atinse deja, o dată fiecare.')}</p><div class="form">${sw('lvOn', P.lvOn, L('Level rewards on', 'Recompense de nivel pornite'))}${s.vip.slice(1).map((t, i) => `<div><label class="lbl">${esc(t.name)} · ${int(t.at)} ${L('points', 'puncte')} (€)</label><input class="inp" type="number" min="0" max="5000" step="1" data-lv="${t.id}" value="${P.levels?.[t.id] ?? [5, 20, 50, 150][i] ?? 0}"></div>`).join('')}${sw('bdOn', P.bdOn, L('Birthday reward on', 'Recompensă de ziua de naștere pornită'))}<div><label class="lbl">${L('Birthday reward (€)', 'Recompensă de ziua de naștere (€)')}</label><input class="inp" type="number" min="0" max="1000" step="1" data-bdv value="${P.bd ?? 5}"></div></div><p class="muted">${L('Birthday: once a year, within 7 days, for accounts older than 30 days with a date of birth.', 'Ziua de naștere: o dată pe an, în cele 7 zile de după, pentru conturi mai vechi de 30 de zile care au data nașterii.')}</p><div class="row" style="justify-content:flex-end"><button class="btn btn-gold" data-psave>${L('Save rewards', 'Salvează recompensele')}</button></div></div>
    <div class="card" data-camp style="margin-top:14px"><h2>${L('Campaign for a group of players', 'Campanie pentru un grup de jucători')}</h2><p class="muted">${L('A message in their inbox, with or without a Bonus. Players with limits, on a break, self-excluded or blocked are always left out.', 'Un mesaj în căsuța lor, cu sau fără Bonus. Jucătorii cu limite, în pauză, autoexcluși sau blocați sunt mereu lăsați pe dinafară.')}</p><div class="form"><div><label class="lbl">${L('Group', 'Grup')}</label><select class="inp" data-cg>${Object.entries(GR).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div><div><label class="lbl">${L('Bonus for each (€, 0 = only the message)', 'Bonus pentru fiecare (€, 0 = doar mesajul)')}</label><input class="inp" type="number" min="0" max="100" step="0.5" value="0" data-ca></div><div style="grid-column:1/-1"><label class="lbl">${L('Title', 'Titlu')}</label><input class="inp" maxlength="60" data-ct></div><div style="grid-column:1/-1"><label class="lbl">${L('Message', 'Mesaj')}</label><textarea class="inp" rows="3" maxlength="180" data-cx></textarea></div></div><div class="row" style="justify-content:flex-end;margin-top:10px"><button class="btn btn-gold" data-ccheck>${L('Check who gets it', 'Vezi cine primește')}</button></div><div data-cl></div></div>`;
  const load = async d => { const o = $('[data-bout]'); try { const j = await api('bonusCosts', { days: d }), mx = Math.max(.01, ...j.daily.map(x => x.amount)), sh = j.house > 0 ? j.total / j.house * 100 : null; if (!o.isConnected) return;
    o.innerHTML = `<div class="kpis"><div class="kpi"><small>${L('Bonuses given', 'Bonusuri date')}</small><b class="num">${eur(j.total)}</b><span class="muted">${int(j.n)} ${L('times', 'ori')}</span></div><div class="kpi"><small>${L('Slots: house result', 'Păcănele: rezultatul casei')}</small><b class="num ${j.house >= 0 ? 'ok' : 'bad'}">${eur(j.house)}</b><span class="muted">${L('before bonuses', 'înainte de bonusuri')}</span></div><div class="kpi"><small>${L('Bonuses from the result', 'Bonusuri din rezultat')}</small><b class="num ${sh == null || sh > 50 ? 'bad' : 'ok'}">${sh == null ? '—' : sh.toFixed(0) + '%'}</b><span class="muted">${sh == null ? L('no profit to compare with', 'nu e profit cu care să compar') : sh > 50 ? L('more than half: look at the biggest ones', 'peste jumătate: uită-te la cele mai mari') : L('under half', 'sub jumătate')}</span></div></div>
      ${j.days > 1 ? `<div class="chart bcs">${j.daily.map(x => `<div class="col" title="${x.day}: ${eur(x.amount)}"><div class="bars"><i class="s" style="height:${x.amount / mx * 100}%"></i></div><small>${j.days < 31 && (j.days < 8 || +x.day.slice(8) % 5 === 0) ? x.day.slice(8) : ''}</small></div>`).join('')}</div>` : ''}
      ${j.rows.length ? `<div class="tblwrap"><table><thead><tr><th>${L('What', 'Ce')}</th><th class="r">${L('Cost', 'Cost')}</th><th class="r">%</th><th class="r">${L('Times', 'De câte ori')}</th><th class="r">${L('Players', 'Jucători')}</th></tr></thead><tbody>${j.rows.map(r => `<tr><td>${esc(why(r.why))}${r.fs ? `<div class="muted" style="font-size:12px">+ ${int(r.fs)} ${L('free spins (not in the sum)', 'rotiri gratuite (nu intră în sumă)')}</div>` : ''}</td><td class="r num"><b>${eur(r.amount)}</b></td><td class="r num">${j.total ? (r.amount / j.total * 100).toFixed(0) : 0}%</td><td class="r num">${int(r.n)}</td><td class="r num">${int(r.players)}</td></tr>`).join('')}</tbody></table></div>` : `<div class="empty">${L('No bonus was given in this time.', 'Nu s-a dat niciun bonus în perioada asta.')}</div>`}<p class="muted" style="font-size:13px">${L('The value when it was given. Bonus lost back at the games is not subtracted, and money added by hand by an admin is not counted.', 'Valoarea din momentul în care s-a dat. Bonusul pierdut înapoi la jocuri nu e scăzut, iar banii adăugați manual de un admin nu sunt numărați.')}${j.more ? ' ' + L('Only the newest 40,000 entries were counted.', 'S-au numărat doar cele mai noi 40.000 de înregistrări.') : ''}</p>`; } catch (e) { o.innerHTML = `<div class="empty">${esc(e.message)}</div>`; } };
  $('[data-bd]').onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; $$('[data-bd] button').forEach(x => x.setAttribute('aria-selected', String(x === b))); load(+b.dataset.d); }; load(30);
  $$('[data-psw]').forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true'))); const on = k => $(`[data-psw=${k}]`).getAttribute('aria-checked') === 'true';
  $('[data-psave]').onclick = e => save('perks', { lvOn: on('lvOn'), levels: Object.fromEntries($$('[data-lv]').map(i => [i.dataset.lv, +i.value || 0])), bdOn: on('bdOn'), bd: +$('[data-bdv]').value || 0 }, e.target);
  const list = async () => { const j = await api('camps').catch(() => ({ rows: [] })), o = $('[data-cl]'); if (o) o.innerHTML = j.rows.length ? `<h3 style="margin:14px 0 6px">${L('Sent campaigns', 'Campanii trimise')}</h3>${j.rows.map(x => `<div class="row" style="gap:10px;padding:8px 0;border-top:1px solid #ffffff1a"><span class="grow"><b>${esc(x.title || x.text.slice(0, 40))}</b><br><small class="muted">${when(x.at)} · ${esc(GR[x.group] || x.group)} · ${esc(x.by)}</small></span><span class="r num">${int(x.sent)} ${L('players', 'jucători')}<br><b>${eur(x.cost)}</b></span>${x.done ? `<button class="btn btn-sm btn-dark" data-cres="${x.id}">${L('Result', 'Rezultat')}</button>` : `<button class="btn btn-sm btn-gold" data-cgo="${x.id}">${L('Continue', 'Continuă')}</button>`}</div>`).join('')}` : ''; $$('[data-cgo]').forEach(b => b.onclick = () => run(b.dataset.cgo, b)); $$('[data-cres]').forEach(b => b.onclick = () => X2().then(m => m.campSheet(j.rows.find(x => x.id === b.dataset.cres), HX()))); }; list();
  const run = (id, btn) => busy(btn, async () => { let r; do r = await api('campRun', { id }); while (!r.done); toast(L(`Sent to ${r.sent} players · ${eur(r.cost)}`, `Trimis la ${r.sent} jucători · ${eur(r.cost)}`)); list(); });
  $('[data-ccheck]').onclick = e => busy(e.target, async () => { const v = { group: $('[data-cg]').value, amount: +$('[data-ca]').value || 0, title: $('[data-ct]').value, text: $('[data-cx]').value }; if (v.text.trim().length < 3) return toast(L('Write the message first.', 'Scrie întâi mesajul.'), 'red'); const p = await api('campPreview', v), n = Object.values(p.out).reduce((a, x) => a + x, 0); if (!p.n) return toast(L('No player is in this group.', 'Niciun jucător în grupul ăsta.'), 'red');
    if (await confirmBox(L('Send this campaign?', 'Trimiți campania?'), `${GR[v.group]}: ${int(p.n)} ${L('players', 'jucători')}. ${v.amount ? `${L('Bonus', 'Bonus')} ${eur(v.amount)} × ${p.n} = ${eur(p.cost)}.` : L('Message only, no cost.', 'Doar mesaj, fără cost.')} ${n ? `${L('Left out', 'Lăsați pe dinafară')}: ${n} (${L('limits, break, self-exclusion or block', 'limite, pauză, autoexcludere sau blocare')}).` : ''} ${L('It cannot be taken back.', 'Nu se poate anula.')}`, L('Send', 'Trimite'))) { const c = await api('campCreate', { ...v, expect: p.n }); await run(c.id); $('[data-ct]').value = $('[data-cx]').value = ''; } });
}
async function eventsPage() {
  const c = shell(navName('events'));
  const s = await loadSettings(true), ev = s.events || [], D = { on: false, games: [], pool: 200, chance: 150, prizes: [0.5, 1, 2, 5, 10, 25], minStake: 0.2, ...(s.drops || {}) };
  const TG = [['roulette', 'Roulette'], ['blackjack', 'Blackjack'], ['baccarat', 'Baccarat'], ['holdem', "Casino Hold'em"], ['wheel', 'Wheel show']];
  const dt = ms => { const d = new Date(ms - new Date().getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
  const card = (e, i) => `<div class="card" data-ev style="margin-bottom:12px"><div class="row"><b class="grow">${esc(e.name || 'New tournament')}</b><button class="switch" role="switch" data-on aria-checked="${e.on !== false}" aria-label="On"></button><button class="btn btn-sm btn-dark" data-del>Remove</button></div>
    <input type="hidden" data-k="id" value="${esc(e.id || '')}"><div class="form">
    <div><label class="lbl">Name (players see it)</label><input class="inp" data-k="name" maxlength="40" value="${esc(e.name || '')}"></div>
    <div><label class="lbl">Type</label><select class="inp" data-k="kind">${[['slots', 'Slots'], ['tables', 'Live tables']].map(([v, l]) => `<option value="${v}" ${e.kind === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label class="lbl">Ranking</label><select class="inp" data-k="metric">${[['mult', 'Best single win (× stake)'], ['win', 'Total winnings'], ['net', 'Net result']].map(([v, l]) => `<option value="${v}" ${e.metric === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
    <div><label class="lbl">Starts</label><input class="inp" type="datetime-local" data-k="start" value="${dt(e.start || Date.now())}"></div>
    <div><label class="lbl">Ends</label><input class="inp" type="datetime-local" data-k="end" value="${dt(e.end || Date.now() + 7 * 864e5)}"></div>
    <div><label class="lbl">Prizes € by place (comma separated)</label><input class="inp" data-k="prizes" value="${esc((e.prizes || [100, 50, 25]).join(', '))}"></div>
    <div><label class="lbl">Minimum stake per round (€)</label><input class="inp" type="number" step="0.1" min="0.1" data-k="minStake" value="${e.minStake ?? 0.2}"></div>
    <div style="grid-column:1/-1"><label class="lbl">Games</label><div class="chips" data-games>${(e.kind === 'tables' ? TG : catalog.map(g => [g.id, g.title])).map(([v, l]) => `<label class="chk"><input type="checkbox" value="${v}" ${(e.games || []).includes(v) ? 'checked' : ''}> ${esc(l)}</label>`).join('')}</div></div>
    <div style="grid-column:1/-1"><label class="lbl">Rules text (optional)</label><textarea class="inp" data-k="desc" maxlength="300" rows="2">${esc(e.desc || '')}</textarea></div></div></div>`;
  c.innerHTML = `<div class="notice">Tournaments: players see them on the Promotions page with a live leaderboard. Prizes are claimed by the players after the end: slot tournaments pay Bonus on the account, live-table tournaments pay Bonus too (r36.14: the tables play from the account balance). Results count from the start time; paid rounds only.</div>
    <div class="card" data-quick style="margin-top:12px"><h2>${LR('Tournament on one slot', 'Turneu pe o singură păcănea')}</h2><p class="muted">${LR('Choose the slot, how long it lasts and the prizes. It starts right away. Best win divided by the stake counts, so small and large stakes have the same chance.', 'Alege păcăneaua, cât durează și premiile. Pornește imediat. Contează cel mai bun câștig împărțit la miză, deci mizele mici și mari au aceeași șansă.')}</p>
      <div class="form"><div><label class="lbl">${LR('Slot', 'Păcăneaua')}</label><select class="inp" data-q="game">${[...catalog].filter(g => s.games[g.id]?.enabled !== false).sort((a, b) => a.title.localeCompare(b.title)).map(g => `<option value="${g.id}">${esc(g.title)}</option>`).join('')}</select></div>
      <div><label class="lbl">${LR('Lasts', 'Durează')}</label><select class="inp" data-q="h">${[[1, LR('1 hour', '1 oră')], [3, LR('3 hours', '3 ore')], [24, LR('1 day', '1 zi')], [72, LR('3 days', '3 zile')], [168, LR('7 days', '7 zile')]].map(([v, l]) => `<option value="${v}" ${v === 24 ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label class="lbl">${LR('Prizes € for places 1, 2, 3… (Bonus)', 'Premii € pentru locurile 1, 2, 3… (Bonus)')}</label><input class="inp" data-q="prizes" value="50, 25, 10"></div>
      <div><label class="lbl">${LR('Minimum stake (€)', 'Miza minimă (€)')}</label><input class="inp" type="number" step="0.1" min="0.1" data-q="min" value="0.2"></div></div>
      <div class="row" style="margin-top:10px"><span class="muted grow" data-qsum></span><button class="btn btn-gold" data-qgo>${LR('Start tournament', 'Pornește turneul')}</button></div></div>
    <div class="row" style="margin:12px 0"><h2 class="grow" style="font-size:20px">TOURNAMENTS</h2><button class="btn btn-dark btn-sm" data-addev>+ Add tournament</button><button class="btn btn-gold" data-saveev>Save tournaments</button></div>
    <div data-evs>${ev.map(card).join('') || '<div class="empty" data-none>No tournaments yet.</div>'}</div>
    <div class="card" style="margin-top:18px"><h2>Daily surprise drops</h2><div class="muted" style="margin-bottom:10px">Each paid spin on the chosen slots has a chance (1 in N) to drop a Bonus prize, until today's pool is used up. The pool restarts at 00:00 UTC. This is a promotion cost on top of the games' return.</div>
      <div class="form"><div class="row" style="grid-column:1/-1"><label class="grow">Drops on</label><button class="switch" role="switch" data-don aria-checked="${!!D.on}"></button></div>
      <div><label class="lbl">Daily pool (€)</label><input class="inp" type="number" min="1" data-d="pool" value="${D.pool}"></div>
      <div><label class="lbl">Chance: one drop in N paid spins</label><input class="inp" type="number" min="10" data-d="chance" value="${D.chance}"></div>
      <div><label class="lbl">Prize amounts € (picked at random)</label><input class="inp" data-d="prizes" value="${esc(D.prizes.join(', '))}"></div>
      <div><label class="lbl">Minimum stake (€)</label><input class="inp" type="number" step="0.1" min="0.1" data-d="minStake" value="${D.minStake}"></div>
      <div style="grid-column:1/-1"><label class="lbl">Slots</label><div class="chips" data-dgames>${catalog.map(g => `<label class="chk"><input type="checkbox" value="${g.id}" ${D.games.includes(g.id) ? 'checked' : ''}> ${esc(g.title)}</label>`).join('')}</div></div></div>
      <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn btn-gold" data-saved>Save drops</button></div></div>
    <div class="card" data-symalb style="margin-top:18px"><h2>${LR('Symbol album', 'Albumul de simboluri')}</h2><p class="muted">${LR('Players collect six symbols from every slot when those symbols win in a Real round. The rewards are off until you turn them on. Pages finished before that can be collected too.', 'Jucătorii strâng câte șase simboluri de la fiecare păcănea, când acestea câștigă într-o rundă pe Real. Recompensele sunt oprite până le pornești tu. Se pot încasa și paginile terminate înainte.')}</p>
      <div class="form"><div class="row" style="grid-column:1/-1"><label class="grow">${LR('Rewards on', 'Recompense pornite')}</label><button class="switch" role="switch" data-aon aria-checked="${!!s.symalbum?.on}" aria-label="${LR('Rewards on', 'Recompense pornite')}"></button></div>
      <div><label class="lbl">${LR('Bonus for a finished page (€)', 'Bonus pentru o pagină completă (€)')}</label><input class="inp" type="number" min="0" max="100" step="0.1" data-al="page" value="${s.symalbum?.page ?? 1}"></div>
      <div><label class="lbl">${LR('Bonus for the whole album (€)', 'Bonus pentru tot albumul (€)')}</label><input class="inp" type="number" min="0" max="10000" step="1" data-al="all" value="${s.symalbum?.all ?? 50}"></div></div>
      <div class="row" style="margin-top:10px"><span class="muted grow" data-asum></span><button class="btn btn-gold" data-savealb>${LR('Save album', 'Salvează albumul')}</button></div></div>`;
  const nOn = catalog.filter(g => s.games[g.id]?.enabled !== false).length, aSum = () => { const v = k => Math.max(0, +$(`[data-al=${k}]`).value || 0); $('[data-asum]').textContent = `${LR('The most one player can collect', 'Cel mult poate încasa un jucător')}: €${(nOn * v('page') + v('all')).toFixed(2)} (${nOn} ${LR('pages', 'pagini')})`; }; aSum(); $$('[data-al]').forEach(i => i.oninput = aSum);
  $('[data-aon]').onclick = e => e.currentTarget.setAttribute('aria-checked', String(e.currentTarget.getAttribute('aria-checked') !== 'true'));
  $('[data-savealb]').onclick = e => save('symalbum', { on: $('[data-aon]').getAttribute('aria-checked') === 'true', page: +$('[data-al=page]').value, all: +$('[data-al=all]').value }, e.target);
  const qv = k => $(`[data-q=${k}]`).value, qp = () => qv('prizes').split(/[,;\s]+/).map(Number).filter(x => x > 0), qSum = () => { $('[data-qsum]').textContent = `${LR('Prize fund', 'Total premii')}: €${qp().reduce((a, x) => a + x, 0).toFixed(2)}`; }; qSum(); $('[data-q=prizes]').oninput = qSum;
  $('[data-qgo]').onclick = async e => { const g = catalog.find(x => x.id === qv('game')), t = Date.now(), h = +qv('h'); await save('events', [...ev.filter(x => x.end > t - 14 * 864e5), { kind: 'slots', metric: 'mult', on: true, name: `${g.title} Cup`.slice(0, 40), desc: '', games: [g.id], start: t, end: t + h * 36e5, prizes: qp(), minStake: +qv('min') || .2 }], e.target); eventsPage(); };
  const bind = () => {
    $$('[data-ev] [data-on]').forEach(b => b.onclick = () => b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true')));
    $$('[data-ev] [data-del]').forEach(b => b.onclick = () => b.closest('[data-ev]').remove());
    $$('[data-ev] [data-k=kind]').forEach(sel => sel.onchange = () => { const el = sel.closest('[data-ev]'), cur = readEv(el); cur.kind = sel.value; cur.games = []; el.outerHTML = card(cur); bind(); });
  };
  const readEv = el => ({ ...Object.fromEntries($$('[data-k]', el).map(i => [i.dataset.k, i.value])), start: new Date($('[data-k=start]', el).value).getTime(), end: new Date($('[data-k=end]', el).value).getTime(),
    games: $$('[data-games] input:checked', el).map(i => i.value), on: $('[data-on]', el).getAttribute('aria-checked') === 'true' });
  bind();
  $('[data-addev]').onclick = () => { $('[data-none]')?.remove(); $('[data-evs]').insertAdjacentHTML('beforeend', card({ kind: 'slots', metric: 'mult', on: true, games: [] })); bind(); };
  $('[data-saveev]').onclick = e => save('events', $$('[data-ev]').map(readEv), e.target);
  $('[data-don]').onclick = e => e.currentTarget.setAttribute('aria-checked', String(e.currentTarget.getAttribute('aria-checked') !== 'true'));
  $('[data-saved]').onclick = e => save('drops', { ...Object.fromEntries($$('[data-d]').map(i => [i.dataset.d, i.value])), on: $('[data-don]').getAttribute('aria-checked') === 'true', games: $$('[data-dgames] input:checked').map(i => i.value) }, e.target);
}
