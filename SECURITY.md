# Policy di sicurezza

## Segnalazioni

Non pubblicare vulnerabilità sensibili, credenziali o dettagli di infrastrutture
private nelle issue o nelle PR pubbliche. Rivolgersi a Davide (`Dadevendra`)
attraverso un canale privato concordato.

La repository non documenta al momento un recapito privato dedicato. Il
proprietario deve definire quel canale; l'eventuale segnalazione privata GitHub
va usata solo dopo averne verificato la disponibilità. Non sono previsti indirizzi
e-mail o URL di segnalazione presunti.

## Segreti e dati

Non versionare password, token, chiavi private, configurazioni reali o dati cliente.
Usare dati sintetici per esempi e verifiche. La configurazione locale resta fuori
da Git; `.gitignore` non elimina segreti già presenti nella cronologia.

Se un segreto viene esposto, revocarlo o ruotarlo immediatamente, verificarne
l'eventuale uso e rimuoverlo dal codice. Valutare poi la pulizia della storia con
il proprietario, coordinando l'intervento: cancellare l'ultima copia non basta.

## Versioni e limiti

Il progetto è in sviluppo e non ha ancora una matrice di versioni supportate.
Per ogni segnalazione indicare il commit e l'ambiente interessati, senza allegare
dati riservati. Il supporto alle future release sarà definito dal proprietario.

L'applicazione esegue i calcoli nel browser e carica font da Google Fonts; non
include un backend o un sistema di autenticazione. Queste caratteristiche non
costituiscono una certificazione di sicurezza. L'aggiunta di servizi remoti,
storage di dati utente o dipendenze richiede una valutazione specifica.
