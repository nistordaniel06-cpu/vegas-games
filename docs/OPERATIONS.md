# Operations: status, budget, rollback

## Status
`GET /api/status` returns `{ ok, db, ms, at, build, env }` (no personal data). 503 when the store does not answer.

## Performance budget (lobby, mobile emulation, `node tests/perf9.mjs`)
- JS under 900 KB uncompressed (now about 400 KB), CSS under 250 KB, images on first load under 4 MB.
- `game.js` and the table screens are loaded only when a game or table is opened (dynamic import).
- Known: the lobby still loads the slot rules (`js/v2/*`) because the catalogue (`data.js`) reads symbols and tags from them.
- Lighthouse is not available in the build workspace: scores are not measured there. Run it from Chrome DevTools on the live URL.

## Offline
The service worker (`sw.js`, cache `vg-shell-v2`) keeps the shell, scripts and styles it fetched, so the Demo opens offline after one visit. API calls are never cached.

## Rollback
Pushes do not deploy by themselves; a deployment is created for a commit of `reel-motion`.
1. Find the last good deployment (Vercel, project `vegas-games-demo`, Deployments).
2. Promote it (Vercel: Promote to Production / `request_promote`), or redeploy the previous commit sha.
3. Do the same for `vegas-games-admin`.
4. Data: the table and tournament documents use the existing document store; no SQL migration was added, so a code rollback needs no data rollback. Old code ignores the new `mpt`, `tour` and `cfg/live` documents.

## Art and responsible-play notes

- Backdrops, icons and banners come from Canva exports (1080x1920 / 2160 px) saved as small webp: `assets/games/bg/` (themes + lobby), `assets/tables/` (rooms), `assets/ui/` (36 cut-out icons), `assets/games/banners/`. Themes map to backdrops in `js/registry.js` (`THEME_BG`, `GAME_BG`).
- Table screens are styled by `css/tables2.css` on top of `css/tables.css`.
- Daily time limit, 18+ check and reality-check dialog: `js/rg.js` (browser-side; the account limits stay on the server).
- After changing slot rules run `node tools/gen-meta.mjs`; `tests/meta-sync.mjs` fails if the lobby summary is stale.
