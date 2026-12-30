# Passaggio di consegne del 30 dicembre 2026 — Mangayomi 139 ed estensioni

Questa è una guida per continuare il lavoro che Adam ha fermato alle 11:19 (ora italiana) del 30 dicembre 2026. Racconta cosa vede Adam, perché vuole ogni modifica e cosa è emerso finora. Il modo di realizzarla resta una tua scelta: i nomi come \`episodesAutoContinue\`, \`autoContinue\`, \`nextDelayMs\` e \`isInLibrary\` sono **proposte**, non API presenti nella versione pubblicata. Se ne scegli altri, basta documentare quelli che usi e allineare app ed estensioni.

Le righe del codice citate si riferiscono alla build 138. Quando un punto non è stato verificato sull'iPhone, è indicato.

## Indice

1. [Stato attuale](#stato-attuale)
2. [Preferenze di Adam](#preferenze-di-adam)
3. [Parte A — App Mangayomi 139](#parte-a--app-mangayomi-139)
4. [Parte B — Estensioni](#parte-b--estensioni)
5. [Lentezza di Asian — analisi da sottoporre ad Adam](#lentezza-di-asian--non-ancora-approvata-da-adam)

## Stato attuale

### Repository e versioni

| Cosa | Stato pubblicato |
|---|---|
| App | [adam72881/mangayomi-adam](https://github.com/adam72881/mangayomi-adam), branch [\`cursor/source-cancel-runtime-137-bb24\`](https://github.com/adam72881/mangayomi-adam/tree/cursor/source-cancel-runtime-137-bb24), commit [\`69c32aa4\`](https://github.com/adam72881/mangayomi-adam/commit/69c32aa40a238eec6084fea491915192c7b35056) = build **138** (\`0.9.98+138\`). [PR #7](https://github.com/adam72881/mangayomi-adam/pull/7) aperta. Il branch \`main\` dell'app è indietro rispetto a questo, quindi conviene partire dal branch della PR #7. |
| Distribuzione app | [adam72881/mangayomi-adam-releases](https://github.com/adam72881/mangayomi-adam-releases): ultima release [\`v0.9.98-138\`](https://github.com/adam72881/mangayomi-adam-releases/releases/tag/v0.9.98-138), con \`Mangayomi-0.9.98-138.ipa\`. In \`apps.json\` la prima voce è ancora la 138. |
| SimpCity | [\`src/simpcity.js\`](https://github.com/adam72881/mangayomi-anime-extensions/blob/main/src/simpcity.js) **1.5.5**, commit [\`c851b8f\`](https://github.com/adam72881/mangayomi-anime-extensions/commit/c851b8f). |
| Gofile | [\`src/gofile.js\`](https://github.com/adam72881/mangayomi-anime-extensions/blob/main/src/gofile.js) **2.8.4**, commit [\`43c2711\`](https://github.com/adam72881/mangayomi-anime-extensions/commit/43c2711). |
| Iwara | [\`src/iwara.js\`](https://github.com/adam72881/mangayomi-anime-extensions/blob/main/src/iwara.js) **1.1.4**, commit [\`338acea\`](https://github.com/adam72881/mangayomi-anime-extensions/commit/338acea9afc2de7177960e1bc5807d69dfac37fe). **Non è stata provata sull'iPhone.** |
| LiveCamRips | [\`src/livecamrips.js\`](https://github.com/adam72881/mangayomi-anime-extensions/blob/main/src/livecamrips.js) 1.4.1. |
| Asian | [\`src/asian.js\`](https://github.com/adam72881/mangayomi-anime-extensions/blob/main/src/asian.js) 1.9.0. |

Del lavoro sulla **139 non è stato caricato nulla su GitHub**: al momento della consegna tutti i branch dell'app erano fermi a commit precedenti e non esiste una release 139. Anche SimpCity su \`main\` è ancora la 1.5.5.

- **SimpCity 1.5.5** riconosce il captcha del forum anche dopo un redirect e apre l'avviso «Verifica richiesta dal sito», che porta direttamente alla pagina del captcha. Prima l'avviso apriva la pagina di accesso, dove Adam risultava già collegato. Come misura provvisoria, sul telefono l'apertura di una discussione legge al massimo 4 pagine (3 sulla TV) e lascia almeno 2 secondi tra le richieste al forum. Alla pubblicazione tutti i 174 test risultavano superati; non risulta una conferma dall'iPhone.
- **Gofile 2.8.4** corregge un caso a parte: un album Bunkr conteneva solo foto, e Gofile, non trovando video, pensava che Bunkr fosse bloccato e riprovava a lungo. Ora dice subito che l'album non contiene video. Non sembra un problema di connessione: \`bunkr.si\` rispondeva dal telefono dentro SimpCity.
- **SimpCity 1.5.4** aveva tolto dalla home la sezione «Da completare», perché occupava gran parte dello schermo. I progressi erano rimasti salvati. Adam non vuole rivedere quella sezione.

### Lavoro rimasto incompiuto

Il lavoro interrotto sulla 139 aveva iniziato a preparare modifiche per Cloudflare, Discussione, durata dei video, player, verifica, filtri, caricamento automatico e libreria. Erano modifiche non salvate in un commit e sono rimaste fuori da GitHub: la base disponibile è la 138.

Aveva eseguito prove intermedie, soltanto automatizzate:
- l'analisi statica e alcuni gruppi di test mirati erano passati durante il lavoro (per esempio 40 test su player e verifica, poi 45 test su elenchi, libreria e caricamento);
- nella suite completa, \`test/services/chapter_download_completion_test.dart\` falliva con «the cover was not replaced», anche ripetendo il test. Sembrava un test instabile già presente, ma non è stato dimostrato. Era comparso anche un errore di chiusura di QuickJS in \`extension_filter_payload_test\`, ed era sembrato bloccato un test di ripristino;
- nulla è stato provato su un iPhone o su un simulatore iOS, perché l'ambiente era Linux;
- se introduci un nuovo interceptor HTTP, nota che un tentativo precedente faceva fallire i test perché \`InterceptedClient.send\` esegue un cast a \`StreamedResponse\`: restituire il tipo di risposta coerente con quella ricevuta aveva risolto quel problema.

Per SimpCity esiste il branch [**\`bozza-simpcity-1.5.6\`**](https://github.com/adam72881/mangayomi-anime-extensions/tree/bozza-simpcity-1.5.6): è una **bozza incompleta e non verificata**, basata sulla 1.5.5. Contiene una prima versione della pulizia della Discussione, l'ordine dal più recente, un \`getEpisodes\` con cursore autonomo e un messaggio che indica quanti secondi aspettare prima di aggiornare. La versione del file non è ancora stata aumentata. La bozza **non distingue le discussioni salvate in libreria**, e il primo caricamento senza cursore rilegge la pagina 1 e le pagine più recenti. Se il forum risponde 404 o 422 segna quella pagina come letta. Puoi riusarla, modificarla o ripartire da zero.

### Pubblicazione futura

- Per l'app la versione prevista è \`0.9.98+139\`. Il workflow \`.github/workflows/ios-unsigned-ipa.yml\` costruisce l'IPA: parte anche con un push su \`cursor/source-cancel-runtime-137-bb24\` (salvo modifiche solo in \`docs/**\`) e si può avviare manualmente con l'opzione \`publish\`. La compilazione richiede circa 40–45 minuti, quindi conviene farne una sola alla fine, dopo aver controllato le modifiche.
- La release va pubblicata in \`adam72881/mangayomi-adam-releases\` come \`v0.9.98-N\`, con file \`Mangayomi-0.9.98-N.ipa\`, mettendo la nuova voce **per prima** in \`apps.json\`. È da lì che Adam aggiorna con SideInstaller. Mantieni lo stesso nome e lo stesso bundle id, così l'app si installa sopra quella esistente senza perdere i dati.
- Per le estensioni, le versioni si aggiornano sia nel file in \`src/\` sia in \`anime_index.json\`. Adam le aggiorna dalla schermata Estensioni. I file raw di GitHub possono restare in cache per circa 5 minuti.
- Il contratto tra app ed estensioni è descritto in \`docs/extension-hooks.md\` nel repository dell'app (la Discussione è nella sezione 16). Se cambi qualcosa, aggiornare anche quel documento aiuta a mantenere allineate le due parti.

## Preferenze di Adam

- Interfaccia e risposte in italiano.
- Cercare e correggere la causa del problema, senza mascherarla.
- Per ora compilare l'app soltanto per **iPhone**. Mangayomi è installato direttamente sull'iPhone.
- Niente Picture in Picture (PiP).
- Nessuna WebView visibile durante l'uso normale. L'unica eccezione è l'avviso con cui Adam completa personalmente una verifica chiesta dal sito.
- Barre compatte: le barre alte gli occupano troppo spazio.
- L'apertura degli album non deve diventare più lenta.
- Le estensioni devono continuare a funzionare sulle build precedenti dell'app, compresa la 138, e sulla TV (Tizen), anche quando la TV non offre le funzioni nuove.
- I contenuti e i filtri esistenti restano come sono: nuove limitazioni o nuovi filtri solo se Adam li chiede.

Adam preferisce sapere chiaramente cosa è stato provato davvero e cosa resta da provare sul suo telefono.

---

# Parte A — App Mangayomi 139

Una priorità naturale è Cloudflare insieme alla scheda Filtro, perché oggi impediscono di usare le estensioni.

## A1. Cloudflare: LiveCamRips e Iwara

### Cosa vede Adam
In LiveCamRips, scheda Popolare (\`https://livecamrips.to/models\`), compare:

\`\`\`text
LiveCamRips: il sito richiede una verifica nel browser. at requestError (<eval>:136:41) at request (<eval>:200:36)
\`\`\`

Anche Iwara, che legge i dati da \`api.iwara.tv\`, resta bloccato. La correzione inclusa nella 138 non ha risolto il problema sull'iPhone.

### Cosa è stato verificato
- Il sito mostra un normale controllo automatico di Cloudflare («Just a moment...», intestazione \`cf-mitigated: challenge\`, tipo \`managed\`). Non riguarda la verifica dell'età, che non c'entra con questo lavoro.
- Da un computer di prova, con lo stesso User-Agent iPhone usato dall'estensione, **curl** ha ricevuto la pagina vera (200), mentre **Node fetch** ha ricevuto 403 con la pagina di controllo. Il sito quindi distingue i client anche dal modo in cui stabiliscono la connessione TLS.
- Il percorso nella 138 è stato seguito leggendo il codice: LiveCamRips chiama \`this.client.get(url, headers, 15000, { retry: false })\`. In \`lib/eval/javascript/http.dart\` (\`_sendHttp\`, dalla riga 665) \`retry:false\` disattiva solo le ripetizioni dopo timeout, 429 o 5xx. \`lib/services/http/m_client.dart\` collega sempre \`ResolveCloudFlareChallenge\`, indipendentemente da \`hasCloudflare\` nell'indice. Il worker riceve la porta del risolutore da \`lib/services/isolate_service.dart\`.
- Il risolutore apre una \`HeadlessInAppWebView\` nascosta, aspetta fino a 15 secondi e salva cookie e User-Agent; la 138 consente un tentativo e una ripetizione. Se anche la ripetizione riceve il controllo, viene generato \`CloudflareChallengeException\` (\`m_client.dart\`, riga 578), che l'estensione trasforma nel messaggio visto da Adam. Estendere soltanto il timeout non risolverebbe il problema. Nell'estensione LiveCamRips non è stato trovato un difetto.
- I test della 138 coprivano solo singoli pezzi simulati e non eseguivano l'intero risolutore.

### Cause possibili, nessuna confermata sull'iPhone
1. **Cookie vecchio scambiato per una verifica riuscita (probabile).** \`hasClearanceCookie\` (\`m_client.dart\`, riga 966) basta che esista un qualsiasi \`cf_clearance\`. iOS conserva anche quelli vecchi o non più validi, quindi l'app può chiudere subito il controllo e riprovare con un cookie inutile.
2. **Un solo User-Agent per tutti i siti (probabile).** \`cookieJar.cloudflareUserAgent\` è globale. \`applyStoredRequestHeaders\` (\`m_client.dart\`, righe 323 e 444) lo usa per ogni sito che ha un cookie di verifica, anche se quel valore proviene da un altro sito.
3. **Differenza tra WebView e client HTTP (ipotesi).** Il client \`rhttp\` dell'app non si presenta come il browser di iOS. Cloudflare potrebbe rifiutare, se usato da \`rhttp\`, un cookie ottenuto dentro WKWebView.
4. **Tempo insufficiente (meno probabile per questo messaggio).** Il risolutore e la richiesta hanno entrambi circa 15 secondi; \`sendAllowingCloudflareSolve\` (\`http.dart\`, riga 608) aggiunge 20 secondi solo se il controllo risulta ancora attivo allo scadere del timeout.

### Risultato desiderato
Adam vuole che LiveCamRips, Iwara e le altre estensioni si aprano da sole, con una soluzione comune nell'app e senza mostrare il browser. Le idee emerse sono:
- considerare superato il controllo solo quando c'è un risultato nuovo e la pagina non è più quella di verifica, scartando prima un eventuale cookie vecchio;
- ricordare l'User-Agent separatamente per dominio, usando per la verifica quello nativo della WebView iOS e riusando lo stesso nella ripetizione;
- se il client HTTP continua a ricevere il controllo, leggere la risposta attraverso la stessa WebView nascosta e restituirla all'estensione come una normale risposta (stato, intestazioni, corpo). Per una pagina HTML serve il documento reale; per le API JSON, come \`api.iwara.tv\`, serve il JSON originale con il content-type corretto, conservando le intestazioni necessarie all'estensione (Iwara usa \`X-Version\`). Una pagina di controllo non dovrebbe mai arrivare all'estensione come se fosse un risultato valido;
- riutilizzare la WebView e ricordare per un po' quali host ne hanno bisogno, per non rallentare ogni richiesta; dare tempo sufficiente alla richiesta mentre il controllo è in corso;
- aggiungere a «Registro estensione» (\`lib/modules/browse/extension/extension_log_screen.dart\`) i passaggi del controllo: rilevamento, avvio, cookie vecchio o nuovo, User-Agent, esito della ripetizione, percorso alternativo e motivo dell'errore, **senza registrare i valori dei cookie**. Oggi quel registro mostra solo righe HTTP come \`GET <url> -> 403\` e gli errori JavaScript.

Un test utile farebbe partire una richiesta da un'estensione JavaScript dentro un worker e coprirebbe un cookie vecchio, un User-Agent di un altro dominio e il caso in cui solo la WebView riceve la pagina. La prova decisiva resta comunque LiveCamRips e Iwara sull'iPhone di Adam.

## A2. Scheda Filtro bloccata su tutte le estensioni

### Cosa vede Adam
> Quando cambio i filtri la pagina non cambia rimane fermo come se non fosse successo niente per 5 secondi o più e forse dopo si cambia ma rimane bianco anche per gofile

L'ha notato prima in Asian, poi in Gofile, e ha confermato che succede su **tutte le estensioni**. A volte la pagina mostra i riquadri grigi di caricamento e rimane così. È un problema dell'app, con priorità alta.

### Cosa è emerso dalla lettura del codice
1. \`lib/modules/manga/home/manga_home_screen.dart\`, righe 755–778: applicando i filtri l'app aspetta \`saveSourceFilters\` (riga 769, che passa dalla coda di scrittura del database) prima di chiamare \`ref.refresh\` (riga 771). Con la stessa lista modificata sul posto, i vecchi risultati restano visibili fino alla fine del salvataggio. Con una lista nuova parte una ricerca, poi il refresh la annulla e ne avvia un'altra: **due ricerche per ogni «Applica» sono state riprodotte**.
2. \`lib/services/isolate_cancel.dart\`, righe 137–156: se una ricerca parte tramite \`ref.refresh\` prima che qualcuno la osservi, viene registrata come non osservata e non viene mai annullata. Questo riguarda anche la paginazione (\`manga_home_screen.dart\`, righe 108–155 e 326–332).
3. \`lib/eval/javascript/http.dart\`, righe 32–56 e 699–722: una GET annullata senza \`requestId\` viene ritentata. Il chiamante può restare in attesa e le chiamate superate occupano i 4 worker (\`lib/services/isolate_service.dart\`, righe 343–381 e 541–556). Un worker annullato resta occupato fino alla fine della chiamata o ai 3 secondi di attesa prima del riavvio; anche le copertine caricate in secondo piano usano dei worker.
4. \`manga_home_screen.dart\`, righe 190–216 e 726–730: ogni cambio di filtro avvia dopo 250 ms un runtime per \`getFilterListContext\`. Il timer non viene annullato applicando i filtri o chiudendo il pannello, e una risposta ormai vecchia può sostituire la lista.
5. \`lib/services/http/m_client.dart\`, righe 154–157, 292–299, 318 e 334: ogni richiesta rilegge il file dei cookie e l'archivio sicuro; ogni \`Set-Cookie\` riscrive il file e le impostazioni. Anche \`source_login_store\` legge la sessione dall'archivio sicuro a ogni richiesta. In \`http.dart\`, righe 68–90, ogni chiamata crea un client \`rhttp\` dedicato e perde il riuso delle connessioni.

Restano alcune ipotesi sul motivo per cui la schermata sembra congelata proprio per vari secondi: una chiamata sincrona a \`getFilterList\` nell'isolate principale, dati vecchi che riempiono di nuovo la lista, oppure il provider di ricerca rimasto in stato di caricamento (la vista legge \`_getManga!.isLoading\`). La cancellazione riprodotta e le altre letture del codice sono indizi, ma il blocco completo non è stato riprodotto sull'iPhone.

### Risultato desiderato
Appena Adam applica un filtro, la pagina mostra subito il caricamento. Le richieste superate si annullano davvero e liberano i worker. La schermata termina sempre con i risultati oppure con un errore e il pulsante «Riprova», per esempio dopo 30–45 secondi, con tempo aggiuntivo se è in corso un controllo Cloudflare.

Sarebbe utile avviare una sola ricerca, salvare i filtri senza bloccare l'interfaccia, aprire subito il pannello dei filtri con l'elenco disponibile e ignorare le risposte vecchie. Rileggere e salvare i cookie solo quando cambiano, e riusare le connessioni se è possibile mantenere l'annullamento delle singole richieste, ridurrebbe il lavoro inutile. La 138 ha introdotto \`keepSourceCallAlive\` perché prima l'apertura di una scheda annullava le chiamate: le nuove cancellazioni dovrebbero riguardare solo le richieste superate, senza far tornare l'errore «Source call cancelled». Riutilizzare interi runtime JavaScript era stato considerato troppo rischioso per questa build. Un test della schermata o di integrazione aiuterebbe a controllare il comportamento.

## A3. Discussione — grafica e navigazione (punti 6–8)

Adam trova confusa la scheda Discussione di SimpCity. Il codice è in \`lib/modules/manga/detail/forum/\` (\`forum_discussion_controller.dart\`, \`forum_discussion_view.dart\`, \`forum_post_card.dart\`, \`forum_post_blocks.dart\`) e il modello in \`lib/eval/model/m_forum_post.dart\`.

6. **Messaggi separati.** Ogni messaggio in una scheda propria, con sfondo opaco: oggi la copertina sfocata traspare sotto il testo. Autore in grassetto, avatar oppure un cerchio con l'iniziale, spazi compatti.
7. **Anteprime dei video.** Ogni video appare come un riquadro con la miniatura (\`thumbnailUrl\`), il simbolo di riproduzione e il titolo; senza miniatura, un riquadro sostitutivo pulito. Più video nello stesso messaggio vanno in una griglia compatta. Il video dovrebbe aprirsi anche se non è ancora stato caricato nella scheda Video, per esempio chiamando \`getVideoList\` con il suo URL.
8. **Barra compatta in alto.** Pagina precedente e successiva, «Pagina X di Y», tocco per saltare a una pagina, traduzione dell'intera pagina e interruttore «Solo con video». Deve restare piccola.

Altri dettagli utili:
- mostrare le date numeriche (secondi o millisecondi) come date italiane leggibili;
- durante la traduzione conservare i blocchi video e i collegamenti senza duplicare il testo: ora \`plainText\` unisce \`text\` e il testo dei blocchi;
- accettare anche i campi usati dalle versioni precedenti, come \`originalUrl\`, \`pagesTotal\` e \`block.episode.url\`, \`block.episode.name\`, \`block.episode.thumbnailUrl\`.

Il contratto esistente usa: messaggio \`{id, author, avatar, date, text, url, blocks}\`; blocco \`{type, text, url, author, title, thumbnailUrl, blocks}\` con tipi \`text|quote|image|video|link|spoiler|embed\`; pagina \`{posts, hasNextPage, cursor, page, totalPages}\`.

### Paginazione della Discussione
La 138 carica la pagina successiva come \`_page + 1\`. Con i messaggi più recenti per primi i numeri di pagina diminuiscono, quindi la 139 dovrebbe seguire il cursore. Una convenzione possibile: la prima chiamata (pagina 1, cursore vuoto) restituisce l'ultima pagina del forum; ogni caricamento successivo segue \`cursor\`; un salto esplicito passa il numero scelto con un cursore riconoscibile, per esempio \`goto\`, per distinguere il salto alla pagina 1 dall'apertura iniziale. Se una pagina resta vuota dopo la pulizia ma \`hasNextPage\` è vero, il caricamento dovrebbe continuare. Per la cache, è meglio usare la pagina restituita o il cursore, così un salto non mostra la pagina sbagliata.

## A4. Durata dei video mostrata in millisecondi

Dopo aver riprodotto un video, nell'elenco di SimpCity la durata compare come «30021» o «60021», mentre i video mai aperti mostrano per esempio «0:22». L'estensione invia durate nel formato minuti:secondi. È il player che salva \`ep.duration = totalDuration.inMilliseconds.toString()\`, e \`lib/modules/manga/detail/widgets/episode_cover_card.dart\` (righe 129 e 255) stampa \`chapter.duration\` così com'è.

Adam dovrebbe vedere sempre «0:30», «1:00» o \`h:mm:ss\`, anche per i valori già salvati e in ogni punto in cui compare la durata. Testi come «24 min» dovrebbero restare invariati. \`parseEpisodeDurationMs\` in \`lib/modules/manga/detail/episode_watch_progress.dart\` dovrebbe continuare a interpretare questi valori in modo coerente.

## A5. Caricamento automatico delle pagine successive

Adam in una discussione vedeva «6 video · 6/174 pagine — Elenco parziale. Aggiorna la scheda per continuare.» e aggiornando non arrivava nulla. Ha spiegato come lo desidera:

> Quando ha finito di caricare carica quell'altro e solo se sono dentro così non carica album a caso

Quindi, finita una pagina, l'app carica la successiva, **soltanto mentre Adam è dentro quella scheda**.

Una possibilità è che il risultato di \`getEpisodes\` contenga un campo facoltativo \`autoContinue: true\` e un'attesa facoltativa \`nextDelayMs\`, con una capacità annunciata alle estensioni, per esempio \`episodesAutoContinue\` in \`mangayomi.has\`. Si era pensato a un'attesa predefinita di 1500 ms, limitata tra 0 e 60 secondi.

Comportamento desiderato:
- una chiamata alla volta finché \`hasNextPage\` è vero, solo con quella scheda aperta e l'app in primo piano;
- pausa quando il player o un'altra schermata copre la scheda, ripresa al ritorno, arresto quando Adam esce;
- nessun caricamento automatico in background o durante gli aggiornamenti della libreria;
- rispetto dei comandi esistenti «Pausa» e «Riprendi»;
- arresto in caso di errore, mostrando «Riprova», senza ripetere all'infinito; se serve una verifica, mostrarla e poi continuare;
- continuare anche dopo una pagina vuota se restano altre pagine;
- avanzamento compatto, per esempio «Caricamento 12/174»;
- posizione di scorrimento stabile quando si aggiungono video, mantenendo l'ordine dal più recente tramite \`dateUpload\`;
- controllare che tirando verso il basso la scheda si richiedano davvero nuovi dati a \`getDetail\` e \`getEpisodes\`.

La firma esistente di \`getEpisodes\` usa argomenti posizionali **\`(url, page, cursor)\`**: cambiarla in un oggetto romperebbe le estensioni esistenti. Secondo la lettura fatta durante il lavoro interrotto, se \`getEpisodes\` restituisce \`null\` l'app usa i video forniti da \`getDetail\`; conviene ricontrollarlo prima di basarsi su questo comportamento.

## A6. Conservare le pagine delle discussioni salvate in libreria

Riapprendo una discussione salvata nella home della libreria (11 pagine su 20, 599 video), Adam l'ha trovata mentre ricominciava a leggere le stesse pagine. La sua decisione finale:

> Intendo che vabene per un'ora ma sulla home libreria devono restare

- **Discussioni normali, non in libreria:** resta il comportamento attuale. SimpCity conserva i progressi per **un'ora**.
- **Solo le voci salvate in libreria:** video caricati, cursore e avanzamento (\`pagesDone\`, \`pagesTotal\`) restano salvati anche dopo ore o dopo il riavvio dell'app. Alla riapertura l'app mostra subito ciò che aveva, controlla se ci sono video nuovi e continua dalle pagine mancanti, senza rileggere quelle già lette.

Stato attuale: \`EpisodePageStore\` in \`lib/services/episode_page_store.dart\` salva già in parte cursore e conteggi. Dalla lettura del codice, l'aggiornamento manuale richiama \`getDetail\` e la prima pagina dei video; per un elenco parziale conserva il cursore, mentre per un elenco completo lo riporta alla prima pagina. L'unione dei video sembrava aggiungere o aggiornare gli episodi senza cancellare quelli salvati, ma va verificato con dati reali. Aprendo una voce che ha già dei video, la vista tende a non ripetere \`getDetail\`; bisogna comunque riavviare il caricamento automatico dal punto salvato.

Per una voce in libreria sarebbe utile:
- unire i video nuovi a quelli salvati, senza duplicati e senza perdere quelli precedenti;
- al momento dell'aggiornamento leggere solo le novità e conservare il cursore di continuazione, salvo che l'estensione restituisca esplicitamente un cursore sostitutivo (per esempio in un campo proposto \`resumeCursor\`). Questo vale anche per gli elenchi completi, per evitare che ripartano dall'inizio;
- permettere all'estensione di sapere se una voce è in libreria, sia in \`getEpisodes\` sia in \`getDetail\`, per esempio con una funzione facoltativa \`isInLibrary(url)\` protetta da un controllo di capacità. Nella 138 non è noto un modo affidabile per distinguerle;
- evitare di ricaricare per intero una scheda aggiornata da poco.

Se una voce viene tolta dalla libreria o il comportamento cambia mentre la scheda è aperta, la soluzione può restare semplice, purché le voci fuori dalla libreria non ricevano la conservazione permanente.

## A7. Avviso di verifica e nuovo tentativo

SimpCity manda alla pagina \`/captcha\` dopo molte pagine aperte in poco tempo: nel registro di Adam è successo dopo circa dodici pagine in meno di un minuto. Prima della 1.5.5 vedeva:

\`\`\`text
Exception: Error: SimpCity richiede una verifica interattiva che questa schermata non può completare. at checkError (<eval>:397:29) at requestForum (<eval>:479:34)
\`\`\`

Il registro mostrava risposte HTTP 200, perché il redirect verso il captcha era già stato seguito. Un estratto ripulito:

\`\`\`text
2026-12-30T10:51:27 http · SimpCity GET https://simpcity.cr/search-forums/trending/ -> 200
2026-12-30T10:51:33 http · SimpCity GET https://simpcity.cr/threads/<discussione>/ -> 200
2026-12-30T10:51:34 http · SimpCity GET https://simpcity.cr/threads/<discussione>/page-26... 
\`\`\`

La 1.5.5 ora genera \`NEEDS_USER_VERIFICATION <url del captcha> ...\` e Adam risolve il captcha personalmente. Il problema rimasto è nell'app: \`promptUserVerification\` (\`lib/modules/browse/extension/user_verification_prompt.dart\`; vedi anche \`lib/services/user_verification.dart\`) considera riuscita la verifica solo se \`verificationCookiesChanged\` è vero. SimpCity può registrare la verifica sul server senza cambiare i cookie, e in quel caso l'app non riprova.

Adam vorrebbe che, chiusa la pagina di verifica, la chiamata originale venisse ripetuta **una volta**, anche se i cookie sono uguali. Se fallisce di nuovo, compare l'errore con la possibilità di riaprire la verifica, senza cicli.

Conviene controllare che questo avvenga per \`getEpisodes\`, \`getForumPosts\`, \`getDetail\`, \`getPopular\`, \`getLatestUpdates\` e \`search\`. La WebView di verifica dovrebbe partire con la sessione attuale dell'estensione per quel sito, trasmettere poi al worker gli eventuali nuovi cookie e, per quanto possibile, usare lo stesso User-Agent. Uno screenshot di Adam mostrava la WebView già collegata al suo account, ma il passaggio dei cookie nei due sensi non è stato verificato sul dispositivo. Il servizio di tipo \`login\` è escluso dal gestore dell'isolate, ma la schermata di dettaglio dell'estensione gestisce già l'avviso per l'accesso.

## A8. Falso errore del player

Compare a schermo intero «Il video non si è avviato.», con il dettaglio simile a \`Cannot seek in this stream. You can force it with '--force-seekable=yes'.\` e il pulsante «Riprova», mentre **il video sotto sta funzionando**. Era probabilmente un MP4 di Turbo aperto da SimpCity.

Dalla lettura del codice, media_kit inoltra al flusso degli errori (\`stream.error\`) molti messaggi di mpv, anche quelli che non impediscono la riproduzione. L'app li interpreta come un mancato avvio; il ripristino del player era stato aggiunto nel commit \`f6f061bb\`. File coinvolti: \`lib/modules/anime/utils/playback_policy.dart\`, \`lib/modules/anime/anime_player_view.dart\`.

L'avviso dovrebbe comparire solo quando il video non parte davvero. I messaggi non fatali, come quello sullo scorrimento nel flusso, non dovrebbero mostrare l'errore né far riaprire il video. Se la riproduzione avanza, l'avviso dovrebbe sparire da solo. Il testo dell'avviso deve essere leggibile sopra qualsiasi fotogramma.

---

# Parte B — Estensioni

Queste modifiche riguardano il repository \`adam72881/mangayomi-anime-extensions\` e possono arrivare ad Adam senza aspettare una nuova app, per quanto possibile sulla 138.

## B1. SimpCity — pulizia della Discussione (punti 1–5)

File: \`src/simpcity.js\`, funzioni \`forumText\`, \`forumBlocks\`, \`forumPost\`, \`getForumPosts\`. Oggi SimpCity invia alcuni campi che l'app non legge: per questo i video nei messaggi non si aprono e restano pulsanti grigi «Apri video». I blocchi vengono inviati come \`{type:"video", episodeId, episode}\` senza \`url\`, e l'app disattiva il pulsante quando manca l'URL. Anche i blocchi di tipo \`album\` non sono riconosciuti dall'app e risultano vuoti.

1. **Date leggibili.** In \`date\`, date italiane come «11 mar 2022», mantenendo anche \`dateUpload\` numerico.
2. **Video apribili.** Ogni blocco video con lo stesso \`url\` dell'episodio nella scheda Video, più \`title\` e \`thumbnailUrl\` quando disponibile. Dovrebbero comparire tutti i video trovati da \`postPlayers\`, anche quelli che l'analisi degli elementi HTML non incontra. Gli album potrebbero diventare un collegamento con un nome breve, senza richieste aggiuntive. Sulla 138 resta da verificare se un video non ancora caricato nella scheda Video si può aprire; la soluzione completa prevista è quella dell'app al punto 7.
3. **Testi inutili.** Togliere i testi di ripiego dentro \`<video>\` e \`<audio>\`, come «Your browser is not able to display this video.», ed eliminare i messaggi rimasti senza contenuto. Se una pagina intera diventa vuota, si deve comunque poter passare alle pagine successive.
4. **Prima i più recenti.** Partire dall'ultima pagina e andare indietro, mostrando anche i messaggi di ogni pagina dal più recente. Se Adam ha scelto l'ordine dal più vecchio (\`oldestFirst()\`), quell'impostazione resta valida. «Vai a pagina» deve continuare a funzionare.
5. **Frasi intere e anteprime brevi.** I collegamenti dentro una frase non dovrebbero spezzarla in più blocchi, come oggi succede con «Credit ~ / Fissuh / from SEG». I collegamenti ad altre discussioni dovrebbero avere un nome breve e leggibile al posto dell'URL completo. Impostare \`url\` del messaggio, così funziona «Copia link», e \`totalPages\`.

**Anteprime dei collegamenti.** Le anteprime \`.bbCodeBlock--unfurl\` occupano molto spazio con descrizioni ripetute del sito. Basterebbe una riga breve con titolo e dominio. Se il titolo è generico, per esempio l'anteprima di Instagram «Login • Instagram / Welcome back to Instagram... / www.instagram.com», è più utile mostrare dominio e percorso.

Altri esempi mostrati da Adam:
- gruppi di pulsanti «Apri video» disattivati;
- la scritta «Click here to load redgifs media», segnaposto dei contenuti incorporati di XenForo (s9e): se il sito è supportato può diventare un video, altrimenti il segnaposto si può togliere;
- collegamenti grezzi a album \`gofile.io/d/...\`: almeno un'etichetta breve; si può controllare come \`onOpenLink\` gestisce gli URL esterni per offrire un'apertura utile, senza richieste aggiuntive;
- spazi vuoti lasciati dalle immagini rimosse.

Per mantenere rapida l'apertura, la pulizia non dovrebbe aggiungere richieste di rete per ogni messaggio. Vale la pena lasciare invariati i filtri esistenti e il comportamento della scheda Video.

**Compatibilità della paginazione.** Sulla 138, se la prima risposta restituisce il numero reale dell'ultima pagina, «carica altri» chiede una pagina successiva che non esiste. Inoltre, sulla 138, un salto esplicito può arrivare con il cursore precedente. Nella bozza, per le build precedenti alla 139, l'estensione restituisce il numero di pagina chiesto dall'app e lo associa alla pagina reale del forum; dalla 139 usa il numero reale e il cursore. È solo un modo possibile.

## B2. SimpCity — caricamento automatico e memoria delle pagine

### Cosa succede oggi
- Ogni lettura della discussione prende poche pagine e poi aspetta. \`BATCH_INTERVAL\` è di 12 secondi ed è condiviso tra le discussioni (\`recentlyChecked\`, \`startExtraPages\`): aggiornando troppo presto non sembra succedere nulla. Una simulazione di aggiornamenti ripetuti non ha riprodotto il blocco a 6/174, perché la pagina di prova non veniva riconosciuta come una discussione da 174 pagine. **La causa esatta non è stata confermata**; potrebbe dipendere dall'estensione, dall'app al momento dell'aggiornamento, o da entrambe.
- I progressi sono salvati in \`simpcity_progress_v1\`: \`PROGRESS_TTL\` di un'ora, al massimo 4 discussioni e un limite complessivo di circa 800 KB. Per questo le discussioni lunghe ricominciano da capo.

### Cosa vorrebbe Adam
Sulla 139, SimpCity può aprire rapidamente la discussione con un primo gruppo di video e poi fornire le pagine successive tramite \`getEpisodes(url, page, cursor)\`, per esempio 1–2 pagine del forum alla volta andando all'indietro, con \`pagesDone\`, \`pagesTotal\`, \`partial\` e identificativi dei video stabili. La numerazione dovrebbe restare comprensibile anche quando i video più vecchi arrivano dopo.

Adam vuole che la pagina successiva parta appena finisce la precedente. SimpCity però mostra il captcha se riceve troppe richieste ravvicinate, quindi una breve pausa è utile: si era pensato a circa una pagina ogni 4–6 secondi, rallentando nelle discussioni molto lunghe o dopo un 429. La bozza usa un'attesa di 2500 ms, che sale a 4000 ms dopo 40 pagine, oltre alla pausa già presente tra le richieste. Sono valori indicativi.

Sulla 138 e sulla TV l'estensione dovrebbe continuare a funzionare come oggi.

Per la **conservazione dei dati** vale la stessa decisione della sezione A6: un'ora per le discussioni normali, conservazione duratura **solo per quelle in libreria**. Il cursore potrebbe contenere tutto ciò che serve per riprendere (discussione, ultima pagina, pagine già lette, prossima pagina mancante, dati per la numerazione), così funziona anche se la memoria dell'estensione è vuota. Riaprendo una voce in libreria si leggono solo le pagine più recenti per trovare i nuovi video e poi quelle mancanti; le chiamate successive restituiscono i nuovi video, che l'app unisce a quelli salvati. Gli errori temporanei e i captcha non dovrebbero cancellare i progressi. Se sulla 138 non c'è modo di sapere quali voci sono in libreria, è meglio non estendere la conservazione a tutte le discussioni.

Quando il forum chiede il captcha, l'estensione continua a generare \`NEEDS_USER_VERIFICATION\` con l'indirizzo corretto. Sulle build precedenti, se un aggiornamento manuale arriva troppo presto, un messaggio che dice quanti secondi aspettare sarebbe più chiaro del silenzio attuale.

## B3. Iwara e LiveCamRips

Iwara **1.1.4** è stata pubblicata per provare a risolvere il problema già sulla 138. Quando la richiesta normale riceve il controllo Cloudflare, l'estensione apre l'indirizzo dei dati con \`evaluateJavascriptViaWebview\`, la WebView nascosta già presente nell'app, e legge il JSON. Se ci riesce, ricorda questa scelta per 6 ore. Le richieste dei formati video passano anche l'intestazione \`X-Version\`. Dove questa funzione manca, come sulla TV, resta il percorso normale. Se la WebView non supera il controllo, viene mostrato l'avviso di verifica.

Nei commenti del codice è annotato che leggere direttamente la pagina dei dati era preferibile a una richiesta da \`www.iwara.tv\`, perché nei test anche quel dominio mostrava il controllo e la richiesta tra domini falliva. Dal computer di prova, **Cloudflare ha bloccato anche il browser usato per i test**. Non è stato verificato se Iwara 1.1.4 funzioni sull'iPhone di Adam.

Per LiveCamRips non è stata pubblicata alcuna modifica all'estensione, perché l'errore nasce nell'app. Se la correzione comune della 139 funziona, entrambe le estensioni potranno usarla. Un adattamento di LiveCamRips simile a quello di Iwara resta soltanto una possibilità, da valutare vedendo se Iwara funziona sul telefono.

---

# Lentezza di Asian — non ancora approvata da Adam

Adam aveva chiesto **perché** Asian fosse molto lenta a cambiare i filtri e perché gli album caricassero a lungo. Le misure seguenti sono state fatte su un computer di prova, non sull'iPhone. **Adam non ha ancora approvato modifiche specifiche ad Asian**: prima di farle, conviene mostrargli le proposte. Una parte del problema dipende comunque dalla scheda Filtro dell'app (A2).

| Misura | Tempo | Dettaglio |
|---|---|---|
| Lista di una singola fonte, prima apertura | circa 2,0–3,2 s per kbj, kpm, korz e 98t | Il sito rispondeva in genere in meno di 1 s; la traduzione dei titoli con Google Translate aggiungeva circa 2–2,8 s. |
| cams, prima apertura | 0,8 s | Nessuna traduzione; la pagina scaricata era però di circa 2,3 MB. |
| sifang, prima apertura | 11,5 s (lista recenti), 11,3 s (popolari) | La WebView usata per preparare le copertine (\`sifangThumbs\`) ha impiegato 9,3–10,1 s e scaricato circa 19–27 MB. Il risultato restituito all'app era di circa 0,9 MB. |
| Ricerca mista su più fonti, prima apertura | 11,0 s | Le cinque fonti venivano lette una dopo l'altra; poi circa 7 s per le copertine di sifang. Una richiesta di traduzione ha ricevuto 429. |
| Ricerca mista, nuovo runtime con traduzioni già salvate | 6,6 s | Le copertine di sifang hanno richiesto ancora circa 4 s. |
| Ricerca mista senza traduzione e con logo per sifang | 3,0 s | Risultato ridotto a circa 31 KB, contro 519–938 KB delle due prove precedenti. |
| Lettura parallela simulata delle cinque fonti | 0,6 s | Solo lettura delle fonti, senza traduzione e senza copertine di sifang. |
| Apertura di un dettaglio | da 0,2 a 3,4 s | Quando serviva la traduzione, questa occupava circa 2,1–2,5 s. |
| Ripetizioni nello stesso runtime | quasi immediato in molti casi | Alcune liste venivano comunque riscaricate. |

La ricerca testuale su korz leggeva quattro pagine in sequenza. Aprendo un dettaglio di 98t c'era anche una richiesta locale a \`127.0.0.1:11470\` rifiutata; nell'ambiente di prova non ha avuto un peso rilevante.

Possibili miglioramenti da proporre ad Adam: alleggerire o rimandare la preparazione delle copertine di sifang e ridimensionare i dati restituiti, leggere in parallelo le fonti indipendenti, e ridurre l'attesa dovuta alle traduzioni mantenendo i titoli in italiano. Qualunque scelta dovrebbe conservare le copertine e non rallentare l'apertura degli album.

---

# Archivio storico

Tutto il contenuto da qui in avanti è storico e conservato come riferimento. Se contraddice la guida del 30 dicembre 2026 qui sopra, fa riferimento quella più recente.

---

# Passaggio di consegne — Mangayomi Anime Extensions (repo `adam72881/mangayomi-anime-extensions`, branch `main`)

Stato al 1 novembre 2026, app **Mangayomi v0.9.95**. Continuare dai file in `src/`, non riscriverli.
AnimeWorld e HentaiWorld non si toccano. Niente bypass di Cloudflare o anti-bot, niente User-Agent diverso da quello già nel file, niente filtri che escludono contenuti.

Novità di ogni versione: [CHANGELOG.md](CHANGELOG.md).

URL da incollare in Mangayomi (Impostazioni → Browse → repository anime):

```
https://raw.githubusercontent.com/adam72881/mangayomi-anime-extensions/main/anime_index.json
```

Ogni modifica a un `.js` alza `version` sia in `mangayomiSources` del file sia in `anime_index.json`. Commit e push diretti su `main` di questo repo.

User-Agent fisso di HypnoTube e PMVHaven: iPhone Safari 17.

## Versioni

| File | Sorgente | Versione |
|---|---|---|
| `src/animeworld.js` | AnimeWorld (animeworld.ac) | 1.5.0 |
| `src/hentaiworld.js` | HentaiWorld (hentaiworld.me) | 2.8.0 |
| `src/hypnotube.js` | HypnoTube (hypnotube.com) | 1.4.1 |
| `src/pmvhaven.js` | PMVHaven (pmvhaven.com) | 1.7.0 |
| `src/chaturbate.js` | Chaturbate (dirette) | 1.3.3 |
| `src/stripchat.js` | Stripchat (dirette) | 1.3.8 |
| `src/linkuniversale.js` | Link universale (qualsiasi sito) | 1.4.23 |
| `src/javguru.js` | JAV Guru (jav.guru) | 1.1.0 |

## PMVHaven 1.7.0 — Asiatiche

Filtro di ricerca «Asiatiche» (Nessuna / Tutte / Cinese / Coreano / Giapponese). Non usa `q=asian`: quella ricerca è quasi tutta in inglese (circa 6200 risultati, quasi nessun titolo CJK). Gli elenchi recenti e più visti, sulle prime pagine, non hanno titoli CJK.

Metodo: `/api/videos/search?q=<carattere>&sort=-uploadDate&limit=100` per i caratteri in `CJK_QUERIES` (fino a 4 pagine, 6 in parallelo), unione per `_id`, poi regex sul titolo pulito. Han `\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF`, hangul, kana senza il solo `ー`/`・`. Cinese = han senza kana né hangul (i kanji da soli finiscono qui). Cache 10 minuti, 32 per pagina, `hasNextPage` se ne restano. Ordine, tag, preset, durata ed Estremi si applicano sull'elenco già raccolto. Profili, `@nome`, playlist e Il mio profilo non passano da qui. Il blocco minori / non consensuale / violenza / zoofilia / shock sta solo su questo elenco.

Verifica sul sito (19 novembre 2026): 612 titoli (455 cinese, 139 giapponese, 22 coreano; 4 titoli hanno sia kana sia hangul e compaiono in entrambe). Pagina 1 e 2 di Tutte: 32 e 32, `hasNextPage` true (20 pagine in tutto). Cinese e Giapponese uguale, 32 e 32. Coreano sta tutto in una pagina (22, `hasNextPage` false). Il primo video della pagina 1 ha le varianti 720p, 1080p, 480p, 360p, Auto e Originale; la playlist è 200 e un segmento è 206 `video/mp2t`. Ultimi resta 32 titoli senza CJK; la ricerca «asian» resta in inglese (1 titolo CJK su 32).

## Limiti di Mangayomi v0.9.95

- In `manga_details_view.dart` l’autore è solo testo, senza `onTap`. Non si può aprire la sua lista toccando il nome.
- Il chip di un genere ha «Browse in source» (`_selectGenre` valore 1 in `manga_info_header.dart`): apre `/mangaHome` con `(source, false)` e **non passa il termine** a `search()`.
- Toccare il titolo apre la ricerca globale, non la ricerca della sorgente.
- `getFilterList()` parte all’ingresso nella sorgente e di nuovo solo con **Reset** (`manga_home_screen.dart`). Il filtro Profili non si aggiorna riaprendo il foglio: serve Reset oppure uscire e rientrare nella sorgente.
- I tab Popolari e Recenti non ricevono i filtri. Tipo, Profili e «Il mio profilo» valgono nella ricerca.
- I cookie della WebView vengono salvati (`MClient.setCookie` in `webview.dart`) e allegati alle richieste dell’estensione. Il `localStorage` no.

## Link universale — 1.4.11

Regressione del salvataggio. Dalla 1.1.0 alla 1.4.8 il campo è `linkuni_add_site`. `sites()` — chiamato da `getFilterList` all’ingresso nella sorgente — legge quel testo con `get()` e, se è diverso da `linkuni_last_added`, accoda l’origine (`https://` se manca, slash finale tolto, `originOf` oppure il testo). Il filtro Sito usa proprio quell’elenco restituito. `getSourcePreferences` non chiama `get()`. La 1.4.9 ha spostato la copia dentro `getSourcePreferences` (`takeAddedSites`) e la 1.4.10 ha cambiato la chiave in `linkuni_add_site_v2` e ha scartato gli indirizzi che non passano una regex sull’host: il filtro non riceveva più il sito. Ripristinato il ciclo 1.4.8. Se il campo originale è vuoto si legge ancora `linkuni_add_site_v2`, così un link scritto lì non si perde. I siti già in `linkuni_saved_sites` restano. Prova sul codice: `getSourcePreferences` non chiama `get()`; dopo il conferma sul campo, `getFilterList` ha `https://Nuovo.Example` tra le opzioni di Sito insieme a un sito già salvato. Non è una prova sull’iPhone. La schermata impostazioni già aperta non ricostruisce le voci: era già così nella 1.1.0.

## Link universale — 1.4.10

Salva un sito, di nuovo. Il contratto di Mangayomi v0.9.95, riprodotto senza l'app: una sola istanza JS (`getCachedExtensionService`), `setString`/`setPreferenceSetting` in `dbWriteQueue` (invisibili finché la coda non gira), `findFirst` sulla riga con id più basso, la schermata mostra la riga già salvata e non quella appena calcolata se la chiave esiste. `ShioriSettingRow` mostra al massimo 3 righe; `ShioriValueRow` sulla riga fa vedere solo il sito selezionato, l'elenco si apre toccandola.

Sequenza provata: la prima apertura crea la riga vuota del campo; dopo che quella riga c'è, si scrive `https://Nuovo.Example/video/1/`; si chiude e si riapre. «Sito principale» ha `https://nuovo.example` (prima voce) e il testo «I tuoi siti: nuovo.example»; «I tuoi siti attivi» lo contiene. La schermata già aperta no: è la fotografia di prima del OK (57 voci, senza il sito nuovo). Se il OK viene accodato prima dell'inserimento della riga vuota, Isar tiene due righe e `get()` legge quella vuota: il sito non compare finché non si riscrive il link (aggiorna la prima riga) e si riapre. Il campo è `linkuni_add_site_v2`; se è vuoto si legge ancora `linkuni_add_site`. Nessun `sites()` / `applyRename()` dentro `getSourcePreferences`. Non è una prova sull'iPhone e non si sa quale versione o quale URL avesse Adam.

## Link universale — 1.4.9

Salva un sito: il testo confermato finiva solo nella preferenza `linkuni_add_site` (`EditTextPreference.value`, letto da `getPreferenceValue`). L'elenco `linkuni_saved_sites` si aggiornava dentro `sites()`, chiamato da `getFilterList` / liste. Tornando dalle impostazioni della sorgente già aperta, `manga_home_screen.dart` non richiama `getFilterList` né invalida Popolari: il sito non entrava nell'elenco e riaprendo le impostazioni `getSourcePreferences` leggeva ancora l'elenco vecchio. Ora `getSourcePreferences` copia il testo nell'elenco prima di costruire Sito principale e I tuoi siti attivi, con `_readingPrefs` così un `get()` sulla chiave non ancora salvata non richiama `sites()` né `applyRename`. Un indirizzo tolto non rientra da solo finché non si riscrive. Se è salvato ma senza spunta, il riassunto lo dice. Normalizzazione: schema facoltativo, slash finale, più indirizzi separati da spazio o virgola, stesso host una volta (https se c'è anche http). Gli altri siti già salvati restano.

WebView: `JsExtensionService.sourceBaseUrl` è `source.baseUrl` (v0.9.95 e main), la lista apre solo quello, la scheda apre `baseUrl + link.getUrlWithoutDomain` (percorso, query e frammento). `baseUrl` resta il ponte: cambiarlo in xHamster manderebbe la scheda di un altro sito su xHamster e varrebbe per tutti. `tagLink` aggiunge `&m=<host del sito principale>`. `404.html` porta ancora al contenuto (`#lu=`) e ricorda `m` in `localStorage.lu_main`. `index.html`, se `lu_main` c'è, fa `location.replace` verso quel sito prima dell'elenco. La prima WebView della lista, se `lu_main` non c'è ancora, resta l'elenco: l'app non passa la preferenza e i cookie di `MClient` non sono sulla prima richiesta della WebView.

Immagini: tolta la preferenza `linkuni_image_referer`. `getHeaders` manda solo lo User-Agent. Mangayomi lo chiede una volta con il baseUrl (`getHeaders` in `service.dart`) e lo tiene in `_sourceHeadersCache`: un Referer per sito non esiste. `coverUrl` per `/wp-content/uploads/` resta. Il 10 novembre 2026 `https://jav.guru/wp-content/uploads/2026/11/1start663pl-550x374.jpg` con quello UA è `200 image/jpeg` (51579 byte, `ffd8`).

Categorie: `getFilterList` è sincrono e l'app lo richiama all'ingresso e con Reset, non quando si cambia «Sito». Niente richiesta in più: si leggono i link `<a>` e le coppie JSON `label`/`href` della pagina già scaricata. Vale il gruppo più numeroso con percorso `/categories|category|genre(s)|categorie|generi|c/<nome>` (almeno 3), stesso sito, senza tag, modelle, canali, pubblicità, link esterni. Cache `linkuni_nav` per origine; una home-elenco senza categorie svuota solo quella origine. Il filtro mostra la cache del sito principale. In ricerca, se «Sito» è un altro, l'URL di categoria non si usa. Paginazione: `nextPageOf` più `pageLinkTemplate` con `{#}`. Provato il 10 novembre 2026: xHamster home → 40 categorie (`/categories/…`), la pagina amateur ha la pagina 2; jav.guru home → 7 (`/category/…`), amateur ha `/page/2/`. La home mobile di HellPorno non ha categorie: il filtro non compare. Non è un elenco universale.

## Link universale — 1.4.8

Miniature jav.guru: la lista e la scheda START-663 puntano a `cdn.javmiku.com/wp-content/uploads/...`. Con le intestazioni reali delle copertine (`getHeaders` vuoto: Mangayomi per le estensioni JS non aggiunge uno User-Agent, `custom_extended_image_provider.dart` manda solo quelle intestazioni, e `MClient` aggiunge lo UA solo se ci sono già cookie per quell'host) la risposta è `403 text/html` «Just a moment», non un JPEG. Lo stesso path su `https://jav.guru` con lo User-Agent è `200 image/jpeg` (copertina 95923 byte, `ffd8ff`). Senza User-Agent anche l'origine è HTML. `coverUrl` sposta `/wp-content/uploads/` sull'origine della pagina; `getHeaders` manda lo UA iPhone già usato dalle altre estensioni. Il CDN, anche con UA, da questa rete resta HTML: non si aggira. xHamster con UA iPhone ha ancora ~54 schede e non è una pagina-gate; una pagina «Just a moment» / anti-bot senza elenco ora fa eccezione in `fetchHtml` (`isGatePage`) invece di una lista vuota. `getSourcePreferences` non chiama `get()`. Video jav.guru (1.4.7) invariato.

## Link universale — 1.4.7

`hiddenPlayerUrls`: `iframe_url` in base64 se è un http, e il player che concatena `data-*` e li inverte (`cid`/`base`/`rtype`/`keys`, jav.guru → `searcho/?xr=`). Si seguono come iframe (profondità già 2: la pagina `searcho` costruisce `xr`, il redirect arriva al player, `unpackAll` trova il master `.m3u8`). Verificato il 9 novembre 2026 su START-663: playlist `#EXTM3U` 1920×1080, Referer `jav.guru` accettato. Non si decifra altro e non si aggira Cloudflare. JavGuru in `READY`. `getSourcePreferences` invariato sul divieto di `get()`.

## Link universale — 1.4.6

Aggiunti: `https://bdsmstreak.com` (ricerca `/search?q=`, mp4 su cdn, JPEG) e `https://www.analvids.com` (ricerca `/search/{parola}`, mp4 `ftyp`). `getSourcePreferences` non è stato toccato nel suo divieto: niente `get()`, `sites()`, `applyRename`.

Non aggiunti (9 novembre 2026): Cloudflare o «Checking browser» su MissAV, Supjav, Jable, OneJav, JavDB, JavLibrary, 141jav, javcl, javfull, javgg.net, boundhub, kink.com, hogtied, fetishpapa, hardkinks. Paywall o solo trailer: Brazzers, ManyVids, Clips4Sale, JapanHDV, Jav321 (anteprima DMM). JavGG.com ha il link mp4 ma il file risponde 403. Player solo JavaScript: Javtiful, HPJAV, JavMost, JavHay. jav.guru: indirizzo offuscato, non decodificato. SpankingTube escluso (keyword del sito con «young teen»). PornFidelity escluso (marchio «teen»). Tokyo-Hot: pagina di età e taglio non consensuale. BdsmBoard è un forum, non un tube.

## Link universale — 1.4.5

Aggiunti a `READY`: BravoPorn, HomeMovies (`/search?q=&mode=search&type=videos`), YourAmateur (`searchgate.php?q=`). Prova: schede, due JPEG (`ffd8`), ricerca con la parola nei titoli, mp4 con `ftyp`.

Filtro Categoria: da `linkuni_nav` (riempito alla prima home), solo in ricerca; indice 0 = Tutte. `linkuni_saved_on_<hash>` nasconde i siti salvati senza cancellarli (`linkuni_saved_off`). `diagnose()` nel messaggio «nessun video» e, se Diagnostica è accesa, anche sulla lista vuota. `getSourcePreferences` continua a non chiamare `get()`.

Ricontrollo 9 novembre 2026 (IP Ohio), non tolti: Eporner = muro età di legge; Xozilla = Cloudflare; Porntrex = 403; XXXBunker = Traffic Verification; xnxx home senza schede (`/best` ha i video). Provati e non aggiunti: quasi tutti gli altri candidati sono Cloudflare, non hanno il file in pagina (DrTuber, NuVid, KeezMovies, Porn.com, Porn555, JavHay, JavMost, RealGF) o la ricerca non contiene la parola (xCum, HellMoms, PornPlus 403 sulla ricerca, Fapality il mp4 risponde 410). Hentai aggregatori non aggiunti.

## Link universale — 1.4.4

Crash all'apertura (1.4.2 e 1.4.3): `getSourcePreferences` chiamava `applyRename` → `setting()` → `prefs.get()` → `getSourcePreferenceEntry` → di nuovo `getSourcePreferences` (vedi `extension_preferences_service.dart`: se la chiave non è già salvata, `getPreferenceValue` ricostruisce l'elenco dal codice). Stack overflow, l'app si chiude. `getSourcePreferences` non deve chiamare `get()`, `sites()` né `applyRename`. `applyRename` ha un lucchetto `_readingPrefs` per lo stesso motivo. `getString`/`setString` sono un altro archivio e non richiamano `getSourcePreferences`.

## Link universale — 1.4.3

Siti aggiunti a `READY` dopo prova (home, 2 miniature JPEG, ricerca con la parola dentro i risultati, almeno un mp4/m3u8): AlphaPorno, PornDroids, PornGem, MegaTube, HellPorno, TrendyPorn, AnyPorn, YesPorn (`function/0/`), ThisVid, TokyoMotion (`search_type=videos`, mp4 solo con Referer della pagina), XXXFiles. Sono 50.

Non aggiunti (9 novembre 2026, IP della VM in Ohio): jav.guru (liste e ricerca sì; il player è un token spezzato e rovesciato, non si ricostruisce); Cloudflare/anti-bot su supjav, missav, jable, spankbang, 4tube, xgroovy, fuq, porzo, 4kporn, fullporner, noodlemagazine, gotporn, pornoxo, pornhd, pornwatchers, yourlust, xozilla, sleazyneasy (la ricerca); porntrex e whoreshub 403; porntop embed con `{video_id}`; iceporn senza file in pagina; alotporn la ricerca non filtra; eporner e porndoe mostrano la verifica di legge dell'Ohio (account/blocco), non un pulsante «ho 18 anni». crazyshit.com resta fuori (shock).

## Link universale — 1.4.2

- **Miniature:** `pickImage` assegna un punteggio e scarta segnaposto (`blank-tile`, `placeholder`, `18plus`, svg, classe `size-helper` / `img_18plus`). `data-original` batte il `src` vuoto. `badImageTag` guarda solo `class`, non l'intero tag (se no `placeholder.png` nel `src` scartava anche `data-original`). I riquadri `div.video-thumb` / `thumb-block` / `video-item` / `videobox` si leggono anche quando il titolo e l'immagine non sono nello stesso `<a>`.
- **Età:** `pageIsAgeWall` = testo di verifica (titolo o almeno 3 volte «verify your age» / «verifica dell'età») e meno di 4 schede vere, e la pagina non sembra già un video. Cookie semplice (`document.cookie` / `create_cookie` con nome età e valore `1`/`yes`/`18`) → una richiesta con quell'header. Modulo stesso sito senza password, e-mail o captcha → invio. `hardAgeCheck` (account, e-mail, documento, Yoti, Veriff…) non si tocca: messaggio e WebView. Le schede rimaste con quel titolo si tolgono.
- **KVS:** `video_url` accetta il prefisso `function/0/`. Gli URL con `trailer` si scartano (`NOT_THE_VIDEO`).
- **Ricerca:** il modulo tiene gli `input hidden` e il primo `<option>` delle `<select>` (es. `search_type=videos`).
- **Altro:** `linkuni_quality` (default massima), durata/data da JSON-LD in descrizione, filtro Ordine sulla ricerca, categoria se il nome coincide con un link di categoria visto in home, `linkuni_debug`, rinomina `indirizzo | nome` in `linkuni_names`. crazyshit.com non è in `READY` (shock).

## Link universale — 1.2.1

- **1.4.1 — immagini:** `resolveUrl` codifica i caratteri fuori da ASCII stampabile. `getHeaders()` restituisce `Referer: <sito principale>/` solo con l'interruttore `linkuni_image_referer` (default spento): Mangayomi carica copertine e miniature con le intestazioni della sorgente, calcolate una volta e tenute in memoria (`_sourceHeadersCache` in `utils/headers.dart`), quindi un Referer per sito non è possibile e dopo un cambio serve riavviare l'app. Segnalato dall'utente: miniature grigie su jav.guru (da qui il sito risponde con la verifica Cloudflare, non provabile). Le immagini passano da `MClient` come le richieste dell'estensione.
- **1.4.0 — Webview:** Mangayomi apre nella Webview `source.baseUrl` (lista, errore) oppure `baseUrl + link.getUrlWithoutDomain` (scheda), e per le estensioni JS `baseUrl` è fisso (`sourceBaseUrl` in `javascript/service.dart`). Quindi `baseUrl` = pagina ponte su GitHub Pages, **ramo `gh-pages`** di questo repo (`index.html`, `404.html`, `.nojekyll`): tutti i link che l'estensione dà all'app finiscono con `#lu=<host>` (`tagLink`, tolto da `cleanLink`); l'app apre `<ponte>/<percorso>?<query>#lu=<host>`, GitHub serve `404.html`, che fa `location.replace("https://<host><percorso><query>")` e ricorda l'host in localStorage. `index.html` = elenco dei siti (recenti, poi `READY` copiato a mano: **se cambi `READY`, rigenera `index.html`** con lo script in scratchpad `pages/`). Provato con Playwright.
- **1.3.3:** `pickImage()` ha un ripiego: qualsiasi attributo `data-*|poster|srcset|content` con un'immagine, o `background(-image): url(...)`; vale anche per `<a>` senza `<img>`. Le intestazioni delle immagini in Mangayomi sono fisse per sorgente (`headers.dart`): niente Referer per sito; provato che le miniature dei siti `READY` si scaricano anche senza Referer.
- **1.3.1:** `pickImage()` sceglie tra tutte le `<img>` della scheda la prima non segnaposto (svg, 18plus, logo, blank, data:), attributi lazy prima di `src` (PornDig metteva prima l'icona 18+ con alt «Verify your age»). Nomi ripetuti 3+ volte nella pagina → titolo da un altro link o dallo slug. Copertina scheda: og:image, poi `thumbnailUrl`, `<video poster>`, `poster:`/`preview_url:`. Script `imgcheck.js` in scratchpad controlla immagini/titoli dei siti `READY`. Dall'Italia alcuni siti (Pornhub ecc.) possono chiedere la verifica dell'età: non si aggira, si fa nella WebView.
- **1.3.0:** interruttore `linkuni_random_site` (default spento). `sectionListing` a pagina 1 estrae un sito da `sites()` diverso dall'ultimo (`getString("linkuni_random_pick_<kind>")`), fino a 3 tentativi se errore o lista vuota; le pagine dopo usano quello salvato. La logica per sito è in `siteSection(site, kind, page)`.
- **1.2.3:** PornHat in `READY` è `it.pornhat.com` (provato). crazyshit.com non si aggiunge (sito shock: violenza e incidenti reali).
- **1.2.2:** in `READY` anche fetishshrine, ah-me, perfectgirls.xxx, pornmz, xfreehd (provati). Provati e non vanno: analdin, pornomovies (verifica), fapvid (verifica sui video), yeptube/vivatube (niente video), hclips, vjav, porndoe (solo JavaScript), hotmovs, pornktube (502).

- **1.2.1:** `unpackAll()` scompatta `eval(function(p,a,c,k,e,d)…)` e il testo scompattato si aggiunge all'HTML prima di cercare i video. `declaredCandidates()`: `contentUrl`, `og:video` con percorso tipo /get|stream|video…, e `file|src` dentro `sources:[`, `setup(`, `new Plyr`, `videojs(` anche senza estensione. `embedUrl` e `og:video`/`twitter:player` che sono pagine → letti come iframe. `fetchHtml` riconosce le pagine di verifica (403/503/429, titolo Loading/Just a moment/…, cf-chl, captcha) e chiede di passare dalla WebView (i cookie della WebView vanno all'estensione). Gruppi delle schede: solo i pezzi con una cifra diventano «*» (prima «category», «pornstar», «channel» finivano nello stesso gruppo). I «consigliati» della home si tolgono dai risultati solo se restano almeno 6 schede-video.
- Non si fa: pagine di verifica (si passa dalla WebView), link cifrati apposta (HentaiStream), siti solo JavaScript (txxx, hdzog, tubepornclassic, beeg, PornTube, porntop), DrTuber/Nuvid (`/player_config_json/` risponde `[]`).

## Link universale — 1.2.0

- **Siti già pronti (1.2.0):** costante `READY` ([url, nome]). multiSelect `linkuni_ready_<hash degli url>`, di partenza tutti spuntati tranne quelli in `getString("linkuni_ready_off")` (aggiornato a ogni lettura, così una nuova versione con siti in più non riaccende quelli spenti). `allSites()` = siti propri + pronti accesi; «Sito principale» ha chiave `linkuni_main_<hash di allSites>`.
- **Prove (9 novembre 2026):** script in scratchpad `batch.js <sito> <parola>` (Popolari, Recenti, ricerca, scheda, video). Non vanno: 4tube, noodlemagazine, gotporn, pornoxo, sxyprn, SpankBang, hanime.tv, fux, pornerbros, boundhub, animeunity (403/anti-bot); txxx, hdzog, tubepornclassic, beeg (app JavaScript, la pagina è vuota); DrTuber/Nuvid (video da `/player_config_json/` che risponde `[]`); porntop (embed con `{video_id}` da JavaScript); HentaiStream (link del video cifrato apposta, non si decifra).

- **Siti salvati (1.1.0):** impostazione `linkuni_add_site` (testo). `sites()` aggiunge i link nuovi (solo l'origine) a `getString("linkuni_saved_sites")`, ricordando l'ultimo testo in `linkuni_last_added` per non riaggiungere un sito tolto. Mangayomi salva la preferenza la prima volta e poi non ne aggiorna più le scelte (`getSourcePreferenceEntry`), quindi «Sito principale» (listPreference) e «Togli siti» (multiSelect) hanno chiave `linkuni_main_<hash>` / `linkuni_remove_<hash>` dell'elenco: cambia l'elenco, cambia la chiave. Il principale scelto è copiato in `linkuni_main_site`. `getSourcePreferences()` non chiama `get()`.
- **Popolari/Recenti:** link della home con testo «Più visti / Most viewed / Video migliori / Best / Top rated…» o «Più nuovi / Newest / Latest…» (priorità nell'ordine, esclusi utenti, categorie, album…), in cache `linkuni_sections`; se la pagina non ha schede prova `/best`, `/most-viewed`… o `/new`, `/latest-updates`…; Recenti vuoto → Popolari.
- **Ricerca nel sito:** filtro «Sito». Modulo GET della home con `q|s|k|search|keyword…`, ricerca JS `'/x?key=' + encodeURIComponent`, poi indirizzi comuni (`/search/{q}`, `?s=`, `/video/search?search=`, `?k=`, `/archive?search=`…). Accettato se almeno 2 schede contengono la parola (o 1 su ≤3); salvato in `linkuni_search_patterns`.
- **Schede:** `<a>` con `<img>`; `<article>/<li>` con immagine e link a parte (preferito quello non categoria); JSON nella pagina con `pageURL|url|link` + `title` + `thumbURL|image…` (xHamster). Ordine: prima il gruppo di link più numeroso, poi `SIDE_PATH` (categorie, tag, canali, album…). Titoli deboli («1080p», durate) sostituiti dal testo di un altro link alla stessa pagina. Pagina dopo: `rel=next`, «Next/›/Prossimo», link a pagina+1, oppure `"next":N` nel JSON → `?page=N`; gli href con entità (`&#x3D;`) vengono decodificati.
- **Video:** KVS `video_url`/`video_alt_url*` con `*_text`; AnimeWorld `/play/<serie>/<id>` → `/api/episode/info?id=` (`grabber`). Episodi anche da `data-episode-num` e link con solo il numero sotto la pagina della serie.

- Niente catalogo proprio: `search()` con un URL (anche senza `https://`) legge la pagina. In cima «▶ titolo» se la pagina sembra avere un video (og:type video, `<video>`, iframe di player, mp4/m3u8 trovati, o AnimeSaturn), poi le schede `<a>` con `<img>` dello stesso sito (ultimi due pezzi del dominio). Pagina successiva da `rel=next` o link «›/Next/Successiva», salvata in `getString("linkuni_next_pages")` (chiave `link#pagina`).
- Popolari/Recenti = cronologia (`getString("linkuni_history")`, max 60), scritta da `search` e `getDetail`. Testo senza link = filtro sulla cronologia.
- `getDetail`: og:title/og:image/og:description. Episodi = link «Episodio N / Ep N / …/ep-N» dello stesso sito; se almeno 2 contengono lo slug della pagina tengo solo quelli (altrimenti la home prende episodi di serie diverse); nessuno = un solo episodio «Video» con il link della pagina.
- `getVideoList`: link diretto → subito. AnimeSaturn (`/anime|episode/<serie>/ep-N`): `GET /api/watch/<serie>/ep-N` → `servers[].link` = `play.saturncdn.net/embed/<id>?token=&expires=` → `GET /embed/<id>/playlist?token=&expires=` → `d` = base64 XOR token = mp4 (come fa il loro player). Altrimenti: mp4/m3u8/webm nell'HTML (tolti `\/`), scartando quelli dopo chiavi/attributi immagine o anteprima (`og:image`, `data-mediabook`, `<img src>`, poster…) e gli URL `NOT_THE_VIDEO`; qualità dal nome dell'URL o da quality/label/height nello stesso oggetto JSON; m3u8 con più qualità nel nome = «Auto», messo primo. Poi fino a 8 iframe (niente pubblicità/YouTube) e link a player noti negli script: estrattori integrati di Mangayomi (`doodExtractor`, `streamTapeExtractor`, `voeExtractor`, `filemoonExtractor`, `streamWishExtractor`, `mp4UploadExtractor`, `okruExtractor`…), altrimenti si legge l'iframe (profondità 2).
- Limiti visti: SpankBang 403 (protezione, non si aggira); RedTube/YouPorn solo 360p (le altre qualità passano da `/media/mp4?s=` che vuole i cookie del browser); Eporner un mp4 senza qualità.

## AnimeWorld — 1.2.0, completo

Verificato dall’utente. Ordine (sort 0–7, Più recenti = 5), Stato, Lingua (Sub/Dub ITA), 45 generi. Non modificare.

## HentaiWorld — 2.8.0, completo

- **Raccolta Estremi (2.7.0):** `EXTREME` = bdsm, mind-break, tentacle, inflation, ugly-bastard, gangbang, monster, scat, watersports, horror (2.8.0) (serie per genere circa 89, 64, 139, 35, 113, 272, 196, 26, 110, …; esclusi bondage/x-ray/ahegao, troppo larghi). `extremeListing` legge tutte le pagine di ogni genere (`sort=views`, con stato/lingua del filtro, circa 50 richieste in parallelo), punteggio = somma di 100/serie_del_genere per ogni genere della serie (i rari pesano di più), parità = posizione migliore nei più visti. Cache un giorno in `getString("hentaiworld_extreme_cache")` (chiave con i filtri).

- **Più recente (2.5.0):** `/api/episodes?page=N&per_page=30` (JSON: `episodes[]` con `media_slug`, `media_title`, `thumbnail`, `created_at`), la stessa che usa la home. Una voce per serie; gli slug già mostrati nelle pagine precedenti sono in `getString("hentaiworld_latest_seen")`. `sort=latest` dell'archivio = serie per data di aggiunta, non per ultimo episodio. `getDetail` restituisce `imageUrl` da `og:image` (locandina) per sostituire la miniatura orizzontale.

- **Episodi (2.3.0):** miniatura da `article.episode-item img`; data da `"uploadDate"` (JSON-LD) nella pagina `/watch/<slug>`, letta in parallelo per i primi 24 episodi.
- **Filtri (2.4.0):** `genre[]` e `language[]` multipli = OR (Yuri 189 + Milf 153 → 317 = unione). Nessun parametro per escludere. Anche `status[]`, `year[]`, `type[]` esistono nel modulo del sito.

- **Ricerca per genere (2.2.0):** `/archive?search=` cerca solo nei titoli (e per sottostringa: «yuri» trova «Ayuri»). Se il testo cercato è uno slug o un nome di `GENRES` e nessun genere è scelto nei filtri, `search()` usa `genre=<slug>` al posto di `search=`. `search` e `genre` insieme danno 0 risultati, quindi non si combinano.

Verificato. Pagine `/archive` con `search=`, `sort=`, `genre=`, `status=`, `language=sub_ita|sub_eng|dub_ita`. Trama da `div.entry > p`, episodi da `#episodes-grid article.episode-item`, mp4 da `videoUrl` in `/watch/`. Non modificare.

## HypnoTube — 1.1.8

- Popolari `/most-viewed/`, Recenti `/most-recent/`. Pagina 2 diversa dalla 1.
- Ordine: Recenti, Più visti, Più votati, Più commentati, Più lunghi, settimana (`/top-rated/week/`), mese (`/top-rated/month/`), Casuale.
- Categorie in cima, solo canali esistenti: Music PMV, Hypnosis, Sissy Training, Captions, Chastity, Asian. Categorie principali: Gooning = canale `91/gooning`; Poppers e Blackedraw = ricerca.
- Preset: Sissy Hypno, Egirl PMV (`egirl`), Lingerie e Tacchi, Chastity, BNWO. Durata minima da `span.time` (se svuota la pagina, la pagina resta).
- Ricerca: POST `searchgate.php`, `q` codificato una sola volta (spazio → `+`). Se la risposta è l’age-gate, POST JSON del sito (`timeZone`, `languages`) e GET con Referer `searchgate.php`. Pagina N = `pageN.html`. Tra due ricerche passano 10 secondi; «Search error» aspetta 10 secondi e riprova una volta. Liste, schede, playlist e `getVideoList` non aspettano.
- Senza cookie la lista finisce sull’age-gate. Una POST all’age-gate salva `PHPSESSID` e le chiamate dopo lo riusano.
- Scheda: `author` è il nome di `a.name_normal`. Il primo genere è `@nome`. In barra, `@nome` cerca gli account (`type=members`) e apre `/user/<slug>/`. La pagina utente non ha un ordine.
- Generi dopo `@nome`: primi 3 tag (`div.tags-block`) più `a.link12`. Stats in cima alla trama. Capitolo `Episodio 1` con miniatura `og:image` se è un URL http. `getVideoList` → mp4.
- Playlist: `/playlists/`, Più visti `/playlists/views/`, Più votati `/playlists/rating/`, Casuale. Scheda `/playlist/<id>/<slug>/` con `Episodio N - titolo` e miniatura http. Più lunghi non esiste: resta l’elenco recenti. In playlist non c’è una data sull’episodio.
- Filtro **Profili**: `getDetail` salva l’uploader in `SharedPreferences` (`hypnotube_recent_profiles`), ultimi 3, senza doppioni, il più recente per primo. Voce «Nessuno» più quei nomi. Sceglierne uno equivale a `@nome`.
- **Popular a sorpresa** (impostazione, accesa di default): a `page=1` sceglie un ordine di lista (`/most-viewed/`, recenti, votati, lunghi, settimana, mese, casuale) o, più di rado, un canale in cima al filtro. Non usa la ricerca a 10 secondi. La scelta resta per `page>1`; alla riapertura (`page=1`) ne esce un’altra. Spento, Popolari torna a `/most-viewed/`.

## HypnoTube — paginazione (1.4.1)

«Casuale» (liste, playlist, ricerca): a pagina 1 si sceglie una pagina di partenza e la si salva con `setString` (`hypnotube_list_random`, `hypnotube_playlist_random`, `hypnotube_search_random`, formato `percorso|pagina`), poi pagina N = partenza + N - 1. Lo stato va salvato e non tenuto in memoria perché l'app può ricreare l'estensione tra una pagina e l'altra. Playlist: gli id già mostrati per la stessa lista (`hypnotube_playlist_seen`, chiave `pl|testo|ordine`, ultimi 600) vengono saltati; con ricerca/categoria, pagina > 1 vuota = fine lista (prima ripiegava su `/playlists/` e mescolava).

## HypnoTube — ordini dentro canali e ricerca (1.3.0)

Canale: `/channels/<id>/<slug>/` + `views/`, `rating/`, `longest/` (+ `pageN.html`); `most-viewed/`, `top-rated/` lì sono ignorati. Ricerca: `/search/videos/<q>/` + `newest/`, `views/`, `rating/`, `longest/`; la pagina ordinata va chiesta dopo la pausa di 10 s (`paceSearch`), altrimenti torna vuota. Tabelle `CHANNEL_SORT` e `SEARCH_SORT`. «blacked» al posto di «Blackedraw» (12 video).

## Più recente = novità della home (verificato)

- AnimeWorld 1.5.0: `/updated?page=N` (= «Ultimi Episodi» della home; i link sono agli episodi `/play/<serie>/<ep>`, si tiene `/play/<serie>`, una volta sola anche tra pagine: `getString("animeworld_latest_seen")`). Prima `/filter?sort=5` = serie per data di uscita.
- HentaiWorld 2.5.0: `/api/episodes` (vedi sezione HentaiWorld).
- HypnoTube: `/most-recent/` = «Latest Video Content» della home (stessi video, stesso ordine). PMVHaven: `sort=-uploadDate` e `-releaseDate` danno lo stesso ordine della home.

## AnimeWorld — episodi (1.4.0)

Nessuna data/miniatura nella pagina e nessun server alternativo (oggi solo «AnimeWorld Server»; `alt=1` dà lo stesso file; la sezione `div#download` usata da altre estensioni non esiste più). Date e miniature da AniList: id da `a[href*="anilist.co/anime/"]`, POST `https://graphql.anilist.co` con `airingSchedules(mediaId, sort: EPISODE_DESC, notYetAired: false)` (ultimi 50) e `streamingEpisodes` («Episode N - Titolo», miniature Crunchyroll). Senza dati: copertina `div.thumb img`. Jikan (MyAnimeList) dal container non risponde.

## Stato delle schede (Mangayomi 0.9.95)

Mangayomi legge `status` così: 0 in corso, 1 finito, 2 in pausa, 3 cancellato, 4 pubblicazione finita, altro sconosciuto. L'opzione «salta le serie finite» dell'aggiornamento libreria salta solo 1. Video singoli = 1, playlist (PMVHaven, HypnoTube) = 0, AnimeWorld/HentaiWorld dallo stato del sito.

- **HypnoTube qualità (1.1.9):** la pagina video ha `sources: [{src, size}]` per Plyr; senza accesso c'è solo 480 (`_m.mp4`), Plyr dichiara `options: [720, 480]`. `getVideoList` restituisce tutte le sources, la più alta per prima, con fallback su `<source>`.

## Accesso salvato (HypnoTube 1.2.1, PMVHaven 1.4.1)

**Due archivi diversi in Mangayomi:** `new SharedPreferences().get(key)` legge le impostazioni della sorgente (`getSourcePreferences`); `getString/setString` è un archivio interno separato. Utente/password si leggono con `get()` (`settingValue`), la sessione salvata sta in `getString/setString` (`readPref`/`writePref`). In 1.2.0/1.4.0 le credenziali si leggevano con `getString` e risultavano sempre vuote.

Attenzione (Mangayomi `MCookieManager`): se la richiesta ha già un header `Cookie`, l'app **non** aggiunge i cookie della WebView. Quindi il cookie del login salvato va gestito dall'estensione, e senza credenziali non si manda nessun Cookie proprio (PMVHaven) per lasciare valido l'accesso dalla WebView.

- **HypnoTube:** POST `/login` form `ahd_username`, `ahd_password`, `Submit=Login` con `new Client({followRedirects:false})`. Riuscito = 302 verso `/my-profile` + `Set-Cookie: PHPSESSID` (Max-Age 3 giorni), salvato in `hypnotube_session`. Loggato = c'è `href=".../logout"` nella pagina. `getVideoList` rifà il login una volta se la pagina non è da loggato. Verificato su sito vero con un account gratuito: da loggato `sources` ha 480 (`_m.mp4`, 640×360) e 720 (`.mp4`, 1280×720, verificato con ffprobe).
- **PMVHaven:** Better Auth. POST `/api/auth/sign-in/email` JSON `{email, password, rememberMe:true}`; errore = 401 `INVALID_EMAIL_OR_PASSWORD`; successo = cookie `better-auth.session_token` / `__Secure-better-auth.session_token` (+ `session_data`), salvati in `pmvhaven_session`. Login solo da `myProfile` quando `/api/auth/session` non dà un utente. Nessun captcha. Successo **non** verificato con un account vero (verificati solo l'errore e la lettura dei cookie).

## PMVHaven — 1.6.0, profilo confermato da Adam

**Estremi (1.6.0):** `includeExtreme=true` su `/api/videos` e `/api/videos/search` = solo video con `hasExtremeContent` (2.468; `excludeExtreme=true` li toglie). Si combina con tags/sort/durationMin. `/api/videos/trending` non ha il campo: con Estremi + Di tendenza si usa `/api/videos?sort=-views&includeExtreme=true`.

**Filtri video (1.5.0), verificati sull'API:**
- `/api/videos?tags=X` filtra **solo con `expandTags=false`** (altrimenti allarga ai tag simili e restituisce tutto). Più tag: `tags=a,b&tagMode=AND&expandTags=false`. Con questo tutti i sort funzionano: `-releaseDate`, `releaseDate`, `-bayesianRating`, `-views`, `-likes`, `-duration`, `duration`, e `durationMin`.
- `/api/videos?q=` ignora `q`; `/api/videos/search?q=` cerca nel testo: sort validi `-uploadDate`, `uploadDate`, `-views`, `-likes`, `-bayesianRating`; **la durata non si ordina** (si ordina la pagina). `q` + `tags` insieme: il sito ignora `q`, quindi con un testo vale solo il testo.
- `trending=true` su `/api/videos` è ignorato. Tendenza vera: `/api/videos/trending?period=24h&limit=100` (7d/30d → 500; `page` ignorato).
- Nomi di tag esatti: egirls (non egirl), captions, stockings, high heels. Preset: sissy+hypno, egirls+pmv, lingerie, chastity, bnwo. Playlist: testo in `PLAYLIST_TEXT` (scelto per pertinenza dei nomi).

- **Playlist per categoria (1.4.2):** `/api/playlists/search?q=` cerca nel **nome** della playlist (Elasticsearch, `meta.total`/`hasMore`). Conteggi verificati: blacked 941, gooning 950, poppers 1117, pmv 7141, hypno 1421, sissy 1496, bnwo 1268, stocking 29 (stockings 12), heel 71 (heels 33), lingerie 19. Oltre l'ultima pagina la risposta è vuota: si restituisce lista vuota (prima ripartiva dalle playlist recenti, all'infinito).

- **Qualità (1.3.0):** `/api/videos/{id}` dà `hlsVariants` (playlist .m3u8 per 360p…2160p), `hlsMasterPlaylistUrl` e `videoUrl` (mp4 originale, anche 1–2 GB). `getVideoList` restituisce tutte le varianti + Auto (master) + Originale, con in testa quella della preferenza `pmvhaven_quality` (default 720; «max» = la più alta, aggiunta in fondo alla lista perché l'app salva la posizione della voce scelta). Il capitolo ora salva l'id del video, non l'mp4; un URL mp4 vecchio dà solo «Originale».

`tags=` sulla lista non filtra (`gooning` e `poppers` hanno gli stessi id). Categoria, preset e categorie principali usano `/api/videos/search?q=`.

- Sezioni: Tutti (`-releaseDate`), Di tendenza (`trending=true&sort=-views`), Popolare (`-likes`), tag HMV, TikTok, Hypno, Korean BJ.
- Un solo filtro **Ordine** per video e playlist. Video: `-releaseDate`, `releaseDate`, `-bayesianRating`, `-views`, `-likes`, `-duration`, `duration`, Casuale (pagine 1–10). Playlist: `-createdAt`, `createdAt`, `-bayesianRating`, `-views`, `-likes`. Più lunghi sulle playlist usa `-views` e poi ordina la pagina per numero di video; Più corti usa `createdAt` e ordina per il conteggio crescente. Casuale è una pagina a caso tra 1 e 10, e se è vuota torna ai recenti. Non esce una lista vuota.
- Categorie principali: Gooning, Blacked (era Blackedraw: 6 playlist contro 941), Poppers e, in più, **Mai visti**. Mai visti non è una ricerca: nasconde i video già aperti. `getDetail` salva l’id in `SharedPreferences` (`pmvhaven_seen_ids`), ultimi 500, il più recente per primo. Vale nella ricerca, non nei tab Popolari e Recenti, che non ricevono i filtri. In cima a Categoria i termini verificati (PMV, Hypno, Sissy, Egirl, Blonde, BNWO, Caption, Ahegao, Stockings, Heels, Lingerie, e il resto del filtro).
- Preset: Sissy Hypno, Egirl PMV, Lingerie, Chastity, BNWO. Durata minima `durationMin` (10 / 20 / 45 minuti).
- Scheda video: `author` = `uploader` (niente «Di …» in trama). Primo genere `@uploader`, poi 3 `top5Tags` e gli altri tag. Trama con durata, voto like/(like+dislike) e visualizzazioni. Capitolo `Episodio 1` con `thumbnailUrl` http e `dateUpload` solo se è una stringa di cifre (millisecondi). `getVideoList` → mp4.
- Barra `@nome`: `GET /api/videos?uploader=<nome>`, unito all’ordine video (`sort`) quando non è Casuale. Verificato con nightlyload e Interceptor.
- Filtro **Profili**: stessi ultimi 3 di `getDetail`, chiave `pmvhaven_recent_profiles`. Sceglierne uno equivale a `@nome` e usa lo stesso `sort`.
- **Popular a sorpresa** (impostazione, accesa di default): a `page=1` sceglie un ordine dell’API (recenti, vecchi, votati, visti, apprezzati, lunghi, corti, casuale) o, più di rado, una categoria in cima al filtro (`/api/videos/search?q=`). La scelta è salvata e riusata per `page>1`; alla riapertura ne esce un’altra, diversa. Spento, Popolari resta `sort=-views`.
- **Tipo = Il mio profilo** (confermato sull’account gloria7288): `GET /api/auth/session`, poi `GET /api/users/{id}/favorites?sortBy=added&sortOrder=desc` e i repost di `GET /api/users/{id}/posts` (`isRepost`). Si uniscono, si tolgono i doppioni per id (`id` o `_id`, anche video annidato) e i più recenti stanno prima. Senza cookie di login la lista dice di accedere dalla WebView. I Mi piace a cuore non hanno un elenco: `/api/videos/{id}/like` è solo il toggle. `/api/user/favorites` non è la lista della scheda profilo.
- Playlist: link `/playlists/<id>`. Ordine: recenti, vecchi, visti, valutazione, apprezzati, Casuale (pagine 1–10). Scheda: `GET /api/playlists/<id>?page=1&limit=50`, episodi da `data.videoDetails`, miniatura http, data in millisecondi. `fetchAll=true` non si usa: su una playlist grande la risposta è decine di MB e va in timeout.
- 236 playlist e 4880 episodi controllati: nessun campo che faccia scattare il riquadro grigio. Si salta solo il video senza id. Una data ISO già salvata nell’app resta grigia finché non si toglie la serie e la si riapre (`dateFormat` fa `int.parse`).

### Tolto

- **A-Z e Z-A.** `sort=name` riempie le prime pagine di nomi null o di soli spazi.
- **Più video.** `sort=-videoCount` restituisce la stessa prima pagina di Più recenti.
- **Raccomandato.** `personalizedOnly=true` senza login restituisce 0 video.

## Come verificare

1. `node --check src/<file>.js` e il parse di `anime_index.json`.
2. HTTP con lo User-Agent del file. Non aggirare Cloudflare e non cambiare User-Agent.
3. HypnoTube: almeno 10 secondi tra una ricerca e la successiva. Non ripetere `searchgate` in raffica.
4. Push su `main`. In app: Browse → refresh repository → aggiorna la sorgente.

- **1.4.12 (10 novembre 2026):** `READY` + sexu.com, pornrewind.com. Provati e scartati: fpo.xxx, hdtube.porn, javbangers (lista e miniature sì, i link video rispondono 403/404), mylust (alcune qualità 410), tubev.sex (qualità dubbie 250p/100p), iceporn, javtiful, pornhits, pornxp, pornheed, pornjam, pornburst, xxxvideo.link, porntn (nessun video), bdsmx.tube, javfinder, javmost, vxxx, manysex, sexo.com (lista vuota), 4kporn, fapcat, fuqer, porndish, yourlust (verifica anti-bot), bdsmdoe (502). theporndude.com risponde 403.

- **1.4.13 — attenzione ai test:** da questo ambiente cloud ogni richiesta esce con un IP diverso (6 IP su 6 richieste). I siti KVS (fpo.xxx, javbangers…) legano `get_file` all'IP della pagina, quindi da qui il video risponde 403 ma sul telefono (un IP solo) funziona. Per provarli serve pagina e video sulla stessa connessione: `python3 -I scratchpad/kvs/same_ip.py <host>` (requests.Session, tunnel riusato). Aggiunti fpo.xxx, javbangers, tubev.sex. `NOT_THE_VIDEO` scarta `/vp/<n>/` e `/p320-180.mp4` (anteprime TubeV). Video doppi tolti per URL senza query; `qualityOf` ignora numeri fuori 144–2160. hdtube.porn: 404 anche con lo stesso IP; mylust: link variabili, alcuni 410.

- **1.4.14:** `withLazyList(html,url)`: se ci sono meno di 6 schede «da video» (numero o slug lungo nel link) cerca nello script `fetch('…ajax|load|list|more|page…')`, `$.get`, `axios.get`, fa la richiesta (stesso sito, Referer pagina) e aggiunge l'HTML (JSON → campo html/content/data/items). Usata in `listing` e in `getDetail`. `getDetail`: pagina senza video e con 3+ schede → le schede diventano episodi (categorie, attrici). `videosFromHtml`: attributi `data-embed|src|link|url|video|server|href|player|iframe` in base64 che decodificano in un URL → iframe da seguire (javhd.today: cloudwish.xyz e mycloudz.cc, packer + JW Player → master.m3u8 trovato; da qui il CDN non risponde, IP che cambia). Bandierine: nomi `xx-YY` / `xxxx-YY` e immagini `/flags/` scartati.

- **1.4.15:** `isJavSite(url)` (host con jav, tokyomotion, avhwa, sextb, 7mmtv, missav, supjav, mythav). `getFilterList`: «Sito» = siti non JAV, «Sito JAV» = «— (usa «Sito»)» + siti JAV, sempre state 0. `siteFromFilters`: Sito JAV > 0 vince; poi Sito se state > 0; altrimenti `sites()[0]` (sito principale, anche JAV).

- **1.4.16:** `CATEGORIES` ([nome, parole]) → filtro «Categoria» uguale per tutti i siti (value = indice). `categoryChoice(filters)`; `categoryUrlFor(site, words)`: categorie in cache `PREF_NAV`, poi home e `/categories/` (`noteCategories`), poi link della home con ultimo pezzo = parola (`/big-tits/`, `-12`); nessuna → ricerca della parola; con testo → testo + parola. L'URL della categoria per le pagine dopo è in `PREF_NEXT` (`cat:<sito>|<parola>`). `dropSideCards()` in `listing`: con ≥6 schede non-categoria toglie quelle con `SIDE_PATH`, `isCategoryPath` o percorso di una sola parola-trattino senza query. «Sito» e «Sito JAV» hanno «—» come prima voce (state 0); `siteFromFilters`: JAV > 0, poi Sito > 0 (indice − 1), poi `sites()[0]`. `resolveUrl` corregge `hhttps://`. La vecchia `categoryPick` (URL del sito principale) resta per compatibilità ma il filtro non ne produce più.

- **1.4.17 — velocità:** `fetchPage(url)` tiene in memoria la pagina del video 3 minuti (scheda e player la chiedono a pochi secondi). `getDetail` con un solo episodio = la pagina stessa chiama `startPrefetch(link)` (promessa di `resolveVideos` in `this._prefetch`, 4 minuti); `getVideoList` aspetta quella promessa al massimo 12 s, altrimenti `resolveVideos` da capo. `videosFromHtml`: iframe in parallelo, risultato dopo 1,2 s dal primo player che dà video o comunque dopo 9 s (`setTimeout` esiste in flutter_qjs: `javascript_runtime.dart` `_setupSetTimeout`). `base64Decode`: `charAt` oltre la fine dava `indexOf("") = 0` → caratteri nulli in coda (rompeva i server base64 di javhd.today).

- **1.4.18 (revisione del codice):** `video()` usa `playerHeaders()` = headers + `User-Agent: UA` (in Mangayomi 0.9.95 il player riceve solo `video.headers`: `playback_media.dart` → `Media(url, httpHeaders)`; senza UA mpv manda il suo). `sites()` = memo 1,5 s di `computeSites()`; `debugOn()` memo 3 s. `cardsOf` = memo (ultime 4 pagine, confronto url+html, restituisce copie) di `computeCards`. `categoryUrlFor` = cache 3 giorni in `getString("linkuni_cat_urls")` (anche risultato vuoto) di `findCategoryUrl`. `searchUrl`: moduli insieme, poi gruppi di 4 in parallelo. `siteSection`: `kindTries` in parallelo. `getWithRetry` (1 nuovo tentativo dopo 700 ms, poi messaggio chiaro) in `fetchHtml`. `normCatUrl` non toglie più la barra finale (causava 404 e ricerca fallita su pornid/pornwhite/fetishshrine/porntrex); listing di categoria in try → ricerca normale. `saturnVideos` JSON protetto. `siteOf` gestisce co.uk/com.co ecc. FapSter tolto da `READY` (rimanda a fhgte.com o 404).

## Chaturbate — 1.0.0 (10 novembre 2026)

- Estensione separata (l'utente la voleva fuori da Link universale). `baseUrl` = chaturbate.com, link relativi `/<nome>/`: la Webview apre la stanza vera.
- Elenco: `GET /api/ts/roomlist/room-list/?limit=60&offset=…` con `genders=f|c|t|m`, `hashtags=`, `keywords=`, `new_cams=true` (Recenti). JSON `rooms[]` (username, img, num_users) e `total_count`. Popolari = genders=f.
- Diretta: `GET /api/chatvideocontext/<nome>/` → `room_status` (public/private/hidden/group/away/offline) e `hls_source` (master llhls.m3u8 con token). 404 = stanza inesistente. Video con Referer, Origin e User-Agent.
- Provato il 10/11/2026: liste, pagine, hashtag, coppie, ricerca, link incollato, scheda, master.m3u8 risponde 200. Stripchat: da qui Cloudflare con captcha già sulla home (403), non provabile.

- **Chaturbate 1.1.0 — account:** login nella Webview (baseUrl = chaturbate.com); i cookie della Webview passano all'estensione (`MClient` → `getCookiesPref`). Seguite: stessa `room-list` con `follow=true` (+ `offline=true`), come fa il sito (`r[showType]=!0`, showType «follow»/«offline» da `followed-cams`). Senza login il sito ignora `follow` e manda la lista normale con `is_following: false` → messaggio «accedi». Preferenza `cb_popular_follow`. Non provato con un account vero.

## Stripchat — 1.0.0 (10 novembre 2026)

- stripchat.com da qui = Cloudflare con captcha (403). **go.stripchat.com/api/models** (API partner) risponde senza Cloudflare: `?limit=60&offset=&tag=<genere>[/<categoria>]&isNew=true` → `models[]` con `username, id, status, viewersCount, snapshotUrl, previewUrlThumbBig, stream{url, urls{240p,480p,original}}`. `tag=girls/<x>` provato per milfs, mature, asian, latin, ebony, white, big-tits, small-tits, curvy, bbw, petite, hairy, squirt, anal, lovense, bdsm. `username=` è ignorato: la ricerca guarda le prime 5 pagine. Link `/<nome>#id=<id>`; la scheda usa la modella vista in lista (< 2 min) o la cerca nelle prime 3 pagine di ogni genere.
- Video: master `edge-hls.saawsedge.com/hls/<id>/master/<id>_480p.m3u8` con righe `#EXT-X-MOUFLON:PSCH:v2:…` (ignorate dal player); la variante `playlistType=standard` ha pezzi mp4 normali, scaricati con 200 `video/mp4`. Non c'è decifratura nel codice.
- Account Stripchat: non fatto (serve l'API del sito principale, dietro Cloudflare: non provabile da qui).

- **Chaturbate 1.2.0:** `countries=IT` della room-list risponde vuoto (total null); `hashtags=italian` sì (11 stanze, il Paese è spesso nascosto). Elenchi filtrati su `current_show === "public"` (tranne seguite offline). Qualità separate non fatte: master LL-HLS con audio in `#EXT-X-MEDIA TYPE=AUDIO` a parte; in Mangayomi 0.9.95 le tracce audio esterne si prendono solo dal primo video (`firstVideoForTracks` = `_firstVid`), quindi una variante da sola resterebbe muta.
- **Stripchat 1.1.0:** `tag=girls/<paese>` provati (italian 17/20 dall'Italia; british, korean, thai ignorati). Due tag insieme (`girls/italian/milfs`, ecc.) = ignorati → Paese ha la precedenza. `watchable()`: status public + stream; sotto girls tolte `maleFemale` se restano ≥ 10; senza Paese/Categoria due pagine API per pagina dell'app. Preferite: GET `/favorites` con i cookie della Webview → `window.__PRELOADED_STATE__`, utente da `data.user`, elenco = array più lungo di oggetti con username+id (non provato, Cloudflare). `streamById(id)`: `edge-hls.saawsedge.com/hls/<id>/master/<id>_auto.m3u8` (provato 200), poi `_480p`, poi doppiocdn.

- **Qualità (10/11/2026):** Chaturbate, 14 stanze: 12 con 1080p nel master pubblico, 2 con 720p; mpv apre la variante più alta. Etichetta «fino a Np» dal master (1.2.1). Stripchat: le modelle trasmettono spesso 1080p/1440p, ma il master pubblico `_auto`/`_480p` ha solo 480p e 240p. Un suffisso non documentato (`_160p`) restituisce la sorgente a 1440p: **non usato**, perché non è offerto dal sito al pubblico (probabilmente qualità per utenti registrati/abbonati).

- **Chaturbate 1.3.0 — qualità:** preferenza `cb_quality` (auto default). Non auto: `variants()` legge il master (STREAM-INF + AUDIO di gruppo da `#EXT-X-MEDIA TYPE=AUDIO`), video ordinati con prima la qualità ≤ scelta, ognuno con `audios: [{file: audio del primo, label}]` (l'app usa le tracce audio del primo video per tutti), niente master nella lista (audio doppio). Provato con ffmpeg: variante 1080p/720p + chunklist audio → mp4 con video e audio. Non provato nel player dell'app.

- **Stripchat 1.2.0 — HD con l'account:** preferenza `sc_account_hd` (default spenta). `accountStreams(user)`: GET `/api/front/v2/models/username/<nome>/cam`, poi la pagina `/<nome>`, con i cookie della Webview; prende gli URL `.m3u8` presenti nella risposta (solo quelli dati dal sito), ne legge le varianti (NAME/RESOLUTION) e le mette prima solo se ce n'è una > 480p. Provato solo con risposte finte (Cloudflare da qui). Il suffisso `_160p` (sorgente senza account) resta non usato.

- **11/11/2026 — Italia:** dall'Italia Chaturbate risponde alle API con la pagina «Verify your age — Visitors in Italy must verify their age» (Yoti / Face Scan / AgeKey; scade con l'inattività). Obbligo di legge: **non si aggira**. Le estensioni riconoscono la pagina (HTML al posto del JSON, o 401/403/451 con testo di verifica età) e dicono di completarla nella Webview. Da qui (USA) le API rispondono normalmente, quindi i test cloud non vedono questo caso.

- **Link universale 1.4.21:** utente (Italia, 5G): Pornhub resta a caricare (scheletri grigi) finché non apre la Webview, poi va. Dal cloud funziona. Aggiunti `timed()` (35 s liste, 60 s ricerca) e `noteResponse()` in `getWithRetry`: l'errore dice la richiesta in attesa e l'ultima risposta. Attendere lo screenshot prima di toccare altro. Se è una pagina-controllo del browser (es. cookie calcolato in JS) NON risolverla nell'estensione.
- **Link universale 1.4.20 — giro completo (12/11):** 63 siti READY (senza jav.guru) con `batch.js love` + `vcheck.js`: tutti liste/ricerca/video trovati. 403/410 dei KVS = IP che cambia nel cloud; con sessione unica (`sameip3.py`) 206 per anysex, sexvid, pornid, porngo, xxxfiles, fetishshrine, fpo, pornwhite, zbporn. Dubbi solo dal cloud: Eporner (gvideo 403; il player vero usa xhr/video con hash: NON ricostruito, controllo bloccato), HQporner (bigcdn 404), PornMZ (twimg 403). MegaTube: link di ricerca senza «/» → 404; `fetchPage` riprova con «/». TubeV: la ricerca a volte dà prima una categoria. Sexu: ricerca non trovata.
- **Link universale 1.4.19:** READY + HentaiMama, Hentaigasm, HentaiStream, HentaiFreak (batch: liste, ricerca, episodi, video 206 mp4). `ajaxPlayers()` in `videosFromHtml`: DooPlay `get_player_contents` (HentaiMama) e `doo_player_ajax` (data-type/post/nume) via admin-ajax POST, iframe risultanti messi in testa ai frame. Anti-bot (solo Webview): hentaihaven.xxx, hanime.tv, ohentai.org, muchohentai.com. Senza video: hentaihaven.com, watchhentai.net, xanimeporn.com. `index.html` del ramo gh-pages rigenerato da READY.
- **Stripchat 1.3.19:** Ricerca. Prima si scorrevano le prime pagine di `stripRanking` e si teneva il nome solo se era tra quelle e con preset ≥720: `DianaGlow_` non è lì, quindi la ricerca non la trovava. Il sito usa `GET /api/front/v4/models/search/suggestion?query=` (nel JS: path `/v4/models/search/suggestion`). Provato su ita: `DianaGlow_` è il primo, `public`; `stay_with_alice` è il primo (`p2pVoice`); `Sara` restituisce 12 nomi (i primi da qui sono offline). `offset` non cambia la pagina, quindi una sola risposta da 60. Se la chiamata fallisce o è vuota, errore, non lista vuota. Più recente. L'endpoint `filterGroupTags=[["recommended"]]&sortBy=recommendedScore` c'era, ma `keepListed` toglieva chi ha solo 480p: da qui le prime vere sono TheCandyShow, Maddy_Rouse_, Yessica_Navarro (solo 480p) e dopo il filtro restavano tiffany_johnson11, Threesome-no-mercy, Lavanya_luv. Il filtro su questa lista è tolto, come il ripiego `isNew` dell'API partner. Da ospite SaraBlack-, LeylaBunny, Alice_Night, Ariel_Morris non sono in quei 60: è la lista con login. Popolare, consigli, preferiti e ricerca passano da `ensureSession()` (config/initial su ita, poi stripchat.com, con csrf solo se c'è l'utente). Se user è no, in cima all'elenco: `Ospite · versione · host · user=no`. `node --check` ok. Account di Adam non verificato.
- **Stripchat 1.3.18:** Preferiti. La pagina HTML può dire `user: null` anche se il nome `stripchat_com_sessionId` è tra i cookie: da ospite quel nome non basta, e il sito (codice della pagina) riconosce l'accesso con `GET /api/front/v3/config/initial` (utente + csrf) e `/api/front/v3/config/dynamic` (`hasFavorites`, eventuale jwt). Si prova prima `ita.stripchat.com` (la Webview di Adam è lì), poi `stripchat.com`. Se lo stesso nome di cookie è ripetuto, si rimanda l'ultimo valore non vuoto; se ancora ospite, si riprova solo con i cookie di sessione/csrf/family. Con l'utente, la richiesta dei preferiti porta `X-Session-CSRF` e `X-Session-Verify` come fa il sito. Nessun valore di cookie nel messaggio: solo nomi, se il valore è vuoto o presente, doppioni, csrf sì/no, family sì/no. Da qui, senza login, config/initial ha `user: null` e i preferiti sono `models: []`. Non verificato con l'account di Adam. Popolare. Da questa rete, con lingua italiana, `topStreamsModels` inizia con Angelene503, Jassmine3, INTRUDERS20… Clara_italian e KiraRebyt stanno molto più in basso (circa 23–27) e restavano in cima solo perché il filtro ≥720 toglieva le prime, spesso solo 480p. Quel filtro su Popolare è tolto: si tiene l'ordine del blocco, solo stanze `public` e in diretta. Niente ripiego sull'API partner. LalaRoze non è nel blocco da ospite: è la lista con login. `node --check` ok.
- **Stripchat 1.3.17:** `baseUrl` resta `https://stripchat.com` (id sorgente `7720431957` invariato: Mangayomi non la vede come sorgente nuova). Link delle stanze restano `/nome#id=`, quindi la Webview apre `stripchat.com/nome`. Referer e Origin sono `stripchat.com`. API (home v2, recommended, favorites, models, ricerca nome, preset) partono da `https://stripchat.com` e passano a `ita.stripchat.com` solo se la prima non risponde o non dà JSON. Provato da qui: `GET https://stripchat.com/api/front/models?limit=1&primaryTag=girls` è 200 JSON. `node --check` ok.
- **Stripchat 1.3.16:** Copertine: nel JSON di `topStreamsModels` non ci sono URL assoluti, solo `snapshotTimestamp` + `id` e path `/previews/…`, `/avatars/…`. L'anteprima viva è `https://img.doppiocdn.com/thumbs/<snapshotTimestamp>/<id>` (LeaLyenn, 200 `image/webp`, RIFF). `thumb()` usa quella, poi un URL http già pronto. Niente avatar: i path relativi restavano grigi. Popolare: i nomi di Adam (Clara_italian, Alexy_centoxcento, luanaxx99, IrynaAss) sono il blocco Featured `topStreamsModels` filtrato ≥720, non il fallback partner. Da ospite non contiene LalaRoze: quella lista arriva solo con il cookie di sessione. Più recente resta `filterGroupTags=[["recommended"]]`. Preferiti: Chaturbate non si copia. Lì funziona perché `baseUrl` è chaturbate.com, l'estensione chiama l'API JSON senza header Cookie proprio (li aggiunge l'app) e il cookie di login è tra quelli copiati dalla Webview; si provano base e host italiano. Su Stripchat il messaggio di Adam ha 41 cookie (firstVisit, localeDomain, alreadyVisited, accordo) e **sessione=NO** (`user=null`, `jwt=no`): manca `stripchat_com_sessionId`, che è HttpOnly e Mangayomi 0.9.95 spesso non lo copia. Senza quello l'API `/models/favorites?sortBy=bestMatch&mlfv=false` resta vuota su ogni host. Ora si prova prima stripchat.com (baseUrl, l'URL che nel browser dà i preferiti), poi ita e www; la diagnosi mette i nomi di sessione in cima, senza valori, e non dice più «accesso visto» se l'utente nell'HTML è null. `node --check` ok. Non provato sull'iPhone.
- **Stripchat 1.3.15:** Popolare = blocco `topStreamsModels` di `GET /api/front/v2/models?primaryTag=girls&limit=24&topLimit=…&mlfv=false&…` (in inglese il titolo del blocco è «Featured Free Sex Cam Shows»). Da ospite, 10/11 sera, quel blocco non contiene LalaRoze/batmancatwoman17: quei nomi sono la versione con login; i cookie della Webview partono da soli con la richiesta. Con `topLimit=61` da ospite restano 13 stanze public+live e preset ≥720 (prima ItalianGirl); con 120 ne restano 38. Si alza `topLimit` di 60 alla volta, massimo 8 volte. Più recente = `GET /api/front/models?limit=60&offset=&primaryTag=girls&filterGroupTags=[["recommended"]]&sortBy=recommendedScore&mlfv=false&…` (il See all di `/girls/recommended`), pagine con offset. Da ospite i primi non sono SaraBlack-/Mili_Joy. Stessi filtri live pubblico e preset ≥720; se il campo manca la stanza resta. Preferiti live: `/api/front/models/favorites?offset=&sortBy=bestMatch&limit=60&mlfv=false` su stripchat.com e ita (da ospite `models:[]`, total 0). Quell'elenco non si filtra per stream. Offline solo con «anche offline», stesso query sull'endpoint `/offline`. Se il live è vuoto resta il fallback per id. `node --check` ok. Non provato con l'account di Adam.
- **Stripchat 1.3.14:** Adam vedeva offline in Popolare/Più recente (MilaVelvett_ apriva «Offline / Diretta (offline)»; ItalianGirl, Clara_italian, Alexy_centoxcento, TZUNAMI1973 in elenco). `recScoreStripRanking` e `recommendedScore` su 240 stanze avevano qualche `groupShow` con `isLive` true e qualche `public` con `isOnline` false. Nessun parametro (`isLive`, `status`, `onlyLive`) cambia la risposta: la home filtra in client (`models.filter(isLive)`). `isPublicLive`: `status==="public"` e `isLive`/`isOnline` non falsi. Vale in `watchable`, quindi in Popolare, Più recente, ricerca e filtri, insieme a preset ≥ 720 e al massimo 8 pagine API. `model()` se non trova la stanza nelle prime pagine partner legge `/api/front/v4/models/search/group/username` (status e isLive), così la scheda non dice offline solo perché manca nell’altro elenco. Verifica da qui dopo la modifica: primi 20 di entrambi gli elenchi. Non sull’iPhone.
- **Stripchat 1.3.13 (10/11/2026).** Popolare = `GET /api/front/models?primaryTag=girls&sortBy=recScoreStripRanking` (lo stesso ordinamento del blocco camsLive / griglia in evidenza; con i cookie della Webview il sito può personalizzarlo). Più recente = `sortBy=recommendedScore` (elenco diverso, provato: maybelline69… contro Angelene503 della griglia). Se non risponde, si torna all’API partner senza errore. I pulsanti restano quelli di Mangayomi. `POST /api/front/v2/models` con `blocks` da qui viene ignorato e restituisce i blocchi geografici dell’ospite, non `featuredModels` né `recommendedForYou`. Negli elenchi (non nei preferiti) si tengono solo `presets` con altezza ≥ 720 (`parseInt` di 720p/960p/1080p/1080p60); 160p_blurred/240p/480p si tolgono. Campo assente → si tiene. Su 60 della griglia, 46 erano solo ≤480. Se la pagina filtrata è corta, `fillFront` chiede altre pagine (massimo 8). HD: per ItalianGirl 218355690 il master `…_1080p.m3u8` punta a `media-hls…/218355690_1080p.m3u8` che fa **302** verso `…/cpa/v2/stream.m3u8` con `MOUFLON-ADVERT`, `PLAYLIST-TYPE:VOD`, `ENDLIST` e `chunk_*.m4s`. Non si aggira. `playable()` scarta quello spot e anche i pezzi senza l’id della stanza. Il 480p su `media-hls.saawsedge.com` ha pezzi `…_480p_h264_….mp4`. Se i preset superano 480 ma nessuno è apribile, l’etichetta è «HD protetto dal sito: disponibile solo nel player di Stripchat». Se i preset si fermano a 480, «la stanza trasmette solo 480p». I 1080p dati per buoni in 1.3.9/1.3.11 (Lunamix, IrynaAss, AtomiKKitten) erano lo stesso tipo di master: `playable()` allora non seguiva lo spot. Preferiti: non si usa più `watchable()` (manca `stream`). Online = `status==="public"`, oppure senza status ma `isLive`. Lo status mancante si completa da `/api/front/models`. Privato/gruppo solo in `fav_all`, con `STATUS_TEXT` nel nome. Elenco vuoto: conteggio per status, senza nomi. `node --check` ok. Non riprovato sull’iPhone.
- **Stripchat 1.3.12:** Adam (1.3.11, iPhone) vede i preferiti dopo login e cambio pagina, ma anche le offline (MollyBaby e DianaGlow_ senza pallino; AvaCassidy e MaraJolie con pallino). «Le mie preferite (account)» (`fav`) tiene solo `watchable()`: `status === "public"` e stream. L'API preferiti ha `hlsPlaylist` e non `stream.url`: si copia in `stream.url` prima del filtro, il criterio non cambia. Se nessuna è apribile: «Nessuna delle tue preferite è in diretta adesso. Prova «Le mie preferite (anche offline)»». Quel filtro (`fav_all`) è l'elenco intero, online per prime. Le online con `viewersCount` si ordinano per spettatori. `node --check` ok.
- **Stripchat 1.3.11 — prova iPhone di Adam (loggato su ita, 366 tk, preferiti visibili nella Webview, filtro «devi accedere» a riga 599; menu qualità solo Originale · 480p e 240p).** La riga 599 è il ramo `user` assente: `GET /favorites` senza il cookie di sessione è la pagina ospite (`initialClient.user` null, niente `jwtToken`). Il login non sta nel `localStorage` che l'estensione possa leggere: la pagina loggata lo riceve perché il browser manda il cookie, e il JWT compare nell'HTML solo allora. Mangayomi 0.9.95 (`onUpdateVisitedHistory`) copia i cookie solo al cambio di indirizzo, solo `nome=valore`. Un login senza un nuovo indirizzo non entra nelle richieste. L'estensione non può leggere il magazzino di WKWebView. Ora prova `ita`, `www` e `stripchat.com`, chiama `/api/front/models/favorites` con i cookie che l'app allega (se ci sono, le schede escono anche senza JWT) e, se resta ospite, il messaggio ha versione, host, HTTP, KB, user sì/null, jwt sì/no, numero di cookie e solo i nomi (`request.headers` di `toJson` in 0.9.95). I valori non si scrivono. È un limite dell'app. Qualità: `/api/front/v2/models/username/…/cam` da qui è 418. `/api/front/models?primaryTag=girls` dà `presets` e `hlsPlaylist`. Provato il 10/11/2026: IrynaAss 1080p+720p+480p+240p aperti (pezzi veri), AtomiKKitten 1080p60, InesDelaRiva 1080p; Angelene503 solo 480/240 → nota «la stanza trasmette solo 480p», non un link finto. Se l'HD è in elenco ma `playable()` fallisce, la nota è «HD in elenco (…) ma la playlist non si apre». Niente `_160p`, niente MOUFLON. Non provato sull'iPhone.
- **Stripchat 1.3.10:** tolta la preferenza `sc_account_hd` («Ho fatto il login: cerca l'HD»), il ramo in `getVideoList` e `accountStreams`. Dalla 1.3.3 `playable()` scarta i link MOUFLON dell'account, quindi l'interruttore non ha mai aggiunto HD. Dalla 1.3.9 l'HD pubblico arriva da `publicVideos()` senza login. `getSourcePreferences` restituisce `[]`. `playable()` resta, lo usa `publicVideos()`. `node --check` ok. Qualità pubbliche, preferiti e liste non toccati.
- **Stripchat 1.3.9 — qualità e preferiti (10/11/2026, verificato da questa rete).** L'API partner `go.stripchat.com/api/models` mette in `stream.urls` solo `240p`, `480p` e `original` (l'`original` è il master `_480p`). Su 60 stanze le dimensioni vere erano anche 1280×720, 1920×1080 e 1080×1440, ma il master `_720p`/`_1080p`/`_auto` su `edge-hls.saawsedge.com` contiene solo 480p e 240p. Il master `_160p` annuncia `NAME="source"` alla risoluzione della diretta, e per una 1920×1080 annuncia `1080p`, ma la playlist dei pezzi risponde **404**. Non si decifra `#EXT-X-MOUFLON` e non si usa quel suffisso. L'API pubblica `https://ita.stripchat.com/api/front/models` (200 JSON, senza login) elenca `presets` e `hlsPlaylist` su `edge-hls.doppiocdn.media`: su 60 stanze, 6 con `1080p`, 7 con `720p`, 11 con `isSourcePreset`, e tutte e 60 con quell'host. La pagina `https://ita.stripchat.com/<nome>` ha gli stessi preset in `broadcastSettings`. Per Lunamix (preset `1080p`) `…/72897004_1080p.m3u8` è 200, la playlist dei pezzi è 200 senza `MOUFLON:FILE` né `media.mp4`, e il primo pezzo è fMP4 (`stypmsdh`, 206). `publicVideos()` mette quella qualità per prima solo se `playable()` passa e il preset è sopra 480. Angelene503 (preset solo 480/240) non riceve un link più alto. Da ospite `GET /favorites` è HTML «I miei Preferiti» con `initialClient.user` null; `GET /api/front/models/favorites` è `{models:[],totalCount:0}`; `GET /api/front/users/0/favorites` è 403; un `Authorization` falso su `/models/favorites` è 401 `invalid token`. Il filtro preferiti ora legge l'utente da quella pagina e, con il `jwtToken` che il sito ci mette quando c'è l'accesso, chiama `/api/front/users/{id}/favorites` e `/api/front/models/favorites`. Senza utente il messaggio dice di fare il login nella Webview. Non provato con l'account di Adam: da qui non c'è una sessione.
- **Stripchat 1.3.8:** con 1.3.7 lo stato si legge ma `loggedUser` → null (messaggio «devi accedere») mentre la Webview è loggata su ita (366 tk). Ora si cercano le modelle anche senza utente riconosciuto; se niente, `userInfo()` mostra chiavi di `user` e id/username/isGuest. Da capire: struttura utente diversa o cookie di login non passati all'estensione.
- **Stripchat 1.3.7:** diagnosi 1.3.6: il primo `__PRELOADED_STATE__` è codice (`"__PRELOADED_STATE__"in window))){let e=d(document.body,"loader"…`). `preloadedState` ora cerca l'assegnazione `__PRELOADED_STATE__ = {` o `= JSON.parse("…")`; diagnosi mostra il valore assegnato o i nomi `window.__X__`.
- **Stripchat 1.3.6:** stesso errore «expecting property name» dopo 1.3.5 (forse ancora 1.3.4 sul telefono). Messaggio di errore con `VERSION`, solo l'ultimo host, inizio dello stato e due pezzi attorno a «username».
- **Stripchat 1.3.5:** il telefono riportava «expecting property name» su entrambi gli host (321KB, username×11): letterale JS con chiavi senza virgolette. `jsToJson()` (chiavi, apici singoli, !0/!1, undefined, void 0); `htmlModels` accetta `username:'x'` e `id:1` senza virgolette.
- **Stripchat 1.3.4:** diagnosi dal telefono: stripchat.com/favorites 323KB con `window.__PRELOADED_STATE__` e username×11, ita 448KB senza titolo. Lo stato non passava `JSON.parse` (probabile letterale JS: `undefined`, `!0`): sostituzioni prima del parse, errore riportato in `pageHints`. `htmlModels` non richiede più oggetti piatti: per ogni `"username"` prende l'`"id"` più vicino prima.
- **Stripchat 1.3.3:** con 1.3.2 `/favorites` → 200 ma senza `__PRELOADED_STATE__` (ita: shell SPA che inizia con `window.CSP_REPORT_URI`; stripchat.com: titolo «I miei Preferiti | St…»). `htmlModels()` (JSON sparso `"username"`+id, poi `<a class="…model…" href="/nome">`) e `pageHints()` per la diagnosi dal telefono. Con HD account la diretta girava a vuoto: i link dati all'account usano MOUFLON (nomi dei pezzi nascosti, `media.mp4` finto). Decifrarlo = aggirare la protezione del sito → NON farlo; `playable()` li scarta. Le dirette dell'API partner hanno pezzi in chiaro (provato).
- **Stripchat 1.3.2 — 406:** dal telefono (1.3.1, loggato) `/favorites` dava 406 su entrambi gli host. Mangayomi non manda `Accept`: aggiunto Accept HTML (e JSON per l'API in `accountStreams`). UA non toccato: il client usa già quello della Webview (`settings.userAgent`), che serve a Cloudflare. Non verificato dal vivo.
- **Stripchat 1.3.1 — ita.stripchat.com:** stesso problema dei cookie per host di Chaturbate: utente loggato nella Webview su ita.stripchat.com (Preferiti visibili), estensione su stripchat.com → «Non riesco a leggere i preferiti». `siteHosts()` (ita prima) per `/favorites` e `accountStreams`; `preloadedState()` conta le graffe (prima la regex voleva `}</script>` subito dopo). Non provato dal vivo: Cloudflare blocca il cloud; provato con pagina finta.
- **PMVHaven 1.6.2:** preset con «|» = gruppi in OR (ogni gruppo AND di tag): `anyOfGroups()` legge fino a 12 pagine per gruppo in parallelo, toglie i doppioni per `_id`, ordina qui (campo di `sort`, `duration`→`durationSeconds`, date con Date.parse; Casuale = mescola), cache 10 min, 32 per pagina. «poppers,blacked|poppers,bbc|poppers,bnwo» = 314 video, pagina 1 ~28 s dal cloud. `tagMode=OR` del sito non vale (stesso totale con OR/or/any).
- **Link universale 1.4.23 — pagine successive.** `nextPageOf` non prende più il primo `<a>` il cui testo o classe contiene «next» (un titolo di video bloccava la paginazione). Ordine: `<link rel="next">` anche con href prima di rel; pulsante con classe o testo corto da paginazione (`next`, successiva, seguente, avanti, »); numero dentro `.pagination` / `.page-numbers` / `.page-link`; indirizzi `/page/N/`, `/pagina/N/`, `/p/N/`, `?page=`, `?paged=`, `?pagina=`. Un indirizzo che finisce con `/N/` conta solo se è nello stesso elenco e il link è un numero o un controllo. `pageLinkTemplate` resta. `containerCardsOf` tiene il titolo più lungo del riquadro quando il link della miniatura ha solo la durata; `divBlocks` vede anche `thumb`, `video-card`, `post-item`. Prova sul codice con pagine finte (titolo «Next door…» prima di `/page/2/`, WordPress `.page-numbers`, `?paged=2`, `/pagina/2/`, `rel=next`). `node --check` ok. Non aggiunto nessun sito nuovo.
- **Link universale 1.4.22 — Raccolta Gooning:** filtro «Raccolta» (valore `goon`) → `gooning(text, page)`: `GOON_SITES` (10, filtrati sui siti attivi), parola `GOON_WORDS[(page-1)%4]`, pagina dei siti `floor((page-1)/4)+1` (link di partenza salvato in PREF_NEXT `goon:<sito>|<parola>`), ricerche in parallelo con tetto 20 s per sito, via le schede della home e quelle laterali, titoli filtrati con `GOON_TITLE`, risultati alternati per sito. Prova (stub, cloud): pagina 1 ~395 video in ~50 s, pagina 2 ~270. PornDig e AlphaPorno tolti (ricerca non trovata/non pertinente). Attenzione: la ricerca ha `timed(60000)`.
- **BongaCams 1.0.0 (`src/bongacams.js`, id 7720431958):** API del sito `/tools/listing_v3.php` (livetab female/couples/transsexual/male, online_only=true → solo `room:"public"`, `model_search[base_sort]=popular|new`, `tag=` funziona solo per lingue + squirt/lovense/bdsm/smoking; gli altri tag sono ignorati e danno tutto). limit fino a 500. Video: `https://<esid>.bcvcdn.com/hls/stream_<nome>/playlist.m3u8` (audio dentro, nessun token); esid nel link `#e=`, se dà 404 si ricerca nelle prime 500 di ogni genere. Popolare = 500 popular ordinate per `viewers`. bongacams.com è dietro Cloudflare dal cloud: provato puntando i test a bongacams2.com (mirror ufficiale, stessa API), ma l'estensione usa SOLO bongacams.com (non usare il mirror per evitare Cloudflare o la verifica dell'età).
- **Stripchat 1.3.20:** richiesta utente: Popolare per numero di spettatori. `go.stripchat.com/api/models` accetta `sortBy=viewersCount` (provato: decrescente anche alle pagine dopo, tutte public con stream). `getPopular` = `page(page, {gender:"girls", sort:"viewersCount"})` (2 pagine API per pagina app, coppie tolte); non usa più il blocco «in evidenza» di stripchat.com (`fillFeatured` resta nel file). Più recente invariato.
- **Chaturbate 1.3.5:** prova su 24 stanze pubbliche: chunklist, primo segmento e audio tutti 200 (attenzione: `execFileSync` senza `-o /dev/null` va in errore con segmenti grandi, falso ERR). Le stanze con 2160p partivano dal 4K: ora primo video ≤1080p (anche 60 fps), il resto dopo. Master senza qualità/audio → un secondo `context()` e nuova lettura (`readVariants`), solo dopo `freshAuto`.
- **Chaturbate 1.3.4:** tolta `cb_quality` e il ramo Auto. In Auto il player riceveva `llhls.m3u8?token=` già aperto dall'estensione e restava sulla rotellina (Adam, iPhone, 1.3.3). Con 1080p fisso le chunklist funzionavano. `getVideoList` legge sempre il master e restituisce `variants()` già ordinate dalla più alta, senza tetto (prima il tetto era 1080): la prima è la più alta disponibile, `audios` del primo video su tutte. Se il master è vuoto o senza audio, `freshAuto()` come in 1.3.3. Resta `cb_popular_follow`. `node --check` ok.
- **Chaturbate 1.3.3 — token monouso:** `hls_source` (`…/llhls.m3u8?token=…`, LL-HLS fMP4) risponde 200 alla prima GET e 403 dopo (provato nella stessa sessione `requests`). Mai aprirlo prima del player in Auto; con qualità fissa si legge il master e si danno le chunklist `?session=` (riusabili), altrimenti `freshAuto()` richiede un nuovo contesto.
- **Chaturbate 1.3.2 — it.chaturbate.com:** dopo verifica e login la Webview resta su it.chaturbate.com. Mangayomi (`MClient.setCookie` a ogni navigazione) salva i cookie dell'URL visitato e cancella quelli degli host collegati (`removeCookiesForHost` con `_hostsMatch` largo), quindi i cookie solo-host di chaturbate.com si perdono. `json(path, check)` prova `this._host` (default chaturbate.com) e poi l'altro; per le seguite `check` = almeno una stanza con `is_following`. Le API rispondono su entrambi gli host (provato). Utente: login come gloriasissypopa, sito mostrava Following (1/10), estensione dava ancora «verifica dell'età».

- **Stripchat 1.3.0:** `CATEGORIES` estese; provate con `tag=girls/<x>` confrontando con `tag=girls` (diverso = funziona). Ignorati: featured, recommended, hd, stockings.

## JAV Guru — 1.1.0

- **Popolari:** `/?orderby=views&order=DESC` e `/page/N/?orderby=views&order=DESC`. L'app legge due pagine del sito per volta (il 19 novembre 2026: 40 e 36 schede dopo il filtro, `hasNextPage` vero, zero schede in comune). Il sito arriva a pagina 5785. Prima era solo `content-today` di `/most-watched-rank/` (30 schede nel pannello, 29 dopo il filtro, pagina 2 vuota). `orderby=likes-today|week|month` sulla home non cambia l'ordine: è uguale ai recenti. I pannelli today/week/month/alltime restano nel filtro Classifica e non hanno pagina 2. Più piaciuti = `orderby=likes`, più commentati = `orderby=comment_count`, stessa doppia pagina.
- **Categorie:** le 7 di `/category/` (english-subbed, jav, decensored, amateur, idol, 4k, FC2) e i 515 tag di `/jav-tags-list/` che non sono nella lista esclusa. Scelta una, `/category/<slug>/` o `/tag/<slug>/` con `/page/N/`. Classifica non si applica insieme a una categoria.
- **Non nel filtro, e una scheda con quello slug non si apre:** girl (il sito la chiama Teen), girl+mini (Teen nel menu), young, schoolgirl(s), school-girls, school, school-uniform, school-swimsuit, school-themed, school-stuff, sailor-suit, bloomers, shotacon, c-student, other-students, girl-cosplay, rape, molester, confinement, drug, hypnosis, dead-drunk, time-stop, abuse, trture, toy-trture, clit-trture, vomit. Zoofilia: nessuno slug del sito. Attrici (circa 18.000), studi (circa 4.700) e maker (1.000) paginano, ma non stanno nel menu a tendina. La ricerca per nome resta. Senza mosaico è la categoria `decensored`; i tag uncensored, no-mosaic, digital-mosaic e censored ci sono.
- **Video:** non toccato. Stesso player di Link universale, stesso scarto del clip Big Buck Bunny.

## JAV Guru — 1.0.0

Estensione a sé (`src/javguru.js`, id `8841203391`, `baseUrl` `https://jav.guru`, `lang` `en`, `isNsfw` true). JAV Guru resta in `READY` di Link universale.

- **Recenti:** home `/` e `/page/N/`, schede `class="inside-article"` (titolo nell'`h2 a`, miniatura, tag in `p.tags`).
- **Popolari:** `/most-watched-rank/`, solo il pannello `content-today` (30 schede `article.rank-item`). Non ha pagina 2. In ricerca, con il testo vuoto e Categoria su Tutte, **Classifica** legge `content-today|week|month|alltime`.
- **Ricerca:** `/?s=` e `/page/N/?s=`. Categoria vuota + testo = solo la ricerca. Categoria: `/category/<slug>/` (english-subbed, jav, decensored, amateur, idol, 4k, FC2) o `/tag/<slug>/` per i tag messi nel filtro. Pagina dopo: `/page/N/` sul percorso, oppure `/page/N/?s=`.
- **Scheda:** `h1`, copertina in `.large-screenshot img`, testo da `.infoleft` (Code, Release Date, Category, Director, Studio, Label, Series, Actress, Actor, tag `rel="tag"`), views in `.javstats`, data in `.thedate`. Un capitolo `Video`. `status` 1.
- **Copertine:** `cdn.javmiku.com` (e gli altri CDN) rispondono 403 HTML. `coverUrl` sposta `/wp-content/uploads/` su `https://jav.guru` + lo stesso path. `getHeaders` manda solo lo User-Agent iPhone già usato dalle altre estensioni. Provato il 14 novembre 2026: la copertina intera e la miniatura della classifica sono `200 image/jpeg` (`ffd8`). Il CDN non si aggira.
- **Video:** stessa lettura di Link universale, copiata qui (`hiddenPlayerUrls`, `unpackAll`, `directCandidates`, `declaredCandidates`, `KNOWN_HOSTS`). La pagina ha `iframe_url` in base64 verso `/searcho/?xd=`; quella pagina ricostruisce `/searcho/?xr=` invertendo i `data-*` (`cid` / `base` / `rtype` / `keys`); il 302 arriva al player e il packer ha il master `.m3u8`. I server si leggono insieme (tetto 20 s). Un master che risponde 403 si salta, senza aggirarlo. `getVideoList` legge il primo master che è una playlist e restituisce le varianti (`RESOLUTION`) più Auto. Provato il 14 novembre 2026 su DLDSS-581: un server (`maxstream`) è 403 e si lascia; il successivo è `#EXTM3U` con 1080p, 720p e 480p, `200 application/vnd.apple.mpegurl`. Non si decifra altro.
- **Esclusi:** slug `girl` (sul sito è Loli), `girl+mini` (Teen), schoolgirl(s), shotacon, loli, rape e gli altri di minori o non consensuali. Non sono nel filtro. Una scheda con quel tag o con quelle parole nel titolo non entra in lista e `getDetail` / `getVideoList` non la aprono. `beautiful-girl` e `young-wife` restano. Idol è stato aperto: titoli di adulte (es. «thirty-something»), resta.
- **Non si aggira:** pagina «Just a moment» / challenge senza elenco né player, e la verifica dell'età. Messaggio e Webview. Nessun cookie e nessuno User-Agent diverso da quello del repo.
- Verifica: `node --check src/javguru.js` e uno stub Node che chiama `getPopular`, `getLatestUpdates`, `search`, `getDetail`, `getVideoList` sul sito vero.
