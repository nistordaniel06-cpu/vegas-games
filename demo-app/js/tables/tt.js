// Table games texts in English and Romanian (the platform language selector picks one; other languages
// fall back to English). {x} placeholders are filled by tt(key, { x }).
import { lang } from '../i18n.js';
const T = {
  'cat': ['Table Games', 'Jocuri de masă'],
  'bj': ['Blackjack', 'Blackjack'], 'rl': ['European Roulette', 'Ruletă europeană'], 'pk': ['Texas Hold’em', 'Texas Hold’em'],
  'bj.sub': ['Dealer stands on 17', 'Dealerul stă la 17'], 'rl.sub': ['Single zero', 'Un singur zero'], 'pk.sub': ['No-Limit · 6 seats', 'No-Limit · 6 locuri'],
  'live': ['Live Tables', 'Mese Live'], 'l.sub': ['Play together with other players at the same table', 'Joacă împreună cu alți jucători la aceeași masă'],
  'pv.h': ['Private table', 'Masă privată'], 'pv.sub': ['Open a table for your friends and share the code. Private rounds do not count for the leaderboards.', 'Deschide o masă pentru prieteni și dă-le codul. Rundele private nu contează în clasamente.'],
  'pv.rl': ['Roulette', 'Ruletă'], 'pv.bj': ['Blackjack', 'Blackjack'], 'pv.low': ['Low stakes', 'Mize mici'], 'pv.high': ['High stakes', 'Mize mari'], 'pv.open': ['Open table', 'Deschide masa'],
  'pv.code': ['Table code', 'Cod masă'], 'pv.join': ['Join', 'Intră'], 'pv.mine': ['Your private tables', 'Mesele tale private'], 'pv.copy': ['Copy code', 'Copiază codul'], 'pv.copied': ['Code copied', 'Cod copiat'], 'pv.tell': ['When a friend joins, you get a message (and a notification, if they are on).', 'Când intră un prieten, primești un mesaj (și o notificare, dacă sunt pornite).'], 'pv.exp': ['Closes 12 hours after it opens.', 'Se închide la 12 ore după deschidere.'],
  'dl.h': ['Today at the live tables', 'Azi la mesele live'], 'dl.none': ['No winners yet today. Be the first!', 'Încă niciun câștigător azi. Fii primul!'], 'dl.you': ['Your place: {r} · {x}', 'Locul tău: {r} · {x}'],
  'lc.now': ['Playing now', 'Se joacă acum'], 'l.pl1': ['1 playing', '1 jucător'],
  'l.open': ['Join', 'Intră'], 'l.pl': ['{n} playing', '{n} jucători'], 'l.seats': ['{n}/{m} seats', '{n}/{m} locuri'], 'l.you': ['You are here', 'Ești aici'],
  'l.bets': ['Place your bets · {s}s', 'Pariază · {s}s'], 'l.spinning': ['No more bets · spinning', 'Nu se mai pariază · se învârte'], 'l.next': ['Next round in {s}s', 'Runda următoare în {s}s'],
  'l.players': ['{n} playing', '{n} jucători'], 'l.closed': ['Bets are closed for this spin.', 'Pariurile sunt închise pentru această rundă.'],
  'l.sit': ['Sit', 'Așază-te'], 'l.leave': ['Leave seat', 'Părăsește locul'], 'l.pickseat': ['Pick a free seat to join the next round.', 'Alege un loc liber ca să intri în runda următoare.'],
  'l.betnow': ['Place your bet · {s}s', 'Pariază · {s}s'], 'l.wait': ['Waiting for the other players…', 'Se așteaptă ceilalți jucători…'], 'l.yourturn': ['Your turn · {s}s', 'Rândul tău · {s}s'],
  'l.turnof': ['{name} is playing · {s}s', 'Joacă {name} · {s}s'], 'l.dealerplays': ['Dealer plays', 'Dealerul joacă'], 'l.nextround': ['Next round in {s}s', 'Runda următoare în {s}s'],
  'l.clear': ['Clear', 'Șterge'], 'l.betset': ['Bet {a}', 'Pariu {a}'], 'l.hit': ['Hit', 'Carte'], 'l.stand': ['Stand', 'Stai'], 'l.double': ['Double', 'Dublează'], 'l.split': ['Split', 'Împarte'],
  'l.nobet': ['No bet this round', 'Fără pariu în această rundă'], 'l.bust': ['Bust', 'Depășit'], 'l.bjk': ['Blackjack', 'Blackjack'], 'l.win': ['Win', 'Câștig'], 'l.lose': ['Lose', 'Pierdut'], 'l.push': ['Push', 'Egal'],
  'l.round': ['Round in play · {s}s', 'Runda în desfășurare · {s}s'], 'l.empty': ['Empty', 'Liber'], 'l.dealer': ['Dealer', 'Dealer'],
  'back': ['Back', 'Înapoi'], 'rules': ['Rules', 'Reguli'], 'sound': ['Sound', 'Sunet'], 'history': ['History', 'Istoric'],   'demoBal': ['Balance', 'Sold'], 'toWallet': ['Open my wallet', 'Deschide portofelul'],
  'signin': ['Sign in to play table games.', 'Autentifică-te ca să joci la mese.'], 'signinBtn': ['Sign In', 'Autentificare'],
  'demoNote': ['Table games use your account balance, the same as the slots: Cash first, then Bonus. Amounts reserved for a withdrawal are not used.', 'Jocurile de masă folosesc soldul din cont, la fel ca sloturile: întâi Cash, apoi Bonus. Sumele rezervate pentru o retragere nu se folosesc.'],
  'closed': ['This game is closed right now.', 'Jocul este închis momentan.'],
  'offline': ['No connection. Nothing was changed; try again.', 'Fără conexiune. Nu s-a schimbat nimic; încearcă din nou.'],
  'net': ['Net', 'Net'], 'stake': ['Stake', 'Miză'], 'returned': ['Returned', 'Restituit'], 'result': ['Result', 'Rezultat'], 'none': ['No rounds yet.', 'Nicio rundă încă.'],
  // blackjack
  'lbtip': ['Tip: most players {m} here', 'Sfat: majoritatea jucătorilor aleg {m} aici'], 'h.hit': ['take a card', 'mai iei o carte'], 'h.stand': ['keep your total', 'rămâi cu totalul'], 'h.double': ['×2 bet, 1 card', 'pariu ×2, o carte'], 'h.split': ['two hands', 'două mâini'],
  'bet': ['Bet', 'Miză'], 'deal': ['Deal', 'Împarte'], 'clear': ['Clear', 'Șterge'], 'hit': ['Hit', 'Carte'], 'stand': ['Stand', 'Stai'], 'double': ['Double', 'Dublează'], 'split': ['Split', 'Împarte perechea'],
  'again': ['Same bet', 'Aceeași miză'], 'newBet': ['New bet', 'Miză nouă'], 'dealer': ['Dealer', 'Dealer'], 'hand': ['Hand {n}', 'Mâna {n}'], 'active': ['Playing', 'În joc'],
  'r.blackjack': ['Blackjack!', 'Blackjack!'], 'r.win': ['Win', 'Câștig'], 'r.push': ['Push', 'Egalitate'], 'r.lose': ['Lose', 'Pierdere'], 'r.bust': ['Bust', 'Peste 21'],
  'placeBet': ['Choose chips, then Deal', 'Alege fișele, apoi Împarte'], 'resumed': ['Your hand is back on the table.', 'Mâna ta a fost readusă pe masă.'],
  // roulette
  'outside': ['Outside', 'Exterior'], 'numbers': ['Numbers', 'Numere'], 'spin': ['Spin', 'Rotește'], 'undo': ['Undo', 'Anulează'], 'place': ['Place your bets', 'Plasați pariurile'],
  'total': ['Total bet', 'Total mizat'], 'red': ['Red', 'Roșu'], 'black': ['Black', 'Negru'], 'even': ['Even', 'Par'], 'odd': ['Odd', 'Impar'], 'low': ['1–18', '1–18'], 'high': ['19–36', '19–36'],
  'd1': ['1st 12', 'Prima 12'], 'd2': ['2nd 12', 'A doua 12'], 'd3': ['3rd 12', 'A treia 12'], 'c1': ['Col 1', 'Col 1'], 'c2': ['Col 2', 'Col 2'], 'c3': ['Col 3', 'Col 3'],
  'm.straight': ['Number', 'Număr'], 'm.split': ['Split', 'Două'], 'm.street': ['Street', 'Trei'], 'm.corner': ['Corner', 'Patru'], 'm.line': ['Line', 'Șase'],
  'rt.table': ['Table', 'Masă'], 'rt.race': ['Racetrack', 'Pistă'], 'rt.voisins': ['Voisins', 'Voisins'], 'rt.tiers': ['Tiers', 'Tiers'], 'rt.orph': ['Orphelins', 'Orphelins'], 'rt.jeu0': ['Zero', 'Zero'],
  'rt.hint': ['Tap a number for it and its 4 neighbours on the wheel, or a section for an announced bet. One chip per bet.', 'Atinge un număr pentru el și cei 4 vecini de pe roată, sau o secțiune pentru o miză anunțată. Câte un jeton pe fiecare pariu.'],
  'rt.nb': ['{n} and neighbours', '{n} și vecinii'], 'rt.placed': ['{name}: {u} chips · {x}', '{name}: {u} jetoane · {x}'],
  'rt.thint': ['Tap a number; tap its edge or corner for splits, streets and corners', 'Atinge un număr; atinge marginea sau colțul pentru split, stradă și colț'],
  'rt.you': ['You', 'Tu'], 'rt.clear': ['Clear all bets', 'Șterge toate pariurile'], 'rt.cleared': ['All bets cleared.', 'Toate pariurile au fost șterse.'], 'rt.thintw': ['Click a number; click its edge or corner for splits, streets and corners', 'Apasă un număr; apasă marginea sau colțul pentru split, stradă și colț'],
  'h.split': ['Tap two neighbouring numbers', 'Atinge două numere vecine'], 'h.corner': ['Tap two diagonal numbers', 'Atinge două numere pe diagonală'], 'h.street': ['Tap a number: its row of 3', 'Atinge un număr: rândul lui de 3'], 'h.line': ['Tap a number: its row and the next (6)', 'Atinge un număr: rândul lui și următorul (6)'], 'h.straight': ['Tap a number', 'Atinge un număr'],
  'won': ['Won {x}', 'Câștig {x}'], 'lost': ['No win', 'Fără câștig'], 'zero': ['Zero', 'Zero'], 'noBets': ['Place a chip first.', 'Pune întâi o fișă.'],
  // poker
  'tables': ['Tables', 'Mese'], 'blinds': ['Blinds', 'Blinduri'], 'buyin': ['Buy-in', 'Buy-in'], 'seated': ['{n}/6 seated', '{n}/6 ocupate'], 'open': ['Open', 'Deschide'],
  'sit': ['Sit', 'Ia loc'], 'sitHere': ['Take this seat', 'Ia acest loc'], 'join': ['Sit down', 'Ia loc'], 'leave': ['Leave table', 'Părăsește masa'], 'leaveQ': ['Leave the table?', 'Părăsești masa?'],
  'leaveBj': ['Your hand is not finished. If you leave now it stands on its turn, and the result is paid to your account.', 'Mâna ta nu s-a terminat. Dacă pleci acum, rămâne așa la rândul ei, iar rezultatul se plătește în contul tău.'],
  'leaveText': ['If a hand is running, your hand is folded (an all-in stays in). The chips left go back to your account balance once your stack is final.', 'Dacă se joacă o mână, mâna ta se abandonează (un all-in rămâne în joc). Fișele rămase revin în soldul din cont când stackul este final.'],
  'fold': ['Fold', 'Pas'], 'check': ['Check', 'Check'], 'call': ['Call {x}', 'Plătește {x}'], 'betBtn': ['Bet', 'Pariază'], 'raise': ['Raise', 'Mărește'], 'allin': ['All-in', 'All-in'],
  'betTo': ['Bet {x}', 'Pariază {x}'], 'raiseTo': ['Raise to {x}', 'Mărește la {x}'], 'confirm': ['Confirm', 'Confirmă'], 'cancel': ['Cancel', 'Renunță'], 'min': ['Min', 'Min'], 'halfPot': ['½ Pot', '½ Pot'], 'potBtn': ['Pot', 'Pot'],
  'pot': ['Pot', 'Pot'], 'you': ['You', 'Tu'], 'wallet': ['Wallet', 'Portofel'], 'atTable': ['At the table', 'La masă'], 'waiting': ['Waiting for players…', 'Se așteaptă jucători…'], 'nextHand': ['Next hand soon', 'Mâna următoare în curând'],
  'yourTurn': ['Your turn', 'E rândul tău'], 'show': ['Show cards', 'Arată cărțile'], 'sitIn': ['I’m back', 'Revin la joc'], 'sitOut': ['Sitting out', 'Pauză'], 'away': ['Away', 'Absent'],
  'folded': ['Folded', 'Pas'], 'wins': ['{n} wins {x}', '{n} câștigă {x}'], 'split2': ['Split pot', 'Pot împărțit'],
  'l.fold': ['{n} folds', '{n} dă pas'], 'l.check': ['{n} checks', '{n} face check'], 'l.call': ['{n} calls', '{n} plătește'], 'l.bet': ['{n} bets {x}', '{n} pariază {x}'], 'l.raise': ['{n} raises to {x}', '{n} mărește la {x}'], 'l.allin': ['{n} is all-in {x}', '{n} intră all-in {x}'],
  'l.join': ['{n} sits down', '{n} ia loc'], 'l.left': ['{n} leaves', '{n} pleacă'], 'l.timeout': ['Time ran out', 'Timpul a expirat'], 'l.return': ['{x} returned (uncalled)', '{x} returnat (neplătit)'],
  'hands': { en: ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'], ro: ['Carte mare', 'Pereche', 'Două perechi', 'Trei de un fel', 'Chintă', 'Culoare', 'Full house', 'Careu', 'Chintă de culoare'] },
  'buyQ': ['Buy-in for {t}', 'Buy-in la {t}'], 'buyHelp': ['Chips at the table are apart from your wallet until you leave.', 'Fișele de la masă sunt separate de portofel până pleci.'],
  'mainPot': ['Main pot', 'Pot principal'], 'sidePot': ['Side pot {n}', 'Pot secundar {n}'], 'toCall': ['To call', 'De plătit'], 'chooseSeat': ['Tap a free seat to sit down', 'Atinge un loc liber ca să iei loc'],
  'raiseBy': ['Raise to', 'Mărește la'], 'betBy': ['Bet', 'Pariază'], 'seat': ['Seat {n}', 'Locul {n}'],
  'seatTaken': ['Someone just took that seat.', 'Cineva tocmai a ocupat acel loc.'], 'reconnected': ['Reconnected: same seat, same cards.', 'Reconectat: același loc, aceleași cărți.'],
  // r36: live lobby and the new live tables
  'g.all': ['All', 'Toate'], 'g.roulette': ['Roulette', 'Ruletă'], 'g.blackjack': ['Blackjack', 'Blackjack'], 'g.baccarat': ['Baccarat', 'Baccarat'], 'g.holdem': ['Casino Hold’em', 'Casino Hold’em'], 'g.wheel': ['Game show', 'Game show'],
  'f.limit': ['Limits', 'Limite'], 'f.low': ['From €1', 'De la 1 €'], 'f.high': ['High stakes', 'Mize mari'], 'f.speed': ['Pace', 'Ritm'], 'f.normal': ['Normal', 'Normal'], 'f.fast': ['Speed', 'Rapid'], 'f.auto': ['Auto', 'Auto'],
  'f.fav': ['Favourites', 'Favorite'], 'f.mine': ['My tables', 'Mesele mele'], 'f.none': ['No table matches these filters.', 'Nicio masă nu se potrivește filtrelor.'],
  'lc.open': ['Bets open', 'Pariuri deschise'], 'lc.bets': ['Bets · {s}s', 'Pariuri · {s}s'], 'lc.play': ['In play', 'În joc'], 'lc.res': ['Result', 'Rezultat'], 'lc.fav': ['Add to favourites', 'Adaugă la favorite'], 'lc.unfav': ['Remove from favourites', 'Scoate din favorite'],
  'lc.speed': ['Speed', 'Rapid'], 'lc.auto': ['Auto', 'Auto'], 'lc.strike': ['Multipliers', 'Multiplicatori'], 'lc.nc': ['No commission', 'Fără comision'], 'lc.unl': ['Unlimited seats', 'Locuri nelimitate'], 'lc.last': ['Last results', 'Ultimele rezultate'],
  'st.h': ['Table statistics', 'Statistici masă'], 'st.sub': ['Last {n} spins. Every spin is independent: past results do not change the next one.', 'Ultimele {n} rotiri. Fiecare rotire e independentă: rezultatele trecute nu o schimbă pe următoarea.'],
  'st.hot': ['Hot', 'Calde'], 'st.cold': ['Cold', 'Reci'], 'st.btn': ['Stats', 'Statistici'], 'sk.h': ['Strike numbers', 'Numere lovite'],
  'sb.h': ['Side bets', 'Pariuri laterale'], 'sb.pair': ['Pair', 'Pereche'], 'sb.p3': ['Poker 3', 'Poker 3'], 'sb.won': ['{k} pays {x}', '{k} plătește {x}'], 'sb.off': ['Off', 'Oprit'],
  'bh.h': ['Bet Behind', 'Pariu în spate'], 'bh.on': ['Behind seat {n}: {x}', 'În spatele locului {n}: {x}'], 'bh.tap': ['Bet Behind on a player: tap their seat', 'Pariu în spatele unui jucător: atinge locul lui'], 'bh.clear': ['Remove Bet Behind', 'Scoate pariul'],
  'ba.player': ['Player', 'Jucător'], 'ba.banker': ['Banker', 'Bancher'], 'ba.tie': ['Tie', 'Egal'], 'ba.ppair': ['P Pair', 'Pereche J'], 'ba.bpair': ['B Pair', 'Pereche B'], 'ba.wins': ['{w} wins {a}–{b}', 'Câștigă {w} {a}–{b}'], 'ba.tied': ['Tie {a}–{b}', 'Egal {a}–{b}'], 'ba.road': ['Roads', 'Drumuri'],
  'ch.ante': ['Ante', 'Ante'], 'ch.aa': ['AA Bonus', 'Bonus AA'], 'ch.call': ['Call {x}', 'Call {x}'], 'ch.fold': ['Fold', 'Pas'], 'ch.decide': ['Call or fold · {s}s', 'Call sau pas · {s}s'], 'ch.wait': ['Waiting for the others · {s}s', 'Se așteaptă ceilalți · {s}s'],
  'ch.noqual': ['Dealer does not qualify', 'Dealerul nu se califică'], 'ch.you': ['Your hand', 'Mâna ta'], 'ch.dealer': ['Dealer', 'Dealer'], 'ch.board': ['Board', 'Masa'],
  'wh.chest': ['Chest Hunt', 'Cufere'], 'wh.race': ['Star Race', 'Cursa stelelor'], 'wh.pick': ['Pick one · {s}s', 'Alege unul · {s}s'], 'wh.picked': ['Your pick is in. Waiting…', 'Alegerea ta e înregistrată. Așteaptă…'],
  'wh.bonus': ['Bonus round!', 'Rundă bonus!'], 'wh.notin': ['Bonus round for the players who bet on it', 'Rundă bonus pentru jucătorii care au pariat pe ea'], 'wh.place': ['{p}. place {m}×', 'Locul {p}: {m}×'],
  'bu.same': ['Everyone gets the same first two cards; each player decides alone.', 'Toți primesc aceleași două cărți; fiecare decide singur.'], 'bu.wait': ['{n} still deciding · {s}s', '{n} încă decid · {s}s'], 'bu.main': ['Main bet', 'Pariu principal'], 'bu.felt3': ['SAME CARDS FOR EVERY PLAYER', 'ACELEAȘI CĂRȚI PENTRU TOȚI'], 'bu.playing': ['playing', 'joacă'], 'bu.help': ['Bet, then Hit, Stand or Double. Blackjack (A + 10) pays 3:2', 'Pariază, apoi Hit, Stand sau Double. Blackjack (A + 10) plătește 3:2'],
  'wh.slot': ['Lucky Slot', 'Slotul norocos'], 'wh.slothit': ['{k} pays ×{m} this round!', '{k} plătește ×{m} în această rundă!'], 'wh.slotmiss': ['No luck in the slot this round', 'Slotul nu s-a aliniat în această rundă'],
  'wh.stop': ['Stopped on {k}', 'S-a oprit pe {k}'], 'wh.tap': ['Tap where you think the wheel stops', 'Atinge unde crezi că se oprește roata'],
  'ba.tap': ['Pick a chip, then tap Player, Banker or Tie', 'Alege un jeton, apoi atinge Jucător, Bancher sau Egal'], 'ba.dealing': ['Dealing…', 'Se împart cărțile…'],
  'lb.tap': ['Lightning: wins with a Lightning Card are multiplied. 20% fee per bet', 'Lightning: câștigurile cu o carte Lightning se înmulțesc. Taxă 20% la fiecare pariu'], 'lb.bet': ['Bet {a} + 20% fee {f}', 'Pariu {a} + taxă 20% {f}'],
  'lb.cards': ['Lightning Cards', 'Cărți Lightning'], 'lb.wait': ['struck when bets close', 'apar când se închid pariurile'], 'lc.lt': ['Lightning', 'Lightning'],
  'ba.pays': ['pays {x}', 'plătește {x}'], 'ba.third': ['3rd card', 'a 3-a carte'], 'ba.last': ['Last results', 'Ultimele rezultate'], 'ba.streak': ['{w} won {n} in a row', '{w} a câștigat de {n} ori la rând'], 'ba.none': ['The first round is about to start', 'Prima rundă începe acum'],
  'ba.g0': ['How to play', 'Cum se joacă'], 'ba.g1': ['Bet on the hand you think ends closer to 9: Player or Banker (or a Tie)', 'Pariază pe mâna care crezi că ajunge mai aproape de 9: Jucător sau Bancher (sau Egal)'],
  'ba.g2': ['Ace = 1, 2–9 = their number, 10 and pictures = 0', 'As = 1, 2–9 = cifra lor, 10 și figurile = 0'], 'ba.g3': ['Only the last digit counts: 7 + 8 = 15 → 5. The dealer draws any third card for you', 'Contează doar ultima cifră: 7 + 8 = 15 → 5. A treia carte o trage dealerul pentru tine'],
  'lb.s1': ['Sit', 'Loc'], 'lb.s2': ['Bet', 'Pariu'], 'lb.s3': ['Play', 'Joc'], 'lb.s4': ['Result', 'Rezultat'], 'lb.cards': ['cards', 'cărți'],
  'lb.yours': ['Your hand', 'Mâna ta'], 'bj.help': ['Choose your chips and tap Deal. Blackjack (A + 10) pays 3:2', 'Alege fisele și apasă Deal. Blackjack (A + 10) plătește 3:2'], 'lb.solo': ['Play solo', 'Joacă singur'],
  'bu.shared': ['First two cards (you did not bet)', 'Primele două cărți (nu ai pariat)'],
  'lb.help0': ['Get closer to 21 than the dealer without going over. Every seat is taken right now', 'Ajunge mai aproape de 21 decât dealerul, fără să treci peste. Toate locurile sunt ocupate acum'],
  'sb.main': ['Main bet', 'Pariu principal'], 'sb.add': ['Chips now go on {k} (up to {x})', 'Fisele merg acum pe {k} (până la {x})'], 'sb.cap': ['A side bet can be at most your main bet ({x})', 'Un pariu lateral poate fi cel mult cât pariul principal ({x})'],
  'rebet': ['Repeat bet', 'Repetă pariul'], 'lb.repeat': ['Repeat bet {x}', 'Repetă pariul {x}'], 'lb.repeaton': ['✓ {x} next round', '✓ {x} runda următoare'],
  'lb.clearbet': ['Clear bet', 'Șterge pariul'], 'lb.clearside': ['Clear {k}', 'Șterge {k}'],
  'ins.timer': ['Insurance? · {s}s', 'Asigurare? · {s}s'], 'ins.ask': ['The dealer shows an Ace. Insure your hand? ({s}s)', 'Dealerul are un As. Îți asiguri mâna? ({s}s)'],
  'ins.yes': ['Insurance {x}', 'Asigurare {x}'], 'ins.yes2': ['returns {x} on a dealer Blackjack', 'primești {x} la Blackjack-ul dealerului'], 'ins.no': ['No insurance', 'Fără asigurare'], 'ins.no2': ['play the hand as it is', 'joci mâna așa cum e'],
  'ins.took': ['Insured for {x}', 'Asigurat cu {x}'], 'ins.none': ['No insurance', 'Fără asigurare'], 'ins.wait': ['The dealer checks for Blackjack in {s}s', 'Dealerul verifică dacă are Blackjack în {s}s'],
  'ins.paid': ['Insurance paid {x}', 'Asigurarea a plătit {x}'], 'ins.lost': ['Insurance {x} lost', 'Asigurare {x} pierdută'],
  'ins.ask1': ['The dealer shows an Ace. Insure your hand?', 'Dealerul are un As. Îți asiguri mâna?'],
  'insure': ['Insurance', 'Asigurare'], 'noinsure': ['No insurance', 'Fără asigurare'],
  'ch.open': ['Table chat', 'Chat la masă'], 'ch.title': ['Table chat', 'Chat la masă'], 'ch.close': ['Close chat', 'Închide chatul'], 'ch.ph': ['Write a message…', 'Scrie un mesaj…'], 'ch.send': ['Send', 'Trimite'],
  'ch.del': ['message removed', 'mesaj șters'], 'ch.empty': ['No messages yet. Say hi to the table!', 'Niciun mesaj încă. Salută masa!'],
  'net.lost': ['Connection lost. Reconnecting…', 'Conexiune pierdută. Se reconectează…'], 'net.back': ['Back online', 'Conectat din nou'],
  'lb.back': ['Welcome back. You are on your seat again', 'Bine ai revenit. Ești din nou pe locul tău'], 'lb.freed': ['Your seat was freed while you were away. Tap a + seat to sit again', 'Locul tău a fost eliberat cât ai lipsit. Atinge un loc + ca să te așezi din nou'],
  'lb.fullt': ['This table is full. You can Bet Behind a player, or sit at another table', 'Masa e plină. Poți paria în spatele unui jucător sau te poți așeza la altă masă'], 'lb.goto': ['Sit at {n}', 'Așază-te la {n}'], 'lb.moved': ['{a} is full, so you are at {b}', '{a} e plină, așa că ești la {b}'], 'lb.split': ['split', 'împărțită'], 'lb.soft': ['soft', 'cu As'], 'lb.pick': ['Tap a + seat to sit. Or tap a player to Bet Behind', 'Atinge un loc + ca să te așezi. Sau atinge un jucător ca să pariezi în spatele lui'],
  'lb.betnow': ['Tap a chip to bet ({s}s)', 'Atinge un jeton ca să pariezi ({s}s)'], 'lb.tip': ['Tip: most players {m} here', 'Sfat: majoritatea jucătorilor aleg {m} aici'],
  'lb.help1': ['Get closer to 21 than the dealer without going over. Pick a seat (+) to play', 'Ajunge mai aproape de 21 decât dealerul, fără să treci. Alege un loc (+) ca să joci'],
  'lb.help2': ['Your cards come after the bets close. Blackjack (A + 10) pays 3:2', 'Cărțile vin după ce se închid pariurile. Blackjack (A + 10) plătește 3:2'], 'lb.help3': ['Waiting for the next round', 'Se așteaptă runda următoare'],
  'lb.h.surrender': ['give up, half back', 'renunți, primești jumătate'], 'l.surrender': ['Surrender', 'Renunță'], 'l.surr': ['Surrendered', 'Renunțat'], 'r.surrender': ['Surrendered', 'Renunțat'], 'surrender': ['Surrender', 'Renunță'], 'h.surrender': ['give up, half back', 'renunți, primești jumătate'],
  'lb.felt1': ['BLACKJACK PAYS 3 TO 2', 'BLACKJACK PLĂTEȘTE 3 LA 2'], 'lb.felt2': ['Dealer must stand on 17 and must draw to 16', 'Dealerul stă pe 17 și trage până la 16'], 'lb.felt3': ['INSURANCE PAYS 2 TO 1', 'ASIGURAREA PLĂTEȘTE 2 LA 1'],
  'lb.undo': ['Undo', 'Anulează'], 'lb.x2': ['Double', 'Dublează'], 'lb.place': ['PLACE YOUR BETS', 'PLASAȚI PARIURILE'],
  'lb.h.hit': ['take a card', 'mai iei o carte'], 'lb.h.stand': ['keep your total', 'rămâi cu totalul'], 'lb.h.double': ['×2 bet, 1 card', 'pariu ×2, o carte'], 'lb.h.split': ['two hands', 'două mâini'],
  'ch.s1': ['Ante', 'Ante'], 'ch.s2': ['Call or Fold', 'Call sau Pas'], 'ch.s3': ['Showdown', 'Rezultat'], 'ch.tap': ['Beat the dealer with the best 5-card hand. Place an Ante', 'Bate dealerul cu cea mai bună mână de 5 cărți. Pune un Ante'],
  'ch.tip': ['Most players call with this hand', 'Majoritatea jucătorilor dau Call cu mâna asta'], 'ch.tipf': ['Weak hand: many players fold here', 'Mână slabă: mulți jucători dau Pas aici'], 'ch.pays': ['Ante pays', 'Ante plătește'],
  'x.bet': ['Bet', 'Pariu'], 'x.won': ['You won {x}', 'Ai câștigat {x}'], 'x.lost': ['No win this round', 'Fără câștig în această rundă'], 'x.nobet': ['You did not bet this round', 'Nu ai pariat în această rundă']
};
export const L = () => lang() === 'ro' ? 1 : 0;
export function tt(key, p = {}) { const v = T[key]; let s = Array.isArray(v) ? (v[L()] ?? v[0]) : key; for (const [k, x] of Object.entries(p)) s = s.replaceAll('{' + k + '}', x); return s; }
export const handName = (en) => { const i = T.hands.en.indexOf(en); return i >= 0 && L() ? T.hands.ro[i] : en; };

// Rules shown in each game (EN / RO). Amounts follow the table's live settings.
export function rulesHtml(game, s = {}) {
  const ro = L() === 1, eur = c => (c / 100).toLocaleString(ro ? 'ro-RO' : 'en-GB', { style: 'currency', currency: 'EUR' });
  const demo = `<p class="tg-note">${tt('demoNote')}</p>`;
  if (game === 'blackjack') return ro ? `${demo}
    <h3>Masa</h3><ul><li>Șase pachete în sabot; sabotul se reamestecă după 75% din cărți.</li><li>Asul valorează 1 sau 11. Figurile valorează 10.</li><li>Dealerul primește o carte cu fața în jos și se oprește la orice 17, inclusiv soft 17.</li>
    <li>Când cartea vizibilă a dealerului este as sau valorează 10, dealerul verifică blackjackul înaintea deciziilor tale. La primele două cărți (înainte de split) poți alege Renunță (Surrender): renunți la mână și primești înapoi jumătate din miză. Când dealerul are un as la vedere, ți se oferă mai întâi Asigurarea: costă jumătate din miză și plătește 2:1 dacă dealerul are Blackjack; altfel miza de asigurare se pierde și mâna ta se joacă normal.</li></ul>
    <h3>Plăți</h3><ul><li>Blackjack natural (primele două cărți = 21): <b>3:2</b>. La 10 € primești înapoi 25 € în total (10 € miza + 15 € câștig).</li><li>Câștig obișnuit: <b>1:1</b>. Egalitate: miza se restituie.</li><li>Blackjack la dealer și la tine: egalitate.</li></ul>
    <h3>Decizii</h3><ul><li><b>Carte</b> (Hit) și <b>Stai</b> (Stand).</li><li><b>Dublează</b>: pe primele două cărți ale unei mâini, cu încă o miză egală; primești exact o carte.</li>
    <li><b>Împarte perechea</b> (Split): o singură dată, pentru două cărți de același rang; a doua mână primește o miză egală. Ași împărțiți: câte o singură carte fiecărei mâini. 21 după split se plătește 1:1 (nu ca blackjack).</li></ul>
    <h3>Limite</h3><p>Miză între ${eur(s.min || 100)} și ${eur(s.max || 50000)}, în euro întregi, ca plata 3:2 să fie exactă în cenți.</p>
    <p class="muted">Serverul păstrează sabotul și cartea ascunsă. Dacă închizi pagina, regăsești aceeași mână, aceeași miză și aceeași decizie.</p>`
    : `${demo}
    <h3>The table</h3><ul><li>Six decks in the shoe; a fresh shoe after 75% has been dealt.</li><li>Aces count 1 or 11. Picture cards count 10.</li><li>The dealer has one card face down and stands on every 17, soft 17 included.</li>
    <li>With an ace or a ten-value card showing, the dealer checks for blackjack before you decide. On your first two cards (before splitting) you may Surrender: you give up the hand and get half your bet back. When the dealer shows an Ace you are first offered Insurance: it costs half your bet and pays 2:1 if the dealer has Blackjack; otherwise the insurance stake is lost and your hand is played as usual.</li></ul>
    <h3>Payouts</h3><ul><li>Natural blackjack (first two cards = 21): <b>3:2</b>. A €10 stake returns €25 in total (€10 stake + €15 win).</li><li>Ordinary win: <b>1:1</b>. Push (tie): your stake is returned.</li><li>Blackjack for both you and the dealer: push.</li></ul>
    <h3>Decisions</h3><ul><li><b>Hit</b> and <b>Stand</b>.</li><li><b>Double</b>: on the first two cards of a hand, one more equal stake and exactly one card.</li>
    <li><b>Split</b>: once, for two cards of the same rank; the second hand takes an equal stake. Split aces get one card each. 21 after a split pays 1:1 (not as blackjack).</li></ul>
    <h3>Limits</h3><p>Stakes from ${eur(s.min || 100)} to ${eur(s.max || 50000)}, in whole euros, so 3:2 pays exact cents.</p>
    <p class="muted">The server keeps the shoe and the hidden card. If you close the page you come back to the same hand, stake and decision.</p>`;
  if (game === 'roulette') return ro ? `${demo}
    <h3>Roata</h3><p>Ruletă europeană cu 37 de buzunare: 0 (verde) și 1–36 (18 roșii, 18 negre). Fiecare buzunar are aceeași șansă: 1 din 37.</p>
    <h3>Plăți nete</h3><table class="tg-pay"><tr><td>Număr (1)</td><td>35:1</td></tr><tr><td>Două numere (split)</td><td>17:1</td></tr><tr><td>Trei numere (rând)</td><td>11:1</td></tr><tr><td>Patru numere (colț, 0-1-2-3)</td><td>8:1</td></tr><tr><td>Șase numere (două rânduri)</td><td>5:1</td></tr><tr><td>Duzină / coloană</td><td>2:1</td></tr><tr><td>Roșu/negru, par/impar, 1–18/19–36</td><td>1:1</td></tr></table>
    <p><b>Premiu vs total restituit:</b> „35:1” înseamnă un premiu de 35 de ori miza; primești înapoi și miza. Exemplu: 5 € pe roșu și 1 € pe 17. Iese 17 (negru): roșu pierde 5 €, 17 aduce 35 € premiu + 1 € miza = 36 € restituiți. Ai mizat 6 €, deci rezultatul net este +30 €.</p>
    <p><b>Zero:</b> toate pariurile exterioare (roșu/negru, par/impar, 1–18/19–36, duzini, coloane) pierd. Pariurile pe 0 și combinațiile cu 0 câștigă.</p>
    <h3>Limite</h3><p>Fișe în euro întregi; total pe rotire între ${eur(s.min || 100)} și ${eur(s.maxTotal || 50000)}.</p>`
    : `${demo}
    <h3>The wheel</h3><p>European roulette with 37 pockets: 0 (green) and 1–36 (18 red, 18 black). Every pocket has the same chance: 1 in 37.</p>
    <h3>Net payouts</h3><table class="tg-pay"><tr><td>Number (1)</td><td>35:1</td></tr><tr><td>Split (2)</td><td>17:1</td></tr><tr><td>Street (3)</td><td>11:1</td></tr><tr><td>Corner (4, or 0-1-2-3)</td><td>8:1</td></tr><tr><td>Line (6)</td><td>5:1</td></tr><tr><td>Dozen / column</td><td>2:1</td></tr><tr><td>Red/black, even/odd, 1–18/19–36</td><td>1:1</td></tr></table>
    <p><b>Prize vs total returned:</b> “35:1” is a prize of 35 times the stake; your stake comes back as well. Example: €5 on red and €1 on 17. 17 (black) wins: red loses €5, 17 brings €35 prize + €1 stake = €36 returned. You staked €6, so the round's net result is +€30.</p>
    <p><b>Zero:</b> every outside bet (red/black, even/odd, 1–18/19–36, dozens, columns) loses. Bets on 0 and combinations with 0 win.</p>
    <h3>Limits</h3><p>Chips in whole euros; total per spin from ${eur(s.min || 100)} to ${eur(s.maxTotal || 50000)}.</p>`;
  // poker
  return ro ? `${demo}
    <h3>Masa</h3><ul><li>Texas Hold’em No-Limit, 2–6 jucători. Blinduri ${s.sb ? eur(s.sb) + ' / ' + eur(s.bb) : 'afișate la masă'}; buy-in ${s.minBuy ? eur(s.minBuy) + ' – ' + eur(s.maxBuy) : 'afișat la masă'}.</li>
    <li><b>Comision (rake): 0%</b> în această versiune.</li><li>Butonul de dealer se mută cu un loc după fiecare mână. Small blind și big blind sunt la stânga butonului. La doi jucători (heads-up), butonul pune small blind și vorbește primul preflop, iar după flop vorbește primul big blind.</li>
    <li>Un jucător nou primește cărți de la mâna următoare.</li></ul>
    <h3>Pariuri</h3><ul><li>Raise minim = ultimul pariu sau raise complet (minim big blind). Poți intra oricând all-in.</li><li>Un all-in mai mic decât un raise complet nu redeschide pariurile pentru cei care au vorbit deja: ei pot doar plăti sau da pas.</li>
    <li>Partea neplătită a unui pariu se returnează.</li></ul>
    <h3>Poturi și egalități</h3><ul><li>Poturile laterale se formează din sumele puse de jucătorii all-in. Fiecare pot se dă celei mai bune mâini dintre jucătorii eligibili.</li>
    <li>La egalitate potul se împarte; cenții care nu se pot împărți se dau câte unul câștigătorilor, începând cu primul loc din stânga butonului.</li><li>La showdown se întorc toate mâinile rămase. „Arată cărțile” (opțional) apare numai după încheierea mâinii.</li></ul>
    <h3>Timp, ieșire, reconectare</h3><ul><li>Ai ${s.turnSec || 20} secunde pe decizie. La expirare: check dacă se poate, altfel pas. După două expirări la rând intri în pauză (nu primești cărți) până apeși „Revin la joc”.</li>
    <li>Dacă pierzi conexiunea, locul rămâne un minut; reîncarcă pagina ca să revii. După aceea mâna ta face check sau fold, iar fișele revin în contul tău.</li><li>Dacă pleci în timpul unei mâini, mâna ta se abandonează (un all-in rămâne în joc). Fișele rămase revin o singură dată în soldul din cont, imediat ce stackul este final.</li></ul>`
    : `${demo}
    <h3>The table</h3><ul><li>Texas Hold’em No-Limit, 2–6 players. Blinds ${s.sb ? eur(s.sb) + ' / ' + eur(s.bb) : 'shown at the table'}; buy-in ${s.minBuy ? eur(s.minBuy) + ' – ' + eur(s.maxBuy) : 'shown at the table'}.</li>
    <li><b>Rake: 0%</b> in this version.</li><li>The dealer button moves one seat after every hand. Small and big blind sit left of the button. With two players (heads-up) the button posts the small blind and acts first before the flop; after the flop the big blind acts first.</li>
    <li>A new player is dealt in from the next hand.</li></ul>
    <h3>Betting</h3><ul><li>The minimum raise is the size of the last full bet or raise (at least the big blind). You can go all-in at any time.</li><li>An all-in smaller than a full raise does not reopen the betting for players who already acted: they can only call or fold.</li>
    <li>The uncalled part of a bet is returned.</li></ul>
    <h3>Pots and ties</h3><ul><li>Side pots are made from what all-in players put in. Each pot goes to the best hand among the players who can win it.</li>
    <li>Tied hands split the pot; cents that can’t be split go one each to the winners, starting with the first seat left of the button.</li><li>At showdown every remaining hand is turned up. “Show cards” (optional) appears only after the hand is over.</li></ul>
    <h3>Time, leaving, reconnecting</h3><ul><li>You have ${s.turnSec || 20} seconds per decision. When time runs out: check if possible, otherwise fold. After two in a row you sit out (no cards) until you tap “I’m back”.</li>
    <li>If you lose the connection your seat stays for one minute; reload the page to come back. After that your hand is checked or folded and your chips go back to your account.</li><li>If you leave during a hand your hand is folded (an all-in stays in). The chips left go back to your account balance once, as soon as your stack is final.</li></ul>`;
}

// r36 rules of the new live tables (English for every language in this version)
export function rulesLive(kind, s = {}) {
  const eur = c => (c / 100).toLocaleString('en-GB', { style: 'currency', currency: 'EUR' }), lim = s.min ? `<li>Limits: ${eur(s.min)} – ${eur(s.max)}.</li>` : '';
  const demo = `<p class="tg-note">${tt('demoNote')}</p><p class="tg-note">Live tables are shared rounds run by the server with an animated dealer; every result is decided by the server's random number generator.</p>`;
  const R = {
    strike: `<h3>Vegas Strike Roulette</h3><ul><li>European roulette, single zero.</li><li>When bets close, 1 to 5 numbers are struck with a multiplier from 50× to 500×.</li>
      <li>A straight-up bet on a struck number pays its multiplier (for example 200:1). A straight-up bet on any other number pays <b>29:1</b> on this table.</li>
      <li>All other bets pay as on a normal table (split 17:1, street 11:1, corner 8:1, line 5:1, dozen/column 2:1, even chances 1:1).</li>${lim}</ul>`,
    speed: `<h3>Speed and Auto Roulette</h3><ul><li>European roulette with a shorter round: Speed about 12 s of betting, Auto about 10 s with no dealer presentation.</li><li>Pays as a normal table. Table statistics show the last 100 spins; each spin is independent.</li>${lim}</ul>`,
    blackjack: `<h3>Side bets</h3><ul><li><b>Pair</b> (your first two cards): any pair 6:1, same colour 12:1, same suit 26:1.</li>
      <li><b>Poker 3</b> (your two cards and the dealer's up card): flush 5:1, straight 10:1, three of a kind 30:1, straight flush 40:1, suited three of a kind 100:1.</li>
      <li>Side bets are settled as soon as the cards are dealt; each is at most your main bet.</li></ul>
      <h3>Bet Behind</h3><ul><li>You can back another player's seat. Your bet follows that seat's first hand at its original stake: blackjack pays 3:2, a win 1:1, a push returns the bet. You do not follow their double or split.</li><li>If the seat does not play the round, your bet is returned.</li></ul>`,
    bju: `<h3>Vegas 21 Unlimited</h3><ul><li>Any number of players. Everyone gets the same first two cards and then the next cards of one shared row; each player decides alone: Hit, Stand or Double (on the first two cards). No split on this table.</li>
      <li>Eight decks. Dealer stands on all 17s and checks for blackjack. Blackjack pays 3:2, a win 1:1, a tie returns the bet.</li><li>Each decision step has a timer; when time runs out you stand.</li>
      <li>Side bets Pair and Poker 3 as on the other blackjack tables.</li>${lim}</ul>`,
    baccarat: `<h3>Baccarat</h3><ul><li>Eight decks. Bet on Player, Banker or Tie, and on Player Pair / Banker Pair.</li><li>Cards: aces 1, 2–9 face value, tens and pictures 0; the total is the last digit.</li>
      <li>Naturals (8 or 9) end the hand. The Player draws on 0–5. The Banker draws by the standard table: on 0–2 always; 3 unless the Player's third card is 8; 4 on 2–7; 5 on 4–7; 6 on 6–7; with no Player third card the Banker draws on 0–5.</li>
      <li>Player pays 1:1. Banker pays 0.95:1 (5% commission)${s.nc ? `; on this No Commission table Banker pays 1:1, except a Banker win with 6 which pays 1:2` : ''}. Tie pays 8:1 (Player and Banker bets are returned). Pairs pay 11:1.</li>
      <li>Side bets (Tie, pairs) together are at most 5× your main bet.</li>${lim}</ul>`,
    lightning: `<h3>Lightning Baccarat</h3><ul><li>Same cards and drawing rules as Baccarat (8 decks). Bet on Player, Banker or Tie; there are no pair bets on this table.</li>
      <li><b>Lightning fee</b>: every bet costs 20% more (a €10 bet costs €12). The fee is not returned.</li>
      <li>When bets close, 1 to 5 <b>Lightning Cards</b> (an exact rank and suit, e.g. 7♥) are struck, each with a multiplier: 2×, 3×, 4×, 5× or 8×.</li>
      <li>Player pays 1:1 and Banker 0.95:1; if the winning hand holds Lightning Cards, the win is multiplied by all their multipliers (multiplied together, up to 512×).</li>
      <li>Tie pays 5:1, multiplied by the Lightning Cards in both hands (up to 512×); on a Tie, Player and Banker bets are returned (the fee is not).</li>
      <li>The Tie bet is at most 5× your main bet.</li>${lim}</ul>`,
    holdem: `<h3>Casino Hold'em</h3><ul><li>You play against the dealer, not against the other players; everyone at the table shares the same cards. One deck, shuffled every round.</li>
      <li>Place an Ante (and the optional AA Bonus). You get two cards and see the flop. Then Call (2× the Ante) or Fold (you lose the Ante). No decision in time = Fold.</li>
      <li>The dealer qualifies with a pair of 4s or better. If not, the Ante pays by the table below and the Call is returned. If the dealer qualifies and you win, the Ante pays by the table and the Call 1:1; a tie returns both.</li>
      <li>Ante pays: royal flush 100:1, straight flush 20:1, four of a kind 10:1, full house 3:1, flush 2:1, straight or lower 1:1.</li>
      <li>AA Bonus (your two cards + the flop): royal flush 100:1, straight flush 50:1, four of a kind 40:1, full house 30:1, flush 20:1, a pair of aces up to a straight 7:1. Paid even if you fold.</li>${lim}</ul>`,
    wheel: `<h3>Vegas Wheel Live</h3><ul><li>Bet on where the wheel stops. A wheel of 54 segments: 1 (24 segments, pays 1:1), 3 (12, pays 3:1), 12 (3, pays 12:1), 25 (2, pays 25:1), 51 (1, pays 51:1), Chest Hunt (6) and Star Race (6).</li>
      <li><b>Lucky Slot</b>: when bets close, the slot above the wheel spins. If its two reels line up on a bet spot (1, 3, 12, Chest Hunt or Star Race) and a multiplier (2× to 25×), and the wheel then stops on that spot, the win is multiplied (a bonus round's result too).</li>
      <li><b>Chest Hunt</b>: six closed chests each hide a multiplier (3× to 100×). Pick one; you win your Chest Hunt bet times the multiplier in your chest.</li>
      <li><b>Star Race</b>: five stars race; the finishing places carry multipliers shown before the start (3× to 100×). Pick a star; you win your Star Race bet times the multiplier of the place your star finishes.</li>
      <li>No pick in time: a random one is made for you. Only players who bet on the bonus that came up take part in it.</li>${lim}</ul>`
  };
  return demo + (R[kind] || '');
}
