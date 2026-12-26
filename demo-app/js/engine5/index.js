// engine5 entry: builds the right evaluator for a game's math file.
import { RNGService, simulate, rtpScale, verifySeed, probabilities } from './rng.js';
import { PaylineEvaluator } from './evaluators/base.js';
import { StandardLineEvaluator } from './evaluators/standard-line.js';
import { ClusterScatterEvaluator } from './evaluators/cluster-scatter.js';
import { HoldAndSpinEvaluator } from './evaluators/hold-and-spin.js';
import { RisingMultiplierEvaluator, RespinWildEvaluator, WalkingWildEvaluator, WaysCascadeEvaluator } from './evaluators/collection.js';
import { WildMultiplierEvaluator, PawnPromotionEvaluator, TwinReelsEvaluator, ClusterTideEvaluator } from './evaluators/collection4.js';
import { SymbolForgeEvaluator, MysteryShieldEvaluator, RewindEvaluator, GiantSymbolEvaluator } from './evaluators/collection3.js';
import { FullScreenEvaluator, StackedReelsEvaluator, StarReturnEvaluator, DiceTossEvaluator, FortuneWheelEvaluator, TripleFreeEvaluator, ThirdReelEvaluator, QueenFreeEvaluator, SplashWildEvaluator, SmallWaysEvaluator, ChoiceFreeEvaluator, CoinLockEvaluator, JokerReelsEvaluator, ChilliReelsEvaluator, CrownDealEvaluator, HotSixEvaluator, CashRingerEvaluator, StreakEvaluator } from './evaluators/classics.js';
import { TwoWayEvaluator, LuckyHoldEvaluator, StickyMultEvaluator, GemQuakeEvaluator } from './evaluators/packf.js';
import { GiantFruitEvaluator, DiceSumEvaluator, TwinCrownsEvaluator, KingsRowEvaluator } from './evaluators/packk.js';
import { FourCornersEvaluator, DiamondCountEvaluator, PharaohGateEvaluator, BestSymbolsEvaluator } from './evaluators/packl.js';
import { TwinTablesEvaluator, RingEvaluator, SugarTrailEvaluator, HoneyHiveEvaluator } from './evaluators/packm.js';
import { RollingWaysEvaluator, GoldTrainEvaluator, NightHowlEvaluator, MaskThiefEvaluator, TowerClimbEvaluator, LockEvaluator, TreasureDigEvaluator } from './evaluators/packn.js';
import { CherryTideEvaluator, JungleSliceEvaluator, NeonPulseEvaluator, ChilliRushEvaluator, RubyBeatEvaluator, LemonFlareEvaluator, SwapEvaluator, CobaltCraterEvaluator, TiaraEvaluator, BelfryEvaluator, LadderEvaluator, HarbourEvaluator, TempleFallEvaluator, CashVaultEvaluator } from './evaluators/packo.js';
import { PayAnywhereEvaluator } from './evaluators/anywhere.js';
import { StickyWildEvaluator } from './evaluators/sticky-wild.js';

export { RNGService, simulate, rtpScale, verifySeed, probabilities, PaylineEvaluator, StandardLineEvaluator, ClusterScatterEvaluator, HoldAndSpinEvaluator };

export const GAME_IDS = ['vegas-last-midnight', 'vegas-cherry-tide', 'vegas-jungle-slice', 'vegas-neon-pulse', 'vegas-chilli-rush', 'vegas-ruby-beat', 'vegas-lemon-flare', 'vegas-plume-of-dawn', 'vegas-cobalt-crater', 'vegas-amethyst-court', 'vegas-crimson-belfry', 'vegas-sevens-ladder-5', 'vegas-royal-fruits-20', 'vegas-harbour-catch', 'vegas-temple-fall', 'vegas-wild-safari', 'vegas-cash-vault', 'vegas-rolling-ways', 'vegas-gold-train', 'vegas-night-howl', 'vegas-mask-thief-20', 'vegas-tower-climb-20', 'vegas-mine-cart-20', 'vegas-gold-magnet-25', 'vegas-treasure-dig-25', 'vegas-twin-tables-10', 'vegas-ring-of-sevens-5', 'vegas-sugar-trail', 'vegas-honey-hive', 'vegas-four-corners-20', 'vegas-blue-diamonds-5', 'vegas-pharaoh-gate-20', 'vegas-amazon-drum-20', 'vegas-giant-harvest-40', 'vegas-dice-sum-10', 'vegas-twin-crowns-10', 'vegas-kings-row-20', 'vegas-two-way-stars-20', 'vegas-lucky-hold-10', 'vegas-alley-cats-20', 'vegas-gem-quake', 'vegas-crown-deal-10', 'vegas-hot-six-40', 'vegas-cash-ringer-20', 'vegas-streak-sevens-5', 'vegas-bonanza', 'vegas-olimp-gates', 'vegas-pirate-choice-20', 'vegas-dragon-coins-20', 'vegas-joker-reels-5', 'vegas-hot-chilli-30', 'vegas-desert-queen-20', 'vegas-splash-fruits-20', 'vegas-ways-27', 'vegas-star-signs-20', 'vegas-ruby-trio-5', 'vegas-stacked-sevens-40', 'vegas-star-return-10', 'vegas-lucky-dice-20', 'vegas-fortune-wheel-10', 'vegas-horseshoe-30', 'vegas-royal-stacks-100', 'vegas-retro-bars-1', 'golden-book', 'blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'sweet-tumble', 'burning-hot-vegas', 'burning-vegas-20', 'burning-vegas-40', 'burning-vegas-100', 'shining-vegas-10', 'vegas-golden-bells-40', 'vegas-golden-bells-20', 'vegas-golden-bells-100', 'vegas-golden-bells-10', 'vegas-golden-bells-6', 'vegas-golden-clover-40', 'vegas-golden-clover-20', 'vegas-golden-clover-100', 'vegas-frost-vault', 'vegas-magma-grove', 'vegas-final-whistle', 'vegas-velvet-orbit', 'vegas-rose-bazaar', 'vegas-onyx-avenue', 'vegas-comet-atlas', 'vegas-raven-prism', 'vegas-clover-forge', 'vegas-oath-of-steel', 'vegas-dune-clock', 'vegas-ember-codex', 'vegas-solar-roar', 'vegas-royal-gambit', 'vegas-sapphire-noon', 'vegas-lunar-pearl'];
const EVALUATORS = { 'cherry-tide': CherryTideEvaluator, 'jungle-slice': JungleSliceEvaluator, 'neon-pulse': NeonPulseEvaluator, 'chilli-rush': ChilliRushEvaluator, 'ruby-beat': RubyBeatEvaluator, 'lemon-flare': LemonFlareEvaluator, 'swap-free': SwapEvaluator, 'cobalt-crater': CobaltCraterEvaluator, 'tiara': TiaraEvaluator, 'belfry': BelfryEvaluator, 'ladder': LadderEvaluator, 'harbour': HarbourEvaluator, 'temple-fall': TempleFallEvaluator, 'cash-vault': CashVaultEvaluator, 'rolling-ways': RollingWaysEvaluator, 'gold-train': GoldTrainEvaluator, 'night-howl': NightHowlEvaluator, 'mask-thief': MaskThiefEvaluator, 'tower-climb': TowerClimbEvaluator, 'lock': LockEvaluator, 'treasure-dig': TreasureDigEvaluator, 'twin-tables': TwinTablesEvaluator, 'ring-turn': RingEvaluator, 'sugar-trail': SugarTrailEvaluator, 'honey-hive': HoneyHiveEvaluator, 'four-corners': FourCornersEvaluator, 'diamond-count': DiamondCountEvaluator, 'pharaoh-gate': PharaohGateEvaluator, 'best-symbols': BestSymbolsEvaluator, 'giant-fruit': GiantFruitEvaluator, 'dice-sum': DiceSumEvaluator, 'twin-crowns': TwinCrownsEvaluator, 'kings-row': KingsRowEvaluator, 'two-way': TwoWayEvaluator, 'lucky-hold': LuckyHoldEvaluator, 'sticky-mult': StickyMultEvaluator, 'gem-quake': GemQuakeEvaluator, 'crown-deal': CrownDealEvaluator, 'hot-six': HotSixEvaluator, 'cash-ringer': CashRingerEvaluator, 'streak': StreakEvaluator, 'pay-anywhere': PayAnywhereEvaluator, 'choice-free': ChoiceFreeEvaluator, 'coin-lock': CoinLockEvaluator, 'joker-reels': JokerReelsEvaluator, 'chilli-reels': ChilliReelsEvaluator, 'full-screen': FullScreenEvaluator, 'stacked-reels': StackedReelsEvaluator, 'star-return': StarReturnEvaluator, 'dice-toss': DiceTossEvaluator, 'fortune-wheel': FortuneWheelEvaluator, 'triple-free': TripleFreeEvaluator, 'third-reel': ThirdReelEvaluator, 'queen-free': QueenFreeEvaluator, 'splash-wild': SplashWildEvaluator, 'small-ways': SmallWaysEvaluator, 'standard-line': StandardLineEvaluator, 'cluster-scatter': ClusterScatterEvaluator, 'hold-and-spin': HoldAndSpinEvaluator, 'sticky-wild': StickyWildEvaluator, 'rising-multiplier': RisingMultiplierEvaluator, 'respin-wild': RespinWildEvaluator, 'walking-wild': WalkingWildEvaluator, 'ways-cascade': WaysCascadeEvaluator, 'symbol-forge': SymbolForgeEvaluator, 'mystery-shield': MysteryShieldEvaluator, 'rewind': RewindEvaluator, 'giant-symbol': GiantSymbolEvaluator, 'wild-multiplier': WildMultiplierEvaluator, 'pawn-promotion': PawnPromotionEvaluator, 'twin-reels': TwinReelsEvaluator, 'cluster-tide': ClusterTideEvaluator };

export const createEvaluator = def => {
  const E = EVALUATORS[def.evaluator];
  if (!E) throw new Error(`Unknown evaluator "${def.evaluator}" for ${def.id}.`);
  return new E(def);
};

// Math files are plain JSON. One loader for both sides: fetch in the browser, fs on the server/tests.
const cache = new Map();
export async function loadMath(id) {
  if (!GAME_IDS.includes(id)) throw new Error(`Unknown game "${id}".`);
  if (!cache.has(id)) {
    const url = new URL(`./math/${id}.json`, import.meta.url);
    const text = typeof window !== 'undefined' ? await (await fetch(url)).text() : await (await import('node:fs/promises')).readFile(url, 'utf8');
    cache.set(id, JSON.parse(text));
  }
  return cache.get(id);
}
export const loadGame = async id => createEvaluator(await loadMath(id));

export { GambleModule, mountGambleUI } from './gamble.js';
export { AudioManager, winTier, TIERS } from './audio/audio-manager.js';
export { loadManifest, resolveSymbol, resolveBanner } from './assets.js';
