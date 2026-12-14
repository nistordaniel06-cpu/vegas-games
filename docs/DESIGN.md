# Vegas Games – design system (r25)

Source of truth: the `:root` variables and the "r25 Update 1" block at the end of `demo-app/css/app.css`.

## Colours
| Token | Value | Use |
|---|---|---|
| `--bg` / `--bg2` | #090705 / #120D0A | page and panels (the app backdrop image sits on top: `img/bg/casino-bg*.webp`) |
| `--card` / `--card2` | #1A1410 / #2A0B0E | cards, tiles |
| `--gold-1` / `--gold-2` / `--gold-3` | #F5B82E / #FFE07D / #D4941A | accents, headings, active states |
| `--gold` | gradient #C98A18 → #F5C044 → #FFE58F | primary buttons (`.btn-gold`) |
| `--red-1` / `--red-2` | #B81D24 / #7D0D12 | secondary primary, badges, Join |
| `--ivory` / `--silver` / `--muted` | #FFF8EB / #D6D9DF / #A6998A | body text / secondary / hints |
| `--ok` | #7ad12a | success |
Identity: burgundy + gold on near-black. Do not introduce new brand colours without updating this table.

## Typography
- Body: Manrope (`--f`), 15px / 1.45. Headings and numbers: Oswald (`--fd`), uppercase for section titles (22px).
- Minimum readable size 12px for UI text. Text drawn inside game cover art (`.poster-lines`) is part of the artwork.

## Spacing and shape
- Radius: `--r` 14px for cards, 12px buttons, 999px pills. Page gutter 12–14px; section gap ≈ 24px.
- Bottom tab bar height `--tabs` 64px; top bar `--top` 60px. Content keeps clear of both.

## Touch targets (rule)
- Every interactive element is at least **44×44 px**. Small visuals keep their look and grow an invisible hit area with a `::before { inset:-Npx }` (carousel dots, favourite hearts, "View all").
- Spacing between neighbouring small targets ≥ 8px.
- The support button (`.fab`) hides while scrolling down and returns on scroll up or at the top, so it never covers Play buttons.

## Components
- Buttons: `.btn` (+ `.btn-gold`, `.btn-dark`, `.btn-ghost`), min-height 44px, bold label.
- Pills / chips: `.pill`, `.chip`, min-height 44px; `aria-pressed` marks the active one.
- Tiles: `.tile` (cover, name, Play + Demo `.acts`), heart `.fav`.
- Sections: `.sec` with `.sec-h` (title + "View all"); rails `.rail` scroll horizontally.
- Install-app card: `.appcard[data-appcard=home]` is a slim card (title + two buttons), closable.
- Game screen: free-spins pill `.status .fsuse` sits on its own row under the balance line.

## Lobby order (phone)
1. Promo carousel  2. Jackpot ticker  3. Continue playing (last games, local to the device)  4. Top 10  5. Shortcuts  6. New releases  7. Install-app card  8. Table games  9. Popular, Studios, Jackpot slots, Big wins (simulated).

## Accessibility
- One `h1` per page (the home page has a visually hidden one: `.sr-only`). Landmarks and button labels are in place.
- Visible keyboard focus (`:focus-visible`, gold outline). `prefers-reduced-motion`: tickers and the carousel stop moving, transitions are off.
- Contrast: ivory/gold on near-black; check any new colour pair for ≥ 4.5:1 text contrast.
