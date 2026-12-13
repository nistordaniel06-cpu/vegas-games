// Asset registry for the five games. One manifest (assets/games/manifest.json) maps every game symbol id and
// banner to a file. A symbol or banner without art resolves to a placeholder key, never to nothing, so rendering
// and tests do not break while art is still being delivered.
export const MANIFEST_URL = new URL('../../assets/games/manifest.json', import.meta.url);

let cached = null;
export async function loadManifest() {
  if (!cached) {
    const text = typeof window !== 'undefined' ? await (await fetch(MANIFEST_URL)).text() : await (await import('node:fs/promises')).readFile(MANIFEST_URL, 'utf8');
    cached = JSON.parse(text);
  }
  return cached;
}

/** { key, src, placeholder, bg, cutout } for a symbol of a game. Unknown ids resolve to the generic fallback. */
export function resolveSymbol(m, gameId, sym) {
  const wanted = m.games[gameId]?.symbols?.[sym];
  const key = wanted && m.symbols[wanted] ? wanted : m.fallbacks.symbol;
  const e = m.symbols[key];
  return { key, src: m.base + e.src, placeholder: !!e.placeholder || key === m.fallbacks.symbol, bg: e.bg, cutout: !!e.cutout, missing: key !== wanted };
}
export function resolveBanner(m, gameId) {
  const wanted = m.games[gameId]?.banner;
  const key = wanted && m.banners[wanted] ? wanted : m.fallbacks.banner;
  const e = m.banners[key];
  return { key, src: m.base + e.src, placeholder: !!e.placeholder, missing: key !== wanted };
}
export const gameTitle = (m, gameId) => m.games[gameId]?.title || gameId;

/** Problems found in a manifest: symbols of a math file without a mapping, files that do not exist (exists(path) => bool). */
export function checkManifest(m, defs, exists) {
  const out = [];
  for (const def of defs) {
    const g = m.games[def.id];
    if (!g) { out.push(`${def.id}: no entry in the manifest`); continue; }
    for (const s of Object.keys(def.symbols)) if (!g.symbols[s]) out.push(`${def.id}: symbol "${s}" has no art key`);
    for (const [s, k] of Object.entries(g.symbols)) if (!m.symbols[k]) out.push(`${def.id}: symbol "${s}" points to unknown key "${k}"`);
    if (!m.banners[g.banner]) out.push(`${def.id}: banner key "${g.banner}" is unknown`);
  }
  for (const [k, e] of [...Object.entries(m.symbols), ...Object.entries(m.banners)]) if (!exists(m.base + e.src)) out.push(`file missing for "${k}": ${e.src}`);
  for (const k of Object.values(m.fallbacks)) if (!m.symbols[k] && !m.banners[k]) out.push(`fallback key "${k}" does not exist`);
  return out;
}
