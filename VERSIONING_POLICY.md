# Versioning e release

## Stato corrente

Il progetto non ha ancora una versione, un tag o una release. **0.1.0 indica la
baseline InitRepo adottata, non la versione del prodotto.**

## Schema

Per le future release usare Semantic Versioning, con tag `vMAJOR.MINOR.PATCH`:

- MAJOR: modifica incompatibile.
- MINOR: nuova funzione retrocompatibile.
- PATCH: correzione retrocompatibile.

Sono ammesse pre-release come `1.2.3-rc.1` e metadati come `1.2.3+build.1`.
Il generatore riceve la versione senza prefisso `v`; questi numeri sono esempi.

La prima versione sarà decisa da Davide in base al prodotto effettivamente
distribuito. Non riservare numeri nelle PR concorrenti e non riutilizzare versioni
o tag già pubblicati.

Le modifiche solo documentali o di configurazione non richiedono automaticamente un
incremento della versione.

## Autorità e gate

Merge, incremento di versione, release e deploy sono decisioni separate.
La pubblicazione è riservata a Davide (`Dadevendra`); le AI preparano evidenze e
note di rilascio senza pubblicare autonomamente.

Prima di pubblicare:

1. Verificare versione corrente, tag/release e PR concorrenti.
2. Scegliere una versione per il contenuto finale integrato e aggiornare il changelog.
3. Identificare la SHA completa del commit integrato e verificare i test richiesti;
   i risultati della CI devono appartenere al candidato effettivo.
4. Verificare l'HTML distribuito, le dipendenze esterne e la compatibilità pertinente.
5. Preparare release notes con verifiche eseguite, limiti e artefatti realmente prodotti.

La procedura operativa è in [releases/README.md](releases/README.md). Ogni candidato
include `releases/notes/<versione>.md` nel proprio commit; il pacchetto legge da
quel commit manifest, note e file applicativi. `release.json` ne registra la SHA.
Davide crea il tag su quella SHA, non sul branch `main` eventualmente avanzato.

Il workflow `release.yml` esegue i test e, su avvio manuale, prepara artefatti con permessi
`contents: read`: non crea tag né pubblica GitHub Releases, e il suo successo non certifica le
funzioni degli strumenti. Il merge su `main` pubblica invece il sito su Pages: il proprietario
considera questo effetto prima dell'integrazione.

I pacchetti includono `SHA256SUMS`, verificabile con `tools/build_release.py verify`. Non è
presente una firma dei rilasci: i checksum controllano l'integrità, non l'autenticità del
produttore.
