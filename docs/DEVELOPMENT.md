# Sviluppo e avvio locale di Tool-inator

Utility web per calcolare date, orari e durate. La raccolta segue la convenzione di assegnare a ogni strumento un nome che termina con `-inator`. Il progetto contiene **Crono-inator**, **Spelling-inator**, **Convert-inator** e **Qreator-inator**, ciascuno realizzato in un file HTML con CSS e JavaScript incorporati. La homepage `index.html` contiene gli strumenti selezionati in iframe e ospita in fondo il modulo Request-inator, inizialmente chiuso. Navigazione e modulo condividono gli asset in `assets/`.

## Funzioni disponibili

| Scheda | Funzione |
| --- | --- |
| Aggiungi / togli | Spostare una data usando anni, mesi, settimane, giorni, ore, minuti e secondi; accetta anche espressioni come `aggiungi 2 settimane`. |
| Differenza | Calcolare l'intervallo tra due date e visualizzarlo in diverse unità. |
| Giorni lavorativi | Contare o aggiungere giorni lavorativi, con esclusioni configurabili per weekend, festività italiane e chiusure aggiuntive. |
| Somma ore | Sommare e sottrarre durate e convertire tra ore decimali e formato ore/minuti. |
| Fusi orari | Convertire una data e un'ora tra i fusi disponibili nel browser. |
| Timestamp Unix | Convertire timestamp in date e date locali in secondi o millisecondi Unix. |
| Info data | Consultare settimana ISO, giorno dell'anno, trimestre, anno bisestile e altre informazioni. |

## Spelling-inator

Spelling-inator compita il testo in tempo reale usando sette modalità: italiano,
spagnolo, francese, NATO/ICAO, sardo, modenese e siciliano. Supporta numeri, simboli
e caratteri accentati, localizza le etichette di tutte le modalità (traduzioni regionali da validare) e copia i
risultati in testo semplice. Le tre modalità regionali usano parole personalizzate,
con ripiego NATO per le lettere mancanti e italiano per numeri,
simboli e accenti: [fonti e tabella delle parole](SPELLING_LANGUAGES.md). Verificare che i sette alfabeti restino leggibili a 320 px in ogni lingua.

Per collaudare queste modalità, selezionarle con mouse e tastiera (Tab, frecce,
Home, End), verificando un solo radio selezionato e il ripristino dopo ricarica.
Con `ABC` sono attesi `abba / bentu / cane`, `amigh / butéga / cambra` e
`aranciu / beddu / cannolu`. Verificare anche A–Z intero (inclusi i ripieghi
NATO), minuscole, `à è é ì î ò ó ù ü`, accenti decomposti come `e\u0301`,
`0123456789 @ € !`, più parole, spazi, emoji e testo vuoto. Controllare che copia
e cancella seguano la modalità corrente e che le quattro modalità precedenti
funzionino ancora. Provare una preferenza salvata non valida e storage negato,
l'apertura diretta da file e finestre da 320 px senza scorrimento orizzontale.

## Qreator-inator

Qreator-inator genera QR code per link o testo libero, Wi-Fi, email, telefono e WhatsApp. Offre sei stili per i moduli, varianti per gli angoli, preset cromatici e colori personalizzati, sfumature, logo centrale e quattro livelli di correzione degli errori. Il risultato può essere esportato in PNG, JPG o SVG. La generazione avviene nel browser tramite `qr-code-styling` 1.8.4, caricata da jsDelivr. I dati inseriti e l'immagine del logo restano nella pagina e non vengono inviati a un backend applicativo.

## Avvio

Aprire `Crono-inator.html`, `Spelling-inator.html`, `Convert-inator.html` oppure `Qreator-inator.html` in un browser con JavaScript abilitato. Non sono necessari installazione di pacchetti, compilazione o backend. Qreator-inator richiede una connessione per caricare la libreria QR.

Per lo sviluppo è possibile usare un server HTTP locale. Dalla cartella della
repository, con Python 3 disponibile:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Su Windows, se Python è disponibile tramite il launcher, usare:

```powershell
py -3 -m http.server 8000 --bind 127.0.0.1
```

Aprire quindi:

<http://127.0.0.1:8000/index.html> e seguire i collegamenti agli strumenti.

Il server serve soltanto i file statici. Interromperlo con `Ctrl+C`.
Python è opzionale per usare l'applicazione; serve anche agli strumenti di
packaging descritti sotto.

## Struttura

| File | Contenuto |
| --- | --- |
| `Crono-inator.html` | Interfaccia, stili e logica del calcolatore. |
| `Spelling-inator.html` | Interfaccia, stili e logica della compitazione. |
| `Convert-inator.html` | Conversioni, ricerca e righello interattivo. |
| `Qreator-inator.html` | Interfaccia, stili e logica per creare ed esportare QR code. |
| `index.html` | Homepage della raccolta di strumenti. |
| `.github/workflows/jekyll-gh-pages.yml` | Build e deploy Pages di `main` e delle anteprime delle PR. |
| `.github/workflows/release.yml` | Check del packaging e preparazione manuale degli artefatti. |
| `releases/` | Convenzioni di selezione automatica, modello delle note e guida al rilascio. |
| `tools/build_release.py` e `tests/` | Generazione/verifica dei pacchetti e test dedicati. |
| `docs/DEVELOPMENT.md` | Questa guida di avvio, struttura e verifiche. |
| `AGENTS.md` | Istruzioni condivise per lavorare sulla repository con gli assistenti di sviluppo. |
| `CLAUDE.md` | Import delle istruzioni condivise per Claude Code. |
| `CONTRIBUTING.md` | Regole per utenti, responsabilità e coordinamento tra persone e AI. |
| `docs/ARCHITECTURE.md` | Componenti, dipendenze e vincoli dell'applicazione. |
| `docs/ROADMAP.md` | Stato reale e attività ancora da decidere. |
| `docs/INITREPO_ADOPTION.md` | Baseline adottata ed eccezioni specifiche. |
| `docs/issue-triage.md` | Gestione di bug, proposte e criteri di chiusura. |
| `SECURITY.md` | Segnalazioni sensibili e gestione dei segreti. |
| `CHANGELOG.md` e `VERSIONING_POLICY.md` | Modifiche e regole di rilascio. |
| `.github/CODEOWNERS` | Proprietario indicato per la revisione dei file. |
| `.github/pull_request_template.md` | Modello per descrivere responsabilità, modifiche e verifiche della PR. |
| `.editorconfig` | Convenzioni di base per i nuovi file e le modifiche. |
| `.gitignore` | Esclusioni per file locali, temporanei e credenziali di ambiente. |

## Dettagli da considerare nello sviluppo

- Homepage e Crono-inator mostrano in alto il fuso locale attuale con sigla
  disponibile, offset UTC (inclusi minuti) e identificativo, più **Copia fuso**.
  Il dato dipende dal dispositivo e dall'istante corrente, senza geolocalizzazione
  o richieste di rete. L'helper `localTimezoneInfo` è incorporato in entrambe le
  pagine per mantenerle autonome: aggiornarlo in modo coerente.
- I calcoli vengono eseguiti nel browser. Salvo nella scheda Fusi orari, usano il
  fuso orario del dispositivo.
- Qreator-inator carica `qr-code-styling` 1.8.4 da jsDelivr;
  senza connessione la libreria QR potrebbe non essere disponibile. Il contenuto
  del QR e il logo vengono elaborati nella pagina, senza backend applicativo.
- I giorni di calendario e le ore effettivamente trascorse hanno significati
  diversi durante i cambi di ora legale: questa distinzione è presente nel codice.
- Ogni strumento collega `assets/theme.js` (senza `defer`, prima degli stili), `assets/surface.css` e `assets/tool.css` e tiene nel proprio
  `<style>` solo ciò che gli è proprio: lo smalto della sua macchina (`--enamel`; `--accent` e `--on`
  solo se lo smalto è troppo chiaro per il testo) e i comandi fatti come i suoi pezzi. I pezzi sono i comandi stessi, non
  ornamenti accanto, e sono sobri: superficie chiara (`--ivory`), grafite per le letture (`--slate`),
  linee sottili; niente smalti pieni, metalli sfumati o cornici spesse. Un riquadro vuoto non deve sembrare un campo. Niente font propri.
  I colori propri si scrivono con `light-dark()` o con le variabili comuni e si guardano in entrambe le modalità.
  Un nuovo strumento parte dall'intestazione, dai pannelli e dagli script di uno esistente.
- Dentro la homepage il frame è alto quanto la pagina: finestre e avvisi vanno posizionati
  con `--view-top` e `--view-height`, misurati da `assets/tool-navigation.js`.
- Le festività italiane sono definite nel codice. Eventuali modifiche al calendario
  vanno verificate con fonti ufficiali.

## Verifiche prima di una pull request

I test automatici verificano il packaging, non il calcolatore. Per eseguirli,
con Git e Python 3.12 o successivo, dalla radice della repository:

```sh
python -m unittest discover -s tests -p 'test_*.py' -v
```

Non occorrono pacchetti aggiuntivi. I test usano repository Git temporanee e
verificano selezione dei file committati, riproducibilità, input non validi,
note/versione, checksum e inventario ZIP. Coprono anche aggiunte e rimozioni di
strumenti senza modifiche al manifest, asset annidati, file non committati e
selezioni non valide. Il workflow **Release checks and package** li esegue sulle
PR e su push a `main`, poi esegue `check` sui file reali della SHA candidata;
la preparazione degli artefatti è manuale.
Vedere la [guida alle release](../releases/README.md) per generare e verificare
un pacchetto. Il generatore controlla i riferimenti HTML locali `href` e `src`,
non i riferimenti CSS o gli URL costruiti dinamicamente da JavaScript.

Per controllare e mostrare i file selezionati dal commit corrente, senza note
di versione, in una shell POSIX:

```sh
python tools/build_release.py check --commit "$(git rev-parse HEAD)"
```

Il rilevamento considera gli HTML in radice conformi a `tool_pattern` e tutti
gli asset sotto `asset_directories` nel manifest. Aggiungere i nuovi strumenti
alla homepage e conservare gli asset nelle directory pubbliche; non creare
inventari di strumenti nelle regole o nei workflow. I file non committati non
sono inclusi: per verificare una modifica occorre prima un commit sul branch.

Sono presenti controlli della navigazione e del modulo con Playwright e test Node
del servizio, nel workflow **Application checks**. Non costituiscono una suite
completa dei calcoli. Per eseguirli localmente:

```sh
node --test server/request-inator/test/*.test.js
python -m pip install -r tests/requirements-browser.txt
python -m playwright install chromium
python tests/browser_smoke.py
```

Il server usa API Web standard e nessun pacchetto runtime. I test simulano GitHub,
Turnstile e storage: il collaudo del Worker realmente distribuito resta separato.
La procedura è in [REQUEST_INATOR.md](REQUEST_INATOR.md).
Il workflow Pages pubblica i file statici su push a `main`, su avvio manuale o
dopo un evento di una PR interna. I test funzionali si eseguono nel browser.
Per modifiche all'applicazione, aprire la pagina e verificare:

1. Homepage, strumenti contenuti nell'index, ritorno al catalogo tramite logo da tastiera, Indietro/Avanti,
   schede interne, deep link e riapertura con input conservati, senza eccezioni JS.
   Provare anche gli HTML diretti e `file://`; un nuovo strumento pubblicato deve
   includere gli asset condivisi di grafica e navigazione e il link Home.
   Nella homepage provare anche ricerca (compresi gli appunti di Vesper), una scheda
   locale e una di Vesper, movimento ridotto e assenza di JavaScript. Le schede dei nuovi strumenti compaiono
   solo dopo `python tools/generate_catalog.py <copia del sito>`: non eseguirlo sulla
   working copy, perché riscrive `index.html`.
   Controllare messaggi del modulo, mancata configurazione, CAPTCHA non disponibile,
   invio valido, errori del servizio, retry senza doppioni e conferma con URL reale della PR.
2. Modalità previste dallo strumento, caratteri speciali, input vuoto, copia dei risultati e persistenza, se presenti.
3. Per Qreator-inator, verificare tutti i cinque tipi di contenuto, le opzioni di forma e colore, il caricamento/rimozione del logo, l'avviso sul contrasto e i download PNG, JPG e SVG, con e senza logo.
4. Le funzioni coinvolte dalla modifica, includendo campi vuoti e valori non validi.
5. I casi pertinenti di fine mese, anni bisestili e cambio dell'ora legale, se si
   modificano i calcoli temporali.
6. Leggibilità su schermo desktop e su una finestra stretta, se si modifica l'interfaccia.

Per il fuso attuale, controllare entrambe le pagine e la copia da tastiera:
`Europe/Rome` in inverno/estate (`CET`, `UTC+01:00` / `CEST`, `UTC+02:00`),
`UTC`, un offset negativo e fusi con minuti come `Asia/Kolkata` (`UTC+05:30`)
e `Asia/Kathmandu` (`UTC+05:45`). Verificare anche il cambio dell'ora con pagina
aperta, il ritorno alla pagina, il ripiego con clipboard negata e l'apertura
diretta da file. La sigla può dipendere dai dati di localizzazione del browser:
offset e identificativo restano il riferimento da condividere.

Riferimenti delle API:
[Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat),
[formatToParts](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatToParts)
e [getTimezoneOffset](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/getTimezoneOffset).

Nella PR indicare i controlli eseguiti, i risultati e ciò che resta da verificare.

Per rendere ripetibile la verifica manuale, registrare browser/versione, fuso
del dispositivo, input esatti, risultato atteso e risultato osservato.
Per una modifica solo documentale eseguire almeno `git diff --check` e controllare
i link relativi. La validazione sintattica del JavaScript, quando eseguita con
Node.js sul contenuto degli script incorporati, non sostituisce un test nel browser.

## Checkout del workflow Pages

La repository usa il formato Git **SHA-256**. Il workflow Pages usa
`actions/checkout` **v7.0.1**, fissato al commit della release, che include il
[supporto SHA-256](https://github.com/actions/checkout/blob/v7.0.1/CHANGELOG.md).
Su un clone locale il formato si verifica con `git rev-parse --show-object-format`.

Il 4 dicembre 2026 il [workflow personalizzato](https://github.com/Dadevendra/tool-inator/actions/runs/47387471146)
si fermava al checkout con `couldn't find remote ref`: la precedente `v4`
inizializzava Git senza selezionare SHA-256. Setup Pages, build e deploy non
venivano eseguiti. Nello stesso momento il [workflow gestito da Pages](https://github.com/Dadevendra/tool-inator/actions/runs/47387470087)
pubblicava lo stesso commit usando checkout `v7.0.1` e rilevando il formato SHA-256.
Questo risultato supporta la diagnosi; non valida una successiva modifica del workflow.

Se compaiono entrambi i workflow, il proprietario deve verificare la sorgente in
**Settings > Pages > Build and deployment** e scegliere una sola modalità di
pubblicazione, [da branch o tramite GitHub Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
L'aggiornamento del checkout non cambia queste impostazioni. Il collaudo del
workflow modificato resta da effettuare dopo l'integrazione autorizzata su `main`;
non avviare deploy manuali per verificare una PR senza incarico del proprietario.

## Anteprime delle pull request

Ogni PR aperta da un branch di questa repository viene pubblicata su GitHub Pages
in `/pr-preview/pr-<numero>/`, accanto al sito di `main`; l'elenco delle anteprime
attive è in `/pr-preview/`. Il workflow commenta la PR con il link e lo aggiorna
a ogni nuovo commit. Alla chiusura o al merge della PR il sito viene ricostruito
senza quell'anteprima. Il commento della PR viene aggiornato per indicare la rimozione. Così si può provare una modifica nel browser senza
integrarla su `main`.

Funzionamento e limiti:

- il workflow `pages-preview-signal.yml` riceve gli eventi `pull_request` delle
  PR interne e termina senza checkout, artefatti o permessi GitHub. Dopo il
  completamento, `workflow_run` avvia il deploy dal branch predefinito. Il
  deploy ricava le PR aperte dall'API GitHub e i file dai riferimenti Git.
  Le modifiche a questo flusso diventano operative dopo il merge su `main`;
- il job in sola lettura seleziona HTML e asset dal commit con la stessa logica
  del packaging. I file vengono caricati direttamente su Pages senza Jekyll. Una
  PR con file statici non validi viene saltata con un avviso. Deploy e commento
  usano job separati con i soli permessi necessari;
- le PR provenienti da fork non generano anteprime, perché il loro contenuto
  verrebbe pubblicato sul dominio del sito senza revisione;
- le anteprime sono pubbliche come il sito: non inserire dati riservati nelle PR;
- i link interni devono restare relativi (come oggi) per funzionare nella
  sottocartella dell'anteprima;
- un'anteprima non è un test funzionale: le verifiche vanno comunque riportate
  nella PR.

Per ogni modifica alle pagine web, chi sviluppa (persona o assistente) propone
nella PR e nella consegna i link all'anteprima e alle pagine modificate, secondo
la regola in [AGENTS.md](../AGENTS.md#anteprime-delle-modifiche-alle-pagine-web):
la modifica viene prima provata nel browser e poi valutata per l'integrazione.

Prerequisito del proprietario: in **Settings > Pages > Build and deployment** la
sorgente deve essere **GitHub Actions**. L'ambiente `github-pages` può restare
limitato al branch predefinito, perché `workflow_run` gira nel contesto
di `main`.

## Contributi e merge

Le regole per gli utenti sono in [CONTRIBUTING.md](../CONTRIBUTING.md); quelle
specifiche per gli assistenti sono in [AGENTS.md](../AGENTS.md), importate anche da
`CLAUDE.md`.

Ogni attività ha un referente umano, un branch dedicato e una sola sessione che
scrive su quel branch. Il formato è `<tipo>/<esecutore>/<referente>/<attivita>`;
l'esecutore identifica l'autore o la sessione effettiva senza un elenco chiuso.
Il merge verso `main` è riservato a Davide (`Dadevendra`).

Gli assistenti devono fermarsi alla preparazione della PR: niente push diretto su
`main`, merge o attivazione dell'auto-merge. Queste istruzioni descrivono il flusso
di lavoro; per imporlo sul server, il proprietario deve configurare le protezioni
in GitHub. Riferimento: [ruleset per una repository](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository).
