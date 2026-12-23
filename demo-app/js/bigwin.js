// Big-win tiers by the win as a multiple of the stake. One rule for every slot (classic and engine5).
export const TIERS = [{ level: 1, name: 'BIG WIN', at: 20 }, { level: 2, name: 'MEGA WIN', at: 50 }, { level: 3, name: 'EPIC WIN', at: 100 }];
const cents = v => Math.round((Number(v) || 0) * 100);
/** { level: 0 (no celebration) | 1 Big | 2 Mega | 3 Epic, name, at } — compared in whole cents so 0.2 × 20 is exactly Big */
// r36.98: a game can bring its own list of tiers (Vegas Bonanza and Vegas Olimp Gates: up to EPIC, DIVINE and MAX WIN)
export function bigWinTier(win, stake, list = TIERS) {
  const w = cents(win), s = cents(stake); let t = { level: 0, name: '', at: 0 };
  if (w <= 0 || s <= 0) return t;
  for (const k of list) if (w >= s * k.at) t = k;
  return t;
}
export const isBigWin = (win, stake) => bigWinTier(win, stake).level > 0;
