// SLOTS_REGISTRY: theme and artwork paths for every slot.
// To use your own art for a slot, put the files in assets/slots/<gameId>/ and list them in
// assets/slots/manifest.json (see assets/slots/README.md). Files not listed there are never
// requested; the built-in CSS art is shown instead.
import { GAMES } from './data.js';
import { resolveSymbol } from './engine5/assets.js';

// Dark themed interiors. bg: game backdrop; reel: reel window; frame: frame tint; glow: payline glow.
export const THEMES = {
  crimson: { name: 'Crimson Velvet', bg: 'radial-gradient(80% 50% at 50% 28%,#7a0f16 0,#3a0509 45%,#120203 80%)', reel: 'radial-gradient(120% 90% at 50% 0,#3d0a0f,#1a0306 70%)', pattern: 'repeating-linear-gradient(45deg,#ffffff06 0 2px,transparent 2px 12px)', glow: '#ffd34a' },
  ember: { name: 'Emerald Fire', bg: 'radial-gradient(80% 50% at 50% 28%,#0f5a2c 0,#06301a 45%,#020d06 80%)', reel: 'radial-gradient(120% 90% at 50% 100%,#5a1a04 0,#1d0b03 55%,#0a0502 100%)', pattern: 'radial-gradient(circle at 50% 120%,#ff6a0033,transparent 60%)', glow: '#ff9a3c' },
  temple: { name: 'Golden Temple', bg: 'radial-gradient(80% 50% at 50% 28%,#6b4a12 0,#2e1c06 45%,#0d0803 80%)', reel: 'linear-gradient(#20160a,#0d0904)', pattern: 'repeating-linear-gradient(90deg,#f5b82e0d 0 1px,transparent 1px 22px),repeating-linear-gradient(0deg,#f5b82e0d 0 1px,transparent 1px 22px)', glow: '#ffe07d' },
  olympus: { name: 'Olympus Sky', bg: 'radial-gradient(80% 50% at 50% 28%,#2a3fa0 0,#141b55 45%,#05071a 80%)', reel: 'radial-gradient(120% 90% at 50% 0,#1b2366,#080a24 70%)', pattern: 'radial-gradient(circle at 30% 20%,#9fd0ff22,transparent 40%)', glow: '#9fd0ff' },
  reef: { name: 'Deep Reef', bg: 'radial-gradient(80% 50% at 50% 28%,#0b6f7a 0,#053640 45%,#010f14 80%)', reel: 'linear-gradient(#063540,#01141a)', pattern: 'radial-gradient(circle at 20% 80%,#7ff7ff1a,transparent 30%),radial-gradient(circle at 80% 30%,#7ff7ff14,transparent 25%)', glow: '#7ff7ff' },
  candy: { name: 'Sugar Vegas', bg: 'radial-gradient(80% 50% at 50% 28%,#a3125e 0,#4b0730 45%,#14020c 80%)', reel: 'radial-gradient(120% 90% at 50% 0,#4b0a36,#1a0313 70%)', pattern: 'radial-gradient(circle at 25% 25%,#ffffff10 2px,transparent 3px)', glow: '#ff9ad5' },
  neon: { name: 'Neon Night', bg: 'radial-gradient(80% 50% at 50% 28%,#4a1a8a 0,#1e0a40 45%,#07030f 80%)', reel: 'linear-gradient(#170833,#07030f)', pattern: 'repeating-linear-gradient(0deg,#b07aff0d 0 1px,transparent 1px 6px)', glow: '#d6a8ff' },
  royal: { name: 'Royal Gold', bg: 'radial-gradient(80% 50% at 50% 28%,#8a5a0a 0,#3a2304 45%,#0f0902 80%)', reel: 'radial-gradient(120% 90% at 50% 0,#3a2304,#120a02 70%)', pattern: 'repeating-conic-gradient(from 0deg at 50% 0,#f5b82e08 0 6deg,transparent 6deg 12deg)', glow: '#ffe07d' }
};

// themed backdrops (Canva-generated, original): used when a game has no background of its own
const THEME_BG = { temple: 'temple', crimson: 'velvet', ember: 'velvet', royal: 'palace', olympus: 'palace', neon: 'neon', reef: 'reef', candy: 'candy' };
// per-game override of the theme backdrop
const GAME_BG = { 'golden-bell-deluxe': 'lanterns', '40-golden-bells': 'lanterns', 'lucky-clover-link': 'jungle', 'clover-stacks': 'jungle' };
const bgKey = (id) => GAME_BG[id] || THEME_BG[BY_ID[id] || 'crimson'];
const BY_ID = {
  'royal-crown-40': 'crimson', 'crown-of-sevens': 'crimson', 'ruby-classic-15': 'crimson',
  'blazing-sevens': 'ember', 'cherry-inferno': 'ember', 'super-hot-20': 'ember', 'hot-melon-5': 'ember', 'lucky-lemons': 'ember',
  'desert-scroll': 'temple', 'treasure-vault': 'temple', 'golden-bell-deluxe': 'royal', '40-golden-bells': 'royal',
  'thunder-peak': 'olympus', 'diamond-fortune': 'olympus', 'midnight-diamonds': 'olympus',
  'big-catch-reels': 'reef', 'fruit-fiesta': 'reef', 'grape-escape': 'reef',
  'candy-cascade': 'candy', 'neon-sevens': 'neon', 'vegas-nights-40': 'neon', 'star-burst-20': 'neon',
  'lucky-clover-link': 'ember', 'clover-stacks': 'ember',
  'golden-book': 'temple', 'blazing-fruits': 'ember', 'regal-crown': 'crimson', 'crown-bell-link-40': 'neon', 'sweet-tumble': 'candy', 'burning-hot-vegas': 'ember',
  'burning-vegas-20': 'ember', 'burning-vegas-40': 'ember', 'burning-vegas-100': 'ember', 'shining-vegas-10': 'ember', 'vegas-golden-bells-40': 'royal', 'vegas-golden-bells-20': 'royal', 'vegas-golden-bells-100': 'royal', 'vegas-golden-bells-10': 'royal', 'vegas-golden-bells-6': 'royal', 'vegas-golden-clover-40': 'royal', 'vegas-golden-clover-20': 'royal', 'vegas-golden-clover-100': 'royal',
  'vegas-frost-vault': 'olympus', 'vegas-magma-grove': 'crimson', 'vegas-final-whistle': 'ember', 'vegas-velvet-orbit': 'neon',   // r36.88: the 27-slot collection, pack 1
  'vegas-rose-bazaar': 'neon', 'vegas-onyx-avenue': 'crimson', 'vegas-comet-atlas': 'reef', 'vegas-raven-prism': 'olympus',   // pack 2
  'vegas-clover-forge': 'royal', 'vegas-oath-of-steel': 'crimson', 'vegas-dune-clock': 'reef', 'vegas-ember-codex': 'ember',   // r36.90: pack 3
  'vegas-solar-roar': 'ember', 'vegas-royal-gambit': 'neon', 'vegas-sapphire-noon': 'reef', 'vegas-lunar-pearl': 'neon',
  'vegas-ruby-trio-5': 'crimson', 'vegas-stacked-sevens-40': 'ember', 'vegas-star-return-10': 'reef', 'vegas-lucky-dice-20': 'royal', 'vegas-fortune-wheel-10': 'crimson', 'vegas-horseshoe-30': 'ember', 'vegas-royal-stacks-100': 'neon', 'vegas-retro-bars-1': 'crimson',
  'vegas-desert-queen-20': 'ember', 'vegas-splash-fruits-20': 'reef', 'vegas-ways-27': 'crimson', 'vegas-star-signs-20': 'neon', 'vegas-bonanza': 'candy', 'vegas-olimp-gates': 'olympus', 'vegas-last-midnight': 'temple', 'vegas-pirate-choice-20': 'temple', 'vegas-dragon-coins-20': 'crimson', 'vegas-joker-reels-5': 'neon', 'vegas-hot-chilli-30': 'ember', 'vegas-cherry-tide': 'reef', 'vegas-jungle-slice': 'reef', 'vegas-neon-pulse': 'neon', 'vegas-chilli-rush': 'ember', 'vegas-ruby-beat': 'crimson', 'vegas-lemon-flare': 'ember', 'vegas-plume-of-dawn': 'temple', 'vegas-cobalt-crater': 'neon', 'vegas-amethyst-court': 'royal', 'vegas-crimson-belfry': 'crimson', 'vegas-sevens-ladder-5': 'ember', 'vegas-royal-fruits-20': 'crimson', 'vegas-harbour-catch': 'reef', 'vegas-temple-fall': 'temple', 'vegas-wild-safari': 'ember', 'vegas-cash-vault': 'royal', 'vegas-rolling-ways': 'crimson', 'vegas-gold-train': 'ember', 'vegas-night-howl': 'reef', 'vegas-mask-thief-20': 'crimson', 'vegas-tower-climb-20': 'royal', 'vegas-mine-cart-20': 'ember', 'vegas-gold-magnet-25': 'neon', 'vegas-treasure-dig-25': 'temple', 'vegas-twin-tables-10': 'crimson', 'vegas-ring-of-sevens-5': 'ember', 'vegas-sugar-trail': 'candy', 'vegas-honey-hive': 'ember', 'vegas-four-corners-20': 'crimson', 'vegas-blue-diamonds-5': 'neon', 'vegas-pharaoh-gate-20': 'temple', 'vegas-amazon-drum-20': 'reef', 'vegas-giant-harvest-40': 'ember', 'vegas-dice-sum-10': 'reef', 'vegas-twin-crowns-10': 'royal', 'vegas-kings-row-20': 'crimson', 'vegas-two-way-stars-20': 'neon', 'vegas-lucky-hold-10': 'crimson', 'vegas-alley-cats-20': 'reef', 'vegas-gem-quake': 'royal', 'vegas-crown-deal-10': 'crimson', 'vegas-hot-six-40': 'ember', 'vegas-cash-ringer-20': 'royal', 'vegas-streak-sevens-5': 'neon'   // r36.91: pack 4
};

let available = new Set(), frames = {}, gamesManifest = null;
export async function loadManifest() {
  const pre = { slots: window.__pre?.slots, games: window.__pre?.games }; if (window.__pre) window.__pre.slots = window.__pre.games = null;   // each early answer is used once
  try { const r = await (pre.slots || fetch('assets/slots/manifest.json', { cache: 'no-cache' })); if (r.ok) { const j = await r.json(); available = new Set(j.files || []); frames = j.frames || {}; } } catch {}
  try { const r = await (pre.games || fetch('assets/games/manifest.json', { cache: 'no-cache' })); if (r.ok) gamesManifest = await r.json(); } catch {}
}
const has = p => available.has(p);
// r36.99: in light mode the small copy of a picture is used where there is one
const small = p => { const s = p.replace(/\.webp$/, '-s.webp'); return document.documentElement.classList.contains('lite') && has(s) ? s : p; };

// r37.20 covers the owner uploaded from the admin: { game: version }
let OWN = {}; export const setCovers = m => { OWN = m || {}; }; export const ownCover = id => OWN[id] ? `api/cover?g=${encodeURIComponent(id)}&v=${OWN[id]}` : null;
export function entry(g) {
  // r36.24: g.art = another game's art folder (the Burning Vegas family shares one); the cover can still be the game's own
  const art = g.art || g.id, base = `assets/slots/${art}/`, own = `assets/slots/${g.id}/`, abs = p => p ? '/' + p : null;
  const symbols = {};
  // r36.79 extraSyms: pictures used only in a bonus (Vegas Golden Bells 40: the purple jackpot Bell)
  for (const s of [...g.set, 'clover', 'star', 'dollar', ...(g.extraSyms || [])]) { const p = `${base}symbols/${s}.webp`; if (has(p)) symbols[s] = p; }
  if (gamesManifest?.games[g.id]) for (const s of Object.keys(gamesManifest.games[g.id].symbols)) if (!(symbols[s] = has(`${own}symbols/${s}.webp`) ? '/' + `${own}symbols/${s}.webp` : null)) symbols[s] = '/' + resolveSymbol(gamesManifest, g.id, s).src.replace(/^\//, '');   // the five engine5 games: art from the games manifest
  return {
    theme: THEMES[BY_ID[g.id] || 'crimson'],
    themeId: BY_ID[g.id] || 'crimson',
    coverImage: ownCover(g.id) || (has(own + 'cover.webp') ? small(own + 'cover.webp') : has(base + 'cover.webp') ? small(base + 'cover.webp') : null),
    reelBackground: has(base + 'reels.webp') ? '/' + base + 'reels.webp' : null,
    background: has(own + 'background.webp') ? '/' + small(own + 'background.webp') : has(base + 'background.webp') ? '/' + small(base + 'background.webp') : (bgKey(g.id) ? `/assets/games/bg/theme-${bgKey(g.id)}.webp` : null),
    backgroundWide: has(own + 'background-wide.webp') ? '/' + own + 'background-wide.webp' : null,   // r36.88: a phone on its side and computers
    freeScene: has(own + 'free.webp') ? '/' + own + 'free.webp' : null,   // r36.95: the picture of the free spins
    logo: has(own + 'logo.webp') ? '/' + own + 'logo.webp' : null,   // r37.01: the name of the game as a picture
    symbolImages: symbols,
    frame: frames[g.id] && has(own + 'frame.webp') ? { img: '/' + own + 'frame.webp', ...frames[g.id] } : frames[art] && has(base + 'frame.webp') ? { img: '/' + base + 'frame.webp', ...frames[art] } : null
  };
}
export const SLOTS_REGISTRY = new Proxy({}, { get: (_, id) => { const g = GAMES.find(x => x.id === id); return g ? entry(g) : undefined; } });
