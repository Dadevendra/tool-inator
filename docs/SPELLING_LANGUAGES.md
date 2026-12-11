# Parole regionali di Spelling-inator

Le modalità **Sardo**, **Modenese** e **Siciliano** associano ogni lettera a una
parola di riferimento scelta per questo strumento. Sono alfabeti personalizzati,
non standard fonetici ufficiali. La scelta delle parole è redazionale e può essere
rivista; le fonti documentano le forme linguistiche, non la loro assegnazione alle
lettere per la compitazione. Le varietà locali possono usare altre forme.

Numeri, simboli e descrizioni degli accenti restano in italiano. Le etichette regionali sono traduzioni redazionali da validare con parlanti.
Le lettere senza una parola regionale usano la stessa voce della modalità NATO
già presente nell'applicazione. I ripieghi sono documentati qui e non mostrati nella GUI. Tutte le elaborazioni restano locali e i dizionari
sono incorporati nell'HTML; nessuna fonte viene caricata durante l'uso.

## Fonti consultate il 4 dicembre 2026

| Modalità | Fonte delle parole e convenzione |
| --- | --- |
| Sardo (`sc`) | Regione Autonoma della Sardegna, [Limba Sarda Comuna](https://www.regione.sardegna.it/documenti/1_72_20060418160308.pdf), esempi nelle sezioni 3–5 e 18. Le parole seguono le forme LSC riportate nel documento, senza pretendere di rappresentare ogni varietà sarda. |
| Modenese (`egl`) | Ernesto Maranesi, *Vocabolario modenese-italiano*, 1893: [edizione digitalizzata](https://it.scribd.com/document/751703133/Vocabolario-Modenese-Italiano). Sono conservati gli accenti delle voci scelte. La Regione Emilia-Romagna raccoglie ulteriori [risorse sul modenese](https://patrimonioculturale.regione.emilia-romagna.it/dialetti/risorse-online), incluso il precedente vocabolario dello stesso autore. Il codice `egl` identifica l'emiliano; qui la selezione lessicale è modenese. |
| Siciliano (`scn`) | Antonino Traina, [Nuovo vocabolario siciliano-italiano](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano), 1868, consultabile con scansioni a fronte. Le voci sono riportate senza gli accenti di pronuncia del dizionario: per esempio `aranciu` da *Arànciu* e `isula` da *Ìsula*. |

## Tabella delle parole

Le celle con **(NATO)** indicano il ripiego. Gli accenti iniziali delle parole
modenesi, come in `érba` e `òcc`, mantengono l'associazione rispettivamente a E e O.

| Lettera | Sardo | Modenese | Siciliano |
| --- | --- | --- | --- |
| A | abba | amigh | aranciu |
| B | bentu | butéga | beddu |
| C | cane | cambra | cannolu |
| D | domo | dént | dumani |
| E | erba | érba | erva |
| F | fogu | furmiga | famigghia |
| G | gatu | gnint | gattu |
| H | hotel (NATO) | hotel (NATO) | hotel (NATO) |
| I | iscola | invérn | isula |
| J | juliett (NATO) | juliett (NATO) | jancu |
| K | kilo (NATO) | kilo (NATO) | kilo (NATO) |
| L | limba | lébber | limuni |
| M | manu | magnèr | mari |
| N | nughe | nès | naca |
| O | ogru | òcc | occhiu |
| P | pane | prémma | pani |
| Q | quebec (NATO) | quater | quattru |
| R | riu | raviól | robba |
| S | sole | sól | suli |
| T | terra | tèra | taliari |
| U | unu | usmarén | ursu |
| V | violinu | vén | virdi |
| W | whiskey (NATO) | whiskey (NATO) | whiskey (NATO) |
| X | x-ray (NATO) | x-ray (NATO) | x-ray (NATO) |
| Y | yankee (NATO) | yankee (NATO) | yankee (NATO) |
| Z | zeru | zóven | zuccaru |

Per il siciliano, le voci sono consultabili nelle sezioni
[AR](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/AR),
[BE](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/BE),
[CA](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/CA),
[DU](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/DU),
[ER](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/ER),
[FA](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/FA),
[GA](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/GA),
[IS](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/IS),
[JA](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/JA),
[LI](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/LI),
[MA](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/MA),
[NA](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/NA),
[OC](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/OC),
[PA](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/PA),
[QU](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/QU),
[RO](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/RO),
[SU](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/SU),
[TA](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/TA),
[UR](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/UR),
[VI](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/VI) e
[ZU](https://it.wikisource.org/wiki/Nuovo_vocabolario_siciliano-italiano/ZU).

## Comportamento e limiti

La preferenza usa la chiave esistente `spell-mode`; le quattro modalità precedenti
mantengono i propri identificativi. Un valore salvato non valido ripristina
l'italiano; se lo storage non è disponibile si può comunque scegliere la modalità
per la sessione corrente. Accenti composti e decomposti sono normalizzati in NFC.
I caratteri supportati conservano la propria descrizione; gli altri sono mostrati
come non riconosciuti, senza interrompere la compitazione.

La selezione funziona con mouse, Tab, frecce, Home ed End. I selettori vanno a capo
sugli schermi stretti. Per il collaudo vedere [DEVELOPMENT.md](DEVELOPMENT.md).
Le forme sono state controllate sulle fonti indicate; una revisione da parte di
parlanti delle singole varietà resta utile prima di ampliare il lessico.
