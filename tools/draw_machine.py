#!/usr/bin/env python3
"""Disegna il progetto di una macchina dal suo modello 3D e lo salva in assets/inator/<Nome>.webp.

Uso: python tools/draw_machine.py Nome [Nome ...]   (come in `known` di assets/inator/machines.js, senza -inator)
Richiede il browser delle prove: tests/requirements-browser.txt. Va rifatto quando cambiano il modello o la sua `view`.
"""
import argparse
import base64
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "assets/inator"

# Il motore riduce i dettagli quando il browser disegna senza scheda grafica: qui servono tutti.
# Ora e numeri casuali sono fissi, così lo stesso modello dà sempre lo stesso disegno.
SETUP = """
const read = WebGL2RenderingContext.prototype.getParameter;
WebGL2RenderingContext.prototype.getParameter = function (key) { return key === 37446 || key === 7937 ? 'disegno' : read.call(this, key); };
const Clock = Date;
Date = class extends Clock { constructor(...args) { super(...(args.length ? args : [2026, 0, 1, 10, 8, 37])); } };
let seed = 7;
const next = () => seed = Math.imul(seed, 1664525) + 1013904223 >>> 0;
Math.random = () => next() / 2 ** 32;
crypto.getRandomValues = list => { for (let i = 0; i < list.length; i++) list[i] = next(); return list; };
"""

# Stessa inquadratura e stesso tratto con cui assets/tool-sheet.js mette il disegno sul foglio.
DRAW = """async name => {
  await Promise.all([400, 500, 600, 700].map(weight => document.fonts.load(`${weight} 40px "Instrument Sans"`)));
  const canvas = document.createElement('canvas'), kit = LabEngine.create(canvas), machine = LabMachines.build(kit, name);
  const {view, notes} = machine, [width, height] = notes ? [684, 420] : [560, 500], size = width * 4, far = 100, at = view.at;
  if (notes) {
    await document.fonts.load('20px "Nothing You Could Do"');
    if (!document.fonts.check('20px "Nothing You Could Do"')) throw new Error('La grafia di Vesper non si carica: serve la connessione');
  }
  canvas.width = size; canvas.height = height * 4;
  kit.seal(); machine.paint(); machine.tick(0, 0);
  kit.render(machine.root, {
    eye: [at[0] + Math.sin(view.turn) * Math.cos(view.tilt) * far, at[1] + Math.sin(view.tilt) * far, at[2] + Math.cos(view.turn) * Math.cos(view.tilt) * far],
    at, fov: 2 * Math.atan(view.span * height / width / 2 / far), reach: 6.5
  }, {ink: notes ? [.17, .25, .39, 1] : [.13, .14, .16, 1], width: size * .0024, hand: notes ? size * .006 : 0, target: {buffer: null, width: size, height: height * 4}});
  const sheet = Object.assign(document.createElement('canvas'), {width, height}), g = sheet.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(canvas, 0, 0, width, height);
  if (notes) {
    g.setTransform(1.125, 0, 0, 1.125, ...notes.at);
    g.fillStyle = g.strokeStyle = '#b3301c'; g.lineWidth = 1.3; g.font = '20px "Nothing You Could Do"';
    g.stroke(new Path2D(notes.lines));
    notes.words.forEach(([text, x, y, align = 'left', angle = 0]) => { g.save(); g.translate(x, y); g.rotate(angle); g.textAlign = align; g.fillText(text, 0, angle ? 20 : 0); g.restore(); });
  }
  return sheet.toDataURL('image/webp', .8).split(',')[1];
}"""


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("names", nargs="+", metavar="Nome")
    names = parser.parse_args().names
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        page = browser.new_page()
        page.add_init_script(SETUP)
        for name in names:
            page.goto((ROOT / "index.html").as_uri())
            for script in ("engine.js", "machines.js"):
                page.add_script_tag(path=FOLDER / script)
            target = FOLDER / f"{name}.webp"
            target.write_bytes(base64.b64decode(page.evaluate(DRAW, name)))
            print(f"{target.relative_to(ROOT)}: {target.stat().st_size // 1024} KB")
        browser.close()


if __name__ == "__main__":
    main()
