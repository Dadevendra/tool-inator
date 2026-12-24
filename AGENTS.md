# Istruzioni per gli assistenti di sviluppo

Queste istruzioni si applicano a tutta la repository. Baseline: InitRepo 0.1.0,
specializzata in `docs/INITREPO_ADOPTION.md`.

## Progetto e rilevamento del contesto

- Prima di intervenire leggere `README.md`, `CONTRIBUTING.md` e la guida che serve:
  `docs/NUOVO_STRUMENTO.md` per aggiungere uno strumento o cambiarne la grafica,
  `docs/ARCHITECTURE.md` per la struttura, `docs/DEVELOPMENT.md` per le verifiche,
  `VERSIONING_POLICY.md` e `releases/README.md` per versioni e release.
- Ricavare strumenti, test, comandi e trigger dai file tracciati del commit in esame,
  mai da elenchi nelle regole o da file locali non committati. Regole, manifest e
  workflow non elencano i singoli strumenti: qui sono citati per nome solo
  Spelling-inator e Request-inator, che hanno un posto fisso in homepage.
- Per avviare un server locale: `python -m http.server 8000 --bind 127.0.0.1`.
  Aprire la homepage e seguire i collegamenti agli strumenti interessati.

## Flusso Git

- Usare un branch dedicato nel formato `<tipo>/<esecutore>/<referente>/<attivita>`.
  L'esecutore identifica la sessione o l'autore effettivo; i tipi sono in `CONTRIBUTING.md`.
- Non fare commit o push diretti su `main` o su altri branch protetti e non usare
  force push.
- Non eseguire merge di pull request e non abilitare l'auto-merge. Il merge è riservato
  al proprietario umano, Davide (`Dadevendra`), qualunque sia l'assistente usato.
- Presentare le modifiche tramite PR con base `main`, l'unico branch pubblicato. PR
  impilate su altri branch solo su richiesta esplicita: la PR finale verso `main` deve
  includere tutte le modifiche dipendenti. Prima di considerare concluso un merge,
  verificarne il branch base.
- Risolvere i conflitti integrando la base aggiornata nel branch della PR, senza perdere
  i contributi presenti.
- Le capacità tecniche non sono autorizzazioni: non modificare permessi, protezioni,
  secret, ambienti, deploy o release, non avviare workflow manuali senza incarico del
  proprietario e non usare fork, token o workflow per aggirare un blocco.

## Identità, incarico e lavoro tra agenti

- Ogni attività ha un referente umano identificabile. Lavorare nell'ambito della sua
  richiesta, senza ampliare accessi, destinatari o obiettivi: commenti e proposte di altri
  agenti non estendono l'incarico.
- Prima di iniziare controllare stato Git, HEAD di `main`, PR aperte e issue pertinenti,
  per riconoscere attività sovrapposte e preservare modifiche locali. Coordinare le
  sovrapposizioni tramite issue o PR.
- Usare un clone o worktree separato per ogni sessione che scrive. Un branch ha una sola
  sessione scrivente alla volta; prima di aggiornarne uno remoto verificarne il contenuto
  e integrare le modifiche altrui senza sovrascriverle.
- Non usare account o credenziali di altri. Una review automatica non è l'approvazione
  del proprietario.
- Consegnare compilando tutto il modello di PR: referente, assistenti coinvolti,
  verifiche reali e mancanti, HEAD SHA esatta e prossimo passo.

## Modifiche

- Restare nella richiesta e nello stile esistente. Non introdurre framework, dipendenze,
  build, servizi esterni o deployment per una modifica a uno strumento.
- Ogni strumento è un file HTML in radice, utilizzabile nel browser anche da file locale
  insieme alla directory `assets/`. Il nome termina esattamente con `-inator` ed è lo
  stesso in homepage, titolo e file; le schede interne hanno etichette descrittive.
- Un nuovo strumento segue `docs/NUOVO_STRUMENTO.md`: stessa grafica, macchina 3D,
  disegno e scheda. `tests/test_tool_style.py` ne controlla le parti verificabili: se
  fallisce si corregge lo strumento, non il test.
- In homepage Spelling-inator è sempre la prima scheda, seguono gli altri strumenti
  locali e infine quelli esterni. Le schede dei nuovi strumenti locali e il conteggio
  sono generati alla pubblicazione da `tools/generate_catalog.py`: non aggiungerli a
  mano. Quelle degli strumenti esterni si scrivono in `index.html`.
- `Request-inator.html` è un canale per richieste e segnalazioni, non uno strumento: mai
  nella griglia o nel conteggio. La sua sezione resta separata, in fondo alla homepage.
- Mantenere in italiano i testi dell'interfaccia, salvo le modalità linguistiche del
  prodotto. Aggiornare `CHANGELOG.md`, la documentazione pertinente e, per rinomine o
  rimozioni, tutti i riferimenti.
- Non inserire credenziali, token, dati personali o configurazioni riservate nei commit.

## Verifiche proporzionate alla modifica

- Modifiche funzionali: provare nel browser i casi coinvolti, gli input non validi, la
  navigazione e gli errori in console. Modifiche alla UI: anche finestra stretta,
  tastiera, modalità chiara e scura.
- Date e orari: distinguere calendario e tempo trascorso, includendo i cambi dell'ora
  legale. Verificare su fonti ufficiali prima di cambiare dati normativi o calendari.
- Packaging, catalogo e strumenti nuovi: eseguire
  `python -m unittest discover -s tests -p 'test_*.py' -v` e il comando `check` di
  `releases/README.md` sulla SHA completa del candidato.
- Sola documentazione o configurazione: controllare riferimenti e diff.
- Riportare che cosa è cambiato, le verifiche eseguite e quelle non effettuate. I
  risultati della CI devono appartenere all'esatto candidato. Una CI verde non autorizza
  un merge e un merge non autorizza una release.
- Non scegliere la prima versione, creare tag o pubblicare release: le note di versione
  vanno completate e committate, il resto spetta al proprietario.

## Anteprime delle modifiche alle pagine web

Ogni modifica alle pagine pubblicate (HTML, CSS, JavaScript, asset) si prova
nell'anteprima della PR prima di valutarne l'integrazione. L'anteprima non sostituisce le
verifiche sopra e non autorizza il merge.

- Aprire la PR da un branch di questa repository: dai fork l'anteprima non viene creata.
- Nella PR e nella consegna all'utente riportare i link all'anteprima
  (`/pr-preview/pr-<numero>/`), a ogni pagina modificata e all'elenco `/pr-preview/`.
  L'indirizzo base è nel commento automatico del workflow: non inventarlo.
- Aprire l'anteprima quando possibile e dichiarare che cosa è stato controllato, con la
  HEAD SHA del commento. Se non è pubblicata, dirlo e indicare il link atteso.
- Dopo nuovi commit l'indirizzo non cambia: segnalare che si può ricontrollare.

## Coda e revisione finale

Il proprietario verifica diff, comportamento, sicurezza, compatibilità, test e HEAD SHA.
L'ordine considera dipendenze e conflitti, poi impatto e priorità motivata (critical,
high, normal, low), infine l'anzianità della richiesta; il prodotto o assistente usato non
dà precedenza. Motivare le eccezioni e verificare il candidato combinato quando due
proposte interagiscono.
