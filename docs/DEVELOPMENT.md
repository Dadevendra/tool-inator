# Sviluppo e verifiche

Come avviare la raccolta, che cosa provare prima di una PR e come funzionano le anteprime.
La struttura è in [ARCHITECTURE.md](ARCHITECTURE.md), la grafica e i nuovi strumenti in
[NUOVO_STRUMENTO.md](NUOVO_STRUMENTO.md), le regole di collaborazione in
[CONTRIBUTING.md](../CONTRIBUTING.md) e [AGENTS.md](../AGENTS.md).

## Avvio

Aprire `index.html` o un singolo strumento in un browser: non servono installazione,
compilazione o backend. Per lo sviluppo è comodo un server locale, con Python 3:

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Su Windows si può usare `py -3` al posto di `python`. Aprire
<http://127.0.0.1:8000/index.html>; il server si ferma con `Ctrl+C`.

## Da sapere prima di modificare

- **Date.** I giorni di calendario e le ore trascorse hanno significati diversi durante i
  cambi dell'ora legale: il codice li distingue. Salvo nella scheda Fusi orari, i calcoli
  usano il fuso del dispositivo.
- **Festività italiane.** Sono definite nel codice; verificare su fonti ufficiali prima di
  cambiarle.
- **Fuso attuale.** L'helper `localTimezoneInfo` è ripetuto in homepage e in Crono-inator
  per lasciarle autonome: aggiornarli insieme.
- **Librerie da jsDelivr.** Qreator-inator e la modalità Foto di Layer-inator scaricano una
  libreria a versione fissa; senza connessione quelle funzioni non sono disponibili.
- **Dati di Valut-inator.** Quando escono i prezzi dell'anno chiuso, di solito in primavera, rigenerarli con
  `python tools/update_currency_data.py` e ricontrollare i valori attesi in `tests/browser_smoke.py`,
  la tabella `LIRE` di `assets/inator/machines.js` e l'anno citato nel README.
- **Link.** Devono restare relativi, per funzionare da file locale e nelle anteprime.

## Verifiche automatiche

| Comando | Che cosa controlla |
| --- | --- |
| `python -m unittest discover -s tests -p 'test_*.py' -v` | Packaging, catalogo generato e stile degli strumenti. Git e Python 3.12 o successivo, nessun pacchetto. |
| `python tools/build_release.py check --commit "$(git rev-parse HEAD)"` | File pubblicati e link HTML locali di un commit: le modifiche non committate non sono viste. |
| `node --test server/request-inator/test/*.test.js` | Servizio richieste, con GitHub, Turnstile e storage simulati. |
| `node --test tests/*.test.js` | Motore di Cert-inator, confrontato con OpenSSL 3 su chiavi, formati, catene, CRL, OCSP e file firmati; con `keytool` e `ssh-keygen` su JKS e OpenSSH, se ci sono. |
| `python tests/browser_smoke.py` | Navigazione, modulo e funzioni principali in Chromium. Richiede OpenSSL 3, che apre i file scaricati da Cert-inator. |

La prova nel browser richiede:

```sh
python -m pip install -r tests/requirements-browser.txt
python -m playwright install chromium
```

Sulle PR e su `main` la CI esegue tutto: **Release checks** i primi due comandi,
**Application checks** gli altri. Non è una suite completa dei calcoli, e il servizio
distribuito si collauda a parte ([REQUEST_INATOR.md](REQUEST_INATOR.md)).

## Prove nel browser

Scegliere quelle toccate dalla modifica:

1. **Navigazione.** Homepage, strumenti aperti al suo interno, ritorno con il logo anche da
   tastiera, Indietro/Avanti, schede interne, link diretti a uno strumento e a una sua
   scheda, input conservati alla riapertura. Poi gli stessi HTML aperti da soli e da
   `file://`.
2. **Homepage.** Ricerca (compresi gli appunti di Vesper), scheda di uno strumento locale e
   di uno di Vesper, assenza di JavaScript.
3. **Funzioni.** Casi normali, campi vuoti, valori non validi, caratteri speciali, copia,
   preferenze salvate. Nessun errore in console.
4. **Interfaccia.** Schermo largo e 320 px senza scorrimento orizzontale, tastiera,
   modalità chiara e scura, movimento ridotto.
5. **Date.** Fine mese, anni bisestili e cambi dell'ora legale.
6. **Modulo.** Configurazione assente, CAPTCHA non disponibile, invio valido, errori del
   servizio, nuovo tentativo senza doppioni, conferma con il link all'issue.

Per ogni prova annotare browser e versione, fuso del dispositivo, input, risultato atteso e
osservato. Per la sola documentazione bastano `git diff --check` e il controllo dei link.

### Fuso attuale

Controllare homepage e Crono-inator con `Europe/Rome` in inverno e in estate (`CET`,
`UTC+01:00` / `CEST`, `UTC+02:00`), `UTC`, un offset negativo e fusi con i minuti, come
`Asia/Kolkata` (`UTC+05:30`) e `Asia/Kathmandu` (`UTC+05:45`). Verificare anche il cambio
dell'ora a pagina aperta, il ritorno alla pagina, la copia da tastiera e il ripiego quando
gli appunti sono negati. La sigla dipende dal browser: fanno fede offset e identificativo.

### Spelling-inator

Con `ABC` le modalità regionali danno `abba / bentu / cane` (sardo), `amigh / butéga /
cambra` (modenese) e `aranciu / beddu / cannolu` (siciliano). Provare anche l'alfabeto
intero, compresi i ripieghi NATO, le minuscole, `à è é ì î ò ó ù ü`, accenti decomposti come
`e\u0301`, `0123456789 @ € !`, più parole, spazi, emoji e testo vuoto; copia e cancella in
ogni modalità; una preferenza salvata non valida e lo storage negato. Le fonti sono in
[SPELLING_LANGUAGES.md](SPELLING_LANGUAGES.md).

### Qreator-inator

Verificare i cinque tipi di contenuto, forme e colori, caricamento e rimozione del logo,
avviso sul contrasto e download PNG, JPG e SVG, con e senza logo.

### Cert-inator

`tests/cert_smoke.py`, `tests/cert_formati_smoke.py` e `tests/cert_strumenti_smoke.py`, chiamati da
`browser_smoke.py`, usano ogni funzione e fanno aprire i file scaricati a OpenSSL e, se ci sono, a `keytool` e `ssh-keygen`.
A mano restano da provare l'importazione dei PFX in Windows e la scelta della chiave Ed25519,
che compare solo nei browser che la sanno usare.

Ultracert-inator apre una copia di questa pagina e si aggancia a `window.ultracert`, in fondo
allo script: le sue prove segnalano un nome cambiato quando si aggiorna la copia.

## Anteprime delle pull request

Ogni PR aperta da un branch di questa repository è pubblicata in
`/pr-preview/pr-<numero>/`, accanto al sito di `main`; l'elenco è in `/pr-preview/`. Il
workflow commenta la PR con il link, lo aggiorna a ogni commit e rimuove l'anteprima alla
chiusura. Come usarla è in [AGENTS.md](../AGENTS.md#anteprime-delle-modifiche-alle-pagine-web).

- Le anteprime sono pubbliche come il sito: niente dati riservati nelle PR.
- Le PR da fork non ne hanno, perché il loro contenuto finirebbe sul dominio del sito senza
  revisione. Una PR con file statici non validi viene saltata con un avviso.
- Provare un'anteprima non sostituisce i controlli da riportare nella PR.
- `pages-preview-signal.yml` riceve gli eventi della PR, senza checkout né permessi; al suo
  termine `workflow_run` avvia il deploy nel contesto di `main`. Le modifiche a questo flusso
  diventano quindi operative solo dopo il merge.

## Pubblicazione su Pages

`jekyll-gh-pages.yml` ricostruisce l'intero sito (`main` in radice e le anteprime) su push a
`main`, evento di una PR interna o avvio manuale. Jekyll non viene usato: il nome del file è
storico. I file sono scelti con la stessa logica del packaging e il catalogo è generato sulla
copia da pubblicare. Non avviare deploy manuali per verificare una PR senza incarico del
proprietario.

In **Settings > Pages > Build and deployment** la sorgente deve essere **GitHub Actions**;
l'ambiente `github-pages` può restare limitato al branch predefinito.

La repository usa il formato Git **SHA-256** (`git rev-parse --show-object-format`): i
workflow richiedono `actions/checkout` **v7.0.1** o successivo, perché la `v4` si ferma con
`couldn't find remote ref`.
