import { CAL } from './cal.js';
import META from './v2/meta.js';   // lobby-only summary of the v2 rules (tools/gen-meta.mjs)
// Catalog, jackpots, missions, wheel and VIP data for the Vegas Games demo.
// All titles and studios are originals of this demo.

const FRUITS = ['cherry', 'lemon', 'orange', 'plum', 'grapes', 'melon'];
const CLASSIC = [...FRUITS, 'bell', 'seven'];
const FULL = [...CLASSIC, 'crown', 'diamond'];

export const STUDIOS = ['Vegas Games Studio', 'Crown Reels', 'Lucky Forge', 'Golden Arcade'];

export const CATEGORIES = [
  { id: 'all', name: 'All Slots' },
  { id: 'classic', name: 'Classic Fruits' },
  { id: 'ways', name: '243 Ways' },
  { id: 'grid', name: 'Tumbles & Clusters' },
  { id: 'bonus', name: 'Bonus Picks' },
  { id: 'high', name: 'High Volatility' },
  { id: 'fav', name: 'Favorites' }
];

// Quick filters shown as circles on the home page.
export const QUICK = [
  { id: 'all', name: 'Slots', icon: 'seven' },
  { id: 'classic', name: 'Fruits', icon: 'cherry' },
  { id: 'crown', name: 'Crown', icon: 'crown' },
  { id: 'clover', name: 'Clover', icon: 'clover' },
  { id: 'diamond', name: 'Diamond', icon: 'diamond' }
];

// scale: pay multiplier from scripts/calibrate.mjs (keeps every game at about the same return).
// buyCost: Buy Bonus price as a multiple of the stake, from the same script.
const BV_SET = ['cherry', 'lemon', 'orange', 'plum', 'grape', 'watermelon', 'seven'];   // r36.24: the Burning Vegas family
const G = (id, title, studio, o) => ({
  id, title, studio, lines: 20, mode: 'lines', vol: 'med', set: CLASSIC, wild: false, expand: false, wildCount: 0,
  scatter: 'star', scatterCount: 2, freeSpins: false, buy: false, jackpot: 'bells', tags: ['classic'],
  badge: '', icon: 'seven', colors: ['#7a0b10', '#2a0204'], ...o,
  scale: CAL[id]?.scale ?? 1, buyCost: CAL[id]?.buy ?? 0
});

export const GAMES = [
  G('royal-crown-40', 'Royal Crown 40', 'Crown Reels', { lines: 40, set: FULL, icon: 'crown', colors: ['#c2410c', '#4a0d02'], jackpot: 'cards', scatter: 'dollar', scatterCount: 2, freeSpins: true, badge: 'HOT', tags: ['classic'] }),
  // r36.10: classic 5-line fruit slot with an expanding clover wild and two scatters. r36.24: renamed Burning Vegas 5 by the
  // owner (the id stays, so history and links keep working), plus the same game on 20, 40 and 100 lines (all 5×3, same art,
  // same total stake; the smallest stake is 1 cent per line). Names chosen by the owner; to verify legally before a commercial launch.
  G('burning-hot-vegas', 'Burning Vegas 5', 'Vegas Games Studio', { lines: 5, set: BV_SET, wild: true, expand: true, wildCount: 3, icon: 'seven', colors: ['#dc2626', '#3b0505'], jackpot: 'bells', badge: 'NEW', vol: 'low', tags: ['classic'], fx: 'fire', skin: 'fire' }),
  // r36.25: Shining Vegas 10 — a classic crown fruit slot (10 lines, crown wild on reels 2-4 that fills its reel in a winning
  // line, Stars and Dollars). Inspired by a classic format the owner showed; own name (chosen by the owner; to verify
  // legally before a commercial launch), own paytable, own Canva art and synthesized sounds.
  G('shining-vegas-10', 'Shining Vegas 10', 'Vegas Games Studio', { lines: 10, set: ['cherry', 'lemon', 'orange', 'plum', 'bell', 'grape', 'watermelon', 'seven'], wild: true, expand: true, wildCount: 3, icon: 'crown', colors: ['#f59e0b', '#4a0a05'], jackpot: 'cards', badge: 'NEW', vol: 'low', tags: ['classic'], fx: 'crownfire', skin: 'crown' }),
  // r36.78: Vegas Golden Bells 40 — 5x4, 40 lines, Crown wild on reels 2-4, Stars and Dollars, Golden Bell hold & respin paying
  // the Vegas Golden Bell jackpots, Reels Booster. Mechanics inspired by a game the owner showed; own name (chosen by the owner;
  // to verify legally before a commercial launch), own lines, paytable, Canva art and sounds. Starts in Vegas Golden Bell (jpHome).
  G('vegas-golden-bells-40', 'Vegas Golden Bells 40', 'Vegas Games Studio', { lines: 40, set: ['cherry', 'lemon', 'orange', 'plum', 'grape', 'watermelon', 'bar', 'seven'], extraSyms: ['goldbell-jp'], wild: true, expand: true, wildCount: 3, fx: 'crownfire', fullFrame: true, icon: 'bell', colors: ['#f59e0b', '#4a0a05'], jackpot: 'bells', jpHome: 'bell', badge: 'NEW', vol: 'high', tags: ['classic', 'high'], skin: 'crown' }),
  G('vegas-golden-bells-10', 'Vegas Golden Bells 10', 'Vegas Games Studio', { lines: 10, set: ['cherry', 'lemon', 'orange', 'plum', 'grape', 'watermelon', 'bar', 'seven'], extraSyms: ['goldbell-jp'], art: 'vegas-golden-bells-40', wild: true, expand: true, wildCount: 3, fx: 'crownfire', fullFrame: true, icon: 'bell', colors: ['#3b82f6', '#050d2e'], jackpot: 'bells', jpHome: 'bell', badge: 'NEW', vol: 'high', tags: ['classic', 'high'], skin: 'crown' }),
  G('vegas-golden-bells-6', 'Vegas Golden Bells 6', 'Vegas Games Studio', { lines: 20, set: ['cherry', 'lemon', 'orange', 'plum', 'grape', 'watermelon', 'bar', 'seven'], extraSyms: ['goldbell-jp'], art: 'vegas-golden-bells-40', wild: true, expand: true, wildCount: 4, fx: 'crownfire', fullFrame: true, icon: 'bell', colors: ['#3b82f6', '#050d2e'], jackpot: 'bells', jpHome: 'bell', badge: 'NEW', vol: 'high', tags: ['classic', 'high'], skin: 'crown' }),
  G('vegas-golden-bells-20', 'Vegas Golden Bells 20', 'Vegas Games Studio', { lines: 20, set: ['cherry', 'lemon', 'orange', 'plum', 'grape', 'watermelon', 'bar', 'seven'], extraSyms: ['goldbell-jp'], art: 'vegas-golden-bells-40', wild: true, expand: true, wildCount: 3, fx: 'crownfire', fullFrame: true, icon: 'bell', colors: ['#3b82f6', '#050d2e'], jackpot: 'bells', jpHome: 'bell', badge: 'NEW', vol: 'high', tags: ['classic', 'high'], skin: 'crown' }),
  G('vegas-golden-bells-100', 'Vegas Golden Bells 100', 'Vegas Games Studio', { lines: 100, set: ['cherry', 'lemon', 'orange', 'plum', 'grape', 'watermelon', 'bar', 'seven'], extraSyms: ['goldbell-jp'], art: 'vegas-golden-bells-40', wild: true, expand: true, wildCount: 3, fx: 'crownfire', fullFrame: true, icon: 'bell', colors: ['#a855f7', '#1c0533'], jackpot: 'bells', jpHome: 'bell', minBet: 1, badge: 'NEW', vol: 'med', tags: ['classic', 'high'], skin: 'crown' }),
  G('vegas-golden-clover-40', 'Vegas Golden Clover 40', 'Vegas Games Studio', { lines: 40, set: ['cherry', 'lemon', 'orange', 'plum', 'grape', 'watermelon', 'bar', 'seven'], extraSyms: ['goldclover-jp'], wild: true, expand: true, wildCount: 3, fx: 'crownfire', fullFrame: true, icon: 'clover', colors: ['#22c55e', '#03200d'], jackpot: 'bells', jpHome: 'vegas', badge: 'NEW', vol: 'high', tags: ['classic', 'high'], skin: 'crown' }),
  // r36.88: Clover 20 and 100, and pack 1 of the 27-slot collection (art brief by the owner, all art made in Canva)
  ...[[20, 'high', ['#14b8a6', '#03201d'], .1], [100, 'med', ['#84cc16', '#0d1a02'], 1]].map(([n, vol, colors, minBet]) => G(`vegas-golden-clover-${n}`, `Vegas Golden Clover ${n}`, 'Vegas Games Studio', { lines: n, set: ['cherry', 'lemon', 'orange', 'plum', 'grape', 'watermelon', 'bar', 'seven'], extraSyms: ['goldclover-jp'], art: 'vegas-golden-clover-40', wild: true, expand: true, wildCount: 3, fx: 'crownfire', fullFrame: true, icon: 'clover', colors, jackpot: 'bells', jpHome: 'vegas', minBet, badge: 'NEW', vol, tags: ['classic', 'high'], skin: 'crown' })),
  G('vegas-frost-vault', 'Vegas Frost Vault', 'Vegas Games Studio', { fullFrame: true, frameRoom: true, mode: 'grid', set: ['icegem', 'greengem', 'ambergem', 'rubygem', 'topazgem', 'icecrystal', 'vaultkey', 'icecrown', 'glacier'], extraSyms: ['vaultdoor', 'frostorb'], icon: 'diamond', colors: ['#38bdf8', '#04142e'], jackpot: 'cards', minBet: .2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  G('vegas-magma-grove', 'Vegas Magma Grove', 'Vegas Games Studio', { lines: 20, set: ['magmalemon', 'magmalime', 'magmapeach', 'magmaplum', 'magmagrape', 'amberseed', 'basaltwedge', 'lavacherry', 'pomegranate', 'lavaorange'], extraSyms: ['volcano', 'sunmedal'], fx: 'crownfire', icon: 'orange', colors: ['#f97316', '#1c0a03'], jackpot: 'cards', minBet: .2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  G('vegas-final-whistle', 'Vegas Final Whistle', 'Vegas Games Studio', { lines: 25, set: ['cornerflag', 'cards', 'scarf', 'shirt', 'stopwatch', 'gloves', 'whistle', 'boot'], extraSyms: ['cup', 'medal', 'football', 'football-jp'], fullFrame: true, frameRoom: true, icon: 'star', colors: ['#10b981', '#03170f'], jackpot: 'bells', jpHome: 'vegas', minBet: .5, badge: 'NEW', vol: 'med', tags: ['bonus', 'high'] }),
  G('vegas-velvet-orbit', 'Vegas Velvet Orbit', 'Vegas Games Studio', { lines: 20, set: ['musicnote', 'enamelfan', 'moonpearl', 'bluestar', 'pinkheart', 'lozenge', 'headphones', 'microphone', 'cocktail', 'vinyl'], extraSyms: ['discoball'], icon: 'star', colors: ['#a855f7', '#1a0524'], jackpot: 'cards', minBet: .2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  // r36.89: pack 2
  G('vegas-rose-bazaar', 'Vegas Rose Bazaar', 'Vegas Games Studio', { lines: 20, set: ['lemoncandy', 'mintleaf', 'violetcookie', 'cherrycandy', 'apricot', 'baklava', 'rosejelly', 'teapot', 'pistachio', 'rosebowl'], extraSyms: ['rosebud', 'lantern'], icon: 'star', colors: ['#ec4899', '#062a2c'], jackpot: 'cards', minBet: 0.2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  G('vegas-onyx-avenue', 'Vegas Onyx Avenue', 'Vegas Games Studio', { lines: 10, set: ['neonlemon', 'neonplum', 'nightcherry', 'bluediamond', 'rubyheart', 'chromebell', 'redchip', 'onyxspade', 'chromering', 'onyxseven'], extraSyms: ['neonstar', 'onyxdie'], icon: 'seven', colors: ['#ef4444', '#0a0304'], jackpot: 'cards', minBet: 0.1, badge: 'NEW', vol: 'med', tags: ['bonus', 'high'] }),
  G('vegas-comet-atlas', 'Vegas Comet Atlas', 'Vegas Games Studio', { lines: 40, set: ['pearlmoon', 'bluestargem', 'greencrystal', 'redplanet', 'silvermoon', 'goldsun', 'compass', 'telescope', 'ringplanet', 'astrolabe'], extraSyms: ['comet', 'obsdome'], fullFrame: true, frameRoom: true, icon: 'star', colors: ['#2dd4bf', '#03122a'], jackpot: 'cards', minBet: 0.4, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  G('vegas-raven-prism', 'Vegas Raven Prism', 'Vegas Games Studio', { mode: 'ways', set: ['pearlclaw', 'turqoval', 'ambergothic', 'emeraldshield', 'sapphirehex', 'garnetkite', 'goldcrown', 'ravenfeather', 'ivorywing', 'wingdiamond'], extraSyms: ['ravenseal', 'glassprism'], fullFrame: true, frameRoom: true, icon: 'diamond', colors: ['#d6d3c4', '#08080b'], jackpot: 'cards', minBet: 0.2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  // r36.90: pack 3
  G('vegas-clover-forge', 'Vegas Clover Forge', 'Vegas Games Studio', { lines: 20, set: ['jadering', 'emeraldhex', 'ironchain', 'greencoal', 'forgetongs', 'goldingot', 'forgelantern', 'smithhammer', 'ironshoe'], extraSyms: ['cloverwild', 'goldnail', 'forgeanvil'], icon: 'star', colors: ['#22c55e', '#04150c'], jackpot: 'cards', minBet: 0.2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  G('vegas-oath-of-steel', 'Vegas Oath of Steel', 'Vegas Games Studio', { lines: 40, set: ['velvetpouch', 'walltorch', 'castlekey', 'rubybrooch', 'warbanner', 'steelgauntlet', 'warhorn', 'rubychalice', 'knighthelm'], extraSyms: ['oathsword', 'rubyshield', 'castlegate'], fullFrame: true, frameRoom: true, icon: 'star', colors: ['#dc2626', '#12060a'], jackpot: 'cards', minBet: 0.4, badge: 'NEW', vol: 'med', tags: ['bonus', 'high'] }),
  G('vegas-dune-clock', 'Vegas Dune Clock', 'Vegas Games Studio', { lines: 20, set: ['honeydrop', 'indigogem', 'datefruit', 'indigojug', 'sandrose', 'duskmoon', 'sunamulet', 'desertlamp', 'goldcamel', 'bluescarab'], extraSyms: ['sandglass', 'oasisdrop'], icon: 'star', colors: ['#3b82f6', '#050b2a'], jackpot: 'cards', minBet: 0.2, badge: 'NEW', vol: 'med', tags: ['bonus', 'high'] }),
  G('vegas-ember-codex', 'Vegas Ember Codex', 'Vegas Games Studio', { lines: 20, set: ['topazoval', 'waxseal', 'emberflame', 'violetcluster', 'brokencolumn', 'ribbonscroll', 'goldquill', 'amberegg', 'copperfeather', 'firebird'], extraSyms: ['firecodex', 'skygate'], icon: 'star', colors: ['#f97316', '#1a0626'], jackpot: 'cards', minBet: 0.2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  // r36.91: pack 4
  G('vegas-solar-roar', 'Vegas Solar Roar', 'Vegas Games Studio', { lines: 20, set: ['umbertopaz', 'scarletruby', 'sunring', 'firefan', 'bronzegong', 'firebowl', 'sunchalice', 'sunsceptre', 'lioncrown', 'solardisc'], extraSyms: ['sunlion', 'palacegate'], icon: 'star', colors: ['#ef4444', '#1a0502'], jackpot: 'cards', minBet: 0.2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  G('vegas-royal-gambit', 'Vegas Royal Gambit', 'Vegas Games Studio', { lines: 40, set: ['violetrosette', 'amethystround', 'violetcandle', 'chessboard', 'chessclock', 'goldrook', 'crystalbishop', 'goldknight', 'crystalqueen'], extraSyms: ['crystalking', 'ivorypawn', 'laurelwreath'], fullFrame: true, frameRoom: true, icon: 'star', colors: ['#8b5cf6', '#0c0418'], jackpot: 'cards', minBet: 0.4, badge: 'NEW', vol: 'med', tags: ['bonus', 'high'] }),
  G('vegas-sapphire-noon', 'Vegas Sapphire Noon', 'Vegas Games Studio', { mode: 'ways', set: ['yellowcitrine', 'cobaltbead', 'bronzefountain', 'lemonsprig', 'mosaicstar', 'courtsunflower', 'enamelbird', 'bronzelyre', 'goldamphora', 'noonsapphire'], extraSyms: ['goldsundial', 'sundisk'], icon: 'diamond', colors: ['#2563eb', '#040a20'], jackpot: 'cards', minBet: 0.2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  G('vegas-lunar-pearl', 'Vegas Lunar Pearl', 'Vegas Games Studio', { mode: 'grid', set: ['nightdiamond', 'lilacblossom', 'icydrop', 'pinkheartgem', 'silvercloud', 'nightshell', 'moonmoth', 'violetpearl'], extraSyms: ['crescentpearl', 'fullmoon'], fullFrame: true, frameRoom: true, icon: 'diamond', colors: ['#a78bfa', '#070822'], jackpot: 'cards', minBet: 0.2, badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  // r36.95: classic slots, pack C
  G('vegas-desert-queen-20', 'Vegas Desert Queen 20', 'Vegas Games Studio', { lines: 20, set: ['dqten', 'dqjack', 'dqqueen', 'dqking', 'dqace', 'dqlamp', 'dqscarab', 'dqeye', 'dqcat', 'dqfalcon'], extraSyms: ['desertqueen', 'dqbook'], icon: 'star', colors: ['#d99a2b', '#120a04'], jackpot: 'bells', minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic', 'bonus', 'high'] }),
  G('vegas-splash-fruits-20', 'Vegas Splash Fruits 20', 'Vegas Games Studio', { lines: 20, set: ['spcherry', 'splemon', 'sporange', 'splime', 'spgrapes', 'spberry', 'spbell', 'spseven'], extraSyms: ['splashstar'], icon: 'seven', colors: ['#22b8d6', '#02181d'], jackpot: 'bells', minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  G('vegas-ways-27', 'Vegas Ways 27', 'Vegas Games Studio', { mode: 'ways', set: ['wycherry', 'wylemon', 'wyorange', 'wyplum', 'wybell', 'wybar', 'wyshoe', 'wyseven'], extraSyms: ['flamediamond'], icon: 'seven', colors: ['#dc2626', '#0a0405'], jackpot: 'bells', minBet: 0.2, vol: 'med', badge: 'NEW', tags: ['classic', 'ways'] }),
  // r37.09 packs G to J: sixteen slots, one small rule each
  G('vegas-last-midnight', 'Vegas Last Midnight', 'Vegas Games Studio', { mode: 'grid', set: [], extraSyms: ['lmorb-teal', 'lmorb-blue', 'lmorb-silver', 'lmorb-fire', 'lmorb-gold', 'lmorb-diamond'], icon: 'crown', colors: ['#12a150', '#03140c'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['buy', 'high'] }),
  G('vegas-cherry-tide', 'Vegas Cherry Tide', 'Vegas Games Studio', { lines: 20, set: [], icon: 'seven', colors: ['#0fa3b8', '#021a24'], minBet: 0.2, badge: 'NEW', tags: ['classic'] }),
  G('vegas-jungle-slice', 'Vegas Jungle Slice', 'Vegas Games Studio', { lines: 40, set: [], icon: 'star', colors: ['#2f9e44', '#04150a'], minBet: 0.4, maxBet: 50, vol: 'high', badge: 'NEW', tags: ['bonus', 'high'] }),
  G('vegas-neon-pulse', 'Vegas Neon Pulse', 'Vegas Games Studio', { lines: 5, set: [], icon: 'seven', colors: ['#d62bd0', '#0b0318'], minBet: 0.1, badge: 'NEW', tags: ['classic'] }),
  G('vegas-chilli-rush', 'Vegas Chilli Rush', 'Vegas Games Studio', { mode: 'grid', set: [], icon: 'star', colors: ['#e0331a', '#1a0703'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  G('vegas-ruby-beat', 'Vegas Ruby Beat', 'Vegas Games Studio', { lines: 10, set: [], icon: 'diamond', colors: ['#b3122c', '#160308'], minBet: 0.1, badge: 'NEW', tags: ['classic'] }),
  G('vegas-lemon-flare', 'Vegas Lemon Flare', 'Vegas Games Studio', { lines: 5, set: [], icon: 'seven', colors: ['#f0a81c', '#1a0d02'], minBet: 0.1, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  G('vegas-plume-of-dawn', 'Vegas Plume of Dawn', 'Vegas Games Studio', { lines: 20, set: [], icon: 'star', colors: ['#f0803c', '#1a0a06'], minBet: 0.2, maxBet: 50, vol: 'high', badge: 'NEW', tags: ['bonus', 'high'] }),
  G('vegas-cobalt-crater', 'Vegas Cobalt Crater', 'Vegas Games Studio', { mode: 'grid', set: [], icon: 'diamond', colors: ['#2f6fe0', '#030918'], minBet: 0.2, maxBet: 50, vol: 'high', badge: 'NEW', tags: ['bonus', 'high'] }),
  G('vegas-amethyst-court', 'Vegas Amethyst Court', 'Vegas Games Studio', { mode: 'ways', set: [], icon: 'diamond', colors: ['#7a3fe0', '#0d0420'], minBet: 0.2, maxBet: 50, vol: 'high', badge: 'NEW', tags: ['bonus', 'ways', 'high'] }),
  G('vegas-crimson-belfry', 'Vegas Crimson Belfry', 'Vegas Games Studio', { lines: 40, set: [], icon: 'star', colors: ['#a3122c', '#120306'], minBet: 0.4, maxBet: 50, vol: 'high', badge: 'NEW', tags: ['bonus', 'high'] }),
  G('vegas-sevens-ladder-5', 'Vegas Sevens Ladder 5', 'Vegas Games Studio', { lines: 5, set: [], icon: 'seven', colors: ['#d62b1a', '#120303'], minBet: 0.1, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  G('vegas-royal-fruits-20', 'Vegas Royal Fruits 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'seven', colors: ['#c4122f', '#140306'], minBet: 0.2, badge: 'NEW', tags: ['classic'] }),
  G('vegas-harbour-catch', 'Vegas Harbour Catch', 'Vegas Games Studio', { lines: 10, set: [], icon: 'star', colors: ['#1f7fb8', '#03101c'], minBet: 0.1, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  G('vegas-temple-fall', 'Vegas Temple Fall', 'Vegas Games Studio', { mode: 'grid', set: [], icon: 'star', colors: ['#c98a2b', '#0f0a04'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  G('vegas-wild-safari', 'Vegas Wild Safari', 'Vegas Games Studio', { mode: 'ways', set: [], icon: 'star', colors: ['#e0802b', '#140a03'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'ways', 'high'] }),
  G('vegas-cash-vault', 'Vegas Cash Vault', 'Vegas Games Studio', { lines: 20, set: [], icon: 'diamond', colors: ['#d9a52b', '#0a0d14'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'hold', 'high'] }),
  // r37.07 pack N: eight slots with a big bonus and BUY
  G('vegas-rolling-ways', 'Vegas Rolling Ways', 'Vegas Games Studio', { mode: 'grid', set: [], icon: 'star', colors: ['#c4122f', '#160308'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'falls', 'buy', 'ways', 'high'] }),
  G('vegas-gold-train', 'Vegas Gold Train', 'Vegas Games Studio', { mode: 'ways', set: [], icon: 'star', colors: ['#d9622b', '#160803'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'ways', 'high'] }),
  G('vegas-night-howl', 'Vegas Night Howl', 'Vegas Games Studio', { mode: 'ways', set: [], icon: 'star', colors: ['#1fa38a', '#030a16'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'ways', 'high'] }),
  G('vegas-mask-thief-20', 'Vegas Mask Thief 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'diamond', colors: ['#a3122c', '#180308'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  G('vegas-tower-climb-20', 'Vegas Tower Climb 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'star', colors: ['#6d3fe0', '#0c071e'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  G('vegas-mine-cart-20', 'Vegas Mine Cart 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'diamond', colors: ['#c98a2b', '#100905'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'hold', 'high'] }),
  G('vegas-gold-magnet-25', 'Vegas Gold Magnet 25', 'Vegas Games Studio', { lines: 25, set: [], icon: 'star', colors: ['#2b7fd9', '#060a14'], minBet: 0.25, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'hold', 'high'] }),
  G('vegas-treasure-dig-25', 'Vegas Treasure Dig 25', 'Vegas Games Studio', { lines: 25, set: [], icon: 'diamond', colors: ['#e0a02b', '#140b04'], minBet: 0.25, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  // r37.06 pack M: two tables with shared wilds, a turning ring, a walking Caramel, a honeycomb
  G('vegas-twin-tables-10', 'Vegas Twin Tables 10', 'Vegas Games Studio', { lines: 20, set: [], icon: 'star', colors: ['#b3122c', '#140406'], minBet: 0.2, badge: 'NEW', tags: ['classic'] }),
  G('vegas-ring-of-sevens-5', 'Vegas Ring of Sevens 5', 'Vegas Games Studio', { lines: 5, set: [], icon: 'seven', colors: ['#e0331a', '#0c0303'], minBet: 0.1, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  G('vegas-sugar-trail', 'Vegas Sugar Trail', 'Vegas Games Studio', { mode: 'grid', set: [], icon: 'diamond', colors: ['#ff7fc0', '#260a22'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  G('vegas-honey-hive', 'Vegas Honey Hive', 'Vegas Games Studio', { mode: 'grid', set: [], icon: 'star', colors: ['#f0a81c', '#221002'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  // r37.05 pack L: equal corners, counted Diamonds, Gates that stay, free spins with the best symbols only
  G('vegas-four-corners-20', 'Vegas Four Corners 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'diamond', colors: ['#a3122c', '#16030a'], minBet: 0.2, maxBet: 50, badge: 'NEW', tags: ['classic'] }),
  G('vegas-blue-diamonds-5', 'Vegas Blue Diamonds 5', 'Vegas Games Studio', { lines: 5, set: [], icon: 'diamond', colors: ['#1f6fe0', '#02081e'], minBet: 0.1, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  G('vegas-pharaoh-gate-20', 'Vegas Pharaoh Gate 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'star', colors: ['#c98a2b', '#160b03'], minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['bonus', 'high'] }),
  G('vegas-amazon-drum-20', 'Vegas Amazon Drum 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'star', colors: ['#2f9e4f', '#031008'], minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['bonus', 'high'] }),
  // r37.05 pack K: giant fruits, the sum of five dice, Crowns that fill the places between them, a King that fills his row
  G('vegas-giant-harvest-40', 'Vegas Giant Harvest 40', 'Vegas Games Studio', { lines: 40, set: [], icon: 'seven', colors: ['#d9822b', '#1a0b03'], minBet: 0.2, badge: 'NEW', tags: ['classic'] }),
  G('vegas-dice-sum-10', 'Vegas Dice Sum 10', 'Vegas Games Studio', { lines: 10, set: [], icon: 'diamond', colors: ['#1f8a4a', '#03140c'], minBet: 0.1, maxBet: 100, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  G('vegas-twin-crowns-10', 'Vegas Twin Crowns 10', 'Vegas Games Studio', { lines: 10, set: [], icon: 'crown', colors: ['#3a3ac0', '#05041a'], minBet: 0.1, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  G('vegas-kings-row-20', "Vegas King's Row 20", 'Vegas Games Studio', { lines: 20, set: [], icon: 'crown', colors: ['#a01020', '#120304'], minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  // r37.02 pack F: wins from both sides, locked wins, wilds that stay with a multiplier, a 7x7 board with marked places
  G('vegas-two-way-stars-20', 'Vegas Two Way Stars 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'star', colors: ['#1f55d0', '#04081f'], minBet: 0.2, badge: 'NEW', tags: ['classic', 'bonus'] }),
  G('vegas-lucky-hold-10', 'Vegas Lucky Hold 10', 'Vegas Games Studio', { lines: 10, set: [], icon: 'seven', colors: ['#c0182a', '#140304'], minBet: 0.1, badge: 'NEW', tags: ['classic'] }),
  G('vegas-alley-cats-20', 'Vegas Alley Cats 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'star', colors: ['#1a8f8a', '#07141c'], minBet: 0.2, maxBet: 50, vol: 'high', badge: 'NEW', tags: ['bonus', 'high'] }),
  G('vegas-gem-quake', 'Vegas Gem Quake', 'Vegas Games Studio', { mode: 'grid', set: [], icon: 'diamond', colors: ['#8a3fe0', '#0a0416'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['bonus', 'buy', 'high'] }),
  // r37.00 pack E: classic slots with a bought Crown, six reels, Coins with a Call Bell and a win streak
  G('vegas-crown-deal-10', 'Vegas Crown Deal 10', 'Vegas Games Studio', { lines: 10, set: [], icon: 'crown', colors: ['#b3122c', '#1a0406'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['classic', 'buy', 'high'] }),
  G('vegas-hot-six-40', 'Vegas Hot Six 40', 'Vegas Games Studio', { lines: 40, set: [], icon: 'seven', colors: ['#e2561a', '#120403'], minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  G('vegas-cash-ringer-20', 'Vegas Cash Ringer 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'bell', colors: ['#7a2fd0', '#0a0416'], minBet: 0.2, badge: 'NEW', tags: ['classic', 'bonus'] }),
  G('vegas-streak-sevens-5', 'Vegas Streak Sevens 5', 'Vegas Games Studio', { lines: 5, set: [], icon: 'seven', colors: ['#1f6fe0', '#070a22'], minBet: 0.1, vol: 'high', badge: 'NEW', tags: ['classic', 'high'] }),
  // r36.98: two pay-anywhere games and four classics (names of the first two chosen by the owner; to verify legally before a commercial launch)
  G('vegas-bonanza', 'Vegas Bonanza', 'Vegas Games Studio', { mode: 'grid', set: [], extraSyms: ['bnorb-blue', 'bnorb-dark'], icon: 'diamond', colors: ['#ff49bc', '#4a0f5a'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['buy', 'high'] }),
  G('vegas-olimp-gates', 'Vegas Olimp Gates', 'Vegas Games Studio', { mode: 'grid', set: [], extraSyms: ['ogorb-blue', 'ogorb-purple', 'ogorb-red', 'ogorb-orange', 'ogorb-gold', 'ogorb-diamond'], icon: 'crown', colors: ['#2b4bd8', '#0a1030'], minBet: 0.2, maxBet: 20, vol: 'high', badge: 'NEW', tags: ['buy', 'high'] }),
  G('vegas-pirate-choice-20', 'Vegas Pirate Choice 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'crown', colors: ['#b5702a', '#170b04'], minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic', 'bonus', 'high'] }),
  G('vegas-dragon-coins-20', 'Vegas Dragon Coins 20', 'Vegas Games Studio', { lines: 20, set: [], icon: 'bell', colors: ['#c81e1e', '#260404'], minBet: 0.2, badge: 'NEW', tags: ['classic', 'bonus'] }),
  G('vegas-joker-reels-5', 'Vegas Joker Reels 5', 'Vegas Games Studio', { lines: 5, set: [], icon: 'seven', colors: ['#a21caf', '#1b0426'], minBet: 0.1, badge: 'NEW', tags: ['classic'] }),
  G('vegas-hot-chilli-30', 'Vegas Hot Chilli 30', 'Vegas Games Studio', { lines: 30, set: [], icon: 'seven', colors: ['#ea580c', '#2b0503'], minBet: 0.3, vol: 'high', badge: 'NEW', tags: ['classic', 'bonus', 'high'] }),
  G('vegas-star-signs-20', 'Vegas Star Signs 20', 'Vegas Games Studio', { lines: 20, set: ['signfish', 'signscales', 'signwater', 'signbow', 'signcrab', 'signram', 'signtwins', 'signscorpion', 'signbull', 'signlion'], extraSyms: ['suncalm', 'silvermoonface'], icon: 'star', colors: ['#4f5fe0', '#050822'], jackpot: 'bells', minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic', 'bonus', 'high'] }),
  // r36.94: classic slots, packs A and B
  G('vegas-ruby-trio-5', 'Vegas Ruby Trio 5', 'Vegas Games Studio', { lines: 5, set: ['rtcherry', 'rtlemon', 'rtorange', 'rtplum', 'rtgrapes', 'rtmelon', 'rtbell', 'rtseven'], extraSyms: [], icon: 'seven', colors: ['#dc2626', '#240305'], jackpot: 'bells', minBet: 0.2, vol: 'med', badge: 'NEW', tags: ['classic'] }),
  G('vegas-stacked-sevens-40', 'Vegas Stacked Sevens 40', 'Vegas Games Studio', { lines: 40, set: ['sscherry', 'sslemon', 'ssorange', 'ssplum', 'ssgrapes', 'ssmelon', 'ssbell'], extraSyms: ['blazeseven', 'goldstar'], fullFrame: true, frameRoom: true, icon: 'seven', colors: ['#f97316', '#1a0502'], jackpot: 'bells', minBet: 0.4, vol: 'med', badge: 'NEW', tags: ['classic'] }),
  G('vegas-star-return-10', 'Vegas Star Return 10', 'Vegas Games Studio', { lines: 10, set: ['violetgem', 'azuregem', 'jadegem', 'topazdrop', 'sunsetgem', 'skybell', 'skybar', 'skyseven'], extraSyms: ['returnstar'], icon: 'star', colors: ['#2563eb', '#030a24'], jackpot: 'bells', minBet: 0.2, vol: 'low', badge: 'NEW', tags: ['classic'] }),
  G('vegas-lucky-dice-20', 'Vegas Lucky Dice 20', 'Vegas Games Studio', { lines: 20, set: ['dieone', 'dietwo', 'diethree', 'diefour', 'diefive', 'diesix', 'dicecup', 'diceseven'], extraSyms: ['dicewild', 'golddie'], icon: 'seven', colors: ['#16a34a', '#03170b'], jackpot: 'bells', minBet: 0.2, vol: 'med', badge: 'NEW', tags: ['classic', 'bonus'] }),
  G('vegas-fortune-wheel-10', 'Vegas Fortune Wheel 10', 'Vegas Games Studio', { lines: 10, set: ['fwcherry', 'fwlemon', 'fwplum', 'fwmelon', 'fwbell', 'fwbar', 'fwdiamond', 'fwseven'], extraSyms: ['fwcrown', 'fortunewheel'], icon: 'crown', colors: ['#be123c', '#1c0208'], jackpot: 'bells', minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic', 'bonus'] }),
  G('vegas-horseshoe-30', 'Vegas Horseshoe 30', 'Vegas Games Studio', { lines: 30, set: ['hsapple', 'hscarrot', 'hswheat', 'hslantern', 'hssaddle', 'hsboots', 'hshat', 'hsbell', 'hshorse'], extraSyms: ['luckyshoe', 'hsstable'], icon: 'star', colors: ['#d97706', '#1a0d03'], jackpot: 'bells', minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic', 'bonus'] }),
  G('vegas-royal-stacks-100', 'Vegas Royal Stacks 100', 'Vegas Games Studio', { lines: 100, set: ['rsten', 'rsjack', 'rsqueen', 'rsking', 'rsring', 'rssceptre', 'rschalice', 'rsthrone', 'rscrown'], extraSyms: ['rsjewel', 'rsorb'], fullFrame: true, frameRoom: true, icon: 'crown', colors: ['#7c3aed', '#0e0420'], jackpot: 'bells', minBet: 1, vol: 'high', badge: 'NEW', tags: ['classic'] }),
  G('vegas-retro-bars-1', 'Vegas Retro Bars 1', 'Vegas Games Studio', { lines: 1, set: ['rblemon', 'rbplum', 'rbcherry', 'rbbell', 'barone', 'bartwo', 'barthree', 'rbseven'], extraSyms: [], icon: 'seven', colors: ['#ef4444', '#1a0606'], jackpot: 'bells', minBet: 0.2, vol: 'high', badge: 'NEW', tags: ['classic'] }),
  ...[[20, 0.2], [40, 0.4], [100, 1]].map(([n, min]) => G(`burning-vegas-${n}`, `Burning Vegas ${n}`, 'Vegas Games Studio', { lines: n, set: BV_SET, wild: true, expand: true, wildCount: 3, icon: 'seven', colors: ['#dc2626', '#3b0505'], jackpot: 'bells', badge: 'NEW', vol: 'low', tags: ['classic'], fx: 'fire', skin: 'fire', art: 'burning-hot-vegas', minBet: min })),
  G('blazing-sevens', 'Blazing Sevens', 'Vegas Games Studio', { lines: 5, set: CLASSIC, wild: true, expand: true, wildCount: 2, icon: 'seven', colors: ['#15803d', '#052e12'], jackpot: 'clover', badge: 'HOT', tags: ['classic'] }),
  G('candy-cascade', 'Candy Cascade', 'Golden Arcade', { mode: 'ways', set: FULL, icon: 'diamond', colors: ['#db2777', '#3b0322'], jackpot: 'cards', scatter: 'dollar', freeSpins: true, buy: true, vol: 'high', badge: 'NEW', tags: ['buy', 'ways', 'high'] }),
  G('thunder-peak', 'Thunder Peak', 'Lucky Forge', { mode: 'ways', set: FULL, icon: 'crown', colors: ['#6d28d9', '#1e0a45'], jackpot: 'cards', scatter: 'dollar', freeSpins: true, buy: true, vol: 'high', badge: 'NEW', tags: ['buy', 'ways', 'high'] }),
  G('40-golden-bells', '40 Golden Bells', 'Vegas Games Studio', { lines: 40, set: [...CLASSIC, 'crown'], wild: true, expand: false, wildCount: 2, icon: 'bell', colors: ['#b91c1c', '#3d0507'], jackpot: 'bells', badge: 'HOT', tags: ['classic'] }),
  G('lucky-clover-link', 'Lucky Clover Link', 'Lucky Forge', { lines: 20, set: FULL, wild: true, expand: true, wildCount: 2, icon: 'clover', colors: ['#16a34a', '#04260f'], jackpot: 'clover', scatter: 'dollar', freeSpins: true, badge: 'HOT', tags: ['classic'] }),
  G('diamond-fortune', 'Diamond Fortune', 'Golden Arcade', { lines: 10, set: [...CLASSIC, 'diamond'], icon: 'diamond', colors: ['#0369a1', '#03203a'], jackpot: 'cards', tags: ['classic'] }),
  G('cherry-inferno', 'Cherry Inferno', 'Crown Reels', { lines: 5, set: CLASSIC, wild: true, expand: true, wildCount: 2, icon: 'cherry', colors: ['#dc2626', '#450a0a'], jackpot: 'clover', vol: 'high', badge: 'HOT', tags: ['classic', 'high'] }),
  G('desert-scroll', 'Desert Scroll', 'Lucky Forge', { lines: 10, set: FULL, scatter: 'dollar', freeSpins: true, buy: true, vol: 'high', icon: 'crown', colors: ['#a16207', '#2e1a02'], jackpot: 'cards', badge: 'HOT', tags: ['buy', 'high'] }),
  G('big-catch-reels', 'Big Catch Reels', 'Golden Arcade', { lines: 10, set: FULL, scatter: 'dollar', freeSpins: true, buy: true, icon: 'dollar', colors: ['#0891b2', '#042f3a'], jackpot: 'bells', badge: 'NEW', tags: ['buy'] }),
  G('ruby-classic-15', 'Ruby Classic 15', 'Vegas Games Studio', { lines: 15, set: CLASSIC, icon: 'seven', colors: ['#9f1239', '#30020f'], jackpot: 'bells', badge: 'HOT', tags: ['classic'] }),
  G('fruit-fiesta', 'Fruit Fiesta', 'Golden Arcade', { mode: 'ways', set: CLASSIC, icon: 'melon', colors: ['#ea580c', '#3a1202'], jackpot: 'clover', badge: 'NEW', tags: ['classic', 'ways'] }),
  G('super-hot-20', 'Super Hot 20', 'Crown Reels', { lines: 20, set: CLASSIC, icon: 'seven', colors: ['#b45309', '#3a1a02'], jackpot: 'bells', tags: ['classic'] }),
  G('golden-bell-deluxe', 'Golden Bell Deluxe', 'Vegas Games Studio', { lines: 10, set: [...CLASSIC, 'crown'], icon: 'bell', colors: ['#ca8a04', '#3b2a02'], jackpot: 'bells', tags: ['classic'] }),
  G('neon-sevens', 'Neon Sevens', 'Golden Arcade', { lines: 20, set: CLASSIC, wild: true, expand: false, wildCount: 2, icon: 'seven', colors: ['#c026d3', '#2e0533'], jackpot: 'clover', badge: 'NEW', tags: ['classic'] }),
  G('clover-stacks', 'Clover Stacks', 'Lucky Forge', { lines: 40, set: FULL, wild: true, expand: true, wildCount: 1, icon: 'clover', colors: ['#65a30d', '#1a2e05'], jackpot: 'clover', scatter: 'dollar', freeSpins: true, buy: true, vol: 'high', tags: ['buy', 'high'] }),
  G('crown-of-sevens', 'Crown of Sevens', 'Crown Reels', { lines: 5, set: [...CLASSIC, 'crown'], icon: 'crown', colors: ['#7c2d12', '#2a0d04'], jackpot: 'cards', tags: ['classic'] }),
  G('midnight-diamonds', 'Midnight Diamonds', 'Golden Arcade', { mode: 'ways', set: FULL, scatter: 'dollar', freeSpins: true, icon: 'diamond', colors: ['#1e3a8a', '#050b24'], jackpot: 'cards', vol: 'high', tags: ['ways', 'high'] }),
  G('lucky-lemons', 'Lucky Lemons', 'Vegas Games Studio', { lines: 10, set: CLASSIC, icon: 'lemon', colors: ['#ca8a04', '#2b2003'], jackpot: 'clover', vol: 'low', tags: ['classic'] }),
  G('vegas-nights-40', 'Vegas Nights 40', 'Crown Reels', { lines: 40, set: FULL, scatter: 'dollar', freeSpins: true, icon: 'star', colors: ['#4338ca', '#0c0a2e'], jackpot: 'bells', badge: 'NEW', tags: [] }),
  G('grape-escape', 'Grape Escape', 'Lucky Forge', { lines: 20, set: CLASSIC, icon: 'grapes', colors: ['#7e22ce', '#22053a'], jackpot: 'clover', vol: 'low', tags: ['classic'] }),
  G('treasure-vault', 'Treasure Vault', 'Golden Arcade', { mode: 'ways', set: FULL, scatter: 'dollar', freeSpins: true, buy: true, icon: 'dollar', colors: ['#047857', '#022c22'], jackpot: 'cards', vol: 'high', tags: ['buy', 'ways', 'high'] }),
  G('hot-melon-5', 'Hot Melon 5', 'Vegas Games Studio', { lines: 5, set: CLASSIC, icon: 'melon', colors: ['#be123c', '#3b0614'], jackpot: 'bells', vol: 'low', tags: ['classic'] }),
  G('star-burst-20', 'Star Burst 20', 'Crown Reels', { lines: 20, set: FULL, wild: true, expand: false, wildCount: 2, icon: 'star', colors: ['#0f766e', '#022723'], jackpot: 'bells', tags: [] }),
  G('golden-book', 'Golden Book', 'Vegas Games Studio', { lines: 10, set: [], icon: 'star', colors: ['#b45309', '#2b1503'], jackpot: 'cards', badge: 'NEW', vol: 'high', tags: ['bonus', 'high'] }),
  G('blazing-fruits', 'Blazing Fruits', 'Vegas Games Studio', { lines: 5, set: [], icon: 'cherry', colors: ['#b91c1c', '#2a0204'], jackpot: 'bells', badge: 'NEW', vol: 'low', tags: ['classic'] }),
  G('regal-crown', 'Regal Crown', 'Crown Reels', { lines: 5, set: [], icon: 'crown', colors: ['#7e22ce', '#1f0638'], jackpot: 'cards', badge: 'NEW', tags: ['classic'] }),
  G('crown-bell-link-40', 'Crown Bell Link 40', 'Crown Reels', { lines: 40, set: [], icon: 'bell', colors: ['#6d28d9', '#14052e'], jackpot: 'bells', badge: 'NEW', vol: 'high', tags: ['high'] }),
  G('sweet-tumble', 'Sweet Tumble', 'Golden Arcade', { mode: 'grid', set: [], icon: 'diamond', colors: ['#db2777', '#3b0322'], jackpot: 'cards', badge: 'NEW', vol: 'high', tags: ['buy', 'high'] })
];

// Migrated titles take their board, symbols and features from the v2 rules definition.
for (const g of GAMES) {
  const d = META[g.id]; if (!d) continue;
  const tags = g.tags.filter(t => t !== 'buy' && t !== 'ways');
  if (d.family === 'ways') tags.push('ways');
  if (d.family === 'grid') tags.push('grid');
  if (d.resolve || d.bonus) tags.push('bonus');   // d.bonus: free spins added in r33
  Object.assign(g, { v2: d.version, mode: d.family === 'ways' ? 'ways' : d.family === 'grid' ? 'grid' : 'lines', lines: d.lines ?? g.lines, label: d.label, set: d.set, wild: false, expand: false,
    scatter: d.scatter, freeSpins: false, buy: d.buy, tags, feats: d.feats || [], cap: d.cap ?? null });
  if (d.buyRound) Object.assign(g, { buyRound: true, buyCost: d.buyCost });   // the five new games: Buy Bonus is played as one round
}

// r36.73: every slot starts in Vegas Jackpot; `jpOld` keeps the earlier group only for the lobby rails that used it
for (const g of GAMES) { g.jpOld = g.jackpot; g.jackpot = g.jpHome || 'vegas'; }   // r36.78: a game can start in another jackpot (jpHome)

// Most played order for the Top 10 rail.
export const TOP10 = ['royal-crown-40', 'blazing-sevens', 'candy-cascade', 'thunder-peak', '40-golden-bells', 'lucky-clover-link', 'desert-scroll', 'big-catch-reels', 'ruby-classic-15', 'cherry-inferno'];

// r36.73: two jackpots. Which slot feeds which one is the owner's choice (Admin → Jackpots); a new slot starts in
// Vegas Jackpot. The three earlier groups were merged into these (Lucky Clover + Crown Cards → Vegas Jackpot,
// Golden Bells → Vegas Golden Bell), their meters added up so no amount was lost.
export const JACKPOTS = {
  vegas: { name: 'Vegas Jackpot',     icon: 'crown', art: '/assets/ui/jp/vegas.webp', title: '/assets/ui/jp/vegas-title.webp', seed: { grand: 200000, major: 30000, minor: 3000, mini: 300 } },
  bell:  { name: 'Vegas Golden Bell', icon: 'bell',  art: '/assets/ui/jp/bell.webp', title: '/assets/ui/jp/bell-title.webp', seed: { grand: 90000,  major: 12000, minor: 1500, mini: 150 } }
};
export const JP_KEYS = ['vegas', 'bell'];
export const JP_LEGACY = { clover: 'vegas', cards: 'vegas', bells: 'bell' };
export const TIERS = ['grand', 'major', 'minor', 'mini'];
export const TIER_ODDS = { grand: 1, major: 6, minor: 23, mini: 70 };

export const STAKES = [0.2, 0.4, 0.5, 1, 2, 5, 10, 20, 50, 100, 150, 200, 250, 300, 400, 500];   // r36: up to €500; each slot's max stake is set in the admin (default €100)

export const VIP = [
  { id: 'amateur', name: 'Amateur', at: 0, mult: 1 },
  { id: 'pro', name: 'Pro', at: 1000, mult: 3 },
  { id: 'champion', name: 'Champion', at: 5000, mult: 10 },
  { id: 'master', name: 'Master', at: 20000, mult: 25 },
  { id: 'invincible', name: 'Invincible', at: 100000, mult: 52 }
];

// VIP cashback: share of last week's net loss paid back once as Bonus (never more than the cap per week).
export const CASHBACK = { amateur: 0, pro: 0.02, champion: 0.04, master: 0.06, invincible: 0.08 }, CASHBACK_CAP = 100;

// Prize wheel. Bonus prizes are multiplied by the player's VIP tier.
export const WHEEL = [
  { id: 'fs25', label: '25', sub: 'FREE SPINS', kind: 'fs', value: 25, color: 'black', weight: 26 },
  { id: 'b100', label: '€100', sub: 'BONUS', kind: 'bonus', value: 100, color: 'red', weight: 8 },
  { id: 'fs50', label: '50', sub: 'FREE SPINS', kind: 'fs', value: 50, color: 'gold', weight: 18 },
  { id: 'b50', label: '€50', sub: 'BONUS', kind: 'bonus', value: 50, color: 'black', weight: 16 },
  { id: 'fs100', label: '100', sub: 'FREE SPINS', kind: 'fs', value: 100, color: 'red', weight: 8 },
  { id: 'b25', label: '€25', sub: 'BONUS', kind: 'bonus', value: 25, color: 'gold', weight: 22 },
  { id: 'jp', label: 'JACKPOT', sub: 'MINI', kind: 'jackpot', value: 0, color: 'black', weight: 2 }
];

// Missions. type: spins (count spins), wager (credits wagered), bigwin (win >= 10x stake), days (days played), variety (different jackpot slots).
export const MISSIONS = [
  { id: 'blaze25', title: 'Blazing Sevens Challenge', text: 'Spin 25 times on Blazing Sevens (€0.50 minimum stake)', icon: 'seven', type: 'spins', game: 'blazing-sevens', min: 0.5, goal: 25, reward: { kind: 'fs', value: 50 }, hours: 72 },
  { id: 'crown50', title: 'Crown Jackpot Hunt', text: 'Wager €50 on Royal Crown 40', icon: 'crown', type: 'wager', game: 'royal-crown-40', goal: 50, reward: { kind: 'bonus', value: 25 }, hours: 24 },
  { id: 'streak7', title: 'Daily Spin Streak', text: 'Play on 7 different days', icon: 'star', type: 'days', goal: 7, reward: { kind: 'fs', value: 100 }, hours: 24 * 14 },
  { id: 'bigwin', title: 'Big Win Hunter', text: 'Land a win of 10x your stake or more on any slot', icon: 'dollar', type: 'bigwin', goal: 1, reward: { kind: 'bonus', value: 20 }, hours: 48 },
  { id: 'explorer', title: 'Jackpot Explorer', text: 'Play 3 different jackpot slots', icon: 'bell', type: 'variety', goal: 3, reward: { kind: 'fs', value: 30 }, hours: 72 },
  { id: 'wk-wager', title: 'Weekly Wager', text: 'Wager €250 on any slot this week', icon: 'dollar', type: 'wager', goal: 250, reward: { kind: 'bonus', value: 30 }, hours: 24 * 7 },
  { id: 'wk-days', title: 'Weekly Regular', text: 'Play on 5 different days this week', icon: 'star', type: 'days', goal: 5, reward: { kind: 'fs', value: 60 }, hours: 24 * 7 },
  { id: 'wk-variety', title: 'Weekly Explorer', text: 'Play 8 different slots this week', icon: 'clover', type: 'variety', goal: 8, reward: { kind: 'bonus', value: 25 }, hours: 24 * 7 },
  { id: 'bells3', title: 'Ring the Bells', text: 'Start 3 Bell or Clover bonuses in the Golden Bells family', icon: 'bell', type: 'bonus', games: ['vegas-golden-bells-20', 'vegas-golden-bells-40', 'vegas-golden-bells-100', 'vegas-golden-bells-10', 'vegas-golden-bells-6', 'vegas-golden-clover-20', 'vegas-golden-clover-40', 'vegas-golden-clover-100'], goal: 3, reward: { kind: 'fs', value: 30 }, hours: 72 },
  { id: 'bells-spin', title: 'Bell Ringer', text: 'Spin 50 times in the Golden Bells family', icon: 'bell', type: 'spins', games: ['vegas-golden-bells-20', 'vegas-golden-bells-40', 'vegas-golden-bells-100', 'vegas-golden-bells-10', 'vegas-golden-bells-6', 'vegas-golden-clover-20', 'vegas-golden-clover-40', 'vegas-golden-clover-100'], goal: 50, reward: { kind: 'fs', value: 15 }, hours: 24 },
  { id: 'spin100', title: 'Century Spinner', text: 'Spin 100 times on any slot', icon: 'cherry', type: 'spins', goal: 100, reward: { kind: 'bonus', value: 50 }, hours: 24 * 7 },
  // r37.19 missions for the tables and the instant games (`on` = games whose rounds count, counted from the round log). They give
  // free spins, so they start switched off: the owner turns them on in Admin → Missions.
  { id: 'tb-roulette', title: 'Roulette Evening', text: 'Play 20 roulette rounds of €1 or more', icon: 'crown', type: 'trounds', on: ['roulette'], min: 1, goal: 20, reward: { kind: 'fs', value: 15 }, hours: 72, link: '#/table/roulette', off: true },
  { id: 'tb-21', title: 'Twenty-One', text: 'Win 5 blackjack rounds', icon: 'diamond', type: 'twins', on: ['blackjack', 'bju'], min: 1, goal: 5, reward: { kind: 'fs', value: 15 }, hours: 72, link: '#/table/blackjack', off: true },
  { id: 'tb-tour', title: 'Table Tour', text: 'Play 4 different table games', icon: 'star', type: 'tvariety', on: ['roulette', 'blackjack', 'bju', 'baccarat', 'holdem', 'wheel', 'poker'], min: 1, goal: 4, reward: { kind: 'fs', value: 20 }, hours: 24 * 7, link: '#/table/live', off: true },
  { id: 'tb-poker', title: 'Poker Night', text: 'Play 15 poker hands', icon: 'crown', type: 'trounds', on: ['poker'], min: 0, goal: 15, reward: { kind: 'fs', value: 15 }, hours: 24 * 7, link: '#/table/poker', off: true },
  { id: 'in-quick', title: 'Quick Games', text: 'Play 40 rounds of instant games', icon: 'dollar', type: 'trounds', on: 'instant', min: 0.5, goal: 40, reward: { kind: 'fs', value: 15 }, hours: 72, link: '#/casino', off: true },
  { id: 'in-all', title: 'Try Them All', text: 'Play 6 different instant games', icon: 'clover', type: 'tvariety', on: 'instant', min: 0.5, goal: 6, reward: { kind: 'fs', value: 20 }, hours: 24 * 7, link: '#/casino', off: true }
];

export const PROMOS = [
  { title: '€2,500', strong: 'SLOTS', line: 'WELCOME BONUS', extra: '+ 400', extraSub: 'FREE SPINS', cta: 'CLAIM NOW', action: 'welcome', art: 'seven' },
  { title: '300', strong: 'FREE SPINS', line: '+ DAILY MISSIONS', extra: '', extraSub: '', cta: 'CLAIM BONUS', action: 'missions', art: 'clover' },
  { title: 'VEGAS', strong: 'JACKPOT DROPS', line: '€50,000 WEEKLY POOL', extra: '', extraSub: '', cta: 'PLAY JACKPOTS', action: 'jackpots', art: 'bell' }
];

// r36.28: banners the admin can put in the home carousel (art from this gallery, original Canva art)
export const BANNER_ART = {
  burning: '/assets/games/banners/hero-burning.webp', shining: '/assets/games/banners/hero-shining.webp', newslots: '/assets/games/banners/hero-newslots.webp',
  b777: '/assets/games/banners/banner-777.webp', jackpot: '/assets/games/banners/banner-jackpot.webp', crown: '/assets/games/banners/banner-crown-red.webp',
  live: '/assets/games/banners/banner-live.webp', poker: '/assets/games/banners/banner-poker.webp', candy: '/assets/games/banners/banner-candy.webp', egypt: '/assets/games/banners/banner-egypt.webp'
};
// r36.42 seasonal art (Canva) — also usable in admin banners
Object.assign(BANNER_ART, { christmas: '/assets/seasons/christmas/hero.webp', easter: '/assets/seasons/easter/hero.webp', newyear: '/assets/seasons/newyear/hero.webp' });
// r36.47 Home page sections the owner can switch off (Admin → Lobby → Home page sections)
export const HOME_SECTIONS = [['hero', 'Promotions carousel'], ['jackpots', 'Jackpot meters bar'], ['wins', 'Recent wins bar'], ['search', 'Search box'], ['recent', 'Continue playing'], ['favorites', 'Your favorites'], ['recommended', 'Recommended for you'], ['gift', 'Daily gift calendar'], ['top10', 'Top 10 Slots'], ['shortcuts', 'Shortcut buttons'], ['promorows', 'Promotion rows'], ['new', 'New releases'], ['collections', 'Collection rows'], ['app', 'Install the app card'], ['tables', 'Table games and tournament links'], ['instant', 'Instant games (Rocket Rush, Mine Field, Gold Drop)'], ['popular', 'Popular slots'], ['studios', 'Studios'], ['jpslots', 'Jackpot slots'], ['bigwins', 'Big wins'], ['gotm', 'Game of the month'], ['wheelcard', 'Spin the wheel card'], ['live', 'Live tables (real seats and results)'], ['installbar', 'Install the app bar (top)'], ['appinfo', 'App on Android and iPhone (bottom)']];
export const BANNER_LINKS = ['#/slots', '#/casino', '#/jackpots', '#/promotions', '#/tournaments', '#/daily', '#/missions', '#/wheel', '#/table/live'];
export const DEFAULT_BANNERS = [
  { id: 'bv', on: true, first: false, img: 'burning', title: 'BURNING', strong: 'VEGAS', line: '5 · 20 · 40 · 100 LINES', cta: 'PLAY NOW', link: '#/slots?q=burning', from: '', to: '' },
  { id: 'sv', on: true, first: false, img: 'shining', title: 'SHINING', strong: 'VEGAS 10', line: 'THE CROWN FILLS THE REEL', cta: 'PLAY NOW', link: '#/game/shining-vegas-10', from: '', to: '' }
];
export const SYMBOL_NAMES = {
  cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', grapes: 'Grapes', melon: 'Watermelon',
  bell: 'Golden Bell', diamond: 'Diamond', crown: 'Crown', seven: 'Red 7', clover: 'Four-Leaf Clover (Wild)',
  star: 'Star (Scatter)', dollar: 'Dollar (Scatter)'
};

// r37.18: "New" means the latest releases only. A game leaves the row when newer ones come (edit this list with every release);
// the NEW badge an admin puts on another game counts for 30 days from the day it was put (newAt).
export const NEWEST = ['vegas-last-midnight', 'vegas-golden-bells-10', 'vegas-golden-bells-6', 'vegas-cherry-tide', 'vegas-jungle-slice', 'vegas-neon-pulse', 'vegas-chilli-rush', 'vegas-ruby-beat', 'vegas-plume-of-dawn', 'vegas-crimson-belfry', 'vegas-sevens-ladder-5', 'vegas-royal-fruits-20', 'vegas-harbour-catch', 'vegas-temple-fall', 'vegas-wild-safari', 'vegas-cash-vault'];
export const badgeOf = (id, c = {}, own = '') => { const b = c.badge ?? own; return b !== 'NEW' || NEWEST.includes(id) || (c.newAt && Date.now() - c.newAt < 30 * 864e5) ? b : ''; };
GAMES.forEach(g => { g.badge = badgeOf(g.id, {}, g.badge); });
