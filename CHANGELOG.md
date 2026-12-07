# Changelog

## Unreleased

### Added

- Aggiunto Convert-inator, convertitore di unità con decine di categorie, ricerca, righello interattivo, risultati multipli e copia.
- Aggiunto Qreator-inator per creare QR code personalizzati per link, testi, Wi-Fi, email, telefono e WhatsApp, con logo e download PNG/JPG/SVG.
- Request-inator in fondo alla homepage, chiuso inizialmente, con una domanda libera, consenso e pagina autonoma.
- Servizio dedicato predisposto per invii senza account GitHub: Turnstile,
  validazione, quote persistenti, idempotenza, token GitHub App limitato a Issues e un'issue
  per richiesta con analisi iniziale di priorità, fattibilità ed evidenze.
  Attivazione e deploy del servizio da completare dal proprietario.
- Test del servizio e CI per navigazione, cronologia, stato conservato e modulo.

- Aggiunto Spelling-inator, con alfabeti italiano, spagnolo, francese e NATO/ICAO.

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

### Changed

- Resi i download di Qreator-inator indipendenti dall'ambiente di origine, usando le API standard del browser.
- Strumenti caricati nell'index con ritorno tramite logo, senza toolbar duplicata, URL condivisibili e Indietro/Avanti;
  gli iframe conservano gli input fino alla ricarica. Catalogo derivato dai link.
- Link Home nei documenti autonomi; asset pubblici condivisi inclusi automaticamente
  nei pacchetti, da conservare accanto agli HTML.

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

- Checkout del workflow Pages aggiornato da `actions/checkout@v4` a `v7.0.1`,
  fissato al relativo commit, per supportare il formato Git SHA-256 della repository
  ed evitare l'errore `couldn't find remote ref` prima della build Jekyll.

Queste modifiche non assegnano una versione al prodotto e non pubblicano una release.
