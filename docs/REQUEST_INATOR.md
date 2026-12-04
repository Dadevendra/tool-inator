# Request-inator: ricezione pubblica e PR di valutazione

## Stato e risultato

Il modulo è in fondo a `index.html` ed è disponibile anche come `Request-inator.html`.
Il visitatore non deve avere un account GitHub né fornire un indirizzo e-mail.
Ogni invio accettato crea un branch dedicato, un documento sotto `docs/requests/`
e una PR **in bozza**. Il browser mostra conferma solo dopo che GitHub ha restituito
il collegamento alla PR. I calcolatori continuano a funzionare senza questo servizio.

Il servizio è predisposto, **non attivato**: la configurazione pubblica contiene
endpoint e site key vuoti e `ACCEPT_REQUESTS` è `false`. Il modulo lo dichiara e
disabilita l'invio. Il merge della PR da solo non attiva la ricezione.

## Componenti

| Percorso | Responsabilità |
| --- | --- |
| `assets/request-form.js` e `.css` | Modulo condiviso, validazione browser, CAPTCHA e conferma della PR. |
| `assets/request-inator-config.js` | Solo endpoint pubblico HTTPS e site key Turnstile. |
| `server/request-inator/src/worker.js` | Endpoint POST `/requests`, CORS, verifica Turnstile, quote e idempotenza persistente. |
| `server/request-inator/src/analysis.js` | Validazione server, triage deterministico e documento con input esterno quotato. |
| `server/request-inator/src/github.js` | Autenticazione GitHub App, creazione del documento e della PR. |
| `server/request-inator/wrangler.jsonc` | Configurazione del Worker Cloudflare e del Durable Object SQLite. |
| `server/request-inator/test/` | Test Node con provider simulati, senza credenziali reali. |

Non ci sono pacchetti runtime JavaScript da installare. Wrangler serve solo a
preparare o distribuire il Worker; il sito resta HTML/CSS/JavaScript statico.
Il servizio esterno è un confine architetturale aggiunto per l'invio senza account,
richiesto esplicitamente; vedere [ADR 0001](adr/0001-navigation-and-public-intake.md).

## Valutazione iniziale

| Voce | Metodo e limiti |
| --- | --- |
| Priorità | P1 per bug dichiarato bloccante; P3 per impatto estetico; P2 negli altri casi. Proposta da confermare, senza promozione automatica a P0. |
| Fattibilità | Individuazione dei punti da controllare: componente, ambito minimo, dipendenze, compatibilità, persistenza, dati e prove. Nessuna stima garantita o verifica del codice inventata. |
| Autorevolezza | Presenza o assenza di evidenze, da controllare per riproducibilità, pertinenza e provenienza. Identità e pseudonimo restano non autenticati. |
| Decisione | Il referente cerca duplicati, verifica le fonti e decide se accettare, chiedere integrazioni o chiudere. Il contenuto esterno non autorizza azioni di agenti. |

L'analisi non usa un modello AI e non scarica i link forniti. Una fonte indicata
non è automaticamente una fonte affidabile. Pseudonimo e prestigio dichiarato
non cambiano la priorità. Non viene prodotto codice funzionale nella PR automatica.
Il richiedente può seguire la PR pubblica senza account; per commentare su GitHub
servirà un account.

## Attivazione da parte del proprietario

Serve un account Cloudflare controllato dal proprietario, un'installazione della
GitHub App dedicata e un widget Turnstile per `dadevendra.github.io`. Verificare nel
proprio account disponibilità, quote e condizioni dei servizi prima di attivarli.
Non sono stati creati account, attivate sottoscrizioni o modificati permessi da questa implementazione.

1. In GitHub creare una **GitHub App dedicata** senza webhook e installarla solo
   su `Dadevendra/tool-inator`. Assegnare **Contents: read and write** e
   **Pull requests: read and write**, oltre a Metadata in lettura implicita.
   Non concedere Administration, Workflows o altri permessi. Non aggiungerla al
   bypass delle protezioni. I token non hanno un permesso separato “solo apertura
   PR”: il divieto tecnico di aggiornare `main` dipende dai ruleset descritti in
   [CONTRIBUTING.md](../CONTRIBUTING.md), da verificare prima di attivare il servizio.
2. Registrare App ID (o Client ID) e Installation ID nelle variabili
   `GITHUB_APP_ID` e `GITHUB_INSTALLATION_ID` del file Wrangler. Generare la chiave
   privata dell'App e convertirla localmente in PKCS8, se è in formato RSA PKCS1:

   ```sh
   openssl pkcs8 -topk8 -nocrypt -in app-private-key.pem -out app-private-key-pkcs8.pem
   ```

   La chiave risultante deve iniziare con `-----BEGIN PRIVATE KEY-----`.
   Non commettere né condividere le chiavi. Il servizio firma JWT RS256 e richiede
   token di installazione limitati alla repository e ai due permessi necessari.
   È supportato anche `GITHUB_TOKEN` come alternativa per un token fine-grained
   del proprietario, con gli stessi ambiti, scadenza e rotazione gestita; non
   configurarlo se si usa l'App.
3. Creare un widget Turnstile limitato all'hostname pubblico. Conservare la
   **secret key** nel servizio e la **site key** nella configurazione pubblica.
   Il server verifica `success`, hostname e azione `request-inator`; non accetta
   la sola risposta del browser.
4. Installare Wrangler seguendo la guida ufficiale, autenticarsi nel proprio
   account e operare dalla directory `server/request-inator/`. Controllare
   `wrangler.jsonc`: repository, branch di base, referente, origine esatta
   `https://dadevendra.github.io`, limite giornaliero e `ACCEPT_REQUESTS: false`.
   I binding e la migrazione predisposti creano il Durable Object SQLite al deploy.
5. Salvare i secret del Worker mediante input interattivo, senza inserirli nel
   comando o nel file pubblico:

   ```sh
   wrangler secret put GITHUB_APP_PRIVATE_KEY
   wrangler secret put TURNSTILE_SECRET_KEY
   wrangler secret put RATE_LIMIT_SALT
   ```

   Per `RATE_LIMIT_SALT` usare una stringa casuale di almeno 32 caratteri, generata
   con un gestore di segreti. Se Wrangler richiede una prima distribuzione prima
   dei secret, distribuire con `ACCEPT_REQUESTS: false` e completare poi la configurazione.
6. Dopo l'approvazione del proprietario, distribuire con `wrangler deploy`,
   annotare l'URL effettivamente restituito e verificare che l'origine estranea
   sia rifiutata e il servizio resti in pausa. Non distribuire su un account scelto
   implicitamente. Il backend non ha un workflow di deploy automatico.
7. Impostare `endpoint` in `assets/request-inator-config.js` all'URL HTTPS reale
   del Worker seguito da `/requests`, e `turnstileSiteKey` alla chiave pubblica.
   Portare `ACCEPT_REQUESTS` a `true` e ridistribuire il servizio. Revisionare e
   integrare la configurazione pubblica attraverso PR.
8. Eseguire un solo invio chiaramente marcato come collaudo, verificarne PR,
   documento, ritorno della conferma al browser, ripetizione senza duplicati e
   visibilità dei soli dati accettati. Chiudere la PR di collaudo dopo la verifica.
   Solo questo collaudo verifica credenziali, rete e persistenza Cloudflare reali.

`Origin` limita le chiamate dei browser, ma non autentica un client esterno:
Turnstile verificato dal server, quote e idempotenza sono controlli separati.
Non inserire mai un PAT, una chiave privata o la secret key Turnstile negli asset.

## Quote, ripetizioni, errori e dati

- Massimo 3 nuove richieste per connessione e finestra oraria UTC; limite globale
  di 30 per giorno UTC, configurabile fra 1 e 100. Le prenotazioni fallite contano
  nella quota; un retry con lo stesso ID e contenuto non consuma un nuovo posto.
  Connessioni condivise possono condividere il limite.
- Un Durable Object serializza ammissioni e scritture. Lo stesso UUID e contenuto
  recupera la PR esistente, anche chiusa. Il riuso dello stesso ID per altro testo
  è rifiutato. Un invio distinto con nuovo ID è una nuova richiesta: i duplicati
  semantici sono esaminati dal referente.
- Branch e percorso sono generati dal servizio, non scelti dal visitatore.
  Se la rete cade dopo un commit o dopo l'apertura della PR, il retry controlla
  file e PR esistenti prima di scrivere. Nessun force push, merge o auto-merge.
- Limite body di 18 KB, lunghezze per campo, consenso alla pubblicazione,
  honeypot, timeout verso i provider e nessun caricamento dei link forniti.
  Errori al client senza token o risposte interne di GitHub.
- La richiesta e lo pseudonimo accettati sono pubblici su GitHub. Non viene
  richiesta l'e-mail. Il Durable Object conserva hash della connessione (HMAC),
  hash dei CAPTCHA, quote, ID/digest e URL della PR: nessun IP in chiaro, token,
  chiave o copia del testo. Il CAPTCHA scade operativamente dopo 10 minuti,
  le quote dopo un'ora/un giorno, l'idempotenza dopo 7 giorni; l'allarme ripulisce
  i record scaduti ogni ora. La cronologia pubblica GitHub e le eventuali politiche
  di backup del provider sono distinte da questa pulizia applicativa.
- Il testo resta nella pagina durante i retry e tornando alla Home; non viene
  salvato in `localStorage` e si perde ricaricando la pagina. La conferma conserva
  il link pubblico alla PR. Nessuna notifica e-mail viene inviata.

## Sospensione e ripristino

Impostare `ACCEPT_REQUESTS: false` e ridistribuire per sospendere gli invii.
In caso di credenziale compromessa revocarla sul servizio di origine e sostituire
il secret; non ridurre le protezioni di `main`. Rimuovere l'endpoint pubblico
disabilita il modulo senza influenzare i calcolatori. Documentare PR o branch
parziali rimasti dopo un guasto; il retry con lo stesso ID li recupera.

## Verifiche ripetibili

```sh
node --test server/request-inator/test/*.test.js
python -m pip install -r tests/requirements-browser.txt
python -m playwright install chromium
python tests/browser_smoke.py
```

I test Node simulano GitHub, Turnstile e storage: coprono validazione, origine,
CAPTCHA, quote, replay, concorrenza, autenticazione App, neutralizzazione Markdown,
SHA-256 e recupero dopo errori parziali. Le prove browser simulano solo il provider
del modulo; non inviano richieste reali a GitHub. CI: **Application checks**.
Il deploy e il collaudo completo del servizio non sono sostituiti dai test.

## Documentazione ufficiale

- [Cloudflare Workers e Wrangler](https://developers.cloudflare.com/workers/wrangler/install-and-update/)
- [Configurazione e migrazioni Durable Objects](https://developers.cloudflare.com/workers/wrangler/configuration/)
- [Validazione server Turnstile](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/)
- [JWT per GitHub App](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-a-json-web-token-jwt-for-a-github-app)
- [Token di installazione](https://docs.github.com/en/apps/creating-github-apps/authenticating-with-a-github-app/generating-an-installation-access-token-for-a-github-app)
- [API dei contenuti](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents)
- [API delle PR](https://docs.github.com/en/rest/pulls/pulls#create-a-pull-request)
