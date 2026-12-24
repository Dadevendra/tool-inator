# Collaborazione tra utenti e assistenti AI

Regole operative per persone e agenti, basate su InitRepo 0.1.0 con le eccezioni in
[INITREPO_ADOPTION.md](docs/INITREPO_ADOPTION.md). Quelle specifiche per gli assistenti
sono in [AGENTS.md](AGENTS.md). Non assegnano permessi GitHub e non configurano le
protezioni dei branch.

## Ruoli e responsabilità

| Ruolo | Responsabilità | Regola per `main` |
| --- | --- | --- |
| Proprietario: Davide (`Dadevendra`) | Decide accessi, priorità, versioni e release; revisiona le proposte. | Esegue il merge tramite PR. |
| Collaboratori autorizzati, incluso `matiz311` | Sviluppano sui propri branch, verificano, rispondono alla review. | Aprono PR; niente push diretto o merge. |
| Referente umano dell'attività | Assegna l'obiettivo e segue la PR fino alla decisione. | L'incarico a un'AI non trasferisce il diritto di merge. |
| Assistenti AI autorizzati | Eseguono l'incarico, documentano le verifiche, preparano la PR. | Niente push diretto, merge o auto-merge. |

Ogni persona usa il proprio account e l'AI lavora con l'accesso già autorizzato per il
suo incarico, mai con le credenziali del proprietario.

## Dalla richiesta alla PR

1. Collegare il lavoro a un'issue o richiesta esplicita con obiettivo, ambito, criteri di
   accettazione e referente. Per bug e proposte usare i modelli in
   `.github/ISSUE_TEMPLATE/` e il [triage](docs/issue-triage.md); le segnalazioni
   sensibili seguono [SECURITY.md](SECURITY.md).
2. Controllare PR e attività aperte sugli stessi file e chiarire nell'issue o nella PR chi
   tratta che cosa e in quale ordine.
3. Creare un branch dalla versione aggiornata di `main`. Per un nuovo strumento seguire
   [NUOVO_STRUMENTO.md](docs/NUOVO_STRUMENTO.md).
4. Eseguire le verifiche di [DEVELOPMENT.md](docs/DEVELOPMENT.md) e aprire una PR verso
   `main` compilando tutto il [modello](.github/pull_request_template.md). Una verifica
   proposta o non eseguibile non è un test superato.
5. Per le pagine web riportare i link all'[anteprima](docs/DEVELOPMENT.md#anteprime-delle-pull-request).
6. Tenere la PR in bozza finché il lavoro è incompleto e aggiornarla con le correzioni
   richieste. Il merge spetta a Davide, dopo la verifica della HEAD SHA e delle evidenze.

Lo stesso flusso vale per istruzioni degli agenti, proprietari del codice e file sotto
`.github/`.

## Branch e sessioni

| Esecutore | Formato | Esempio |
| --- | --- | --- |
| Persona | `<tipo>/user/<login>/<attivita>` | `fix/user/matiz311/correzione-durate` |
| Assistente o automazione | `<tipo>/<esecutore>/<referente>/<attivita>` | `chore/sessione-01/matiz311/preparazione-release` |

I tipi sono `feat`, `fix`, `docs`, `chore`, `refactor`, `test` e `hotfix`. Il nome è una
convenzione per riconoscere il lavoro, non un controllo di accesso; i branch esistenti
conservano il proprio. Usare commit focalizzati, preferibilmente Conventional Commits
(`fix: handle an empty date`).

Un branch serve a un solo incarico e ha una sola sessione scrivente alla volta, nel suo
clone o worktree; gli altri lavorano su branch distinti o in sola lettura. Prima di un
push controllare se il branch remoto è avanzato, integrare i contributi altrui e non
usare force push.

## Versioni e release

Merge e pubblicazione sono decisioni separate, entrambe di Davide: classificazione in
[VERSIONING_POLICY.md](VERSIONING_POLICY.md), procedura in
[releases/README.md](releases/README.md).

## Protezioni da configurare su GitHub

Queste regole da sole non bloccano nulla: per imporle, il proprietario configura un
ruleset attivo su `main` e sugli altri branch da proteggere.

| Impostazione | Valore previsto |
| --- | --- |
| Enforcement | Active |
| Restrict updates | Attivo |
| Require a pull request before merging | Attivo |
| Restrict deletions | Attivo |
| Block force pushes | Attivo |
| Bypass | Solo Repository admins, in modalità For pull requests only |

Non aggiungere al bypass le app AI, `matiz311` o i ruoli Write/Maintain. Come required
checks selezionare solo job realmente presenti: **Release checks** (packaging, catalogo e
stile degli strumenti) e **application-checks** (servizio richieste e prove nel browser).
Il workflow Pages pubblica sito e anteprime, non è un gate.

`.github/CODEOWNERS` indica Davide come proprietario dei file, ma da solo non rende
obbligatoria una review. GitHub usa `CODEOWNERS` e modello di PR del branch di
destinazione.

Riferimenti ufficiali:

- [Creare un ruleset](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)
- [Regole disponibili](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)
- [Modelli di pull request](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/creating-a-pull-request-template-for-your-repository)
