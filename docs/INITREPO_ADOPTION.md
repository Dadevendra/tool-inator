# Adozione di InitRepo

## Riferimento e ambito

- Baseline: **InitRepo 0.1.0**.
- Revisione consultata: `c4c8425ebb698869454dc83458350e5d695d96f3`.
- File di riferimento: `STANDARD.md`, documenti di adozione, collaborazione AI,
  branch/PR, triage, test, sicurezza, versioning e relativi template.
- Base applicativa verificata: `main` al commit
  `f5f717cd1834c16e965d110197013931594c2a0da6aa547c5d31665a8c8ad9a4`.

I documenti operativi necessari sono adattati in questa repository, così la
collaborazione non dipende dall'accesso alla repository privata di riferimento.
Questa adozione non modifica lo standard comune.

## Copertura della baseline

| Area | Applicazione nel progetto |
| --- | --- |
| Scopo, stato, avvio e limiti | `README.md` e `docs/DEVELOPMENT.md`. |
| Autorità e limiti AI | `AGENTS.md`, importato da `CLAUDE.md`. |
| Collaborazione umana, branch, commit, PR e review | `CONTRIBUTING.md`. |
| Handoff ed evidenze del candidato | `.github/pull_request_template.md` e `AGENTS.md`. |
| Issue e triage | `.github/ISSUE_TEMPLATE/` e `docs/issue-triage.md`. |
| Architettura e stato del progetto | `docs/ARCHITECTURE.md` e `docs/ROADMAP.md`. |
| Sicurezza e dati | `SECURITY.md` e `.gitignore`. |
| Modifiche e future release | `CHANGELOG.md`, `VERSIONING_POLICY.md` e `releases/README.md`; nessuna versione applicativa assegnata. |
| Revisione dei file | `.github/CODEOWNERS` indica Davide; da solo non impone un gate. |
| Protezioni GitHub | Richiedono configurazione/verifica del proprietario; non sono applicate da questi file. |
| Test e CI | Casi applicativi manuali; test del packaging e workflow dedicato. Workflow Pages preesistente conservato. |

## Specializzazioni ed eccezioni

### E1 — Integrazione riservata al proprietario umano

InitRepo assegna per default l'integrazione a ChatGPT. La richiesta specifica
per Tool-inator riserva il merge a Davide (`Dadevendra`). Tutte le AI, incluso
ChatGPT, terminano con l'handoff: niente merge, auto-merge o push diretto su `main`.
Questa regola vale fino a un cambiamento esplicito della policy del progetto.

### E2 — Entry point statico in radice

Il calcolatore rimane un singolo HTML apribile localmente e la homepage esistente
rimane in `index.html`. Si conserva la struttura invece di introdurre `src/` o
framework. Il workflow Jekyll di pubblicazione già presente viene conservato. Test,
script e asset avranno directory dedicate quando esisterà contenuto reale.

### E3 — Qualità proporzionata al contenuto

Il bootstrap iniziale riguardava documentazione e governance, senza nuovi job di
CI. La successiva struttura di release introduce un generatore reale e test
dedicati al packaging, eseguiti dal workflow `release.yml`. Non introduce una
suite funzionale del calcolatore. Il workflow Pages esistente viene descritto
senza dichiararlo equivalente a test applicativi. I required checks richiedono
verifica e configurazione del proprietario.

### E4 — Versione del prodotto non assegnata

Non risultano tag/release al momento della verifica. Si introduce una policy per
future release e un changelog `Unreleased`; la versione della baseline non viene
riutilizzata come versione del calcolatore. La licenza è una decisione del proprietario.

## Verifiche e adozione finale

La presenza di questi file non implica che siano già integrati su `main`, che una
PR sia stata pubblicata o che i ruleset siano attivi. L'handoff deve riportare la
HEAD SHA e gli esiti reali; l'integrazione finale resta al proprietario.

Restano da verificare/configurare con Davide: gate tecnico di merge, run e gate CI,
canale privato di sicurezza e licenza. Non vengono creati segreti, deploy, firme,
release o directory vuote per dichiarare completa una checklist.
