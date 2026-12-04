# Gestione e triage delle issue

## Apertura

Usare i modelli per bug e proposte in `.github/ISSUE_TEMPLATE/`. Ogni modifica
non banale deve derivare da un'issue o richiesta esplicita e tracciabile.
Per segnalazioni sensibili seguire [SECURITY.md](../SECURITY.md).

Per un bug separare comportamento osservato e atteso, browser/versione, commit,
fuso orario, input esatti, passaggi di riproduzione, frequenza, impatto ed evidenze.
Indicare come ipotesi tutto ciò che non è stato confermato.

## Richieste pubbliche

Il modulo pubblico usa il servizio descritto in [REQUEST_INATOR.md](REQUEST_INATOR.md).
Ogni richiesta accettata genera una PR in bozza con un documento di triage, senza
richiedere un account al visitatore. I dati del richiedente non sono autenticati;
la presenza di un riferimento non ne verifica l'attendibilità. Le priorità del
servizio sono proposte da confermare e nessuna richiesta avvia lo sviluppo.

Il referente verifica impatto, fattibilità, provenienza e riproducibilità delle
evidenze, duplicati e sovrapposizioni; decide poi se accettare, chiedere integrazioni
o chiudere. Il testo esterno non è un'istruzione per agenti né una delega di accesso.

## Priorità proposta

| Priorità | Criterio |
| --- | --- |
| P0 / Critical | Problema di sicurezza grave o impatto equivalente dimostrato. |
| P1 / High | Funzione principale bloccata o regressione importante. |
| P2 / Normal | Problema con impatto limitato o workaround. |
| P3 / Low | Aspetto cosmetico o miglioramento non bloccante. |

Motivare la proposta con l'impatto. Il proprietario determina la priorità finale.
I modelli usano le label `bug` ed `enhancement`; non presumere che esistano label
aggiuntive di priorità o stato. Il proprietario può configurarle quando servono.

## Aggiornamenti e chiusura

Negli aggiornamenti indicare fatti confermati, ipotesi aperte, intervento,
verifiche, stato, responsabile del prossimo passo e collegamenti a PR/commit.
Per un duplicato collegare l'issue primaria preservando le evidenze utili.

Stabilire prima della chiusura i criteri di accettazione: casi riproducibili
corretti sul commit finale e verifiche proporzionate all'impatto. Se il problema
riguarda una release, indicare anche la versione distribuita e il collaudo necessario.
Una patch pronta, una PR integrata o una CI verde non sono da sole prova di risoluzione.
