# Calcolatore date e orari

Strumento in un solo file HTML per fare i conti con date, orari e durate.
Si apre con un doppio clic: niente installazione, niente server, nessun dato
che esce dal computer. Funziona anche senza rete (in quel caso il browser usa
i caratteri di sistema al posto di quelli scaricati da Google Fonts).

## Cosa fa

Sette strumenti, uno per scheda. La scheda attiva finisce nell'indirizzo
(`...html#lavorativi`), così un link porta direttamente allo strumento giusto.

| Scheda | A cosa serve |
| --- | --- |
| **Aggiungi / togli** | Sposta una data avanti o indietro di anni, mesi, settimane, giorni, ore, minuti e secondi. Capisce anche il linguaggio normale: `togli 7 giorni e 22 ore`, `+2 settimane`, `aggiungi mezz'ora`. |
| **Differenza** | Quanto tempo passa fra due istanti, scomposto in anni, mesi e giorni, più i totali in giorni, ore, minuti e secondi. |
| **Giorni lavorativi** | Conta i giorni lavorativi fra due date, oppure trova la data che dista N giorni lavorativi. Esclude weekend e festività nazionali italiane; le chiusure aziendali e il santo patrono si aggiungono a mano. |
| **Somma ore** | Somma una lista di durate scritte come `7:45`, `7:45:30`, `3h 30m`, `90m`, `2,5h`, anche negative. Converte fra ore decimali e hh:mm. |
| **Fusi orari** | Converte un istante fra due fusi e lo mostra in contemporanea in nove città del mondo, con l'offset UTC del momento. |
| **Timestamp Unix** | Da timestamp a data e viceversa, riconoscendo da solo secondi, millisecondi e microsecondi. |
| **Info data** | Settimana ISO, giorno dell'anno, trimestre, giorni nel mese, anno bisestile, data della Pasqua, distanza da oggi, festività. |

## Barre di avanzamento

In testa alla pagina, quanto è passato dell'anno in corso: percentuale a quattro
decimali, tacche dei mesi nelle loro posizioni reali (gennaio è più largo di
febbraio) e conto alla rovescia fino al 31 dicembre, aggiornato ogni secondo.
Sotto, tre barre sottili per mese, trimestre e giorno.

Sono calcolate sui millisecondi effettivi, quindi mesi corti, anni bisestili e
giorni del cambio dell'ora tornano da soli: il primo trimestre 2024 dura
91 giorni meno un'ora, e la percentuale ne tiene conto.

## Come si usa

Scarica `Calcolatore Date e Orari.html` e aprilo nel browser. Tutto qui.

## Dettagli di calcolo

- **Fuso orario.** Tutti i calcoli usano il fuso del dispositivo, tranne nella
  scheda Fusi orari. Il fuso in uso è scritto in fondo alla pagina.
- **Calendario contro tempo trascorso.** Anni, mesi, settimane e giorni seguono
  il calendario: l'ora sull'orologio resta la stessa anche attraverso il cambio
  dell'ora legale. Ore, minuti e secondi sono tempo effettivamente trascorso.
- **Fine mese.** Il 31 gennaio più un mese dà l'ultimo giorno di febbraio.
- **Settimana ISO 8601.** Inizia di lunedì; la settimana 1 è quella che contiene
  il primo giovedì dell'anno.
- **Festività italiane.** Capodanno, Epifania, Pasqua, Lunedì dell'Angelo,
  25 aprile, 1 maggio, 2 giugno, Ferragosto, 4 ottobre (San Francesco, dal 2026),
  Ognissanti, Immacolata, Natale e Santo Stefano. La Pasqua è calcolata, non
  tabellata, quindi vale per qualunque anno.

## Tema

Il pulsante in alto a destra passa fra **Auto**, **Chiaro** e **Scuro**. In Auto
la pagina segue l'impostazione del sistema. La scelta resta memorizzata nel
browser.

## Accessibilità

Ogni campo ha la sua etichetta, i risultati sono in aree `aria-live`, le barre
sono `role="progressbar"` con valore leggibile, il fuoco da tastiera è sempre
visibile e le animazioni si fermano con `prefers-reduced-motion`.

## Compatibilità

Un browser aggiornato: Chrome, Edge, Firefox o Safari. Servono `Intl`,
`color-mix()` e le proprietà personalizzate CSS.
