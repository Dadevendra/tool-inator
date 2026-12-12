# ADR 0001 — Navigazione nell'index e ricezione pubblica

Stato: proposta implementata, soggetta alla review del proprietario.
Origine: richiesta di Matteo (`matiz311`) del 04 dicembre 2026; invio senza
account GitHub confermato esplicitamente durante l'attività.

## Contesto

Gli strumenti erano documenti autonomi aperti lasciando la homepage. È richiesto
mantenerli nell'index e tornare alla Home senza perdere gli input. È inoltre
richiesta una coda di proposte accessibile senza account, con un'issue di valutazione per ciascun invio (correzione richiesta nella review #11).

## Decisioni

- L'index carica pigramente i documenti in iframe, uno per strumento, conservati
  durante la sessione. CSS, ID e logica dei documenti restano isolati. I file
  autonomi e l'uso da `file://` sono conservati. Nell'index il logo è l'unico ritorno al catalogo; i documenti autonomi mantengono il link Home. I frame usano altezza naturale e non hanno una toolbar duplicata.
- Il catalogo è ricavato dai link `data-tool` della homepage; il router usa hash
  e History API. Le schede interne sono riportate nell'URL dell'index. I messaggi
  sono accettati soltanto dalla finestra del frame attivo e dall'origine attesa,
  includendo il caso esplicito dei file locali.
- Modulo condiviso con un solo campo libero e consenso, chiuso inizialmente nella homepage, e navigazione usano asset pubblici senza framework e senza
  build applicativa. Il manifest delle release li include automaticamente.
- GitHub Pages continua a servire file statici. Un Worker Cloudflare separato
  riceve gli invii senza account, verifica Turnstile e usa un Durable Object
  SQLite per quote e idempotenza. Le credenziali restano sul servizio.
- Le API GitHub producono soltanto un'issue con triage; nessun branch, commit o PR. Analisi deterministica, evidenze non verificate e identità
  anonima sono dichiarate esplicitamente. Il contenuto esterno è dato da
  valutare; non amplia l'autorizzazione di agenti o automazioni.

## Conseguenze e limiti

Gli iframe conservano memoria e timer finché resta aperto l'index; un reload
ricrea lo stato. I file degli strumenti dipendono da piccoli asset locali e
devono essere distribuiti con la directory `assets/`. Calcoli e compitazione
continuano a funzionare senza servizio di ricezione e senza rete, salvo i font.

Il servizio è un nuovo componente operativo: deve essere configurato e
distribuito dal proprietario prima di attivare il modulo. Non sono stati
creati account, gestiti secret reali o effettuati deploy. Il token richiede esclusivamente Issues in scrittura, oltre ai metadati in lettura. Il flusso completo richiede un
collaudo reale separato, descritto in [REQUEST_INATOR.md](../REQUEST_INATOR.md).

## Alternative considerate

Spostare tutto nel DOM dell'index avrebbe introdotto collisioni di CSS/ID e una
riscrittura delle pagine esistenti. Il semplice link a un'issue GitHub avrebbe
richiesto un account, in contrasto con il requisito confermato. Un token nel
browser avrebbe esposto credenziali di scrittura a ogni visitatore.
