# Sviluppo e avvio locale di Tool-inator

Utility web per calcolare date, orari e durate. La raccolta segue la convenzione di assegnare a ogni strumento un nome che termina con `-inator`. Attualmente il progetto contiene
**Crono-inator**, realizzato in un unico file HTML con CSS e
JavaScript incorporati. La homepage `index.html` raccoglie il collegamento al tool.

## Funzioni disponibili

| Scheda | Funzione |
| --- | --- |
| Aggiungi / togli | Spostare una data usando anni, mesi, settimane, giorni, ore, minuti e secondi; accetta anche espressioni come `aggiungi 2 settimane`. |
| Differenza | Calcolare l'intervallo tra due date e visualizzarlo in diverse unità. |
| Giorni lavorativi | Contare o aggiungere giorni lavorativi, con esclusioni configurabili per weekend, festività italiane e chiusure aggiuntive. |
| Somma ore | Sommare e sottrarre durate e convertire tra ore decimali e formato ore/minuti. |
| Fusi orari | Convertire una data e un'ora tra i fusi disponibili nel browser. |
| Timestamp Unix | Convertire timestamp in date e date locali in secondi o millisecondi Unix. |
| Info data | Consultare settimana ISO, giorno dell'anno, trimestre, anno bisestile e altre informazioni. |

## Avvio

Aprire `Crono-inator.html` in un browser con JavaScript abilitato.
Non sono necessari installazione di pacchetti, compilazione o backend.

Per lo sviluppo è possibile usare un server HTTP locale. Dalla cartella della
repository, con Python 3 disponibile:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Su Windows, se Python è disponibile tramite il launcher, usare:

```powershell
py -3 -m http.server 8000 --bind 127.0.0.1
```

Aprire quindi:

<http://127.0.0.1:8000/Crono-inator.html>

Il server serve soltanto i file statici. Interromperlo con `Ctrl+C`.
Python è opzionale per usare l'applicazione; serve anche agli strumenti di
packaging descritti sotto.

## Struttura

| File | Contenuto |
| --- | --- |
| `Crono-inator.html` | Interfaccia, stili e logica del calcolatore. |
| `index.html` | Homepage della raccolta di strumenti. |
| `.github/workflows/jekyll-gh-pages.yml` | Workflow esistente di build e deploy Pages. |
| `.github/workflows/release.yml` | Check del packaging e preparazione manuale degli artefatti. |
| `releases/` | Manifest dei file, modello delle note e guida al rilascio. |
| `tools/build_release.py` e `tests/` | Generazione/verifica dei pacchetti e test dedicati. |
| `docs/DEVELOPMENT.md` | Questa guida di avvio, struttura e verifiche. |
| `AGENTS.md` | Istruzioni condivise per lavorare sulla repository con gli assistenti di sviluppo. |
| `CLAUDE.md` | Import delle istruzioni condivise per Claude Code. |
| `CONTRIBUTING.md` | Regole per utenti, responsabilità e coordinamento tra persone e AI. |
| `docs/ARCHITECTURE.md` | Componenti, dipendenze e vincoli dell'applicazione. |
| `docs/ROADMAP.md` | Stato reale e attività ancora da decidere. |
| `docs/INITREPO_ADOPTION.md` | Baseline adottata ed eccezioni specifiche. |
| `docs/issue-triage.md` | Gestione di bug, proposte e criteri di chiusura. |
| `SECURITY.md` | Segnalazioni sensibili e gestione dei segreti. |
| `CHANGELOG.md` e `VERSIONING_POLICY.md` | Modifiche e regole di rilascio. |
| `.github/CODEOWNERS` | Proprietario indicato per la revisione dei file. |
| `.github/pull_request_template.md` | Modello per descrivere responsabilità, modifiche e verifiche della PR. |
| `.editorconfig` | Convenzioni di base per i nuovi file e le modifiche. |
| `.gitignore` | Esclusioni per file locali, temporanei e credenziali di ambiente. |

## Dettagli da considerare nello sviluppo

- I calcoli vengono eseguiti nel browser. Salvo nella scheda Fusi orari, usano il
  fuso orario del dispositivo.
- I giorni di calendario e le ore effettivamente trascorse hanno significati
  diversi durante i cambi di ora legale: questa distinzione è presente nel codice.
- Il foglio di stile carica i font IBM Plex da Google Fonts; sono definiti anche
  font di ripiego.
- Le festività italiane sono definite nel codice. Eventuali modifiche al calendario
  vanno verificate con fonti ufficiali.

## Verifiche prima di una pull request

I test automatici verificano il packaging, non il calcolatore. Per eseguirli,
con Git e Python 3.12 o successivo, dalla radice della repository:

```sh
python -m unittest discover -s tests -p 'test_*.py' -v
```

Non occorrono pacchetti aggiuntivi. I test usano repository Git temporanee e
verificano selezione dei file committati, riproducibilità, input non validi,
note/versione, checksum e inventario ZIP. Il workflow **Release checks and package**
li esegue sulle PR e su push a `main`; la preparazione degli artefatti è manuale.
Vedere la [guida alle release](../releases/README.md) per generare e verificare
un pacchetto. Il generatore controlla i riferimenti HTML locali `href` e `src`,
non i riferimenti CSS o gli URL costruiti dinamicamente da JavaScript.

Non sono presenti test funzionali automatici del calcolatore o un linter.
Il workflow Jekyll costruisce e pubblica il sito su push a `main` o avvio manuale;
non esegue test funzionali e non è attivato dalle PR.
Per modifiche all'applicazione, aprire la pagina e verificare:

1. Navigazione tra tutte le sette schede e assenza di errori nella console.
2. Le funzioni coinvolte dalla modifica, includendo campi vuoti e valori non validi.
3. I casi pertinenti di fine mese, anni bisestili e cambio dell'ora legale, se si
   modificano i calcoli temporali.
4. Leggibilità su schermo desktop e su una finestra stretta, se si modifica l'interfaccia.

Nella PR indicare i controlli eseguiti, i risultati e ciò che resta da verificare.

Per rendere ripetibile la verifica manuale, registrare browser/versione, fuso
del dispositivo, input esatti, risultato atteso e risultato osservato.
Per una modifica solo documentale eseguire almeno `git diff --check` e controllare
i link relativi. La validazione sintattica del JavaScript, quando eseguita con
Node.js sul contenuto degli script incorporati, non sostituisce un test nel browser.

## Contributi e merge

Le regole per gli utenti sono in [CONTRIBUTING.md](../CONTRIBUTING.md); quelle
specifiche per gli assistenti sono in [AGENTS.md](../AGENTS.md), importate anche da
`CLAUDE.md`.

Ogni attività ha un referente umano, un branch dedicato e una sola sessione che
scrive su quel branch. Esempi: `fix/user/matiz311/nome-attivita`,
`chore/codex/matiz311/nome-attivita` e `docs/claude/matiz311/nome-attivita`.
Il merge verso `main` è riservato a Davide (`Dadevendra`).

Gli assistenti devono fermarsi alla preparazione della PR: niente push diretto su
`main`, merge o attivazione dell'auto-merge. Queste istruzioni descrivono il flusso
di lavoro; per imporlo sul server, il proprietario deve configurare le protezioni
in GitHub. Riferimento: [ruleset per una repository](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/creating-rulesets-for-a-repository).
