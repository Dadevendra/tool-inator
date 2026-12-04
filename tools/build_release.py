#!/usr/bin/env python3
"""Build and verify a portable release candidate using committed Git files only."""

from __future__ import annotations

import argparse
from datetime import datetime, timezone
from fnmatch import fnmatchcase
import hashlib
from html.parser import HTMLParser
import io
import json
from pathlib import Path, PurePosixPath
import posixpath
import re
import subprocess
import tempfile
from urllib.parse import unquote, urlsplit
import zipfile


class ReleaseError(ValueError):
    """An invalid release input or inconsistent artifact."""


NUMBER = r"(?:0|[1-9][0-9]*)"
IDENTIFIER = r"(?:0|[1-9][0-9]*|[0-9]*[A-Za-z-][0-9A-Za-z-]*)"
VERSION = re.compile(
    rf"{NUMBER}\.{NUMBER}\.{NUMBER}"
    rf"(?:-{IDENTIFIER}(?:\.{IDENTIFIER})*)?"
    r"(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?"
)
COMMIT = re.compile(r"(?:[0-9a-f]{40}|[0-9a-f]{64})")
RESERVED = {"release.json", "RELEASE_NOTES.md", "README.txt", "SHA256SUMS"}


def _git(repo: Path, *args: str) -> bytes:
    result = subprocess.run(
        ["git", "-C", str(repo), *args], capture_output=True, check=False
    )
    if result.returncode:
        raise ReleaseError(result.stderr.decode("utf-8", errors="replace").strip())
    return result.stdout


def _version(value: str) -> str:
    if not isinstance(value, str) or not VERSION.fullmatch(value) or len(value) > 100:
        raise ReleaseError("Versione non valida: usare SemVer senza prefisso v.")
    return value


def _path(value: str) -> str:
    if not isinstance(value, str) or not value:
        raise ReleaseError("Percorso del manifest non valido.")
    path = PurePosixPath(value)
    if (
        path.is_absolute()
        or str(path) != value
        or ".." in path.parts
        or any(part.startswith(".") for part in path.parts)
        or any(c in value for c in "\\:\r\n\0")
        or value in {".", ".."}
    ):
        raise ReleaseError(f"Percorso non portabile o esterno al pacchetto: {value}")
    return value


def _identity(data: dict) -> tuple[str, str]:
    if not isinstance(data, dict):
        raise ReleaseError("Manifest e metadati devono essere oggetti JSON.")
    if data.get("schema_version") != 1:
        raise ReleaseError("schema_version deve essere 1.")
    name = data.get("package_name", "")
    if not isinstance(name, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,63}", name):
        raise ReleaseError("package_name non valido.")
    return name, _version(data["version"]) if "version" in data else ""


def _json(data: dict) -> bytes:
    return (json.dumps(data, ensure_ascii=False, sort_keys=True, indent=2) + "\n").encode("utf-8")


def _sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


class _Links(HTMLParser):
    def __init__(self) -> None:
        super().__init__()
        self.links: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        self.links.extend(value for key, value in attrs if key in {"href", "src"} and value)


def _check_links(files: dict[str, bytes]) -> None:
    for name, content in files.items():
        if not name.lower().endswith((".html", ".htm")):
            continue
        parser = _Links()
        parser.feed(content.decode("utf-8"))
        for link in parser.links:
            url = urlsplit(link)
            if url.scheme or url.netloc or not url.path:
                continue
            path = unquote(url.path)
            if path.startswith("/") or "\\" in path:
                raise ReleaseError(f"Riferimento HTML non portabile in {name}: {link}")
            target = posixpath.normpath(posixpath.join(posixpath.dirname(name), path))
            if path.endswith("/"):
                target = posixpath.normpath(posixpath.join(target, "index.html"))
            if target not in files:
                raise ReleaseError(f"File HTML collegato ma non incluso: {name} -> {link}")


def collect_files(repo: Path, commit: str) -> tuple[str, dict[str, bytes]]:
    """Discover the distribution from the exact Git tree, never the worktree."""
    if not COMMIT.fullmatch(commit):
        raise ReleaseError("Specificare la SHA completa del commit, non un branch o tag.")
    commit = _git(repo, "rev-parse", "--verify", commit + "^{commit}").decode().strip()
    manifest = json.loads(_git(repo, "show", f"{commit}:releases/manifest.json"))
    package_name, _ = _identity(manifest)
    required = manifest.get("files")
    optional = manifest.get("optional_files", [])
    if not isinstance(required, list) or not required or not isinstance(optional, list):
        raise ReleaseError("Il manifest deve contenere files e optional_files come liste.")
    if "index.html" not in required:
        raise ReleaseError("Il manifest deve includere index.html.")
    selected = [_path(path) for path in required + optional]
    if len(set(selected)) != len(selected) or RESERVED.intersection(selected):
        raise ReleaseError("Percorsi duplicati o riservati nel manifest.")
    pattern = manifest.get("tool_pattern")
    if not isinstance(pattern, str) or not pattern or "/" in pattern:
        raise ReleaseError("tool_pattern deve essere un pattern per i file in radice.")
    _path(pattern)
    directories = manifest.get("asset_directories", [])
    if not isinstance(directories, list):
        raise ReleaseError("asset_directories deve essere una lista di directory pubbliche.")
    directories = [_path(directory) for directory in directories]

    tree = {}
    for entry in _git(repo, "ls-tree", "-r", "-z", "--full-tree", commit).split(b"\0"):
        if entry:
            header, path = entry.split(b"\t", 1)
            mode, kind, _ = header.decode("ascii").split()
            tree[path.decode("utf-8")] = (mode, kind)

    def read(path: str) -> bytes:
        if tree.get(path) not in {("100644", "blob"), ("100755", "blob")}:
            raise ReleaseError(f"File mancante o non regolare nel commit: {path}")
        return _git(repo, "show", f"{commit}:{path}")

    # Match basenames only: fnmatchcase otherwise also matches across '/'.
    discovered = {
        path for path in tree
        if ("/" not in path and fnmatchcase(path, pattern))
        or any(path.startswith(directory + "/") for directory in directories)
    }
    if any(directory in tree for directory in directories):
        raise ReleaseError("Una directory degli asset è un file, un symlink o un submodule.")
    selected = set(required) | {path for path in optional if path in tree} | discovered
    if RESERVED.intersection(selected):
        raise ReleaseError("La selezione include percorsi riservati agli artefatti.")
    files = {_path(path): read(path) for path in sorted(selected)}
    _check_links(files)
    return package_name, files


def build_release(repo: Path, version: str, commit: str, output_dir: Path) -> Path:
    """Package the exact commit; do not read payload or manifest from the worktree."""
    version = _version(version)
    package_name, files = collect_files(repo, commit)
    # Keep metadata tied to the resolved commit, including for annotated tag objects.
    commit = _git(repo, "rev-parse", "--verify", commit + "^{commit}").decode().strip()
    notes = _git(repo, "ls-tree", commit, "--", f"releases/notes/{version}.md")
    if not notes.startswith((b"100644 blob ", b"100755 blob ")):
        raise ReleaseError("Release notes mancanti o non regolari nel commit.")
    notes = _git(repo, "show", f"{commit}:releases/notes/{version}.md")
    notes_text = notes.decode("utf-8")
    if (
        notes_text.splitlines()[0:1] != [f"# Tool-inator v{version}"]
        or re.search(r"\{\{[A-Z_]+\}\}", notes_text)
    ):
        raise ReleaseError("Release notes da completare o intestazione/versione incoerente.")

    tag = subprocess.run(
        ["git", "-C", str(repo), "rev-parse", "--verify", f"refs/tags/v{version}^{{commit}}"],
        capture_output=True, check=False,
    )
    if tag.returncode == 0 and tag.stdout.decode().strip() != commit:
        raise ReleaseError("Il tag della versione esiste già su un commit diverso.")

    epoch = int(_git(repo, "show", "-s", "--format=%ct", commit).decode().strip())
    source_date = datetime.fromtimestamp(epoch, timezone.utc)
    files["RELEASE_NOTES.md"] = notes
    files["README.txt"] = (
        f"Tool-inator v{version}\nCommit sorgente: {commit}\n\n"
        "Estrarre tutta la cartella e aprire index.html nel browser.\n"
        "JavaScript deve essere abilitato. I font esterni hanno caratteri di ripiego.\n"
        "La generazione del pacchetto non equivale a una release approvata.\n"
    ).encode("utf-8")
    metadata = {
        "schema_version": 1,
        "package_name": package_name,
        "version": version,
        "tag": "v" + version,
        "commit": commit,
        "source_date": source_date.isoformat().replace("+00:00", "Z"),
        "files": [
            {"path": name, "size": len(content), "sha256": _sha(content)}
            for name, content in sorted(files.items())
        ],
    }
    metadata_bytes = _json(metadata)
    files["release.json"] = metadata_bytes
    prefix = f"{package_name}-v{version}/"
    buffer = io.BytesIO()
    # ZIP_STORED and fixed metadata keep bytes reproducible across platforms.
    zip_date = source_date.timetuple()[:6] if 1980 <= source_date.year <= 2107 else (1980, 1, 1, 0, 0, 0)
    with zipfile.ZipFile(buffer, "w", compression=zipfile.ZIP_STORED) as archive:
        for name, content in sorted(files.items()):
            info = zipfile.ZipInfo(prefix + name, date_time=zip_date)
            info.create_system = 3
            info.external_attr = 0o100644 << 16
            archive.writestr(info, content)
    artifacts = {
        f"{package_name}-v{version}.zip": buffer.getvalue(),
        "release.json": metadata_bytes,
        "RELEASE_NOTES.md": notes,
    }
    artifacts["SHA256SUMS"] = "".join(
        f"{_sha(content)}  {name}\n" for name, content in sorted(artifacts.items())
    ).encode("utf-8")
    output_dir = Path(output_dir)
    destination = output_dir / ("v" + version)
    if destination.exists():
        raise ReleaseError(f"La destinazione esiste già: {destination}")
    output_dir.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix=".release-", dir=output_dir) as temporary:
        stage = Path(temporary) / "package"
        stage.mkdir()
        for name, content in artifacts.items():
            (stage / name).write_bytes(content)
        stage.rename(destination)
    return destination


def verify_release(directory: Path) -> dict:
    """Verify external checksums and the archive's metadata and payload inventory."""
    directory = Path(directory)
    checksums = {}
    for line in (directory / "SHA256SUMS").read_text(encoding="utf-8").splitlines():
        match = re.fullmatch(r"([0-9a-f]{64})  ([^/\\\r\n]+)", line)
        if not match or match[2] in checksums or match[2] in {".", ".."}:
            raise ReleaseError("SHA256SUMS non valido o duplicato.")
        checksums[match[2]] = match[1]
    for name, expected in checksums.items():
        digest = hashlib.sha256()
        with (directory / name).open("rb") as asset:
            for chunk in iter(lambda: asset.read(65536), b""):
                digest.update(chunk)
        if digest.hexdigest() != expected:
            raise ReleaseError(f"Checksum non valido: {name}")
    metadata_bytes = (directory / "release.json").read_bytes()
    metadata = json.loads(metadata_bytes)
    package_name, version = _identity(metadata)
    if (
        not version
        or not isinstance(metadata.get("commit"), str)
        or not COMMIT.fullmatch(metadata["commit"])
        or metadata.get("tag") != "v" + version
    ):
        raise ReleaseError("Metadati della release incompleti.")
    zip_name = f"{package_name}-v{version}.zip"
    if set(checksums) != {zip_name, "release.json", "RELEASE_NOTES.md"}:
        raise ReleaseError("SHA256SUMS deve coprire ZIP, metadati e release notes.")
    prefix = f"{package_name}-v{version}/"
    entries = metadata.get("files", [])
    if not isinstance(entries, list) or not entries:
        raise ReleaseError("Inventario del pacchetto assente.")
    for entry in entries:
        if (
            not isinstance(entry, dict)
            or not isinstance(entry.get("sha256"), str)
            or not re.fullmatch(r"[0-9a-f]{64}", entry["sha256"])
            or type(entry.get("size")) is not int
            or entry["size"] < 0
            or not isinstance(entry.get("path"), str)
        ):
            raise ReleaseError("Voce dell'inventario non valida.")
    if not {"index.html", "README.txt", "RELEASE_NOTES.md"}.issubset({entry["path"] for entry in entries}):
        raise ReleaseError("Inventario privo di file obbligatori.")
    expected_names = [prefix + _path(entry["path"]) for entry in entries]
    expected_names.append(prefix + "release.json")
    if len(set(expected_names)) != len(expected_names):
        raise ReleaseError("Inventario del pacchetto duplicato.")
    with zipfile.ZipFile(directory / zip_name) as archive:
        if sorted(archive.namelist()) != sorted(expected_names):
            raise ReleaseError("Contenuto ZIP diverso dall'inventario dichiarato.")
        if archive.read(prefix + "release.json") != metadata_bytes:
            raise ReleaseError("Metadati interni ed esterni diversi.")
        for entry in entries:
            digest = hashlib.sha256()
            size = 0
            with archive.open(prefix + entry["path"]) as member:
                for chunk in iter(lambda: member.read(65536), b""):
                    digest.update(chunk)
                    size += len(chunk)
            if size != entry["size"] or digest.hexdigest() != entry["sha256"]:
                raise ReleaseError(f"Contenuto ZIP non valido: {entry['path']}")
        if archive.read(prefix + "RELEASE_NOTES.md") != (directory / "RELEASE_NOTES.md").read_bytes():
            raise ReleaseError("Release notes interne ed esterne diverse.")
    return metadata


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    check = commands.add_parser("check", help="Verifica e mostra i file distribuibili del commit")
    check.add_argument("--commit", required=True)
    check.add_argument("--repo", type=Path, default=Path(__file__).resolve().parents[1])
    build = commands.add_parser("build", help="Prepara un pacchetto da un commit esatto")
    build.add_argument("--version", required=True)
    build.add_argument("--commit", required=True)
    build.add_argument("--repo", type=Path, default=Path(__file__).resolve().parents[1])
    build.add_argument("--output-dir", type=Path, default=Path("dist"))
    verify = commands.add_parser("verify", help="Controlla checksum e inventario del pacchetto")
    verify.add_argument("directory", type=Path)
    args = parser.parse_args(argv)
    try:
        if args.command == "check":
            package_name, files = collect_files(args.repo, args.commit)
            print(f"OK: {package_name} — {args.commit}")
            print("\n".join(files))
        elif args.command == "build":
            directory = build_release(args.repo, args.version, args.commit, args.output_dir)
            verify_release(directory)
            print(directory.resolve())
        else:
            metadata = verify_release(args.directory)
            print(f"OK: v{metadata['version']} — {metadata['commit']}")
    except (ReleaseError, OSError, UnicodeError, json.JSONDecodeError, zipfile.BadZipFile) as error:
        parser.exit(2, f"Errore release: {error}\n")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
