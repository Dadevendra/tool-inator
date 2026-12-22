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

## Risorse esterne

**Obbligatorio per ogni agente AI e per ogni chat, comunque siano configurati.**
Prima di iniziare leggi [docs/RISORSE_ESTERNE.md](docs/RISORSE_ESTERNE.md) e usa
le risorse di riferimento. Per ogni richiesta registra lì, nella stessa PR o nello
stesso commit, gli strumenti esterni e le repository pubbliche che hai usato,
compresi quelli attivati dalla tua configurazione (istruzioni personali, memoria,
skill, plugin, connettori, server MCP). Se non ne hai usati, scrivilo. Se non puoi
scrivere nella repository, riporta la stessa riga nella risposta in chat.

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
- Le PR di funzionalità devono avere `main` come branch base, perché è
  l'unico branch pubblicato da GitHub Pages. Usare PR impilate su branch
  intermedi solo quando richiesto esplicitamente; in quel caso la PR finale
  verso `main` deve includere tutte le modifiche dipendenti.
- Prima di considerare concluso un merge, verificare sempre il branch base della
  PR. Un merge verso un branch di feature non pubblica le modifiche sul sito.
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
- `Request-inator.html` è un canale per richieste e segnalazioni, non uno strumento
  del catalogo. Non inserirlo mai nella griglia e non includerlo nel conteggio.
  La sezione Request-inator deve restare separata, visivamente distinta e in fondo
  alla homepage, dopo tutte le schede e i contenuti del laboratorio.
- Conservare ogni strumento come HTML autonomo e la homepage esistente finché
  non viene richiesta una riorganizzazione.
- Nella homepage, Spelling-inator deve essere sempre la prima scheda. Dopo di esso
  elencare tutti gli strumenti utilizzabili online e soltanto in seguito quelli
  che rimandano a repository o pagine GitHub. Mantenere quest'ordine a ogni
  aggiunta, rinomina o riordino degli strumenti.
- Non introdurre framework, dipendenze, build, servizi esterni o deployment per una
  semplice modifica a uno strumento statico.
- Mantenere in italiano i testi dell'interfaccia, salvo modalità linguistiche
  previste dal prodotto, e aggiornare la documentazione pertinente.
- Il catalogo della homepage è generato durante il deploy da
  `tools/generate_catalog.py`, che rileva i file HTML `*-inator.html` nella
  root del commit in pubblicazione, escludendo esplicitamente `Request-inator.html`
  perché è un canale di segnalazione e non un tool. Non aggiungere manualmente schede o conteggi
  per i tool locali. Per ogni nuovo strumento usare un titolo e una meta
  description accurati. Nomi, rinomine e rimozioni devono essere recepiti dal
  generatore senza aggiornare liste nelle regole. Gli strumenti esterni restano
  schede curate manualmente e devono seguire tutti gli strumenti locali.
  Aggiungere gli asset nelle directory pubbliche indicate dal manifest.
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

## Anteprime delle modifiche alle pagine web

Ogni modifica alle pagine web pubblicate (HTML, CSS, JavaScript, asset o homepage)
va prima provata nell'anteprima della PR e solo dopo valutata per l'integrazione.

- Aprire la PR da un branch di questa repository, non da un fork: solo così il
  workflow Pages pubblica l'anteprima in `/pr-preview/pr-<numero>/`.
- Nella consegna all'utente e nella descrizione della PR proporre sempre i link
  di visualizzazione: l'anteprima della PR, ogni pagina modificata al suo interno
  (`/pr-preview/pr-<numero>/<file>.html`) e l'elenco `/pr-preview/`.
- Ricavare l'indirizzo base dal commento automatico del workflow o dall'URL
  GitHub Pages della repository, senza inventarlo. Se l'anteprima non è ancora
  pubblicata o il workflow non è riuscito, dichiararlo e indicare il link atteso.
- Quando possibile aprire l'anteprima e riportare nella PR cosa è stato
  controllato; un link proposto non equivale a una verifica eseguita.
- Dopo nuovi commit l'anteprima si aggiorna allo stesso indirizzo: segnalare
  all'utente che può ricontrollarla e indicare la HEAD SHA mostrata nel commento.
- L'anteprima serve a decidere se la modifica piace: non sostituisce le verifiche
  descritte sopra e non autorizza il merge, che resta riservato al proprietario.

## Coda e revisione finale

Il proprietario gestisce la coda e verifica diff, comportamento, errori, sicurezza,
compatibilità, test e HEAD SHA. Valutare prima dipendenze e conflitti, poi impatto
e priorità motivata (critical, high, normal, low), infine l'anzianità della richiesta
a parità di condizioni. Il prodotto o assistente usato non assegna precedenze.
Motivare eventuali eccezioni e verificare il candidato combinato quando due
proposte interagiscono.
