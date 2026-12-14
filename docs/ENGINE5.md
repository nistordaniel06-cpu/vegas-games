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
Measured at 1M rounds through the adapter: golden-book 96.2%, blazing-fruits 96.3%, regal-crown 95.4%, crown-bell-link-40 96.4% (6M rounds, after the 5-coin trigger), sweet-tumble 95.7% (buy bonus 95.2%). Target 96%.

## Notes
- Buy Bonus: Sweet Tumble only, 100x stake, one round (client sends `buy:true` to `spin`).
- Gamble x2 reuses the existing server-side flow (`pendingWin`); `engine5/gamble.js` is a tested standalone module, not wired into the UI.
- Sound: original synthesized themes per game (`engine5/audio/`), background music toggle in game settings.
- Placeholders still pending: ankh symbol and the A/K/Q/J/10 card symbols.

## r28 changes
- Crown Bell Link 40: Hold & Spin starts with 5 or more Bell Coins (was 6); the coin weight was re-calibrated (knob 0.604) and measured at 96.4% over 6M rounds. Rule text and `tests/engine5-step1.mjs` follow.
- Symbols of the five games (`assets/games/symbols`): the dark halo left from the old background removal was peeled off the lollipop, bell, seven and book; the edge colours of every symbol were cleaned (no grey fringe); every symbol is cropped to its content (+10%) and centred, so it fills its cell (and the files are 28% smaller). The service-worker image cache was renamed (`vg-img-v2`) so phones fetch the new art at once.
- Background sound: every game and table plays the casino lobby ambience (`js/engine5/audio/lobby.js`: crowd murmur, distant slot chimes and coins, a light lounge loop). The per-game loops still exist (`{ lobby:false }`) and are used by `tests/sounds-all.mjs`. Test: `tests/lobby-sound.mjs`.
- Known and not fixed: the older slot art of Blazing Sevens (fruits, bell, 7, star) and `40-golden-bells/gbell` has a flame aura with a baked-in checkerboard pattern; it needs regenerated art, not a mask.
