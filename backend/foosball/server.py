"""Biliardino-inator encrypted league store. Run behind an HTTPS reverse proxy."""
import base64
import hashlib
import hmac
import json
import os
import re
import sqlite3
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[2]
DB = os.environ.get("FOOSBALL_DB", "foosball.sqlite3")
ORIGINS = set(filter(None, os.environ.get("FOOSBALL_ORIGINS", "").split(",")))
MAX_BODY = 1024 * 1024
ROUTE = re.compile(r"/api/foosball/v1/leagues/([0-9a-f]{64})")
TOKEN = re.compile(r"[0-9a-f]{64}")

def connect():
    db = sqlite3.connect(DB, timeout=10)
    db.execute("CREATE TABLE IF NOT EXISTS leagues (id TEXT PRIMARY KEY, writer TEXT NOT NULL, revision INTEGER NOT NULL, iv TEXT NOT NULL, ciphertext TEXT NOT NULL)")
    return db

def writer_hash(token):
    return hashlib.sha256(bytes.fromhex(token)).hexdigest()

def validate(body):
    if not isinstance(body, dict) or set(body) != {"revision", "iv", "ciphertext"}:
        raise ValueError()
    if type(body["revision"]) is not int or not 0 <= body["revision"] < 2**53-1:
        raise ValueError()
    if not isinstance(body["iv"], str) or not isinstance(body["ciphertext"], str):
        raise ValueError()
    if len(base64.b64decode(body["iv"], validate=True)) != 12:
        raise ValueError()
    if len(base64.b64decode(body["ciphertext"], validate=True)) < 16:
        raise ValueError()
    return body

class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        # Do not log league identifiers, URL paths, headers or payloads.
        pass

    def send(self, code, body, mime="application/json"):
        data = json.dumps(body).encode() if mime == "application/json" else body
        self.send_response(code)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Vary", "Origin")
        self.send_header("Content-Security-Policy", "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")
        origin = self.headers.get("Origin")
        if origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Methods", "GET, PUT, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.end_headers()
        self.wfile.write(data)

    def route(self):
        return ROUTE.fullmatch(urlsplit(self.path).path)

    def do_OPTIONS(self):
        self.send(200, {}) if self.route() else self.send(404, {})

    def do_GET(self):
        if urlsplit(self.path).path in ("/", "/Biliardino-inator.html"):
            return self.send(200, (ROOT / "Biliardino-inator.html").read_bytes(), "text/html; charset=utf-8")
        match = self.route()
        if not match:
            return self.send(404, {"error": "Not found"})
        with connect() as db:
            row = db.execute("SELECT revision, iv, ciphertext FROM leagues WHERE id = ?", (match[1],)).fetchone()
        if not row:
            return self.send(404, {"error": "Not found"})
        self.send(200, dict(zip(("revision", "iv", "ciphertext"), row)))

    def do_PUT(self):
        match = self.route()
        if not match:
            return self.send(404, {})
        token = self.headers.get("Authorization", "").removeprefix("Bearer ")
        if not TOKEN.fullmatch(token):
            return self.send(401, {"error": "Invalid write credential"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if not 0 < n <= MAX_BODY:
                return self.send(413, {"error": "Payload too large"})
            body = validate(json.loads(self.rfile.read(n)))
        except (ValueError, TypeError, UnicodeError):
            return self.send(400, {"error": "Invalid encrypted payload"})
        digest = writer_hash(token)
        with connect() as db:
            db.execute("BEGIN IMMEDIATE")
            row = db.execute("SELECT writer, revision FROM leagues WHERE id = ?", (match[1],)).fetchone()
            expected = body["revision"]
            if row:
                if not hmac.compare_digest(row[0], digest):
                    return self.send(403, {"error": "Read only"})
                if expected != row[1]:
                    return self.send(409, {"error": "Revision conflict"})
                db.execute("UPDATE leagues SET revision=?, iv=?, ciphertext=? WHERE id=?", (expected+1, body["iv"], body["ciphertext"], match[1]))
            else:
                if expected != 0:
                    return self.send(409, {"error": "Revision conflict"})
                db.execute("INSERT INTO leagues VALUES (?,?,?,?,?)", (match[1], digest, 1, body["iv"], body["ciphertext"]))
            db.commit()
        self.send(200, {"revision": expected+1})

if __name__ == "__main__":
    with connect():
        pass
    ThreadingHTTPServer((os.environ.get("FOOSBALL_BIND", "127.0.0.1"), int(os.environ.get("PORT", "8080"))), Handler).serve_forever()
