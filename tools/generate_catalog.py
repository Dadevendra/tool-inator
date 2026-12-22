#!/usr/bin/env python3
"""Generate missing local tool cards in the staged GitHub Pages site.

Cards may be legacy ``<a class="tool-card">`` links or the current
``<article class="card tool-card">`` / ``<article class="ext tool-card">``
elements with an inner link. Local and external cards live in separate
sections (the external ones inside the Dott. Vesper panel), so this script
only ever edits individual card elements: it never replaces the span
between the first and last card, which would delete everything in between.
"""
from __future__ import annotations

import html
import json
import re
from pathlib import Path

CARD_RE = re.compile(
    r'<(a|article)\b(?=[^>]*\bclass=["\'][^"\']*\btool-card\b)([^>]*)>(.*?)</\1\s*>',
    re.I | re.S,
)
HREF_RE = re.compile(r'\bhref=["\']([^"\']+)["\']', re.I)
TITLE_RE = re.compile(r"<title[^>]*>(.*?)</title\s*>", re.I | re.S)
DESCRIPTION_RE = re.compile(r'<meta\s+name=["\']description["\']\s+content=["\'](.*?)["\']', re.I | re.S)
# Optional card data declared by the tool page: a 52x52 icon plus data-categories,
# data-features and data-use ("·" separates the values shown in lists).
TOOL_CARD_RE = re.compile(
    r'<template\b(?=[^>]*\bid="tool-card")([^>]*)>\s*(<svg\b.*?</svg\s*>)?\s*</template\s*>',
    re.I | re.S,
)
CARD_DATA_RE = re.compile(r'\bdata-(categories|features|use)="([^"]*)"', re.I)
# Homepage anchors for the technical sheets and the category filters.
SHEETS_MARKER = "var TOOLS={"
CHIPS_RE = re.compile(r'(<div id="chips"[^>]*>)(.*?)(</div>)', re.S)
# Match the id attribute regardless of its position among the span attributes.
COUNT_RE = re.compile(
    r'(<span\b(?=[^>]*\bid\s*=\s*["\']toolCount["\'])[^>]*>)(.*?)(</span\s*>)',
    re.I | re.S,
)
# Spec-strip counters, keyed by their visible label.
SPEC_RE = re.compile(
    r'(<b\b[^>]*\bdata-count=["\'])\d+(["\'][^>]*>)\d+(<i>\.</i></b>\s*<span>)([^<]+)(</span>)',
    re.I,
)


def _metadata(path: Path) -> tuple[str, str, dict[str, str]]:
    source = path.read_text(encoding="utf-8")
    title_match = TITLE_RE.search(source)
    description_match = DESCRIPTION_RE.search(source)
    title = html.unescape(re.sub(r"\s+", " ", title_match.group(1)).strip()) if title_match else path.stem
    description = html.unescape(description_match.group(1)).strip() if description_match else f"Apri {title} nel browser."
    description = re.sub(r"\s+", " ", description)
    declared: dict[str, str] = {}
    card_match = TOOL_CARD_RE.search(source)
    if card_match:
        declared = {key.lower(): html.unescape(value).strip() for key, value in CARD_DATA_RE.findall(card_match.group(1))}
        declared["icon"] = card_match.group(2) or ""
    return title, description, declared


def _categories(declared: dict[str, str]) -> list[str]:
    return [item.strip() for item in declared.get("categories", "").split("·") if item.strip()] or ["Strumento", "Browser"]


def _sheet_id(filename: str) -> str:
    return filename.removesuffix("-inator.html").lower()


def _sheet(filename: str, description: str, declared: dict[str, str], exp: int) -> str:
    categories = _categories(declared)
    entry = {
        "id": _sheet_id(filename), "exp": f"EXP-{exp:03d}", "name": filename.removesuffix("-inator.html"),
        "href": f"./{filename}", "cats": categories, "cat": categories[0], "desc": description,
        "feats": declared["features"], "uso": declared.get("use", ""), "external": False,
    }
    # The entry lands inside an inline script: "</" must not close it.
    text = json.dumps(entry, ensure_ascii=False).replace("</", "<\\/")
    return f"{json.dumps(entry['id'])}: {text}, "


def _card(filename: str, title: str, description: str, declared: dict[str, str] | None = None, *,
          article: bool = False, exp: int = 1, sheet: bool = False) -> str:
    declared = declared or {}
    safe_file = html.escape(filename, quote=True)
    safe_title = html.escape(title)
    safe_description = html.escape(description)
    if article:
        categories = _categories(declared)
        search = html.escape(" ".join([title, *categories, description]).lower(), quote=True)
        category = html.escape(categories[0], quote=True)
        heading = re.sub(r"-inator$", '<span class="dash">-</span>inator', safe_title)
        icon = declared.get("icon")
        icon_markup = f'\n          <span class="icon" aria-hidden="true">{icon}</span>' if icon else ""
        sheet_markup = (
            f'\n          <button type="button" class="sheet-btn" data-sheet="{html.escape(_sheet_id(filename), quote=True)}">'
            'Scheda tecnica</button>' if sheet and declared.get("features") else ""
        )
        return f'''        <article class="card tool-card" tabindex="-1" data-cat="{category}" data-search="{search}">
          <a class="card-link" data-tool href="./{safe_file}" aria-label="Apri {safe_title}"></a>
          <span class="tape" aria-hidden="true"></span>
          <div class="card-top"><span class="exp">EXP<i>-</i>{exp:03d}</span><span class="state">Operativo</span></div>
          <div class="card-body"><div><h3>{heading}</h3>
          <span class="cat" style="display:block">{html.escape(" · ".join(categories))}</span></div>{icon_markup}
          <p>{safe_description}</p></div>
          <div class="card-foot"><span class="open">Apri fascicolo <b>→</b></span>{sheet_markup}
          <span class="barcode" aria-hidden="true"></span></div>
        </article>'''
    return f'''        <a class="tool-card" data-tool href="./{safe_file}">
          <div class="card-top"><span class="tool-icon" aria-hidden="true">◇</span><span class="online">ONLINE</span></div>
          <div class="category">Strumento · Browser</div>
          <h3>{safe_title}</h3>
          <p class="description">{safe_description}</p>
          <div class="features"><span>HTML autonomo</span><span>Pronto all'uso</span></div>
          <div class="card-action"><span>Attiva l'invenzione</span><span aria-hidden="true">↗</span></div>
        </a>'''


def _card_href(match: re.Match) -> str:
    # Legacy cards carry href on the card itself; article cards on the inner link.
    href_match = HREF_RE.search(match.group(2)) or HREF_RE.search(match.group(3))
    return href_match.group(1) if href_match else ""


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

    local: list[tuple[re.Match, str]] = []  # retained local cards, in page order
    external_count = 0
    edits: list[tuple[int, int, str]] = []  # (start, end, replacement)
    for match in matches:
        local_name = _card_href(match).removeprefix("./")
        if re.fullmatch(r"[^/]+-inator\.html", local_name):
            if local_name in tools:
                local.append((match, local_name))
            else:
                # Card for a deleted tool: remove only that card.
                edits.append((match.start(), match.end(), ""))
        else:
            external_count += 1

    existing = {name for _, name in local}
    article_style = any(match.group(1).lower() == "article" for match, _ in local) or (
        not local and any(match.group(1).lower() == "article" for match in matches)
    )

    # Keep authored cards and their descriptions. Discover only newly added files.
    missing = sorted(set(tools) - existing - {"Spelling-inator.html"})
    generated = [
        _card(name, *tools[name], article=article_style, exp=len(local) + offset + 1, sheet=SHEETS_MARKER in source)
        for offset, name in enumerate(missing)
    ]

    insertions: dict[int, list[str]] = {}

    def insert(position: int, card: str) -> None:
        insertions.setdefault(position, []).append(card)

    # Spelling-inator is always the first local card.
    spelling = next((match for match, name in local if name == "Spelling-inator.html"), None)
    if spelling is None:
        card = _card("Spelling-inator.html", *tools["Spelling-inator.html"], article=article_style, exp=1)
        anchor = local[0][0].start() if local else matches[0].start()
        insert(anchor, card)
        generated_count = len(generated) + 1
    else:
        generated_count = len(generated)
        if local[0][1] != "Spelling-inator.html":
            edits.append((spelling.start(), spelling.end(), ""))
            insert(local[0][0].start(), spelling.group(0))

    # New local cards go at the end of the local grid, before whatever
    # section follows it (e.g. the Vesper external panel), never inside it.
    if generated:
        if local:
            insert(local[-1][0].end(), "\n" + "\n".join(generated))
        else:
            # Only the generated Spelling card precedes them, same anchor.
            for card in generated:
                insert(matches[0].start(), card)

    for position, cards in insertions.items():
        text = "\n".join(cards)
        if not text.startswith("\n"):
            text += "\n"
        edits.append((position, position, text))

    for start, end, replacement in sorted(edits, key=lambda edit: edit[0], reverse=True):
        source = source[:start] + replacement + source[end:]

    # Technical sheets and category filters for the generated cards.
    for offset, name in enumerate(missing if article_style else []):
        _, description, declared = tools[name]
        if not declared.get("features"):
            continue
        source = source.replace(
            SHEETS_MARKER, SHEETS_MARKER + _sheet(name, description, declared, len(local) + offset + 1), 1)
        category = html.escape(_categories(declared)[0], quote=True)
        chips = CHIPS_RE.search(source)
        if chips and f'data-cat="{category}"' not in chips.group(2):
            chip = f'<button type="button" class="chip" data-cat="{category}" aria-pressed="false">{category}</button>'
            source = source[:chips.end(2)] + chip + source[chips.end(2):]

    local_count = len(local) + generated_count
    count = local_count + external_count

    def count_text(match: re.Match) -> str:
        inner = match.group(2).strip()
        if re.fullmatch(r"\d+", inner):
            text = str(count).zfill(2)
        elif re.match(r"\d+\s", inner):
            text = re.sub(r"^\d+", str(count), inner)
        elif inner:
            text = f"{count} {inner[0].lower()}{inner[1:]}"
        else:
            text = str(count).zfill(2)
        return match.group(1) + text + match.group(3)

    source, substitutions = COUNT_RE.subn(count_text, source, count=1)
    if substitutions != 1:
        raise ValueError("Elemento #toolCount non trovato nella homepage.")

    def spec_text(match: re.Match) -> str:
        label = match.group(4).strip().lower()
        if label.startswith("strumenti nel laboratorio"):
            value = local_count
        elif "vesper" in label:
            value = external_count
        else:
            return match.group(0)
        return f"{match.group(1)}{value}{match.group(2)}{value:02d}{match.group(3)}{match.group(4)}{match.group(5)}"

    source = SPEC_RE.sub(spec_text, source)

    index_path.write_text(source, encoding="utf-8")
    return count


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site_root", type=Path)
    args = parser.parse_args()
    print(f"Catalogo generato: {generate_catalog(args.site_root)} strumenti")
