# Changelog

## Unreleased

### Added

- Cert-inator: legge, verifica, crea e converte certificati digitali, chiavi, CSR, CRL e risposte OCSP nel browser, senza inviare niente. Comprende una CA completa per la rete interna, il rinnovo che conserva le estensioni e i file PFX per Windows. I test confrontano il motore con OpenSSL e gli fanno aprire i file scaricati dalla pagina.
- Cert-inator firma e cifra file: scheda **Firma** per i .p7m e i .p7s (CAdES), anche in aggiunta a chi ha già firmato, e per i file cifrati; sul banco si aprono quelli ricevuti e le marche temporali.
- Cert-inator legge e scrive keystore Java JKS, chiavi OpenSSH e JWK, legge JCEKS, chiavi protette con scrypt e PFX con PBMAC1, e verifica anche le firme secp256k1, P-224 e brainpool. Prepara `openssl.cnf`, INF di certreq, record TLSA e DKIM, promemoria `.ics` delle scadenze e risposte OCSP.
- Cert-inator segnala le chiavi RSA deboli (ROCA, primi vicini, fattori piccoli) e i certificati pubblici che durano più di quanto consente il CA/Browser Forum; mostra per esteso SCT, qualifiche eIDAS e modelli di Active Directory. Una CA già sul banco firma più certificati insieme.
- Cert-inator cerca, ordina e filtra per scadenza ciò che è sul banco; confronta più di due elementi e le catene; mostra chi ha firmato chi; scarica i rapporti anche in versione breve, testo, CSV e JSON; riconosce gli OID e legge la struttura di qualsiasi file ASN.1.
- Cert-inator riordina le catene trascinandole, con il mouse, il dito o le frecce della tastiera: in Converti decide quali certificati entrano nel file e in che ordine, in Crea quante CA intermedie ci sono e chi firma chi.
- Cert-inator controlla i campi mentre si scrive e li spiega, assegna un modello a ogni certificato di una CA completa, lascia indietro le estensioni che non servono in un rinnovo e chiede conferma prima di far uscire una chiave privata senza password.
- Cert-inator ha il tasto **Potenzia a Ultracert-inator**, il programma per Windows che legge i certificati dai server.
- Valut-inator: converte valute di oggi e del passato, lira compresa, e riporta un importo da un anno all'altro con l'inflazione del Paese (#38). Cambi del giorno, o quelli salvati se manca la connessione; `tools/update_currency_data.py` aggiorna i dati una volta l'anno.
- Guida per i nuovi strumenti (`docs/NUOVO_STRUMENTO.md`): pagina di partenza, macchina 3D, disegno, scheda, regole dell'interfaccia. `tests/test_tool_style.py` controlla in ogni PR che pagina, macchina, disegno e scheda ci siano e seguano lo stile comune.
- `tools/draw_machine.py` crea il disegno CAD di una macchina dal suo modello 3D.
- Uno strumento può scrivere il testo della propria scheda in `<template id="scheda">`: il catalogo lo riporta in homepage. Layer-inator, finora senza spiegazione, ora ce l'ha.
- Modalità scura per homepage, strumenti e Request-inator, con l'interruttore della lampada in alto a destra: spegnendo, la luce si ritira nell'interruttore; accendendo, sfarfalla e si riallarga sul banco. Finché non si usa l'interruttore vale l'impostazione del sistema; la scelta resta salvata nel browser e vale per tutti gli strumenti. Con movimento ridotto il cambio è immediato. Sul telefono il fuso orario della homepage passa su una riga sopra il nome, che scorre via.

### Changed

- Linee guida e documentazione snellite: ogni regola sta in un posto solo. Corrette le parti superate, fra cui lo stato di Request-inator (il servizio è attivo) e le istruzioni sul catalogo della homepage.
- Più colore: i progetti della homepage, gli schizzi di Vesper e i fogli delle schede sono dipinti con i colori veri delle macchine. Passw-inator diventa blu e Layer-inator viola, per distinguerli da Spelling-inator.
- I comandi degli strumenti riprendono le loro macchine, disegnate come strumenti di precisione: una sola superficie chiara, incisioni sottili, grafite per le letture e il colore della macchina solo su tasti principali, spunte, indici e scelte attive.
  - Spelling-inator: il campo di testo è in alto, grande e a tutta larghezza, e la risposta compare sotto, una colonna per parola, solo quando c'è qualcosa da compitare. I sette alfabeti sono anelli dello stesso tamburo, tutti in vista, al posto dei tre pulsanti e del menu Altro; le lettere sono palette da tabellone.
  - Crono-inator: l'anno è un quadrante con i mesi, le tacche e la lancetta rossa su adesso; mese, trimestre e giorno sono tre quadranti piccoli.
  - Convert-inator: i due valori stanno alla pari ai lati del tasto che li scambia, come sui bracci di una bilancia.
  - Qreator-inator: l'anteprima è il foglio del plotter, con i crocini di registro e una spia rossa quando il QR rischia di non essere letto; le combinazioni di colori sono pennini nella loro sede.
  - Subnet-inator: l'indirizzo si imposta anche con 32 levette, una per bit (petrolio la rete, ambra gli host), e il prefisso con un cursore.
  - Diff-inator: i testi sono due fogli affiancati e una riga di lettura segna la differenza in esame.
  - Passw-inator: un tamburo per carattere, che gira a ogni nuova password.
  - Layer-inator: immagine e livelli stanno in telaietti da diapositiva, con cursori graduati per la vista esplosa.
- Tutti gli strumenti e Request-inator hanno la grafica della homepage: stessa superficie, stessa luce, stessi tasti e un solo font, con i comandi in rilievo e i risultati incisi. Calcoli, scorciatoie e indirizzi non cambiano. Palette, font e temi dei singoli strumenti sono rimossi, compresi il selettore chiaro/scuro di Crono-inator e il tema scuro automatico di Convert-inator e Qreator-inator, sostituiti dalla modalità scura comune. Gli strumenti non scaricano più font esterni: Instrument Sans è in `assets/fonts/`.
- Homepage ridisegnata come il banco di un laboratorio, nello stile di [neu](https://neu.beyondtheinnovation.com): una superficie sola illuminata da una luce che segue il mouse, con un alloggiamento scavato per ogni strumento e dentro il disegno CAD della sua macchina, che apre lo strumento. Ogni strumento ha il pulsante **Scheda**: il foglio di progetto si stende sul banco, i pezzi si alzano dal disegno uno alla volta, diventano materiali veri e si montano; accanto c'è la spiegazione. Gli strumenti esterni sono gli appunti del Dott. Vesper: quattro fogli con schizzo, nome scritto a mano, destinazione del link e scheda, dove lo strumento si costruisce a partire dal suo schizzo. Restano ricerca (anche fra gli appunti e nelle schede), navigazione incorporata, fuso orario e modulo richieste. Rimossi marquee, striscia dei numeri e filtri per categoria.
- `tools/generate_catalog.py` genera le schede nel nuovo formato e non aggiorna più la striscia dei numeri, rimossa.
- Homepage riallineata al mockup approvato: topbar fissa con navigazione, hero TOOL/INATOR con schema tecnico animato e striscia dei numeri, ricerca e filtri per categoria, schede tecniche su carta con nastro e codice a barre, scheda tecnica modale (violino per gli strumenti di Vesper), sezione del Dott. Vesper con timbro, segnale, bolle e schede tratteggiate inclinate, Request-inator con titolo e lista del mockup e footer blueprint. Link, navigazione incorporata, fuso orario e modulo richieste invariati.

- Overhaul grafico della homepage in chiave blueprint da laboratorio: carta millimetrata su blu inchiostro, marquee, schede tecniche per gli strumenti locali e sezione External-Inator come laboratorio del Dott. Vesper (viola/verde acido, foto d'archivio in bianco e nero, destinazione esterna dichiarata sulle schede). Contenuti, link e Request-inator invariati.
- Le schede della homepage che rimandano ad altre repository (Planim-inator, FileTrasf-inator, FabricIP-inator) ora hanno la categoria `External-Inator`.
- Aggiunta alla homepage la scheda esterna Balilla-inator, che rimanda al sito dell'app Balilla (repository FrontEndBalilla), nella categoria `External-Inator`.

### Fixed

- Cert-inator: in una CA, un limite sugli indirizzi IP come `10.0.0.0/8` veniva scritto come nome DNS: gli indirizzi restavano senza limite. Le CA create finora con quel limite vanno rifatte.
- Cert-inator: un nome alternativo scritto due volte finiva due volte nel certificato.
- Qreator-inator: accenti, `€` ed emoji finivano sbagliati nel QR. Un testo troppo lungo lasciava a video il QR precedente; ora al suo posto c'è l'avviso, e il download è fermo. I colori di partenza e la combinazione Tramonto non fanno più scattare l'avviso di contrasto basso. I numeri WhatsApp con `00` davanti funzionano.
- Crono-inator: «un'ora e mezza» e «tre giorni e 4 ore» perdevano un pezzo senza dirlo; ora mezzi e numeri in lettere sono capiti, e ciò che non è chiaro è segnalato. Accettati gli apostrofi dei telefoni e i timestamp con decimali. Con un dato non valido non restano i dettagli del calcolo precedente; le chiusure scritte male sono elencate.
- Convert-inator arrotondava i numeri interi oltre dieci cifre: 1 TiB ora è 1.099.511.627.776 byte.
- Diff-inator: un testo vuoto contava come una riga; la pagina si spostava mentre si scriveva; l'esportazione non teneva conto di **Ignora righe vuote**. **Copia A** e **Copia B** confermano la copia, le scorciatoie valgono anche con Cmd.
- Subnet-inator accetta `10.0.0.5/26`, `/26` e le virgole al posto dei punti (la tastiera numerica dell'iPhone), e si aggiorna mentre si scrive.
- Spelling-inator non riconosceva apostrofi, virgolette e trattini inseriti dai telefoni; l'icona della pagina non arriva più da un sito esterno.
- Passw-inator: «Copiata» torna «Copia» dopo un momento, **Copia tutte** compare solo con più password e la barra è piena a 128 bit, già una password robusta, invece che a 256.
- La ricerca in homepage ignora gli accenti: «festivita» trova Crono-inator.
- Il catalogo troncava al primo apostrofo la descrizione degli strumenti inseriti automaticamente.
- Su schermi molto stretti la riga data e **Adesso** di Crono-inator poteva sporgere dalla pagina.
- Passw-inator poteva mostrare una password diversa da quella copiata quando conteneva `&` seguito da `lt`, `gt` o simili.
- Negli strumenti aperti dalla homepage, la scelta delle unità di Convert-inator e gli avvisi di Convert-inator e Qreator-inator comparivano fuori dalla parte visibile della pagina.
- Qreator-inator mostrava insieme i campi di tutti i tipi di contenuto invece dei soli campi del tipo scelto.
- In Diff-inator i pulsanti **Apri file** sono raggiungibili da tastiera.
- Corretto il confronto affiancato di Diff-inator: le stringhe lunghe vengono mandate a capo all'interno della propria colonna, senza invadere il pannello adiacente. L'esportazione del confronto produce ora un file `.txt` con nome `diff-inator.txt`.
- Il generatore del catalogo (`tools/generate_catalog.py`) ora riconosce le schede `<article class="card tool-card">` locali e `<article class="ext tool-card">` esterne della nuova homepage e modifica solo le singole schede: i nuovi strumenti vengono inseriti nella griglia locale senza cancellare la sezione del Dott. Vesper tra le due griglie, che prima poteva sparire dal sito pubblicato, e il deploy Pages non fallisce più con «Nessuna scheda .tool-card trovata».
- Allineato `ACCEPT_REQUESTS` a `true` in `server/request-inator/wrangler.jsonc` e aggiornata la documentazione di Request-inator: il servizio è attivo e un deploy dal repository non sospende più la ricezione in silenzio.

### Added

- Nella scheda di Spelling-inator un clic su un tasto della macchina, o la stessa lettera sulla tastiera, la fa comparire sul tabellone con la sua parola. In quella di Balilla-inator un clic su una stecca, o un numero da 1 a 8, tira: la pallina corre davvero fra le stecche e si segna.
- Aggiunto Layer-inator: rimozione dello sfondo, soggetto in primo piano separazione degli oggetti che lo compongono e scomposizione in livelli per profondità (foto) o per colore (grafica), con pennello di correzione, vista esplosa ed export PNG, ZIP e PSD. I modelli U²-Net, MiDaS e MobileSAM sono in `assets/layer-inator/` (circa 46 MB); `tools/pack_layer_models.py` li rigenera dagli originali.
- Aggiunti Subnet-inator per il calcolo IPv4/CIDR, Diff-inator per confrontare testi e Passw-inator per generare password con Web Crypto. I tre strumenti sono autonomi, lavorano localmente e sono integrati nel catalogo della homepage.
- Aggiunto Qreator-inator per creare QR code personalizzati per link, testo, Wi-Fi, email, telefono e WhatsApp, con colori, logo ed export PNG/JPG/SVG.
- Homepage riordinata con Spelling-inator sempre al primo posto e strumenti online prima dei collegamenti GitHub; il contatore ora viene calcolato automaticamente dalle schede presenti.
- Aggiunto Convert-inator, con conversione di oltre 40 grandezze e unità, ricerca e righello interattivo con breve inerzia al rilascio.
- Request-inator in fondo alla homepage, chiuso inizialmente, con una domanda libera senza lunghezza minima, consenso e pagina autonoma.
- Servizio dedicato predisposto per invii senza account GitHub: Turnstile,
  validazione, quote persistenti, idempotenza, token GitHub App limitato a Issues e un'issue
  per richiesta con analisi iniziale di priorità, fattibilità ed evidenze.
  Attivazione e deploy del servizio da completare dal proprietario.
- Test del servizio e CI per navigazione, cronologia, stato conservato e modulo.
- Modalità regionali sardo, modenese e siciliano in Spelling-inator, con parole
  di riferimento documentate e ripiego NATO per le lettere non definite.
- Selettore compatto Altro per francese e lingue regionali, etichette localizzate e convenzioni documentate fuori dalla GUI.

- Aggiunto Spelling-inator, con alfabeti italiano, spagnolo, francese e NATO/ICAO.
- Scheda di FileTrasf-inator nella homepage: programma per Windows che trasferisce
  file agli apparati di rete via SCP, con collegamento al suo repository su GitHub.
- Scheda di Planim-inator nella homepage: editor di planimetrie nel browser,
  con collegamento alla versione pubblicata sul sito del suo repository.
- Scheda di FabricIP-inator nella homepage: programma per Windows che costruisce
  la mappa di una rete Cisco da CDP e LLDP, con collegamento al suo repository
  su GitHub.

- Fuso locale attuale visibile subito nello stato della homepage e nella testata
  di Crono-inator: sigla disponibile (CET/CEST/UTC, ecc.), offset UTC e
  identificativo del fuso, aggiornati anche al cambio dell'ora legale.
- Pulsante **Copia fuso** per condividere i dati, con selezione del testo se la
  clipboard non è disponibile.
- Baseline di inizializzazione adattata da InitRepo 0.1.0.
- Regole distinte per utenti e AI, con merge riservato a Davide (`Dadevendra`).
- Modelli di issue e PR, proprietario del codice, guida di sviluppo, architettura,
  roadmap e triage.
- Policy di sicurezza e di versioning, convenzioni di editor e file esclusi da Git.
- Struttura di release con manifest, modello delle note e istruzioni operative.
- Generatore e verificatore di ZIP, metadati e checksum da un commit Git esatto.
- Test del packaging e workflow di check/preparazione con permessi `contents: read`,
  senza creazione di tag o pubblicazione automatica delle release.
- Anteprime delle PR su GitHub Pages in `/pr-preview/pr-<numero>/`, con elenco in
  `/pr-preview/` e commento automatico con il link, per provare le modifiche
  senza integrarle su `main`. Le PR da fork sono escluse.
- Regola per proporre nella PR e nella consegna i link di anteprima della PR e
  delle pagine modificate, così ogni modifica web viene provata prima del merge.

### Changed

- Resi i download di Qreator-inator indipendenti dall'ambiente di origine, usando le API standard del browser.
- Strumenti caricati nell'index con ritorno tramite logo, senza toolbar duplicata, URL condivisibili e Indietro/Avanti;
  gli iframe conservano gli input fino alla ricarica. Catalogo derivato dai link.
- Link Home nei documenti autonomi; asset pubblici condivisi inclusi automaticamente
  nei pacchetti, da conservare accanto agli HTML.
- Selettore degli alfabeti di Spelling-inator su più righe per schermi stretti,
  con navigazione da tastiera tramite frecce, Home ed End.

- Aggiornato Spelling-inator alla v2.2, con palette cromatica per lingua, lettere su tessere e animazione di comparsa.

- README integrato con stato del progetto, avvio, limiti dei test e link di governance.
- Documentazione allineata alla homepage e al workflow Pages già presenti su `main`.
- Regole indipendenti dai singoli strumenti e dai prodotti AI, con rilevamento
  del contesto dal commit e priorità basata su dipendenze e impatto.
- Packaging dinamico degli HTML conformi alla convenzione e degli asset pubblici,
  senza aggiornamenti manuali del catalogo nel manifest.
- CI estesa alla verifica dei file distribuibili del candidato effettivo, anche
  senza note di versione, tramite il comando `check`.

### Fixed

- Pubblicazione diretta dei file statici su GitHub Pages senza build Jekyll.

- Aggiornamento automatico delle anteprime Pages compatibile con la policy GitHub
  sulle repository pubbliche, tramite `pull_request` e `workflow_run`.

- Accenti Unicode decomposti normalizzati prima della compitazione e ripiego
  all'italiano quando la preferenza linguistica salvata non è valida.

- Checkout del workflow Pages aggiornato da `actions/checkout@v4` a `v7.0.1`,
  fissato al relativo commit, per supportare il formato Git SHA-256 della repository
  ed evitare l'errore `couldn't find remote ref` prima della build Jekyll.

Queste modifiche non assegnano una versione al prodotto e non pubblicano una release.
