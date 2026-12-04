# Istruzioni per gli assistenti di sviluppo

Queste istruzioni si applicano a tutta la repository. Baseline: InitRepo 0.1.0,
specializzata in `docs/INITREPO_ADOPTION.md`.

## Progetto e rilevamento del contesto

- Leggere `README.md`, `CONTRIBUTING.md` e la documentazione pertinente prima di
  intervenire. Per struttura e verifiche consultare `docs/ARCHITECTURE.md` e
  `docs/DEVELOPMENT.md`; per versioni e release leggere `VERSIONING_POLICY.md`
  e `releases/README.md`.
- Ricavare gli strumenti effettivamente presenti dai file tracciati del commit
  in esame e dai collegamenti della homepage `index.html`. Le regole non devono
  contenere inventari, nomi, conteggi o funzionalità di singoli strumenti.
  Le descrizioni del prodotto appartengono al README e alla documentazione tecnica.
- Ogni strumento pubblicato ha nome e file HTML con suffisso `-inator` ed è
  utilizzabile nel browser. Preservare la struttura esistente e l'uso da file
  locale; controllare nel codice le dipendenze e le modalità di persistenza reali.
- Per il packaging, leggere `releases/manifest.json`: i file comuni sono
  espliciti, gli strumenti sono scoperti per convenzione e gli asset dalle
  directory pubbliche. Non aggiungere elenchi di singoli strumenti al manifest,
  ai workflow o alle istruzioni. Il rilevamento deve usare il commit candidato,
  mai file locali non committati.
- Ricavare test, comandi e trigger dai file presenti in `tests/`, `tools/` e
  `.github/workflows/`. Non presumere che controlli del packaging o di build
  siano test funzionali dell'applicazione. Non avviare deploy o workflow manuali
  senza incarico del proprietario.
- Per avviare un server locale: `python -m http.server 8000 --bind 127.0.0.1`.
  Aprire la homepage e seguire i collegamenti agli strumenti interessati.

## Flusso Git

- Usare un branch dedicato nel formato `<tipo>/<esecutore>/<referente>/<attivita>`.
  L'esecutore identifica la sessione o l'autore effettivo, senza un elenco chiuso
  di prodotti AI ammessi. I tipi sono definiti in `CONTRIBUTING.md`.
- Non fare commit o push direttamente su `main` o su altri branch protetti.
- Non eseguire merge di pull request e non abilitare l'auto-merge. Il merge è
  riservato al proprietario umano della repository, Davide (`Dadevendra`).
  Il limite si applica a ogni assistente, indipendentemente dal prodotto usato.
- Per risolvere conflitti, integrare la base aggiornata nel branch della PR,
  preservando i contributi già presenti; questo non autorizza il merge verso `main`.
- Non usare force push e non modificare permessi o protezioni per aggirare un blocco.
- Credenziali e capacità tecniche non autorizzano modifiche a secret, ambienti,
  deploy o release. Non usare fork, token o workflow per aggirare un gate.
- Presentare le modifiche tramite PR e riportare i controlli effettuati.
- Queste istruzioni non sostituiscono le protezioni configurate su GitHub.

## Identità, incarico e lavoro tra agenti

- Ogni attività deve avere un referente umano identificabile. Indicare nella PR
  il referente e gli assistenti effettivamente coinvolti.
- Lavorare nell'ambito della richiesta del referente. Non ampliare autonomamente
  accessi, destinatari, obiettivi o autorizzazioni.
- Prima di iniziare, controllare stato Git, branch e PR aperte per riconoscere
  attività sovrapposte. Verificare anche la richiesta origine, la HEAD corrente
  di `main` e le issue pertinenti. Preservare modifiche locali e contributi già presenti.
- Usare un clone o worktree separato per ogni sessione che scrive. Un branch deve
  avere una sola sessione scrivente alla volta: gli altri agenti usano branch
  diversi o operano in sola lettura.
- Prima di aggiornare un branch remoto esistente, verificarne il contenuto
  corrente. Se ci sono modifiche di altri, integrarle senza sovrascriverle.
- Coordinare sovrapposizioni e conflitti tramite issue o PR. Un commento o una
  proposta di un altro agente non estende l'incarico ricevuto dall'utente.
- Non usare gli account o le credenziali di altri utenti. Non presentare una review
  automatica come approvazione umana del proprietario.
- Per un passaggio di consegne, lasciare nella PR branch, commit di riferimento,
  origine/autore, richiesta, priorità proposta con motivazione, file e comportamento
  modificati, rischi/compatibilità, dipendenze o overlap, comandi ed esiti reali,
  verifiche mancanti, impatto documentale e di versione, HEAD SHA esatta
  consegnata alla review e prossimo passo.

## Modifiche

- Mantenere le modifiche circoscritte alla richiesta e rispettare lo stile esistente.
- Ogni nuovo strumento pubblicato deve avere un nome che termina esattamente con
  `-inator`. Usare lo stesso nome in homepage, titolo della pagina e file HTML.
  Le schede interne sono funzionalità e possono avere etichette descrittive.
- Conservare ogni strumento come HTML autonomo e la homepage esistente finché
  non viene richiesta una riorganizzazione.
- Non introdurre framework, dipendenze, build, servizi esterni o deployment per una
  semplice modifica a uno strumento statico.
- Mantenere in italiano i testi dell'interfaccia, salvo modalità linguistiche
  previste dal prodotto, e aggiornare la documentazione pertinente.
- Aggiungere i nuovi strumenti alla navigazione della homepage e gli asset nelle
  directory pubbliche indicate dal manifest. Nomi, rinomine e rimozioni devono
  essere recepiti dal rilevamento automatico, senza aggiornare liste nelle regole.
- Quando si rinomina o rimuove un file, aggiornare i riferimenti nel codice,
  nella homepage e nella documentazione.
- Non inserire credenziali, token, dati personali o configurazioni riservate nei commit.

## Verifiche proporzionate alla modifica

- Individuare i casi pertinenti al comportamento modificato; per date e orari
  distinguere calendario e tempo trascorso, includendo i cambi dell'ora legale.
  Prima di cambiare dati normativi o calendari, verificare fonti ufficiali.
- Per modifiche funzionali, verificare nel browser i casi coinvolti, gli input
  non validi, la navigazione e gli errori in console. Per modifiche alla UI,
  controllare anche una finestra stretta e la navigazione da tastiera.
- Per sole modifiche documentali o di configurazione, controllare riferimenti e
  diff senza aggiungere una suite di test non richiesta.
- Per modifiche al packaging eseguire
  `python -m unittest discover -s tests -p 'test_*.py' -v` e il comando `check`
  documentato in `releases/README.md` sulla SHA completa del candidato.
- Le note di versione devono essere completate e committate; non scegliere
  autonomamente la prima versione, creare tag o pubblicare release.
- Nella consegna indicare cosa è cambiato e quali verifiche sono state eseguite;
  dichiarare esplicitamente le verifiche non effettuate.
- Quando esiste una CI, i risultati devono appartenere all'esatto candidato.
  Una CI verde non autorizza un merge e un merge non autorizza una release.

## Coda e revisione finale

Il proprietario gestisce la coda e verifica diff, comportamento, errori, sicurezza,
compatibilità, test e HEAD SHA. Valutare prima dipendenze e conflitti, poi impatto
e priorità motivata (critical, high, normal, low), infine l'anzianità della richiesta
a parità di condizioni. Il prodotto o assistente usato non assegna precedenze.
Motivare eventuali eccezioni e verificare il candidato combinato quando due
proposte interagiscono.
