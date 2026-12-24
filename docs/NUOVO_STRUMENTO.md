# Nuovo strumento

Ogni -inator è una macchina del laboratorio. La pagina, il disegno in homepage e la
scheda raccontano la stessa macchina: per questo si parte da lei, non dalla pagina.

| Da consegnare | Dove |
| --- | --- |
| Pagina | `<Nome>-inator.html`, in radice |
| Macchina 3D | `assets/inator/machines.js`, registrata in `known` |
| Disegno CAD | `assets/inator/<Nome>.webp`, creato da `tools/draw_machine.py` |
| Testo della scheda | `<template id="scheda">` nella pagina |

Il resto arriva da solo: posto in homepage e conteggio, pulsante **Scheda**, montaggio
dal disegno alla macchina, luce, modalità scura, navigazione. `tests/test_tool_style.py`
controlla le parti verificabili e fa fallire la CI della PR se ne manca una.

## 1. La macchina

Scegliere un oggetto da laboratorio che faccia davvero quel lavoro: chi lo guarda deve
capire lo strumento prima di leggerne il nome. Dargli uno smalto (`--enamel`) diverso da
quello degli altri strumenti, abbastanza scuro da reggere un testo bianco.

Una macchina è una funzione in `machines.js`. In testa al file c'è il contratto
completo; le forme (`box`, `cyl`, `lathe`, `gear`, `tube`…) sono in `engine.js`, i
materiali (`CREAM`, `BRASS`, `CHROME`…) all'inizio di `machines.js`. Esempio minimo:

```js
function esempio(k) {
  const root = k.part();
  k.part(root, {}, [[box(2.6, .3, 1.6, .06), CREAM, [0, .25, 0]], ...feet(1.1, .6)]);
  const plate = badge(k, root, 'Esempio-inator', [0, .25, .81]);
  const wheel = k.part(root, {p: [0, 1.3, 0], ex: [0, .8, .4]}, [[gear(28, .8, .12), BRASS]]);
  let push = 0;
  wheel.tap = () => { push = 6; };
  return {
    root, hint: 'Clicca la ruota, trascina per girarla', poke: wheel.tap,
    paint() { plate.redraw(); },
    tick(t, dt) { push = max(0, push - dt * 4); wheel.r = [0, 0, wheel.r[2] + dt * (.5 + push)]; }
  };
}
```

- Poggia su `y = 0`, guarda verso `+z` e sta in circa 3,5 × 3 unità. Se esce dal foglio,
  restituire anche `view` (`{turn, tilt, at, span}`).
- Ogni pezzo che si monta ha `ex`, la direzione da cui arriva. Servono almeno cinque o sei
  pezzi, altrimenti il montaggio non si vede.
- Il pezzo principale risponde al clic (`tap`) facendo ciò che fa lo strumento; `key`
  aggiunge la tastiera, `hint` lo spiega in una riga.
- Da ferma si muove poco: un indice, una spia. Il movimento ampio segue un clic.

Poi creare il disegno, e rifarlo ogni volta che cambiano il modello o `view`:

```sh
python -m pip install -r tests/requirements-browser.txt
python -m playwright install chromium
python tools/draw_machine.py Esempio
```

## 2. La pagina

Partire da qui e sostituire `NOME`:

```html
<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="light dark">
<meta name="description" content="Che cosa fa, in una frase di massimo 90 caratteri: è il testo in homepage.">
<title>NOME-inator</title>
<script src="./assets/theme.js"></script>
<link rel="stylesheet" href="./assets/surface.css">
<link rel="stylesheet" href="./assets/tool.css">
<script src="./assets/tool-navigation.js" defer></script>
<script src="./assets/light.js" defer></script>
<style>
:root{--enamel:#2f5d62}
</style>
<template id="scheda">
  <p>Che cosa fa la macchina, in una o due frasi.</p>
  <ul><li>Tre cose utili da sapere</li><li>Una per riga</li><li>Senza punto finale</li></ul>
  <p class="use">Quando serve: due o tre situazioni concrete.</p>
</template>
</head>
<body>
<div class="lamp" aria-hidden="true"></div>
<main class="wrap">
<a class="lab-home" data-lab-home href="./index.html#tools">← Tool-inator</a>
<header class="head">
  <div class="mark"><img src="./assets/inator/NOME.webp" alt="" width="560" height="500"></div>
  <div><h1>NOME-inator</h1><p class="lead">Che cosa fa, con un dettaglio in più.</p></div>
</header>
<div class="layout">
  <section class="panel">
    <h2>Comandi</h2>
    <div class="field"><label for="valore">Valore</label><input id="valore"></div>
    <div class="row"><button class="go" id="calcola">Calcola</button><button id="copia">Copia</button></div>
    <p class="error" id="errore" role="alert"></p>
  </section>
  <section class="panel result" aria-live="polite">
    <h2>Risultato</h2>
    <div class="big" id="risultato">0</div>
  </section>
</div>
</main>
<script>
'use strict';
</script>
</body>
</html>
```

### Comandi

- Ciò che si imposta è in rilievo (`.panel`), ciò che lo strumento risponde è inciso
  (`.panel.result`). Un solo tasto `.go` per pannello: l'azione principale.
- Usare i componenti di `assets/tool.css` (`.seg`, `.field`, `.check`, `.kv`, `.meter`,
  `.big`, `.toast`) prima di scriverne di nuovi.
- Uno o due comandi riprendono i pezzi della macchina: una manopola, un quadrante, una
  fila di levette. I pezzi **sono** i comandi, mai ornamenti accanto.
- Sobrietà: superficie chiara (`--ivory`), grafite per le letture (`--slate`), linee
  sottili, colore solo su tasto principale, scelte attive e indici. Niente smalti pieni,
  metalli sfumati, cornici spesse.
- Il campo principale è in alto. Un risultato vuoto non si mostra: un riquadro vuoto
  sembra un campo da compilare.

### Colori, luce e animazioni

- I colori propri si scrivono con `light-dark(chiaro,scuro)` o con le variabili di
  `assets/surface.css`. Testi e indici usano `--accent`, i riempimenti `--enamel`; se lo
  smalto è troppo chiaro per il testo bianco, ridefinire anche `--accent` e `--on`.
- Niente font, temi o interruttori propri.
- Un'animazione risponde a un gesto e mostra che cosa è cambiato, in meno di mezzo
  secondo. Quelle CSS si fermano da sole con il movimento ridotto; quelle in JavaScript
  devono controllare `prefers-reduced-motion`.
- Dentro la homepage il frame è alto quanto la pagina: finestre e avvisi si posizionano
  con `--view-top` e `--view-height`.

## 3. Uno strumento esterno

Gli strumenti che vivono altrove sono appunti del Dott. Vesper. La scheda si scrive a mano
in `#extGrid` di `index.html`, sul modello di quelle presenti, con la voce di Vesper e
l'indirizzo in `.where`. Anche qui servono macchina e disegno: la macchina restituisce
`notes`, le scritte in rosso sul foglio, e il disegno esce come schizzo.

## 4. Verifica

```sh
python -m unittest discover -s tests -p 'test_*.py'
python tests/browser_smoke.py
```

Le schede dei nuovi strumenti nascono alla pubblicazione. Per vederle in locale generare il
catalogo su una **copia** del sito, perché il comando riscrive `index.html`:

```sh
python -c "import shutil; shutil.copytree('.', '../anteprima', ignore=shutil.ignore_patterns('.git'))"
python tools/generate_catalog.py ../anteprima
python -m http.server 8000 --bind 127.0.0.1 --directory ../anteprima
```

Guardare la pagina, il disegno e la scheda in chiaro e in scuro, a schermo largo e a
320 px, da tastiera e aprendo il file direttamente, poi seguire le verifiche comuni in
[DEVELOPMENT.md](DEVELOPMENT.md). Infine aggiungere lo strumento al [README](../README.md) e a
[CHANGELOG.md](../CHANGELOG.md).
