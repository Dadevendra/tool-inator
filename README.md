# Tool-inator

Tool-inator è una raccolta di strumenti web in italiano, presentati come le macchine di un
laboratorio. Si aprono nel browser, senza installazione e senza server, e lavorano sul
dispositivo: i dati inseriti negli strumenti non vengono inviati.

| Strumento | A cosa serve |
| --- | --- |
| [Spelling-inator](#spelling-inator) | Compitare parole, nomi e codici in sette alfabeti. |
| [Crono-inator](#crono-inator) | Date, durate, fusi orari e giorni lavorativi. |
| [Convert-inator](#convert-inator) | Oltre 40 grandezze e unità di misura. |
| [Qreator-inator](#qreator-inator) | QR code personalizzati. |
| [Subnet-inator](#subnet-inator) | Reti IPv4 e intervalli host. |
| [Diff-inator](#diff-inator) | Confronto fra testi e file. |
| [Passw-inator](#passw-inator) | Password casuali. |
| [Layer-inator](#layer-inator) | Sfondo rimosso e immagini divise in livelli. |
| [Valut-inator](#valut-inator) | Valute di oggi e del passato, con l'inflazione. |
| [Cert-inator](#cert-inator) | Certificati digitali, chiavi, richieste CSR e file firmati. |

La homepage raccoglie anche gli appunti del Dott. Vesper: quattro strumenti che hanno un
repository proprio e non fanno parte di questi file.

- **FileTrasf-inator**, un programma per Windows che copia file fra il PC e gli apparati di rete via SCP ([repository](https://github.com/FrancescoFdd5/FileTrasf-inator)).
- **Planim-inator**, un editor di planimetrie nel browser: muri, stanze, arredi in scala reale ed esportazione in PNG o SVG. Si apre dal [suo sito](https://francescofdd5.github.io/Planim-inator/) ([repository](https://github.com/FrancescoFdd5/Planim-inator)).
- **FabricIP-inator**, un programma per Windows che costruisce la mappa di una rete Cisco leggendo CDP e LLDP via SSH o telnet: mappa interattiva, diagramma draw.io e inventario in CSV ([repository](https://github.com/FrancescoFdd5/FabricIP-inator)).
- **Balilla-inator**, l'app Balilla (FrontEnd Balilla) per Android per le partite di calcio balilla tra amici: ingresso con QR, risultato firmato con passkey da ogni giocatore e classifica Elo. Si scarica dal [suo sito](https://matiz311.github.io/FrontEndBalilla/) ([repository](https://github.com/matiz311/FrontEndBalilla)).

## Come si usa

Apri `index.html` e seleziona uno strumento: si carica dentro la raccolta. Il pulsante
**Scheda** monta la sua macchina e spiega che cosa fa. Il logo **Tool-inator** torna al
catalogo mantenendo gli input, i comandi Indietro/Avanti del browser funzionano anche fra le
schede interne e l'indirizzo si può condividere: riapre lo stesso strumento e la stessa
scheda. Ricaricando la pagina gli input si perdono.

Ogni strumento si può anche aprire da solo, tenendo la directory `assets/` accanto agli HTML.
Serve la connessione per Qreator-inator, che carica la libreria QR, e per la modalità Foto di
Layer-inator, che carica il motore di analisi. Valut-inator la usa per i cambi del giorno; senza,
usa quelli salvati con lo strumento.

Non ci sono ancora release: quando saranno pubblicate nella sezione **Releases**, basterà
estrarre `tool-inator-v<versione>.zip` e aprire `index.html`.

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

In testa alla pagina, un quadrante mostra quanto è passato dell'anno: percentuale a quattro
decimali, mesi nelle loro proporzioni reali e conto alla rovescia fino al 31 dicembre. Accanto,
tre quadranti più piccoli per mese, trimestre e giorno. Il calcolo usa i millisecondi
effettivi, quindi tiene conto di mesi corti, anni bisestili e cambi dell'ora: il primo
trimestre 2024 dura 91 giorni meno un'ora.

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

Confronta due testi o file riga per riga e, dentro le righe modificate, evidenzia la parte cambiata. Le opzioni permettono di ignorare spazi, maiuscole e righe vuote; l'esportazione in `.txt` segue le stesse opzioni. Il confronto avviene nel browser, fino a 20.000 righe complessive e 3.000 modifiche.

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

## Valut-inator

Converte un importo fra 34 valute in uso e 21 sostituite dall'euro (lira, marco, franco, peseta…) e lo porta da un anno all'altro con l'inflazione: 100.000 lire del 1975 sono circa 652 euro di oggi. Un grafico mostra l'inflazione del Paese anno per anno; toccando una colonna si sceglie l'anno.

- **Prezzi.** Media annua dei prezzi al consumo della [Banca Mondiale](https://data.worldbank.org/indicator/FP.CPI.TOTL) (CC BY 4.0), dal 1960 o dal primo anno disponibile, completata per gli Stati Uniti con il CPI-U del BLS. Per l'euro valgono i prezzi italiani. «Oggi» usa i prezzi dell'ultimo anno completo, il 2025.
- **Cambi.** Per le valute del passato, i tassi fissi ufficiali con l'euro. Per le altre, quelli del giorno scaricati da jsDelivr: parte solo la richiesta dell'elenco, mai l'importo.
- **Limiti.** I valori sono indicativi. Il passaggio fra due valute avviene ai cambi di oggi, non a quelli dell'epoca. Le valute ridenominate partono dal primo anno dell'unità attuale. Per affitti, TFR e adeguamenti di legge fanno fede i coefficienti Istat.

## Cert-inator

Legge, verifica, crea e converte certificati X.509, firma e cifra file. Si incollano o si aprono sul banco certificati, chiavi, CSR, CRL, risposte OCSP e file firmati o cifrati, in PEM, DER, PFX, P7B, JKS, OpenSSH, JWK o P7M, anche protetti da password; chi è sul banco vale per tutte le schede. Da quattro elementi in su il banco si cerca, si ordina e si filtra per scadenza. Chiavi e password non lasciano la pagina e chiudendola spariscono.

- **Leggi.** Dati, scadenza, difetti, estensioni, impronte, nomi alternativi, testo completo e struttura ASN.1, in cui si cerca e che si scarica; ogni valore si copia e le voci con la sottolineatura si spiegano. Dice com'è fatto un PFX e legge la struttura di qualsiasi file ASN.1. Rapporto PDF, dati JSON, elenco per Excel e promemoria delle scadenze per il calendario. Di un file firmato (.p7m, .p7s) mostra chi l'ha firmato, quando e se è cambiato, e ne scarica il contenuto.
- **Verifica.** Costruisce la catena e controlla firme, date, vincoli delle CA, nome del server, uso e revoca, a oggi o a un'altra data. Dice che cosa non ha potuto controllare, mostra chi ha firmato chi sul banco e scarica il rapporto in PDF, anche breve, testo, CSV o JSON.
- **Crea.** Certificati autofirmati o firmati da una propria CA, richieste CSR, chiavi RSA, ECDSA ed Ed25519; rinnovo che conserva ciò che non si cambia e lascia indietro le estensioni che non servono; una CA completa per la rete interna, con quante CA intermedie servono, da mettere in fila trascinandole, e i certificati in uno ZIP, ognuno con il suo modello, oppure tanti certificati insieme firmati da una CA già esistente. Modelli per server, client, posta, documenti, Desktop remoto, controller di dominio, smart card, marche temporali; estensioni proprie.
- **Converti.** PEM, DER, catena, sole CA intermedie, tutto il banco in un PEM, P7B, PFX (anche con la vecchia cifratura 3DES), PKCS#8, PKCS#1 e SEC1, keystore e truststore Java, OpenSSH, JWK. I certificati di una catena si aggiungono, si tolgono e si riordinano trascinandoli; una linea spezzata segna dove uno non ha firmato l’altro. Prepara anche la configurazione di OpenSSL e certreq per rifare la richiesta altrove e i record DNS TLSA e DKIM.
- **Firma.** Firma un file, con il contenuto o separata, anche aggiungendosi a chi ha già firmato (CAdES); lo cifra per i certificati scelti e apre quelli ricevuti.
- **Confronta e Revoca.** Certificato e chiave vanno insieme? Che cosa cambia fra due o più certificati, o fra le loro catene? Che cos'è questo OID? Creazione e aggiornamento di CRL, richieste e risposte OCSP.

Una pagina web non può collegarsi a un server per leggerne il certificato, scaricare CRL e risposte OCSP o vedere le CA fidate del sistema: questi file si scaricano a parte, con i comandi che lo strumento indica, e si mettono sul banco. Oppure se ne occupa [Ultracert-inator](https://github.com/Dadevendra/ultracert-inator), il programma per Windows con la stessa interfaccia, a cui rimanda il tasto **Potenzia a Ultracert-inator**. Per le chiavi di una CA in produzione resta preferibile un HSM o un computer scollegato dalla rete.

## Request-inator

Il modulo in fondo alla homepage raccoglie idee e segnalazioni, senza account né e-mail. Non è
uno strumento e non compare nel catalogo o nel conteggio. Ogni richiesta accettata diventa
un'issue pubblica e anonima con una valutazione provvisoria; se e quando svilupparla lo decide
il proprietario. Il servizio che la riceve è separato dal sito:
[funzionamento e configurazione](docs/REQUEST_INATOR.md).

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

## Accessibilità e compatibilità

Ogni campo ha la sua etichetta, i risultati sono in aree `aria-live`, il fuoco da tastiera è
sempre visibile e le animazioni si fermano con `prefers-reduced-motion`.

Serve un browser aggiornato: Chrome, Edge, Firefox o Safari, con `Intl`, `:has()` e
`light-dark()`. Le prove automatiche usano Chromium; gli altri browser si verificano a mano.

## Sviluppo e contributi

La raccolta è fatta di file statici, senza framework e senza build. Il merge su `main`, che
pubblica il sito, è riservato a Davide (`Dadevendra`).

| Per | Leggere |
| --- | --- |
| Proporre una modifica | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Aggiungere uno strumento | [Nuovo strumento](docs/NUOVO_STRUMENTO.md) |
| Avviare, provare, vedere le anteprime | [Sviluppo e verifiche](docs/DEVELOPMENT.md) |
| Capire la struttura | [Architettura](docs/ARCHITECTURE.md) |
| Lavorare con un assistente AI | [AGENTS.md](AGENTS.md) |
| Gestire le issue | [Triage](docs/issue-triage.md) |
| Segnalare un problema di sicurezza | [SECURITY.md](SECURITY.md) |
| Preparare una versione | [Versioning](VERSIONING_POLICY.md) e [release](releases/README.md) |
| Sapere che cosa manca | [Roadmap](docs/ROADMAP.md) |

La repository adotta la baseline InitRepo 0.1.0, con le
[eccezioni del progetto](docs/INITREPO_ADOPTION.md). La licenza d'uso è ancora da definire.
