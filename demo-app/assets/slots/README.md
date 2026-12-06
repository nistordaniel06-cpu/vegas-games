# Your own slot artwork

Each slot can use your own pictures instead of the built-in art.

1. Make a folder named like the game id, for example `assets/slots/royal-crown-40/`.
2. Add any of these files (WebP, transparent where it makes sense):
   - `cover.webp` – lobby cover, 3:4 (for example 600×800)
   - `background.webp` – full game background behind the reels (portrait, 1080×1920)
   - `reels.webp` – background inside the reel window (5:3)
   - `symbols/<symbol>.webp` – one square image per symbol: cherry, lemon, orange, plum, grapes, melon, bell, seven, crown, diamond, clover (wild), star and dollar (scatters)
3. List every file you added in `assets/slots/manifest.json`, for example:

```json
{ "files": [
  "assets/slots/royal-crown-40/cover.webp",
  "assets/slots/royal-crown-40/symbols/seven.webp"
] }
```

Files that are not listed are never loaded, so a missing picture can't break a game.
Game ids are in `js/data.js`; themes are in `js/registry.js`.
