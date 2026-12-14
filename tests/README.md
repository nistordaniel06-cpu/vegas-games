# Tests

- `serve.mjs` – local server: `node tests/serve.mjs demo-app 8765` (static files + /api with a local JSON store, no Supabase).
- `reel-motion.mjs` – reel-motion acceptance checks at 360×800 and 393×873, Practice and Account:
  first movement, symbols passing the window, staggered stops, final symbols = logged result,
  monotonic stop, fixed cabinet, reduced motion, 2 s server delay, triple tap, Stop during pending,
  orientation change, background/resume, network failure, route exit, 20 s timeout.
  `node tests/reel-motion.mjs 8765` (needs `playwright-core` and Chrome).
- `record.mjs` – screen recordings of Practice and Account spins (2 s server delay) at both sizes.
- `ui-update1.mjs` – Update 1 (UI/UX) checks: touch targets, one h1, lobby, support button, Continue playing. `node tests/ui-update1.mjs`.
- mp-engine.mjs: live tables engine (no browser). mp-ui.mjs: live lobby, roulette and blackjack in Chrome (needs a fresh VGD_LOCAL_FILE server, about 1.5 min).
- tour7.mjs / tour7-ui.mjs: tournaments (engine + browser). mixer6.mjs: sound mixer. perf9.mjs: lobby budget, offline, status endpoint.

## Added in the graphics and responsible-play pass

- `meta-sync.mjs`: `demo-app/js/v2/meta.js` (what the lobby reads) matches the v2 rules; regenerate with `node tools/gen-meta.mjs`.
- `rg-ui.mjs`: 18+ entry check, daily time limit screen (needs `localStorage vg-age` set in other UI tests, which they now do).
- `live-react.mjs`: live table reactions (tray, server log, another player's reaction on screen).
- `perf9.mjs` also checks that the slot rules (v2) are not loaded on the lobby.

## r33 (bonus mechanics)

- `mech-lot1.mjs`, `mech-lot2.mjs`, `mech-lot3.mjs`: rules level (60k/20k rounds at three stakes, cap, bonus switched off) and server level (balance and the admin switch). Need the dev server on 8765 and the test admin: stop the server, `VGD_LOCAL_FILE=/tmp/s30/db.json node tests/mkadmin.mjs`, start it again.
- `mech-lot1-ui.mjs [outdir] [id,id]`, `mech-lot2-ui.mjs`: a scripted free-spins round on screen (Chrome emulation).
- `mech-report.mjs`: the admin report observed vs theoretical return and that no return figure or simulation file reaches players.
- `tools/sim-mech.mjs [rounds] [ids]`: 10 million rounds per slot and mode, writes `docs/sim/`; then `node tools/sim-index.mjs`.
