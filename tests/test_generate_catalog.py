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


if __name__ == "__main__":
    unittest.main()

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
