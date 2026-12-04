# Architettura di Tool-inator

## Scopo e confini

Il progetto contiene Crono-inator, uno strumento statico per date, orari e durate. L'utente apre
`Crono-inator.html` direttamente nel browser o tramite un server HTTP che serve i file.
Il server locale non elabora i calcoli.
La homepage `index.html` rimanda a Crono-inator tramite un collegamento relativo.

## Componenti e flusso

| Componente | Responsabilità |
| --- | --- |
| HTML | Input, risultati, sette schede e barre di avanzamento temporale. |
| `index.html` | Homepage statica e navigazione verso il tool. |
| CSS incorporato | Layout responsive, temi e presentazione. |
| JavaScript incorporato | Calcoli, festività, conversioni, navigazione tramite hash, orologio e barre live. |
| API del browser | `Date`, `Intl`, DOM, clipboard e preferenza del tema. |
| Google Fonts | Caricamento dei font; sono presenti caratteri di ripiego. |

Gli eventi degli input avviano i calcoli nel browser e aggiornano il DOM. Gli
intervalli di calendario e il tempo effettivamente trascorso sono trattati in
modo distinto. Le schede usano il fuso del dispositivo, salvo la conversione
esplicita tra fusi orari.

## Persistenza e interfacce

La preferenza del tema è conservata in `localStorage` con chiave
`calcdate-theme`. Non c'è un database o un'API applicativa remota. L'hash dell'URL
identifica la scheda; il percorso `Crono-inator.html` è l'entry point da preservare.

## Scelta del file singolo

Il sorgente resta in radice, con CSS e JavaScript incorporati, perché l'applicazione
è un entry point statico utilizzabile anche come file scaricato. È un'eccezione
motivata alla struttura `src/` consigliata da InitRepo. Questo bootstrap non
introduce framework, build, backend o directory vuote.

Una futura separazione dei componenti dovrà valutare l'uso da file locale,
i percorsi pubblici e la distribuzione. Registrare un ADR quando una modifica
cambia componenti principali, interfacce, storage o confini di sicurezza.

## Verifiche e operatività

Il workflow `.github/workflows/jekyll-gh-pages.yml`, già presente su `main`,
costruisce con Jekyll e pubblica su GitHub Pages su push a `main` o avvio manuale.
Usa i permessi Pages e l'ambiente `github-pages` definiti nel workflow.
Questa inizializzazione non modifica il workflow e non verifica lo stato del deploy.

Non ci sono test automatici applicativi. Le verifiche manuali e i limiti dei
controlli statici sono descritti in [DEVELOPMENT.md](DEVELOPMENT.md). L'integrazione
su `main` può attivare il deploy esistente: il proprietario ne valuta l'effetto e
il rollback. Le release versionate seguono [VERSIONING_POLICY.md](../VERSIONING_POLICY.md).

## Pacchetti scaricabili

`tools/build_release.py` legge manifest, note e file applicativi da un commit Git
esplicito. Genera uno ZIP portabile, `release.json`, `RELEASE_NOTES.md` e
`SHA256SUMS`; non trasforma l'HTML e non aggiunge dipendenze all'applicazione.
L'elenco dei file distribuibili è in `releases/manifest.json`, senza glob.

I test in `tests/` riguardano il generatore e il verificatore. Il workflow
`release.yml` li esegue sulle PR e su `main`; su avvio manuale prepara gli
artefatti di un commit integrato. Ha permessi di sola lettura sui contenuti e
non interviene nel workflow Pages. Tag e pubblicazione rimangono a Davide:
[procedura operativa](../releases/README.md).
