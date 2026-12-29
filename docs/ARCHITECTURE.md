# Architettura di Tool-inator

## Scopo e confini

La homepage `index.html` è il catalogo e il contenitore degli strumenti: li carica in iframe
al primo uso, ricavandoli dai propri link `data-tool`, e torna al catalogo con il logo o con
la cronologia del browser. Ogni strumento resta un documento apribile da solo e lavora nel
browser. Solo l'invio delle richieste usa un servizio remoto, separato dal sito.

## Componenti e flusso

| Componente | Responsabilità |
| --- | --- |
| `index.html` | Catalogo, contenitore degli strumenti, sezione richieste e fuso locale attuale. |
| `*-inator.html` | Uno strumento per file, con la logica e gli stili che gli sono propri. Le funzioni sono descritte nel [README](../README.md). |
| `Request-inator.html` | Entry point autonomo del modulo richieste, che la homepage mostra in fondo. |
| `assets/surface.css` | Base grafica comune: colori, font, luce, tasti e campi. Ogni colore ha la versione chiara e quella scura con `light-dark()`. `--enamel` è la tinta dei comandi, che ogni strumento ridefinisce; `--accent` ne è la versione leggibile come testo, schiarita al buio. Rilievi e pozzetti sono ripresi da neu (licenza MIT), senza dipendenze. |
| `assets/laboratory.css` | Stili della sola homepage. |
| `assets/tool.css` | Stili comuni degli strumenti: `.panel` in rilievo per i comandi, `.panel.result` inciso per le risposte, `.seg` per i selettori, `.go` per l'azione principale. |
| `assets/fonts/` | Instrument Sans (licenza OFL), servito dal sito. |
| `assets/theme.js` | Modalità chiara e scura: legge la scelta salvata prima degli stili, crea l'interruttore nelle pagine aperte da sole e anima il cambio con le View Transitions (dove mancano, o con movimento ridotto, il cambio è immediato). Gli strumenti aperti nella homepage ricevono la scelta con un messaggio. |
| `assets/light.js` | La luce: segue il mouse e scrive il verso delle ombre sugli elementi visibili. Uno strumento aperto nella homepage le passa la posizione del mouse. |
| `assets/tool-sheet.js` | Disegno e pulsante **Scheda** su ogni strumento, e finestra della scheda. Il testo è il blocco `.more` o, se manca, la descrizione. |
| `assets/inator/<Nome>.webp` | Disegno di ogni strumento locale (560×500, sfondo trasparente) o schizzo di quelli di Vesper (684×420), creato da `tools/draw_machine.py`. Senza file si usa `Prototype.webp`. |
| `assets/inator/engine.js` e `machines.js` | Motore WebGL2, senza librerie, e modelli di tutte le macchine; sono scaricati solo quando si apre una scheda. |
| `assets/laboratory.js` e `tool-navigation.js` | Ricerca nel catalogo, frame conservati, routing, schede interne e messaggi verificati per finestra e origine. `tool-navigation.js` misura anche `--view-top` e `--view-height`. |
| `assets/request-form.*` | Modulo pubblico condiviso. |
| `assets/layer-inator/` | Modelli U²-Net (soggetto), MiDaS (profondità) e MobileSAM (oggetti) con le relative licenze, caricati solo in modalità Foto. |
| `assets/valut-inator/dati.js` | Valute, prezzi al consumo e cambi di riserva di Valut-inator, generati da `tools/update_currency_data.py`. |
| `assets/cert-inator/motore.js` | Motore di Cert-inator, senza interfaccia e senza librerie: ASN.1, certificati, CSR, CRL, OCSP, chiavi, PKCS#7 e PKCS#12, verifica della catena, rapporti. Lo usano la pagina e i test in Node. |
| `assets/omissis-inator/motore.js` | Motore di Omissis-inator, senza interfaccia e senza librerie: riconoscimento di log, configurazioni e dati, segnaposto e ritorno. Lo usano la pagina e i test in Node. |
| `server/request-inator/` | Worker, quote e idempotenza persistenti, triage e creazione issue; nessun deploy automatico. |
| `tools/generate_catalog.py` | Alla pubblicazione aggiunge alla copia del sito le schede dei nuovi strumenti (descrizione e `<template id="scheda">` della loro pagina), rimuove quelle senza file e aggiorna il conteggio. |
| Google Fonts | Solo la grafia di Vesper nella homepage; è presente un carattere di ripiego. |
| jsDelivr | `qr-code-styling` per Qreator-inator e ONNX Runtime Web per Layer-inator, a versione fissa; i cambi del giorno (solo dati) per Valut-inator. |

La scheda mostra la macchina a partire dal suo disegno: stende il foglio visto dal punto
`view` del modello e monta un pezzo alla volta le parti con `ex`. Per questo il disegno va
rifatto quando cambiano il modello o `view`. Senza WebGL2 resta il disegno; con movimento
ridotto la macchina è già montata; uno strumento senza modello riceve il prototipo.

Gli eventi degli input avviano i calcoli nel browser e aggiornano il DOM. Gli
intervalli di calendario e il tempo effettivamente trascorso sono trattati in
modo distinto. Le schede usano il fuso del dispositivo, salvo la conversione
esplicita tra fusi orari.

Homepage e Crono-inator rilevano il fuso tramite `Intl.DateTimeFormat` e l'offset
tramite `Date.getTimezoneOffset()` sull'istante corrente. Mostrano la sigla
fornita dal browser, quando disponibile, insieme a offset UTC e identificativo
del fuso. In assenza di una sigla usano l'offset senza inventare abbreviazioni.
L'indicazione si aggiorna ogni secondo e al ritorno sulla pagina. La copia usa la
clipboard con selezione manuale come ripiego.

Spelling-inator costruisce i dizionari regionali dalle parole in `REGIONAL`,
usando il NATO per le lettere non definite e l'italiano per numeri, simboli e
descrizioni degli accenti. Le etichette regionali sono localizzate e da validare; le parole dei
risultati hanno l'attributo `lang` della modalità (`sc`, `egl`, `scn`), oppure `en` per il
ripiego NATO. Il testo in ingresso viene normalizzato in Unicode NFC per trattare nello
stesso modo accenti composti e decomposti. Fonti e convenzioni sono in [SPELLING_LANGUAGES.md](SPELLING_LANGUAGES.md).

Cert-inator affida firme, chiavi e cifratura a WebCrypto, che è disponibile anche da
`file://`. Nel motore ci sono solo gli algoritmi che WebCrypto non ha e che servono a
leggere o scrivere file esistenti: MD5, 3DES, RC2 (sola lettura) e la derivazione di
PKCS#12. Chiavi e certificati stanno in memoria: niente rete e niente storage. La verifica
segue la RFC 5280 e distingue ciò che non è riuscita a controllare da ciò che è a posto;
una pagina web non può sapere quali radici siano fidate per il sistema, e lo dichiara.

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

`localStorage` conserva solo tre preferenze: `spell-mode` (alfabeto di Spelling-inator),
`conv` (ultima conversione di Convert-inator) e `tool-inator-theme` (modalità chiara o
scura). Per il resto gli strumenti non conservano i dati inseriti e non li inviano mai,
compresi loghi e immagini. Nell'index l'hash identifica strumento e scheda interna; gli iframe mantengono
gli input tornando alla Home, fino a reload o chiusura della pagina.

Request-inator invia via HTTPS a un Worker Cloudflare con Turnstile; un Durable
Object SQLite conserva quote, hash operativi e idempotenza, mentre testo della
richiesta e analisi sono pubblicati in un'issue GitHub. Le credenziali restano sul
server. Non sono richiesti account o e-mail del visitatore. Componenti, limiti e
attivazione sono in [REQUEST_INATOR.md](REQUEST_INATOR.md); la decisione è in
[ADR 0001](adr/0001-navigation-and-public-intake.md).

## Scelta del file singolo

Gli strumenti restano in radice, un HTML ciascuno, perché si possano usare anche come file
scaricati insieme ad `assets/`. È un'eccezione motivata alla struttura `src/` consigliata da
InitRepo: niente framework e niente build applicativa. Registrare un ADR quando una modifica
cambia componenti principali, interfacce, storage o confini di sicurezza.

## Pubblicazione e pacchetti

Il sito è pubblicato da `jekyll-gh-pages.yml`, che include le anteprime delle PR:
[funzionamento](DEVELOPMENT.md#pubblicazione-su-pages). Il merge su `main` avvia il deploy: il
proprietario ne valuta l'effetto e il rollback.

I pacchetti scaricabili sono generati da `tools/build_release.py` da un commit esplicito:
ZIP portabile, `release.json`, `RELEASE_NOTES.md` e `SHA256SUMS`, senza trasformare l'HTML.
`releases/manifest.json` contiene i file comuni, il pattern degli strumenti e le directory
degli asset. Il workflow `release.yml` controlla il candidato sulle PR e su `main` e, su
avvio manuale, prepara gli artefatti; tag e pubblicazione restano a Davide:
[procedura](../releases/README.md).
