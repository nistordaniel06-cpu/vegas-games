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
  'w.freeIntro': ['Free play money for this demo. Pick an amount.', 'Bani de joc gratuiți pentru acest demo. Alege o sumă.', 'Kostenloses Spielgeld für diese Demo. Wähle einen Betrag.', 'Argent de jeu gratuit pour cette démo. Choisissez un montant.', 'Denaro di gioco gratuito per questa demo. Scegli un importo.', 'Dinero de juego gratis para esta demo. Elige un importe.'],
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
export const money = (v, l = cur, digits = 2) => new Intl.NumberFormat(localeOf(l), { style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', minimumFractionDigits: digits, maximumFractionDigits: digits }).format(Number(v) || 0);
export const moneyCents = (c, l = cur) => money((Number(c) || 0) / 100, l);
export const dateTime = (t, l = cur) => new Date(t).toLocaleString(localeOf(l), { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
// parse "10", "10.5", "10,50" → cents; null when not a clean euro amount
export function toCents(v) {
  const s = String(v ?? '').trim().replace(/\s/g, '');
  if (!/^\d{1,7}([.,]\d{1,2})?$/.test(s)) return null;
  const [i, f = ''] = s.replace(',', '.').split('.');
  return Number(i) * 100 + Number((f + '00').slice(0, 2));
}
