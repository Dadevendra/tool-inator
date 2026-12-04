# Roadmap e stato del progetto

## Presente su main al momento del bootstrap

- Calcolatore in un unico HTML con sette strumenti.
- Barre di avanzamento per anno, mese, trimestre e giorno.
- Selezione del tema e README descrittivo.
- Homepage `index.html` e workflow Jekyll di pubblicazione GitHub Pages.

Questa sezione descrive il codice presente, non una certificazione dei risultati
o della compatibilità su tutti i browser.

## Governance integrata

- Adozione della baseline InitRepo 0.1.0.
- Regole per utenti e AI, template e documentazione del progetto.
- Integrazione della baseline tramite PR #2; merge e release riservati a Davide.

## Struttura di release in questa proposta

- Selezione automatica degli strumenti e degli asset dal commit, senza elenchi nelle regole.
- Note per versione, con modello riutilizzabile.
- Generazione e verifica di ZIP, metadati e checksum da un commit esatto.
- Test del packaging, controllo della distribuzione reale e workflow con `contents: read`.
- Guida per creare tag e pubblicare manualmente la prima release.

## Passi di adozione ancora da completare

- Revisione e integrazione della struttura di release da parte di Davide.
- Verifica della CI sul candidato aggiornato e decisione sui required checks.
- Verifica/configurazione delle protezioni GitHub e del limite di merge.
- Decisione del proprietario sulla licenza d'uso e sul canale privato di sicurezza.

## Candidati da valutare

- Test ripetibili per calendario, fusi, ora legale e input non validi.
- Estensione dei check di PR quando saranno introdotti test applicativi.
- Matrice di verifica su browser e dimensioni dello schermo.
- Prima release versionata, se richiesta dal proprietario.

I candidati non costituiscono un impegno o una pianificazione approvata. Le
attività sostanziali richiedono un'issue o richiesta esplicita e criteri di accettazione.

## Fuori ambito del bootstrap

- Riscrittura o riorganizzazione dell'applicazione.
- Backend, autenticazione, account applicativi o gestione di dati multiutente.
- Deploy, pubblicazione di release o modifica automatica dei permessi GitHub.

La collaborazione multiutente e multi-AI descritta nelle policy riguarda il
processo di sviluppo della repository.
