# Tool-inator

Tool-inator è una raccolta di strumenti web statici. Contiene **Spelling-inator**, per compitare testi con alfabeti fonetici in più lingue, **Crono-inator**, per date, orari e durate, **Convert-inator**, per convertire oltre 40 grandezze e unità di misura, e **Qreator-inator**, per creare QR code personalizzati. Sono inclusi anche **Subnet-inator** per il calcolo delle reti IPv4, **Diff-inator** per confrontare file e testi affiancati, **Passw-inator** per generare password sicure e **Layer-inator** per togliere lo sfondo e scomporre un'immagine in livelli.
Gli strumenti HTML si aprono direttamente nel browser: niente installazione e niente server. Le elaborazioni applicative avvengono localmente, mentre Qreator-inator carica la libreria QR da jsDelivr e Layer-inator carica da jsDelivr il motore di analisi.
Gli strumenti locali sono accessibili senza cambiare pagina, con ritorno alla Home, cronologia
Indietro/Avanti e conservazione degli input nella sessione. In fondo alla homepage si trova **Request-inator**, un canale separato dal catalogo
per proporre nuove funzioni e segnalare problemi senza account GitHub. Non è un tool
e non rientra nel conteggio degli strumenti.

La homepage rimanda anche a quattro strumenti che hanno un repository proprio e non fanno parte dei file di questa raccolta. Nel catalogo sono raggruppati nella categoria **External-Inator**:

- **FileTrasf-inator**, un programma per Windows che copia file fra il PC e gli apparati di rete via SCP ([repository](https://github.com/FrancescoFdd5/FileTrasf-inator)).
- **Planim-inator**, un editor di planimetrie nel browser: muri, stanze, arredi in scala reale ed esportazione in PNG o SVG. Si apre dal [suo sito](https://francescofdd5.github.io/Planim-inator/) ([repository](https://github.com/FrancescoFdd5/Planim-inator)).
- **FabricIP-inator**, un programma per Windows che costruisce la mappa di una rete Cisco leggendo CDP e LLDP via SSH o telnet: mappa interattiva, diagramma draw.io e inventario in CSV ([repository](https://github.com/FrancescoFdd5/FabricIP-inator)).
- **Balilla-inator**, l'app Balilla (FrontEnd Balilla) per Android per le partite di calcio balilla tra amici: ingresso con QR, risultato firmato con passkey da ogni giocatore e classifica Elo. Si scarica dal [suo sito](https://matiz311.github.io/FrontEndBalilla/) ([repository](https://github.com/matiz311/FrontEndBalilla)).

## Convenzione dei nomi

https://dadevendra.github.io/tool-inator/pr-preview/

Ogni strumento pubblicato nella raccolta deve avere un nome che termina con `-inator`. Il suffisso è obbligatorio e fa parte dell'identità del tool: non usare nomi generici come nome principale. Una breve descrizione può spiegare la funzione, ma il nome mostrato nella homepage, il titolo della pagina e il nome del file devono mantenere la denominazione `-inator`. Le schede interne a uno strumento sono funzionalità e possono avere etichette descrittive normali.

## Stato del progetto

Raccolta statica in sviluppo, con homepage `index.html` che presenta gli strumenti disponibili.
È presente un workflow Pages per pubblicare il sito su
GitHub Pages quando cambia `main`, o su avvio manuale. Lo stesso workflow pubblica
un'anteprima di ogni PR aperta da un branch della repository in
`/pr-preview/pr-<numero>/`, per provarla senza integrarla su `main`
([dettagli](docs/DEVELOPMENT.md#anteprime-delle-pull-request)). Non sono presenti tag,
release versionate al momento dell'introduzione della struttura di rilascio.
Sono disponibili test automatici del packaging, del servizio richieste e della
navigazione/modulo nel browser; non coprono tutti i calcoli degli strumenti. Le funzioni elencate sotto sono
implementate nel file HTML; questo non equivale a una validazione completa su
tutti i browser.

## Crono-inator

Sette funzioni, una per scheda, raccolte dentro Crono-inator. La scheda attiva finisce nell'indirizzo
(`...html#lavorativi`), così un link porta direttamente allo strumento giusto.

| Scheda | A cosa serve |
| --- | --- |
| **Aggiungi / togli** | Sposta una data avanti o indietro di anni, mesi, settimane, giorni, ore, minuti e secondi. Capisce anche il linguaggio normale: `togli 7 giorni e 22 ore`, `+2 settimane`, `aggiungi mezz'ora`. |
| **Differenza** | Quanto tempo passa fra due istanti, scomposto in anni, mesi e giorni, più i totali in giorni, ore, minuti e secondi. |
| **Giorni lavorativi** | Conta i giorni lavorativi fra due date, oppure trova la data che dista N giorni lavorativi. Esclude weekend e festività nazionali italiane; le chiusure aziendali e il santo patrono si aggiungono a mano. |
| **Somma ore** | Somma una lista di durate scritte come `7:45`, `7:45:30`, `3h 30m`, `90m`, `2,5h`, anche negative. Converte fra ore decimali e hh:mm. |
| **Fusi orari** | Converte un istante fra due fusi e lo mostra in contemporanea in nove città del mondo, con l'offset UTC del momento. |
| **Timestamp Unix** | Da timestamp a data e viceversa, riconoscendo da solo secondi, millisecondi e microsecondi. |
| **Info data** | Settimana ISO, giorno dell'anno, trimestre, giorni nel mese, anno bisestile, data della Pasqua, distanza da oggi, festività. |

## Spelling-inator

Spelling-inator trasforma il testo digitato in una sequenza di lettere e relative parole di riferimento, aggiornando i risultati in tempo reale. Supporta sette modalità: alfabeto italiano, alfabeto telefonico spagnolo, alfabeto tradizionale francese, alfabeto NATO/ICAO e modalità regionali **sardo**, **modenese** e **siciliano**. Gestisce anche numeri, simboli e lettere accentate, adatta le etichette dell'interfaccia alla lingua selezionata e permette di copiare il risultato in testo semplice. I sette alfabeti sono sempre visibili. La scelta resta salvata nel browser.

Le modalità regionali sono alfabeti personalizzati con parole documentate, non
standard fonetici ufficiali. Le etichette dell'interfaccia sono localizzate (traduzioni regionali da validare); numeri, simboli e descrizioni degli accenti restano in italiano; le lettere senza voce regionale usano il NATO. [Parole, fonti e convenzioni](docs/SPELLING_LANGUAGES.md).

## Qreator-inator

Crea QR code per link e testo libero, reti Wi-Fi, email, numeri di telefono e WhatsApp. Permette di personalizzare colori, forme e logo, con anteprima e download nei formati PNG, JPG e SVG. Il generatore QR viene caricato da jsDelivr.

## Convert-inator

Convert-inator converte oltre 40 grandezze, tra cui lunghezza, area, volume, massa, tempo, temperatura, velocità, pressione, energia, potenza, dati digitali, grandezze elettriche e basi numeriche. Le conversioni sono aggiornate in tempo reale, con risultati per tutte le unità della categoria, ricerca delle unità e selezione rapida delle unità di partenza e arrivo. Il righello interattivo permette di regolare il valore trascinando e conserva una breve inerzia allo scorrimento al rilascio.

## Subnet-inator

Calcola una rete IPv4 inserendo un indirizzo e un prefisso CIDR (da /0 a /32) oppure una subnet mask. Mostra indirizzo di rete, broadcast, wildcard mask, primo e ultimo indirizzo host, numero totale di indirizzi, host utilizzabili e rappresentazione binaria dell'indirizzo. Gestisce i casi /31 per collegamenti punto-punto e /32 per singoli indirizzi. L'indirizzo si può impostare anche bit per bit con 32 levette, il prefisso con un cursore.

## Diff-inator

Confronta due testi per righe, parole o caratteri, evidenziando aggiunte e rimozioni. Le opzioni permettono di ignorare differenze tra maiuscole e minuscole e di normalizzare gli spazi. Il confronto avviene nel browser; per contenere l'uso di memoria e CPU sono applicati limiti alla dimensione degli input e alla matrice di confronto.

## Passw-inator

Genera una o più password con lunghezza configurabile da 8 a 128 caratteri e gruppi selezionabili (minuscole, maiuscole, numeri e simboli). La selezione casuale usa `crypto.getRandomValues()` con campionamento senza bias modulo, quando disponibile. È possibile escludere caratteri ambigui e copiare singole password o l'intero gruppo. La stima di entropia è teorica e dipende dall'ampiezza dell'alfabeto e dalla lunghezza; non viene verificata rispetto a servizi esterni.

## Layer-inator

Toglie lo sfondo da un'immagine, isola il soggetto in primo piano e scompone il resto in livelli ordinati per distanza. L'immagine non lascia il browser.

- **Foto.** Un modello riconosce il soggetto, un secondo stima la profondità e un terzo riconosce gli oggetti. Il soggetto è diviso solo quando è composto da più oggetti interi (tazza, piattino e cucchiaino); un animale o un veicolo resta un livello unico. Lo sfondo è diviso in piani, da 1 a 5 o in automatico. Le zone nascoste dal soggetto sono riempite con una sfumatura.
- **Grafica o logo.** Un livello per colore, senza modelli e senza connessione.
- **Correzioni.** Stacca oggetto porta su un livello suo l'elemento cliccato, anche nello sfondo. Pennello Aggiungi/Togli, estensione del soggetto, morbidezza e pulizia dei bordi.
- **Viste.** Soggetto, livelli con visibilità singola, vista esplosa in 3D e originale.
- **Export.** Soggetto PNG (trasparente o su tinta unita), singolo livello PNG, tutti i livelli in ZIP o in un PSD.

I livelli sono una ricostruzione: un file PNG o JPG non conserva quelli usati per crearlo. Un oggetto coperto da un altro resta con la parte nascosta mancante. Il riconoscimento può sbagliare su oggetti sottili, vetri, riflessi e scene senza un soggetto chiaro. Le immagini oltre 12 megapixel (4 sui dispositivi touch) o 4096 px per lato vengono ridotte. Al primo uso della modalità Foto si scaricano circa 60 MB; la connessione serve per il motore ONNX Runtime Web.

### Barre di avanzamento di Crono-inator

In testa alla pagina, quanto è passato dell'anno in corso: percentuale a quattro
decimali, tacche dei mesi nelle loro posizioni reali (gennaio è più largo di
febbraio) e conto alla rovescia fino al 31 dicembre, aggiornato ogni secondo.
Sotto, tre barre sottili per mese, trimestre e giorno.

Sono calcolate sui millisecondi effettivi, quindi mesi corti, anni bisestili e
giorni del cambio dell'ora tornano da soli: il primo trimestre 2024 dura
91 giorni meno un'ora, e la percentuale ne tiene conto.

## Come si usa

Apri `index.html` e seleziona uno strumento: si carica all'interno della raccolta.
Il logo **Tool-inator** torna al catalogo mantenendo gli input; i comandi Indietro/Avanti del
browser funzionano anche fra le schede interne. Puoi condividere l'URL dell'index
con lo strumento e la scheda selezionati. Un reload ricrea gli input iniziali.
I file HTML degli strumenti restano apribili direttamente, con un link Home. `Qreator-inator.html` richiede una connessione per caricare la libreria QR; `Layer-inator.html` la richiede per il motore di analisi delle foto.
Conservare la directory `assets/` accanto agli HTML, anche quando si usa `file://`.

Per i pacchetti versionati, quando pubblicati nella sezione **Releases**, scaricare
`tool-inator-v<versione>.zip`, estrarlo e aprire `index.html` nella cartella estratta.
La [guida alle release](releases/README.md) descrive preparazione, verifica e
pubblicazione riservata a Davide; questa struttura non assegna la prima versione.

## Request-inator

Il modulo dedicato in fondo alla homepage è visivamente separato dal catalogo e raccoglie un testo libero con consenso alla pubblicazione. Request-inator non è uno strumento e non compare tra le schede né nel conteggio. Non serve un account o un'e-mail. Ogni richiesta accettata produce un'issue con priorità provvisoria, fattibilità ed evidenze da valutare. L'identità resta anonima; lo sviluppo e l'eventuale PR richiedono una decisione del proprietario.

**Il servizio di ricezione deve essere configurato e attivato prima dell'uso.**
Fino ad allora il modulo mostra “Invio in attivazione”. È predisposto un servizio
Cloudflare separato con Turnstile, quote e credenziali GitHub sul server:
[configurazione e collaudo](docs/REQUEST_INATOR.md). Il merge di questa funzione
non effettua un deploy del servizio e non abilita automaticamente gli invii.

## Dettagli di calcolo

- **Fuso orario.** Tutti i calcoli usano il fuso del dispositivo, tranne nella
  scheda Fusi orari. Homepage e Crono-inator mostrano subito in alto il fuso
  attuale, con sigla disponibile nel browser (es. `CET`/`CEST`), offset UTC
  completo e identificativo del fuso (es. `Europe/Rome`). **Copia fuso** copia
  questi dati per condividerli; se gli appunti non sono disponibili, seleziona
  il testo per la copia manuale. L'indicazione segue l'ora legale e gli eventuali
  cambi di fuso del dispositivo mentre la pagina è aperta. Per un meeting
  futuro, usare la scheda Fusi orari con la data prevista: l'offset può cambiare.
- **Calendario contro tempo trascorso.** Anni, mesi, settimane e giorni seguono
  il calendario: l'ora sull'orologio resta la stessa anche attraverso il cambio
  dell'ora legale. Ore, minuti e secondi sono tempo effettivamente trascorso.
- **Fine mese.** Il 31 gennaio più un mese dà l'ultimo giorno di febbraio.
- **Settimana ISO 8601.** Inizia di lunedì; la settimana 1 è quella che contiene
  il primo giovedì dell'anno.
- **Festività italiane.** Capodanno, Epifania, Pasqua, Lunedì dell'Angelo,
  25 aprile, 1 maggio, 2 giugno, Ferragosto, 4 ottobre (San Francesco, dal 2026),
  Ognissanti, Immacolata, Natale e Santo Stefano. La Pasqua è calcolata, non
  tabellata, quindi vale per qualunque anno.

## Grafica

Homepage e strumenti condividono un'unica grafica: i comandi sono in rilievo, i
risultati incisi, e la luce segue il mouse. Ogni strumento prende i colori dalla
macchina che lo rappresenta e ne riprende i pezzi nei comandi: tamburi,
quadranti, levette, telaietti.

L'interruttore della lampada, in alto a destra, passa dalla versione chiara a
quella scura e viceversa. Senza una scelta vale l'impostazione del sistema; la
scelta resta salvata nel browser e vale per tutti gli strumenti.

## Accessibilità

Ogni campo ha la sua etichetta, i risultati sono in aree `aria-live`, le barre
sono `role="progressbar"` con valore leggibile, il fuoco da tastiera è sempre
visibile e le animazioni si fermano con `prefers-reduced-motion`.

## Compatibilità

Un browser aggiornato: Chrome, Edge, Firefox o Safari. Servono `Intl`,
`:has()` e le proprietà personalizzate CSS.

La compatibilità prevista richiede una verifica manuale sul browser interessato;
non è disponibile una matrice automatizzata di compatibilità.

## Sviluppo, test e struttura

Per usare localmente la raccolta non serve una build o installare pacchetti applicativi.
Ogni strumento rimane un documento HTML autonomo; grafica, navigazione e modulo
condividono piccoli asset locali, senza framework o build applicativa.
La scelta del file singolo è documentata in [ARCHITECTURE.md](docs/ARCHITECTURE.md).

Per avviare un server locale opzionale, dalla radice della repository con Python 3:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Aprire <http://127.0.0.1:8000/index.html> e seguire i collegamenti agli strumenti.
I requisiti opzionali, i casi di verifica manuale e i limiti dei controlli sono in
[DEVELOPMENT.md](docs/DEVELOPMENT.md). La preparazione dei file statici per Pages è distinta
dai test delle funzioni: per ogni PR documentare i controlli realmente eseguiti.

Per verificare lo strumento di packaging, con Git e Python 3.12 o successivo:

```sh
python -m unittest discover -s tests -p 'test_*.py' -v
```

Il workflow **Release checks and package** esegue questi test sulle PR e su `main`
e verifica la selezione dei file reali del commit. Gli strumenti sono scoperti
automaticamente per suffisso e gli asset dalle directory pubbliche del manifest;
aggiunte e rimozioni non richiedono elenchi nelle regole o nel workflow.
Su avvio manuale prepara ZIP, note, metadati e checksum da un commit integrato;
ha permessi di sola lettura sui contenuti e non pubblica release.

| Percorso | Contenuto |
| --- | --- |
| `Crono-inator.html` | Calcolatore di date, orari e durate. |
| `Spelling-inator.html` | Compitazione del testo con sette alfabeti. |
| `Convert-inator.html` | Conversione di oltre 40 grandezze e unità di misura. |
| `Qreator-inator.html` | Creazione e personalizzazione di QR code, con export PNG/JPG/SVG. |
| `Subnet-inator.html` | Calcolo di subnet IPv4 e intervalli host. |
| `Diff-inator.html` | Confronto affiancato di file e testi con navigazione delle differenze ed export diff. |
| `Passw-inator.html` | Generazione locale di password casuali con Web Crypto. |
| `Layer-inator.html` | Rimozione dello sfondo e scomposizione delle immagini in livelli, con export PNG/ZIP/PSD. |
| `Request-inator.html` | Canale dedicato a richieste e segnalazioni, escluso dal catalogo degli strumenti. |
| `index.html` | Homepage, contenitore degli strumenti e navigazione senza cambio pagina. |
| `assets/` | Navigazione, modulo, stili e sola configurazione pubblica della ricezione. |
| `server/request-inator/` | Servizio dedicato per richieste senza account e apertura di issue. |
| `docs/` | Architettura, sviluppo, roadmap, triage e adozione della baseline. |
| `AGENTS.md` e `CLAUDE.md` | Istruzioni degli assistenti di sviluppo. |
| `CONTRIBUTING.md` | Regole per utenti, branch, PR e collaborazione tra agenti. |
| `.github/` | Proprietari del codice e modelli di issue e PR. |
| `.github/workflows/jekyll-gh-pages.yml` | Build e deploy GitHub Pages di `main` e delle anteprime delle PR. |
| `.github/workflows/release.yml` | Test del packaging e preparazione manuale degli artefatti. |
| `releases/` | Manifest, modello delle note e procedura di rilascio. |
| `tools/` e `tests/` | Generatore/verificatore del pacchetto e relativi test. |
| `SECURITY.md` | Segnalazioni sensibili e gestione dei segreti. |
| `CHANGELOG.md` e `VERSIONING_POLICY.md` | Modifiche e regole per eventuali release. |

## Collaborazione e governance

La repository adotta la baseline **InitRepo 0.1.0**, adattata a un'applicazione
statica. Le specializzazioni sono in [INITREPO_ADOPTION.md](docs/INITREPO_ADOPTION.md).

- [Regole per utenti e contributori](CONTRIBUTING.md)
- [Regole comuni per gli assistenti di sviluppo](AGENTS.md)
- [Triage delle issue](docs/issue-triage.md)
- [Roadmap e attività ancora da decidere](docs/ROADMAP.md)
- [Policy di sicurezza](SECURITY.md)
- [Versioning e release](VERSIONING_POLICY.md)

Ogni attività ha un referente umano e un branch isolato. Il merge su `main` è
riservato a Davide (`Dadevendra`), anche per il lavoro prodotto da AI. Le istruzioni
versionate non attivano le protezioni GitHub: la configurazione dei ruleset spetta
al proprietario. La licenza d'uso è ancora da definire dal proprietario.
