"""Offline artifact tests using temporary Git repositories and synthetic inputs."""

import hashlib
import importlib.util
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile


SCRIPT = Path(__file__).resolve().parents[1] / "tools/build_release.py"
SPEC = importlib.util.spec_from_file_location("build_release", SCRIPT)
release = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(release)


class ReleaseTests(unittest.TestCase):
    def setUp(self):
        self.temporary = tempfile.TemporaryDirectory(prefix="release-tests-")
        self.addCleanup(self.temporary.cleanup)
        self.directory = Path(self.temporary.name)
        self.repo = self.directory / "repo"
        self.repo.mkdir()
        self.git("init", "--quiet")
        self.git("config", "user.name", "Release tests")
        self.git("config", "user.email", "release-tests@example.invalid")
        self.manifest = {
            "schema_version": 1,
            "package_name": "tool-inator",
            "files": ["index.html"],
            "tool_pattern": "*-inator.html",
            "asset_directories": ["assets"],
            "optional_files": ["LICENSE"],
        }
        self.write("releases/manifest.json", json.dumps(self.manifest))
        self.write("index.html", '<!doctype html><a href="./Test%20Date-inator.html">Apri</a>')
        self.calculator = '<!doctype html><meta charset="utf-8"><p>Durata: un’ora</p>'
        self.write("Test Date-inator.html", self.calculator)
        self.write("not-packaged.txt", "synthetic private data excluded from the package")
        self.notes("1.2.3")
        self.commit = self.save()

    def git(self, *args, input_data=None):
        environment = dict(os.environ)
        environment.update(GIT_AUTHOR_DATE="2026-01-02T03:04:06Z", GIT_COMMITTER_DATE="2026-01-02T03:04:06Z")
        return subprocess.run(
            ["git", "-C", str(self.repo), *args], input=input_data,
            capture_output=True, check=True, env=environment,
        ).stdout

    def write(self, name, content):
        path = self.repo / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8")

    def notes(self, version):
        self.write(f"releases/notes/{version}.md", f"# Tool-inator v{version}\n\nSynthetic test notes.\n")

    def save(self):
        self.git("add", "--all")
        self.git("commit", "--quiet", "-m", "test fixture")
        return self.git("rev-parse", "HEAD").decode().strip()

    def build(self, version="1.2.3", output="dist"):
        return release.build_release(self.repo, version, self.commit, self.directory / output)

    def replace_checksum(self, package, name):
        lines = (package / "SHA256SUMS").read_text(encoding="utf-8").splitlines()
        digest = hashlib.sha256((package / name).read_bytes()).hexdigest()
        lines = [f"{digest}  {name}" if line.endswith("  " + name) else line for line in lines]
        (package / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="utf-8")

    def test_only_committed_allowlisted_content_is_packaged(self):
        self.write("Test Date-inator.html", "uncommitted edit")
        self.write(".env", "SYNTHETIC_TEST_VALUE=not-a-secret")
        package = self.build()
        metadata = release.verify_release(package)
        self.assertEqual(metadata["commit"], self.commit)
        with zipfile.ZipFile(package / "tool-inator-v1.2.3.zip") as archive:
            prefix = "tool-inator-v1.2.3/"
            self.assertEqual(archive.read(prefix + "Test Date-inator.html").decode(), self.calculator)
            self.assertEqual(set(archive.namelist()), {
                prefix + name for name in ["index.html", "Test Date-inator.html", "README.txt", "RELEASE_NOTES.md", "release.json"]
            })

    def test_build_is_byte_reproducible(self):
        first, second = self.build(output="first"), self.build(output="second")
        for name in ["tool-inator-v1.2.3.zip", "release.json", "RELEASE_NOTES.md", "SHA256SUMS"]:
            self.assertEqual((first / name).read_bytes(), (second / name).read_bytes())

    def test_new_tools_are_discovered_without_manifest_changes(self):
        before = (self.repo / "releases/manifest.json").read_bytes()
        self.write("New-inator.html", '<a href="index.html">Home</a>')
        self.write("Another-inator.html", "<p>Another tool</p>")
        self.write("docs/Example-inator.html", "not a published tool")
        self.write("preview.html", "not a published tool")
        self.commit = self.save()
        metadata = release.verify_release(self.build())
        paths = {entry["path"] for entry in metadata["files"]}
        self.assertTrue({"New-inator.html", "Another-inator.html"}.issubset(paths))
        self.assertFalse({"docs/Example-inator.html", "preview.html"} & paths)
        self.assertEqual((self.repo / "releases/manifest.json").read_bytes(), before)

    def test_uncommitted_new_tools_and_assets_are_excluded(self):
        self.write("Uncommitted-inator.html", "not committed")
        self.write("assets/uncommitted.js", "not committed")
        _, files = release.collect_files(self.repo, self.commit)
        self.assertNotIn("Uncommitted-inator.html", files)
        self.assertNotIn("assets/uncommitted.js", files)

    def test_public_assets_are_discovered_recursively_from_the_commit(self):
        self.write("Test Date-inator.html", '<link href="assets/theme.css" rel="stylesheet"><script src="assets/js/app.js"></script>')
        self.write("assets/theme.css", "body { color: black; }")
        self.write("assets/js/app.js", "console.log('synthetic');")
        self.write("assets/images/icon.svg", '<svg xmlns="http://www.w3.org/2000/svg"/>')
        self.commit = self.save()
        self.write("assets/theme.css", "uncommitted edit")
        _, files = release.collect_files(self.repo, self.commit)
        self.assertEqual(files["assets/theme.css"], b"body { color: black; }")
        self.assertIn("assets/js/app.js", files)
        self.assertIn("assets/images/icon.svg", files)
        release.verify_release(self.build())

    def test_deleted_tools_disappear_when_navigation_is_updated(self):
        (self.repo / "Test Date-inator.html").unlink()
        self.write("index.html", "<p>No tools published</p>")
        self.commit = self.save()
        _, files = release.collect_files(self.repo, self.commit)
        self.assertEqual(set(files), {"index.html"})

    def test_missing_public_asset_is_rejected(self):
        self.write("Test Date-inator.html", '<script src="assets/missing.js"></script>')
        self.commit = self.save()
        with self.assertRaisesRegex(release.ReleaseError, "non incluso"):
            self.build()

    def test_invalid_discovery_configuration_is_rejected(self):
        for change in [
            {"tool_pattern": None}, {"tool_pattern": ""},
            {"tool_pattern": "../*-inator.html"}, {"tool_pattern": "a\\b"},
            {"asset_directories": "assets"}, {"asset_directories": ["../private"]},
            {"asset_directories": [".github"]},
        ]:
            with self.subTest(change=change):
                self.write("releases/manifest.json", json.dumps(dict(self.manifest, **change)))
                self.commit = self.save()
                with self.assertRaises(release.ReleaseError): self.build()

    def test_hidden_files_in_public_assets_are_rejected(self):
        self.write("assets/.env", "SYNTHETIC_TEST_VALUE=not-a-secret")
        self.commit = self.save()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_symlinked_public_asset_is_rejected(self):
        blob = self.git("hash-object", "-w", "--stdin", input_data=b"../not-packaged.txt").decode().strip()
        self.git("update-index", "--add", "--cacheinfo", f"120000,{blob},assets/link.txt")
        self.git("commit", "--quiet", "-m", "asset symlink fixture")
        self.commit = self.git("rev-parse", "HEAD").decode().strip()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_asset_directory_cannot_be_a_symlink(self):
        blob = self.git("hash-object", "-w", "--stdin", input_data=b"docs").decode().strip()
        self.git("update-index", "--add", "--cacheinfo", f"120000,{blob},assets")
        self.git("commit", "--quiet", "-m", "directory symlink fixture")
        self.commit = self.git("rev-parse", "HEAD").decode().strip()
        with self.assertRaisesRegex(release.ReleaseError, "directory degli asset"):
            self.build()

    def test_nonconforming_homepage_tool_is_rejected(self):
        self.write("index.html", '<a href="Other.html">Other</a>')
        self.write("Other.html", "<p>Not selected by the naming convention</p>")
        self.commit = self.save()
        with self.assertRaisesRegex(release.ReleaseError, "non incluso"):
            self.build()

    def test_prerelease_and_build_metadata_are_supported(self):
        version = "1.2.3-rc.1+build.7"
        self.notes(version); self.commit = self.save()
        self.assertEqual(release.verify_release(self.build(version))["version"], version)

    def test_invalid_versions_are_rejected(self):
        for version in ["../1", "v1.2.3", "1.02.3", "1.2.3-01", "1.2", "1.2.3/", "1.2.3;exit", None]:
            with self.subTest(version=version), self.assertRaises(release.ReleaseError):
                self.build(version)

    def test_a_full_commit_sha_is_required(self):
        for commit in ["HEAD", "main", "abc123", self.commit[:8]]:
            with self.subTest(commit=commit), self.assertRaises(release.ReleaseError):
                release.build_release(self.repo, "1.2.3", commit, self.directory / "dist")

    def test_missing_release_notes_are_rejected(self):
        (self.repo / "releases/notes/1.2.3.md").unlink(); self.commit = self.save()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_unfilled_notes_are_rejected(self):
        self.write("releases/notes/1.2.3.md", "# Tool-inator v1.2.3\n\n{{CHANGES}}\n")
        self.commit = self.save()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_notes_must_match_the_version(self):
        self.write("releases/notes/1.2.3.md", "# Tool-inator v9.9.9\n")
        self.commit = self.save()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_missing_required_files_are_rejected(self):
        (self.repo / "Test Date-inator.html").unlink(); self.commit = self.save()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_broken_local_html_links_are_rejected(self):
        self.write("index.html", '<a href="./missing.html">Missing</a>')
        self.commit = self.save()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_relative_directory_links_resolve_to_index(self):
        self.write("index.html", '<a href="./">Home</a>')
        self.commit = self.save()
        release.verify_release(self.build())

    def test_manifest_paths_are_confined_unique_and_not_reserved(self):
        for path in ["../escape", "/absolute", "./index.html", "a\\b", "release.json", "index.html"]:
            with self.subTest(path=path):
                manifest = dict(self.manifest, files=["index.html", path])
                self.write("releases/manifest.json", json.dumps(manifest)); self.commit = self.save()
                with self.assertRaises(release.ReleaseError): self.build()

    def test_malformed_manifest_has_a_clear_error(self):
        self.write("releases/manifest.json", "[]"); self.commit = self.save()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_optional_license_is_included_only_when_present(self):
        self.write("LICENSE", "Synthetic test-only license fixture."); self.commit = self.save()
        metadata = release.verify_release(self.build())
        self.assertIn("LICENSE", [entry["path"] for entry in metadata["files"]])

    def test_symlinks_are_not_packaged(self):
        blob = self.git("hash-object", "-w", "--stdin", input_data=b"index.html").decode().strip()
        self.git("update-index", "--cacheinfo", f"120000,{blob},Test Date-inator.html")
        self.git("commit", "--quiet", "-m", "symlink fixture")
        self.commit = self.git("rev-parse", "HEAD").decode().strip()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_a_version_tag_cannot_point_to_a_different_commit(self):
        self.git("tag", "v1.2.3", self.commit)
        self.write("not-packaged.txt", "new synthetic fixture"); self.commit = self.save()
        with self.assertRaises(release.ReleaseError): self.build()

    def test_existing_outputs_are_not_overwritten(self):
        package = self.build(); before = (package / "tool-inator-v1.2.3.zip").read_bytes()
        with self.assertRaises(release.ReleaseError): self.build()
        self.assertEqual((package / "tool-inator-v1.2.3.zip").read_bytes(), before)

    def test_checksum_detects_corruption_of_each_asset(self):
        for index, name in enumerate(["tool-inator-v1.2.3.zip", "release.json", "RELEASE_NOTES.md"]):
            with self.subTest(name=name):
                package = self.build(output=f"corrupt-{index}")
                with (package / name).open("ab") as asset: asset.write(b"corrupt")
                with self.assertRaises(release.ReleaseError): release.verify_release(package)

    def test_checksum_inventory_cannot_omit_an_asset(self):
        package = self.build()
        lines = (package / "SHA256SUMS").read_text().splitlines()
        (package / "SHA256SUMS").write_text("\n".join(line for line in lines if not line.endswith("  RELEASE_NOTES.md")) + "\n")
        with self.assertRaises(release.ReleaseError): release.verify_release(package)

    def test_unexpected_archive_entries_are_rejected_even_with_updated_checksum(self):
        package = self.build()
        with zipfile.ZipFile(package / "tool-inator-v1.2.3.zip", "a") as archive:
            archive.writestr("tool-inator-v1.2.3/unexpected.txt", "unexpected")
        self.replace_checksum(package, "tool-inator-v1.2.3.zip")
        with self.assertRaises(release.ReleaseError): release.verify_release(package)

    def test_internal_and_external_metadata_must_match(self):
        package = self.build()
        metadata = json.loads((package / "release.json").read_bytes())
        metadata["source_date"] = "2026-01-01T00:00:00Z"
        (package / "release.json").write_text(json.dumps(metadata), encoding="utf-8")
        self.replace_checksum(package, "release.json")
        with self.assertRaises(release.ReleaseError): release.verify_release(package)

    def test_cli_build_verify_and_error_status(self):
        command = [sys.executable, str(SCRIPT)]
        built = subprocess.run(command + ["build", "--repo", str(self.repo), "--version", "1.2.3", "--commit", self.commit, "--output-dir", str(self.directory / "cli")], capture_output=True, text=True)
        self.assertEqual(built.returncode, 0, built.stderr)
        verified = subprocess.run(command + ["verify", built.stdout.strip()], capture_output=True, text=True)
        self.assertEqual(verified.returncode, 0, verified.stderr)
        self.assertIn(self.commit, verified.stdout)
        invalid = subprocess.run(command + ["build", "--version", "../bad", "--commit", self.commit], capture_output=True, text=True)
        self.assertEqual(invalid.returncode, 2)
        self.assertIn("Errore release", invalid.stderr)

    def test_check_validates_real_distribution_without_version_notes(self):
        (self.repo / "releases/notes/1.2.3.md").unlink()
        self.commit = self.save()
        command = [sys.executable, str(SCRIPT), "check", "--repo", str(self.repo), "--commit", self.commit]
        checked = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(checked.returncode, 0, checked.stderr)
        self.assertIn("Test Date-inator.html", checked.stdout)
        self.write("index.html", '<a href="missing.html">Broken</a>')
        self.commit = self.save()
        command[-1] = self.commit
        broken = subprocess.run(command, capture_output=True, text=True)
        self.assertEqual(broken.returncode, 2)
        self.assertIn("missing.html", broken.stderr)


if __name__ == "__main__":
    unittest.main()
