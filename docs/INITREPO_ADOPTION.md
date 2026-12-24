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
| Scopo, avvio e limiti | `README.md` e `docs/DEVELOPMENT.md`. |
| Autorità e limiti AI | `AGENTS.md`, importato da `CLAUDE.md`. |
| Collaborazione umana, branch, commit, PR e review | `CONTRIBUTING.md`. |
| Handoff ed evidenze del candidato | `.github/pull_request_template.md` e `AGENTS.md`. |
| Issue e triage | `.github/ISSUE_TEMPLATE/` e `docs/issue-triage.md`. |
| Architettura e attività aperte | `docs/ARCHITECTURE.md` e `docs/ROADMAP.md`. |
| Sicurezza e dati | `SECURITY.md` e `.gitignore`. |
| Modifiche e future release | `CHANGELOG.md`, `VERSIONING_POLICY.md` e `releases/README.md`; nessuna versione applicativa assegnata. |
| Revisione dei file | `.github/CODEOWNERS` indica Davide; da solo non impone un gate. |
| Protezioni GitHub | Richiedono configurazione/verifica del proprietario; non sono applicate da questi file. |
| Test e CI | Packaging, catalogo, stile, servizio richieste e prove nel browser automatici; calcoli verificati a mano. |

## Specializzazioni ed eccezioni

### E1 — Integrazione riservata al proprietario umano

Il merge è riservato a Davide (`Dadevendra`), in deroga alla baseline che lo assegna a un
assistente: le regole sono in `AGENTS.md`. Vale fino a un cambiamento esplicito della policy.

### E2 — Entry point statico in radice

Ogni strumento è un HTML in radice, apribile localmente insieme ad `assets/`, e la homepage è
`index.html`. Si conserva questa struttura invece di introdurre `src/` o framework.

### E3 — Qualità proporzionata al contenuto

I test automatici coprono packaging, catalogo, stile degli strumenti, servizio richieste e
navigazione nel browser; non sono una suite completa dei calcoli. Il workflow Pages non è un
test applicativo. I required checks sono configurati dal proprietario.

### E4 — Versione del prodotto non assegnata

Esiste una policy per le future release e un changelog `Unreleased`; la versione della baseline
non è la versione del prodotto.

### E5 — Regole indipendenti dal catalogo e dall'assistente

Regole, manifest e workflow non enumerano strumenti né prodotti AI: il catalogo è ricavato dal
commit candidato e la coda non dà precedenza al prodotto usato.

## Che cosa resta aperto

I file di questa repository non attivano ruleset, permessi o release. Le decisioni ancora da
prendere con Davide sono nella [roadmap](ROADMAP.md).
