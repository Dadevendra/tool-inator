# Istruzioni per gli assistenti di sviluppo

Queste istruzioni si applicano a tutta la repository. Baseline: InitRepo 0.1.0,
specializzata in `docs/INITREPO_ADOPTION.md`.

## Progetto

- Leggere `README.md`, `CONTRIBUTING.md` e la documentazione pertinente prima di
  intervenire. Per l'applicazione consultare `docs/ARCHITECTURE.md` e
  `docs/DEVELOPMENT.md`; per versioni e release leggere `VERSIONING_POLICY.md`
  e `releases/README.md`.
- Lo strumento attuale è **Crono-inator**, nel file `Crono-inator.html`: un'applicazione statica con CSS e JavaScript incorporati, interfaccia in italiano e sette funzioni a schede.
- Non ci sono backend o test automatici di Crono-inator. La homepage è
  `index.html`; il workflow `.github/workflows/jekyll-gh-pages.yml` costruisce e
  pubblica il sito su GitHub Pages su push a `main` o avvio manuale.
  Non avviare deploy o workflow manuali senza incarico del proprietario.
- Lo strumento `tools/build_release.py` prepara ZIP, note, metadati e checksum
  da un commit esatto. I test Python e il workflow `release.yml` verificano il
  packaging; non sono test funzionali del calcolatore. Il workflow di packaging
  ha solo `contents: read` e non pubblica release.
- Per avviare un server locale: `python -m http.server 8000 --bind 127.0.0.1`.
  Dalla radice della repository, aprire il percorso indicato in `docs/DEVELOPMENT.md`.

## Flusso Git

- Usare un branch dedicato nel formato `<tipo>/<esecutore>/<referente>/<attivita>`,
  per esempio `chore/codex/matiz311/init-tool-inator` o
  `docs/claude/matiz311/guida`. I tipi sono definiti in `CONTRIBUTING.md`.
- Non fare commit o push direttamente su `main` o su altri branch protetti.
- Non eseguire merge di pull request e non abilitare l'auto-merge. Il merge è
  riservato al proprietario della repository, Davide (`Dadevendra`).
- Il divieto vale per tutte le AI, incluso ChatGPT. È un'eccezione esplicita al
  default InitRepo che assegna l'integrazione a ChatGPT: qui il ruolo resta a Davide.
- Non usare force push e non modificare permessi o protezioni per aggirare un blocco.
- Credenziali e capacità tecniche non autorizzano modifiche a secret, ambienti,
  deploy o release. Non usare fork, token o workflow per aggirare un gate.
- Presentare le modifiche tramite PR e riportare i controlli effettuati.
- Queste istruzioni non sostituiscono le protezioni configurate su GitHub.

## Identità, incarico e lavoro tra agenti

- Ogni attività deve avere un referente umano identificabile. Indicare nella PR
  il referente e gli strumenti AI effettivamente coinvolti.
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
- **Convenzione obbligatoria dei nomi:** ogni nuovo strumento pubblicato in Tool-inator deve avere un nome che termina esattamente con `-inator` (per esempio `Crono-inator`). Il suffisso deve comparire nel nome visibile in homepage, nel titolo della pagina e nel nome del file HTML. Una descrizione funzionale può accompagnare il nome, ma non sostituirlo. Le schede interne di un singolo strumento sono funzionalità, non strumenti autonomi, e possono mantenere etichette descrittive.
- Conservare Crono-inator a file singolo e la homepage esistente finché non
  viene richiesta una riorganizzazione.
- Non introdurre framework, dipendenze, build, servizi esterni o deployment per una
  semplice modifica al calcolatore.
- Mantenere in italiano i testi dell'interfaccia e aggiornare la documentazione
  pertinente quando cambiano avvio, struttura o funzioni documentate.
- Quando si rinomina un file HTML, aggiornare tutti i riferimenti nel codice, nella homepage e nella documentazione.
- Non inserire credenziali, token, dati personali o configurazioni riservate nei commit.

## Calcoli e verifiche

- Distinguere date di calendario e tempo trascorso. Prestare attenzione a fine
  mese, anni bisestili, fusi orari e cambi dell'ora legale.
- Prima di cambiare il calendario delle festività, verificare fonti ufficiali.
- Per modifiche funzionali, verificare nel browser i casi coinvolti, gli input
  non validi, la navigazione a schede e gli errori in console. Per modifiche alla
  UI, controllare anche una finestra stretta e la navigazione da tastiera.
- Per sole modifiche documentali o di configurazione, controllare riferimenti e
  diff senza aggiungere una suite di test non richiesta.
- Per modifiche al packaging eseguire
  `python -m unittest discover -s tests -p 'test_*.py' -v`.
  Le note di versione devono essere completate e committate;
  non scegliere autonomamente la prima versione, creare tag o pubblicare release.
- Nella consegna indicare cosa è cambiato e quali verifiche sono state eseguite;
  dichiarare esplicitamente le verifiche non effettuate.
- Quando esiste una CI, i risultati devono appartenere all'esatto candidato.
  Una CI verde non autorizza un merge e un merge non autorizza una release.

## Coda e revisione finale

Davide gestisce la coda e verifica diff, comportamento, errori, sicurezza,
compatibilità, test e HEAD SHA. L'ordine di riferimento InitRepo è: origine
ChatGPT prima di Claude, altri contributori secondo decisione del proprietario;
poi critical, high, normal, low; infine richiesta/PR più vecchia nel gruppo.
Dipendenze e conflitti semantici possono cambiare l'ordine: motivare l'eccezione
e verificare il candidato combinato quando due proposte interagiscono.
