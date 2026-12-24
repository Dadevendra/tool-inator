# Architettura di Tool-inator

## Scopo e confini

La homepage `index.html` contiene gli strumenti in iframe caricati al primo uso,
con ritorno tramite il logo e cronologia del browser. Il catalogo è ricavato dai suoi link `data-tool`.
Crono-inator, Spelling-inator, Convert-inator e Qreator-inator restano documenti apribili direttamente; Request-inator
condivide il modulo compatto con la sezione espandibile in fondo alla homepage. I calcoli sono locali.
Solo l'invio delle richieste richiede il nuovo servizio separato, predisposto e
disabilitato fino alla configurazione del proprietario.

## Componenti e flusso

| Componente | Responsabilità |
| --- | --- |
| `Crono-inator.html` | Input, risultati, sette schede e barre di avanzamento temporale. |
| `Spelling-inator.html` | Input testuale, selezione di sette alfabeti, risultati e copia. |
| `Convert-inator.html` | Conversione di grandezze e unità, ricerca e righello interattivo. |
| `Qreator-inator.html` | Contenuto QR, forme, colori, logo, anteprima e download PNG/JPG/SVG. |
| `Layer-inator.html` | Soggetto e livelli di un'immagine, pennello, vista esplosa ed export PNG/ZIP/PSD. |
| `assets/layer-inator/` | Modelli U²-Net (soggetto), MiDaS (profondità) e MobileSAM (oggetti) con le relative licenze, caricati solo in modalità Foto. |
| `index.html` | Homepage, contenitore degli strumenti e indicazione/copia del fuso locale attuale. |
| `assets/surface.css` | Base grafica comune a homepage e strumenti: colori, font, luce, tasti e campi. Ogni colore ha la versione chiara e quella scura con `light-dark()`. `--enamel` è la tinta dei comandi, che ogni strumento ridefinisce; `--accent` ne è la versione leggibile come testo, schiarita al buio. Rilievi e pozzetti sono ripresi da neu (licenza MIT), senza dipendenze. |
| `assets/laboratory.css` | Stili della sola homepage. |
| `assets/tool.css` | Stili comuni degli strumenti: `.panel` in rilievo per i comandi, `.panel.result` inciso per le risposte, `.seg` per i selettori, `.go` per l'azione principale. I comandi fatti come la macchina sono nello `<style>` di ogni pagina. |
| `assets/fonts/` | Instrument Sans (licenza OFL), servito dal sito. |
| `assets/theme.js` | Modalità chiara e scura: legge la scelta salvata prima degli stili, crea l'interruttore nelle pagine aperte da sole e anima il cambio con le View Transitions (dove mancano, o con movimento ridotto, il cambio è immediato). Gli strumenti aperti nella homepage ricevono la scelta con un messaggio. |
| `assets/light.js` | La luce di homepage e strumenti: segue il mouse e scrive il verso delle ombre sugli elementi visibili. Uno strumento aperto nella homepage le passa la posizione del mouse. |
| `assets/tool-sheet.js` | Disegno e pulsante **Scheda** su ogni strumento, e finestra della scheda. Il testo è il blocco `.more` della scheda o, se manca, la sua descrizione. |
| `assets/inator/` | `<Nome>.webp`: il progetto di ogni strumento locale (560×500, sfondo trasparente) o lo schizzo di quelli di Vesper (684×420); senza file si usa `Prototype.webp`. `engine.js` (WebGL2, senza librerie) e `machines.js` (i modelli, compresi quelli di Vesper) sono scaricati solo quando serve una scheda; uno strumento senza modello riceve il prototipo. Ogni immagine è il modello visto dal punto `view` del modello stesso: la scheda parte da lì, stende il foglio e monta la macchina un pezzo alla volta (ogni parte con `ex`), quindi se cambia il modello o `view` va rifatta l'immagine. Senza WebGL2 la scheda mostra il disegno; con movimento ridotto la macchina è già montata. I pezzi con `tap` rispondono al clic, `key` ai tasti, `poke` al clic altrove; `hint` è la riga che lo spiega. |
| `assets/laboratory.js` e `tool-navigation.js` | Ricerca nel catalogo, frame conservati, Home, routing, schede interne e messaggi verificati per finestra/origine. |
| `assets/request-form.*` e `Request-inator.html` | Modulo pubblico condiviso e relativo entry point autonomo. |
| `server/request-inator/` | Worker, quote/idempotenza persistenti, triage e creazione issue; nessun deploy automatico. |
| CSS incorporato | Solo ciò che è proprio del singolo strumento. |
| JavaScript di Crono-inator | Calcoli, festività, conversioni, navigazione tramite hash, orologio e barre live. |
| JavaScript di Spelling-inator | Conversione del testo in lettere compitate, localizzazione delle etichette e copia negli appunti. |
| JavaScript di Qreator-inator | Composizione dei payload QR, personalizzazione grafica, anteprima, gestione locale del logo e generazione dei file scaricabili. |
| API del browser | `Date`, `Intl`, DOM, clipboard, canvas, `FileReader`, `Blob` e URL object per i file scaricabili. |
| Google Fonts | Solo la grafia di Vesper nella homepage; è presente un carattere di ripiego. |
| jsDelivr | Distribuisce la libreria `qr-code-styling` usata da Qreator-inator per generare i QR code e ONNX Runtime Web usato da Layer-inator. |

Gli eventi degli input avviano i calcoli nel browser e aggiornano il DOM. Gli
intervalli di calendario e il tempo effettivamente trascorso sono trattati in
modo distinto. Le schede usano il fuso del dispositivo, salvo la conversione
esplicita tra fusi orari.

Homepage e Crono-inator rilevano il fuso tramite `Intl.DateTimeFormat` e l'offset
tramite `Date.getTimezoneOffset()` sull'istante corrente. Mostrano la sigla
fornita dal browser, quando disponibile, insieme a offset UTC e identificativo
del fuso. In assenza di una sigla usano l'offset senza inventare abbreviazioni.
L'indicazione si aggiorna ogni secondo e al ritorno sulla pagina; non è il fuso
di un meeting futuro. Il piccolo helper è incorporato in entrambe le pagine per
conservarne l'uso autonomo senza file JavaScript esterni; va mantenuto allineato.
La copia usa la clipboard con selezione manuale come ripiego.

Spelling-inator costruisce i dizionari regionali dalle parole in `REGIONAL`,
usando il NATO per le lettere non definite e l'italiano per numeri, simboli e
descrizioni degli accenti. Le etichette regionali sono localizzate e da validare; le parole dei risultati hanno l'attributo `lang` della modalità
(`sc`, `egl`, `scn`), oppure `en` per il ripiego NATO. La selezione è una fila di sette pulsanti `data-mode`, uno per alfabeto. Il testo in ingresso viene
normalizzato in Unicode NFC per trattare nello stesso modo accenti composti e
decomposti. Fonti e convenzioni sono in [SPELLING_LANGUAGES.md](SPELLING_LANGUAGES.md).

Layer-inator esegue inferenza e calcoli in un Web Worker creato dalla pagina. Il
motore ONNX Runtime Web è scaricato da jsDelivr a versione fissa e accettato solo
se corrisponde agli hash SHA-384 nel codice: per aggiornarlo cambiare insieme
versione e hash. I modelli sono script con contenuto base64, così un tag `<script>`
li carica anche da `file://`, dove `fetch` di file locali è bloccato. Hanno pesi
ridotti a 16 o 8 bit e si rigenerano con `tools/pack_layer_models.py`.
Le maschere a bassa risoluzione sono riportate sui bordi reali con un filtro
guidato; i piani derivano da una partizione ottima dell'istogramma di profondità.
MobileSAM propone maschere da una griglia di punti sul soggetto: la divisione
avviene solo se maschere disgiunte, ciascuna sotto l'85% dell'area, ne coprono
insieme almeno l'85%. Altrimenti il soggetto resta intero.
Gli alfa dei livelli sono calcolati perché la loro sovrapposizione ricomponga
l'immagine; ai bordi del soggetto la pulizia del colore introduce piccole differenze.

## Persistenza e interfacce

Spelling-inator conserva la modalità linguistica in `localStorage` con chiave `spell-mode`, Convert-inator l'ultima conversione con chiave `conv`, tutte le pagine la modalità chiara o scura con chiave `tool-inator-theme`. I calcolatori non inviano i dati inseriti a API applicative remote. Qreator-inator carica la libreria QR da jsDelivr, ma genera i codici nel browser e non persiste contenuti o loghi. Layer-inator carica il motore da jsDelivr, non invia le immagini e non le conserva. Nell'index l'hash identifica strumento e
scheda interna; gli iframe conservano gli input tornando alla Home, fino a reload
o chiusura della pagina. Gli entry point diretti restano disponibili.

Request-inator invia via HTTPS a un Worker Cloudflare con Turnstile; un Durable
Object SQLite conserva quote, hash operativi e idempotenza, mentre testo della
richiesta e analisi sono pubblicati in un'issue GitHub. Le credenziali restano sul
server. Non sono richiesti account o e-mail del visitatore. Componenti, limiti e
attivazione sono in [REQUEST_INATOR.md](REQUEST_INATOR.md); la decisione è in
[ADR 0001](adr/0001-navigation-and-public-intake.md).

## Scelta del file singolo

Gli entry point restano in radice, con la logica dei calcolatori incorporata, perché l'applicazione
è un entry point statico utilizzabile anche come file scaricato. È un'eccezione
motivata alla struttura `src/` consigliata da InitRepo. Questo bootstrap non
introduce framework o build applicativa. Navigazione e modulo ora usano asset
locali condivisi, da conservare insieme agli HTML. Il backend richieste è separato.

Una futura separazione dei componenti dovrà valutare l'uso da file locale,
i percorsi pubblici e la distribuzione. Registrare un ADR quando una modifica
cambia componenti principali, interfacce, storage o confini di sicurezza.

## Verifiche e operatività

Il workflow `.github/workflows/jekyll-gh-pages.yml` prepara i file statici e
pubblica su GitHub Pages su push a `main`, avvio manuale ed eventi delle PR
(apertura, nuovi commit, riapertura, chiusura). Ogni run ricostruisce l'intero
sito: `main` in radice e la HEAD di ogni PR aperta dalla repository in
`/pr-preview/pr-<numero>/`. Usa i permessi Pages e l'ambiente `github-pages`;
il funzionamento è descritto in [DEVELOPMENT.md](DEVELOPMENT.md#anteprime-delle-pull-request).

Sono presenti test del servizio e prove browser di navigazione e modulo, oltre
al packaging; non una suite completa dei calcoli. Le verifiche manuali e i limiti dei
controlli statici sono descritti in [DEVELOPMENT.md](DEVELOPMENT.md). L'integrazione
su `main` può attivare il deploy esistente: il proprietario ne valuta l'effetto e
il rollback. Le release versionate seguono [VERSIONING_POLICY.md](../VERSIONING_POLICY.md).

## Pacchetti scaricabili

`tools/build_release.py` legge manifest, note e file applicativi da un commit Git
esplicito. Genera uno ZIP portabile, `release.json`, `RELEASE_NOTES.md` e
`SHA256SUMS`; non trasforma l'HTML e non aggiunge dipendenze all'applicazione.
`releases/manifest.json` contiene i file comuni obbligatori, il pattern per
scoprire gli strumenti in radice e le directory pubbliche degli asset, enumerate
ricorsivamente. Il catalogo è ricavato dall'albero del commit: il manifest non
elenca i singoli strumenti. Il comando `check` mostra la selezione e valida i
collegamenti HTML locali senza richiedere una versione o note di rilascio.

I test in `tests/` riguardano il generatore e il verificatore. Il workflow
`release.yml` li esegue sulle PR e su `main`, insieme a `check` sul contenuto
effettivo del candidato; su avvio manuale prepara gli
artefatti di un commit integrato. Ha permessi di sola lettura sui contenuti e
non interviene nel workflow Pages. Tag e pubblicazione rimangono a Davide:
[procedura operativa](../releases/README.md).
