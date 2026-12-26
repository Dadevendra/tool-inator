/* Ciò che le prove di Cert-inator hanno in comune: una cartella temporanea, OpenSSL e una CA al volo. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
require('../assets/cert-inator/motore.js');
const { io, keys, x509, pki } = CERT;

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cert-inator-')), at = name => path.join(dir, name);
test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
const put = (name, data) => { fs.writeFileSync(at(name), data); return at(name); };
const run = (cmd, args, input) => { const r = spawnSync(cmd, args, { cwd: dir, input, encoding: 'utf8' }); return { ok: r.status === 0, out: r.stdout + r.stderr }; };
const openssl = (line, input) => { const r = run('openssl', line.split(' '), input); assert.ok(r.ok, `openssl ${line}\n${r.out}`); return r.out; };
const read = async (name, password) => io.load(new Uint8Array(fs.readFileSync(at(name))), password);
const one = async (name, password) => { const r = await read(name, password); assert.deepEqual(r.errors, [], name); assert.equal(r.items.length, 1, name); return r.items[0].obj; };
const day = 86400000, noon = new Date();
const dn = cn => [['C', 'IT'], ['O', 'Prova, S.p.A.'], ['CN', cn]];
const san = text => x509.parseSanText(text);
const template = id => pki.TEMPLATES.find(t => t.id === id);
async function make(id, name, issuer, extra = {}, type = 'P-256') { const key = await keys.generate(type); return { key, cert: await pki.create({ ...template(id), subject: dn(name), ...extra }, key.spki, issuer, key) }; }
const statuses = (checks, group) => checks.filter(c => c.group === group).map(c => c.status);

const KINDS = { 'RSA-2048': '-algorithm RSA -pkeyopt rsa_keygen_bits:2048', 'P-256': '-algorithm EC -pkeyopt ec_paramgen_curve:P-256', 'P-384': '-algorithm EC -pkeyopt ec_paramgen_curve:P-384', 'P-521': '-algorithm EC -pkeyopt ec_paramgen_curve:P-521', Ed25519: '-algorithm ED25519' };
module.exports = { dir, fs, at, put, run, openssl, read, one, day, noon, dn, san, template, make, statuses, KINDS };
