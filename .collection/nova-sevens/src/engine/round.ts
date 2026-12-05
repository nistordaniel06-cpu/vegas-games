import type { RoundResult } from './types';
import type { RNG } from './rng';
import { ACTIVE_REELS } from './config/reelSets';
import { spinGrid } from './spin';
import { evaluate } from './evaluate';

/**
 * Play one complete game round. STELLAR SEVENS is stateless: one spin, line wins
 * only, nothing carried over. totalWin in TOTAL-bet multiples.
 */
function baseRound(rng: RNG): RoundResult {
  const baseSpin = evaluate(spinGrid(rng, ACTIVE_REELS.reels));
  return { baseSpin, totalWin: baseSpin.totalWin };
}

export function playRound(...args: Parameters<typeof baseRound>) {
  const round=baseRound(...args);
  const grid=round.baseSpin.grid;
  const first=grid[0], last=grid[grid.length-1];
  const cgBoost=round.totalWin>0 && first[2]===last[2] ? 3 : 1;
  return {...round,cgBoost,totalWin:round.totalWin*cgBoost};
}
