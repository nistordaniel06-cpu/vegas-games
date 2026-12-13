# engine5 – 5 new slots (golden-book, blazing-fruits, regal-crown, crown-bell-link-40, sweet-tumble)

Code: `demo-app/js/engine5/` (RNGService, 3 evaluators, math JSON, GambleModule, Synth/AudioManager, assets manifest).
Adapter into the casino: `demo-app/js/v2/engine5.js` (rounds play through the same `playRound` as every other slot; server decides the result).

## Run
- Local server: `node tests/serve.mjs "$PWD/demo-app" 8765` (static + /api with a local JSON store).
- Tests (need `playwright-core`, Chrome at /usr/bin/google-chrome for the browser ones):
  `node tests/engine5-step1.mjs` (RNG, evaluators, math), `engine5-step2.mjs` (assets, gamble, audio),
  `engine5-step3.mjs` (lobby, per-game art/sound, background), `sounds-all.mjs` (27 sound themes),
  `rules-fixtures.mjs` (all rules), `engine5-step4.mjs [rounds]` (RTP simulation through the real adapter).

## Calibration
`node tools/engine5/calibrate.mjs all 300000 --write` then `node tools/engine5/pack.mjs` (always re-pack). RTP is admin-only; never shown to players.
Measured at 1M rounds through the adapter: golden-book 96.2%, blazing-fruits 96.3%, regal-crown 95.4%, crown-bell-link-40 97.1%, sweet-tumble 95.7% (buy bonus 95.2%). Target 96%.

## Notes
- Buy Bonus: Sweet Tumble only, 100x stake, one round (client sends `buy:true` to `spin`).
- Gamble x2 reuses the existing server-side flow (`pendingWin`); `engine5/gamble.js` is a tested standalone module, not wired into the UI.
- Sound: original synthesized themes per game (`engine5/audio/`), background music toggle in game settings.
- Placeholders still pending: ankh symbol and the A/K/Q/J/10 card symbols.
