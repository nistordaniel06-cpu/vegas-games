// Rules v2 adapter for the five engine5 games (golden-book, blazing-fruits, regal-crown, crown-bell-link-40, sweet-tumble).
//
// The math, the RNG and the evaluators live in js/engine5. This file only does two things:
//   1. plays a round with the evaluator, drawing every random number from ctx.rand (so the server decides the result), and
//   2. converts the evaluator's steps into the step shapes the casino screen already renders
//      (spin / feature / tumble / meter / hold / collect), so balance, jackpots, history and Gamble work unchanged.
// Nothing here changes the other 24 games.
import { RNGService } from '../engine5/rng.js';
import { StandardLineEvaluator } from '../engine5/evaluators/standard-line.js';
import { ClusterScatterEvaluator } from '../engine5/evaluators/cluster-scatter.js';
import { HoldAndSpinEvaluator } from '../engine5/evaluators/hold-and-spin.js';
import { StickyWildEvaluator } from '../engine5/evaluators/sticky-wild.js';
import { RisingMultiplierEvaluator, RespinWildEvaluator, WalkingWildEvaluator, WaysCascadeEvaluator } from '../engine5/evaluators/collection.js';
import { FullScreenEvaluator, StackedReelsEvaluator, StarReturnEvaluator, DiceTossEvaluator, FortuneWheelEvaluator, TripleFreeEvaluator, ThirdReelEvaluator, QueenFreeEvaluator, SplashWildEvaluator, SmallWaysEvaluator, ChoiceFreeEvaluator, CoinLockEvaluator, JokerReelsEvaluator, ChilliReelsEvaluator, CrownDealEvaluator, HotSixEvaluator, CashRingerEvaluator, StreakEvaluator } from '../engine5/evaluators/classics.js';
import { TwoWayEvaluator, LuckyHoldEvaluator, StickyMultEvaluator, GemQuakeEvaluator } from '../engine5/evaluators/packf.js';
import { GiantFruitEvaluator, DiceSumEvaluator, TwinCrownsEvaluator, KingsRowEvaluator } from '../engine5/evaluators/packk.js';
import { FourCornersEvaluator, DiamondCountEvaluator, PharaohGateEvaluator, BestSymbolsEvaluator } from '../engine5/evaluators/packl.js';
import { RollingWaysEvaluator, GoldTrainEvaluator, NightHowlEvaluator, MaskThiefEvaluator, TowerClimbEvaluator, LockEvaluator, TreasureDigEvaluator } from '../engine5/evaluators/packn.js';
import { CherryTideEvaluator, JungleSliceEvaluator, NeonPulseEvaluator, ChilliRushEvaluator, RubyBeatEvaluator, LemonFlareEvaluator, SwapEvaluator, CobaltCraterEvaluator, TiaraEvaluator, BelfryEvaluator, LadderEvaluator, HarbourEvaluator, TempleFallEvaluator, CashVaultEvaluator } from '../engine5/evaluators/packo.js';
import { TwinTablesEvaluator, RingEvaluator, SugarTrailEvaluator, HoneyHiveEvaluator } from '../engine5/evaluators/packm.js';
import { WildMultiplierEvaluator, PawnPromotionEvaluator, TwinReelsEvaluator, ClusterTideEvaluator } from '../engine5/evaluators/collection4.js';
import { SymbolForgeEvaluator, MysteryShieldEvaluator, RewindEvaluator, GiantSymbolEvaluator } from '../engine5/evaluators/collection3.js';
import { PayAnywhereEvaluator } from '../engine5/evaluators/anywhere.js';
import { MATH } from '../engine5/math/packed.js';

const round2 = v => Math.round(v * 100) / 100;
const sum = a => round2(a.reduce((t, x) => t + x.amount, 0));
const EVAL = { 'cherry-tide': CherryTideEvaluator, 'jungle-slice': JungleSliceEvaluator, 'neon-pulse': NeonPulseEvaluator, 'chilli-rush': ChilliRushEvaluator, 'ruby-beat': RubyBeatEvaluator, 'lemon-flare': LemonFlareEvaluator, 'swap-free': SwapEvaluator, 'cobalt-crater': CobaltCraterEvaluator, 'tiara': TiaraEvaluator, 'belfry': BelfryEvaluator, 'ladder': LadderEvaluator, 'harbour': HarbourEvaluator, 'temple-fall': TempleFallEvaluator, 'cash-vault': CashVaultEvaluator, 'rolling-ways': RollingWaysEvaluator, 'gold-train': GoldTrainEvaluator, 'night-howl': NightHowlEvaluator, 'mask-thief': MaskThiefEvaluator, 'tower-climb': TowerClimbEvaluator, 'lock': LockEvaluator, 'treasure-dig': TreasureDigEvaluator, 'twin-tables': TwinTablesEvaluator, 'ring-turn': RingEvaluator, 'sugar-trail': SugarTrailEvaluator, 'honey-hive': HoneyHiveEvaluator, 'four-corners': FourCornersEvaluator, 'diamond-count': DiamondCountEvaluator, 'pharaoh-gate': PharaohGateEvaluator, 'best-symbols': BestSymbolsEvaluator, 'giant-fruit': GiantFruitEvaluator, 'dice-sum': DiceSumEvaluator, 'twin-crowns': TwinCrownsEvaluator, 'kings-row': KingsRowEvaluator, 'two-way': TwoWayEvaluator, 'lucky-hold': LuckyHoldEvaluator, 'sticky-mult': StickyMultEvaluator, 'gem-quake': GemQuakeEvaluator, 'crown-deal': CrownDealEvaluator, 'hot-six': HotSixEvaluator, 'cash-ringer': CashRingerEvaluator, 'streak': StreakEvaluator, 'pay-anywhere': PayAnywhereEvaluator, 'choice-free': ChoiceFreeEvaluator, 'coin-lock': CoinLockEvaluator, 'joker-reels': JokerReelsEvaluator, 'chilli-reels': ChilliReelsEvaluator, 'full-screen': FullScreenEvaluator, 'stacked-reels': StackedReelsEvaluator, 'star-return': StarReturnEvaluator, 'dice-toss': DiceTossEvaluator, 'fortune-wheel': FortuneWheelEvaluator, 'triple-free': TripleFreeEvaluator, 'third-reel': ThirdReelEvaluator, 'queen-free': QueenFreeEvaluator, 'splash-wild': SplashWildEvaluator, 'small-ways': SmallWaysEvaluator, 'standard-line': StandardLineEvaluator, 'cluster-scatter': ClusterScatterEvaluator, 'hold-and-spin': HoldAndSpinEvaluator, 'sticky-wild': StickyWildEvaluator, 'rising-multiplier': RisingMultiplierEvaluator, 'respin-wild': RespinWildEvaluator, 'walking-wild': WalkingWildEvaluator, 'ways-cascade': WaysCascadeEvaluator, 'symbol-forge': SymbolForgeEvaluator, 'mystery-shield': MysteryShieldEvaluator, 'rewind': RewindEvaluator, 'giant-symbol': GiantSymbolEvaluator, 'wild-multiplier': WildMultiplierEvaluator, 'pawn-promotion': PawnPromotionEvaluator, 'twin-reels': TwinReelsEvaluator, 'cluster-tide': ClusterTideEvaluator };

// every random number of a round comes from ctx.rand (server RNG or the Practice RNG), never from a second source
class RandRNG extends RNGService {
  constructor(rand) { super({ seed: 'ctx' }); this._rand = rand; }
  next() { this.draws++; return this._rand(); }
}

const NAMES = {
  book: 'Golden Book', explorer: 'Explorer', pharaoh: 'Pharaoh', scarab: 'Scarab', ankh: 'Ankh', A: 'Ace', K: 'King', Q: 'Queen', J: 'Jack', ten: 'Ten',
  cherry: 'Cherry', lemon: 'Lemon', orange: 'Orange', plum: 'Plum', grape: 'Grapes', watermelon: 'Watermelon', seven: 'Red 7', star: 'Gold Star',
  apple: 'Apple', bell: 'Golden Bell', clover: 'Clover', crown: 'Crown', bellcoin: 'Bell Coin', dollar: 'Dollar', goldbell: 'Golden Bell', goldclover: 'Golden Clover', bar: 'BAR',
  banana: 'Banana', blue: 'Blue Candy', green: 'Green Candy', purple: 'Purple Candy', heart: 'Heart Candy', lollipop: 'Lollipop', bomb: 'Multiplier Bomb',
  // r37.09 packs G to J
  ctlemon: 'Lemon', ctorange: 'Orange', ctplum: 'Plum', ctlime: 'Lime', ctgrape: 'Grapes', ctmelon: 'Watermelon', ctpeach: 'Peach', ctpine: 'Pineapple', ctstar: 'Starfish', ctsun: 'Happy Sun', ctcherry: 'Cherries', ctboard: 'Surfboard', jsbanana: 'Bananas', jskiwi: 'Kiwi', jscoco: 'Coconut', jsmango: 'Mango', jspapaya: 'Papaya', jsdragon: 'Dragon Fruit', jsfrog: 'Tree Frog', jsparrot: 'Parrot', jsjaguar: 'Jaguar', jsslice: 'Slice', jstemple: 'Temple', npcherry: 'Cherries', nplemon: 'Lemon', nporange: 'Orange', npplum: 'Plum', npclover: 'Clover', npbell: 'Bell', npstar: 'Star', npseven: 'Neon Seven', crlime: 'Lime', cronion: 'Onion', crtomato: 'Tomato', crcorn: 'Corn', cravocado: 'Avocado', crtaco: 'Taco', crburrito: 'Burrito', crsauce: 'Hot Sauce', crguitar: 'Guitar', crpinata: 'Piñata', crchilli: 'Chilli', crhat: 'Sombrero', rborange: 'Orange', rblemon: 'Lemon', rbplum: 'Plum', rbgrape: 'Grapes', rbmelon: 'Watermelon', rbtrumpet: 'Trumpet', rbdrum: 'Drum', rbseven: 'Ruby Seven', rbruby: 'Ruby Heart', lflemon: 'Lemon', lforange: 'Orange', lfcherry: 'Cherries', lfplum: 'Plum', lfbell: 'Bell', lfstar: 'Star', lfseven: 'Red Seven', lflit: 'Burning Lemon', pdlotus: 'Lotus', pdjasmine: 'Jasmine', pdlily: 'Lily', pdorchid: 'Orchid', pdjade: 'Jade Ring', pdamber: 'Amber Drop', pdcage: 'Golden Cage', pdpearl: 'Pearls', pdmirror: 'Golden Mirror', pdbird: 'Firebird', pdfeather: 'Feather', pdsun: 'Sunrise', cctopaz: 'Topaz', ccemerald: 'Emerald', ccamber: 'Amber', ccgarnet: 'Garnet', ccopal: 'Opal', ccstar: 'Star Crystal', cccobalt: 'Cobalt', ccrock: 'Lava Rock', ccvolcano: 'Volcano', accandle: 'Candlestick', acfan: 'Lace Fan', acgoblet: 'Goblet', acletter: 'Letter', acviolin: 'Violin', acswan: 'Swan', accoach: 'Carriage', acring: 'Amethyst Ring', acqueen: 'Queen', acgem: 'Amethyst', actiara: 'Tiara', acpalace: 'Palace', cbkey: 'Iron Key', cbcandle: 'Red Candle', cbraven: 'Raven', cbrose: 'Rose', cbbook: 'Old Book', cblantern: 'Lantern', cbwindow: 'Stained Glass', cbhour: 'Hourglass', cbgargoyle: 'Gargoyle', cbsword: 'Sword and Shield', cbmask: 'Red Mask', cbbell: 'Bell', slcherry: 'Cherries', sllemon: 'Lemon', slorange: 'Orange', slplum: 'Plum', slmelon: 'Watermelon', slbell: 'Bell', slbar: 'Gold Bar', slseven: 'Fire Seven', rfcherry: 'Cherries', rflemon: 'Lemon', rforange: 'Orange', rfplum: 'Plum', rfgrape: 'Grapes', rfmelon: 'Watermelon', rfberry: 'Strawberry', rfpear: 'Pear', rfseven: 'Red Seven', rfcrown: 'Crown', rfstar: 'Star', rfcoin: 'Silver Coin', hcrope: 'Rope', hcfloat: 'Float', hchook: 'Hook', hcbucket: 'Bucket', hclantern: 'Lantern', hcring: 'Life Ring', hcrod: 'Fishing Rod', hcwheel: 'Ship Wheel', hcboat: 'Boat', hcfish: 'Golden Fish', hcman: 'Fisherman', hclight: 'Lighthouse', tffish: 'Fish Stone', tfleaf: 'Leaf Stone', tfflame: 'Flame Stone', tfsun: 'Sun Stone', tfmoon: 'Moon Stone', tfsnake: 'Golden Snake', tfjaguar: 'Golden Jaguar', tfmask: 'Sun Mask', tfpyramid: 'Pyramid', wsbino: 'Binoculars', wscompass: 'Compass', wscanteen: 'Canteen', wshat: 'Safari Hat', wszebra: 'Zebra', wsgiraffe: 'Giraffe', wsantelope: 'Antelope', wsrhino: 'Rhino', wselephant: 'Elephant', wstree: 'Golden Acacia', wscamera: 'Camera', wsjeep: 'Jeep', cvkeys: 'Keys', cvlock: 'Padlock', cvcase: 'Briefcase', cvcalc: 'Calculator', cvclip: 'Banknotes', cvbars: 'Gold Bars', cvneck: 'Diamond Necklace', cvwatch: 'Gold Watch', cvwheel: 'Vault Wheel', cvgreen: 'Green Safe', cvpurple: 'Purple Safe', cvred: 'Red Safe',
  // r37.07 pack N
  rwred: 'Red Ball', rwgreen: 'Green Ball', rworange: 'Orange Ball', rwviolet: 'Violet Ball', rwticket: 'Gold Ticket', rwballoon: 'Balloon', rwhat: 'Top Hat', rwtrumpet: 'Trumpet', rwhorse: 'White Horse', rwtiger: 'Tiger', rwwheel: 'Golden Wheel', rwtent: 'Circus Tent', gtshoe: 'Horseshoe', gtlasso: 'Lasso', gtboots: 'Boots', gtlantern: 'Lantern', gtwhistle: 'Whistle', gtwatch: 'Pocket Watch', gthat: 'Cowboy Hat', gtbag: 'Gold Bag', gtbars: 'Gold Bars', gtdriver: 'Train Driver', gtstar: 'Gold Star', gtstation: 'Station', nhcone: 'Pine Cone', nhmushroom: 'Mushroom', nhberry: 'Blueberries', nhfeather: 'Feather', nhowl: 'Owl', nhfox: 'Fox', nhdeer: 'Deer', nhbear: 'Bear', nhamulet: 'Amulet', nhfire: 'Camp Fire', nhwolf: 'Wolf', nhmoon: 'Moon', mtfan: 'Fan', mtglove: 'Glove', mtrose: 'Rose', mtcandle: 'Candle', mtkey: 'Old Key', mtring: 'Emerald Ring', mtpearl: 'Pearls', mtclock: 'Clock', mtpainting: 'Painting', mtduchess: 'Portrait', mtthief: 'Thief', mtmask: 'Mask', twpotion: 'Potion', twbook: 'Spell Book', twcandle: 'Candle', twscroll: 'Scroll', twhat: 'Magic Hat', twwand: 'Wand', twball: 'Crystal Ball', twcat: 'Black Cat', twwizard: 'Wizard', twstar: 'Magic Star', twdoor: 'Tower', twkey: 'Key', mcrope: 'Rope', mcshovel: 'Shovel', mclamp: 'Lamp', mchelmet: 'Helmet', mcpick: 'Pickaxe', mcamethyst: 'Amethyst', mcemerald: 'Emerald', mcruby: 'Ruby', mcdiamond: 'Diamond', mcminer: 'Miner', mchammer: 'Golden Hammers', mccart: 'Gold Cart', gmbolt: 'Bolt', gmcoil: 'Coil', gmbulb: 'Bulb', gmbattery: 'Battery', gmgear: 'Gear', gmgauge: 'Gauge', gmrobot: 'Robot', gmsafe: 'Safe', gminventor: 'Inventor', gmatom: 'Golden Atom', gmcoin: 'Gold Coin', gmmagnet: 'Magnet', tdshell: 'Shell', tdstarfish: 'Starfish', tdcoconut: 'Coconut', tdcrab: 'Crab', tdanchor: 'Anchor', tdbottle: 'Bottle', tdturtle: 'Turtle', tdtoucan: 'Toucan', tdpearl: 'Pearl', tdmermaid: 'Mermaid', tdcompass: 'Compass', tdmap: 'Map',
  // r37.06 pack M
  ttcherry: 'Cherries', ttlemon: 'Lemon', ttorange: 'Orange', ttplum: 'Plum', ttmelon: 'Watermelon', ttberry: 'Strawberry', ttbell: 'Ribbon Bell', ttseven: 'Red Seven', ttstar: 'Twin Star',
  rglemon: 'Lemon', rgorange: 'Orange', rgcherry: 'Cherries', rgmelon: 'Watermelon', rgbell: 'Bell', rgbar: 'Gold Bar', rggreen: 'Green Seven', rgseven: 'Fire Seven', rgring: 'Diamond Ring',
  stdrop: 'Lemon Drop', stbear: 'Gummy Bear', stleaf: 'Mint Leaf', stheart: 'Pink Heart', stcube: 'Grape Cube', stberry: 'Strawberry', stswirl: 'Blue Swirl', stlolly: 'Lollipop', stcaramel: 'Caramel', sttrail: 'Caramel Trail',
  hhdaisy: 'Daisy', hhclover: 'Clover', hhbell: 'Bellflower', hhsun: 'Sunflower', hhpoppy: 'Poppy', hhfly: 'Butterfly', hhbarrel: 'Honey Barrel', hhhoney: 'Honey', hhqueen: 'Queen Bee',
  // r37.05 pack L
  fcgreen: 'Peridot', fcorange: 'Citrine', fcyellow: 'Topaz', fcaqua: 'Aquamarine', fcheart: 'Ruby Heart', fcblue: 'Sapphire', fcemerald: 'Emerald', fcbell: 'Silver Bell', fcseven: 'Diamond Seven', fcdiamond: 'White Diamond', fcstar: 'Silver Star',
  bdcherry: 'Cherries', bdlemon: 'Lemon', bdorange: 'Orange', bdapple: 'Green Apple', bdmelon: 'Watermelon', bdbell: 'Silver Bell', bdbar: 'Silver Bar', bdseven: 'Red Seven', bddiamond: 'Blue Diamond',
  pgjar: 'Oil Jar', pgscroll: 'Papyrus', pgbeetle: 'Scarab', pgankh: 'Ankh', pglotus: 'Lotus', pgcobra: 'Cobra', pgcat: 'Temple Cat', pgfalcon: 'Falcon', pgpyramid: 'Pyramid', pgsun: 'Winged Sun', pgpharaoh: 'Pharaoh', pggate: 'Gate',
  adleaf: 'Leaf', adcoconut: 'Coconut', adbanana: 'Bananas', adflower: 'Flower', adbutterfly: 'Butterfly', adfrog: 'Tree Frog', adparrot: 'Parrot', adjaguar: 'Jaguar', admask: 'Sun Mask', adqueen: 'Jungle Queen', adidol: 'Emerald Idol', addrum: 'Drum',
  // r37.05 pack K
  ghapple: 'Apple', ghlemon: 'Lemon', ghorange: 'Orange', ghplum: 'Plum', ghpear: 'Pear', ghgrapes: 'Grapes', ghmelon: 'Watermelon', ghpumpkin: 'Pumpkin', ghbell: 'Harvest Bell', ghseven: 'Red Seven', ghbasket: 'Harvest Horn', ghsun: 'Sun',
  dsone: 'Die 1', dstwo: 'Die 2', dsthree: 'Die 3', dsfour: 'Die 4', dsfive: 'Die 5', dssix: 'Die 6',
  tccherry: 'Cherries', tclemon: 'Lemon', tcorange: 'Orange', tcplum: 'Plum', tcgrapes: 'Grapes', tcmelon: 'Watermelon', tcbell: 'Ribbon Bell', tcseven: 'Diamond Seven', tccrown: 'Crown', tcstar: 'Ruby Star',
  krcoins: 'Coins', krscroll: 'Scroll', krring: 'Ruby Ring', krcup: 'Goblet', krswords: 'Swords', krshield: 'Shield', krhorn: 'Horn', krhelm: 'Helmet', krjester: 'Jester', krqueen: 'Queen', krking: 'King', krcastle: 'Castle',
  // r37.02 pack F
  twcherry: 'Cherries', twlemon: 'Lemon', tworange: 'Orange', twplum: 'Plum', twgrapes: 'Green Grapes', twmelon: 'Watermelon', twbell: 'Bell', twblue: 'Blue Seven', twred: 'Red Seven', twstar: 'Storm Star', twdollar: 'Silver Star',
  lhcherry: 'Cherries', lhlemon: 'Lemon', lhorange: 'Orange', lhplum: 'Plum', lhberry: 'Strawberry', lhgrapes: 'Grapes', lhbell: 'Bell', lhbar: 'Silver Bar', lhseven: 'Lucky Seven', lhlock: 'Padlock', lhshoe: 'Horseshoe',
  acginger: 'Ginger', acwhite: 'Snowy', acblack: 'Midnight', acgrey: 'Top Hat', acyarn: 'Yarn', acbone: 'Fish Bone', acfish: 'Sardines', acmilk: 'Milk', accollar: 'Collar', acsign: 'Fish Sign', achouse: 'Cat House', acpaw: 'Golden Paw',
  gqorange: 'Orange Gem', gqyellow: 'Yellow Gem', gqcyan: 'Cyan Gem', gqpink: 'Pink Gem', gqpurple: 'Purple Gem', gqblue: 'Blue Gem', gqred: 'Red Gem', gqball: 'Quake Orb',
  // r37.00 pack E
  cdcherry: 'Cherries', cdlemon: 'Lemon', cdorange: 'Orange', cdplum: 'Plum', cdgrapes: 'Grapes', cdmelon: 'Watermelon', cdbell: 'Ribbon Bell', cdseven: 'Ruby Seven', cdcrown: 'Crown', cdstar: 'Ruby Star',
  hscherry: 'Ember Cherries', hslemon: 'Ember Lemon', hsorange: 'Ember Orange', hsplum: 'Ember Plum', hsgrapes: 'Ember Grapes', hsmelon: 'Ember Melon', hspear: 'Ember Pear', hsbell: 'Ember Bell', hsseven: 'Ember Seven', hsclover: 'Fire Clover', hsstar: 'Fire Star',
  crglasses: 'Sunglasses', crbottle: 'Champagne', crwallet: 'Wallet', crwatch: 'Watch', crcase: 'Briefcase', crring: 'Diamond Ring', crnotes: 'Cash Stack', crgold: 'Gold Bars', crsafe: 'Safe', crcoin: 'Coin', crbell: 'Call Bell', crmedal: 'Star Medal',
  sscherry: 'Cherries', sslemon: 'Lemon', ssplum: 'Plum', ssbar: 'Silver Bar', ssbell: 'Bell', ssgreen: 'Green Seven', ssblue: 'Blue Seven', ssred: 'Flaming Seven', sswild: 'Winged Diamond',
  // r36.98 pay anywhere and classic slots, pack D
  bnbanana: 'Bananas', bngrapes: 'Berries', bnmelon: 'Watermelon', bnplum: 'Sugar Plum', bnapple: 'Candied Apple', bnjelly: 'Blue Jelly', bnstar: 'Orange Star', bnwrap: 'Violet Candy', bnheart: 'Ruby Heart', bnlolly: 'Lollipop', bnorb: 'Sugar Orb',
  lmblue: 'Sapphire Drop', lmamber: 'Amber', lmgreen: 'Emerald', lmred: 'Ruby', lmstar: 'Pearl Star', lmhat: 'Golden Hat', lmfan: 'Peacock Fan', lmglass: 'Hourglass', lmmask: 'Carnival Mask', lmclock: 'Midnight Clock', lmorb: 'Comet',
  ogsapphire: 'Sapphire', ogviolet: 'Violet Teardrop', ogturquoise: 'Turquoise', ogtopaz: 'Topaz Sun', ogruby: 'Ruby', oghourglass: 'Hourglass', ogring: 'Signet Ring', ogamphora: 'Amphora', ogwreath: 'Golden Wreath', ogstorm: 'Storm Medallion', ogorb: 'Storm Orb',
  pcten: 'Ten', pcjack: 'Jack', pcqueen: 'Queen', pcking: 'King', pcace: 'Ace', pcglass: 'Spyglass', pccompass: 'Compass', pchat: 'Pirate Hat', pcparrot: 'Parrot', pccaptain: 'Captain', pcwheel: 'Ship Wheel', pcmap: 'Treasure Map',
  dcup: 'Jade Cup', dcfan: 'Fan', dclantern: 'Lantern', dcdrum: 'Drum', dckoi: 'Koi', dcturtle: 'Golden Turtle', dclion: 'Guardian Lion', dcdragon: 'Dragon', dcpearl: 'Flaming Pearl', dccoin: 'Coin',
  jrcherry: 'Cherries', jrlemon: 'Lemon', jrorange: 'Orange', jrpear: 'Pear', jrmelon: 'Watermelon', jrbell: 'Gold Bell', jrclover: 'Clover', jrseven: 'Flaming Seven', jrjoker: 'Joker',
  hclime: 'Lime', hctomato: 'Tomato', hccorn: 'Corn', hcavocado: 'Avocado', hconion: 'Onion', hccactus: 'Cactus', hcmaracas: 'Maracas', hcguitar: 'Guitar', hchat: 'Sombrero', hcbell: 'Ribbon Bell', hcchilli: 'Hot Chilli', hcpinata: 'Piñata',
  // r36.95 classic slots, pack C
  dqten: 'Ten', dqjack: 'Jack', dqqueen: 'Queen', dqking: 'King', dqace: 'Ace', dqlamp: 'Clay Lamp', dqscarab: 'Turquoise Scarab', dqeye: 'Lapis Eye', dqcat: 'Golden Cat', dqfalcon: 'Golden Falcon', desertqueen: 'Desert Queen', dqbook: 'Desert Book',
  spcherry: 'Cherries', splemon: 'Lemon', sporange: 'Orange', splime: 'Lime', spgrapes: 'Grapes', spberry: 'Strawberry', spbell: 'Ice Bell', spseven: 'Ice Seven', splashstar: 'Splash',
  wycherry: 'Cherries', wylemon: 'Lemon', wyorange: 'Orange', wyplum: 'Plum', wybell: 'Ribbon Bell', wybar: 'BAR', wyshoe: 'Horseshoe', wyseven: 'Red Seven', flamediamond: 'Flame Diamond',
  signfish: 'Fish', signscales: 'Scales', signwater: 'Water Jug', signbow: 'Bow', signcrab: 'Crab', signram: 'Ram', signtwins: 'Twins', signscorpion: 'Scorpion', signbull: 'Bull', signlion: 'Lion', suncalm: 'Sun', silvermoonface: 'Moon',
  // r36.94 classic slots
  rtcherry: 'Cherries', rtlemon: 'Lemon', rtorange: 'Orange', rtplum: 'Plum', rtgrapes: 'Grapes', rtmelon: 'Watermelon', rtbell: 'Gold Bell', rtseven: 'Ruby Seven',
  sscherry: 'Cherries', sslemon: 'Lemon', ssorange: 'Orange', ssplum: 'Plum', ssgrapes: 'Grapes', ssmelon: 'Watermelon', ssbell: 'Gold Bell', blazeseven: 'Blazing Seven', goldstar: 'Gold Star',
  violetgem: 'Violet Gem', azuregem: 'Azure Gem', jadegem: 'Jade Gem', topazdrop: 'Topaz Drop', sunsetgem: 'Sunset Gem', skybell: 'Silver Bell', skybar: 'BAR', skyseven: 'Blue Seven', returnstar: 'Return Star',
  dieone: 'Die 1', dietwo: 'Die 2', diethree: 'Die 3', diefour: 'Die 4', diefive: 'Die 5', diesix: 'Die 6', dicecup: 'Dice Cup', diceseven: 'Red Seven', dicewild: 'Clover Die', golddie: 'Gold Die',
  fwcherry: 'Cherries', fwlemon: 'Lemon', fwplum: 'Plum', fwmelon: 'Watermelon', fwbell: 'Stage Bell', fwbar: 'BAR', fwdiamond: 'Diamond', fwseven: 'Bulb Seven', fwcrown: 'Crown', fortunewheel: 'Fortune Wheel',
  hsapple: 'Apple', hscarrot: 'Carrot', hswheat: 'Wheat', hslantern: 'Lantern', hssaddle: 'Saddle', hsboots: 'Boots', hshat: 'Hat', hsbell: 'Stable Bell', hshorse: 'Horse', luckyshoe: 'Lucky Horseshoe', hsstable: 'Stable Door',
  rsten: 'Ten', rsjack: 'Jack', rsqueen: 'Queen', rsking: 'King', rsring: 'Ring', rssceptre: 'Sceptre', rschalice: 'Chalice', rsthrone: 'Throne', rscrown: 'Royal Crown', rsjewel: 'Great Jewel', rsorb: 'Royal Orb',
  rblemon: 'Lemon', rbplum: 'Plum', rbcherry: 'Cherries', rbbell: 'Brass Bell', barone: 'Single BAR', bartwo: 'Double BAR', barthree: 'Triple BAR', rbseven: 'Red Seven',
  // r36.89 pack 2
  lemoncandy: 'Lemon Star', mintleaf: 'Mint', violetcookie: 'Macaron', cherrycandy: 'Candied Cherries', apricot: 'Apricot', baklava: 'Baklava', rosejelly: 'Rose Jelly', teapot: 'Teapot', pistachio: 'Pistachio', rosebowl: 'Rose Bowl', rosebud: 'Rosebud', lantern: 'Lantern',
  neonlemon: 'Lemon', neonplum: 'Plum', nightcherry: 'Cherries', bluediamond: 'Blue Diamond', rubyheart: 'Ruby Heart', chromebell: 'Chrome Bell', redchip: 'Red Chip', onyxspade: 'Onyx Spade', chromering: 'Chrome Ring', onyxseven: 'Onyx Seven', neonstar: 'Neon Star', onyxdie: 'Onyx Die',
  pearlmoon: 'Pearl Moon', bluestargem: 'Blue Star', greencrystal: 'Green Crystal', redplanet: 'Red Planet', silvermoon: 'Silver Moon', goldsun: 'Gold Sun', compass: 'Compass', telescope: 'Telescope', ringplanet: 'Ringed Planet', astrolabe: 'Astrolabe', comet: 'Comet', obsdome: 'Observatory',
  pearlclaw: 'Pearl', turqoval: 'Turquoise', ambergothic: 'Amber', emeraldshield: 'Emerald', sapphirehex: 'Sapphire', garnetkite: 'Garnet', goldcrown: 'Pale Crown', ravenfeather: 'Raven Feather', ivorywing: 'Ivory Wing', wingdiamond: 'Winged Diamond', ravenseal: 'Raven Seal', glassprism: 'Prism',
  // r36.91 pack 4
  umbertopaz: 'Topaz', scarletruby: 'Ruby', sunring: 'Sun Ring', firefan: 'Fire Fan', bronzegong: 'Gong', firebowl: 'Fire Bowl', sunchalice: 'Chalice', sunsceptre: 'Sceptre', lioncrown: 'Crown', solardisc: 'Solar Medallion', sunlion: 'Lion', palacegate: 'Palace Gate',
  violetrosette: 'Rosette', amethystround: 'Amethyst', violetcandle: 'Candle', chessboard: 'Chess Board', chessclock: 'Chess Clock', goldrook: 'Rook', crystalbishop: 'Bishop', goldknight: 'Knight', crystalqueen: 'Queen', crystalking: 'King', laurelwreath: 'Laurel Wreath', ivorypawn: 'Pawn',
  yellowcitrine: 'Citrine', cobaltbead: 'Cobalt Bead', bronzefountain: 'Fountain', lemonsprig: 'Lemons', mosaicstar: 'Mosaic Star', courtsunflower: 'Sunflower', enamelbird: 'Songbird', bronzelyre: 'Lyre', goldamphora: 'Amphora', noonsapphire: 'Sapphire', goldsundial: 'Sundial', sundisk: 'Sun Disk',
  nightdiamond: 'Night Diamond', lilacblossom: 'Blossom', icydrop: 'Ice Drop', pinkheartgem: 'Pink Heart', silvercloud: 'Silver Cloud', nightshell: 'Night Shell', moonmoth: 'Moon Moth', violetpearl: 'Violet Pearl', crescentpearl: 'Crescent', fullmoon: 'Full Moon',
  // r36.90 pack 3
  jadering: 'Jade Ring', emeraldhex: 'Emerald', ironchain: 'Iron Chain', greencoal: 'Green Coal', forgetongs: 'Tongs', goldingot: 'Gold Ingots', forgelantern: 'Forge Lantern', smithhammer: 'Hammer', ironshoe: 'Horseshoe', cloverwild: 'Clover Horseshoe', forgeanvil: 'Anvil', goldnail: 'Gold Nail',
  velvetpouch: 'Velvet Pouch', walltorch: 'Torch', castlekey: 'Castle Key', rubybrooch: 'Brooch', warbanner: 'Banner', steelgauntlet: 'Gauntlet', warhorn: 'War Horn', rubychalice: 'Chalice', knighthelm: 'Helmet', oathsword: 'Oath Sword', castlegate: 'Castle Gate', rubyshield: 'Ruby Shield',
  honeydrop: 'Honey Topaz', indigogem: 'Sapphire', datefruit: 'Dates', indigojug: 'Jug', sandrose: 'Desert Rose', duskmoon: 'Moon', sunamulet: 'Sun Amulet', desertlamp: 'Oil Lamp', goldcamel: 'Golden Camel', bluescarab: 'Scarab', sandglass: 'Hourglass', oasisdrop: 'Oasis',
  topazoval: 'Topaz', waxseal: 'Wax Seal', emberflame: 'Flame', violetcluster: 'Violet Crystal', brokencolumn: 'Column', ribbonscroll: 'Scroll', goldquill: 'Quill', amberegg: 'Amber Egg', copperfeather: 'Copper Feather', firebird: 'Firebird', firecodex: 'Ember Codex', skygate: 'Sky Gate',
  // r36.88 pack 1
  icegem: 'Sapphire', greengem: 'Emerald', ambergem: 'Amber', rubygem: 'Ruby', topazgem: 'Topaz', icecrystal: 'Ice Crystal', vaultkey: 'Vault Key', icecrown: 'Frozen Crown', glacier: 'Glacier Diamond', vaultdoor: 'Vault Door', frostorb: 'Frost Orb',
  magmalemon: 'Lemon', magmalime: 'Lime', magmapeach: 'Peach', magmaplum: 'Plum', magmagrape: 'Grapes', amberseed: 'Amber Seed', basaltwedge: 'Basalt Wedge', lavacherry: 'Lava Cherries', pomegranate: 'Pomegranate', lavaorange: 'Lava Orange', volcano: 'Volcano', sunmedal: 'Sun Medallion',
  cornerflag: 'Corner Flag', cards: 'Cards', scarf: 'Scarf', shirt: 'Shirt', stopwatch: 'Stopwatch', gloves: 'Gloves', whistle: 'Whistle', boot: 'Winged Boot', cup: 'Cup', medal: 'Medal', football: 'Football',
  musicnote: 'Note', enamelfan: 'Fan', moonpearl: 'Pearl Moon', bluestar: 'Blue Star', pinkheart: 'Heart', lozenge: 'Ruby Lozenge', headphones: 'Headphones', microphone: 'Microphone', cocktail: 'Cocktail', vinyl: 'Vinyl Record', discoball: 'Disco Ball'
};
const symbolsOf = m => Object.fromEntries(Object.keys(m.symbols).map(s => [s, NAMES[s] || s]));
const entriesOf = m => Object.entries(m.paytable || {}).map(([id, pays]) => ({ id, name: NAMES[id] || id, set: [id], pays: Object.fromEntries(Object.entries(pays).map(([c, v]) => [+c, v])) }));

const evaluators = new Map();
const evaluatorOf = def => { if (!evaluators.has(def.id)) evaluators.set(def.id, new EVAL[MATH[def.id].evaluator](structuredClone(MATH[def.id]))); return evaluators.get(def.id); };
// the evaluator is stateless apart from its pay factor: set it for this round (math scale × the game's payout factor)
const withScale = (ev, k) => { ev.scale = (MATH[ev.def.id].rtp?.scale ?? 1) * k; if (ev.base) ev.base.scale = ev.scale; return ev; };

const fmtMult = v => `x${v}`;

// ---------- lines (golden-book, blazing-fruits, regal-crown) ----------
function toWin(w) {
  if (w.kind === 'special') return { kind: 'expand', entry: w.sym, sym: w.sym, count: w.count, mult: w.mult, cells: w.cells, amount: w.amount };
  return { ...w, entry: w.sym };
}
function playLines(def, ctx) {
  // r36.7: def.fsx.spinsBy (more books, more spins) only with the feature on; switched off it is the original game
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake, def.fsx?.spinsBy && !ctx.noFeature ? { spinsBy: def.fsx.spinsBy } : {});
  const m = MATH[def.id], fs = r.freeSpins, awarded = fs?.awarded || 0, sc = m.freeSpins?.trigger;
  const steps = []; let n = 0, ofTotal = fs?.initial || m.freeSpins?.spins || 0, mult = def.fsx?.mult?.start || 1;
  r.steps.forEach((s, i) => {
    const wins = s.wins.map(toWin);
    if (s.type === 'spin') {
      const st = { type: 'spin', grid: s.rawGrid || s.grid, stops: null, wins, total: s.total };
      if (s.expanded) st.expanded = s.expanded;
      if (awarded) { st.trigger = true; st.triggerCells = ev.scatterCells(s.grid, sc.sym); if (fs.special) st.pick = fs.special; st.freeSpins = fs.initial || m.freeSpins.spins; }   // r36.6: spins given by this trigger (retriggers are added on their own spin)
      steps.push(st);
    } else {
      n++; if (s.retrigger) ofTotal += s.retrigger;
      const expand = wins.filter(w => w.kind === 'expand').flatMap(w => w.cells.map(c => c[0]).filter((x, j, a) => a.indexOf(x) === j));
      // r34 (def.fsx): progressive multiplier on the free spins; it grows after every winning spin and is switched off with ctx.noFeature
      const fx = def.fsx && !ctx.noFeature ? def.fsx.mult : null, used = fx ? mult : 1;
      const paid = used === 1 ? wins : wins.map(w => ({ ...w, amount: round2(w.amount * used), x: used }));
      const total = used === 1 ? s.total : sum(paid);
      if (fx && s.total > 0) mult = Math.min(fx.cap, mult + fx.step);
      steps.push({ type: 'feature', n, of: ofTotal, bar: `${NAMES[fs.special] ? NAMES[fs.special].toUpperCase() + ' · ' : ''}FREE SPIN ${n}/${ofTotal}${s.retrigger ? ' · +' + s.retrigger : ''}${used > 1 ? ' · x' + used : ''}`, grid: s.grid, stops: null, pick: fs.special, expand, wins: paid, total, ...(fx ? { mult: used } : {}), ...(s.retrigger ? { retrigger: s.retrigger } : {}) });
    }
  });
  return { game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, x) => a + x.total, 0)), done: true, feature: !!awarded };
}

// ---------- lines with wilds that stay (r36.88, vegas-magma-grove) ----------
function playSticky(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake), fs = r.freeSpins.awarded, sc = MATH[def.id].freeSpins.trigger.sym, steps = []; let n = 0;
  for (const s of r.steps) {
    const wins = s.wins.map(toWin);
    if (s.type === 'spin') { const g = s.rawGrid || s.grid; steps.push({ type: 'spin', grid: g, stops: null, wins, total: s.total, ...(s.expanded ? { expanded: s.expanded } : {}), ...(fs ? { trigger: true, triggerCells: ev.scatterCells(g, sc), freeSpins: fs } : {}) }); continue; }
    n++; const lock = s.held.length + s.newly.length;
    steps.push({ type: 'feature', n, of: fs, bar: `FREE SPIN ${n}/${fs}${lock ? ` · ${lock} LAVA REEL${lock > 1 ? 'S' : ''}` : ''}`, grid: s.grid, stops: null, ...(s.held.length ? { heldReels: s.held } : {}), newly: s.newly, wins, total: s.total });
  }
  return { game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, x) => a + x.total, 0)), done: true, feature: !!fs };
}

// ---------- r36.89 pack 2: growing multiplier, wild respins, walking wilds, ways with falling symbols ----------
const finish = (def, ctx, steps, feature) => ({ game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, x) => a + x.total, 0)), done: true, feature });
const triggerOf = (ev, def, grid, fs) => fs ? { trigger: true, triggerCells: ev.scatterCells(grid, MATH[def.id].freeSpins.trigger.sym), freeSpins: fs } : {};
function playPack2(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake), fs = r.freeSpins.awarded, steps = []; let n = 0;
  for (const s of r.steps) {
    const wins = s.wins.map(toWin);
    if (s.type === 'spin') { const g = s.rawGrid || s.grid; steps.push({ type: 'spin', grid: g, stops: null, wins, total: s.total, ...(s.expanded ? { expanded: s.expanded } : {}), ...triggerOf(ev, def, g, fs) }); continue; }
    n++; const free = { type: 'feature', n, of: fs, grid: s.grid, stops: null, wins, total: s.total };
    if (r.respins) steps.push({ type: 'respin', grid: s.grid, stops: null, heldReels: s.held, expanded: [...s.held, ...s.newly], wins, total: s.total });
    else if (s.mult) steps.push({ ...free, mult: s.mult, up: s.up, bar: `FREE SPIN ${n}/${fs} · x${s.mult}` });
    else steps.push({ ...free, newly: s.newly, bar: `FREE SPIN ${n}/${fs}${s.walk.length + s.newly.length ? ` · ${s.walk.length + s.newly.length} COMET${s.walk.length + s.newly.length > 1 ? 'S' : ''}` : ''}` });
  }
  return finish(def, ctx, steps, !!fs);
}
function playCascade(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake), fs = r.freeSpins.awarded, steps = []; let n = 0;
  for (const sp of r.steps) {
    const free = sp.type === 'free'; if (free) n++;
    sp.screens.forEach((s, i) => {
      const wins = [...s.wins.map(toWin), ...(i ? [] : sp.scatter.map(toWin))], total = round2(wins.reduce((a, w) => a + w.amount, 0)), bar = `${free ? `FREE SPIN ${n}/${fs} · ` : ''}MULTIPLIER x${s.mult}`;
      if (i) steps.push({ type: 'tumble', n: i, removed: s.removed, drops: s.drops, grid: s.grid, wins, total, mult: s.mult, bar });
      else steps.push({ type: free ? 'feature' : 'spin', grid: s.grid, stops: null, wins, total, ...(free ? { n, of: fs, mult: s.mult, bar } : triggerOf(ev, def, s.grid, fs)) });
    });
  }
  return finish(def, ctx, steps, !!fs);
}

// ---------- r36.90 pack 3: forged symbols, mystery shields, turned-back spins, giant symbol ----------
// `morph` lists the cells that change after the reels have stopped: [reel, row, new symbol]; the step is paid on `view`
const morphOf = s => { const m = []; if (s.view) s.grid.forEach((col, r) => col.forEach((x, y) => { if (s.view[r][y] !== x) m.push([r, y, s.view[r][y]]); })); return m.length ? { morph: m, view: s.view } : {}; };
function playPack3(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake), fs = r.freeSpins.awarded, steps = [], up = s => NAMES[s].toUpperCase(); let n = 0;
  for (const s of r.steps) {
    const wins = s.wins.map(toWin), mo = morphOf(s), shield = s.to ? { morphMsg: `RUBY SHIELDS: ${up(s.to)}` } : {};
    if (s.type === 'spin') { steps.push({ type: 'spin', grid: s.grid, stops: null, wins, total: s.total, ...mo, ...shield, ...triggerOf(ev, def, s.grid, fs) }); continue; }
    n = s.n || n + 1; const f = { type: 'feature', n, of: fs, grid: s.grid, stops: null, wins, total: s.total, ...mo }, bar = `FREE SPIN ${n}/${fs}`;
    if (s.forged) steps.push({ ...f, forged: s.forged, nails: s.nails, morphMsg: s.newly.length ? `${s.newly.map(up).join(', ')} FORGED!` : 'FORGED!', bar: bar + (s.forged.length ? ` · ${s.forged.length} FORGED` : '') });
    else if (s.held) steps.push({ ...f, ...shield, ...(s.held.length ? { heldCells: s.held, heldSym: MATH[def.id].mystery.sym } : {}), bar: bar + (s.cells.length ? ` · ${s.cells.length} SHIELD${s.cells.length > 1 ? 'S' : ''}` : '') });
    else if (s.giant) steps.push({ ...f, giant: s.giant, bar });
    else steps.push({ ...f, turn: s.turn, ...(s.back ? { back: true } : {}), bar: bar + (s.turn ? ` · TURNED BACK ${s.turn}×` : '') });
  }
  return finish(def, ctx, steps, !!fs);
}

// ---------- r36.91 pack 4: Lions with multipliers, climbing Pawns, twin reels, clusters with a rising tide ----------
function playPack4(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake), fs = r.freeSpins.awarded, steps = []; let n = 0;
  for (const s of r.steps) {
    const free = s.type === 'free'; if (free) n++; const bar = `FREE SPIN ${n}/${fs}`;
    if (s.screens) { s.screens.forEach((q, i) => {
      const wins = [...q.wins.map(toWin), ...(i ? [] : s.scatter.map(toWin))], total = round2(wins.reduce((a, w) => a + w.amount, 0)), tide = free ? { mult: q.mult, bar: `${bar} · TIDE x${q.mult}` } : {};
      if (i) steps.push({ type: 'tumble', n: i, removed: q.removed, drops: q.drops, grid: q.grid, wins, total, ...tide });
      else steps.push({ type: free ? 'feature' : 'spin', grid: q.grid, stops: null, wins, total, ...(free ? { n, of: fs, ...tide } : triggerOf(ev, def, q.grid, fs)) }); }); continue; }
    const wins = s.wins.map(toWin); if (!free) { steps.push({ type: 'spin', grid: s.grid, stops: null, wins, total: s.total, ...triggerOf(ev, def, s.grid, fs) }); continue; }
    const f = { type: 'feature', n, of: fs, grid: s.grid, stops: null, wins, total: s.total, bar };
    if (s.mults) steps.push({ ...f, ...(Object.keys(s.mults).length ? { wildx: s.mults } : {}) });
    else if (s.crowned) steps.push({ ...f, ...(s.held.length ? { heldCells: s.held, heldSym: MATH[def.id].freeSpins.pawn.sym, heldCls: 'climbing' } : {}), ...(s.crowned.length ? { expand: s.crowned, pick: MATH[def.id].wild.sym, expandMsg: s.crowned.length > 1 ? 'PAWNS PROMOTED!' : 'PAWN PROMOTED!' } : {}), bar: bar + (s.pawns ? ` · ${s.pawns} PAWN${s.pawns > 1 ? 'S' : ''} ON THE WAY` : '') });
    else steps.push({ ...f, twin: s.twin, bar: `${bar} · ${s.twin.size} TWIN REELS` });
  }
  return finish(def, ctx, steps, !!fs);
}

// ---------- r36.94 classic slots: full screen, stacked reels, star respins, a throw of dice, a prize wheel, tripled spins, third reel ----------
function playClassic(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake, def.buys ? { ...(ctx.buy ? { buy: Math.max(0, +ctx.buy - 1) } : {}), bet: ctx.way || 0 } : {}), fs = r.freeSpins, steps = []; let n = 0, of = fs.initial, bonus = !!fs.awarded;
  for (const s of r.steps) {
    const wins = s.wins.map(toWin), st = { grid: s.rawGrid || s.grid, stops: null, wins, total: s.total };
    if (s.type === 'spin') steps.push({ type: 'spin', ...st, ...(s.expanded ? { expanded: s.expanded } : {}), ...(s.view ? { ...morphOf(s), morphMsg: 'SPLASH!' } : {}), ...(fs.special ? { pick: fs.special } : {}), ...(s.full ? { fullx: s.full } : {}), ...(s.coins?.length ? { bells: Object.fromEntries(s.coins.map(p => [p.cell.join(), p.value])) } : {}), ...(s.stacked ? { stack: s.stack, stacked: s.stacked } : {}), ...(s.newly?.length ? { expanded: s.newly } : {}), ...(r.cells ? { trigger: true, triggerCells: r.cells } : {}), ...triggerOf(ev, def, s.rawGrid || s.grid, fs.initial) });
    else if (s.type === 'respin') steps.push({ type: 'respin', ...st, heldReels: s.held, ...(s.mult ? { mult: s.mult, say: `STREAK ${s.streak} · NEXT WIN x${s.mult}` } : def.wild ? { expanded: [...s.held, ...s.newly] } : { oneMore: true }) });
    else if (s.type === 'prize') { bonus = true; steps.push({ type: 'prize', kind: s.kind, mult: s.mult, ...(s.kind === 'dice' ? { dice: s.dice, by: s.by, double: s.double } : { index: s.index, segments: s.segments }), wins, total: s.total }); }
    else {
      n++; if (s.retrigger) of += s.retrigger; const more = s.retrigger ? { retrigger: s.retrigger } : {}, bar = `FREE SPIN ${n}/${of}`;
      if (s.special) steps.push({ type: 'feature', n, of, ...st, pick: s.special, expand: [...new Set(wins.filter(w => w.kind === 'expand').flatMap(w => w.cells.map(x => x[0])))], ...more, bar: `${NAMES[s.special].toUpperCase()} · ${bar}` });
      else if (s.chilli != null) steps.push({ type: 'feature', n, of, ...st, ...(s.newly ? { newly: s.newly } : {}), ...more, bar: `${bar}${s.chilli ? ` · ${s.chilli} CHILLI REEL${s.chilli > 1 ? 'S' : ''}` : ''}` });   // r36.98
      else steps.push({ type: 'feature', n, of, ...st, mult: s.mult, ...(s.newly ? { newly: s.newly } : {}), ...more, bar: `${bar} · ALL WINS x${s.mult}` });
    }
  }
  return { ...finish(def, ctx, steps, bonus), ...(def.buys ? { cost: r.cost, bought: r.bought, ...(ctx.way ? { way: ctx.way } : {}), ...(r.given ? { given: r.given } : {}) } : {}) };
}

// ---------- r37.07 pack N: changing reels, the train, the wolf, the thief, the tower, two coin boards, the island ----------
function playPackN(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), m = MATH[def.id], r = ev.play(new RandRNG(ctx.rand), ctx.stake, ctx.buy ? { buy: Math.max(0, +ctx.buy - 1) } : {}), fs = r.freeSpins.awarded, steps = [], rows = m.board.rows; let n = 0, on = false;
  const pad = g => m.heights ? g.map(c => [...c, ...Array(rows - c.length).fill('hhnone')]) : g;   // a short reel ends with empty places
  for (const s of r.steps) {
    const st = { stops: null, wins: s.wins ? s.wins.map(toWin) : [], total: s.total || 0, ...(s.grid ? { grid: pad(s.grid) } : {}), ...(s.ways ? { ways: s.ways } : {}), ...(s.train ? { train: true } : {}) };
    if (s.type === 'lock' || s.type === 'lockend' || s.type === 'dig') { on = true; const { wins, total, ...rest } = s; steps.push({ ...rest, wins: st.wins, total: st.total }); continue; }
    if (s.type === 'tumble') { steps.push({ type: 'tumble', n: (steps.at(-1).type === 'tumble' ? steps.at(-1).n : 0) + 1, removed: s.removed, drops: s.drops, ...st }); continue; }
    if (s.type === 'steal') { steps.push({ type: 'steal', stolen: s.stolen, cells: s.cells, by: s.by, ...st }); continue; }
    if (s.type === 'free') { n++; steps.push({ type: 'feature', n, of: fs, bar: `FREE SPIN ${n}/${fs}`, ...st, ...(s.howl ? { expand: s.howl, pick: def.wild, expandMsg: 'THE WOLF HOWLS!' } : {}), ...(s.floor ? { floor: s.floor, mult: s.mult, up: s.up, floors: m.tower.floors } : {}) }); continue; }
    steps.push({ type: 'spin', ...st, ...(s.howl ? { expanded: s.howl } : {}), ...(s.coins ? { bells: s.coins } : {}), ...triggerOf2(ev, m, s.grid, fs) });
  }
  return { ...finish(def, ctx, steps, !!fs || on), cost: r.cost, bought: r.bought };
}
const triggerOf2 = (ev, m, grid, fs) => fs ? { trigger: true, triggerCells: ev.scatterCells(grid, m.scatter.sym), freeSpins: fs } : {};

// ---------- r37.09 packs G to J: the evaluator already gives every step as the screen needs it ----------
function playPackO(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), m = MATH[def.id], r = ev.play(new RandRNG(ctx.rand), ctx.stake, { ...(def.buys && ctx.buy ? { buy: Math.max(0, +ctx.buy - 1) } : {}), state: ctx.state }), fs = r.freeSpins.awarded, steps = []; let n = 0, k = 0, on = false;
  for (const s of r.steps) {
    const { rawGrid, ...s0 } = s, st = { ...s0, ...(rawGrid ? { grid: rawGrid } : {}), stops: null, wins: (s.wins || []).map(toWin), total: s.total || 0 }; k = s.type === 'tumble' ? k + 1 : 0; if (/^(lock|lockend|strike)$/.test(s.type)) { on = true; delete st.stops; }
    if (s.type === 'tumble') steps.push({ ...st, n: k, ...(s.mult > 1 ? { bar: n ? `FREE SPIN ${n}/${fs} · x${s.mult}` : `MULTIPLIER x${s.mult}` } : {}) });
    else if (s.type === 'free') { n++; steps.push({ ...st, type: 'feature', n, of: fs, bar: `FREE SPIN ${n}/${fs}${s.mult > 1 ? ` · x${s.mult}` : ''}${s.allx ? ` · ALL WINS x${s.allx}` : ''}` }); }
    else steps.push({ ...st, ...(s.type === 'spin' && fs && !s.trigger ? triggerOf2(ev, m, s.grid, fs) : {}) });
  }
  return { ...finish(def, ctx, steps, !!fs || on), ...(def.buys ? { cost: r.cost, bought: r.bought } : {}), ...(r.nextState ? { nextState: r.nextState } : {}) };
}

// ---------- r37.06 pack M: twin tables, the turning ring, the walking Caramel, the hexagon board ----------
function playPackM(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake, def.buys && ctx.buy ? { buy: Math.max(0, +ctx.buy - 1) } : {}), fs = r.freeSpins.awarded, steps = [], rows = MATH[def.id].board.rows; let n = 0;
  const pad = g => def.columns ? g.map(c => [...c, ...Array(rows - c.length).fill('hhnone')]) : g;   // the board of hexagons has shorter reels at the sides
  r.steps.forEach((s, j) => {
    const free = s.type === 'free'; if (free) n++;
    if (s.screens) s.screens.forEach((q, i) => {
      const w = [...q.wins.map(toWin), ...(i ? [] : s.scatter.map(toWin))], st = { grid: pad(q.grid), wins: w, total: round2(w.reduce((a, x) => a + x.amount, 0)) };
      if (i) steps.push({ type: 'tumble', n: i, removed: q.removed, drops: q.drops, ...st, ...(q.walk?.length ? { walk: q.walk, view: pad(q.view) } : {}) }); else steps.push({ type: free ? 'feature' : 'spin', stops: null, ...st, ...(free ? { n, of: fs, bar: `FREE SPIN ${n}/${fs}` } : triggerOf(ev, def, q.grid, fs)) }); });
    else steps.push({ type: s.type, grid: s.grid, stops: null, wins: s.wins.map(toWin), total: s.total, ...(j ? { turn: j } : {}), ...(s.view ? { ...morphOf(s), morphMsg: 'TWIN STARS!' } : {}) });
  });
  return { ...finish(def, ctx, steps, !!fs), ...(def.buys ? { cost: r.cost, bought: r.bought } : {}) };
}

// ---------- r37.05 pack L: equal corners, counted Diamonds, Gates that stay, free spins with the best symbols ----------
function playPackL(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake), fs = r.freeSpins.awarded, steps = []; let n = 0;
  r.steps.forEach((s, i) => {
    const st = { grid: s.grid, stops: null, wins: s.wins.map(toWin), total: s.total }, last = r.steps[i + 1]?.type !== 'respin';
    if (s.type === 'free') steps.push({ type: 'feature', n: ++n, of: fs, ...st, ...(s.newly?.length ? { newly: s.newly } : {}), bar: `FREE SPIN ${n}/${fs}` });
    else steps.push({ type: s.type, ...st, ...(s.held ? { heldReels: s.held, say: 'TWO GATES STAY · ONE MORE SPIN' } : {}), ...(s.corners ? { note: `${s.corners} CORNERS · x${s.wins.at(-1).mult}` } : {}), ...(s.x > 1 ? { note: `${s.diamonds} DIAMOND${s.diamonds > 1 ? 'S' : ''} · x${s.x}` } : {}), ...(last ? triggerOf(ev, def, s.grid, fs) : {}) });
  });
  return finish(def, ctx, steps, !!fs);
}

// ---------- r37.05 pack K: giant fruits, the sum of the middle row, twin Crowns, the King's row ----------
function playPackK(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), [s] = ev.play(new RandRNG(ctx.rand), ctx.stake).steps, pts = MATH[def.id].points;
  return finish(def, ctx, [{ type: 'spin', grid: s.grid, stops: null, wins: s.wins.map(toWin), total: s.total, ...(s.giants ? { giants: s.giants } : {}), ...(s.sum ? { dice: s.grid.map(c => pts[c[1]]), sum: s.sum, ...(s.sumx ? { sumx: s.sumx } : {}) } : {}), ...(s.view ? { ...morphOf(s), morphMsg: def.rowMsg } : {}) }], false);
}

// ---------- r37.02 pack F: locked wins, wilds that stay with their multiplier, marked places ----------
function playPackF(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake, def.buys && ctx.buy ? { buy: Math.max(0, +ctx.buy - 1) } : {}), fs = r.freeSpins.awarded, steps = [], cellsOf = m => Object.keys(m).map(k => k.split(',').map(Number)); let n = 0;
  for (const s of r.steps) {
    const free = s.type === 'free', wins = s.wins?.map(toWin), bar = free ? `FREE SPIN ${++n}/${fs}` : '';
    if (s.screens) s.screens.forEach((q, i) => {
      const w = [...q.wins.map(toWin), ...(i ? [] : s.scatter.map(toWin))], st = { grid: q.grid, wins: w, total: round2(w.reduce((a, x) => a + x.amount, 0)), spots: q.spots };
      if (i) steps.push({ type: 'tumble', n: i, removed: q.removed, drops: q.drops, ...st }); else steps.push({ type: free ? 'feature' : 'spin', stops: null, ...st, ...(free ? { n, of: fs, bar } : triggerOf(ev, def, q.grid, fs)) }); });
    else if (s.type === 'respin') steps.push({ type: 'respin', grid: s.grid, stops: null, heldReels: [], lock: s.hold, won: steps[steps.length - 1].soFar, wins, total: s.total, ...(s.soFar ? { soFar: s.soFar } : {}) });
    else if (free) steps.push({ type: 'feature', n, of: fs, grid: s.grid, stops: null, wins, total: s.total, bar: bar + (cellsOf(s.mults).length ? ` · ${cellsOf(s.mults).length} CAT HOUSE${cellsOf(s.mults).length > 1 ? 'S' : ''}` : ''), ...(Object.keys(s.held).length ? { heldCells: cellsOf(s.held), heldSym: def.wild, heldx: s.held } : {}), ...(Object.keys(s.mults).length ? { wildx: s.mults } : {}) });
    else steps.push({ type: 'spin', grid: s.grid, stops: null, wins, total: s.total, ...(s.soFar ? { soFar: s.soFar } : {}), ...(s.mults && Object.keys(s.mults).length ? { wildx: s.mults } : {}), ...triggerOf(ev, def, s.grid, fs) });
  }
  return { ...finish(def, ctx, steps, !!fs), ...(def.buys ? { cost: r.cost, bought: r.bought } : {}) };
}

// ---------- r36.98 pack D: the player chooses the free spins; coins that lock ----------
function playChoice(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake), s = r.steps[0], st = { type: 'spin', grid: s.grid, stops: null, wins: s.wins.map(toWin), total: s.total };
  if (!r.choice) return finish(def, ctx, [st], false);
  const round = finish(def, ctx, [{ ...st, trigger: true, triggerCells: r.cells }], true); return { ...round, done: false, pending: { kind: 'freechoice', count: r.cells.length, options: r.choice } };
}
function resolveChoice(def, ctx, round, hidden, choice) {
  const o = round.pending?.options?.[choice]; if (!Number.isInteger(choice) || !o) throw new Error('Choose one of the three.');
  const ev = withScale(evaluatorOf(def), ctx.k), list = ev.free(new RandRNG(ctx.rand), round.stake, o); let of = o.spins; const { pending, ...rest } = round;
  const steps = [...round.steps, ...list.map((s, i) => { if (s.retrigger) of += s.retrigger; return { type: 'feature', n: i + 1, of, grid: s.grid, stops: null, wins: s.wins.map(toWin), total: s.total, ...(o.mult > 1 ? { mult: o.mult } : {}), ...(s.retrigger ? { retrigger: s.retrigger } : {}), bar: `FREE SPIN ${i + 1}/${of}${o.mult > 1 ? ` · ALL WINS x${o.mult}` : ''}` }; })];
  return { round: { ...rest, choice, steps, total: round2(steps.reduce((a, x) => a + x.total, 0)), done: true } };
}
function playCoins(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake), C = MATH[def.id].coins, s = r.steps[0], h = r.steps[1], key = p => p.cell.join();
  const steps = [{ type: 'spin', grid: s.grid, stops: null, wins: s.wins.map(toWin), total: s.total, ...(s.coins ? { bells: Object.fromEntries(s.coins.map(p => [key(p), p.value])) } : {}), ...(h ? { trigger: true, triggerCells: s.coins.map(p => p.cell) } : {}) }];
  if (h) {
    const board = {}, kinds = {}, add = list => list.forEach(p => { board[key(p)] = p.value; kinds[key(p)] = 'cash'; }), shot = (fresh, left) => steps.push({ type: 'hold', board: { ...board }, kinds: { ...kinds }, fresh: fresh.map(p => p.cell), left, wins: [], total: 0 });
    add(h.start); shot(h.start, C.spins); for (const l of h.log) { add(l.landed); shot(l.landed, l.left); }
    for (const p of h.list) if (h.full.includes(p.cell[0])) board[key(p)] = p.value * C.reelMult;
    steps.push({ type: 'collect', board, kinds, full: h.full.length === def.board.reels, ...(h.full.length ? { fullReels: h.full, fullMult: C.reelMult } : {}), wins: [{ kind: 'collect', count: h.list.length, amount: h.total, mult: h.mult }], total: h.total });
  }
  return finish(def, ctx, steps, !!h);
}

// ---------- r36.98 pay anywhere with orbs (Vegas Bonanza, Vegas Olimp Gates) ----------
// ctx.buy = 1-based number in def.buys; ctx.way = index in def.bets. The orbs' multiplier is a step of its own ('meter').
function playAnywhere(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake, { ...(ctx.buy ? { buy: Math.max(0, +ctx.buy - 1) } : {}), bet: ctx.way || 0 }), steps = []; let n = 0, of = r.freeSpins.initial, held = 0;
  for (const sp of r.spins) {
    const free = sp.mode === 'free', from = steps.length; if (free) { n++; if (sp.retrigger) of += sp.retrigger; }
    sp.steps.forEach((s, i) => {
      const values = Object.fromEntries(s.bombs.map(b => [b.cell.join(), b.value])), wins = s.wins.map(toWin), st = { grid: s.grid, wins, total: s.total, ...(s.bombs.length ? { values } : {}), ...(free && ev.def.freeSpins.persist ? { held } : {}) };
      if (i) { const removed = sp.steps[i - 1].removed || [], drops = Array(ev.def.board.reels).fill(0); removed.forEach(([c]) => drops[c]++); steps.push({ ...st, type: 'tumble', n: i, removed, drops, ...(ev.def.midnight ? { fall: i, ...(sp.steps[i - 1].midnight ? { midnight: true } : {}) } : {}) }); return; }
      if (sp.scatter.amount) { wins.push({ kind: 'scatter', sym: ev.def.scatter.sym, entry: ev.def.scatter.sym, count: sp.scatter.count, mult: sp.scatter.mult, cells: sp.scatter.cells, amount: sp.scatter.amount }); st.total = round2(st.total + sp.scatter.amount); }
      if (free) steps.push({ ...st, type: 'feature', n, of, left: of - n, stops: null, bar: `FREE SPIN ${n}/${of}`, ...(sp.retrigger ? { retrigger: sp.retrigger } : {}) });
      else steps.push({ ...st, type: 'spin', stops: null, ...(r.freeSpins.awarded ? { trigger: true, triggerCells: sp.scatter.cells, freeSpins: r.freeSpins.initial } : {}) });
    });
    if (sp.multiplier > 1) { const last = steps[steps.length - 1], amount = round2(round2(sp.raw * sp.multiplier) - sp.raw); steps.push({ type: 'meter', grid: last.grid, values: last.values || {}, meter: sp.multiplier, base: sp.raw, ...(sp.runAfter != null ? { before: sp.before, added: sp.orbs } : {}), wins: [{ kind: 'meter', mult: sp.multiplier, base: sp.raw, amount }], total: amount }); }
    if (sp.runAfter != null) held = sp.runAfter;
    if (sp.capped) {   // the highest win of the game: what goes over it is taken off, from the last step back
      let over = round2(steps.slice(from).reduce((a, x) => a + x.total, 0) - sp.paid); steps[steps.length - 1].max = true;
      for (let i = steps.length - 1; i >= from && over > 0; i--) { const cut = Math.min(over, steps[i].total); steps[i].total = round2(steps[i].total - cut); over = round2(over - cut); let c = cut; for (const w of [...steps[i].wins].reverse()) { const q = Math.min(c, w.amount); w.amount = round2(w.amount - q); c = round2(c - q); } }
    }
  }
  return { ...finish(def, ctx, steps, r.freeSpins.awarded > 0), cost: r.cost, bought: r.bought, ...(ctx.way ? { way: ctx.way } : {}), ...(r.maxed ? { maxed: true } : {}) };
}

// ---------- hold & spin (crown-bell-link-40) ----------
function playHold(def, ctx) {
  // r36.78 (hold.pool): the chance of a jackpot Bell grows with the stake, full from hold.jpFullStake
  const m = MATH[def.id], jpScale = m.hold.pool ? Math.min(1, ctx.stake / (m.hold.jpFullStake || 1)) : 1;
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake, { jpScale }), key = c => c[0] + ',' + c[1];
  // r36.80: the grid as it landed; a Crown that fills its reel in a winning line is listed in `expanded` (shown filling, in flames)
  const steps = r.steps.filter(s => s.type === 'spin').map(s => ({ type: 'spin', grid: s.rawGrid || s.grid, stops: null, wins: s.wins.map(w => ({ ...w, entry: w.sym })), total: s.total, ...(s.expanded ? { expanded: s.expanded } : {}), ...(s.booster ? { booster: s.booster.reel, boostFrom: s.booster.before } : {}),
    ...(s.bells ? { bells: Object.fromEntries(Object.entries(s.bells).map(([k, p]) => [k, p.kind === 'jackpot' ? 'jp:' + p.label : p.value])) } : {}) }));   // r36.81: what each landed Bell carries
  const h = r.steps.find(s => s.type === 'hold');
  if (h) {
    steps[0].trigger = true; steps[0].triggerCells = ev.bonusCells(h.grid);
    const b = h.bonus, board = {}, kinds = {}, add = list => list.forEach(p => { board[key(p.cell)] = p.value; kinds[key(p.cell)] = p.kind === 'jackpot' ? 'jp:' + p.label : p.kind; });
    add(b.start);
    steps.push({ type: 'hold', board: { ...board }, kinds: { ...kinds }, fresh: b.start.map(p => p.cell), left: m.hold.respins, start: null, wins: [], total: 0 });
    for (const l of b.log) { add(l.landed); steps.push({ type: 'hold', board: { ...board }, kinds: { ...kinds }, fresh: l.landed.map(p => p.cell), left: l.left, wins: [], total: 0 }); }
    steps.push({ type: 'collect', board: { ...board }, kinds: { ...kinds }, full: b.full, mult: b.mult, ...(b.fullMult ? { fullMult: b.fullMult } : {}), ...(b.pools ? { pools: b.pools } : {}), wins: [{ kind: 'collect', count: b.locked.length, amount: b.total, mult: b.cashMult }], total: b.total });
  }
  const pools = h?.bonus.pools;   // jackpot levels won in the bonus: the server pays them from the jackpot meters
  return { game: def.id, v: def.version, stake: ctx.stake, steps, total: round2(steps.reduce((a, x) => a + x.total, 0)), done: true, feature: !!h, ...(pools ? { pools } : {}) };
}

// ---------- tumble (sweet-tumble) ----------
function playTumble(def, ctx) {
  const ev = withScale(evaluatorOf(def), ctx.k), r = ev.play(new RandRNG(ctx.rand), ctx.stake, { buy: !!ctx.buy, ...(def.spinsBy ? { spinsBy: def.spinsBy } : {}) });
  const awarded = r.freeSpins.awarded, steps = [], orbBase = !!MATH[def.id].bomb?.base;   // r36.88: multipliers in the base game too
  let freeN = 0, freeOf = r.freeSpins.initial ?? awarded;   // r36.7: the bar starts at the spins of the trigger; a retrigger adds its own
  r.spins.forEach((sp, si) => {
    const free = sp.mode === 'free', seq = sp.steps;
    if (free) freeN++;
    if (free && sp.retrigger) freeOf += sp.retrigger;
    seq.forEach((s, i) => {
      const values = {}; (s.bombs || []).forEach(b => { values[b.cell.join(',')] = b.value; });
      const bombsHere = (s.bombs || []).reduce((a, b) => a + b.value, 0);
      const wins = s.wins.map(w => ({ ...w, entry: w.sym }));
      let total = s.total;
      if (i === 0 && sp.scatter?.amount) { wins.push({ kind: 'scatter', sym: ev.def.scatter.sym, entry: ev.def.scatter.sym, count: sp.scatter.count, mult: sp.scatter.mult, cells: sp.scatter.cells, amount: sp.scatter.amount }); total = round2(total + sp.scatter.amount); }
      const st = { grid: s.grid, wins, total, ...((free || orbBase) && Object.keys(values).length ? { values, meter: bombsHere } : {}) };
      if (i === 0) {
        if (free) Object.assign(st, { type: 'feature', n: freeN, of: freeOf, bar: `FREE SPIN ${freeN}/${freeOf}${sp.retrigger ? ' · +' + sp.retrigger : ''}`, stops: null, ...(sp.retrigger ? { retrigger: sp.retrigger } : {}) });
        else Object.assign(st, { type: 'spin', stops: null });
        if (!free && awarded && !r.bought) { st.trigger = true; st.triggerCells = sp.scatter.cells; st.freeSpins = r.freeSpins.initial ?? awarded; }
      } else {
        const prev = seq[i - 1], removed = prev.removed || [], drops = Array(ev.def.board.reels).fill(0);
        removed.forEach(([c]) => { drops[c]++; });
        Object.assign(st, { type: 'tumble', n: i, removed, drops });
      }
      steps.push(st);
    });
    if ((free || orbBase) && sp.multiplier > 1 && sp.raw > 0) {
      const last = steps[steps.length - 1], amount = round2(sp.raw * sp.multiplier) - sp.raw;
      steps.push({ type: 'meter', grid: last.grid, values: last.values || {}, meter: sp.multiplier, base: sp.raw, wins: [{ kind: 'meter', mult: sp.multiplier, base: sp.raw, amount: round2(amount) }], total: round2(amount) });
    }
  });
  return { game: def.id, v: def.version, stake: ctx.stake, cost: r.cost, bought: r.bought, steps, total: round2(steps.reduce((a, x) => a + x.total, 0)), done: true, feature: awarded > 0 };
}

// ---------- rules text for the "How to play" sheet ----------
const tbl = pays => `<table>${Object.entries(pays).sort((a, b) => b[0] - a[0]).map(([c, v]) => `<tr><td>${c}</td><td>${v}×</td></tr>`).join('')}</table>`;
function sheetOf(def) {
  return ({ stake, fmt, src, title, ro }) => {   // ro: the Romanian texts (rules-ro.js), when the player reads in Romanian
    const X = ro?.UI, [howWin, feature, ending] = ro?.RO[def.id] || [def.howWin, def.feature, def.ending], m = MATH[def.id], line = def.lines ? stake / def.lines : stake;
    const rows = Object.entries(m.paytable).reverse().map(([s, pays]) => `<div class="pt"><div class="pt-i"><img src="${src(s)}" alt=""></div><b>${NAMES[s] || s}</b><small>${X ? (def.lines ? X.perLine : X.group) : def.lines ? 'per line' : 'cluster'}</small>${tbl(pays)}</div>`).join('');
    const extra = [m.scatter && `<div class="pt"><div class="pt-i"><img src="${src(m.scatter.sym)}" alt=""></div><b>${NAMES[m.scatter.sym]}</b><small>${X ? X.scat : 'scatter · × total stake'}</small>${tbl(m.scatter.pays)}</div>`].filter(Boolean).join('');
    return `<div class="rules"><h3>${title || def.title}</h3><p>${howWin}</p><p><b>${X ? X.feature : 'Feature.'}</b> ${feature}</p><p><b>${X ? X.ends : 'Round ends.'}</b> ${ending}</p><p>${X ? (def.lines ? X.lineBet : X.stake) : `Current ${def.lines ? 'line bet' : 'total stake'}`}: <b>${fmt(line)}</b>. ${X ? X.server : 'Results are decided by the server.'}${def.features.gamble ? ' ' + (X ? X.gamble : 'Gamble ×2 is available after a win.') : ''}</p><div class="ptgrid">${rows}${extra}</div></div>`;
  };
}

const base = { version: 1, payBasis: 'stake', fixtures: [], features: { gamble: true, jackpot: true } };
const line = (id, text) => ({
  ...base, id, family: 'lines', board: MATH[id].board, lines: MATH[id].lines, label: `${MATH[id].lines} LINES`, title: MATH[id].title,
  symbols: symbolsOf(MATH[id]), entries: entriesOf(MATH[id]), scatters: [MATH[id].scatter, ...(MATH[id].scatters || [])].filter(Boolean).map(x => ({ sym: x.sym, name: NAMES[x.sym] })),
  wild: MATH[id].wild?.sym, expandWild: !!MATH[id].wild?.expand, weights: MATH[id].weights.base, engine5: true, freeBy: MATH[id].freeSpins?.by, ...text
});

// r36.87: the Golden Bells family (same rules; lines, prizes and the bonus symbol differ)
const bells = (id, { one = 'Bell', many = 'Bells', name = 'Bell bonus', pool = 'Vegas Golden Bell' } = {}) => {
  const m = MATH[id], h = m.hold, tok = h.sym, cash = h.prizes.filter(p => p.kind === 'cash').map(p => p.value), lo = Math.min(...cash), hi = Math.max(...cash), n = m.lines, B = m.board, all = B.reels * B.rows, C = m.wild.expand.reels.map(r => r + 1), on = m.weights.base.flatMap((w, r) => w.star ? [r + 1] : []), list = a => a.slice(0, -1).join(', ') + ' and ' + a.at(-1);
  return { ...line(id, {
      howWin: `Fruits and sevens pay on ${n} fixed lines on ${B.reels} reels and ${B.rows} rows, from the first reel to the right; every fruit pays from 3 in a row${B.reels > 5 ? ' and six in a row pay most' : ''}. Your stake is shared equally by the ${n} lines. The Crown is wild on reels ${list(C)} and stands in for every symbol except Stars, Dollars and Golden ${many}; when a Crown links a win it bursts into flames and fills its whole reel (only then). On one line only the highest win is paid; wins on different lines are added.`,
      feature: `${h.trigger} or more Golden ${many} anywhere start the ${name}: the ${many} lock with their prizes and you get ${h.respins} respins, started when you press START; every new ${one} locks too and sets the respins back to ${h.respins}. Every ${one} shows its prize as soon as it lands: gold ${many} pay ${lo}× to ${hi}× your total stake; a purple MINI ${one} pays 10× and a blue MINOR ${one} 50× your stake (each one, as often as they come); a green MAJOR ${one} pays the ${pool} MAJOR jackpot and ${h.need.grand} red GRAND ${many} in one bonus pay the GRAND jackpot. The higher your stake, up to €${h.jpFullStake}, the more often MAJOR and GRAND ${many} come. In the respins a COLLECT ${one} takes the sum of all gold ${many} on the board (at most ${h.collectCap}× your stake) and they keep their own prizes.${h.prizes.some(p => p.kind === 'extra') ? ` A +1 ${one} carries no money: it gives one respin more than usual (${h.respins + 1} left).` : ''} Fill all ${all} places and the gold and COLLECT prizes are doubled; a BOOST ${one} in the respins doubles them too (both: ×4). Stars land on reels ${list(on)}: 3 Stars pay 20× your total stake. Dollars land on every reel: 3, 4 or 5 or more pay 5×, 20× or 100× your total stake.`,
      ending: 'The bonus ends when the respins run out or the board is full; its total is paid once. After a win you can gamble it on the colour of a card.' }),
    lineShapes: m.lineShapes, features: { gamble: true, jackpot: true, gambleAfterFeature: true }, names: { crown: 'Crown', star: 'Star', dollar: 'Dollar' },
    token: tok, tokenJp: tok + '-jp', holdOnReels: true, bonusName: name.toUpperCase(), bonusOne: one, trigger: h.trigger, play: playHold };   // r36.79: bonus on the reels, purple jackpot Bells
};

// r36.98: the two pay-anywhere games. Names given by the owner (to be checked by a lawyer before a commercial launch); rules text, prizes, art and sounds are our own.
const anywhere = (id, scName, orbName, text) => { const m = MATH[id]; return { ...base, id, family: 'grid', board: m.board, lines: 0, label: '6×5 · PAY ANYWHERE', title: m.title, symbols: symbolsOf(m), entries: entriesOf(m), scatters: [{ sym: m.scatter.sym, name: scName }], orb: m.bomb.sym, engine5: true, weights: m.weights.base, fill: m.weights.base, minCount: m.minCluster,
  features: { gamble: true, jackpot: true, gambleAfterFeature: true, buyRound: true }, bets: m.bets, buys: m.buys, buyCost: m.buys[0].cost, maxWin: m.maxWin, persist: !!m.freeSpins.persist, tiers: null, play: playAnywhere, ...text }; };
const TIER = (max, ...names) => { const at = { BIG: 20, MEGA: 50, SUPER: 100, EPIC: 250, DIVINE: 1000 }; return [...names.map(n => ({ name: n + ' WIN', at: at[n] })), { name: 'MAX WIN', at: max }].map((t, i) => ({ level: i + 1, ...t })); };

// r37.07: slots with BUY, free spins or a bonus of their own, and a highest win of 5,000 stakes
const bonusSlot = (id, x) => { const m = MATH[id]; return { ...line(id, x), waysDiv: m.waysDiv, features: { gamble: true, jackpot: true, gambleAfterFeature: true, buyRound: true }, bets: [{ id: 'normal', name: 'NORMAL', cost: 1 }], maxWin: m.maxWin, buys: m.buys, buyCost: m.buys[0].cost, ...(m.lineShapes ? { lineShapes: m.lineShapes } : {}), play: playPackN, ...x }; };

// r37.09: one shape for the slots of packs G to J (BUY only where the math has prices)
const packSlot = (id, x) => { const m = MATH[id]; return { ...line(id, x), ...(m.waysDiv ? { waysDiv: m.waysDiv } : {}), features: { gamble: true, jackpot: true, gambleAfterFeature: true, ...(m.buys ? { buyRound: true } : {}) }, ...(m.buys ? { bets: [{ id: 'normal', name: 'NORMAL', cost: 1 }], buys: m.buys, buyCost: m.buys[0].cost } : {}), maxWin: m.maxWin, ...(m.lineShapes ? { lineShapes: m.lineShapes } : {}), play: playPackO, ...x }; };

export const ENGINE5 = [
  // ---- r37.09 packs G to J ----
  packSlot('vegas-cherry-tide', {
      howWin: 'Matching symbols on one of the 20 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. The Surfboard is wild on reels 2, 3 and 4 and stands in for every symbol.',
      feature: 'When Cherries win, the wave carries them one reel to the right and their prize is paid again. New symbols come in the free places, and the new screen is paid too. The wave goes on until one of the Cherries would leave the last reel, so 3 Cherries can pay 3 times.', ending: 'All wins of the round are added and paid once. After a win you can gamble it on the colour of a card.' }),
  packSlot('vegas-jungle-slice', {
      howWin: 'Matching symbols on one of the 40 fixed lines, on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The Slice is wild on reels 2, 3 and 4 and stands in for every symbol except the Temple. The table goes up to 8 of a kind. 3, 4 or 5 Temples anywhere pay 2×, 10× or 50× your total stake.',
      feature: 'Every Slice cuts one symbol of the screen in two, and that symbol counts as two on its lines: 2 equal symbols can already win as 3. 3 or more Temples give 10 free spins, which start when you press START; in them at least one Slice comes on every spin.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.' }),
  packSlot('vegas-neon-pulse', {
      howWin: 'Three matching symbols on one of the 5 fixed lines win, on 3 reels and 3 rows.',
      feature: 'On every spin a pulse lights one of the 5 lines before the reels stop. A win on the lit line pays 3 times.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', pulseMsg: 'PULSE LINE' }),
  packSlot('vegas-chilli-rush', {
      howWin: 'There are no lines: 8 or more equal symbols anywhere on the 6×5 board win. The award grows at 10 and at 12 symbols and is a multiple of your total stake. Winning symbols break, the rest fall and new ones drop in, until a screen has no win. 4, 5 or 6 Sombreros on the first screen pay 3×, 5× or 100× your total stake.',
      feature: 'After every screen each Chilli burns its whole row, with or without a win, and new symbols fall in. 4 or more Sombreros give 10 free spins, which start when you press START; in them more Chillies come and three of the cheaper symbols come less often or not at all. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', family: 'grid', lines: 0, label: '6×5 · PAY ANYWHERE' }),
  packSlot('vegas-ruby-beat', {
      howWin: 'Matching symbols on one of the 10 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. The Ruby Heart is wild on reels 2, 3 and 4 and stands in for every symbol.',
      feature: 'The drum counts your spins at the same stake: on every 4th spin all wins are doubled. The count is kept for each stake on its own and stays when you leave the game.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', stateful: true, beat: 4 }),
  packSlot('vegas-lemon-flare', {
      howWin: 'Three matching symbols on one of the 5 fixed lines win, on 3 reels and 3 rows. The Burning Lemon is wild on all 3 reels, stands in for every symbol and has a prize of its own.',
      feature: 'A Burning Lemon fills its whole reel. The screen is paid, the Lemon stays and the other reels turn once more. Every new Burning Lemon gives one more spin, until all 3 reels burn.', ending: 'All wins of the round are added and paid once. After a win you can gamble it on the colour of a card.' }),
  packSlot('vegas-plume-of-dawn', {
      howWin: 'Matching symbols on one of the 20 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. 3, 4 or 5 Sunrises anywhere pay 2×, 10× or 50× your total stake.',
      feature: '3 or more Sunrises give 10 free spins, which start when you press START; Feathers come only in them. Every Feather turns the cheapest symbol still in the game into the Golden Mirror until the end of the free spins, at most 5 symbols.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.' }),
  packSlot('vegas-cobalt-crater', {
      howWin: 'There are no lines on the board of 7 reels: 5 or more equal crystals that touch each other, side by side or one above the other, win. The award grows with the size of the group and is a multiple of your total stake. Winning crystals break and new ones fall in, until a screen has no win. The Lava Rock is wild. 3, 4 or 5 Volcanoes on the first screen pay 1×, 5× or 20× your total stake.',
      feature: 'Every spin starts with 5 rows. Every eruption, a screen with a win, opens one more row, up to 8. 3 or more Volcanoes give 10 free spins, which start when you press START; in them the opened rows stay open and more Lava Rocks come.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', boardCls: 'crater', heights: true, growTop: true, cellH: .94, family: 'grid', lines: 0, label: 'UP TO 7×8 · GROUPS' }),
  packSlot('vegas-amethyst-court', {
      howWin: `There are no lines: a win is the same symbol on 3 or more neighbouring reels, starting from the first one, in any row. Every path through matching places is one way, up to 243. The award is the number in the table × the number of ways × your total stake ÷ ${MATH['vegas-amethyst-court'].waysDiv}. The Tiara is wild on reels 2, 3 and 4 and stands in for every symbol except the Palace. 3, 4 or 5 Palaces anywhere pay 2×, 10× or 50× your total stake.`,
      feature: 'The Tiara links two reels: the reel to the right of her shows the same symbols as her own reel, before the spin is paid. 3 or more Palaces give 10 free spins, which start when you press START; in them at least one Tiara comes on every spin.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', family: 'ways', lines: 0, ways: 243, label: '243 WAYS' }),
  packSlot('vegas-crimson-belfry', {
      howWin: 'Matching symbols on one of the 40 fixed lines, on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The Red Mask is wild on reels 2, 3 and 4 and stands in for every symbol except the Bell.',
      feature: '3, 4 or 5 Bells anywhere ring the great bell when you press START. It strikes 1 to 5 times and every stroke adds a prize, 3× to 100× your total stake. With 4 Bells all of it is paid ×2, with 5 Bells ×5.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', scatters: [{ sym: 'cbbell', name: 'Bell' }], bonusTitle: 'THE GREAT BELL' }),
  packSlot('vegas-sevens-ladder-5', { ladder: MATH['vegas-sevens-ladder-5'].ladder.pays,
      howWin: 'Three matching symbols on one of the 5 fixed lines win, on 3 reels and 3 rows.',
      feature: '4 or more Fire Sevens anywhere climb the ladder, besides the lines: 4 pay 2×, 5 pay 5×, 6 pay 15×, 7 pay 50×, 8 pay 200× and 9 pay 1,000× your total stake.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
  packSlot('vegas-royal-fruits-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. The Crown is wild on reels 2, 3 and 4 and stands in for every symbol except the Star and the Silver Coin.',
      feature: 'When a Crown links a win it fills its whole reel, and only then. Stars come on reels 1, 3 and 5: three of them anywhere pay 10× your total stake. 3, 4 or 5 Silver Coins anywhere pay 2×, 10× or 50×.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
  packSlot('vegas-harbour-catch', {
      howWin: 'Matching symbols on one of the 10 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. Every Golden Fish shows its prize, 1× to 50× your total stake. 3, 4 or 5 Lighthouses anywhere pay 2×, 10× or 50× your total stake.',
      feature: '3 or more Lighthouses give 10 free spins, which start when you press START; the Fisherman comes only in them. He is wild and stands in for every symbol except the Lighthouse and the Golden Fish, and he collects the prizes of all Golden Fish on the screen. 2 Fishermen collect everything twice, 3 three times. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', token: 'hcfish', scatters: [{ sym: 'hclight', name: 'Lighthouse' }], catchName: 'fish', collectMsg: 'THE FISHERMAN COLLECTS!' }),
  packSlot('vegas-temple-fall', {
      howWin: 'There are no lines: 8 or more equal symbols anywhere on the 6×5 board win. The award grows at 10 and at 12 symbols and is a multiple of your total stake. Winning symbols break, the rest fall and new ones drop in, until a screen has no win. 4, 5 or 6 Pyramids on the first screen pay 3×, 5× or 100× your total stake.',
      feature: 'Every spin starts with x1. Every fall raises the multiplier by 1, and it multiplies the wins of the next screen. 4 or more Pyramids give 10 free spins, which start when you press START; in them the multiplier never goes back. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', family: 'grid', lines: 0, label: '6×5 · PAY ANYWHERE' }),
  packSlot('vegas-wild-safari', {
      howWin: `There are no lines: a win is the same symbol on 3 or more neighbouring reels, starting from the first one, in any row. Every path through matching places is one way, up to 1,024. The award is the number in the table × the number of ways × your total stake ÷ ${MATH['vegas-wild-safari'].waysDiv}. The Golden Acacia is wild on reels 2, 3 and 4 and stands in for every symbol except the Jeep and the Camera. 3, 4 or 5 Jeeps anywhere pay 2×, 10× or 50× your total stake.`,
      feature: '3 or more Jeeps give 10 free spins, which start when you press START; Cameras come only in them. Every Camera takes a photo of an animal: the Zebra first, then the Giraffe, the Antelope and the Rhino. That animal is wild on every reel until the end of the free spins. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', family: 'ways', lines: 0, ways: 1024, label: '1,024 WAYS' }),
  packSlot('vegas-cash-vault', {
      howWin: 'Matching symbols on one of the 20 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. The Vault Wheel is wild on reels 2, 3 and 4 and stands in for every symbol except the Safes.',
      feature: 'Three equal Safes anywhere open their special when you press START. 3 Green Safes: 10 free spins, all wins x3. 3 Purple Safes: 10 free spins, and on every spin one of the reels 2, 3 and 4 is all wild. 3 Red Safes: they stay with their prizes, 1× to 50× your total stake, and you get 3 spins; every new Red Safe sets them back to 3. BUY opens the Safe you choose with the next spin; every price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', token: 'cvred', tokenName: 'SAFE', scatters: [{ sym: 'cvgreen', name: 'Green Safe' }, { sym: 'cvpurple', name: 'Purple Safe' }, { sym: 'cvred', name: 'Red Safe' }], bonusTitle: 'THE RED SAFE' }),
  // ---- r37.07 pack N ----
  bonusSlot('vegas-rolling-ways', {
      howWin: 'There are no lines: a win is the same symbol on 3 or more neighbouring reels, starting from the first one, in any row. Every path through matching places is one way, up to 46,656. The award is the number in the table × the number of ways × your total stake ÷ 10. The Golden Wheel is wild on reels 2 to 6 and stands in for every symbol except the Circus Tent. 3, 4, 5 or 6 Circus Tents on the first screen pay 1×, 5×, 20× or 100× your total stake.',
      feature: 'Every reel stops with 2 to 6 symbols, so the number of ways changes on every spin. Winning symbols break, the rest fall and new ones drop in, until a screen has no win. 3 or more Circus Tents give 10 free spins, which start when you press START; in them every reel shows 4 to 6 symbols, so there are at least 4,096 ways. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', boardCls: 'rolling', cellH: .88, heights: true, family: 'ways', lines: 0, ways: 46656, label: 'UP TO 46,656 WAYS' }),
  bonusSlot('vegas-gold-train', {
      howWin: 'There are no lines: a win is the same symbol on 3 or more neighbouring reels, starting from the first one, in any row. Every path through matching places is one way, up to 10,000. The award is the number in the table × the number of ways × your total stake ÷ 36. The Gold Star is wild on reels 2, 3, 4 and 5 and stands in for every symbol except the Station. 3, 4, 5 or 6 Stations pay 1×, 5×, 20× or 100× your total stake.',
      feature: 'Now and then a train stops above the reels and brings one more symbol for each of the reels 2, 3, 4 and 5: these reels then have 5 symbols instead of 4. 3 or more Stations give 10 free spins, which start when you press START; in them the train comes on every spin. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', boardCls: 'train', cellH: .94, topRow: true, family: 'ways', lines: 0, ways: 10000, label: 'UP TO 10,000 WAYS' }),
  bonusSlot('vegas-night-howl', {
      howWin: 'There are no lines: a win is the same symbol on 3 or more neighbouring reels, starting from the first one, in any row. Every path through matching places is one way, up to 4,096. The award is the number in the table × the number of ways × your total stake ÷ 50. The Wolf is wild on reels 2, 3, 4 and 5 and stands in for every symbol except the Moon. 3, 4, 5 or 6 Moons pay 1×, 5×, 20× or 100× your total stake.',
      feature: 'Now and then the Wolf howls: two of the reels 2, 3, 4 and 5 fill with Wolves before the spin is paid. 3 or more Moons give 10 free spins, which start when you press START; in them the Wolf howls on every spin. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', family: 'ways', lines: 0, ways: 4096, label: '4,096 WAYS', wildMsg: 'THE WOLF HOWLS!' }),
  bonusSlot('vegas-mask-thief-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. The Thief is wild on reels 2, 3 and 4 and stands in for every symbol except the Mask. 3, 4 or 5 Masks anywhere pay 2×, 10× or 50× your total stake.',
      feature: 'First the screen is paid. Then every Thief on it steals the cheapest symbol left on the screen, from all its places; new symbols come there and the new screen is paid too. 3 or more Masks give 10 free spins, which start when you press START; in them at least one Thief comes on every spin. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.' }),
  bonusSlot('vegas-tower-climb-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The Magic Star is wild on reels 2, 3 and 4 and stands in for every symbol except the Tower and the Key. 3, 4 or 5 Towers anywhere pay 2×, 10× or 50× your total stake.',
      feature: '3 or more Towers give 10 free spins, which start when you press START; you start on floor 1. Every Key lifts you one floor, and the floors multiply all line wins by x1, x2, x3, x5 and x10. The new floor counts for the same spin, and you never go down. Keys come only in the free spins. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.' }),
  bonusSlot('vegas-mine-cart-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. The Golden Hammers are wild on reels 2, 3 and 4 and stand in for every symbol except the Gold Cart. Every Gold Cart shows its prize, 1× to 50× your total stake.',
      feature: '5 or more Gold Carts open the mine, which starts when you press START. The Carts stay with their prizes and you get 3 spins; every new Cart sets them back to 3. A row full of Carts opens one more row above, from 3 rows up to 6, and gives 3 spins again. BUY starts it with the next spin; the price is shown before you confirm.', ending: 'The bonus ends when the spins run out or all 30 places are full, and the prizes of all Carts are paid. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', token: 'mccart', scatters: [{ sym: 'mccart', name: 'Gold Cart' }], bonusTitle: 'THE MINE', lockRows: 6 }),
  bonusSlot('vegas-gold-magnet-25', {
      howWin: 'Matching symbols on one of the 25 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. The Golden Atom is wild on reels 2, 3 and 4 and stands in for every symbol except the Gold Coin. Every Gold Coin shows its prize, 1× to 50× your total stake.',
      feature: '5 or more Gold Coins start the bonus when you press START. The Coins stay with their prizes and you get 3 spins; every new Coin or Magnet sets them back to 3. A Magnet gathers all the prizes on the board into one Coin, adds one more prize to it and leaves the other places free for new Coins. BUY starts it with the next spin; the price is shown before you confirm.', ending: 'The bonus ends when the spins run out or all 15 places are full, and the prizes on the board are paid. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', token: 'gmcoin', scatters: [{ sym: 'gmcoin', name: 'Gold Coin' }], bonusTitle: 'THE MAGNET' }),
  bonusSlot('vegas-treasure-dig-25', {
      howWin: 'Matching symbols on one of the 25 fixed lines, on 5 reels and 3 rows, from the first reel to the right, win from 3 in a row. The Compass is wild on reels 2, 3 and 4 and stands in for every symbol except the Map.',
      feature: '3, 4 or 5 Maps anywhere open the island when you press START. You dig in 15 places: a chest pays 1× to 100× your total stake, a Rock pays nothing, and the third Rock ends the dig. With 4 Maps every chest pays ×2, with 5 Maps ×5. The finds are drawn before you dig and come in their own order, so the place you choose does not change the prize. BUY starts it with the next spin; the price is shown before you confirm.', ending: 'The bonus ends with the third Rock or after the last place, and everything you found is paid. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.', scatters: [{ sym: 'tdmap', name: 'Map' }], bonusTitle: 'THE ISLAND' }),
  // ---- r37.06 pack M ----
  line('vegas-twin-tables-10', {
      howWin: 'Two tables of 5 reels and 3 rows spin together, one above the other. Each table has 10 fixed lines, 20 in all, and your total stake is shared by the 20 lines. Matching symbols on a line, from the first reel to the right, win from 3 in a row.',
      feature: 'The Twin Star is wild on reels 2, 3 and 4 and stands in for every symbol. When it lands on one table it also appears in the same place on the other one.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', label: '2 × 10 LINES', boardCls: 'twintables', cellH: .8, play: playPackM }),
  line('vegas-ring-of-sevens-5', {
      howWin: 'Three matching symbols on one of the 5 fixed lines win. The Diamond Ring is wild on all 3 reels and stands in for every symbol. Three Diamond Rings on a line pay their own prize.',
      feature: 'After a win the 8 outer places turn one place clockwise, like a ring, and the new screen is paid too. The ring goes on turning for as long as every new screen wins, up to 7 times. The middle place never moves.', ending: 'The round ends with the first screen without a win, or after the 7th turn. All wins are added and paid once. After a win you can gamble it on the colour of a card.', play: playPackM }),
  { ...line('vegas-sugar-trail', {
      howWin: 'There are no lines on the 7×7 board: 5 or more equal sweets that touch each other, side by side or one above the other, win. The award grows with the size of the group and is a multiple of your total stake. Winning sweets break, the rest fall and new ones drop in, until a screen has no win. 3, 4 or 5 Lollipops on the first screen pay 1×, 5× or 20× your total stake.',
      feature: 'One Caramel is on the board on every spin. It is wild and never breaks. After every fall it walks one place and leaves a Caramel Trail behind, which is wild too. 3 or more Lollipops give 10 free spins, which start when you press START; in them 2 Caramels walk. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.' }),
    family: 'grid', lines: 0, label: '7×7 · CLUSTERS', features: { gamble: true, jackpot: true, gambleAfterFeature: true, buyRound: true }, bets: [{ id: 'normal', name: 'NORMAL', cost: 1 }], maxWin: 5000, buys: MATH['vegas-sugar-trail'].buys, buyCost: MATH['vegas-sugar-trail'].buys[0].cost, play: playPackM },
  { ...line('vegas-honey-hive', {
      howWin: 'The board is a honeycomb of 37 places, and a place touches up to 6 others. 5 or more equal symbols that touch each other win. The award grows with the size of the group and is a multiple of your total stake. Winning symbols break, the rest fall and new ones drop in, until a screen has no win. 3, 4 or 5 Queen Bees on the first screen pay 1×, 5× or 20× your total stake.',
      feature: 'Honey is wild and joins every group it touches, so it can glue two groups together. Every Honey in a winning group doubles it: x2, x4, x8 and so on, up to x32. 3 or more Queen Bees give 10 free spins with more Honey, which start when you press START. BUY starts the 10 free spins at once; the price is shown before you confirm.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.' }),
    columns: MATH['vegas-honey-hive'].columns, boardCls: 'hive', family: 'grid', lines: 0, label: '37 · HONEYCOMB', features: { gamble: true, jackpot: true, gambleAfterFeature: true, buyRound: true }, bets: [{ id: 'normal', name: 'NORMAL', cost: 1 }], maxWin: 5000, buys: MATH['vegas-honey-hive'].buys, buyCost: MATH['vegas-honey-hive'].buys[0].cost, play: playPackM },
  // ---- r37.05 pack L ----
  line('vegas-four-corners-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The White Diamond is wild on reels 2, 3 and 4 and stands in for every symbol except the Silver Star. 3, 4 or 5 Silver Stars anywhere pay 2×, 10× or 100× your total stake.',
      feature: 'The four corners of the board pay their own prize. 3 or 4 equal symbols in the corners pay a multiple of your total stake: Peridot, Citrine, Topaz and Aquamarine 2× or 20×, Ruby Heart 5× or 80×, Sapphire 8× or 100×, Emerald 10× or 150×, Silver Bell 15× or 300×, Diamond Seven 40× or 1,000×.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', play: playPackL }),
  line('vegas-blue-diamonds-5', {
      howWin: 'Three matching symbols on one of the 5 fixed lines win. The Blue Diamond is wild on all 3 reels and stands in for every symbol. Three Blue Diamonds on a line pay their own prize.',
      feature: 'The Blue Diamonds on the screen are counted. When the spin wins, 1 Diamond multiplies all wins by 2, 2 Diamonds by 3, and 3 or more by 5.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', play: playPackL }),
  { ...line('vegas-pharaoh-gate-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Pharaoh is wild on reels 2, 3 and 4 and stands in for every symbol except the Gate. 3, 4 or 5 Gates anywhere pay 3×, 10× or 50× your total stake.',
      feature: 'When Gates land on exactly 2 reels, those reels stay and the other 3 spin once more for free. Gates on 3 or more reels give 12 free spins, which start when you press START. In the free spins more Pharaohs land, and a Pharaoh fills his whole reel when that adds to the win.', ending: 'All wins of the round are added and paid once. After a win you can gamble it on the colour of a card.', stickMsg: 'PHARAOH REEL!', play: playPackL }), features: { gamble: true, jackpot: true, gambleAfterFeature: true } },
  { ...line('vegas-amazon-drum-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Emerald Idol is wild on reels 2, 3 and 4 and stands in for every symbol except the Drum. 3, 4 or 5 Drums anywhere pay 2×, 10× or 50× your total stake.',
      feature: '3 or more Drums give 10 free spins, which start when you press START. In the free spins the Leaf, Coconut, Bananas, Flower and Butterfly leave the reels: only the Tree Frog, Parrot, Jaguar, Sun Mask, Jungle Queen and Emerald Idol can land.', ending: 'All wins of the round are added and paid once. After a win you can gamble it on the colour of a card.', play: playPackL }), freeOut: ['adleaf', 'adcoconut', 'adbanana', 'adflower', 'adbutterfly'], features: { gamble: true, jackpot: true, gambleAfterFeature: true } },
  // ---- r37.05 pack K ----
  line('vegas-giant-harvest-40', {
      howWin: 'Matching symbols on one of the 40 fixed lines (5 reels and 4 rows), from the first reel to the right, win from 3 in a row. The Harvest Horn is wild on reels 2, 3 and 4 and stands in for every symbol except the Sun. 3, 4 or 5 Suns anywhere pay 3×, 15× or 100× your total stake.',
      feature: 'Giant fruits: a fruit can land 2 rows high and 2 reels wide. It fills 4 places and each of them counts as that fruit. Up to 2 giant fruits can land on one spin.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', play: playPackK }),
  line('vegas-dice-sum-10', {
      howWin: 'Equal dice on one of the 10 fixed lines, from the first reel to the right, win from 3 in a row. There is no wild and no scatter.',
      feature: 'The points of the 5 dice in the middle row are added on every spin. A sum of 5 or 30 pays 500× your total stake, 6 or 29 pays 50×, 7 or 28 pays 15×, 8 or 27 pays 5×, and 9 or 26 pays 2×. This prize is added to the line wins.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', play: playPackK }),
  line('vegas-twin-crowns-10', {
      howWin: 'Matching symbols on one of the 10 fixed lines, from the first reel to the right, win from 3 in a row. The Crown is wild on all 5 reels, stands in for every symbol except the Ruby Star, and 3, 4 or 5 Crowns pay their own prize. 3, 4 or 5 Ruby Stars anywhere pay 2×, 15× or 100× your total stake.',
      feature: 'Twin Crowns: when 2 Crowns land in the same row with other symbols between them, all places between them become Crowns, if that adds to the win.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', rowMsg: 'TWIN CROWNS!', play: playPackK }),
  line('vegas-kings-row-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines (5 reels and 4 rows), from the first reel to the right, win from 3 in a row. The King is wild on reels 2, 3 and 4 and stands in for every symbol except the Castle. 3, 4 or 5 Castles anywhere pay 2×, 10× or 100× your total stake.',
      feature: 'When a King is part of a winning line, he fills his whole row, from the first reel to the last, and all lines are paid with the full row. 5 Kings on a line pay their own prize.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.', rowMsg: "THE KING'S ROW!", play: playPackK }),
  // ---- r37.02 pack F ----
  { ...line('vegas-two-way-stars-20', {
      howWin: 'Matching symbols win from 3 in a row on the 20 fixed lines, counted from the first reel to the right and also from the last reel to the left. Five in a row is paid once. The Storm Star is wild on reels 2, 3 and 4, stands in for every symbol except the Silver Star, and fills its whole reel when that adds to the win. 3, 4 or 5 Silver Stars anywhere pay 2×, 10× or 50× your total stake.',
      feature: '3 or more Silver Stars give 10 free spins, which start when you press START. On every free spin one of the reels 2, 3 and 4 is full of Storm Stars. 3 more Silver Stars add 10 spins, up to 50 in one round.', ending: 'All wins of the round are added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, stickMsg: 'STAR REEL!', play: playClassic },
  { ...line('vegas-lucky-hold-10', {
      howWin: 'Matching symbols on one of the 10 fixed lines, from the first reel to the right, win from 3 in a row. The Padlock is wild on reels 2, 3 and 4 and stands in for every symbol except the Horseshoe. 3, 4 or 5 Horseshoes on the first screen pay 2×, 10× or 100× your total stake.',
      feature: 'When a line wins, all winning symbols are locked and the other places spin again for free. While the win grows, the new winning symbols are locked too and the rest spin again. Locked symbols never leave, so the win can only grow.', ending: 'The round ends with the first extra spin that adds nothing. Only the last screen is paid. After a win you can gamble it on the colour of a card.' }),
    respins: true, play: playPackF },
  { ...line('vegas-alley-cats-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Cat House is wild on reels 2, 3 and 4 and stands in for every symbol except the Golden Paw. Each Cat House carries x2 or x3; the numbers of all Cat Houses in a winning line are added and multiply it.',
      feature: 'Golden Paws land on reels 1, 3 and 5. 3 or more of them pay 5× your total stake and give 12 free spins, which start when you press START. In the free spins every Cat House stays in its place with its number until the last spin.', ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, wildxMsg: 'CAT HOUSE', maxWin: 5000, play: playPackF },
  { ...line('vegas-gem-quake', {
      howWin: 'There are no lines on the 7×7 board: 5 or more equal gems that touch each other, side by side or one above the other, win. The award grows with the size of the group and is a multiple of your total stake. Winning gems leave, the rest fall and new ones drop in, until a screen has no win. 3, 4 or 5 Quake Orbs on the first screen pay 1×, 5× or 20× your total stake.',
      feature: `A place where a gem has won is marked. The second win there puts x2 on it, and every next win doubles it, up to x${MATH['vegas-gem-quake'].spot.max}. A winning group is multiplied by the sum of the multipliers already lying under it. 3 or more Quake Orbs give 10 free spins, which start when you press START; in them the marks stay from spin to spin. BUY starts the 10 free spins at once; the price is shown before you confirm.`, ending: 'All wins of the round are added and paid once. The highest win of one round is 5,000× your total stake: when it is reached the round ends. After a win you can gamble it on the colour of a card.' }),
    family: 'grid', lines: 0, label: '7×7 · CLUSTERS', features: { gamble: true, jackpot: true, gambleAfterFeature: true, buyRound: true }, bets: [{ id: 'normal', name: 'NORMAL', cost: 1 }], maxWin: 5000, buys: MATH['vegas-gem-quake'].buys, buyCost: MATH['vegas-gem-quake'].buys[0].cost, play: playPackF },
  // ---- r37.00 pack E ----
  { ...line('vegas-crown-deal-10', {
      howWin: 'Matching symbols on one of the 10 fixed lines, from the first reel to the right, win from 3 in a row. The Crown is wild on reels 2, 3 and 4, stands in for every symbol except the Star, and fills its whole reel when that adds to the win. 3, 4 or 5 Stars anywhere pay 3×, 15× or 100× your total stake.',
      feature: 'BUY: the next spin comes with 1, 2 or 3 Crown reels for sure; which of the reels 2, 3 and 4 is drawn. SPECIAL BETS: with SURE WIN every spin has at least one winning line. The prize of a line can be lower than the price of the spin. Every price is shown before you confirm, and prizes always count from your stake.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, buyRound: true }, bets: MATH['vegas-crown-deal-10'].bets, buys: MATH['vegas-crown-deal-10'].buys, buyCost: MATH['vegas-crown-deal-10'].buys[0].cost, buySpin: true, play: playClassic },
  { ...line('vegas-hot-six-40', {
      howWin: 'Six reels, four rows and 40 fixed lines. Matching symbols on a line, from the first reel to the right, win from 3 in a row, and six in a row pay most. The Fire Clover is wild on reels 2, 3, 4 and 5 and stands in for every symbol except the Star.',
      feature: 'A Fire Clover fills its whole reel when that adds to the win. 3, 4, 5 or 6 Stars anywhere pay 2×, 8×, 40× or 300× your total stake.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-hot-six-40'].lineShapes, play: playClassic },
  { ...line('vegas-cash-ringer-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Star Medal is wild on reels 2, 3 and 4 and stands in for every symbol except the Coin and the Call Bell.',
      feature: 'Coins land on reels 1 to 4 and show a prize from 1× to 100× your total stake. A Call Bell on reel 5 pays all Coins on the screen at once. Two Call Bells pay them twice, three pay them three times.', ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    token: 'crcoin', ringer: 'crbell', play: playClassic },
  { ...line('vegas-streak-sevens-5', {
      howWin: 'Three equal symbols on one of the 5 fixed lines win. The Winged Diamond is wild and stands in for every symbol; three of them on a line pay the top prize.',
      feature: 'Every winning spin gives one more spin for free, with a higher multiplier: ×2 after the first win, then ×3, ×5 and ×10. From then on it stays at ×10. The streak ends with the first spin that does not win.', ending: 'All wins of the streak are added and paid once. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-streak-sevens-5'].lineShapes, play: playClassic },
  // ---- r36.98 ----
  anywhere('vegas-bonanza', 'Lollipop', 'Sugar Orb', {
    howWin: '8 or more equal symbols anywhere on the 6×5 board win; the prize grows at 10 and again at 12 symbols and is a multiple of your total stake. Different symbols can win together. Winning symbols leave, the rest fall and new ones drop in, until a screen has no win.',
    feature: '4, 5 or 6 Lollipops on the first screen pay 2×, 8× or 80× your total stake and give 10 free spins, which start when you press START; 3 or more on a free spin add 5. In the free spins Sugar Orbs carry a multiplier from x2 to x2,500: they stay while the board falls, and when the spin ends all Orbs on the board are added and multiply its win. BUY FEATURE starts the free spins at once: 10 or 15 of them, or 10 Super Free Spins whose Orbs carry x20 or more. SPECIAL BETS cost more for every spin: EXTRA CHANCE brings the free spins almost twice as often, ORB SPINS puts Sugar Orbs into the normal spins too, SUPER CHANCE brings the free spins much more often. Every price is shown before you confirm.',
    ending: 'All wins of the round are added and paid once. The highest win of one round is 25,000× your total stake: when it is reached the round ends.', tiers: TIER(25000, 'BIG', 'MEGA', 'SUPER', 'EPIC'), logo: '/assets/ui/win/logo-bonanza.webp', orbArt: v => v >= 100 ? 'bnorb-dark' : v >= 10 ? 'bnorb-blue' : 'bnorb' }),
  anywhere('vegas-olimp-gates', 'Storm Medallion', 'Storm Orb', {
    howWin: '8 or more equal symbols anywhere on the 6×5 board win; the prize grows at 10 and again at 12 symbols and is a multiple of your total stake. Different symbols can win together. Winning symbols leave, the rest fall and new ones drop in, until a screen has no win.',
    feature: 'Storm Orbs carry a multiplier from x2 to x1,000. They stay while the board falls; when the spin ends all Orbs on the board are added and multiply its win. 4, 5 or 6 Storm Medallions on the first screen pay 2×, 8× or 80× your total stake and give 15 free spins, which start when you press START; 3 or more on a free spin add 5. In the free spins there is a TOTAL MULTIPLIER: on every winning spin the new Orbs are added to it and the whole total multiplies that win. A winning spin without a new Orb is paid as it is; the total stays for the next Orbs and ends with the free spins. BUY FREE SPINS starts them at once; the price is shown before you confirm.',
    ending: 'All wins of the round are added and paid once. The highest win of one round is 15,000× your total stake: when it is reached the round ends.', tiers: TIER(15000, 'BIG', 'MEGA', 'SUPER', 'EPIC', 'DIVINE'), lord: true, orbArt: v => v >= 1000 ? 'ogorb-diamond' : v >= 500 ? 'ogorb-gold' : v >= 250 ? 'ogorb-orange' : v >= 100 ? 'ogorb-red' : v >= 50 ? 'ogorb-purple' : v >= 10 ? 'ogorb-blue' : 'ogorb' }),
  anywhere('vegas-last-midnight', 'Midnight Clock', 'Comet', {
    howWin: '8 or more equal symbols anywhere on the 6×5 board win; the prize grows at 10 and again at 12 symbols and is a multiple of your total stake. Different symbols can win together. Winning symbols leave, the rest fall and new ones drop in, until a screen has no win.',
    feature: 'MIDNIGHT: every fall moves the clock one step. When the 4th fall of a spin has landed and is paid, the clock strikes twelve and all Sapphire Drops, Ambers, Emeralds, Rubies and Pearl Stars leave the board at once; new symbols fall in. This happens once per spin. Comets carry a multiplier from x2 to x1,000. They stay while the board falls; when the spin ends all Comets on the board are added and multiply its win. 4, 5 or 6 Midnight Clocks on the first screen pay 3×, 10× or 75× your total stake and give 15 free spins, which start when you press START; 3 or more on a free spin add 5. In the free spins there is a TOTAL MULTIPLIER: on every winning spin the new Comets are added to it and the whole total multiplies that win. A winning spin without a new Comet is paid as it is; the total stays for the next Comets and ends with the free spins. BUY FREE SPINS starts them at once; the price is shown before you confirm.',
    ending: 'All wins of the round are added and paid once. The highest win of one round is 12,000× your total stake: when it is reached the round ends.', tiers: TIER(12000, 'BIG', 'MEGA', 'SUPER', 'EPIC', 'DIVINE'), lord: true, midnight: 4, orbArt: v => v >= 1000 ? 'lmorb-diamond' : v >= 500 ? 'lmorb-gold' : v >= 200 ? 'lmorb-fire' : v >= 100 ? 'lmorb-silver' : v >= 50 ? 'lmorb-blue' : v >= 10 ? 'lmorb-teal' : 'lmorb' }),
  { ...line('vegas-pirate-choice-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Ship Wheel is wild on reels 2, 3 and 4 and stands in for every symbol except the Treasure Map.',
      feature: '3, 4 or 5 Treasure Maps anywhere pay 2×, 10× or 50× your total stake, and you choose your free spins: many with normal wins (20, 30 or 40 spins), fewer with all wins ×2 (10, 15 or 20) or a few with all wins ×5 (4, 6 or 8). On average the three choices pay the same; the fewer the spins, the more the result can swing. 3 or more Maps on a free spin add 5 spins.',
      ending: 'The round ends after the last free spin; every win is added and paid once. An open choice is kept for you if you leave. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, choiceFree: true, freeBy: null, play: playChoice, resolve: resolveChoice },
  { ...line('vegas-dragon-coins-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Flaming Pearl is wild on reels 2, 3 and 4 and stands in for every symbol except the Coin.',
      feature: `Every Coin shows its prize, 1× to 50× your total stake. 5 or more Coins anywhere start the Coin bonus: they lock, and the free places turn exactly 3 more times. New Coins lock too. A reel full of Coins pays its prizes twice.`,
      ending: 'After the third turn all prizes are added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, token: 'dccoin', holdOnReels: true, bonusName: 'COIN BONUS', bonusOne: 'Coin', bonusNote: '3 MORE SPINS\nA FULL REEL PAYS TWICE', trigger: 5, play: playCoins },
  { ...line('vegas-joker-reels-5', {
      howWin: 'Three equal symbols on one of the 5 fixed lines win. The Joker is wild and stands in for every symbol; three Jokers on a line pay the top prize.',
      feature: 'Jokers on exactly two reels fill both reels. The spin is paid, then the two Joker reels stay and the third reel turns once more for free, and is paid again.', ending: 'Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true }, play: playClassic },
  { ...line('vegas-hot-chilli-30', {
      howWin: 'Matching symbols on one of the 30 fixed lines, from the first reel to the right, win from 3 in a row. The Hot Chilli is wild on reels 2, 3 and 4 and stands in for every symbol except the Piñata.',
      feature: '3, 4 or 5 Piñatas anywhere pay 2×, 10× or 50× your total stake and give 10, 15 or 20 free spins, which start when you press START. In the free spins every Hot Chilli fills its reel, and each Chilli reel on a winning line doubles it: ×2, ×4 or ×8. 3, 4 or 5 Piñatas in the free spins add 10, 15 or 20 more.',
      ending: 'The round ends after the last free spin; every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, stickMsg: 'CHILLI REEL!', play: playClassic },
  { ...line('golden-book', {
      howWin: 'Matching symbols on a payline, from the first reel to the right, win. The Golden Book is wild and also scatter: 3 or more anywhere pay a multiple of your total stake.',
      feature: '3 Golden Books anywhere start 10 free spins, 4 books 15 and 5 books 20; the books also pay 2×, 20× or 200× your total stake. 3, 4 or 5 books during the free spins add 10, 15 or 20 more. One symbol is chosen at random before the spins; whenever it lands on enough reels it expands over those reels and pays on every line. The feature can be retriggered. The win multiplier starts at x1 and grows by 1 after every free spin with a win, up to x3.',
      ending: 'The round ends after the last free spin. Every win is added and paid once.' }),
    features: { gamble: true, jackpot: true, freeSpinsRound: true }, fsx: { mult: { start: 1, step: 1, cap: 3 }, spinsBy: { 3: 10, 4: 15, 5: 20 } },
    bookReveal: { syms: Object.keys(MATH['golden-book'].freeSpins.expanding.weights) },   // r36.8: the book opens and its pages stop on the special symbol
    play: playLines },
  { ...line('blazing-fruits', {
      howWin: 'Matching fruits on a payline, from the first reel to the right, win. Stars are scatters: 3 or more anywhere pay a multiple of your total stake.',
      feature: 'Classic fruit machine. No bonus round; every round is one spin.', ending: 'Every round is one spin.' }),
    play: playLines },
  { ...line('regal-crown', {
      howWin: 'Matching symbols on a payline, from the first reel to the right, win. The crown is wild on reels 2, 3 and 4. Clovers are scatters.',
      feature: 'When a crown lands and the expanded reel pays more, it grows to fill the whole reel.', ending: 'Every round is one spin.' }),
    play: playLines },
  // r36.24: the Burning Vegas family (5, 20, 40 and 100 lines): one game, the same rules, only the number of lines differs
  ...[['burning-hot-vegas', 5], ['burning-vegas-20', 20], ['burning-vegas-40', 40], ['burning-vegas-100', 100]].map(([id, n]) => ({ ...line(id, {
      howWin: `Fruits and sevens pay on ${n} fixed lines, from the first reel to the right; every fruit, cherries too, pays from 3 in a row. Your stake is shared equally by the ${n} lines. The green Clover is wild on reels 2, 3 and 4 and stands in for every symbol except the Stars and the Dollars.`,
      feature: 'When a Clover is part of at least one winning line, it grows to fill its whole reel. Stars land on reels 1, 3 and 5: three Stars anywhere pay 15× your total stake. Dollars land on every reel: 3, 4 or 5 anywhere pay 3×, 15× or 75× your total stake. Scatter pays are added to the line wins.',
      ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true }, names: { star: 'Violet Star', clover: 'Clover', dollar: 'Dollar' }, play: playLines })),
  // r36.25: Shining Vegas 10
  { ...line('shining-vegas-10', {
      howWin: 'Fruits, Bells and sevens pay on 10 fixed lines, from the first reel to the right; every fruit, cherries too, pays from 3 in a row. Your stake is shared equally by the 10 lines. The Crown is wild on reels 2, 3 and 4 and stands in for every symbol except the Stars and the Dollars.',
      feature: 'When a Crown is part of at least one winning line, it grows to fill its whole reel. Stars land on reels 1, 3 and 5: three Stars anywhere pay 20× your total stake. Dollars land on every reel: 3, 4 or 5 anywhere pay 5×, 20× or 100× your total stake. Scatter pays are added to the line wins.',
      ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true }, names: { star: 'Star', crown: 'Crown', dollar: 'Dollar' }, play: playLines },
  { ...line('crown-bell-link-40', {
      howWin: '40 paylines pay from the first reel to the right. The crown is wild.',
      feature: '5 or more Bell Coins anywhere start Hold & Spin: the coins lock with their prizes (cash, MINI, MINOR, MAJOR or GRAND, or a multiplier) and you get 3 respins. Each new coin resets the respins to 3.',
      ending: 'The bonus ends when the respins run out or the board is full. The total is paid once.' }),
    token: 'bellcoin', play: playHold },
  // r36.78: Vegas Golden Bells 40 — 5x4, 40 lines, Crown wild on reels 2-4, Stars and Dollars, Golden Bell hold & respin with
  // the Vegas Golden Bell jackpots, Reels Booster. Mechanics inspired by a game the owner showed; own name (chosen by the
  // owner; to verify legally before a commercial launch), own paylines, paytable, Canva art and synthesized sounds.
  bells('vegas-golden-bells-40'), bells('vegas-golden-bells-20'), bells('vegas-golden-bells-100'), bells('vegas-golden-bells-10'), bells('vegas-golden-bells-6'),
  bells('vegas-golden-clover-40', { one: 'Clover', many: 'Clovers', name: 'Clover bonus', pool: 'Vegas Jackpot' }),
  ...['20', '100'].map(n => bells('vegas-golden-clover-' + n, { one: 'Clover', many: 'Clovers', name: 'Clover bonus', pool: 'Vegas Jackpot' })),   // r36.88
  // ---- r36.88: the 27-slot collection, pack 1 ----
  { ...base, id: 'vegas-frost-vault', family: 'grid', board: MATH['vegas-frost-vault'].board, lines: 0, label: '6×5 · PAY ANYWHERE', title: MATH['vegas-frost-vault'].title,
    symbols: symbolsOf(MATH['vegas-frost-vault']), entries: entriesOf(MATH['vegas-frost-vault']), scatters: [{ sym: 'vaultdoor', name: 'Vault Door' }], orb: 'frostorb', engine5: true,
    weights: MATH['vegas-frost-vault'].weights.base, fill: MATH['vegas-frost-vault'].weights.base, minCount: MATH['vegas-frost-vault'].minCluster,
    howWin: '8 or more matching symbols anywhere on the 6×5 board win. The award depends on the count and is a multiple of your total stake. Different symbols can win together.',
    feature: 'Shatter: winning symbols break, the rest fall and new ones drop in; the new screen is paid again. Frost Orbs carry a multiplier from x2 to x50, in the base game and in the free spins: when the spin ends, the Orbs on the board add up and multiply its win. 4 or more Vault Doors on the first screen pay 3×, 5× or 100× your total stake and open the vault: 12 free spins, which start when you press START, with more Orbs and richer symbols. 3 or more Vault Doors on a free spin add 5.',
    ending: 'A spin ends on the first screen without a win. All wins of the round are added and paid once.', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playTumble },
  { ...line('vegas-magma-grove', {
      howWin: 'Matching fruits on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Volcano is wild on reels 2, 3 and 4 and stands in for every symbol except the Sun Medallion. On one line only the highest win is paid; wins on different lines are added.',
      feature: 'When a Volcano adds to a win, its lava fills the whole reel. 3, 4 or 5 Sun Medallions anywhere pay 2×, 10× or 50× your total stake and give 8 free spins, which start when you press START. In the free spins every Volcano fills its reel, and that reel stays full of lava until the last free spin.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, stickMsg: 'LAVA REEL LOCKED!', play: playSticky },
  (() => { const m = MATH['vegas-final-whistle'], h = m.hold; return { ...line('vegas-final-whistle', {
      howWin: 'Matching symbols on one of the 25 fixed lines on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The Cup is wild on reels 2, 3 and 4, stands in for every symbol except Medals and Footballs, and fills its reel when that adds to a win. 3, 4 or 5 Medals anywhere pay 3×, 15× or 75× your total stake.',
      feature: `Every Football shows its prize when it lands. ${h.trigger} or more Footballs start the Penalties: they lock and you get ${h.respins} shots (respins), started when you press START; every new Football locks too and gives ${h.respins} shots again. White Footballs pay ${m.hold.prizes[0].value}× to 40× your total stake; MINI pays 10× and MINOR 50×; a MAJOR Football pays the Vegas Jackpot MAJOR meter and ${h.need.grand} GRAND Footballs in one bonus pay the GRAND meter (the higher your stake, up to €${h.jpFullStake}, the more often they come). A BOOST Football doubles the money of the White Footballs, a +1 Football carries no money and gives one shot more than usual, and a full board doubles the White Footballs.`,
      ending: 'The Penalties end when the shots run out or the board is full; the total is paid once. After a win you can gamble it on the colour of a card.' }),
    lineShapes: m.lineShapes, features: { gamble: true, jackpot: true, gambleAfterFeature: true }, token: 'football', tokenJp: 'football-jp', holdOnReels: true, bonusName: 'PENALTIES', bonusOne: 'Football', bonusSub: '3 SHOTS', trigger: h.trigger, play: playHold }; })(),
  { ...line('vegas-velvet-orbit', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Disco Ball is wild on every reel and also scatter: 3, 4 or 5 anywhere pay 2×, 15× or 150× your total stake.',
      feature: '3 Disco Balls give 10 free spins, 4 give 15 and 5 give 20; they start when you press START. The spotlight first picks one symbol: in the free spins, whenever it lands on 3 or more reels it fills those reels and pays on all 20 lines, even with gaps between them. 3, 4 or 5 Disco Balls in the free spins add 10, 15 or 20 more.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, freeSpinsRound: true, gambleAfterFeature: true }, play: playLines },
  // ---- r36.89: pack 2 ----
  { ...line('vegas-rose-bazaar', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Rosebud is wild on reels 2 to 5 and stands in for every symbol except the Lantern.',
      feature: '3, 4 or 5 Lanterns anywhere pay 2×, 10× or 50× your total stake and give 10, 15 or 20 free spins, which start when you press START. In the free spins every Rosebud that lands adds 1 to the multiplier, up to x25. The multiplier counts at once, for that spin and for all the spins that follow, and multiplies every win.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack2 },
  { ...line('vegas-onyx-avenue', {
      howWin: 'Matching symbols on one of the 10 fixed lines, from the first reel to the right, win from 3 in a row. 3, 4 or 5 Onyx Dice anywhere pay 3×, 20× or 200× your total stake. The Neon Star is wild on reels 2, 3 and 4 and stands in for every symbol except the Onyx Die.',
      feature: 'Every Neon Star fills its whole reel. The spin is paid, then the lit reel stays and the other reels turn once more for free. A new Neon Star on that respin lights its reel too and gives one more respin, up to 3. Onyx Dice pay on the respins too.',
      ending: 'The round ends when a respin brings no new Neon Star. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack2 },
  { ...line('vegas-comet-atlas', {
      howWin: 'Matching symbols on one of the 40 fixed lines on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The Comet is wild on reels 2, 3 and 4 (reels 2 to 5 in the free spins) and stands in for every symbol except the Observatory.',
      feature: '3, 4 or 5 Observatories anywhere pay 2×, 10× or 100× your total stake and give 10 free spins, which start when you press START. In the free spins every Comet fills its reel, and on each following spin it moves one reel to the left until it leaves the board. Several Comets can travel at the same time.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-comet-atlas'].lineShapes, features: { gamble: true, jackpot: true, gambleAfterFeature: true }, stickMsg: 'COMET!', play: playPack2 },
  { ...line('vegas-raven-prism', {
      howWin: 'There are no lines: a win is the same symbol on 3 or more neighbouring reels, starting from the first one, in any row. Every path through matching places is one way, up to 1,024. The award is the number in the table × the number of ways × your total stake ÷ 50. The Raven Seal is wild on reels 2, 3 and 4 and stands in for every symbol except the Prism.',
      feature: `Winning symbols leave, the rest fall and new ones drop in; the new screen is paid again with a higher multiplier: x${MATH['vegas-raven-prism'].ladder.base.join(', x')}. 3, 4 or 5 Prisms on the first screen pay 2×, 10× or 50× your total stake and give 10 free spins, which start when you press START. In the free spins the multipliers are x${MATH['vegas-raven-prism'].ladder.free.join(', x')}.`,
      ending: 'A spin ends on the first screen without a win. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    family: 'ways', lines: 0, ways: 1024, label: '1,024 WAYS', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playCascade },
  // ---- r36.90: pack 3 ----
  { ...line('vegas-clover-forge', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Clover Horseshoe is wild on reels 2, 3 and 4 and stands in for every symbol except the Anvil and the Gold Nail.',
      feature: '3, 4 or 5 Anvils anywhere pay 2×, 10× or 50× your total stake and give 8 free spins, which start when you press START. Gold Nails land only in the free spins. Every Gold Nail turns into a Horseshoe, the best paying symbol, and forges the lowest symbol still in the game: from then on that symbol is a Horseshoe too, until the last free spin. Up to 4 symbols can be forged: Jade Ring, Emerald, Iron Chain and Green Coal, in this order.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack3 },
  { ...line('vegas-oath-of-steel', {
      howWin: 'Matching symbols on one of the 40 fixed lines on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The Oath Sword is wild on reels 2, 3 and 4 and stands in for every symbol except the Castle Gate and the Ruby Shield. When the reels stop, all Ruby Shields on the screen turn into one and the same symbol, chosen at random, and then the wins are paid.',
      feature: '3, 4 or 5 Castle Gates anywhere pay 2×, 10× or 50× your total stake and give 8 free spins, which start when you press START. In the free spins every Ruby Shield stays in its place until the last spin, and on each spin all the Shields turn together into a new symbol.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-oath-of-steel'].lineShapes, features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack3 },
  { ...line('vegas-dune-clock', {
      howWin: 'Matching symbols on one of the 20 fixed lines win from 3 in a row, and the lines count from both sides: from the first reel to the right and from the last reel to the left. Five in a row is paid once. The Hourglass is wild on reels 2, 3 and 4 and stands in for every symbol except the Oasis.',
      feature: `3, 4 or 5 Oases anywhere pay 2×, 10× or 50× your total stake and give 10 free spins, which start when you press START. In the free spins time works for you: a spin without a win is turned back and spun again, up to ${MATH['vegas-dune-clock'].freeSpins.rewind.max} times, and it does not use up a free spin. There are more Hourglasses in the free spins.`,
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack3 },
  { ...line('vegas-ember-codex', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Ember Codex is wild on reels 2, 3 and 4 and stands in for every symbol except the Sky Gate.',
      feature: '3, 4 or 5 Sky Gates anywhere pay 2×, 10× or 50× your total stake and give 10 free spins, which start when you press START. In the free spins reels 2, 3 and 4 turn as one and stop on a single giant symbol that fills all 9 places. The giant symbol can also be the Ember Codex, which is wild.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack3 },
  // ---- r36.91: pack 4 ----
  { ...line('vegas-solar-roar', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Lion is wild on reels 2, 3 and 4 and stands in for every symbol except the Palace Gate.',
      feature: '3, 4 or 5 Palace Gates anywhere pay 2×, 10× or 50× your total stake and give 10, 15 or 20 free spins, which start when you press START. In the free spins every Lion carries a multiplier: x2, x3 or x5. A win that uses a Lion is multiplied by it; if a line uses more Lions, their multipliers are added together. There are more Lions in the free spins.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack4 },
  { ...line('vegas-royal-gambit', {
      howWin: 'Matching symbols on one of the 40 fixed lines on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The King is wild on reels 2, 3 and 4 and stands in for every symbol except the Laurel Wreath.',
      feature: '3, 4 or 5 Laurel Wreaths anywhere pay 2×, 10× or 50× your total stake and give 10 free spins, which start when you press START. In the free spins Pawns land on reels 2, 3 and 4. A Pawn is wild and climbs one row on every spin. On the top row it is promoted: it becomes a King and fills its whole reel with Kings for that spin, and then the reel is free again.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-royal-gambit'].lineShapes, features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack4 },
  { ...line('vegas-sapphire-noon', {
      howWin: `There are no lines: a win is the same symbol on 3 or more neighbouring reels, starting from the first one, in any row. Every path through matching places is one way, up to 243. The award is the number in the table × the number of ways × your total stake ÷ ${MATH['vegas-sapphire-noon'].waysDiv}. The Sundial is wild on reels 2, 3 and 4 and stands in for every symbol except the Sun Disk.`,
      feature: '3, 4 or 5 Sun Disks anywhere pay 2×, 10× or 50× your total stake and give 10, 15 or 20 free spins, which start when you press START. On every free spin 2, 3, 4 or all 5 neighbouring reels are twins: they stop on exactly the same symbols, so one match can grow into many ways.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    family: 'ways', lines: 0, ways: 243, waysDiv: MATH['vegas-sapphire-noon'].waysDiv, label: '243 WAYS', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack4 },
  { ...line('vegas-lunar-pearl', {
      howWin: 'There are no lines: 5 or more of the same symbol that touch each other, side by side or one above the other, win. The award grows with the size of the group; each number in the table counts up to the next one and is a multiple of your total stake. The Crescent is wild and joins every group it touches, but not the Full Moon.',
      feature: `Winning symbols leave, the rest fall and new ones drop in, and the new screen is paid too. 3, 4, 5 or 6 Full Moons on the first screen pay 2×, 5×, 20× or 100× your total stake and give 8 free spins, which start when you press START. In the free spins the tide multiplier starts at x1 and rises by 1 after every winning screen, up to x${MATH['vegas-lunar-pearl'].freeSpins.tide.max}. It never falls back until the last free spin.`,
      ending: 'A spin ends on the first screen without a win. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    family: 'grid', lines: 0, label: '6×5 · CLUSTERS', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playPack4 },
  // ---- r36.94: eight classic slots (names are proposals of our own; to verify legally before a commercial launch) ----
  { ...line('vegas-ruby-trio-5', {
      howWin: 'Three equal symbols on one of the 5 fixed lines of the 3×3 window win. Three lines are straight and two are diagonal.',
      feature: 'One symbol often fills a whole reel. When all 9 places show the same symbol, every line pays twice: FULL SCREEN x2.',
      ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-ruby-trio-5'].lineShapes, features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-stacked-sevens-40', {
      howWin: 'Matching symbols on one of the 40 fixed lines on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The Blazing Seven is wild on every reel, stands in for every symbol except the Gold Star and pays the top prize itself.',
      feature: 'Blazing Sevens can fall as a whole reel, on any of the 5 reels in the same spin. 3, 4 or 5 Gold Stars anywhere pay 2×, 20× or 200× your total stake.',
      ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-stacked-sevens-40'].lineShapes, stackMsg: 'STACKED SEVENS!', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-star-return-10', {
      howWin: 'Matching symbols on one of the 10 fixed lines win from 3 in a row, from the first reel to the right and also from the last reel to the left. Five in a row are paid once.',
      feature: 'The Return Star is wild on reels 2, 3 and 4. When it links a win it fills its whole reel, stays there and gives a free respin. A new Star that links a win on the respin stays too and gives one more, up to 3 respins.',
      ending: 'The round ends when a respin brings no new Star. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-lucky-dice-20', {
      howWin: 'Matching dice on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Clover Die is wild on reels 2, 3 and 4 and stands in for every symbol except the Gold Die.',
      feature: '3 or more Gold Dice anywhere give one throw of two dice, which starts when you press START. The points of both dice are a multiple of your total stake. A double counts twice, so two sixes pay 24×. 4 Gold Dice multiply the throw by 5 and 5 Gold Dice by 25.',
      ending: 'The round ends after the throw. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-fortune-wheel-10', {
      howWin: 'Matching symbols on one of the 10 fixed lines, from the first reel to the right, win from 3 in a row. The Crown is wild on reels 2, 3 and 4 and stands in for every symbol except the Fortune Wheel.',
      feature: '3 or more Fortune Wheels anywhere turn the big wheel once, when you press START. It has 12 parts and pays from 5× to 250× your total stake. The parts are not equally likely: the large prizes come less often.',
      ending: 'The round ends when the wheel stops. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-horseshoe-30', {
      howWin: 'Matching symbols on one of the 30 fixed lines, from the first reel to the right, win from 3 in a row. The Lucky Horseshoe is wild on reels 2, 3 and 4 and stands in for every symbol except the Stable Door.',
      feature: '3, 4 or 5 Stable Doors anywhere pay 3×, 15× or 100× your total stake and give 10, 15 or 20 free spins, which start when you press START. Every win in the free spins is paid three times. 3, 4 or 5 Stable Doors on a free spin add 10, 15 or 20 more, up to 100 in one round.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-royal-stacks-100', {
      howWin: 'Matching symbols on one of the 100 fixed lines on 5 reels and 4 rows, from the first reel to the right, win from 3 in a row. The Great Jewel is wild on reels 2, 3 and 4 and stands in for every symbol except the Royal Orb.',
      feature: 'On every spin one symbol is chosen and can fill whole reels, up to all 5. 3, 4 or 5 Royal Orbs anywhere pay 2×, 15× or 100× your total stake.',
      ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-royal-stacks-100'].lineShapes, features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-retro-bars-1', {
      howWin: 'One line, in the middle of 3 reels. Three equal symbols win. Three different BARs win too. Cherries also pay for 1 or 2 from the first reel.',
      feature: 'When the first two reels stop on the same symbol and there is no win, the third reel turns once more, free: ONE MORE CHANCE.',
      ending: 'The round ends after the respin, if there was one. After a win you can gamble it on the colour of a card.' }),
    lineShapes: MATH['vegas-retro-bars-1'].lineShapes, label: '1 LINE', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  // ---- r36.95: pack C ----
  { ...line('vegas-desert-queen-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Desert Queen is wild on reels 2, 3 and 4 and stands in for every symbol except the Desert Book. A line win that uses a Queen pays double.',
      feature: '3, 4 or 5 Desert Books anywhere pay 2×, 20× or 200× your total stake and give 10, 15 or 20 free spins, which start when you press START. The Book first picks one symbol: in the free spins, whenever it lands on 3 or more reels it fills those reels and pays on all 20 lines, even with gaps between them. 3, 4 or 5 Books on a free spin add 10, 15 or 20 more, up to 100 in one round.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-splash-fruits-20', {
      howWin: 'Matching symbols on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row.',
      feature: 'The Splash lands on reels 2, 3 and 4. It is wild and it splashes: every place around it, up to 8, turns wild too before the spin is paid.',
      ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-ways-27', {
      howWin: `There are no lines: a win is the same symbol on all 3 reels, in any row. Every path through matching places is one way, up to 27. The award is the number in the table × the number of ways × your total stake ÷ ${MATH['vegas-ways-27'].waysDiv}.`,
      feature: 'The Flame Diamond lands on reel 2. It is wild, and every way through it counts double. One symbol can fill a whole reel; when all 9 places show the same symbol, the whole win is doubled: FULL SCREEN x2.',
      ending: 'Every round is one spin. After a win you can gamble it on the colour of a card.' }),
    lineShapes: [[1, 1, 1]], family: 'ways', lines: 0, ways: 27, waysDiv: MATH['vegas-ways-27'].waysDiv, label: '27 WAYS', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...line('vegas-star-signs-20', {
      howWin: 'Matching signs on one of the 20 fixed lines, from the first reel to the right, win from 3 in a row. The Sun is wild on reels 2, 3 and 4 and stands in for every symbol except the Moon. When a Sun links a win it fills its whole reel.',
      feature: '3, 4 or 5 Moons anywhere pay 2×, 10× or 50× your total stake and give 10, 15 or 20 free spins, which start when you press START. Every win in the free spins is doubled. 3, 4 or 5 Moons on a free spin add 10, 15 or 20 more, up to 100 in one round.',
      ending: 'The round ends after the last free spin. Every win is added and paid once. After a win you can gamble it on the colour of a card.' }),
    stickMsg: 'THE SUN SHINES!', features: { gamble: true, jackpot: true, gambleAfterFeature: true }, play: playClassic },
  { ...base, id: 'sweet-tumble', family: 'grid', board: MATH['sweet-tumble'].board, lines: 0, label: '6×5 · PAY ANYWHERE', title: MATH['sweet-tumble'].title,
    symbols: symbolsOf(MATH['sweet-tumble']), entries: entriesOf(MATH['sweet-tumble']), scatters: [{ sym: 'lollipop', name: 'Lollipop' }], orb: 'bomb', engine5: true,
    weights: MATH['sweet-tumble'].weights.base, fill: MATH['sweet-tumble'].weights.base, minCount: MATH['sweet-tumble'].minCluster,
    howWin: '8 or more matching symbols anywhere on the 6×5 board win. The award depends on the count and is a multiple of your total stake. Different symbols can win together.',
    feature: 'Tumble: winning symbols disappear, the rest fall and new ones drop in; the new screen is paid again. 4 or more Lollipops on the first screen pay and start free spins: 4 Lollipops give 10 spins, 5 give 12 and 6 or more give 15; 3 or more on a free spin add 5. In free spins, Multiplier Bombs add their values and multiply the tumble wins of that spin. Buy Bonus starts the free spins directly.',
    ending: 'A spin ends on the first screen without a win. All wins of the round are added and paid once.',
    features: { gamble: true, jackpot: true, gambleAfterFeature: true, buyRound: true }, spinsBy: { 4: 10, 5: 12, 6: 15 }, buyCost: MATH['sweet-tumble'].buyBonus.costMult, play: playTumble }
].map(d => {   // r36.10: a game can rename its own symbols (Burning Hot Vegas has a violet star, not the gold one)
  if (d.names) { d.symbols = Object.fromEntries(Object.entries(d.symbols).map(([k, v]) => [k, d.names[k] ? v.replace(NAMES[k] || k, d.names[k]) : v])); d.scatters = d.scatters.map(x => ({ ...x, name: d.names[x.sym] || x.name })); d.entries = d.entries.map(e => ({ ...e, name: d.names[e.id] || e.name })); }
  if (MATH[d.id].anyOf) d.entries = [...d.entries, { id: 'anybar', name: 'Mixed BARs', set: MATH[d.id].anyOf.syms, pays: { 3: MATH[d.id].anyOf.mult } }];
  return { ...d, sheet: sheetOf(d) };
});
export { fmtMult };
