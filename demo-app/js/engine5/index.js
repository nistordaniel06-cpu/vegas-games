// engine5 entry: builds the right evaluator for a game's math file.
import { RNGService, simulate, rtpScale, verifySeed, probabilities } from './rng.js';
import { PaylineEvaluator } from './evaluators/base.js';
import { StandardLineEvaluator } from './evaluators/standard-line.js';
import { ClusterScatterEvaluator } from './evaluators/cluster-scatter.js';
import { HoldAndSpinEvaluator } from './evaluators/hold-and-spin.js';
import { RisingMultiplierEvaluator, RespinWildEvaluator, WalkingWildEvaluator, WaysCascadeEvaluator } from './evaluators/collection.js';
import { WildMultiplierEvaluator, PawnPromotionEvaluator, TwinReelsEvaluator, ClusterTideEvaluator } from './evaluators/collection4.js';
import { SymbolForgeEvaluator, MysteryShieldEvaluator, RewindEvaluator, GiantSymbolEvaluator } from './evaluators/collection3.js';
import { StickyWildEvaluator } from './evaluators/sticky-wild.js';

export { RNGService, simulate, rtpScale, verifySeed, probabilities, PaylineEvaluator, StandardLineEvaluator, ClusterScatterEvaluator, HoldAndSpinEvaluator };

export const GAME_IDS = ['golden-book', 'blazing-fruits', 'regal-crown', 'crown-bell-link-40', 'sweet-tumble', 'burning-hot-vegas', 'burning-vegas-20', 'burning-vegas-40', 'burning-vegas-100', 'shining-vegas-10', 'vegas-golden-bells-40', 'vegas-golden-bells-20', 'vegas-golden-bells-100', 'vegas-golden-clover-40', 'vegas-golden-clover-20', 'vegas-golden-clover-100', 'vegas-frost-vault', 'vegas-magma-grove', 'vegas-final-whistle', 'vegas-velvet-orbit', 'vegas-rose-bazaar', 'vegas-onyx-avenue', 'vegas-comet-atlas', 'vegas-raven-prism', 'vegas-clover-forge', 'vegas-oath-of-steel', 'vegas-dune-clock', 'vegas-ember-codex', 'vegas-solar-roar', 'vegas-royal-gambit', 'vegas-sapphire-noon', 'vegas-lunar-pearl'];
const EVALUATORS = { 'standard-line': StandardLineEvaluator, 'cluster-scatter': ClusterScatterEvaluator, 'hold-and-spin': HoldAndSpinEvaluator, 'sticky-wild': StickyWildEvaluator, 'rising-multiplier': RisingMultiplierEvaluator, 'respin-wild': RespinWildEvaluator, 'walking-wild': WalkingWildEvaluator, 'ways-cascade': WaysCascadeEvaluator, 'symbol-forge': SymbolForgeEvaluator, 'mystery-shield': MysteryShieldEvaluator, 'rewind': RewindEvaluator, 'giant-symbol': GiantSymbolEvaluator, 'wild-multiplier': WildMultiplierEvaluator, 'pawn-promotion': PawnPromotionEvaluator, 'twin-reels': TwinReelsEvaluator, 'cluster-tide': ClusterTideEvaluator };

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
