// r36.86: What's new. A framed card (Canva art) appears once after every update; the same list is in Menu → What's new.
// To announce an update, add an entry at the top. id only has to be new and sort after the previous one.
import { esc } from './ui.js';
import * as st from './store.js';
import { lang } from './i18n.js';
import { newsPic } from './newspics.js';
import { termsPending } from './legal.js';
const K = 'vg-news', K2 = 'vg-news2';
export const NEWS = [
  { id: '2026-12-27f', date: '27 December 2026', title: 'More safety for your account', cta: ['Open Security', '#/account/security'], items: [
    ['/assets/news/lock.webp', 'Lock the app', 'Fingerprint, face, PIN or password after a pause.'],
    ['/assets/news/search.webp', 'Search your history', 'By game, by day or by win.'],
    ['/assets/news/gift.webp', 'My bonuses', 'Every bonus you got and where it came from.']
  ] },
  { id: '2026-12-27e', date: '27 December 2026', title: 'Pictures for support', cta: ['Open my profile', '#/account/details'], items: [
    ['/assets/news/mask.webp', 'Hidden name', 'Other players see a number, not your name.'],
    ['/assets/news/camera.webp', 'Send a picture', 'Show support what you see on your phone.']
  ] },
  { id: '2026-12-27d', date: '27 December 2026', title: 'A live draw and more', cta: ['Play Keno Live', '#/instant/kenolive'], items: [
    ['/assets/tables/kenolive-cover.webp', 'Keno Live', 'Twenty numbers, one draw a minute.'],
    ['/assets/ui/cards.webp', 'Two boards', 'At poker, all-in: deal the rest twice.'],
    ['/assets/ui/trophy.webp', 'Your poker', 'Hands, wins and your best hand.'],
    ['/assets/ui/shield.webp', 'Hidden balance', 'Tap the eye next to your balance.']
  ] },
  { id: '2026-12-27c', date: '27 December 2026', title: 'Handy new things', cta: ['Open Security', '#/account/security'], items: [
    ['/assets/ui/shield.webp', 'Sign in faster', 'Your fingerprint or face instead of the password. Turn it on in Security.'],
    ['/assets/ui/cards.webp', 'Four-colour cards', 'Blue for diamonds, green for clubs. In Profile or at the table.'],
    ['/assets/ui/bell.webp', 'A seat for you', 'A full table can tell you when a seat is free.'],
    ['/assets/ui/coins.webp', 'Monthly statement', 'Your month in one PDF, in Game history.']
  ] },
  { id: '2026-12-27b', date: '27 December 2026', title: 'Horse races and new games', cta: ['See the games', '#/casino'], items: [
    ['/assets/tables/derby-cover.webp', 'Vegas Derby', 'Six horses, a race every minute.'],
    ['/assets/tables/rbingo-cover.webp', 'Reel Bingo', 'Ten turns to finish your lines.'],
    ['/assets/tables/stud-cover.webp', 'Red Dog and Vegas Stud', 'Two new card games.'],
    ['/assets/ui/gift.webp', 'Surprise me', 'A slot you have not played yet.']
  ] },
  { id: '2026-12-27a', date: '27 December 2026', title: 'Dealers, Omaha and duels', cta: ['See the games', '#/casino'], items: [
    ['/assets/tables/dealers/blackjack.webp', 'Dealers at the tables', 'They deal, react and call the result.'],
    ['/assets/tables/omaha-cover.webp', 'Omaha poker', 'Four cards in your hand.'],
    ['/assets/ui/trophy.webp', 'Slot duel', 'Two players, 20 spins each, no prize.'],
    ['/assets/ui/live.webp', 'Two tables at once', 'Roulette and baccarat on one screen.']
  ] },
  { id: '2026-12-26g', date: '26 December 2026', title: 'New rooms, sounds and charts', cta: ['See the live tables', '#/table/live'], items: [
    ['/assets/tables/baccarat-cover.webp', 'New rooms and sounds', 'Baccarat, Hold’em and poker remade.'],
    ['/assets/ui/m/grow.webp', 'My stats in charts', 'Your days, time and favourite games.'],
    ['/assets/ui/trophy.webp', 'Your place in view', 'See what you need for the next place.'],
    ['/assets/ui/cards.webp', 'One search for all', 'Finds tables and instant games too.']
  ] },
  { id: '2026-12-26f', date: '26 December 2026', title: 'Remade tables and promotions', cta: ['See the live tables', '#/table/live'], items: [
    ['/assets/tables/roulette-cover.webp', 'Tables remade', 'Roulette, blackjack and the wheel show.'],
    ['/assets/tables/blackjack-cover.webp', 'Turn your phone', 'Every table now fits sideways too.'],
    ['/assets/ui/live.webp', 'Playing now', 'See at once where the players are.'],
    ['/assets/ui/promo-daily.webp', 'New Promotions page', 'Everything that runs every day, in one place.']
  ] },
  { id: '2026-12-26e', date: '26 December 2026', title: 'New buttons, free tables', cta: ['See the live tables', '#/table/live'], items: [
    ['/assets/ui/btn/gold.webp', 'New buttons', 'Gold frames in every game.'],
    ['/assets/tables/blackjack-cover.webp', 'Tables free at once', 'When a player leaves, the seat is free.'],
    ['/assets/tables/poker-cover.webp', 'Poker chips come back', 'Also when you close the app.'],
    ['/assets/ui/live.webp', 'Volume bars', 'Wider and easier to set.']
  ] },
  { id: '2026-12-26d', date: '26 December 2026', title: 'A new look for the casino', cta: ['See the games', '#/casino'], items: [
    ['/assets/tables/crash-cover.webp', 'New covers', 'Every table, live and instant game.'],
    ['/assets/tables/dice3-cover.webp', 'New game screens', 'Bigger scenes and dice that really roll.'],
    ['/assets/tables/jacks-cover.webp', 'Painted cards', 'New Jacks, Queens and Kings at every table.'],
    ['/assets/tables/plinko-cover.webp', 'Win show', 'Coins and the amount when you win.']
  ] },
  { id: '2026-12-26c', date: '26 December 2026', title: 'Three cards, tickets, bingo', cta: ['See the games', '#/casino'], items: [
    ['/assets/tables/dt-cover.webp', 'New tables', 'Dragon Tiger and Vegas Three Card.'],
    ['/assets/tables/bingo-cover.webp', 'Vegas Bingo', 'One draw every five minutes, for everyone.'],
    ['/assets/tables/scratch-cover.webp', 'Scratch Cards', 'Six tickets to scratch with your finger.'],
    ['/img/icon-192.png', 'Română', 'The whole casino in Romanian. Menu, then Language.']
  ] },
  { id: '2026-12-26b', date: '26 December 2026', title: 'Six new instant games', cta: ['See the games', '#/casino'], items: [
    ['/assets/tables/jacks-cover.webp', 'Video poker', 'Vegas Jacks and Vegas Deuces.'],
    ['/assets/tables/keno-cover.webp', 'Vegas Keno, High Card', 'Pick numbers, guess the next card.'],
    ['/assets/tables/dice3-cover.webp', 'Lucky Line, Three Dice', 'Set your chance, or play the dice table.'],
    ['/img/skin/cat-fruits.webp', 'Symbol album', 'Six symbols to collect in every slot.']
  ] },
  { id: '2026-12-26a', date: '26 December 2026', title: 'Vegas Last Midnight', cta: ['Play now', '#/game/vegas-last-midnight'], items: [
    ['/assets/slots/vegas-last-midnight/symbols/lmmask.webp', 'The Masked Host', 'He throws Comets up to x1,000.'],
    ['/assets/slots/vegas-last-midnight/symbols/lmclock.webp', 'Midnight', 'The 4th fall breaks all cheap symbols.'],
    ['/assets/slots/vegas-last-midnight/symbols/lmorb-gold.webp', '15 free spins', 'The total multiplier keeps growing.'],
    ['/assets/ui/bell.webp', 'Golden Bells 10 and 6', 'Bigger Bells, and a board with six reels.']
  ] },
  { id: '2026-12-25g', date: '25 December 2026', title: 'Sixteen new slots', cta: ['Play Vegas Harbour Catch', '#/game/vegas-harbour-catch'], items: [
    ['/assets/slots/vegas-harbour-catch/symbols/hcman.webp', 'Harbour Catch, Cash Vault', 'Fish with prizes, three safes.'],
    ['/assets/slots/vegas-chilli-rush/symbols/crchilli.webp', 'Chilli Rush, Temple Fall', 'Rows burn, multipliers grow.'],
    ['/assets/slots/vegas-crimson-belfry/symbols/cbbell.webp', 'Crimson Belfry, Ruby Beat', 'And twelve more to try.'],
    ['/assets/ui/bell.webp', 'Cleaner sound', 'Also after you come back to the app.']
  ] },
  { id: '2026-12-25f', date: '25 December 2026', title: 'Eight big bonuses', cta: ['Play Vegas Treasure Dig 25', '#/game/vegas-treasure-dig-25'], items: [
    ['/assets/slots/vegas-treasure-dig-25/symbols/tdmap.webp', 'Treasure Dig 25', 'You dig until the third Rock.'],
    ['/assets/slots/vegas-mine-cart-20/symbols/mccart.webp', 'Mine Cart, Gold Magnet', 'Two new coin bonuses.'],
    ['/assets/slots/vegas-gold-train/symbols/gtdriver.webp', 'Gold Train, Rolling Ways', 'Up to 46,656 ways.'],
    ['/assets/slots/vegas-mask-thief-20/symbols/mtthief.webp', 'Mask Thief, Night Howl, Tower Climb', 'Bigger free spins.']
  ] },
  { id: '2026-12-25e', date: '25 December 2026', title: 'Sweets, honey, sevens', cta: ['Play Vegas Sugar Trail', '#/game/vegas-sugar-trail'], items: [
    ['/assets/slots/vegas-sugar-trail/symbols/stcaramel.webp', 'Sugar Trail', 'The Caramel leaves wilds where it walked.'],
    ['/assets/slots/vegas-honey-hive/symbols/hhqueen.webp', 'Honey Hive', 'Every Honey in a group doubles it.'],
    ['/assets/slots/vegas-ring-of-sevens-5/symbols/rgseven.webp', 'Ring of Sevens 5', 'Win, and the ring turns and pays again.'],
    ['/assets/slots/vegas-twin-tables-10/symbols/ttstar.webp', 'Twin Tables 10', 'Two tables share their stars.']
  ] },
  { id: '2026-12-25d', date: '25 December 2026', title: 'Eight new games', cta: ['Play Vegas Pharaoh Gate 20', '#/game/vegas-pharaoh-gate-20'], items: [
    ['/assets/slots/vegas-pharaoh-gate-20/symbols/pgpharaoh.webp', 'Pharaoh Gate 20', 'Two Gates stay, the rest spin again.'],
    ['/assets/slots/vegas-amazon-drum-20/symbols/adjaguar.webp', 'Amazon Drum 20', 'Free spins with the best symbols only.'],
    ['/assets/slots/vegas-giant-harvest-40/symbols/ghmelon.webp', 'Giant Harvest 40', 'Giant fruits fill four places.'],
    ['/assets/slots/vegas-dice-sum-10/symbols/dssix.webp', 'Dice Sum 10', 'Very low or very high sums pay.'],
    ['/assets/slots/vegas-kings-row-20/symbols/krking.webp', 'And four more', "Crowns, corners and diamonds."]
  ] },
  { id: '2026-12-25c', date: '25 December 2026', title: 'Wins that break', cta: ['Play Vegas Olimp Gates', '#/game/vegas-olimp-gates'], items: [
    ['/assets/slots/vegas-gem-quake/symbols/gqball.webp', 'Winners shatter', 'Winning symbols break into pieces.'],
    ['/assets/slots/vegas-olimp-gates/symbols/ogviolet.webp', 'The rest falls', 'Symbols above drop into the empty places.'],
    ['/assets/slots/vegas-bonanza/symbols/bnbanana.webp', 'Ten games', 'In every game with falling symbols.']
  ] },
  { id: '2026-12-25b', date: '25 December 2026', title: 'A safer account', cta: ['Open Security', '#/account/security'], items: [
    ['/assets/ui/m/verify.webp', 'Code from your phone', 'A stolen password alone will not open your account.'],
    ['/img/btn/history.webp', 'Limits that hold', 'A higher limit starts after 48 hours, a lower one now.'],
    ['/img/btn/language.webp', 'Rules in Romanian', 'Choose Română in the menu to read them.']
  ] },
  { id: '2026-12-25a', date: '25 December 2026', title: 'Four new games', cta: ['Play Vegas Gem Quake', '#/game/vegas-gem-quake'], items: [
    ['/assets/slots/vegas-gem-quake/symbols/gqball.webp', 'Gem Quake', 'Marked places multiply, up to x128.'],
    ['/assets/slots/vegas-alley-cats-20/symbols/achouse.webp', 'Alley Cats 20', 'Cat Houses stay for 12 free spins.'],
    ['/assets/slots/vegas-two-way-stars-20/symbols/twstar.webp', 'Two Way Stars 20', 'Lines pay from both sides.'],
    ['/assets/slots/vegas-lucky-hold-10/symbols/lhlock.webp', 'Lucky Hold 10', 'Wins lock, the rest spins again.']
  ] },
  { id: '2026-12-23j', date: '23 December 2026', title: 'Four new classics', cta: ['Play Vegas Crown Deal 10', '#/game/vegas-crown-deal-10'], items: [
    ['/assets/slots/vegas-crown-deal-10/symbols/cdcrown.webp', 'Crown Deal 10', 'Buy a spin with 1, 2 or 3 Crown reels.'],
    ['/assets/slots/vegas-hot-six-40/symbols/hsseven.webp', 'Hot Six 40', 'Six reels: six in a row pay most.'],
    ['/assets/slots/vegas-cash-ringer-20/symbols/crbell.webp', 'Cash Ringer 20', 'A Call Bell pays every Coin.'],
    ['/assets/slots/vegas-streak-sevens-5/symbols/sswild.webp', 'Streak Sevens 5', 'Win, spin again free, up to x10.']
  ] },
  { id: '2026-12-23i', date: '23 December 2026', title: 'Faster and easier', cta: ['See my best wins', '#/wins'], items: [
    ['/img/skin/switch.webp', 'Switch game', 'Change the slot without leaving the game.'],
    ['/img/skin/album.webp', 'My best wins', 'Your 20 best rounds, with replay.'],
    ['/img/skin/lite.webp', 'Light mode', 'Smoother on older phones. In your Profile.']
  ] },
  { id: '2026-12-23h', date: '23 December 2026', title: 'Six new games', cta: ['Play Vegas Bonanza', '#/game/vegas-bonanza'], items: [
    ['/assets/slots/vegas-bonanza/symbols/bnlolly.webp', 'Vegas Bonanza', 'Falling sweets and Orbs up to x2,500.'],
    ['/assets/slots/vegas-olimp-gates/symbols/ogstorm.webp', 'Vegas Olimp Gates', 'A total multiplier that grows.'],
    ['/assets/slots/vegas-pirate-choice-20/symbols/pccaptain.webp', 'Pirate Choice, Dragon Coins', 'Choose your spins, lock the Coins.'],
    ['/assets/slots/vegas-hot-chilli-30/symbols/hcchilli.webp', 'Joker Reels, Hot Chilli', 'Joker respins and Chilli reels.']
  ] },
  { id: '2026-12-23g', date: '23 December 2026', title: 'Every bonus is a show', cta: ['Play Vegas Golden Bells 40', '#/game/vegas-golden-bells-40'], items: [
    ['/assets/ui/win/bell.webp', 'New bonus scenes', 'Bells, Clovers, penalties, dice and the wheel.'],
    ['/assets/ui/win/bonus.webp', 'A big finish', 'Every bonus ends with its total in gold.'],
    ['/assets/ui/win/t-grand.webp', 'Four jackpot scenes', 'Mini, Minor, Major and Grand each have their own.']
  ] },
  { id: '2026-12-23f', date: '23 December 2026', title: 'Bigger, brighter wins', cta: ['Play Vegas Horseshoe 30', '#/game/vegas-horseshoe-30'], items: [
    ['/assets/ui/win/big.webp', 'New win screens', 'BIG, MEGA and EPIC WIN in moving 3D letters.'],
    ['/assets/ui/win/epic.webp', 'Watch it climb', 'A large win goes from BIG to MEGA to EPIC.'],
    ['/assets/ui/win/free.webp', 'Free spins in gold', 'New letters for the start and the total.']
  ] },
  { id: '2026-12-23e', date: '23 December 2026', title: 'A new look for free spins', cta: ['Play Vegas Desert Queen 20', '#/game/vegas-desert-queen-20'], items: [
    ['/assets/slots/vegas-star-signs-20/symbols/suncalm.webp', 'Every bonus has its own scene', 'New pictures for the free spins in 17 slots.'],
    ['/assets/slots/vegas-horseshoe-30/symbols/hsstable.webp', '4 symbols, 15 free spins', 'And 5 give 20, in 7 slots.'],
    ['/assets/slots/vegas-desert-queen-20/symbols/desertqueen.webp', 'Four new classics', 'Desert Queen, Splash Fruits, Ways 27, Star Signs.']
  ] },
  { id: '2026-12-23d', date: '23 December 2026', title: 'Eight classic slots', cta: ['Play Vegas Ruby Trio 5', '#/game/vegas-ruby-trio-5'], items: [
    ['/assets/slots/vegas-ruby-trio-5/symbols/rtseven.webp', 'Three-reel classics', 'Ruby Trio 5 and Retro Bars 1.'],
    ['/assets/slots/vegas-lucky-dice-20/symbols/golddie.webp', 'Dice and a prize wheel', 'Lucky Dice 20 and Fortune Wheel 10.'],
    ['/assets/slots/vegas-star-return-10/symbols/returnstar.webp', 'Stars, stacks and horseshoes', 'Star Return, Stacked Sevens, Horseshoe, Royal Stacks.'],
    ['/img/news/bell.webp', 'Safer sign-in', 'We tell you when a new device signs in to your account.']
  ] },
  { id: '2026-12-23c', date: '23 December 2026', title: 'Twenty-one new slots', cta: ['Play Vegas Solar Roar', '#/game/vegas-solar-roar'], items: [
    ['/assets/slots/vegas-solar-roar/symbols/sunlion.webp', '16 new worlds', 'Solar Roar, Lunar Pearl, Royal Gambit, Sapphire Noon and more.'],
    ['/assets/slots/vegas-golden-clover-40/symbols/goldclover.webp', 'Golden Clover and Bells', 'Clover 20, 40, 100 and Bells 20, 100, with COLLECT and +1.'],
    ['/img/news/bell.webp', 'You start the bonus', 'Every bonus waits for your START.'],
    ['/img/news/trophy.webp', 'Trophy and full screen', 'Stats, missions and replay. Turn the phone for wide reels.']
  ] }
];
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch {} };
// r37.27: two sources: the entries above (one with every update) and the ones the owner writes in the admin, in Romanian and English
const conf = () => st.conf().news || {}, auto = () => conf().auto !== false, say = v => v ? (lang() === 'ro' ? v.ro || v.en : v.en || v.ro) : '', day = t => new Date(t).toLocaleDateString('sv-SE', { timeZone: 'Europe/Bucharest' });
const own = () => (conf().list || []).map(e => ({ own: true, at: e.at, day: day(e.at), date: new Date(e.at).toLocaleDateString(lang() === 'ro' ? 'ro-RO' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), title: say(e.title), items: e.items.map(x => [newsPic(x.pic), say(x.h), say(x.p)]), cta: e.cta ? [say(e.cta), e.cta.link] : null }));
const built = () => auto() ? NEWS.map(n => ({ ...n, day: n.id.slice(0, 10) })) : [], all = () => [...own(), ...built()].sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : 0);
const newOwn = () => { const o = own()[0]; return o && o.at > (+get(K2) || 0) ? o : null; }, newBuilt = () => { const b = built()[0]; return b && b.id > get(K) ? b : null; };
const markOwn = () => { const o = own()[0]; if (o) put(K2, String(o.at)); }, markBuilt = () => put(K, NEWS[0].id), mark = () => { markOwn(); markBuilt(); };
export const newsUnread = () => newOwn() || newBuilt() ? 1 : 0;
const tr = n => n.own ? ' data-noro' : '', rows = n => n.items.map(([img, h, p]) => `<li><span class="nw-ic"><img src="${esc(img)}" alt="" width="52" height="52" draggable="false"></span><span><b>${esc(h)}</b>${p ? `<small>${esc(p)}</small>` : ''}</span></li>`).join('');
const card = (n, end) => `<div class="nw-in${n.items.length > 3 ? ' many' : n.items.length > 2 ? ' mid' : ''}"><small${tr(n)}>${esc(n.date)}</small><h2${tr(n)}>${esc(n.title)}</h2><ul${tr(n)}>${rows(n)}</ul><div class="nw-b">${n.cta ? `<a class="nw-btn red" href="${esc(n.cta[1])}" data-go><span${tr(n)}>${esc(n.cta[0])}</span></a>` : ''}${end}</div></div>`;
export const newsCard = () => `<a href="#/news"><img class="mic" src="/img/news/bell.webp" alt="" width="34" height="34" draggable="false">What's new${newsUnread() ? '<span class="nw-new">NEW</span>' : ''}<span class="chev"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></span></a>`;
// a brand-new visitor has just read the Terms and gets the welcome gift: the news waits in the menu for them
addEventListener('vg:terms', e => { if (e.detail.first) mark(); dispatchEvent(new HashChangeEvent('hashchange')); });

let open = false;
/** shows the card when there is something unread, the owner's own entry first; true = it is (or is about to be) on screen */
export function maybeNews(done) {
  if (open) return true;
  if (!newsUnread() || termsPending() || document.querySelector('.modal,.game,.rg-ov,.applock') || /^#\/(news|auth|page)/.test(location.hash)) return false;
  open = true; const n = newOwn() || newBuilt(), o = document.createElement('div');
  o.className = 'newsov'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', "What's new");
  o.innerHTML = `<div class="newsc"><button class="nw-x" data-x aria-label="Close">×</button>${card(n, '<button class="nw-btn dark" data-x><span>Got it</span></button>')}</div>`;
  const close = go => { n.own ? markOwn() : markBuilt(); open = false; o.remove(); removeEventListener('keydown', key); if (!go) done?.(); if (!newsUnread()) document.querySelectorAll('.nw-new').forEach(x => x.remove()); }, key = e => { if (e.key === 'Escape') close(); };
  o.onclick = e => { if (e.target === o || e.target.closest('[data-x]')) close(); else if (e.target.closest('[data-go]')) close(true); };
  addEventListener('keydown', key);
  const im = new Image(); im.onload = im.onerror = () => { if (document.querySelector('.game')) { open = false; return; } document.body.append(o); o.querySelector('[data-x]').focus({ preventScroll: true }); }; im.src = '/img/news/card.webp';
  return true;
}
export function newsPage(view) {
  mark(); const L = all();
  view.innerHTML = `<div class="narrow"><div class="backhead"><a href="#/menu" aria-label="Back" class="bkimg"><img src="/img/header/inapoi.webp" alt="" draggable="false"></a><h1>What's new</h1></div>${L.length ? L.map(n => `<div class="newsc page">${card(n, '')}</div>`).join('') : '<div class="card empty">Nothing new right now.</div>'}</div>`;
}
