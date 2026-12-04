# Versioning e release

## Stato corrente

Il progetto non espone una versione applicativa e, al momento dell'adozione della
baseline, non risultano tag o release pubblicate. **0.1.0 indica la baseline
InitRepo adottata, non la versione del calcolatore.**

## Schema

Per le future release usare Semantic Versioning, con tag `vMAJOR.MINOR.PATCH`:

- MAJOR: modifica incompatibile.
- MINOR: nuova funzione retrocompatibile.
- PATCH: correzione retrocompatibile.

La prima versione sarà decisa da Davide in base al prodotto effettivamente
distribuito. Non riservare numeri nelle PR concorrenti e non riutilizzare versioni
o tag già pubblicati.

Modifiche solo documentali o di configurazione, incluso questo bootstrap, non
richiedono automaticamente un incremento della versione applicativa.

## Autorità e gate

Merge, incremento di versione, release e deploy sono decisioni separate.
La pubblicazione è riservata a Davide (`Dadevendra`); le AI preparano evidenze e
note di rilascio senza pubblicare autonomamente.

Prima di pubblicare:

1. Verificare versione corrente, tag/release e PR concorrenti.
2. Scegliere una versione per il contenuto finale integrato e aggiornare il changelog.
3. Identificare il commit esatto e verificare i test richiesti; quando esiste una
   CI, i risultati devono appartenere al candidato effettivo.
4. Verificare l'HTML distribuito, le dipendenze esterne e la compatibilità pertinente.
5. Preparare release notes con verifiche eseguite, limiti e artefatti realmente prodotti.

Il sito ha già un workflow Jekyll di build e deploy Pages, attivato da push su
`main` o avvio manuale. Il merge su `main` può quindi avviare la pubblicazione del
sito: il proprietario deve considerare questo effetto prima dell'integrazione.
Questo bootstrap non modifica il trigger e non avvia il workflow.

Non è presente una procedura di firma dei rilasci. Checksum e firme si introducono
quando richiesti dagli artefatti distribuiti e vanno verificati realmente.
