"""Ogni strumento segue lo stile del laboratorio. Le regole e come rispettarle: docs/NUOVO_STRUMENTO.md."""
import html
import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GUIDE = ROOT / "docs/NUOVO_STRUMENTO.md"
CHANNEL = "Request-inator.html"  # canale di segnalazione: stessa grafica, ma niente macchina e niente scheda
INDEX = (ROOT / "index.html").read_text(encoding="utf-8")
MACHINES = set(re.findall(r"(\w+): \w+", re.search(r"const known = \{(.*?)\}", (ROOT / "assets/inator/machines.js").read_text(encoding="utf-8")).group(1)))


def text(pattern: str, source: str) -> str:
    match = re.search(pattern, source, re.S)
    return html.unescape(match.group(1)).strip() if match else ""


def page_problems(stem: str, source: str) -> list[str]:
    """Quello che manca, o che stona, nella pagina di uno strumento."""
    name, problems = stem.removesuffix("-inator"), []

    def need(condition: object, message: str) -> None:
        if not condition:
            problems.append(message)

    need(text(r"<title>(.*?)</title>", source) == stem, "<title> deve essere il nome del file")
    need(text(r"<h1[^>]*>(.*?)</h1>", source) == stem, "<h1> deve essere il nome del file")
    need(text(r'<meta name="description" content="(.*?)"', source), "manca la meta description")
    need('<meta name="color-scheme" content="light dark">' in source, "manca color-scheme light dark")
    shared = [source.find(item) for item in ('<script src="./assets/theme.js"></script>', 'href="./assets/surface.css"', 'href="./assets/tool.css"', "<style>")]
    need(-1 not in shared[:3] and shared[:3] == sorted(shared[:3]) and (shared[3] == -1 or shared[3] > shared[2]), "servono theme.js (senza defer), surface.css e tool.css, in quest'ordine e prima di <style>")
    for script in ("tool-navigation.js", "light.js"):
        need(f'<script src="./assets/{script}" defer></script>' in source, f"manca {script}")
    for part in ('<div class="lamp" aria-hidden="true"></div>', '<main class="wrap">', 'class="lab-home" data-lab-home', '<header class="head">'):
        need(part in source, f"manca {part}")
    need(not re.search(r"@font-face|fonts\.googleapis|prefers-color-scheme", source), "font e temi sono quelli comuni")
    if stem + ".html" != CHANNEL:
        need("--enamel:" in source, "manca --enamel, lo smalto della macchina")
        need(re.search(r'class="[^"]*\bpanel\b', source), "i comandi vanno in un .panel")
        need(f'<div class="mark"><img src="./assets/inator/{name}.webp" alt="" width="560" height="500"></div>' in source, "manca il disegno della macchina nell'intestazione")
    return problems


def sheet_problems(sheet: str) -> list[str]:
    parts = {"<p>": "la spiegazione", "<li>": "l'elenco", '<p class="use">': "la riga di chiusura .use"}
    return [f"nella scheda manca {label}" for part, label in parts.items() if part not in sheet]


def machine_problems(name: str) -> list[str]:
    return [message for missing, message in (
        (name not in MACHINES, f"manca la macchina {name} in assets/inator/machines.js"),
        (not (ROOT / f"assets/inator/{name}.webp").is_file(), f"manca il disegno: python tools/draw_machine.py {name}"),
    ) if missing]


class ToolStyleTests(unittest.TestCase):
    def report(self, name: str, problems: list[str]) -> None:
        with self.subTest(name):
            self.assertFalse(problems, f"\n{name}, vedi docs/NUOVO_STRUMENTO.md:\n- " + "\n- ".join(problems))

    def test_every_tool_follows_the_laboratory(self) -> None:
        for path in sorted(ROOT.glob("*-inator.html")):
            source, problems = path.read_text(encoding="utf-8"), []
            if path.name != CHANNEL:
                written = re.search(rf'<article class="card tool-card"(?:(?!</article>).)*?href="\./{re.escape(path.name)}".*?</article>', INDEX, re.S)
                sheet = written.group(0) if written else text(r'<template id="scheda">(.*?)</template>', source)
                problems = machine_problems(path.stem.removesuffix("-inator")) + sheet_problems(sheet)
            self.report(path.stem, page_problems(path.stem, source) + problems)

    def test_every_note_from_vesper_has_machine_and_sheet(self) -> None:
        notes = re.findall(r'<article class="ext tool-card".*?</article>', INDEX, re.S)
        self.assertTrue(notes)
        for card in notes:
            stem = text(r"<h3>(.*?)</h3>", card)
            name = stem.removesuffix("-inator")
            problems = [] if f'<img src="./assets/inator/{name}.webp" alt="" width="684" height="420"' in card else ["manca lo schizzo nella scheda"]
            self.report(stem, problems + machine_problems(name) + sheet_problems(card))

    def test_the_page_in_the_guide_passes(self) -> None:
        page = re.search(r"```html\n(<!doctype html>.*?)```", GUIDE.read_text(encoding="utf-8"), re.S).group(1).replace("NOME", "Esempio")
        self.report("Pagina della guida", page_problems("Esempio-inator", page) + sheet_problems(text(r'<template id="scheda">(.*?)</template>', page)))
        self.assertIn("manca color-scheme light dark", page_problems("Esempio-inator", page.replace("light dark", "dark")))


if __name__ == "__main__":
    unittest.main()
