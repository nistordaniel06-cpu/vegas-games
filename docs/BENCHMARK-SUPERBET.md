# Benchmark Superbet (Casino + Live Casino) vs Vegas Games — r36

Data: 15.12.2026. Surse: pagina publică superbet.ro/casino (citită fără cont), recenzii și știri publice (gambling.com/ro, pariurix.com, iGaming Business, gamblingnews.com). Pagina Live Casino de pe superbet.ro nu s-a putut deschide din mediul de lucru (eroare la site), deci partea live se bazează pe recenzii și pe anunțurile furnizorilor. Nu am intrat în cont și nu am introdus date.

## Ce are Superbet (din surse)
- **Lobby casino:** categorii pe rânduri: Recomandate, Nou, Top 10, Jocurile lunii, „On Fire” / „Cold” (cu un procent afișat), Jackpoturi (sume live + număr de jocuri eligibile), „Câștigătorii de azi” (nume mascate, câștig, miză), Exclusive, rânduri pe furnizori, rânduri de turnee. Insigne pe carduri: Nou, Exclusiv, Tournament. Butoane Demo / Joacă pe card.
- **Provocări (challenges):** card cu contor de timp și număr de participanți; joci sloturi eligibile și strângi puncte.
- **Turnee:** pe sloturi (cu furnizori) și pe mese live (de exemplu un turneu cu fond de 50.000 RON pe mese de ruletă, Casino Hold'em și Football Studio).
- **Roată gratuită** (SuperSpin) cu rotiri gratuite, bonusuri sau jackpot; pagină separată de joc gratuit.
- **Pagină de joc** pentru fiecare titlu (`/joc/<nume>/<id>`).
- **Live Casino:** mese de la mai mulți furnizori; mese de ruletă și blackjack cu marca Superbet; ruletă rapidă și automată; ruletă cu multiplicatori; blackjack cu locuri nelimitate și cu side bets; baccarat; Casino Hold'em; game show-uri cu roată.

## Ce avem noi și golurile

| Zonă | Superbet | Vegas Games (r35) | Gol | Efort |
|---|---|---|---|---|
| Lobby mese live | carduri cu rezultate, limite, dealer, jucători | listă simplă: nume, limite, jucători | rezultate recente, contor, viteză, filtre, favorite | mediu |
| Ruletă ritm | normală, rapidă, automată | o singură viteză (25 s pariuri) | Speed și Auto + statistici | mic |
| Ruletă multiplicatori | da | nu | da | mediu |
| Blackjack | 7 locuri, nelimitat, side bets, Bet Behind | 7 locuri, fără side bets | nelimitat, side bets, Bet Behind | mare |
| Baccarat | da | nu | da | mediu |
| Casino Hold'em | da | nu (avem poker între jucători) | da | mediu |
| Game show cu roată | da | nu | da | mare |
| Turnee | pe sloturi și pe mese, cu fond de premii, ca evenimente | săptămânal, zilnic, pe mese (clasamente fixe) | evenimente configurabile din admin + pagină Promotions | mediu |
| Pagină joc / categorii | pagină per joc, New, Top, Jackpot | Top 10, colecții, filtre, recomandate | card înainte de start, Jackpot games, Most played this week | mic |
| Premii pe jocuri selectate | turnee și rotiri, roată | roata zilnică, misiuni | premii-surpriză zilnice decise de server | mediu |
| VIP | nu are program VIP (după recenzie) | avem niveluri și cashback VIP | — (noi suntem înainte) | — |

## Lista confirmată (fără schimbări față de meta-prompt)
Benchmark-ul confirmă cele 10 puncte. Am păstrat ordinea. Două precizări:
- „On Fire / Cold” cu procent pe card nu le copiem: procentul arată un fel de return, iar la noi returnul nu se arată jucătorilor. În locul lor punem „Most played this week” (după numărul de runde, nu după return).
- „Câștigătorii de azi” există deja ca ticker la noi; nu intră în pachet.

## Ce nu am putut verifica
- Lobby-ul Live Casino direct pe site (pagina nu s-a deschis), deci aspectul exact al cardurilor de masă de la Superbet.
- Regulile exacte și tabelele de plăți ale meselor lor (oricum nu le copiem).
