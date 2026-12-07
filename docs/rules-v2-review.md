# Vegas Games demo — reguli v2 pentru 24 de jocuri: raport de review

Branch `reel-motion` · nimic nu e promovat în producție până la aprobarea ta.
Preview: https://vegas-games-demo-git-reel-motion-4-men.vercel.app (ultimul build al branch-ului).

**Atenție la formulare:** jocurile folosesc un motor comun (evaluatoare de linii, ways, pay‑anywhere, clustere, pași de rundă). Diferențele dintre jocuri sunt executabile și testate, dar asta nu înseamnă „24 de jocuri finite” în sens de producție: parametrii matematici sunt propuneri (vezi mai jos).

## 1. Rezultate pe joc (24 de rânduri)

| # | Joc (id) | Tablă · plată | Mecanica testată | Fixture (verificări trecute) | k | RTP simulat €1 / €0,20 | Hit rate | Feature la ~N runde | Mobil 360 / 393 |
|---|---|---|---|---|---|---|---|---|---|
| 1 | blazing-sevens | 5×3 · 5 LINES | zero win; five red sevens on line 1; mixed sevens pay the mixed row; single colour beats mixed on the same line | 14/14 | 3.6777 | 97.2% / 95.4% | 11.0% | – | OK / OK |
| 2 | lucky-lemons | 5×3 · 10 LINES | zero win (two cherries do not pay); two lemons pay on line 1; four lemons replace the two-lemon award | 11/11 | 3.87851 | 96.7% / 96.2% | 30.0% | – | OK / OK |
| 3 | ruby-classic-15 | 5×3 · 15 LINES | zero win; three triple bars on line 1; mixed bars pay the lower row | 11/11 | 0.89232 | 95.4% / 95.6% | 65.1% | – | OK / OK |
| 4 | super-hot-20 | 5×3 · 20 LINES | zero win; three stars and a line win together | 8/8 | 2.8781 | 94.3% / 97.2% | 43.0% | – | OK / OK |
| 5 | hot-melon-5 | 5×3 · 5 LINES | zero win; full melon row on the middle line; five melons on the top line pay the ordinary row | 11/11 | 2.93505 | 96.8% / 94.7% | 20.8% | – | OK / OK |
| 6 | crown-of-sevens | 5×3 · 5 LINES | zero win (crown does not help fruits); natural sevens; crown-assisted sevens | 11/11 | 3.08813 | 97.7% / 93.5% | 20.1% | – | OK / OK |
| 7 | royal-crown-40 | 5×3 · 40 LINES | zero win; crown expands because it adds lines; crown stays single when expanding adds nothing | 11/11 | 0.72849 | 94.2% / 95.2% | 48.5% | – | OK / OK |
| 8 | star-burst-20 | 5×3 · 20 LINES | zero win; one nova, respin brings a second (chain of two) | 8/8 | 0.87798 | 97.0% / 95.6% | 35.8% | – | OK / OK |
| 9 | diamond-fortune | 5×3 · 10 LINES | zero win; diamond holds reel 3 for one respin | 8/8 | 1.94358 | 95.9% / 94.4% | 30.0% | – | OK / OK |
| 10 | cherry-inferno | 5×3 · 5 LINES | zero win; cherry line ignites two positions for a replay | 8/8 | 2.1719 | 95.9% / 95.4% | 21.4% | – | OK / OK |
| 11 | 40-golden-bells | 5×3 · 40 LINES | zero win, five bells (no trigger); six bells, one refill, then exhaustion; full board ends the bonus at once | 11/11 | 2.69126 | 99.0% / 98.8% | 26.6% | 198 | OK / OK |
| 12 | lucky-clover-link | 5×3 · 20 LINES | zero win, two keys (no trigger); connected clover refreshes, diagonal one is lost | 8/8 | 2.50492 | 98.7% / 99.3% | 26.4% | 218 | OK / OK |
| 13 | clover-stacks | 5×3 · 40 LINES | zero win, no keys; full stack locks, a two-stack does not | 8/8 | 4.76988 | 97.5% / 95.7% | 22.7% | 51 | OK / OK |
| 14 | candy-cascade | 6×5 · 6×5 · PAY ANYWHERE | zero win (no candy reaches 8); nine lemon beans, then nine swirls, then no win | 8/8 | 2.04449 | 95.4% / 96.1% | 24.4% | – | OK / OK |
| 15 | thunder-peak | 6×5 · 6×5 · PAY ANYWHERE | two orbs but no win: orbs alone pay zero; eight ambers with orbs x3 and x2, one tumble adds orb x5, meter x10 applied once | 8/8 | 0.29286 | 95.3% / 98.5% | 39.6% | 10 | OK / OK |
| 16 | fruit-fiesta | 7×7 · 7×7 · CLUSTERS | zero win: plums touching only diagonally; separate 6-grape and 5-lemon clusters, one collapse | 8/8 | 4.72939 | 95.6% / 95.5% | 32.6% | – | OK / OK |
| 17 | desert-scroll | 5×3 · 10 LINES | zero win, two scrolls (no trigger); Falcon chosen: expands on reels 1, 3, 5; two reels on the next spin also expand; Camel chosen: falcons on three reels pay nothing extra | 11/11 | 1.85876 | 95.0% / 93.9% | 18.2% | 74 | OK / OK |
| 18 | big-catch-reels | 5×3 · 10 LINES | zero win, two buoys (no trigger); captain collects 3 fish; two captains collect once; fish without captain pay nothing | 8/8 | 2.71365 | 94.7% / 95.3% | 16.8% | 77 | OK / OK |
| 19 | midnight-diamonds | 5×3 · 243 WAYS | zero win, two moons (no trigger); mirrored diamonds make 2 ways of 3 on the first night spin | 8/8 | 7.21633 | 96.0% / 94.8% | 30.9% | 54 | OK / OK |
| 20 | golden-bell-deluxe | 5×3 · 10 LINES | zero win, only two bell finishes (no pick); three finishes unlock the pick; chest 2 of [10, 50, 5] pays 50 × stake | 8/8 | 2.48987 | 94.9% / 96.6% | 19.4% | 74 | OK / OK |
| 21 | treasure-vault | 5×3 · 243 WAYS | zero win, two keys (no vault); red, blue, green then blue: the blue pair pays once; gold pair on the second and third token | 11/11 | 3.87494 | 96.0% / 95.6% | 41.9% | 56 | OK / OK |
| 22 | vegas-nights-40 | 5×3 · 40 LINES | zero win, two marquees (no tour); tour: Big Wheel 5×, Neon Arch 2×, Star Tower 15× = 22× stake | 8/8 | 1.71067 | 94.4% / 93.7% | 32.6% | 54 | OK / OK |
| 23 | grape-escape | 5×3 · 20 LINES | grape line moves the vine from 1 to 2 (no replay); third vine step: replay with reel 3 wild (three seven lines through it), vine back to 0; no grape win: the vine stays at 2 | 11/11 | 3.06591 | 95.9% / 94.7% | 31.6% | 67 | OK / OK |
| 24 | neon-sevens | 5×3 · 20 LINES | pair 1–2 linked: reel 2 copies reel 1, three sevens on line 1; same screen with pair 3–4: no win | 8/8 | 1.23753 (per pereche: 1.12219, 1.23753, 2.31396, 3.4971) | 95.7% / 95.0% | 48.1% | – | OK / OK |

*k* = factorul de plată calibrat ca întoarcerea teoretică să fie 95,5%. „exact” = calculat din benzi pentru jocurile cu o singură rotire; restul = simulare cu seed fix (1,6 mil. runde pentru k, 200.000 pentru verificarea de mai sus). Diferențele de ±2–3 puncte în coloana „RTP simulat” sunt zgomot statistic al verificării, mai mare la jocurile cu bonusuri rare și mari (Golden Bells, Clover Link, Thunder Peak).

## 2. Comportament verificat

- **Fixture-uri:** 225/225 verificări trec (`node tests/rules-fixtures.mjs`), fiecare fixture la €0,20, €1 și €100: totalul fiecărui pas = suma câștigurilor lui, totalul rundei = suma pașilor, plus așteptările specifice (linii câștigătoare, tumble-uri, meter, clustere fără diagonală, colectare o singură dată la mai mulți căpitani, diamante oglindite, alegere cufăr, pereche în seif, tur în 3 opriri, vița pe miză, perechea de role legată).
- **Mișcarea rolelor (partea 1):** 37/37 verificări după toate modificările.
- **Mobil:** toate cele 24 deschise și rotite în Practice la 360×800 și 393×873, fără erori JavaScript; butonul Spin vizibil; tabla 7×7 și 6×5 încap deasupra controalelor. Am reparat o depășire orizontală de 7 px a grilei din lobby la 360 px.
- **Înregistrări:** `features-360.mp4` și `features-393.mp4` — 13 jocuri cu bonus, rulate din fixture-uri (tumble, meter, cluster, hold & respin, coroană extinsă, scroll + simbol ales, pescuit cu căpitan, nopți cu oglindire, alegere cufăr, seif, tur prin oraș, vița, role legate).
- **Server (cont Real), testat local:** rundele cu alegere rămân deschise pe server cu partea ascunsă (premiile cufărelor, culorile seifului) care **nu** ajunge la jucător; rotirea pe același joc e blocată (409) până termini; aceeași cerere repetată nu schimbă nimic; plata se face o singură dată la final; după decontare cererea răspunde „missing”. Starea viței e salvată pe joc și pe miză.
- **Reconectare:** un seif/cufăr deschis se redeschide exact la fel după reload (testat în Practice și pe API). Rundele fără alegere sunt calculate integral pe server la rotire și rămân în istoric; după o pierdere de conexiune clientul caută runda după nonce și nu mai pune miză.
- **Istoric:** fiecare rundă Real are acum butonul „View round” care redă ecranele și plățile salvate.
- **Mesaje vechi:** nicio foaie de reguli nu mai conține „Dollar scatter”, „243 ways” pe jocuri cu linii, free spins x3 sau Buy Bonus. Coperțile arată eticheta din regulile v2 (ex. „7×7 · CLUSTERS”). Categoria „Buy Bonus” din lobby a fost înlocuită cu „Tumbles & Clusters” și „Bonus Picks”; promo-ul „+ BONUS BUY FEATURE” a devenit „+ DAILY MISSIONS”.

## 3. Parametri propuși (trebuie decizia ta)

1. **RTP țintă 95,5%** pentru toate jocurile.
2. **Tabelele de plată, greutățile simbolurilor și valorile bonusurilor** (bile, trifoi, pești, cufere 5×–100×, sigilii 3×/6×/12×/40×, tur 1×–60×, orb x2–x25) — toate sunt originale și propuse, nu copiate.
3. **Neon Sevens:** perechea de role aleasă schimbă des cât de des câștigi (≈50% la 1–2, ≈16% la 4–5). Am pus câte un factor k pe pereche ca întoarcerea să fie aceeași; volatilitatea rămâne diferită.
4. **Ruby Classic 15** are hit rate 65% (multe câștiguri mici).
5. **Gamble x2** e oprit după orice rundă cu bonus/feature; rămâne după câștiguri din jocul de bază.
6. **Jackpoturi:** șansa de drop și finanțarea meterelor nu sunt calibrate (neschimbate).
7. **Rotunjirea la cent** la miza minimă: la €0,20 întoarcerea simulată diferă cu câteva puncte (coloana a doua).
8. **Preview-ul folosește aceeași bază Supabase ca producția** (nu e izolat). Rundele jucate pe preview în modul Real modifică soldurile reale virtuale.

## 4. Stări netestate sau limitate

- O rundă cu alegere deschisă sub o **versiune mai veche a regulilor** și continuată după un update: azi toate sunt versiunea 2, dar nu există încă o migrare; dacă schimbi regulile unui joc cu runde deschise, trebuie tratat explicit.
- **Misiunea „Big Win 10x”** numără câștigul la momentul rotirii; pentru cufăr/seif câștigul vine la final și nu e numărat.
- **Rotiri gratuite din recompense** pe jocurile cu bonus interactiv: funcționează pe server, nu le-am testat în browser.
- Panoul de admin nu are încă vizualizare pentru rundele deschise ale unui jucător.
- Testele de mobil sunt făcute în Chrome headless, nu pe telefon real (Honor/iPhone).
- Calibrarea „simulated” are eroare statistică; înainte de lansare merită o rulare mult mai lungă.

## 5. Cum verifici

```
node tests/rules-fixtures.mjs           # 225 verificări
node demo-app/tools/calibrate-v2.mjs    # recalculează k pentru toate jocurile
```
În Practice, `window.__vgFixture = { 'treasure-vault': RULES['treasure-vault'].fixtures[1] }` rulează un fixture în interfață.
