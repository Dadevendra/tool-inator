# Sviluppo e avvio locale di Tool-inator

Utility web per calcolare date, orari e durate. La raccolta segue la convenzione di assegnare a ogni strumento un nome che termina con `-inator`. Attualmente il progetto contiene **Crono-inator** e **Spelling-inator**, ciascuno realizzato in un file HTML con CSS e JavaScript incorporati. La homepage `index.html` raccoglie i collegamenti a entrambi.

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

## Spelling-inator

Spelling-inator compita il testo in tempo reale usando quattro modalità, italiano, spagnolo, francese e NATO/ICAO. Supporta numeri, simboli e caratteri accentati, traduce le etichette dell'interfaccia in base alla modalità selezionata e copia i risultati in testo semplice.

## Avvio

Aprire `Crono-inator.html` oppure `Spelling-inator.html` in un browser con JavaScript abilitato. Non sono necessari installazione di pacchetti, compilazione o backend.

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

<http://127.0.0.1:8000/Crono-inator.html> oppure <http://127.0.0.1:8000/Spelling-inator.html>

Il server serve soltanto i file statici. Interromperlo con `Ctrl+C`.
Python è opzionale e serve soltanto per questa modalità di avvio.

## Struttura

| File | Contenuto |
| --- | --- |
| `Crono-inator.html` | Interfaccia, stili e logica del calcolatore. |
| `Spelling-inator.html` | Interfaccia, stili e logica della compitazione. |
| `index.html` | Homepage della raccolta di strumenti. |
| `.github/workflows/jekyll-gh-pages.yml` | Workflow esistente di build e deploy Pages. |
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

- Homepage e Crono-inator mostrano in alto il fuso locale attuale con sigla
  disponibile, offset UTC (inclusi minuti) e identificativo, più **Copia fuso**.
  Il dato dipende dal dispositivo e dall'istante corrente, senza geolocalizzazione
  o richieste di rete. L'helper `localTimezoneInfo` è incorporato in entrambe le
  pagine per mantenerle autonome: aggiornarlo in modo coerente.
- I calcoli vengono eseguiti nel browser. Salvo nella scheda Fusi orari, usano il
  fuso orario del dispositivo.
- I giorni di calendario e le ore effettivamente trascorse hanno significati
  diversi durante i cambi di ora legale: questa distinzione è presente nel codice.
- Il foglio di stile carica i font IBM Plex da Google Fonts; sono definiti anche
  font di ripiego.
- Le festività italiane sono definite nel codice. Eventuali modifiche al calendario
  vanno verificate con fonti ufficiali.

## Verifiche prima di una pull request

Al momento la repository non contiene una suite di test automatica o un linter.
Il workflow Jekyll costruisce e pubblica il sito su push a `main` o avvio manuale;
non esegue test funzionali e non è attivato dalle PR. Non è stato eseguito da
questo bootstrap. Per modifiche all'applicazione, aprire la pagina e verificare:

1. Per Crono-inator, navigazione tra tutte le sette schede e assenza di errori nella console.
2. Per Spelling-inator, verificare i quattro alfabeti, numeri, simboli, lettere accentate, input vuoto e copia dei risultati.
3. Le funzioni coinvolte dalla modifica, includendo campi vuoti e valori non validi.
4. I casi pertinenti di fine mese, anni bisestili e cambio dell'ora legale, se si
   modificano i calcoli temporali.
5. Leggibilità su schermo desktop e su una finestra stretta, se si modifica l'interfaccia.

Per il fuso attuale, controllare entrambe le pagine e la copia da tastiera:
`Europe/Rome` in inverno/estate (`CET`, `UTC+01:00` / `CEST`, `UTC+02:00`),
`UTC`, un offset negativo e fusi con minuti come `Asia/Kolkata` (`UTC+05:30`)
e `Asia/Kathmandu` (`UTC+05:45`). Verificare anche il cambio dell'ora con pagina
aperta, il ritorno alla pagina, il ripiego con clipboard negata e l'apertura
diretta da file. La sigla può dipendere dai dati di localizzazione del browser:
offset e identificativo restano il riferimento da condividere.

Riferimenti delle API:
[Intl.DateTimeFormat](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat),
[formatToParts](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/formatToParts)
e [getTimezoneOffset](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Date/getTimezoneOffset).

Nella PR indicare i controlli eseguiti, i risultati e ciò che resta da verificare.

Per rendere ripetibile la verifica manuale, registrare browser/versione, fuso
del dispositivo, input esatti, risultato atteso e risultato osservato.
Per una modifica solo documentale eseguire almeno `git diff --check` e controllare
i link relativi. La validazione sintattica del JavaScript, quando eseguita con
Node.js sul contenuto degli script incorporati, non sostituisce un test nel browser.

## Checkout del workflow Pages

La repository usa il formato Git **SHA-256**. Il workflow Pages usa
`actions/checkout` **v7.0.1**, fissato al commit della release, che include il
[supporto SHA-256](https://github.com/actions/checkout/blob/v7.0.1/CHANGELOG.md).
Su un clone locale il formato si verifica con `git rev-parse --show-object-format`.

Il 4 dicembre 2026 il [workflow personalizzato](https://github.com/Dadevendra/tool-inator/actions/runs/47387471146)
si fermava al checkout con `couldn't find remote ref`: la precedente `v4`
inizializzava Git senza selezionare SHA-256. Setup Pages, build e deploy non
venivano eseguiti. Nello stesso momento il [workflow gestito da Pages](https://github.com/Dadevendra/tool-inator/actions/runs/47387470087)
pubblicava lo stesso commit usando checkout `v7.0.1` e rilevando il formato SHA-256.
Questo risultato supporta la diagnosi; non valida una successiva modifica del workflow.

Se compaiono entrambi i workflow, il proprietario deve verificare la sorgente in
**Settings > Pages > Build and deployment** e scegliere una sola modalità di
pubblicazione, [da branch o tramite GitHub Actions](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).
L'aggiornamento del checkout non cambia queste impostazioni. Il collaudo del
workflow modificato resta da effettuare dopo l'integrazione autorizzata su `main`;
non avviare deploy manuali per verificare una PR senza incarico del proprietario.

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
