# Biliardino-inator — backend e modello di sicurezza

## ADR: persistenza remota per le classifiche

Stato: proposta da revisionare. Gli altri strumenti restano statici. Pages non esegue Python; la pagina Biliardino-inator.html può calcolare in memoria anche senza servizio, ma non dichiara salvata una classifica finché il backend non conferma. Nessun localStorage, cookie, account o telemetria applicativa. I file del backend sono sorgenti separati, esclusi dal pacchetto ZIP statico.

### Avvio locale

Dalla radice del clone, con Python 3.12:

    python backend/foosball/server.py

Aprire http://127.0.0.1:8080/Biliardino-inator.html. Il database SQLite è foosball.sqlite3 nella directory corrente (non committarlo). FOOSBALL_DB permette di scegliere un percorso persistente fuori dal checkout; FOOSBALL_BIND (default 127.0.0.1), PORT (8080) e FOOSBALL_ORIGINS (lista di origin esatte separate da virgola) configurano il servizio. Per accesso dall'anteprima Pages autorizzare esplicitamente https://dadevendra.github.io e inserire l'origin del backend HTTPS nell'interfaccia. Il backend serve anche il proprio HTML, così i link condivisi puntano a una pagina stabile, non all'anteprima temporanea.

### Cifratura e autorizzazione

Due token indipendenti da 256 bit sono generati con Web Crypto. Il token lettura è direttamente la chiave AES-256-GCM; SHA-256 della chiave è l'identificativo opaco del record. Ogni salvataggio usa un IV casuale di 96 bit e associa ID e revisione come AAD. Il database conserva ID, revisione, IV, ciphertext e hash SHA-256 del token scrittura. Il token lettura non viene inviato all'API; il token scrittura è trasmesso come Authorization Bearer su TLS. I link contengono i token nel fragment, non nella query HTTP. Chi riceve il link lettura può decifrare tutti i dati e copiarli; solo chi possiede anche la credenziale scrittura può aggiornare il record. Nessun recupero token. I link sono credenziali: non incollarli in issue, ticket o log. Non protegge da JavaScript compromesso, estensioni, dispositivo compromesso o condivisione involontaria; il server vede metadati, dimensione e tempi delle richieste. Non offre protezione contro rollback/cancellazioni da parte dell'operatore del database. La sola lettura non equivale a prova indipendente della correttezza dei risultati inseriti dall'amministratore.

GET /api/foosball/v1/leagues/<id> restituisce revision, iv e ciphertext. PUT sullo stesso endpoint accetta gli stessi campi con revision attesa e Authorization: Bearer <write-token>. La prima scrittura usa revisione 0; le successive incrementano la revisione atomicamente. Scritture stale ricevono 409, credenziali errate 403. Limite richiesta 1 MiB. I dati sono appendibili solo tramite modifica del documento cifrato intero; il backend non può validarne la semantica. Il client valida schema e input.

### Regole Elo proposte

- Iniziale 1000, K=32, bonus bella azione +2, malus penalità -2, autogol -1 (tutti configurabili).
- Singolo o doppio, con giocatori distinti. Nei doppi, media dei rating puri di ciascuna squadra. E = 1/(1+10^((R_B-R_A)/400)), delta = K*(S-E), S=1/0,5/0; stessa variazione ai compagni, opposta agli avversari. I bonus/malus individuali sono separati dal rating puro e sommati al totale ordinato in classifica.
- Gol finali determinano il risultato, non un moltiplicatore del margine; autogol già inclusi nel punteggio. Il replay cronologico ricalcola rating e statistiche anche dopo modifica dei parametri o rimozione dell'ultima partita. Limiti 300 giocatori, 5000 partite e 1 MiB cifrato: il limite effettivo è il primo raggiunto. Salvataggio esplicito, non automatico.

### Produzione e verifiche

Prima del deploy il proprietario deve approvare un host HTTPS e un volume persistente, configurare un reverse proxy con rate limit/quote, timeout e limiti di connessione, backup cifrati del database, monitoraggio, restrizioni di accesso amministrativo, retention e procedura di cancellazione. Non esporre direttamente http.server a Internet; il server standard è un prototipo per test dietro proxy, da consolidare prima di un servizio pubblico. Non configurare log dei token/header. Una nuova classifica anonima è creabile da chi raggiunge l'API: mitigare abuso e saturazione storage prima della pubblicazione. Non sono ancora implementate rotazione/revoca credenziali, cancellazione definitiva delle leghe, recupero, merge automatico dei conflitti o verifica server-side del contenuto.

Verifiche richieste: singolo 1000 vs 1000 -> 1016/984; doppio iniziale -> stessa variazione per ogni giocatore; pareggio paritario -> nessuna variazione Elo; bonus separati; input duplicati; due browser con link lettura/gestione; ciphertext non leggibile in SQLite; credenziali errate, revisione stale, manomissione IV/ciphertext, persistenza dopo riavvio, console, mobile e tastiera. Eseguire anche i check di packaging esistenti sul candidato effettivo. Il deploy non è stato eseguito da questa PR.

Rollback: rimuovere scheda e pagina o disabilitare il servizio, conservando il database e i link in sicurezza. Gli strumenti preesistenti non dipendono dal nuovo backend.
