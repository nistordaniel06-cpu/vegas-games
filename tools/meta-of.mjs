// The fields of a v2 rules definition that the lobby needs (shared by tools/gen-meta.mjs and tests/meta-sync.mjs).
export function metaOf(d) {
  const fsOn = !!(d.fs || d.gfs || d.fsx?.sym || d.features.freeSpinsRound || d.orb);
  return { version: d.version, family: d.family, lines: d.lines ?? null, label: d.label ?? null, set: Object.keys(d.symbols),
    scatter: d.scatters?.[0]?.sym || null, bonus: !!(d.fs || d.gfs || d.fsx || d.wheel), resolve: !!d.resolve, buy: !!d.features.buy, buyRound: !!d.features.buyRound, buyCost: d.buyCost ?? null,
    // r36: what the game card shows before the game starts (names of generic features; never a return figure)
    feats: [fsOn && 'Free spins', (d.fs?.retrigger || d.gfs?.retrigger || d.fsx?.retrigger || d.features.freeSpinsRound || d.orb) && 'Retrigger', (d.fs?.mult || d.gfs?.mult || d.fsx?.mult || d.orb) && 'Growing multiplier',
      (d.respinChance != null || d.token) && 'Hold & Respin', d.fsx?.collector && 'Collector', d.wheel && 'Bonus Wheel', d.choiceFree && 'Choose your spins', d.resolve && !d.choiceFree && 'Pick bonus', (d.features.buy || d.features.buyRound) && 'Bonus Buy', d.bets?.length > 1 && 'Special bets',
      (d.family === 'grid' || d.orb) && 'Tumble', d.expandWild && 'Expanding wild', d.scatters?.length > 1 && 'Two scatters', d.features.gamble && 'Gamble x2'].filter(Boolean),
    cap: (d.fs || d.gfs || d.fsx?.sym) ? ((d.fs || d.gfs || d.fsx).capX || 5000) : null };
}
