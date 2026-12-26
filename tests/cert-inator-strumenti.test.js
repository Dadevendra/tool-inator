/* Nomi doppi, modelli per riga, dettagli dei PFX, ASN.1 di qualunque tipo e rapporti: a giudicare è OpenSSL. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { fs, at, put, openssl, read, dn, san, template, make } = require('./cert_aiuti.js');
const { io, keys, x509, pkcs, chain, pki, report } = CERT;

test('nomi alternativi: un nome ripetuto entra una volta sola', async () => {
  const names = san('www.example.it, WWW.example.it, 10.0.0.1, 2001:db8::1, 2001:0db8:0::1, www.example.it, a@example.it'), key = await keys.generate('P-256');
  assert.equal(x509.uniqueSan(names).length, 4);
  put('d.pem', io.pemOf((await make('web', 'www.example.it', null, { san: names })).cert));
  put('d.csr', io.pemOf(await pki.request({ ...template('web'), subject: dn('www.example.it'), san: names }, key)));
  for (const text of [openssl('x509 -in d.pem -noout -text'), openssl('req -in d.csr -noout -text')]) assert.deepEqual([text.match(/DNS:/g).length, text.match(/IP Address:/g).length, text.match(/email:/g).length], [1, 2, 1]);
});

test('CA completa: ogni riga con il suo modello, tutto controllato prima di creare le chiavi', async () => {
  const hosts = ['www.example.it', 'vpn.example.it, 10.0.0.2', 'Mario Rossi', 'Anna Bianchi, anna@example.it', 'Società'], templates = ['', 'vpn', 'code', 'mail', 'client'];
  const p = await pki.createPki({ root: 'Radice', inters: ['Intermedia'], hosts, templates, template: 'web', org: 'X', country: 'IT', keyType: 'P-256', days: 90 });
  put('r.pem', io.pemOf(p.root.cert)); put('i.pem', io.pemOf(p.inters[0].cert));
  assert.deepEqual(p.leaves.map(l => l.cert.name), ['www.example.it', 'vpn.example.it', 'Mario Rossi', 'Anna Bianchi', 'Società']);
  assert.deepEqual(p.leaves.map(l => l.cert.san.map(s => s.type).join()), ['DNS', 'DNS,IP', '', 'email', '']);
  for (const [i, purpose] of ['sslserver', 'sslserver', 'any', 'smimesign', 'sslclient'].entries()) { put('f.pem', io.pemOf(p.leaves[i].cert)); openssl(`verify -x509_strict -purpose ${purpose} -CAfile r.pem -untrusted i.pem f.pem`); }
  assert.match(openssl(`x509 -in ${put('c.pem', io.pemOf(p.leaves[2].cert))} -noout -text`), /Code Signing/);
  for (const [line, id] of [['Mario Rossi', 'web'], ['a_b.example!', 'client'], [',', 'web'], ['Anna, x y', 'mail']]) assert.throws(() => pki.pkiRow(line, id), Error, line);
});

test('CA completa: più CA intermedie, ognuna firmata da quella prima', async () => {
  const build = inters => pki.createPki({ root: 'Radice', inters, hosts: ['www.example.it'], template: 'web', org: 'X', country: 'IT', keyType: 'P-256', days: 90 });
  const p = await build(['Gruppo', 'Azienda', 'Reparto']), all = [p.root, ...p.inters, ...p.leaves].map(x => x.cert);
  for (let i = 1; i < all.length; i++) assert.equal(all[i].issuer.CN, all[i - 1].name);
  assert.deepEqual(p.inters.map(x => x.cert.pathLen), [2, 1, 0]);
  put('radice.pem', io.pemOf(all[0])); put('mezzo.pem', all.slice(1, 4).map(io.pemOf).join('')); put('foglia.pem', io.pemOf(all[4]));
  openssl('verify -x509_strict -purpose sslserver -CAfile radice.pem -untrusted mezzo.pem foglia.pem');
  assert.equal((await chain.paths(all[4], all))[0].certs.length, 5);
  const none = await build([]); assert.equal(none.inters.length, 0); assert.equal(none.leaves[0].cert.issuer.CN, 'Radice');
  await assert.rejects(build(['Gruppo', 'Radice']), /stesso nome/); await assert.rejects(build([...'abcdefghij']), /al massimo 9/);
});

test('vincoli di una CA: gli intervalli di indirizzi restano indirizzi', async () => {
  const { cert } = await make('inter', 'Reparto', null, { permitted: san('example.it, 10.0.0.0/8, 192.168.1.7, 2001:db8::/32'), excluded: san('.lab.example.it') });
  const text = openssl(`x509 -in ${put('v.pem', io.pemOf(cert))} -noout -text`);
  for (const part of ['DNS:example.it', 'IP:10.0.0.0/255.0.0.0', 'IP:192.168.1.7/255.255.255.255', 'IP:2001:DB8:0:0:0:0:0:0/FFFF:FFFF:0:0:0:0:0:0', 'DNS:.lab.example.it']) assert.ok(text.includes(part), part);
  assert.ok(x509.validateSan(san('10.0.0.0/8')[0]));
  for (const [value, ok] of [['.example.it', true], ['10.0.0.0/8', true], ['pippo pluto', false], ['10.0.0.0/40', false]]) assert.equal(!x509.validateConstraint(san(value)[0]), ok, value);
});

test('PFX: nome, cifratura e integrità come li ha scritti OpenSSL', async () => {
  openssl('req -x509 -newkey rsa:2048 -nodes -keyout k.pem -out c.pem -days 30 -subj /CN=pfx');
  openssl('pkcs12 -export -in c.pem -inkey k.pem -name etichetta -passout pass:x -out nuovo.pfx'); openssl('pkcs12 -export -legacy -in c.pem -inkey k.pem -passout pass:x -out vecchio.pfx');
  const from = async name => Object.fromEntries((await read(name, 'x')).items.map(i => [i.type, Object.fromEntries(i.from)]));
  const now = await from('nuovo.pfx'), old = await from('vecchio.pfx');
  assert.equal(now.cert['Nome nel file'], 'etichetta'); assert.match(now.key.Cifratura, /^AES a 256 bit, PBKDF2, 2[.\u202f]?048 iterazioni$/); assert.match(now.cert['Integrità del file'], /SHA-256/);
  assert.equal(now.cert.LocalKeyId.replace(/:/g, ''), openssl('x509 -in c.pem -noout -fingerprint -sha1').split('=')[1].trim().replace(/:/g, ''));
  assert.match(old.cert.Cifratura, /RC2 a 40 bit, superata/); assert.match(old.key.Cifratura, /3DES, superata/); assert.equal(old.key['Nome nel file'], '');
});

test('ASN.1: stesse posizioni di asn1parse, file di altro tipo, annidamenti senza fine', async () => {
  const { cert } = await make('web', 'a.example.it', null, { san: san('a.example.it') }), lines = report.asn1Lines(cert.der);
  put('a.der', cert.der);
  const theirs = openssl('asn1parse -inform DER -in a.der').split('\n').map(l => /^ *(\d+):d=(\d+)/.exec(l)).filter(Boolean).map(m => +m[1]), ours = new Set(lines.map(l => parseInt(l)));
  assert.ok(theirs.length > 40); for (const offset of theirs) assert.ok(ours.has(offset), `manca il byte ${offset}`);
  assert.ok(lines.some(l => l.endsWith('OID Subject Alternative Name (2.5.29.17)')) && lines.some(l => l.endsWith('[2] a.example.it')));
  openssl(`asn1parse -genconf ${put('g.cnf', 'asn1=SEQUENCE:s\n[s]\na=UTF8String:ciao\nb=OID:2.5.29.15\nc=INTEGER:7\n')} -noout -out g.der`);
  const [item, ...rest] = (await read('g.der')).items; assert.equal(rest.length, 0); assert.equal(item.obj, undefined);
  assert.deepEqual(report.asn1Lines(item.asn.der).map(l => l.trim().replace(/: +/, ': ')), ['0: SEQUENCE', '2: UTF8String ciao', '8: OID Key Usage (2.5.29.15)', '13: INTEGER 7']);
  let deep = Uint8Array.of(4, 1, 0); for (let i = 0; i < 20000; i++) deep = i % 1000 ? CERT.der.octet(deep) : CERT.der.seq(deep);
  try { assert.ok(report.asn1Lines(CERT.der.seq(deep)).length < 5000); } catch (e) { assert.match(e.message, /troppo annidata/); }
});

test('rinnovo: un’estensione dell’originale si può togliere', async () => {
  const extra = x509.customExtensions(['1.2.3.4=uno', '1.2.3.5=due']), { cert, key } = await make('web', 'a.example.it', null, { san: san('a.example.it'), extraExtensions: extra }), profile = pki.profileOf(cert);
  assert.deepEqual(pki.otherExtensions(cert).map(e => e.oid), ['1.2.3.4', '1.2.3.5']);
  const next = await pki.renew({ cert, before: profile, profile: { ...profile, days: 30 }, spki: cert.spki, issuer: null, key, drop: ['1.2.3.4'] });
  assert.deepEqual(pki.otherExtensions(next).map(e => e.oid), ['1.2.3.5']); assert.equal(next.san.length, 1);
});

test('rapporti: quello sintetico tiene solo ciò che non va', async () => {
  const { cert } = await make('web', 'a.example.it', null, { san: san('a.example.it') }), checks = await chain.validate((await chain.paths(cert, []))[0], { host: 'b.example.it' });
  const full = report.plain('Prova', await report.sections([cert], checks)), brief = report.plain('Prova', await report.sections([cert], checks, true));
  assert.ok(brief.length < full.length / 2); assert.match(brief, /Il certificato non vale per b\.example\.it/); assert.match(full, /Superato · /); assert.doesNotMatch(brief, /Superato · /);
  assert.match(brief, new RegExp(`Controlli superati: ${checks.filter(c => c.status === 'PASS').length}`)); assert.ok(report.pdf('Prova', await report.sections([cert], checks, true)).length > 800);
});
