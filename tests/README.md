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
