import json
import tempfile
import unittest
from pathlib import Path
import importlib.util

SCRIPT = Path(__file__).resolve().parents[1] / "tools/generate_catalog.py"
SPEC = importlib.util.spec_from_file_location("generate_catalog", SCRIPT)
catalog = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(catalog)
generate_catalog = catalog.generate_catalog


class GenerateCatalogTests(unittest.TestCase):
    def make_tool(self, root: Path, name: str) -> None:
        (root / f"{name}.html").write_text(
            f'<html><head><title>{name}</title>'
            f'<meta name="description" content="Descrizione di {name}.">'
            '</head></html>',
            encoding="utf-8",
        )

    def test_discovers_new_tools_and_keeps_order(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for name in ("Spelling-inator", "Subnet-inator", "Diff-inator", "Passw-inator", "Request-inator"):
                self.make_tool(root, name)
            (root / "index.html").write_text(
                '<div class="grid">'
                '<a class="tool-card" data-tool href="./Spelling-inator.html">'
                '<h3>Spelling-inator</h3></a>'
                '<a class="tool-card" href="https://github.com/example/tool">'
                '<h3>External</h3></a>'
                '</div><span id="toolCount">02</span>',
                encoding="utf-8",
            )

            count = generate_catalog(root)
            result = (root / "index.html").read_text(encoding="utf-8")

            self.assertEqual(count, 5)
            self.assertEqual(result.count('class="tool-card"'), 5)
            self.assertNotIn('href="./Request-inator.html"', result)
            self.assertLess(result.index('href="./Spelling-inator.html"'), result.index('href="./Diff-inator.html"'))
            self.assertLess(result.index('href="./Passw-inator.html"'), result.index('https://github.com/example/tool'))
            self.assertLess(result.index('href="./Subnet-inator.html"'), result.index('https://github.com/example/tool'))
            self.assertIn('<span id="toolCount">05</span>', result)
            self.assertIn("Descrizione di Diff-inator.", result)

    def test_uses_card_data_declared_by_tool(self) -> None:
        icon = '<svg viewBox="0 0 52 52"><path class="acc" d="M1 1h9"/></svg>'
        template = ('<template id="tool-card" data-categories="Immagini · Prova &amp; test" '
                    f'data-features="Uno · &lt;/script&gt;" data-use="Esempio">{icon}</template>')
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for name in ("Spelling-inator", "Plain-inator", "Card-inator"):
                self.make_tool(root, name)
            page = root / "Card-inator.html"
            page.write_text(page.read_text(encoding="utf-8").replace("</head>", template + "</head>"), encoding="utf-8")
            (root / "index.html").write_text(
                '<div id="chips" role="group"><button data-cat="Tutti">Tutti</button></div>'
                '<article class="card tool-card"><a data-tool href="./Spelling-inator.html"></a></article>'
                '<span id="toolCount">01</span><script>var TOOLS={"spelling": {}};</script>', encoding="utf-8")
            generate_catalog(root)
            result = (root / "index.html").read_text(encoding="utf-8")
            cards = {match.group(3).split('href="./')[1].split('"')[0]: match.group(0)
                     for match in catalog.CARD_RE.finditer(result)}
            card, plain = cards["Card-inator.html"], cards["Plain-inator.html"]
            self.assertIn(f'<span class="icon" aria-hidden="true">{icon}</span>', card)
            self.assertIn('data-cat="Immagini"', card)
            self.assertIn("Immagini · Prova &amp; test", card)
            self.assertIn('Card<span class="dash">-</span>inator', card)
            self.assertIn('data-sheet="card"', card)
            self.assertNotIn('class="icon"', plain)
            self.assertNotIn("data-sheet", plain)
            self.assertEqual(result.count('class="chip" data-cat="Immagini"'), 1)
            script = result.split("var TOOLS=")[1].split(";</script>")[0]
            sheet = json.loads(script)["card"]
            self.assertEqual(sheet["feats"], "Uno · </script>")
            self.assertEqual(sheet["cats"], ["Immagini", "Prova & test"])
            self.assertEqual(sheet["uso"], "Esempio")

            # A second run keeps the page unchanged.
            generate_catalog(root)
            self.assertEqual((root / "index.html").read_text(encoding="utf-8"), result)

    def test_removes_cards_for_deleted_tools(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            self.make_tool(root, "Spelling-inator")
            (root / "index.html").write_text(
                '<div class="grid">'
                '<a class="tool-card" data-tool href="./Spelling-inator.html">Spelling</a>'
                '<a class="tool-card" data-tool href="./Removed-inator.html">Removed</a>'
                '</div><span id="toolCount">02</span>',
                encoding="utf-8",
            )

            count = generate_catalog(root)
            result = (root / "index.html").read_text(encoding="utf-8")

            self.assertEqual(count, 1)
            self.assertNotIn("Removed-inator", result)
            self.assertIn('<span id="toolCount">01</span>', result)

    def test_requires_spelling_inator(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            self.make_tool(root, "Subnet-inator")
            (root / "index.html").write_text(
                '<div class="grid"><a class="tool-card" href="https://example.com">External</a></div>'
                '<span id="toolCount">01</span>',
                encoding="utf-8",
            )
            with self.assertRaisesRegex(ValueError, "Spelling-inator"):
                generate_catalog(root)


    def test_request_inator_is_not_catalogued_even_when_new(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            self.make_tool(root, "Spelling-inator")
            self.make_tool(root, "Request-inator")
            (root / "index.html").write_text(
                '<div class="grid">'
                '<a class="tool-card" href="./Spelling-inator.html">Spelling</a>'
                '</div><section id="requests"><div data-request-form></div></section>'
                '<span id="toolCount">01</span>',
                encoding="utf-8",
            )

            count = generate_catalog(root)
            result = (root / "index.html").read_text(encoding="utf-8")

            self.assertEqual(count, 1)
            self.assertEqual(result.count('class="tool-card"'), 1)
            self.assertIn('id="requests"', result)
            self.assertNotIn('href="./Request-inator.html"', result)


    def test_article_cards_keep_vesper_section_and_insert_locally(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            for name in ("Spelling-inator", "Crono-inator", "Nuovo-inator", "Request-inator"):
                self.make_tool(root, name)
            (root / "index.html").write_text(
                '<div class="specs">'
                '<div class="spec"><b data-count="9">09<i>.</i></b><span>Strumenti nel laboratorio</span></div>'
                '<div class="spec"><b data-count="9">09<i>.</i></b><span>In prestito dal Dott. Vesper</span></div>'
                '</div>'
                '<span id="toolCount">Strumenti pronti all\'uso</span>'
                '<div class="grid" id="grid">'
                '<article class="card tool-card" tabindex="-1">'
                '<a class="card-link" data-tool href="./Crono-inator.html"></a><h3>Crono-inator</h3></article>'
                '<article class="card tool-card" tabindex="-1">'
                '<a class="card-link" data-tool href="./Spelling-inator.html"></a><h3>Spelling-inator</h3></article>'
                '<article class="card tool-card" tabindex="-1">'
                '<a class="card-link" data-tool href="./Removed-inator.html"></a><h3>Removed-inator</h3></article>'
                '</div>'
                '<section id="esterni"><div class="vesper-panel"><h2>Il laboratorio del Dott. Vesper</h2>'
                '<img src="./assets/vesper-foto-archivio.jpg">'
                '<div class="ext-grid" id="extGrid">'
                '<article class="ext tool-card" tabindex="-1">'
                '<a class="card-link" href="https://example.com/Planim-inator/"></a><h3>Planim-inator</h3></article>'
                '</div><p>p.s. non toccate il pulsante rosso</p></div></section>',
                encoding="utf-8",
            )

            count = generate_catalog(root)
            result = (root / "index.html").read_text(encoding="utf-8")

            self.assertEqual(count, 4)
            # Spelling moved first, new tool generated in the local grid.
            self.assertLess(result.index('href="./Spelling-inator.html"'), result.index('href="./Crono-inator.html"'))
            self.assertLess(result.index('href="./Nuovo-inator.html"'), result.index('id="esterni"'))
            self.assertIn('<article class="card tool-card"', result)
            self.assertIn("Descrizione di Nuovo-inator.", result)
            self.assertNotIn("Removed-inator", result)
            self.assertNotIn('href="./Request-inator.html"', result)
            # The whole Vesper section survives untouched.
            self.assertIn("Il laboratorio del Dott. Vesper", result)
            self.assertIn("vesper-foto-archivio.jpg", result)
            self.assertIn("pulsante rosso", result)
            self.assertLess(result.index('id="esterni"'), result.index("Planim-inator"))
            # Counters: total in #toolCount, local/external in the spec strip.
            self.assertIn('<span id="toolCount">4 strumenti pronti all\'uso</span>', result)
            self.assertIn('<b data-count="3">03<i>.</i></b><span>Strumenti nel laboratorio</span>', result)
            self.assertIn('<b data-count="1">01<i>.</i></b><span>In prestito dal Dott. Vesper</span>', result)


if __name__ == "__main__":
    unittest.main()
