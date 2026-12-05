# Vegas Games — sursa pentru lucrul la UI

## Ce versiune conține arhiva

- **Proiect Vercel:** `crigiano-club` (echipa `4-men`), domeniul **vegas-games.vercel.app**.
- **Deployment de producție:** `dpl_7B3NdtaRhDqLTG9orKx3s8SUwcFK`, READY pe 5 decembrie 2026, în jurul orei 10:58 (ora României). Conține dublajul ca la Vegas Crown, ecranul de încărcare și viteza în 3 trepte.
- **Nu există commit Git.** Proiectul se publică direct din fișiere, nu dintr-un repository.
- **Cele 110 fișiere sursă ale deploymentului** sunt incluse identic. Pentru fiecare, sha1-ul a fost verificat față de lista de fișiere a deploymentului.
- **Diferențe față de deployment:**
  - `package.json` are în plus doar blocul `scripts`.
  - Fișiere adăugate: `package-lock.json`, `.env.example`, `.gitignore`, acest README, `tools/`, `ui-src/` și `.collection/`.
- **`.collection/`** este sursa celor 12 jocuri Originals: TypeScript cu Pixi.js, construite cu Vite. Pe Vercel, `scripts/build.mjs` o descarcă la fiecare build din `github.com/Z1000k/open-source-slots`, revizia `e4d379ccd701df2c7a39db330089ad538f520258`. Este inclusă aici ca build-ul să meargă fără internet și ca jocurile să poată fi editate.

## Date (conturi, solduri, jackpot)

- **Unde stau:** în Supabase, proiectul NOVA Trade, schema `vegas`, tabelul `kv`. Schema nu este expusă public.
- **Cum ajunge serverul la ele:** doar prin funcțiile `vegas_kv_get`, `vegas_kv_put` și `vegas_kv_list`, care cer secretul din `VEGAS_KV_SECRET`. Structura e în `supabase/migrations/`.
- **Codul:** `api/_kv.js` are aceleași apeluri pe care `api/club.js` le folosea din `@vercel/blob`. La build, `scripts/vg-kv.mjs` schimbă importul din `club.js` către `_kv.js`.
- **Conturile vechi:** un cont care nu e încă în Supabase este citit o singură dată din vechea stocare Vercel Blob și copiat. Asta merge doar după ce stocarea Blob este reactivată.
- **Local:** fără variabilele `VEGAS_*`, serverul de test salvează totul în `.blobdata/`.

## Comenzi

```bash
npm install          # Node 20+ (testat cu Node 22)
npm run build        # copiază sursa în .build/ și rulează build-ul acolo → .build/public
npm run dev          # http://localhost:4173 — site + API local, datele în .blobdata/
```

- **Build-ul modifică fișierele pe loc**, iar pe Vercel fiecare build pornește de la sursa curată. De aceea `npm run build` lucrează pe o copie din `.build/`, iar sursa rămâne neatinsă.
- **Comanda originală de pe Vercel** este `npm run build:vercel`. Rulează pe loc și merge o singură dată pe o sursă curată.
- **Variabilele de mediu** sunt în `.env.example`, cu valori fictive. Local nu ai nevoie de ele: serverul de test salvează datele în fișiere.

## Unde este fiecare parte

**Site-ul (în `public/`)**

| Parte | Fișiere |
|---|---|
| Lobby, catalog, căutare, rute | `index.html`, `app.js`, `lobby.js`, `catalog.js`, `ui.js`, `style.css`, `crx.css` |
| Redesign Vegas Games (bara de sus, rândurile din lobby, catalog, pagina de jackpot) | `vg3.js`, `vg3.css` |
| Autentificare, profil, favorite, sold și credite (portofelul) | `app.js`, `member.js`, `member-style.js`, `extras.js`, `cash.css` |
| Jackpot (masa cu cărți) | `jackpot.js`, `vg3.js` (pagina de jackpot), `crown-shell.css` (`#jackpotDlg`) |
| Admin | `admin.js`, `admin.css` |
| Aplicația instalabilă (PWA) și notificările | `manifest.webmanifest`, `sw.js`, `push.js` |
| Logo și pictograme | `brand/` (`vg-wordmark.svg`, `vg-medal.svg`, `vg-favicon.svg`, `logo.webp`, `icon.webp`, `mono.webp`, `vegas.avif`) |
| API (conturi, credite, rotiri, dublaj, jackpot) | `api/club.js` |

**Jocurile**

| Familie | Sursa editabilă |
|---|---|
| Playerul comun, pentru toate jocurile | `public/vgx.js`, `public/vgx.css` (logica comenzilor), `public/stake.js` (miza) |
| Aspectul ca la Vegas Crown, pentru toate jocurile în afară de Vegas Crown | `public/vgc.js`, `public/vgc.css` (pagina site-ului) și `public/vgc-game.js`, `public/vgc-game.css` (în interiorul jocului) |
| Dublajul | Logica și cardurile de la server: `scripts/double.ts`. Stratul din joc: `public/vg-game.js`, `public/vg-game.css`. Masa vizibilă: blocul `gamble` din `vgc.js` și `.vgc-g-*`, `.vgc-card` din `vgc.css` |
| Cele 12 Originals | Fiecare joc în `.collection/<slug>/` (în `src/`, `public/`, `index.html`). Modificările aplicate la build sunt în `scripts/prepare.mjs`, iar build-ul în `scripts/build.mjs` și `scripts/update.mjs` |
| Nights (motorul HTML cu role) | `scripts/night-player.js`, `night-reels.js`, `night.html`, `night.css`, `mobile.css`, `night-math.js`, `night-build.mjs`. Configurația titlurilor: `public/nights.js` |
| Atlas | `scripts/atlas-build.mjs`, `atlas-math.js`, `atlas-data.json` (role și plăți). Configurația: `public/atlas.js`. Simbolurile: `scripts/icons.mjs` |
| Arcade (Karma Club, Prism Vault) | `scripts/arcade-math.js`, `prism-reels.js`, `arcade-art.json`, `public/arcade.js` |
| Vegas Crown | `public/play/vegas-crown/` (`crown.js`, `crown.css`, `index.html`, `math.js`, `art/`), `scripts/crown.mjs`, `scripts/crown-server.mjs`, `scripts/vc-update.json` |
| Brandul aplicat peste jocuri | `scripts/vgpatch.mjs`, `scripts/editions.mjs` |
| Mizele, soldul demo și liniile câștigătoare | `scripts/vg-pre.mjs` și `scripts/vg-site.mjs` |

**`ui-src/` (copii lizibile, fișierele care rulează sunt cele din `public/` și `scripts/`)**

- `exact/` conține sursele lizibile care, minificate cu esbuild, dau exact fișierele publicate.
- `formatted/` conține restul fișierelor minificate, doar reformatate: aceeași logică, cu nume scurte de variabile.
- `vegas-crown-final/` conține `crown.css`, `crown.js` și `index.html` așa cum ies după build.

## Fișierele care controlează aspectul

| Ce | Toate jocurile (în afară de Vegas Crown) | Vegas Crown |
|---|---|---|
| Lățimea rolelor pe telefon | `public/vgc.css`: `--w` pe `#player.vgc` și `#player.vgc #gameFrame{width:var(--w)}`. În interiorul jocului: `public/vgc-game.css`, `section#reels{width:min(97vw,…)}` (Nights, Atlas, Arcade). Pentru Originals: `.collection/<slug>/src/game/style.css` și `board.ts` | `#vc-app{--w;--cell}` în `crown.css`. Varianta finală vine din `scripts/vc-update.json` |
| Distanța dintre miză și Spin | `public/vgc.css`: `.vgc-ctrl{margin-top:calc(var(--w)*.04)}` și `.vgc-bets{margin-top}` | `#vc-ctrl{margin-top:…}` în `vc-update.json` (rezultatul se vede în `ui-src/vegas-crown-final/crown.css`) |
| Dimensiunea cărții la dublaj | `public/vgc.css`: `.vgc-card{width:calc(var(--w)*.33)}`, `.vgc-g-stage{height}`, `.vgc-g-btn` | `.vc-card`, `.vc-g-stage` în `crown.css` |
| Poziția comenzilor | `public/vgc.css`: `#player.vgc{grid-template-rows}`, `.vgc-status`, `.vgc-bets`, `.vgc-ctrl`, `.vgc-speed`, `.vgc-foot`. Pentru desktop: regulile `@media` de la sfârșitul fișierului | `#vc-status`, `#vc-bets`, `#vc-ctrl`, `#vc-speed`, `#vc-foot` în `crown.css`, plus funcția de layout de la sfârșitul `crown.js` |

**Ce se aplică tuturor jocurilor și ce se face individual**

- **Pentru toate jocurile, în afară de Vegas Crown:** `vgc.*`, `vgc-game.*`, `vg-game.*`, `vgx.*`, `scripts/double.ts` și mizele din `scripts/vg-site.mjs`.
- **Pe familie de jocuri:** `night.css` și `mobile.css` pentru motorul HTML (Nights, Atlas, Arcade).
- **Pe fiecare titlu:**
  - Originals: `.collection/<slug>/`.
  - Nights și Atlas: `public/nights.js`, `public/atlas.js`, `scripts/atlas-data.json`.
  - Vegas Crown: `public/play/vegas-crown/`.

## Atenție: verificările din build

`scripts/vg-site.mjs` verifică sha1-ul fișierelor testate, ca build-ul să nu publice o variantă netestată. Fișierele verificate sunt:
- `vgc.*`, `vg3.*`, `vg-game.*`;
- SVG-urile din `brand/`;
- `crown.js` după patch-uri.

Dacă modifici unul dintre ele, build-ul se oprește cu mesajul `differs from the tested version (<sha1 nou>)`. Ai două variante:
- înlocuiești hash-ul vechi din `scripts/vg-site.mjs` cu cel afișat;
- ștergi blocul de verificare respectiv.

Pentru Vegas Crown, `crown.css`, `crown.js` și `index.html` primesc la build înlocuirile din `scripts/vc-update.json`. Ce trebuie făcut depinde de cât schimbi:
- **Pentru o schimbare mică**, editezi textul de după înlocuire din `vc-update.json` și actualizezi hash-urile din `vg-site.mjs`.
- **Pentru o reproiectare**, faci trei pași:
  1. copiezi fișierele din `ui-src/vegas-crown-final/` în `public/play/vegas-crown/`;
  2. lucrezi pe ele;
  3. ștergi din `vg-site.mjs` blocurile pentru Vegas Crown.

## Resurse externe

- **Google Fonts** (Cormorant Garamond, Manrope, Bitter): introduse în `index.html` de `scripts/vgpatch.mjs`, plus `@import` în `public/vg3.css`. Le folosește doar interfața site-ului (lobby, bara de sus, jackpot), nu jocurile.
- **Fonturi din npm:** `@fontsource-variable/dm-sans` și `@fontsource/dm-serif-display`. Build-ul le copiază în `public/fonts/`.
- **`@iconify-json/game-icons`** (npm): simbolurile și copertele jocurilor Atlas (prin `scripts/icons.mjs`).
- **`github.com/Z1000k/open-source-slots`:** cele 12 Originals și imaginile din `tiles/`. Copia este inclusă în `.collection/`.
- **Linkuri externe simple:** `revolut.me` în `admin.js`, `jocresponsabil.ro` și `apexslots.eu` în `termeni.html` și `licente.html`.

## Ce nu este inclus

- `node_modules`, `.git` (nu există), `.vercel`, cache-urile, rezultatele build-ului (`.build/`, `public/play/*` generat).
- Valorile reale ale variabilelor de mediu, tokenurile și parolele.
- Datele jucătorilor (conturi, solduri, istoric). Acestea sunt în stocarea Vercel Blob și nu în cod.
