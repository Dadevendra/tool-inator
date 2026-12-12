#!/usr/bin/env python3
"""Generate missing local tool cards in the staged GitHub Pages site."""
from __future__ import annotations

import html
import re
from pathlib import Path

CARD_RE = re.compile(r'<a\b(?=[^>]*\bclass=["\'][^"\']*\btool-card\b)([^>]*)>(.*?)</a\s*>', re.I | re.S)
HREF_RE = re.compile(r'\bhref=["\']([^"\']+)["\']', re.I)
TITLE_RE = re.compile(r'<title[^>]*>(.*?)</title\s*>', re.I | re.S)
DESCRIPTION_RE = re.compile(r'<meta\s+name=["\']description["\']\s+content=["\'](.*?)["\']', re.I | re.S)
# Match the id attribute regardless of its position among the span attributes.
COUNT_RE = re.compile(r'(<span\b(?=[^>]*\bid\s*=\s*["\']toolCount["\'])[^>]*>).*?(</span\s*>)', re.I | re.S)


def _metadata(path: Path) -> tuple[str, str]:
    source = path.read_text(encoding="utf-8")
    title_match = TITLE_RE.search(source)
    description_match = DESCRIPTION_RE.search(source)
    title = html.unescape(re.sub(r"\s+", " ", title_match.group(1)).strip()) if title_match else path.stem
    description = html.unescape(description_match.group(1)).strip() if description_match else f"Apri {title} nel browser."
    description = re.sub(r"\s+", " ", description)
    return title, description


def _card(filename: str, title: str, description: str) -> str:
    safe_file = html.escape(filename, quote=True)
    safe_title = html.escape(title)
    safe_description = html.escape(description)
    return f'''        <a class="tool-card" data-tool href="./{safe_file}">
          <div class="card-top"><span class="tool-icon" aria-hidden="true">◇</span><span class="online">ONLINE</span></div>
          <div class="category">Strumento · Browser</div>
          <h3>{safe_title}</h3>
          <p class="description">{safe_description}</p>
          <div class="features"><span>HTML autonomo</span><span>Pronto all'uso</span></div>
          <div class="card-action"><span>Attiva l'invenzione</span><span aria-hidden="true">↗</span></div>
        </a>'''


def generate_catalog(site_root: Path) -> int:
    index_path = site_root / "index.html"
    if not index_path.is_file():
        raise FileNotFoundError(f"Homepage non trovata: {index_path}")
    source = index_path.read_text(encoding="utf-8")

    # Request-inator is an intake channel, not a catalog tool.
    tools = {
        path.name: _metadata(path)
        for path in site_root.glob("*-inator.html")
        if path.is_file() and path.name != "Request-inator.html"
    }
    if not tools:
        raise ValueError("Nessun file *-inator.html trovato nella root del sito.")
    if "Spelling-inator.html" not in tools:
        raise ValueError("Spelling-inator.html deve essere presente ed essere il primo strumento.")

    matches = list(CARD_RE.finditer(source))
    if not matches:
        raise ValueError("Nessuna scheda .tool-card trovata nella homepage.")

    existing: set[str] = set()
    retained: list[str] = []
    external: list[str] = []
    for match in matches:
        attrs, body = match.group(1), match.group(2)
        href_match = HREF_RE.search(attrs)
        href = href_match.group(1) if href_match else ""
        local_name = href.removeprefix("./")
        is_local_tool = bool(re.fullmatch(r"[^/]+-inator\.html", local_name))
        if is_local_tool:
            if local_name not in tools:
                continue
            existing.add(local_name)
            retained.append(match.group(0))
        else:
            external.append(match.group(0))

    # Keep authored cards and their descriptions. Discover only newly added files.
    missing = sorted(set(tools) - existing - {"Spelling-inator.html"})
    generated = [_card(name, *tools[name]) for name in missing]

    # Spelling-inator is always first. All local tools precede external destinations.
    spelling_cards = [card for card in retained if 'href="./Spelling-inator.html"' in card]
    if not spelling_cards:
        spelling_cards = [_card("Spelling-inator.html", *tools["Spelling-inator.html"])]
        existing.add("Spelling-inator.html")
        retained = [card for card in retained if 'href="./Spelling-inator.html"' not in card]
    local_cards = [card for card in retained if 'href="./Spelling-inator.html"' not in card]
    ordered_cards = spelling_cards[:1] + local_cards + generated + external

    first = matches[0].start()
    last = matches[-1].end()
    # The catalog is a contiguous list of cards in the grid.
    replacement = "\n" + "\n".join(ordered_cards) + "\n      "
    source = source[:first] + replacement + source[last:]

    count = len(ordered_cards)
    source, substitutions = COUNT_RE.subn(lambda m: m.group(1) + str(count).zfill(2) + m.group(2), source, count=1)
    if substitutions != 1:
        raise ValueError("Elemento #toolCount non trovato nella homepage.")
    index_path.write_text(source, encoding="utf-8")
    return count


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site_root", type=Path)
    args = parser.parse_args()
    print(f"Catalogo generato: {generate_catalog(args.site_root)} strumenti")
