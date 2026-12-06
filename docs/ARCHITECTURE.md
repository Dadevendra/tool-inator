# Architettura di Tool-inator

## Scopo e confini

Il progetto contiene tre strumenti statici: Crono-inator per date, orari e durate, Spelling-inator per compitare testi e Forgia-inator per creare QR code personalizzati. L'utente apre i rispettivi file HTML direttamente nel browser o tramite un server HTTP che serve i file. Il server locale non elabora i calcoli o i contenuti. La homepage `index.html` rimanda agli strumenti tramite collegamenti relativi.

## Componenti e flusso

| Componente | Responsabilità |
| --- | --- |
| `Crono-inator.html` | Input, risultati, sette schede e barre di avanzamento temporale. |
| `Spelling-inator.html` | Input testuale, selezione di quattro alfabeti, risultati e copia. |
| `Forgia-inator.html` | Contenuto QR, forme, colori, logo, anteprima e download PNG/JPG/SVG. |
| `index.html` | Homepage, navigazione verso gli strumenti e indicazione/copia del fuso locale attuale. |
| CSS incorporato | Layout responsive e presentazione degli strumenti. |
| JavaScript di Crono-inator | Calcoli, festività, conversioni, navigazione tramite hash, orologio e barre live. |
| JavaScript di Spelling-inator | Conversione del testo in lettere compitate, localizzazione delle etichette e copia negli appunti. |
| JavaScript di Forgia-inator | Composizione dei payload QR, personalizzazione grafica, anteprima, gestione locale del logo e generazione dei file scaricabili. |
| API del browser | `Date`, `Intl`, DOM, clipboard, canvas, `FileReader`, `Blob` e URL object per i file scaricabili. |
| Google Fonts | Caricamento dei font; sono presenti caratteri di ripiego. |
| jsDelivr | Distribuisce la libreria `qr-code-styling` usata da Forgia-inator per generare i QR code. |

Gli eventi degli input avviano i calcoli nel browser e aggiornano il DOM. Gli
intervalli di calendario e il tempo effettivamente trascorso sono trattati in
modo distinto. Le schede usano il fuso del dispositivo, salvo la conversione
esplicita tra fusi orari.

Homepage e Crono-inator rilevano il fuso tramite `Intl.DateTimeFormat` e l'offset
tramite `Date.getTimezoneOffset()` sull'istante corrente. Mostrano la sigla
fornita dal browser, quando disponibile, insieme a offset UTC e identificativo
del fuso. In assenza di una sigla usano l'offset senza inventare abbreviazioni.
L'indicazione si aggiorna ogni secondo e al ritorno sulla pagina; non è il fuso
di un meeting futuro. Il piccolo helper è incorporato in entrambe le pagine per
conservarne l'uso autonomo senza file JavaScript esterni; va mantenuto allineato.
La copia usa la clipboard con selezione manuale come ripiego.

## Persistenza e interfacce

La preferenza del tema di Crono-inator è conservata in `localStorage` con chiave `calcdate-theme`; Spelling-inator conserva la modalità linguistica con chiave `spell-mode`. Forgia-inator non persiste i contenuti o i loghi caricati tra una sessione e l'altra. Non c'è un database o un'API applicativa remota. L'hash dell'URL
identifica la scheda di Crono-inator; `Crono-inator.html` e `Spelling-inator.html` sono i due entry point da preservare.

## Scelta del file singolo

Il sorgente resta in radice, con CSS e JavaScript incorporati, perché l'applicazione
è un entry point statico utilizzabile anche come file scaricato. È un'eccezione
motivata alla struttura `src/` consigliata da InitRepo. Questo bootstrap non
introduce framework, build, backend o directory vuote.

Una futura separazione dei componenti dovrà valutare l'uso da file locale,
i percorsi pubblici e la distribuzione. Registrare un ADR quando una modifica
cambia componenti principali, interfacce, storage o confini di sicurezza.

## Verifiche e operatività

Il workflow `.github/workflows/jekyll-gh-pages.yml` costruisce con Jekyll e
pubblica su GitHub Pages su push a `main`, avvio manuale ed eventi delle PR
(apertura, nuovi commit, riapertura, chiusura). Ogni run ricostruisce l'intero
sito: `main` in radice e la HEAD di ogni PR aperta dalla repository in
`/pr-preview/pr-<numero>/`. Usa i permessi Pages e l'ambiente `github-pages`;
il funzionamento è descritto in [DEVELOPMENT.md](DEVELOPMENT.md#anteprime-delle-pull-request).

Non ci sono test automatici applicativi. Le verifiche manuali e i limiti dei
controlli statici sono descritti in [DEVELOPMENT.md](DEVELOPMENT.md). L'integrazione
su `main` può attivare il deploy esistente: il proprietario ne valuta l'effetto e
il rollback. Le release versionate seguono [VERSIONING_POLICY.md](../VERSIONING_POLICY.md).

## Pacchetti scaricabili

`tools/build_release.py` legge manifest, note e file applicativi da un commit Git
esplicito. Genera uno ZIP portabile, `release.json`, `RELEASE_NOTES.md` e
`SHA256SUMS`; non trasforma l'HTML e non aggiunge dipendenze all'applicazione.
`releases/manifest.json` contiene i file comuni obbligatori, il pattern per
scoprire gli strumenti in radice e le directory pubbliche degli asset, enumerate
ricorsivamente. Il catalogo è ricavato dall'albero del commit: il manifest non
elenca i singoli strumenti. Il comando `check` mostra la selezione e valida i
collegamenti HTML locali senza richiedere una versione o note di rilascio.

I test in `tests/` riguardano il generatore e il verificatore. Il workflow
`release.yml` li esegue sulle PR e su `main`, insieme a `check` sul contenuto
effettivo del candidato; su avvio manuale prepara gli
artefatti di un commit integrato. Ha permessi di sola lettura sui contenuti e
non interviene nel workflow Pages. Tag e pubblicazione rimangono a Davide:
[procedura operativa](../releases/README.md).
