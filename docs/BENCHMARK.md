# Benchmark de mecanici: Vegas Games vs. top 10 furnizori (r33)

Data: 14 decembrie 2026. Branch `r33-mechanics`. Din surse publice am notat **doar mecanicile** (cum se declanșează un bonus, ce multiplicatori, ce plafon). Nu am copiat artă, nume, sunete, tabele de plată, benzi de role sau cod. Matematica fiecărui joc rămâne a noastră, calibrată prin simulare (`tools/calibrate-v2.mjs`).

## 1. Top 10 furnizori folosiți

Listele publice diferă (cota de piață se schimbă pe țări), deci am ales furnizorii care apar constant în clasamentele din 2026 și care acoperă tipurile de joc pe care le avem (fructe clasice, cărți egiptene, coroană, clustere, Hold & Respin).

| # | Furnizor | De ce contează pentru noi | Sursă |
|---|---|---|---|
| 1 | Pragmatic Play | Hold & Win (Wolf Gold), tumble + multiplicatori (Sweet Bonanza, Gates of Olympus), Big Bass | https://www.asianetnews.com/igaming/gb/software-providers/ , https://igamingfuture.com/pragmatic-play-leads-across-europe-while-rtg-and-3-oaks-gaming-dominate-us-and-australia-new-blask-data-shows/ |
| 2 | Play'n GO | „Book of”: simbol care se extinde în free spins | https://www.asianetnews.com/igaming/gb/software-providers/ |
| 3 | Evolution (NetEnt, Red Tiger, Big Time Gaming, Nolimit City) | cluster pays, cascade, xNudge/xWays | https://www.asianetnews.com/igaming/gb/software-providers/ , https://unfgaming.net/?p=11108 |
| 4 | Hacksaw Gaming | mecanici de volatilitate extremă (VS, full-reel multipliers) | https://www.asianetnews.com/igaming/gb/software-providers/ |
| 5 | Nolimit City | xNudge, xWays, xSplit | https://lcb.org/articles/why-modern-slots-hit-differently-and-its-not-the-rtp |
| 6 | Push Gaming | colectori, simboluri persistente | https://lcb.org/articles/why-modern-slots-hit-differently-and-its-not-the-rtp |
| 7 | Relax Gaming | Money Train (Hold & Spin cu colectori) | https://casinobeats.com/?p=87395 |
| 8 | Novomatic / Greentube | fructe clasice (Sizzling Hot), Book of Ra, Gamble | https://slotcatalog.com/en/soft/Novomatic , https://www.pokerlistings.com/software/greentube |
| 9 | EGT / Amusnet | Shining Crown, 40 Burning Hot: wild care se extinde, scatter dublu, Gamble | https://sigma.world/play/games/amusnet/shining-crown/ , https://europeangaming.eu/portal/?p=198018 |
| 10 | Playtech | prezent în toate clasamentele de top | https://casinobeats.com/fr/editos/meilleurs-fournisseurs-jeux-casino/ |

Observație: o parte din aceste clasamente sunt articole comerciale/afiliate; le-am folosit doar pentru lista de furnizori, iar mecanicile le-am luat din pagini de joc și recenzii.

## 2. Ce au jocurile echivalente (doar mecanici)

| Joc de referință (furnizor) | Mecanici observate | Surse |
|---|---|---|
| Book of Dead (Play'n GO) | 5×3, 10 linii; Cartea = wild + scatter; 3 simboluri → 10 free spins; înainte de spins se alege un simbol care se extinde pe rolă; retrigger; Gamble; plafon 5.000× | https://next.io/online-casinos-uk/online-slots/book-of-dead/ , https://www.casinos.com/slots/book-of-dead |
| Book of Ra Deluxe (Novomatic) | aceeași familie: simbol care se extinde + free spins cu retrigger; Gamble | https://slotcatalog.com/en/soft/Novomatic |
| Sizzling Hot Deluxe (Novomatic) | 5 linii fixe, fără bonus, scatter care plătește oriunde, Gamble, plafon ~1.000× | https://slotcatalog.com/en/soft/Novomatic , https://www.pokerlistings.com/software/greentube |
| Shining Crown / 40 Burning Hot / Extra Crown (EGT, Amusnet) | wild coroană care se extinde pe rolele 2-3-4; două scatter-uri (Stea și Dollar) care plătesc oriunde; Gamble; „Jackpot Cards”; la unele variante bonus buy | https://europeangaming.eu/portal/latest-news/2025/02/06/175748/amusnet-releases-its-newest-video-slot-40-extra-crown/ , https://www.pokerlistings.com/online-slots/free/40-burning-hot |
| Sweet Bonanza (Pragmatic Play) | 6×5, pay anywhere (8+), tumble; 4+ acadele → 10 free spins; bombe cu multiplicator 2×–100× care se adună în free spins; retrigger (3+); Ante Bet (+25%, șansă dublă la bonus); Bonus Buy 100× | https://casinobeats.com/?p=159277 , https://www.olbg.com/slots/games/sweet-bonanza |
| Gates of Olympus (Pragmatic Play) | 6×5, pay anywhere, tumble; simboluri multiplicator care rămân și se adună într-un multiplicator global în free spins; 4+ scatter → 15 free spins; Ante Bet; Buy | https://www.gambling.com/ie/online-casinos/slots/gates-of-olympus , https://www.olbg.com/slots/games/gates-olympus |
| Wolf Gold (Pragmatic Play) | Money Respin: 6+ simboluri bani → se blochează, 3 respin-uri, resetate la fiecare simbol nou; trei jackpoturi fixe; free spins cu simbol gigant; wild-uri stivuite | https://www.olbg.com/slots/games/wolf-gold , https://www.olbg.com/slots/articles/hold-and-spin-slots |
| Big Bass Bonanza (Pragmatic Play) | free spins (10/15/20 din 3/4/5 scatter); pescarul wild colectează valorile peștilor; la fiecare al 4-lea wild: +10 spins și multiplicator 2×, 3×, 10× | https://racingpost.com/online-casino/slots/big-bass-bonanza , https://www.gambling.com/ie/online-casinos/slots/bigger-bass-bonanza |
| Money Train (Relax Gaming) | rundă de bonus cu colectori și multiplicatori; volatilitate foarte mare | https://casinobeats.com/?p=87395 , https://www.olbg.com/news/relax-gaming-launches-money-train-5-slot |
| Wild-uri nolimit/push/relax | xNudge (wild care se mută și crește multiplicatorul), wild lipicios cu multiplicator, wild care se mută pe rolă | https://lcb.org/articles/why-modern-slots-hit-differently-and-its-not-the-rtp |

## 3. Starea jocurilor noastre (inventar din cod)

Fapt important: **nu toate cele 29 de jocuri sunt fără bonus.** Starea reală:

| Grup | Jocuri | Ce au acum |
|---|---|---|
| Clasice fără rundă de bonus | blazing-sevens, lucky-lemons, ruby-classic-15, super-hot-20 (doar scatter-stea care plătește), hot-melon-5, crown-of-sevens, blazing-fruits, neon-sevens (alegerea perechii de role), cherry-inferno (replay) | doar plăți pe linii, Gamble x2 |
| Wild care se extinde / respin | royal-crown-40, regal-crown (coroană care se extinde), star-burst-20, diamond-fortune (respin) | respin scurt sau extindere, fără free spins |
| Hold & Respin | 40-golden-bells, lucky-clover-link, clover-stacks, crown-bell-link-40 | Hold & Respin cu valori, jackpoturi la unul |
| Free spins | desert-scroll (simbol care se extinde), big-catch-reels (colectare pești), midnight-diamonds (oglindire), golden-book (simbol care se extinde + retrigger), sweet-tumble (bombe, retrigger, buy) | număr fix de spins la 4 din 5, fără multiplicator progresiv |
| Interactive / alte | golden-bell-deluxe (alegere cufăr), treasure-vault (seif), vegas-nights-40 (turul orașului), grape-escape (vița) | pick bonus |
| Grid fără free spins | candy-cascade, thunder-peak (orbi), fruit-fiesta | tumble/colaps, fără rundă de bonus |

## 4. Goluri față de piață (ce lipsește la noi)

1. **Free spins cu retrigger și multiplicator progresiv** (Sweet Bonanza, Gates, Big Bass): lipsesc la 3 din 4 jocuri cu free spins și la toate clasicele.
2. **Free spins pentru jocurile grid** (candy-cascade, thunder-peak, fruit-fiesta): doar sweet-tumble le are.
3. **Ante Bet** („șansă dublă la bonus”): niciun joc.
4. **Bonus Buy**: doar sweet-tumble.
5. **Wild lipicios / multiplicator pe wild / simbol mister / respin la aproape-câștig**: niciun joc.
6. **Pick bonus și roată de bonus**: avem pick (cufăr, seif, tur), nu avem roată.

**Stare după r34 (ramura `r34-polish`, nepublicat):** golurile 1, 3 și 6 sunt acoperite: retrigger + multiplicator progresiv la Desert Scroll, Big Catch Reels, Midnight Diamonds și Golden Book; Ante Bet la 13 sloturi; roată de bonus la Golden Bell Deluxe, Treasure Vault, Vegas Nights 40 și Grape Escape; colector la Hold & Respin (40 Golden Bells, Lucky Clover Link). Rămân: Bonus Buy pe alte jocuri, wild lipicios / multiplicator pe wild / simbol mister. Detalii și simulări în `docs/ENGINE5.md` (secțiunea r34). De verificat juridic înainte de lansare comercială.

## 5. Catalog de mecanici (nume generice)

| Mecanică | Descriere | La furnizori | Dificultate | Licențiată / protejată |
|---|---|---|---|---|
| Free Spins cu retrigger | 3+ scatter pornesc N spins; scatter-ele noi în spins adaugă spins | aproape toți | mică | nu |
| Multiplicator progresiv în free spins | multiplicatorul crește după fiecare câștig/spin | Pragmatic, Push | mică | nu |
| Simbol care se extinde | un simbol ales la intrarea în bonus acoperă rola | Play'n GO, Novomatic | făcut (golden-book, desert-scroll) | nu (generic) |
| Wild care se extinde | wild pe role 2-3-4 acoperă rola | EGT, Amusnet | făcut (royal-crown-40, regal-crown) | nu |
| Wild lipicios | wild rămâne pe loc N spins | Push, Relax, Nolimit | mică-medie | nu |
| Cascade cu multiplicator crescător | fiecare tumble crește multiplicatorul | NetEnt, Pragmatic | medie (în sweet-tumble) | nu |
| Bombe / orbi multiplicator | simboluri care se adună în multiplicator | Pragmatic | făcut (sweet-tumble, thunder-peak) | nu |
| Hold & Respin | simbolurile bani se blochează, 3 respin-uri | Pragmatic, Relax, EGT | făcut (4 jocuri) | **nume de produs protejate la unii furnizori; folosim numele generic „Hold & Respin”** |
| Ante Bet | miză +25%, șansă dublă la bonus | Pragmatic | medie | nu |
| Bonus Buy | cumperi intrarea în bonus (de ex. 100× miza) | mulți (interzis în UK) | medie | nu |
| Variabil simboluri pe rolă (tip „Megaways”) | număr variabil de rânduri pe rolă | Big Time Gaming (licențiat altor studiouri) | mare | **Da: „Megaways” e licențiat; nu îl implementăm în acest pachet** |
| xNudge / xWays | wild care se mută și crește multiplicatorul, simbol care se divide | Nolimit City | mare | **nume înregistrate Nolimit; de verificat juridic înainte de orice variantă** |
| Colector | un simbol adună valori din grilă | Pragmatic (Big Bass), Push, Relax | medie | nu |
| Roata de bonus / pick bonus | alegere sau roată cu premii | mulți | medie | nu |

Nu sunt jurist. Mecanicile marcate „de verificat” trebuie verificate juridic înainte de o lansare comercială.

## 6. Matrice pe jocuri (planul r33)

Principii: fiecare joc cu bonus primește o funcție principală diferită, clasicele cu 5 linii rămân simple intenționat (varietate în lobby, ca la Sizzling Hot / 40 Burning Hot), iar RTP-ul rămâne cel actual (factorul `k` se recalibrează prin simulare, deci un bonus nou nu schimbă RTP-ul total).

| Joc | Funcții noi (plan) | Lot |
|---|---|---|
| lucky-lemons | Free spins (scatter Stea), retrigger, premii lămâie ×3 în spins | 1 |
| ruby-classic-15 | Free spins, multiplicator progresiv ×1…×5 | 1 |
| super-hot-20 | Free spins cu retrigger, câștiguri ×2 (stea = scatter + declanșator) | 1 |
| diamond-fortune | Free spins, wild-ul diamant lipicios pe rola 3 | 1 |
| hot-melon-5, blazing-sevens, blazing-fruits, crown-of-sevens, cherry-inferno, neon-sevens | rămân simple | – |
| candy-cascade, thunder-peak, fruit-fiesta | free spins cu multiplicator crescător pe cascadă, bombe | 2 |
| royal-crown-40, regal-crown, star-burst-20 | wild lipicios / respin cu multiplicator, scatter dublu | 3 |
| 40-golden-bells, lucky-clover-link, clover-stacks, crown-bell-link-40 | colector în Hold & Respin, jackpoturi pe niveluri, ante bet | 3 |
| desert-scroll, big-catch-reels, midnight-diamonds, golden-book | retrigger și multiplicator progresiv | 4 |
| golden-bell-deluxe, treasure-vault, vegas-nights-40, grape-escape | roată bonus / pick extins | 4 |
| sweet-tumble | rămâne referința (are deja ante bet de adăugat în lot 3) | 3 |

Starea implementării este în secțiunea r33 din `docs/ENGINE5.md`.
