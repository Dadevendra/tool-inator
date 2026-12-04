# Preparare e pubblicare una release

Questa procedura distribuisce Tool-inator come ZIP apribile nel browser. La
versione iniziale non è ancora assegnata: **`1.2.3` negli esempi è un segnaposto**.
Le regole di versione sono in [VERSIONING_POLICY.md](../VERSIONING_POLICY.md).

| Attività | Responsabile |
| --- | --- |
| Preparare codice, note, test e PR | Collaboratore o AI incaricata. |
| Approvare e integrare la PR | Davide (`Dadevendra`). |
| Scegliere versione e commit, avviare la preparazione, creare tag e pubblicare | Davide. |

Il workflow ha solo `contents: read`: esegue test e prepara artefatti. Non crea
tag o GitHub Releases. Queste regole non configurano i permessi degli utenti:
le protezioni di branch e tag restano una configurazione del proprietario.

## Struttura

| Percorso | Uso |
| --- | --- |
| `releases/manifest.json` | Elenco esplicito dei file applicativi da distribuire. |
| `releases/notes/TEMPLATE.md` | Modello da copiare per ogni versione. |
| `releases/notes/<versione>.md` | Note completate e incluse nel commit candidato, senza `v` nel nome. |
| `tools/build_release.py` | Generazione e verifica del pacchetto, con la sola libreria standard Python. |
| `tests/test_build_release.py` | Test dello strumento di packaging. |
| `.github/workflows/release.yml` | Check sulle PR e su `main`; preparazione degli artefatti su avvio manuale. |
| `dist/v<versione>/` | Output locale escluso da Git. |

## 1. Preparare la PR della versione

1. Controllare tag, release e PR concorrenti; concordare la versione con Davide.
2. Copiare `releases/notes/TEMPLATE.md` in `releases/notes/<versione>.md`.
   Per l'esempio: `releases/notes/1.2.3.md`, con prima riga `# Tool-inator v1.2.3`.
3. Sostituire tutti i campi `{{...}}` con modifiche, verifiche realmente eseguite
   e limiti. Se un controllo manca, dichiararlo. Aggiornare anche il changelog.
4. Se si aggiungono tool o asset, elencarli nel manifest con percorsi relativi
   esatti. Non usare glob. La licenza è inclusa solo se presente nel commit;
   la decisione sulla licenza resta al proprietario.
5. Eseguire i test sotto e le verifiche applicative pertinenti descritte in
   [DEVELOPMENT.md](../docs/DEVELOPMENT.md), quindi aprire la PR.

La preparazione definitiva parte dal commit integrato da Davide. Annotare la sua
SHA completa: test, pacchetto e tag devono riferirsi a quel commit esatto.

## 2. Preparare il pacchetto

### Da GitHub Actions

Dopo l'integrazione del workflow nel branch predefinito:

1. Aprire **Actions → Release checks and package → Run workflow**.
2. Selezionare `main`, inserire la versione senza `v` e la SHA completa del commit
   candidato già contenuto in `main`.
3. Attendere il successo di **Release checks**: esegue i test, verifica che il
   commit sia integrato, genera il pacchetto e ne controlla l'integrità.
4. Scaricare l'artefatto `tool-inator-<versione>-<run-id>` dalla pagina del run.
   Estrarre l'archivio di Actions e individuare la cartella con i quattro file
   descritti sotto. La conservazione richiesta dal workflow è di 14 giorni,
   soggetta ai limiti della repository.

L'artefatto di Actions è un candidato temporaneo. Il pulsante manuale richiede
il workflow sul branch predefinito: [eventi dei workflow](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#workflow_dispatch).
Per download e conservazione vedere la [guida agli artefatti](https://docs.github.com/en/actions/tutorials/store-and-share-data).

### Dal clone locale

Servono Git e Python 3.12 o successivo; non occorre installare pacchetti Python.
Eseguire dalla radice della repository, dopo aver aggiornato il clone e selezionato
il commit integrato da rilasciare. Esempio PowerShell:

```powershell
$version = "1.2.3" # sostituire con la versione scelta da Davide
$commit = (git rev-parse HEAD).Trim()
python -m unittest discover -s tests -p 'test_*.py' -v
python tools/build_release.py build --version $version --commit $commit --output-dir dist
python tools/build_release.py verify "dist/v$version"
```

Eseguire un comando alla volta e fermarsi se fallisce. In Windows si può usare
`py -3.12` al posto di `python`, se disponibile. Le note e il manifest devono
essere già nel commit indicato. Lo script legge i file da Git: modifiche locali
non committate e file non elencati non entrano nello ZIP.

La stessa versione e lo stesso commit producono gli stessi byte. Se la cartella
di output esiste già, scegliere un'altra directory con `--output-dir` per il
confronto; lo script non sovrascrive i pacchetti precedenti. Un tag locale già
presente su un commit diverso causa errore. Prima della pubblicazione controllare
anche i tag e le release remoti.

## 3. Controllare gli artefatti

Dentro `dist/v<versione>/` si trovano:

| File | Contenuto |
| --- | --- |
| `tool-inator-v<versione>.zip` | Cartella portabile con homepage, tool, note, istruzioni e metadati. |
| `release.json` | Versione, tag atteso, SHA del commit, data sorgente e inventario con hash dei file. |
| `RELEASE_NOTES.md` | Copia delle note versionate nel commit. |
| `SHA256SUMS` | SHA-256 dello ZIP, dei metadati e delle note. |

Eseguire `python tools/build_release.py verify <cartella>` anche sui file
scaricati da Actions. Deve comparire `OK` con versione e commit attesi. Il controllo
confronta checksum, inventario e contenuti interni dello ZIP. I checksum verificano
la coerenza dei file, **non sono una firma dell'autore**.

Estrarre lo ZIP applicativo e aprire `tool-inator-v<versione>/index.html`. Verificare
homepage, collegamento al calcolatore e funzioni modificate nel browser previsto.
I test Python coprono il packaging, non i calcoli o la compatibilità dei browser.
Il controllo dei collegamenti copre gli attributi HTML `href` e `src` locali;
non analizza URL costruiti da JavaScript o riferimenti CSS. Il caricamento dei
font usa Google Fonts, con caratteri di ripiego in assenza di rete.

## 4. Creare il tag sul commit verificato — solo Davide

Usare il valore `commit` di `release.json`, anche se `main` nel frattempo è avanzato.
Nel clone locale, dopo la verifica del pacchetto:

```powershell
$release = Get-Content "dist/v$version/release.json" -Raw | ConvertFrom-Json
$version = $release.version
$commit = $release.commit
git fetch origin main --tags
git merge-base --is-ancestor $commit origin/main
git tag --list "v$version"
```

Se il fetch o il controllo di appartenenza falliscono, fermarsi. Se il tag esiste,
verificare la sua destinazione e la release associata: non ricrearlo o spostarlo.
Se il tag non esiste e il candidato è approvato:

```powershell
git tag -a "v$version" $commit -m "Tool-inator v$version"
git rev-parse "v$version^{commit}"
```

Confrontare la SHA stampata con `release.json`; solo se coincide:

```powershell
git push origin "refs/tags/v$version"
```

Non usare `--force` o `--tags`. Se GitHub rifiuta l'operazione, verificare il
ruleset con il proprietario. La creazione del tag non pubblica una release.

## 5. Pubblicare su GitHub — solo Davide

1. Aprire **Releases → Draft a new release**.
2. Selezionare il tag esistente `v<versione>` e verificarne la SHA. Non crearne
   uno nuovo puntando al `main` corrente.
3. Inserire titolo `Tool-inator v<versione>` e il contenuto di `RELEASE_NOTES.md`.
   Aggiungere la SHA sorgente riportata in `release.json`.
4. Allegare i quattro file della cartella verificata. Lo ZIP degli artefatti di
   Actions e gli archivi automatici **Source code** di GitHub non sostituiscono
   il pacchetto applicativo.
5. Per versioni come `1.2.3-rc.1`, selezionare **This is a pre-release**. Controllare
   note, asset, tag e test del candidato; salvare in bozza se resta lavoro.
6. Davide seleziona **Publish release** solo dopo la revisione finale.
7. Scaricare gli asset pubblicati in una cartella nuova, rieseguire `verify` e
   provare lo ZIP estratto. In caso di errore, documentarlo e preparare una nuova
   versione senza riutilizzare il tag pubblicato.

Riferimento ufficiale: [gestione delle release GitHub](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository).

## Relazione con GitHub Pages

La GitHub Release distribuisce una versione scaricabile. Il workflow Pages
preesistente pubblica invece il sito su push a `main` o avvio manuale: il merge
può aggiornare il sito prima della release. Il nuovo workflow di packaging non
modifica né avvia quel deploy. Merge, tag, release e deploy restano decisioni
distinte, secondo la [policy](../VERSIONING_POLICY.md).
