# Collaborazione tra utenti e assistenti AI

Queste sono regole operative del progetto. Non assegnano permessi GitHub e non
configurano le protezioni dei branch. Adottano InitRepo 0.1.0 con le eccezioni
documentate in [INITREPO_ADOPTION.md](docs/INITREPO_ADOPTION.md).

## Ruoli e responsabilità

| Ruolo | Responsabilità | Regola per `main` |
| --- | --- | --- |
| Proprietario: Davide (`Dadevendra`) | Decide gli accessi, configura le protezioni, revisiona le proposte e conclude l'integrazione. | Esegue il merge tramite PR. |
| Collaboratori autorizzati, incluso `matiz311` | Sviluppano sui propri branch, descrivono e verificano le modifiche, rispondono alla review. | Aprono PR; non fanno push diretto o merge. |
| Referente umano dell'attività | Assegna l'obiettivo, coordina persone e agenti coinvolti e segue la PR fino alla decisione del proprietario. | L'incarico a un'AI non trasferisce il diritto di merge. |
| Assistenti AI autorizzati | Eseguono l'incarico, documentano le verifiche e preparano la PR seguendo `AGENTS.md`. | Non fanno merge, push diretto o auto-merge. |

Ogni persona usa il proprio account. L'AI lavora con l'accesso già autorizzato per
il suo incarico: non deve ricevere le credenziali del proprietario. Le review
automatiche sono un contributo alla valutazione e non sostituiscono la revisione
umana di Davide.

## Regole per gli utenti

1. Leggere `README.md`, `AGENTS.md` e la documentazione pertinente. Collegare il
   lavoro a un'issue o richiesta esplicita, con obiettivo, ambito, criteri di
   accettazione e referente umano.
2. Controllare le PR e le attività già aperte prima di avviare lavoro sugli stessi file.
3. Creare un branch dedicato dalla versione aggiornata di `main`.
4. Verificare le modifiche e aprire una PR verso `main`, compilando il modello.
   Se la modifica riguarda pagine web, riportare nella PR i link all'anteprima
   `/pr-preview/pr-<numero>/` e alle pagine modificate, così la modifica viene
   provata nel browser prima di decidere l'integrazione (vedere `AGENTS.md`).
5. Tenere la PR in bozza mentre il lavoro è incompleto. Indicarla come pronta per
   la revisione quando modifiche e verifiche sono descritte.
6. Aggiornare la PR con le correzioni richieste. Il merge finale spetta a Davide,
   dopo la verifica della HEAD SHA e delle evidenze del candidato effettivo.

Anche per modifiche alle istruzioni degli agenti, ai proprietari del codice e ai
file sotto `.github/`, usare il medesimo flusso di revisione.

## Branch e sessioni

| Esecutore | Formato | Esempio |
| --- | --- | --- |
| Persona | `<tipo>/user/<login>/<attivita>` | `fix/user/matiz311/correzione-durate` |
| Assistente o automazione | `<tipo>/<esecutore>/<referente>/<attivita>` | `chore/sessione-01/matiz311/preparazione-release` |

I tipi previsti sono `feat`, `fix`, `docs`, `chore`, `refactor`, `test` e `hotfix`.
L'identificativo dell'esecutore descrive l'autore o la sessione reale, senza una
lista di prodotti ammessi. I branch esistenti conservano il proprio nome.
Usare commit focalizzati; sono consigliati messaggi Conventional Commits come
`docs: document collaboration rules` o `fix: handle an empty date`.

Il nome del branch è una convenzione per riconoscere il lavoro, non un controllo
di accesso. Usare un clone o worktree distinto per ogni sessione che scrive e non
riutilizzare lo stesso branch per incarichi indipendenti.

Su ciascun branch lavora una sola sessione scrivente alla volta. Gli altri agenti
possono esaminare il lavoro in sola lettura o preparare contributi su branch
distinti. Per lavorare sugli stessi file, chiarire nella PR o nell'issue quali
parti tratta ciascuno e in quale ordine verranno proposte per l'integrazione.

Prima di un push, controllare se il branch remoto è avanzato. Non sovrascrivere
contributi altrui e non usare force push. Risolvere i conflitti sul branch
dell'attività preservando il lavoro già presente.

## Contenuto della PR e passaggi di consegne

Usare `.github/pull_request_template.md` per riportare:

- origine, richiesta e data originale se nota, priorità proposta con motivazione;
- obiettivo, modifiche, referente umano ed eventuali AI coinvolte;
- branch, commit di riferimento e HEAD SHA esatta consegnata alla review;
- rischi, compatibilità, migrazioni e rollback quando applicabili;
- dipendenze e sovrapposizioni con altre PR;
- verifiche realmente eseguite ed eventuali verifiche mancanti;
- impatto su documentazione, versione e release;
- problemi aperti e prossimo passo, se il lavoro passa a un'altra persona o AI.

Segnalare gli esiti con precisione: una verifica proposta o non eseguibile non è
un test superato. Per le verifiche dell'applicazione vedere
[docs/DEVELOPMENT.md](docs/DEVELOPMENT.md).

## Issue, sicurezza e release

Per bug e proposte usare i modelli in `.github/ISSUE_TEMPLATE/` e il processo di
[triage](docs/issue-triage.md). Distinguere evidenze, ipotesi e criteri di chiusura.
Non pubblicare segnalazioni sensibili nelle issue: seguire [SECURITY.md](SECURITY.md).

Merge e pubblicazione sono decisioni separate. Per classificare una modifica o
preparare una release leggere [VERSIONING_POLICY.md](VERSIONING_POLICY.md).
Le regole comuni non elencano gli strumenti applicativi: il catalogo effettivo
si ricava dai file tracciati del candidato e dalla homepage. Nuovi strumenti e
asset seguono le convenzioni di `AGENTS.md` e la selezione automatica del manifest.
Le stesse regole si applicano a tutti gli assistenti, senza precedenze per prodotto.

La procedura con manifest, note, pacchetti e checksum è in
[releases/README.md](releases/README.md). Il check **Release checks** copre il
packaging; può essere configurato come required check dal proprietario dopo
averne verificato il primo run. La presenza del workflow non attiva quel vincolo.
Le AI non pubblicano release o deploy autonomamente. L'ordine di integrazione è
valutato da Davide secondo `AGENTS.md`, considerando dipendenze e conflitti.

## Protezioni da configurare su GitHub

Per imporre il limite tecnico, il proprietario deve configurare un branch ruleset
attivo su `main` e sugli eventuali altri branch da proteggere:

| Impostazione | Valore previsto |
| --- | --- |
| Enforcement | Active |
| Restrict updates | Attivo |
| Require a pull request before merging | Attivo |
| Restrict deletions | Attivo |
| Block force pushes | Attivo |
| Bypass | Solo Repository admins, in modalità For pull requests only |

Quando vengono introdotti check automatici delle PR, il proprietario seleziona
come required checks solo i job realmente presenti e necessari. Il risultato
deve appartenere alla HEAD SHA candidata; non inventare nomi di job o dichiarare
check obbligatori inesistenti. Il workflow Pages costruisce e pubblica `main`
e le anteprime delle PR aperte; non costituisce un gate di test funzionali delle PR.
Un'anteprima serve alla revisione e non sostituisce le verifiche descritte nella PR.

Non aggiungere le app AI, `matiz311`, o i ruoli Write/Maintain alla lista di bypass.
Sulla repository personale di Davide, il controllo amministrativo appartiene al
proprietario. La configurazione limita gli aggiornamenti dei branch selezionati;
i branch di sviluppo restano scrivibili dai collaboratori autorizzati.

`.github/CODEOWNERS` indica Davide come proprietario dei file. GitHub usa il
`CODEOWNERS` presente nel branch di destinazione della PR: questo file, da solo,
non rende obbligatoria una review e non blocca un merge. Anche il modello di PR
diventa disponibile dal branch predefinito dopo che il proprietario vi integra
questi file. I ruleset devono essere configurati separatamente nelle impostazioni.

Riferimenti ufficiali:

- [Creare un ruleset](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository)
- [Regole disponibili](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)
- [CODEOWNERS](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners)
- [Modelli di pull request](https://docs.github.com/en/communities/using-templates-to-encourage-useful-issues-and-pull-requests/creating-a-pull-request-template-for-your-repository)
