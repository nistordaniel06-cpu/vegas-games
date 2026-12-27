// Player-side translations. English labels are the reference; any missing key falls back to English.
// Covers the shell (tabs, side menu, account menu), the Wallet and the transfer deposit flow, deposit
// states, validations and notifications, and the language page. Stored keys (states, amounts in cents)
// never depend on the language; only what is shown does. Used by the browser and by the server (notes).
export const LANGS = [['en', 'English', 'en-GB'], ['ro', 'Română', 'ro-RO'], ['de', 'Deutsch', 'de-DE'], ['fr', 'Français', 'fr-FR'], ['it', 'Italiano', 'it-IT'], ['es', 'Español', 'es-ES']];
export const LANG_IDS = LANGS.map(l => l[0]);
export const localeOf = l => (LANGS.find(x => x[0] === l) || LANGS[0])[2];
export const pickLang = l => LANG_IDS.includes(l) ? l : 'en';

// key: [en, ro, de, fr, it, es]
const T = {
  // shell
  'nav.home': ['Home', 'Acasă', 'Start', 'Accueil', 'Home', 'Inicio'],
  'nav.slots': ['Slots', 'Sloturi', 'Slots', 'Machines', 'Slot', 'Tragaperras'],
  'nav.casino': ['Casino', 'Cazino', 'Casino', 'Casino', 'Casinò', 'Casino'],
  'nav.jackpots': ['Jackpots', 'Jackpoturi', 'Jackpots', 'Jackpots', 'Jackpot', 'Botes'],
  'nav.wheel': ['Wheel', 'Roata', 'Rad', 'Roue', 'Ruota', 'Rueda'],
  'nav.wheelLong': ['Champion Wheel', 'Champion Wheel', 'Champion Wheel', 'Champion Wheel', 'Champion Wheel', 'Champion Wheel'],
  'nav.missions': ['Slot Missions', 'Misiuni', 'Slot-Missionen', 'Missions', 'Missioni', 'Misiones'],
  'nav.vip': ['VIP Club', 'Club VIP', 'VIP-Club', 'Club VIP', 'Club VIP', 'Club VIP'],
  'nav.wallet': ['Wallet', 'Portofel', 'Wallet', 'Portefeuille', 'Portafoglio', 'Cartera'],
  'nav.account': ['My Account', 'Contul meu', 'Mein Konto', 'Mon compte', 'Il mio account', 'Mi cuenta'],
  'nav.menu': ['Menu', 'Meniu', 'Menü', 'Menu', 'Menu', 'Menú'],
  'nav.support': ['Live Support', 'Suport live', 'Live-Support', 'Assistance', 'Assistenza', 'Soporte'],
  'nav.rg': ['Responsible Gaming', 'Joc responsabil', 'Verantwortungsvolles Spielen', 'Jeu responsable', 'Gioco responsabile', 'Juego responsable'],
  'nav.logout': ['Log out', 'Deconectare', 'Abmelden', 'Déconnexion', 'Esci', 'Cerrar sesión'],
  'nav.signin': ['Sign In', 'Autentificare', 'Anmelden', 'Connexion', 'Accedi', 'Entrar'],
  'nav.register': ['Create Account', 'Creează cont', 'Konto erstellen', 'Créer un compte', 'Crea account', 'Crear cuenta'],
  'menu.favorites': ['Favorites', 'Favorite', 'Favoriten', 'Favoris', 'Preferiti', 'Favoritos'],
  'menu.history': ['Game history', 'Istoric joc', 'Spielverlauf', 'Historique de jeu', 'Cronologia di gioco', 'Historial de juego'],
  'menu.rg': ['Responsible play', 'Joc responsabil', 'Verantwortungsvolles Spielen', 'Jeu responsable', 'Gioco responsabile', 'Juego responsable'],
  'menu.profile': ['Profile & avatar', 'Profil și avatar', 'Profil & Avatar', 'Profil et avatar', 'Profilo e avatar', 'Perfil y avatar'],
  'menu.verification': ['Verification', 'Verificare', 'Verifizierung', 'Vérification', 'Verifica', 'Verificación'],
  'menu.security': ['Security & 2-step login', 'Securitate și autentificare în 2 pași', 'Sicherheit & 2-Schritt-Login', 'Sécurité et connexion en 2 étapes', 'Sicurezza e accesso in 2 passaggi', 'Seguridad e inicio en 2 pasos'],
  'menu.language': ['Language', 'Limbă', 'Sprache', 'Langue', 'Lingua', 'Idioma'],
  'menu.inbox': ['Inbox', 'Mesaje', 'Postfach', 'Messages', 'Messaggi', 'Buzón'],
  'menu.balance': ['Balance', 'Sold', 'Guthaben', 'Solde', 'Saldo', 'Saldo'],

  // language page
  'lang.title': ['Language', 'Limbă', 'Sprache', 'Langue', 'Lingua', 'Idioma'],
  'lang.intro': ['Choose the language for menus, the wallet and messages. Amounts stay in EUR.', 'Alege limba pentru meniuri, portofel și mesaje. Sumele rămân în EUR.', 'Wähle die Sprache für Menüs, Wallet und Nachrichten. Beträge bleiben in EUR.', 'Choisissez la langue des menus, du portefeuille et des messages. Les montants restent en EUR.', 'Scegli la lingua di menu, portafoglio e messaggi. Gli importi restano in EUR.', 'Elige el idioma de los menús, la cartera y los mensajes. Los importes siguen en EUR.'],
  'lang.saved': ['Language saved.', 'Limba a fost salvată.', 'Sprache gespeichert.', 'Langue enregistrée.', 'Lingua salvata.', 'Idioma guardado.'],
  'lang.partial': ['Game rules and some pages are still in English.', 'Regulile jocurilor și unele pagini sunt încă în engleză.', 'Spielregeln und einige Seiten sind noch auf Englisch.', 'Les règles des jeux et certaines pages sont encore en anglais.', 'Le regole dei giochi e alcune pagine sono ancora in inglese.', 'Las reglas de los juegos y algunas páginas siguen en inglés.'],

  // wallet
  'w.title': ['Wallet', 'Portofel', 'Wallet', 'Portefeuille', 'Portafoglio', 'Cartera'],
  'w.total': ['Total balance', 'Sold total', 'Gesamtguthaben', 'Solde total', 'Saldo totale', 'Saldo total'],
  'w.cash': ['Cash', 'Cash', 'Cash', 'Cash', 'Cash', 'Cash'],
  'w.bonus': ['Bonus', 'Bonus', 'Bonus', 'Bonus', 'Bonus', 'Bonus'],
  'w.bonusAfter': ['Bonus is used after cash.', 'Bonusul se folosește după cash.', 'Bonus wird nach Cash verwendet.', 'Le bonus est utilisé après le cash.', 'Il bonus si usa dopo il cash.', 'El bonus se usa después del cash.'],
  'w.freeSpins': ['You also have {n} free spins.', 'Mai ai și {n} rotiri gratuite.', 'Du hast außerdem {n} Freispiele.', 'Vous avez aussi {n} tours gratuits.', 'Hai anche {n} giri gratis.', 'También tienes {n} tiradas gratis.'],
  'w.add': ['Add EUR', 'Adaugă EUR', 'EUR hinzufügen', 'Ajouter des EUR', 'Aggiungi EUR', 'Añadir EUR'],
  'w.tabFree': ['Free play EUR', 'EUR gratuit de joc', 'Gratis-Spielgeld', 'EUR de jeu gratuits', 'EUR di gioco gratis', 'EUR de juego gratis'],
  'w.tabTransfer': ['Bank transfer', 'Transfer bancar', 'Überweisung', 'Virement', 'Bonifico', 'Transferencia'],
  'w.freeIntro': ['Free play money. Pick an amount.', 'Bani de joc gratuiți. Alege o sumă.', 'Kostenloses Spielgeld. Wähle einen Betrag.', 'Argent de jeu gratuit. Choisissez un montant.', 'Denaro di gioco gratuito. Scegli un importo.', 'Dinero de juego gratis. Elige un importe.'],
  'w.amount': ['Amount (€)', 'Sumă (€)', 'Betrag (€)', 'Montant (€)', 'Importo (€)', 'Importe (€)'],
  'w.upTo': ['Up to {max} at a time.', 'Până la {max} o dată.', 'Bis zu {max} pro Vorgang.', 'Jusqu’à {max} à la fois.', 'Fino a {max} alla volta.', 'Hasta {max} cada vez.'],
  'w.today': ['Today: {used} added', 'Azi: {used} adăugați', 'Heute: {used} hinzugefügt', 'Aujourd’hui : {used} ajoutés', 'Oggi: {used} aggiunti', 'Hoy: {used} añadidos'],
  'w.ofLimit': [' of your {lim} daily limit', ' din limita zilnică de {lim}', ' von deinem Tageslimit {lim}', ' sur votre limite quotidienne de {lim}', ' del tuo limite giornaliero di {lim}', ' de tu límite diario de {lim}'],
  'w.setLimits': ['Set limits', 'Setează limite', 'Limits festlegen', 'Définir des limites', 'Imposta limiti', 'Fijar límites'],
  'w.added': ['{amount} added.', '{amount} adăugați.', '{amount} hinzugefügt.', '{amount} ajoutés.', '{amount} aggiunti.', '{amount} añadidos.'],
  'w.recent': ['Recent activity', 'Activitate recentă', 'Letzte Aktivität', 'Activité récente', 'Attività recente', 'Actividad reciente'],
  'w.all': ['All', 'Tot', 'Alle', 'Tout', 'Tutto', 'Todo'],
  'w.noActivity': ['No activity yet.', 'Nicio activitate încă.', 'Noch keine Aktivität.', 'Aucune activité pour l’instant.', 'Ancora nessuna attività.', 'Aún no hay actividad.'],
  'w.playNotice': ['Play balances have no cash value. There are no deposits, payment methods or withdrawals in Vegas Games.', 'Soldurile de joc nu au valoare bănească. Vegas Games nu are depuneri, metode de plată sau retrageri.', 'Spielguthaben haben keinen Geldwert. Vegas Games bietet keine Einzahlungen, Zahlungsmethoden oder Auszahlungen.', 'Les soldes de jeu n’ont aucune valeur monétaire. Vegas Games ne propose ni dépôt, ni moyen de paiement, ni retrait.', 'I saldi di gioco non hanno valore in denaro. Vegas Games non prevede depositi, metodi di pagamento o prelievi.', 'Los saldos de juego no tienen valor monetario. Vegas Games no tiene depósitos, métodos de pago ni retiradas.'],
  'w.testNotice': ['TEST cashier: these payment details are not real. Do not send money.', 'Casierie de TEST: datele de plată nu sunt reale. Nu trimite bani.', 'TEST-Kasse: Diese Zahlungsdaten sind nicht echt. Kein Geld senden.', 'Caisse de TEST : ces coordonnées ne sont pas réelles. N’envoyez pas d’argent.', 'Cassa di TEST: questi dati di pagamento non sono reali. Non inviare denaro.', 'Caja de PRUEBA: estos datos de pago no son reales. No envíes dinero.'],
  'tx.credit': ['EUR added', 'EUR adăugați', 'EUR hinzugefügt', 'EUR ajoutés', 'EUR aggiunti', 'EUR añadidos'],
  'tx.deposit': ['Deposit by transfer', 'Depunere prin transfer', 'Einzahlung per Überweisung', 'Dépôt par virement', 'Deposito tramite bonifico', 'Depósito por transferencia'],
  'tx.when': ['When', 'Când', 'Wann', 'Quand', 'Quando', 'Cuándo'],
  'tx.type': ['Type', 'Tip', 'Art', 'Type', 'Tipo', 'Tipo'],

  // deposit by transfer
  'd.intro': ['Choose an amount, send the transfer with the reference below, then tell us you sent it. Your balance is updated once we confirm the payment.', 'Alege suma, trimite transferul cu referința de mai jos, apoi confirmă că l-ai trimis. Soldul se actualizează după ce confirmăm plata.', 'Wähle einen Betrag, überweise mit der Referenz unten und bestätige dann, dass du überwiesen hast. Dein Guthaben wird nach unserer Prüfung gutgeschrieben.', 'Choisissez un montant, faites le virement avec la référence ci-dessous, puis indiquez-nous qu’il est envoyé. Votre solde est mis à jour après notre confirmation.', 'Scegli l’importo, invia il bonifico con il riferimento qui sotto, poi conferma di averlo inviato. Il saldo si aggiorna dopo la nostra verifica.', 'Elige un importe, envía la transferencia con la referencia de abajo y avísanos de que la enviaste. Tu saldo se actualiza cuando confirmemos el pago.'],
  'd.method': ['Payment method', 'Metodă de plată', 'Zahlungsmethode', 'Moyen de paiement', 'Metodo di pagamento', 'Método de pago'],
  'd.m.bank': ['Bank transfer (IBAN)', 'Transfer bancar (IBAN)', 'Banküberweisung (IBAN)', 'Virement bancaire (IBAN)', 'Bonifico bancario (IBAN)', 'Transferencia bancaria (IBAN)'],
  'd.m.revolut': ['Revolut', 'Revolut', 'Revolut', 'Revolut', 'Revolut', 'Revolut'],
  'd.create': ['Create deposit request', 'Creează cererea de depunere', 'Einzahlungsanfrage erstellen', 'Créer la demande de dépôt', 'Crea la richiesta di deposito', 'Crear solicitud de depósito'],
  'd.limits': ['From {min} to {max} per request.', 'Între {min} și {max} pe cerere.', 'Von {min} bis {max} pro Anfrage.', 'De {min} à {max} par demande.', 'Da {min} a {max} per richiesta.', 'De {min} a {max} por solicitud.'],
  'd.request': ['Deposit request', 'Cerere de depunere', 'Einzahlungsanfrage', 'Demande de dépôt', 'Richiesta di deposito', 'Solicitud de depósito'],
  'd.reference': ['Reference', 'Referință', 'Referenz', 'Référence', 'Riferimento', 'Referencia'],
  'd.refHint': ['Write this reference in the payment description.', 'Scrie această referință în descrierea plății.', 'Gib diese Referenz im Verwendungszweck an.', 'Indiquez cette référence dans le libellé du paiement.', 'Scrivi questo riferimento nella causale del pagamento.', 'Escribe esta referencia en el concepto del pago.'],
  'd.beneficiary': ['Beneficiary', 'Beneficiar', 'Empfänger', 'Bénéficiaire', 'Beneficiario', 'Beneficiario'],
  'd.iban': ['IBAN', 'IBAN', 'IBAN', 'IBAN', 'IBAN', 'IBAN'],
  'd.bic': ['BIC / SWIFT', 'BIC / SWIFT', 'BIC / SWIFT', 'BIC / SWIFT', 'BIC / SWIFT', 'BIC / SWIFT'],
  'd.bank': ['Bank', 'Bancă', 'Bank', 'Banque', 'Banca', 'Banco'],
  'd.payLink': ['Pay with Revolut', 'Plătește cu Revolut', 'Mit Revolut bezahlen', 'Payer avec Revolut', 'Paga con Revolut', 'Pagar con Revolut'],
  'd.copy': ['Copy', 'Copiază', 'Kopieren', 'Copier', 'Copia', 'Copiar'],
  'd.copied': ['Copied.', 'Copiat.', 'Kopiert.', 'Copié.', 'Copiato.', 'Copiado.'],
  'd.sent': ['I have sent the money', 'Am trimis banii', 'Ich habe das Geld gesendet', 'J’ai envoyé l’argent', 'Ho inviato il denaro', 'He enviado el dinero'],
  'd.sentConfirm': ['Confirm that you sent {amount} with reference {ref}. We will check the payment and update your balance.', 'Confirmă că ai trimis {amount} cu referința {ref}. Verificăm plata și actualizăm soldul.', 'Bestätige, dass du {amount} mit der Referenz {ref} gesendet hast. Wir prüfen die Zahlung und aktualisieren dein Guthaben.', 'Confirmez avoir envoyé {amount} avec la référence {ref}. Nous vérifions le paiement puis mettons à jour votre solde.', 'Conferma di aver inviato {amount} con riferimento {ref}. Verificheremo il pagamento e aggiorneremo il saldo.', 'Confirma que enviaste {amount} con la referencia {ref}. Comprobaremos el pago y actualizaremos tu saldo.'],
  'd.sentNote': ['Note for our team (optional)', 'Notă pentru echipă (opțional)', 'Hinweis für unser Team (optional)', 'Note pour notre équipe (facultatif)', 'Nota per il team (facoltativa)', 'Nota para el equipo (opcional)'],
  'd.reply': ['Your answer', 'Răspunsul tău', 'Deine Antwort', 'Votre réponse', 'La tua risposta', 'Tu respuesta'],
  'd.sendReply': ['Send answer', 'Trimite răspunsul', 'Antwort senden', 'Envoyer la réponse', 'Invia risposta', 'Enviar respuesta'],
  'd.cancel': ['Cancel request', 'Anulează cererea', 'Anfrage abbrechen', 'Annuler la demande', 'Annulla richiesta', 'Cancelar solicitud'],
  'd.cancelConfirm': ['Cancel this request? Only do this if you did not send the money.', 'Anulezi cererea? Fă asta doar dacă nu ai trimis banii.', 'Anfrage abbrechen? Nur wenn du kein Geld gesendet hast.', 'Annuler cette demande ? Seulement si vous n’avez pas envoyé l’argent.', 'Annullare la richiesta? Solo se non hai inviato il denaro.', '¿Cancelar la solicitud? Solo si no enviaste el dinero.'],
  'd.confirm': ['Confirm', 'Confirmă', 'Bestätigen', 'Confirmer', 'Conferma', 'Confirmar'],
  'd.keep': ['Keep', 'Păstrează', 'Behalten', 'Garder', 'Mantieni', 'Mantener'],
  'd.question': ['Our question', 'Întrebarea noastră', 'Unsere Frage', 'Notre question', 'La nostra domanda', 'Nuestra pregunta'],
  'd.reason': ['Reason', 'Motiv', 'Grund', 'Motif', 'Motivo', 'Motivo'],
  'd.created': ['Created', 'Creată', 'Erstellt', 'Créée', 'Creata', 'Creada'],
  'd.history': ['History', 'Istoric', 'Verlauf', 'Historique', 'Cronologia', 'Historial'],
  'd.myRequests': ['My deposit requests', 'Cererile mele de depunere', 'Meine Einzahlungsanfragen', 'Mes demandes de dépôt', 'Le mie richieste di deposito', 'Mis solicitudes de depósito'],
  'd.none': ['No deposit requests yet.', 'Nicio cerere de depunere încă.', 'Noch keine Einzahlungsanfragen.', 'Aucune demande de dépôt pour l’instant.', 'Ancora nessuna richiesta di deposito.', 'Aún no hay solicitudes de depósito.'],
  'd.terms': ['Terms saved with this request', 'Condiții salvate la creare', 'Mit der Anfrage gespeicherte Bedingungen', 'Conditions enregistrées avec la demande', 'Condizioni salvate con la richiesta', 'Condiciones guardadas con la solicitud'],
  'd.creditOnce': ['Your Cash balance is credited once, when we approve the request.', 'Soldul Cash se creditează o singură dată, la aprobarea cererii.', 'Dein Cash-Guthaben wird einmal gutgeschrieben, wenn wir die Anfrage genehmigen.', 'Votre solde Cash est crédité une seule fois, à l’approbation.', 'Il saldo Cash viene accreditato una sola volta, all’approvazione.', 'Tu saldo Cash se abona una sola vez, al aprobar la solicitud.'],
  'd.refresh': ['Refresh', 'Reîmprospătează', 'Aktualisieren', 'Actualiser', 'Aggiorna', 'Actualizar'],
  'd.offline': ['No connection. Nothing was changed; try again when you are online.', 'Fără conexiune. Nu s-a schimbat nimic; încearcă din nou când ai internet.', 'Keine Verbindung. Nichts wurde geändert; versuche es erneut, wenn du online bist.', 'Pas de connexion. Rien n’a changé ; réessayez une fois en ligne.', 'Nessuna connessione. Nulla è cambiato; riprova quando sei online.', 'Sin conexión. No se cambió nada; inténtalo de nuevo cuando tengas conexión.'],
  'd.signin': ['Sign in to deposit by transfer.', 'Autentifică-te pentru depunere prin transfer.', 'Melde dich an, um per Überweisung einzuzahlen.', 'Connectez-vous pour déposer par virement.', 'Accedi per depositare tramite bonifico.', 'Inicia sesión para depositar por transferencia.'],

  // states
  's.awaiting': ['Awaiting transfer', 'Așteaptă transferul', 'Wartet auf Überweisung', 'En attente du virement', 'In attesa del bonifico', 'Esperando la transferencia'],
  's.review': ['In review', 'În verificare', 'In Prüfung', 'En vérification', 'In verifica', 'En revisión'],
  's.clarify': ['Needs clarification', 'Necesită clarificări', 'Rückfrage', 'Précisions demandées', 'Chiarimenti richiesti', 'Requiere aclaración'],
  's.approved': ['Approved', 'Aprobată', 'Genehmigt', 'Approuvée', 'Approvata', 'Aprobada'],
  's.rejected': ['Rejected', 'Respinsă', 'Abgelehnt', 'Refusée', 'Respinta', 'Rechazada'],
  's.cancelled': ['Cancelled', 'Anulată', 'Abgebrochen', 'Annulée', 'Annullata', 'Cancelada'],
  'h.created': ['Request created', 'Cerere creată', 'Anfrage erstellt', 'Demande créée', 'Richiesta creata', 'Solicitud creada'],
  'h.sent': ['You said the money was sent', 'Ai declarat transferul', 'Überweisung gemeldet', 'Virement déclaré', 'Bonifico dichiarato', 'Transferencia declarada'],
  'h.reply': ['You answered', 'Ai răspuns', 'Du hast geantwortet', 'Vous avez répondu', 'Hai risposto', 'Respondiste'],
  'h.cancelled': ['You cancelled', 'Ai anulat', 'Von dir abgebrochen', 'Annulée par vous', 'Annullata da te', 'Cancelada por ti'],
  'h.approved': ['Payment confirmed, Cash credited', 'Plată confirmată, Cash creditat', 'Zahlung bestätigt, Cash gutgeschrieben', 'Paiement confirmé, Cash crédité', 'Pagamento confermato, Cash accreditato', 'Pago confirmado, Cash abonado'],
  'h.clarify': ['We asked a question', 'Am cerut clarificări', 'Wir haben nachgefragt', 'Nous avons posé une question', 'Abbiamo chiesto chiarimenti', 'Te hicimos una pregunta'],
  'h.rejected': ['Rejected', 'Respinsă', 'Abgelehnt', 'Refusée', 'Respinta', 'Rechazada'],

  // validations (server codes)
  'e.dob': ['Add your date of birth first.', 'Adaugă mai întâi data nașterii.', 'Füge zuerst dein Geburtsdatum hinzu.', 'Ajoutez d’abord votre date de naissance.', 'Aggiungi prima la tua data di nascita.', 'Añade primero tu fecha de nacimiento.'],
  'e.kyc': ['Withdrawals over {over} in 30 days need a verified account.', 'Retragerile de peste {over} în 30 de zile cer un cont verificat.', 'Auszahlungen über {over} in 30 Tagen erfordern ein verifiziertes Konto.', 'Les retraits de plus de {over} en 30 jours exigent un compte vérifié.', 'I prelievi oltre {over} in 30 giorni richiedono un conto verificato.', 'Los retiros de más de {over} en 30 días requieren una cuenta verificada.'],
  'e.kycGo': ['Verify now', 'Verifică acum', 'Jetzt verifizieren', 'Vérifier maintenant', 'Verifica ora', 'Verificar ahora'],
  'e.need2': ['Type the code from your phone.', 'Scrie codul din telefon.', 'Gib den Code von deinem Handy ein.', 'Saisissez le code de votre téléphone.', 'Scrivi il codice del telefono.', 'Escribe el código de tu teléfono.'],
  'e.bad2': ['Wrong code. Use the newest one from your phone.', 'Cod greșit. Folosește-l pe cel mai nou din telefon.', 'Falscher Code. Nimm den neuesten.', 'Code incorrect. Utilisez le plus récent.', 'Codice errato. Usa il più recente.', 'Código incorrecto. Usa el más reciente.'],
  'e.locked': ['Too many wrong codes. Try again in {m} minutes.', 'Prea multe coduri greșite. Încearcă din nou peste {m} minute.', 'Zu viele falsche Codes. Versuche es in {m} Minuten erneut.', 'Trop de codes incorrects. Réessayez dans {m} minutes.', 'Troppi codici errati. Riprova tra {m} minuti.', 'Demasiados códigos incorrectos. Inténtalo en {m} minutos.'],
  'e.dep_off': ['Deposits by transfer are not available right now.', 'Depunerile prin transfer nu sunt disponibile acum.', 'Einzahlungen per Überweisung sind gerade nicht verfügbar.', 'Les dépôts par virement ne sont pas disponibles pour le moment.', 'I depositi tramite bonifico non sono disponibili ora.', 'Los depósitos por transferencia no están disponibles ahora.'],
  'e.no_method': ['This payment method is not set up yet. Missing: {missing}.', 'Metoda de plată nu este configurată încă. Lipsește: {missing}.', 'Diese Zahlungsmethode ist noch nicht eingerichtet. Es fehlt: {missing}.', 'Ce moyen de paiement n’est pas encore configuré. Manque : {missing}.', 'Questo metodo di pagamento non è ancora configurato. Manca: {missing}.', 'Este método de pago aún no está configurado. Falta: {missing}.'],
  'e.bad_amount': ['Enter an amount in euros, for example 10 or 10.50.', 'Introdu o sumă în euro, de exemplu 10 sau 10,50.', 'Gib einen Betrag in Euro ein, z. B. 10 oder 10,50.', 'Saisissez un montant en euros, par exemple 10 ou 10,50.', 'Inserisci un importo in euro, ad esempio 10 o 10,50.', 'Introduce un importe en euros, por ejemplo 10 o 10,50.'],
  'e.below_min': ['The minimum is {min}.', 'Minimul este {min}.', 'Das Minimum ist {min}.', 'Le minimum est de {min}.', 'Il minimo è {min}.', 'El mínimo es {min}.'],
  'e.above_max': ['The maximum is {max} per request.', 'Maximul este {max} pe cerere.', 'Das Maximum ist {max} pro Anfrage.', 'Le maximum est de {max} par demande.', 'Il massimo è {max} per richiesta.', 'El máximo es {max} por solicitud.'],
  'e.limit': ['This would go over your {period} limit of {lim}.', 'Ai depăși limita {period} de {lim}.', 'Das würde dein {period} Limit von {lim} überschreiten.', 'Cela dépasserait votre limite {period} de {lim}.', 'Supereresti il limite {period} di {lim}.', 'Superarías tu límite {period} de {lim}.'],
  'e.blocked': ['Your account is blocked.', 'Contul tău este blocat.', 'Dein Konto ist gesperrt.', 'Votre compte est bloqué.', 'Il tuo account è bloccato.', 'Tu cuenta está bloqueada.'],
  'e.not_found': ['Request not found.', 'Cererea nu a fost găsită.', 'Anfrage nicht gefunden.', 'Demande introuvable.', 'Richiesta non trovata.', 'Solicitud no encontrada.'],
  'e.state': ['This request is already {state}.', 'Cererea este deja: {state}.', 'Diese Anfrage ist bereits: {state}.', 'Cette demande est déjà : {state}.', 'Questa richiesta è già: {state}.', 'Esta solicitud ya está: {state}.'],
  'e.note_long': ['The note is too long (max 300 characters).', 'Nota este prea lungă (max. 300 de caractere).', 'Der Hinweis ist zu lang (max. 300 Zeichen).', 'La note est trop longue (300 caractères max.).', 'La nota è troppo lunga (max 300 caratteri).', 'La nota es demasiado larga (máx. 300 caracteres).'],
  'e.reply_needed': ['Write your answer to our question.', 'Scrie răspunsul la întrebarea noastră.', 'Schreib deine Antwort auf unsere Frage.', 'Écrivez votre réponse à notre question.', 'Scrivi la risposta alla nostra domanda.', 'Escribe tu respuesta a nuestra pregunta.'],
  'p.daily': ['daily', 'zilnică', 'tägliches', 'quotidienne', 'giornaliero', 'diario'],
  'p.weekly': ['weekly', 'săptămânală', 'wöchentliches', 'hebdomadaire', 'settimanale', 'semanal'],
  'p.monthly': ['monthly', 'lunară', 'monatliches', 'mensuelle', 'mensile', 'mensual'],
  'miss.beneficiary': ['beneficiary name', 'numele beneficiarului', 'Name des Empfängers', 'nom du bénéficiaire', 'nome del beneficiario', 'nombre del beneficiario'],
  'miss.iban': ['IBAN', 'IBAN', 'IBAN', 'IBAN', 'IBAN', 'IBAN'],
  'miss.link': ['Revolut link', 'linkul Revolut', 'Revolut-Link', 'lien Revolut', 'link Revolut', 'enlace de Revolut'],

  // cashier v2: tabs, balances, withdrawals, my requests
  'c.title': ['Cashier', 'Casierie', 'Kasse', 'Caisse', 'Cassa', 'Caja'],
  'c.available': ['Cash available', 'Cash disponibil', 'Verfügbares Cash', 'Cash disponible', 'Cash disponibile', 'Cash disponible'],
  'c.availableSub': ['withdrawable', 'retragibil', 'auszahlbar', 'retirable', 'prelevabile', 'retirable'],
  'c.reserved': ['Reserved for withdrawals', 'Rezervat pentru retrageri', 'Für Auszahlungen reserviert', 'Réservé aux retraits', 'Riservato ai prelievi', 'Reservado para retiradas'],
  'c.play': ['Play money (not withdrawable)', 'Bani de joc (nu se retrag)', 'Spielgeld (nicht auszahlbar)', 'Argent de jeu (non retirable)', 'Denaro di gioco (non prelevabile)', 'Dinero de juego (no retirable)'],
  'c.playHint': ['Free top-ups, signup gifts, rewards and older balances can be played but not withdrawn.', 'Alimentările gratuite, cadourile la înscriere, recompensele și soldurile vechi se pot juca, dar nu se pot retrage.', 'Gratis-Aufladungen, Willkommensgeschenke, Belohnungen und alte Guthaben können gespielt, aber nicht ausgezahlt werden.', 'Les recharges gratuites, cadeaux d’inscription, récompenses et anciens soldes se jouent mais ne se retirent pas.', 'Ricariche gratuite, regali di benvenuto, premi e saldi precedenti si giocano ma non si prelevano.', 'Las recargas gratis, regalos de registro, premios y saldos antiguos se juegan pero no se retiran.'],
  'c.tabDeposit': ['Deposit', 'Depune', 'Einzahlen', 'Déposer', 'Deposita', 'Depositar'],
  'c.tabWithdraw': ['Withdraw', 'Retrage', 'Auszahlen', 'Retirer', 'Preleva', 'Retirar'],
  'c.tabMine': ['My requests', 'Cererile mele', 'Meine Anfragen', 'Mes demandes', 'Le mie richieste', 'Mis solicitudes'],
  'c.fAll': ['All', 'Toate', 'Alle', 'Toutes', 'Tutte', 'Todas'],
  'c.fDep': ['Deposits', 'Depuneri', 'Einzahlungen', 'Dépôts', 'Depositi', 'Depósitos'],
  'c.fWd': ['Withdrawals', 'Retrageri', 'Auszahlungen', 'Retraits', 'Prelievi', 'Retiradas'],
  'c.package': ['Choose a package', 'Alege pachetul', 'Paket wählen', 'Choisissez un montant', 'Scegli il pacchetto', 'Elige el paquete'],
  'c.howPay': ['How do you pay?', 'Cum plătești?', 'Wie zahlst du?', 'Comment payez-vous ?', 'Come paghi?', '¿Cómo pagas?'],
  'c.mLink': ['Pay by link', 'Plătește prin link', 'Per Link zahlen', 'Payer par lien', 'Paga con link', 'Pagar con enlace'],
  'c.mBank': ['Bank transfer', 'Transfer bancar', 'Banküberweisung', 'Virement bancaire', 'Bonifico bancario', 'Transferencia bancaria'],
  'c.mBankSub': ['IBAN + reference', 'IBAN + referință', 'IBAN + Referenz', 'IBAN + référence', 'IBAN + riferimento', 'IBAN + referencia'],
  'c.youPay': ['You pay', 'Plătești', 'Du zahlst', 'Vous payez', 'Paghi', 'Pagas'],
  'c.youGet': ['Added to Cash after confirmation', 'Intră în Cash după confirmare', 'Nach Bestätigung im Cash', 'Ajouté au Cash après confirmation', 'Accreditato in Cash dopo la conferma', 'Se abona al Cash tras la confirmación'],
  'c.createDep': ['Create deposit request', 'Creează cerere de depunere', 'Einzahlungsanfrage erstellen', 'Créer la demande de dépôt', 'Crea richiesta di deposito', 'Crear solicitud de depósito'],
  'c.balanceAfter': ['Your balance is updated after the administrator confirms the payment.', 'Soldul se actualizează după confirmarea încasării de către administrator.', 'Dein Guthaben wird aktualisiert, nachdem der Administrator den Zahlungseingang bestätigt hat.', 'Votre solde est mis à jour après la confirmation du paiement par l’administrateur.', 'Il saldo si aggiorna dopo che l’amministratore conferma l’incasso.', 'Tu saldo se actualiza cuando el administrador confirma el cobro.'],
  'c.sentPay': ['I have sent the payment', 'Am trimis plata', 'Ich habe die Zahlung gesendet', 'J’ai envoyé le paiement', 'Ho inviato il pagamento', 'He enviado el pago'],
  'c.copyRef': ['Copy reference', 'Copiază referința', 'Referenz kopieren', 'Copier la référence', 'Copia riferimento', 'Copiar referencia'],
  'c.exact': ['Exact amount', 'Suma exactă', 'Genauer Betrag', 'Montant exact', 'Importo esatto', 'Importe exacto'],
  'c.payoutAcc': ['Your account for withdrawals', 'Contul tău pentru retrageri', 'Dein Auszahlungskonto', 'Votre compte pour les retraits', 'Il tuo conto per i prelievi', 'Tu cuenta para retiradas'],
  'c.change': ['Change', 'Schimbă', 'Ändern', 'Modifier', 'Modifica', 'Cambiar'],
  'c.setPayout': ['Add your account', 'Adaugă contul', 'Konto hinzufügen', 'Ajouter votre compte', 'Aggiungi il conto', 'Añadir tu cuenta'],
  'c.holder': ['Account holder', 'Titularul contului', 'Kontoinhaber', 'Titulaire du compte', 'Intestatario del conto', 'Titular de la cuenta'],
  'c.payoutNote': ['A change applies to new requests; requests already made keep their account.', 'O schimbare se aplică cererilor noi; cererile deja făcute își păstrează contul.', 'Eine Änderung gilt für neue Anfragen; bestehende behalten ihr Konto.', 'Une modification s’applique aux nouvelles demandes ; les demandes existantes gardent leur compte.', 'Una modifica vale per le nuove richieste; quelle già fatte mantengono il loro conto.', 'Un cambio se aplica a las nuevas solicitudes; las ya hechas conservan su cuenta.'],
  'c.savePayout': ['Save account', 'Salvează contul', 'Konto speichern', 'Enregistrer le compte', 'Salva conto', 'Guardar cuenta'],
  'c.eligible': ['You can withdraw', 'Poți retrage', 'Du kannst auszahlen', 'Vous pouvez retirer', 'Puoi prelevare', 'Puedes retirar'],
  'c.wdAmount': ['Amount to withdraw (€)', 'Suma de retras (€)', 'Auszahlungsbetrag (€)', 'Montant à retirer (€)', 'Importo da prelevare (€)', 'Importe a retirar (€)'],
  'c.fee': ['Fee', 'Comision', 'Gebühr', 'Frais', 'Commissione', 'Comisión'],
  'c.net': ['You receive', 'Primești', 'Du erhältst', 'Vous recevez', 'Ricevi', 'Recibes'],
  'c.minWd': ['Minimum {min}.', 'Minim {min}.', 'Mindestens {min}.', 'Minimum {min}.', 'Minimo {min}.', 'Mínimo {min}.'],
  'c.requestWd': ['Request withdrawal', 'Cere retragerea', 'Auszahlung anfordern', 'Demander le retrait', 'Richiedi il prelievo', 'Solicitar retirada'],
  'c.wdConfirm': ['Withdraw {amount} to {iban}? The amount is reserved now and can no longer be played. You receive {net}.', 'Retragi {amount} în {iban}? Suma se rezervă acum și nu mai poate fi jucată. Primești {net}.', '{amount} auf {iban} auszahlen? Der Betrag wird jetzt reserviert und kann nicht mehr gespielt werden. Du erhältst {net}.', 'Retirer {amount} vers {iban} ? Le montant est réservé maintenant et ne peut plus être joué. Vous recevez {net}.', 'Prelevare {amount} su {iban}? L’importo viene riservato ora e non si può più giocare. Ricevi {net}.', '¿Retirar {amount} a {iban}? El importe se reserva ahora y ya no se puede jugar. Recibes {net}.'],
  'c.nothing': ['Nothing to withdraw yet', 'Nimic de retras încă', 'Noch nichts auszuzahlen', 'Rien à retirer pour l’instant', 'Ancora niente da prelevare', 'Aún no hay nada que retirar'],
  'c.nothingSub': ['Only Cash from approved deposits and what it wins can be withdrawn. Bonus and play money can’t.', 'Se poate retrage doar Cash-ul din depuneri aprobate și ce câștigi cu el. Bonusul și banii de joc nu se retrag.', 'Auszahlbar ist nur Cash aus genehmigten Einzahlungen und dessen Gewinne. Bonus und Spielgeld nicht.', 'Seul le Cash issu de dépôts approuvés et ses gains peut être retiré. Bonus et argent de jeu non.', 'Si preleva solo il Cash da depositi approvati e le sue vincite. Bonus e denaro di gioco no.', 'Solo se retira el Cash de depósitos aprobados y lo que gana. El bonus y el dinero de juego no.'],
  'c.deposit': ['Deposit', 'Depunere', 'Einzahlung', 'Dépôt', 'Deposito', 'Depósito'],
  'c.withdrawal': ['Withdrawal', 'Retragere', 'Auszahlung', 'Retrait', 'Prelievo', 'Retirada'],
  'c.pendingTx': ['Pending', 'În așteptare', 'Ausstehend', 'En attente', 'In attesa', 'Pendiente'],
  'c.doneTx': ['Completed', 'Finalizat', 'Abgeschlossen', 'Terminé', 'Completato', 'Completado'],
  'c.none': ['No requests yet.', 'Nicio cerere încă.', 'Noch keine Anfragen.', 'Aucune demande pour l’instant.', 'Ancora nessuna richiesta.', 'Aún no hay solicitudes.'],
  'c.demoNote': ['Play uses virtual funds in this browser. Sign in to deposit or withdraw.', 'Jocul folosește fonduri virtuale în acest browser. Autentifică-te pentru depuneri sau retrageri.', 'Das Spiel nutzt virtuelles Guthaben in diesem Browser. Melde dich an, um ein- oder auszuzahlen.', 'Le jeu utilise des fonds virtuels dans ce navigateur. Connectez-vous pour déposer ou retirer.', 'Il gioco usa fondi virtuali in questo browser. Accedi per depositare o prelevare.', 'El juego usa fondos virtuales en este navegador. Inicia sesión para depositar o retirar.'],
  'c.net2': ['net', 'net', 'netto', 'net', 'netto', 'neto'],
  's.pending': ['Awaiting approval', 'În așteptarea aprobării', 'Wartet auf Genehmigung', 'En attente d’approbation', 'In attesa di approvazione', 'Pendiente de aprobación'],
  's.approvedWd': ['Approved · to be paid', 'Aprobată · de plătit', 'Genehmigt · wird bezahlt', 'Approuvée · à payer', 'Approvata · da pagare', 'Aprobada · por pagar'],
  's.paid': ['Paid', 'Plătită', 'Bezahlt', 'Payée', 'Pagata', 'Pagada'],
  'h.pending': ['Withdrawal requested, amount reserved', 'Retragere cerută, suma rezervată', 'Auszahlung angefordert, Betrag reserviert', 'Retrait demandé, montant réservé', 'Prelievo richiesto, importo riservato', 'Retirada solicitada, importe reservado'],
  'h.approvedWd': ['Approved, transfer to be made', 'Aprobată, urmează transferul', 'Genehmigt, Überweisung folgt', 'Approuvée, virement à venir', 'Approvata, bonifico in arrivo', 'Aprobada, transferencia pendiente'],
  'h.paid': ['Paid to your account', 'Plătită în contul tău', 'Auf dein Konto bezahlt', 'Payée sur votre compte', 'Pagata sul tuo conto', 'Pagada en tu cuenta'],
  'h.rejectedWd': ['Rejected, amount back in Cash', 'Respinsă, suma revine în Cash', 'Abgelehnt, Betrag zurück im Cash', 'Refusée, montant rendu au Cash', 'Respinta, importo restituito al Cash', 'Rechazada, importe devuelto al Cash'],
  'e.not_package': ['Choose one of the packages: {list}.', 'Alege unul dintre pachete: {list}.', 'Wähle eines der Pakete: {list}.', 'Choisissez l’un des montants : {list}.', 'Scegli uno dei pacchetti: {list}.', 'Elige uno de los paquetes: {list}.'],
  'e.payout_wait': ['Your account for withdrawals was changed a short time ago. Withdrawals open again 24 hours after the change.', 'Contul tău pentru retrageri a fost schimbat de curând. Retragerile se deschid din nou la 24 de ore de la schimbare.', 'Dein Auszahlungskonto wurde vor Kurzem geändert. Auszahlungen sind 24 Stunden nach der Änderung wieder möglich.', 'Votre compte pour les retraits a été modifié récemment. Les retraits rouvrent 24 heures après la modification.', 'Il conto per i prelievi è stato cambiato da poco. I prelievi riaprono 24 ore dopo la modifica.', 'Tu cuenta para retiradas se cambió hace poco. Las retiradas se abren de nuevo 24 horas después del cambio.'],
  'e.wd_off': ['Withdrawals are not available right now.', 'Retragerile nu sunt disponibile acum.', 'Auszahlungen sind gerade nicht verfügbar.', 'Les retraits ne sont pas disponibles pour le moment.', 'I prelievi non sono disponibili ora.', 'Las retiradas no están disponibles ahora.'],
  'e.payout_missing': ['Add the account that should receive the money first.', 'Adaugă mai întâi contul în care primești banii.', 'Füge zuerst das Empfängerkonto hinzu.', 'Ajoutez d’abord le compte qui recevra l’argent.', 'Aggiungi prima il conto che riceverà il denaro.', 'Añade primero la cuenta que recibirá el dinero.'],
  'e.payout_holder': ['Enter the account holder’s full name.', 'Introdu numele complet al titularului.', 'Gib den vollständigen Namen des Kontoinhabers ein.', 'Saisissez le nom complet du titulaire.', 'Inserisci il nome completo dell’intestatario.', 'Introduce el nombre completo del titular.'],
  'e.payout_iban': ['This IBAN is not valid. Check it and try again.', 'IBAN-ul nu este valid. Verifică-l și încearcă din nou.', 'Diese IBAN ist ungültig. Bitte prüfen.', 'Cet IBAN n’est pas valide. Vérifiez-le.', 'Questo IBAN non è valido. Controllalo.', 'Este IBAN no es válido. Revísalo.'],
  'e.wd_min': ['The minimum withdrawal is {min}.', 'Retragerea minimă este {min}.', 'Die Mindestauszahlung beträgt {min}.', 'Le retrait minimum est de {min}.', 'Il prelievo minimo è {min}.', 'La retirada mínima es {min}.'],
  'e.insufficient': ['You can withdraw at most {elig}.', 'Poți retrage cel mult {elig}.', 'Du kannst höchstens {elig} auszahlen.', 'Vous pouvez retirer au plus {elig}.', 'Puoi prelevare al massimo {elig}.', 'Puedes retirar como máximo {elig}.'],
  'e.topup_gone': ['Adding EUR directly is no longer available. Create a deposit request.', 'Adăugarea directă de EUR nu mai este disponibilă. Creează o cerere de depunere.', 'Direktes Aufladen ist nicht mehr möglich. Erstelle eine Einzahlungsanfrage.', 'L’ajout direct d’EUR n’est plus disponible. Créez une demande de dépôt.', 'L’aggiunta diretta di EUR non è più disponibile. Crea una richiesta di deposito.', 'Ya no se pueden añadir EUR directamente. Crea una solicitud de depósito.'],
  'n.wd_approved': ['Withdrawal {ref} approved: {net} will be sent to {iban}.', 'Retragerea {ref} a fost aprobată: {net} vor fi trimiși în {iban}.', 'Auszahlung {ref} genehmigt: {net} werden an {iban} gesendet.', 'Retrait {ref} approuvé : {net} seront envoyés vers {iban}.', 'Prelievo {ref} approvato: {net} saranno inviati a {iban}.', 'Retirada {ref} aprobada: se enviarán {net} a {iban}.'],
  'n.wd_paid': ['Withdrawal {ref} paid: {net} sent to {iban}.', 'Retragerea {ref} a fost plătită: {net} trimiși în {iban}.', 'Auszahlung {ref} bezahlt: {net} an {iban} gesendet.', 'Retrait {ref} payé : {net} envoyés vers {iban}.', 'Prelievo {ref} pagato: {net} inviati a {iban}.', 'Retirada {ref} pagada: {net} enviados a {iban}.'],
  'n.wd_rejected': ['Withdrawal {ref} was rejected and {amount} is back in your Cash. Reason: {note}', 'Retragerea {ref} a fost respinsă, iar {amount} au revenit în Cash. Motiv: {note}', 'Auszahlung {ref} abgelehnt, {amount} sind zurück im Cash. Grund: {note}', 'Retrait {ref} refusé, {amount} sont revenus dans votre Cash. Motif : {note}', 'Prelievo {ref} respinto, {amount} sono tornati nel Cash. Motivo: {note}', 'Retirada {ref} rechazada, {amount} vuelven a tu Cash. Motivo: {note}'],
  'n.wdTitle_approved': ['Withdrawal approved', 'Retragere aprobată', 'Auszahlung genehmigt', 'Retrait approuvé', 'Prelievo approvato', 'Retirada aprobada'],
  'n.wdTitle_paid': ['Withdrawal paid', 'Retragere plătită', 'Auszahlung bezahlt', 'Retrait payé', 'Prelievo pagato', 'Retirada pagada'],
  'n.wdTitle_rejected': ['Withdrawal rejected', 'Retragere respinsă', 'Auszahlung abgelehnt', 'Retrait refusé', 'Prelievo respinto', 'Retirada rechazada'],

  // notifications (stored in the player's inbox in their language at the time of the decision)
  'n.approved': ['Deposit {ref} approved: {amount} added to your Cash.', 'Depunerea {ref} a fost aprobată: {amount} adăugați în Cash.', 'Einzahlung {ref} genehmigt: {amount} deinem Cash gutgeschrieben.', 'Dépôt {ref} approuvé : {amount} ajoutés à votre Cash.', 'Deposito {ref} approvato: {amount} aggiunti al tuo Cash.', 'Depósito {ref} aprobado: {amount} añadidos a tu Cash.'],
  'n.rejected': ['Deposit {ref} was rejected. Reason: {note}', 'Depunerea {ref} a fost respinsă. Motiv: {note}', 'Einzahlung {ref} wurde abgelehnt. Grund: {note}', 'Le dépôt {ref} a été refusé. Motif : {note}', 'Il deposito {ref} è stato respinto. Motivo: {note}', 'El depósito {ref} fue rechazado. Motivo: {note}'],
  'n.clarify': ['We need more details about deposit {ref}: {note}', 'Avem nevoie de detalii despre depunerea {ref}: {note}', 'Wir brauchen mehr Angaben zur Einzahlung {ref}: {note}', 'Nous avons besoin de précisions sur le dépôt {ref} : {note}', 'Ci servono dettagli sul deposito {ref}: {note}', 'Necesitamos más datos sobre el depósito {ref}: {note}'],
  'n.titleApproved': ['Deposit approved', 'Depunere aprobată', 'Einzahlung genehmigt', 'Dépôt approuvé', 'Deposito approvato', 'Depósito aprobado'],
  'n.titleRejected': ['Deposit rejected', 'Depunere respinsă', 'Einzahlung abgelehnt', 'Dépôt refusé', 'Deposito respinto', 'Depósito rechazado'],
  'n.titleClarify': ['Question about your deposit', 'Întrebare despre depunere', 'Frage zu deiner Einzahlung', 'Question sur votre dépôt', 'Domanda sul tuo deposito', 'Pregunta sobre tu depósito']
};
const IDX = Object.fromEntries(LANG_IDS.map((l, i) => [l, i]));

let cur = 'en';
export const setLang = l => { cur = pickLang(l); try { document.documentElement.lang = cur; } catch {} };
export const lang = () => cur;
// t(key, params, l): translated text with {name} filled in; English when a language has no text
export function t(key, p = {}, l = cur) {
  const row = T[key]; let s = row ? (row[IDX[pickLang(l)]] || row[0]) : key;
  return s.replace(/\{(\w+)\}/g, (_, k) => p[k] ?? '');
}
export const has = key => key in T;
// money and dates in the chosen language; the currency stays EUR
// (a formatter is slow to build, so one is kept per language and number of decimals)
const NF = new Map();
export const money = (v, l = cur, digits = 2) => { const k = l + '|' + digits; let f = NF.get(k); if (!f) NF.set(k, f = new Intl.NumberFormat(localeOf(l), { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits })); return f.format(Number(v) || 0); };
export const moneyCents = (c, l = cur) => money((Number(c) || 0) / 100, l);
export const dateTime = (t, l = cur) => new Date(t).toLocaleString(localeOf(l), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// parse "10", "10.5", "10,50" → cents; null when not a clean euro amount
export function toCents(v) {
  const s = String(v ?? '').trim().replace(/\s/g, '');
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(s)) return null;
  const [i, f = ''] = s.replace(',', '.').split('.');
  return Number(i) * 100 + Number((f + '00').slice(0, 2));
}
