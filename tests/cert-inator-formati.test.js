/* Cert-inator: firma e cifratura di file, keystore Java, OpenSSH, JWK, estensioni particolari e risposte OCSP, contro gli stessi programmi. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const { fs, at, put, run, openssl, read, one, day, dn, san, make, KINDS } = require('./cert_aiuti.js');
const path = require('node:path'), { io, keys, x509, chain, pki, report, cms, other, hex } = CERT;

test('curve che WebCrypto non ha: le firme si verificano comunque', async () => {
  for (const curve of ['secp256k1', 'secp224r1', 'brainpoolP256r1', 'brainpoolP384r1', 'brainpoolP512r1']) {
    openssl(`req -x509 -newkey ec -pkeyopt ec_paramgen_curve:${curve} -nodes -keyout k.pem -out c.pem -subj /CN=a -days 9 -sha384`);
    const c = await one('c.pem'), tampered = c.tbs.slice(); tampered[30] ^= 1;
    assert.equal(await chain.verifySig(c, c), true, curve);
    assert.equal(await keys.verify(c.sigAlgDer, c.spki, tampered, c.signature), false, curve);
  }
});

test('chiavi forzabili: esponente piccolo, primi vicini, struttura ROCA', async () => {
  const info = (n, e = 65537n) => ({ n: CERT.fromBig(n, 256), e, bits: n.toString(2).length });
  for (let i = 0; i < 8; i++) assert.deepEqual(keys.rsaFlaws((await keys.generate('RSA-2048')).info), []);
  openssl('genpkey -algorithm RSA -pkeyopt rsa_keygen_bits:2048 -pkeyopt rsa_keygen_pubexp:3 -out k.pem');
  assert.match(keys.rsaFlaws((await one('k.pem')).info).join(), /^Esponente pubblico 3/);
  const p = BigInt('0x' + openssl('prime -generate -bits 1024 -hex').trim()); let q = p + 2n; while (run('openssl', ['prime', '-checks', '1', String(q)]).out.includes('not prime')) q += 2n;
  assert.match(keys.rsaFlaws(info(p * q)).join(), /troppo vicini/);
  const primorial = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n, 41n, 43n, 47n, 53n, 59n, 61n, 67n, 71n, 73n, 79n, 83n, 89n, 97n, 101n, 103n, 107n, 109n, 113n, 127n, 131n, 137n, 139n, 149n, 151n, 157n, 163n, 167n].reduce((a, b) => a * b);
  assert.match(keys.rsaFlaws(info(((1n << 1800n) + 12345n) * primorial + CERT.modpow(65537n, 987654321n, primorial))).join(), /ROCA/);
});

test('chiavi: scrypt, OpenSSH e JWK nei due versi', async () => {
  const ssh = run('ssh-keygen', ['-?']).out.includes('usage') || run('ssh-keygen', ['-?']).out.includes('unknown');
  for (const [kind, options, sshType] of [['RSA-2048', KINDS['RSA-2048'], 'rsa -b 2048'], ['P-256', KINDS['P-256'], 'ecdsa -b 256'], ['P-384', KINDS['P-384'], 'ecdsa -b 384'], ['P-521', KINDS['P-521'], 'ecdsa -b 521'], ['Ed25519', KINDS.Ed25519, 'ed25519']]) {
    openssl(`genpkey ${options} -out k.pem`); openssl('pkcs8 -topk8 -scrypt -in k.pem -passout pass:segreta -out s.pem');
    const key = await one('s.pem', 'segreta'); assert.equal(io.toPem('PUBLIC KEY', key.spki), openssl('pkey -in k.pem -pubout'), kind);
    const jwk = await other.toJwk(key, true), open = await other.toJwk(key, false); assert.ok(jwk.d && !open.d && open.kid === jwk.kid);
    const back = await io.load(JSON.stringify({ keys: [jwk, open] })); assert.deepEqual(back.errors, []);
    assert.deepEqual(back.items.map(i => i.type), ['key', 'pubkey']); for (const i of back.items) assert.ok(keys.sameKey(i.obj.spki, key.spki), kind);
    const line = await io.load(other.sshLine(key, 'mario rossi')); assert.ok(keys.sameKey(line.items[0].obj.spki, key.spki), kind);
    for (const password of ['', 'segreta']) { const again = await io.load(await other.sshPrivate(key, password), password); assert.deepEqual(again.errors, []); assert.ok(keys.sameKey(again.items[0].obj.spki, key.spki)); }
    if (!ssh) continue;
    for (const password of ['', 'segreta']) {
      fs.rmSync(at('id'), { force: true }); fs.rmSync(at('id.pub'), { force: true });
      const made = run('ssh-keygen', ['-q', '-t', ...sshType.split(' '), '-f', 'id', '-N', password, '-C', 'x']); assert.ok(made.ok, made.out);
      if (password) { assert.equal((await read('id')).needsPassword, true); assert.match((await read('id', 'sbagliata')).errors[0], /Password errata/); }
      const mine = await one('id', password), pub = fs.readFileSync(at('id.pub'), 'utf8'); assert.equal(other.sshLine(mine, 'x'), pub, kind);
      fs.writeFileSync(at('out'), await other.sshPrivate(mine, password, 'x'), { mode: 0o600 });
      assert.equal(run('ssh-keygen', ['-y', '-P', password, '-f', 'out']).out.trim().split(' ').slice(0, 2).join(' '), pub.trim().split(' ').slice(0, 2).join(' '), kind + password);
    }
  }
});

test('keystore Java: JKS e JCEKS letti, JKS scritti', async t => {
  if (!run('keytool', ['-help']).ok) return t.skip('keytool non c’è');
  const keytool = (...args) => { const r = run('keytool', args); assert.ok(r.ok, r.out); return r.out; };
  for (const [type, alg] of [['JKS', ['RSA', '-keysize', '2048']], ['JCEKS', ['EC', '-groupname', 'secp256r1']]]) {
    fs.rmSync(at('ks'), { force: true });
    keytool('-genkeypair', '-alias', 'uno', '-keyalg', ...alg, '-dname', 'CN=uno.example.it', '-storetype', type, '-keystore', 'ks', '-storepass', 'segreta', '-keypass', 'segreta');
    openssl('req -x509 -newkey rsa:2048 -nodes -keyout k.pem -out ca.pem -subj /CN=Fidata -days 9'); keytool('-importcert', '-noprompt', '-alias', 'ca', '-file', 'ca.pem', '-keystore', 'ks', '-storetype', type, '-storepass', 'segreta');
    const closed = await read('ks'); assert.equal(closed.needsPassword, true); assert.deepEqual(closed.items.filter(i => i.type === 'cert').map(i => i.obj.name).sort(), ['Fidata', 'uno.example.it']);
    assert.match((await read('ks', 'sbagliata')).errors[0], /Password errata/);
    const open = await read('ks', 'segreta'), key = open.items.find(i => i.type === 'key').obj; assert.deepEqual(open.errors, []);
    assert.ok(keys.sameKey(key.spki, open.items.find(i => i.obj.name === 'uno.example.it').obj.spki));
  }
  const root = await make('root', 'Radice'), leaf = await make('web', 'a.example.it', root, { san: san('a.example.it') });
  put('mio.jks', await other.buildKeystore({ certs: [leaf.cert, root.cert], key: leaf.key, password: 'segreta', alias: 'server' }));
  assert.match(keytool('-list', '-v', '-keystore', 'mio.jks', '-storepass', 'segreta'), /Entry type: PrivateKeyEntry\s+Certificate chain length: 2/);
  fs.rmSync(at('giro.p12'), { force: true }); keytool('-importkeystore', '-srckeystore', 'mio.jks', '-srcstorepass', 'segreta', '-destkeystore', 'giro.p12', '-deststoretype', 'PKCS12', '-deststorepass', 'segreta');
  assert.ok(keys.sameKey((await read('giro.p12', 'segreta')).items.find(i => i.type === 'key').obj.spki, leaf.key.spki));
  put('fidati.jks', await other.buildKeystore({ certs: [root.cert, leaf.cert], password: 'segreta' }));
  assert.equal(keytool('-list', '-keystore', 'fidati.jks', '-storepass', 'segreta').match(/trustedCertEntry/g).length, 2);
});

test('PFX con PBMAC1 (RFC 9579), dalle prove di OpenSSL', async () => {
  const pfx = fs.readFileSync(path.join(__dirname, 'dati/pbmac1.p12'));
  assert.equal((await io.load(new Uint8Array(pfx), '1234')).items.filter(i => i.type === 'key').length, 1);
  assert.equal((await io.load(new Uint8Array(pfx), 'altra')).needsPassword, true);
});

test('file firmati: OpenSSL accetta i nostri e noi i suoi, con marca temporale e firme multiple', async () => {
  const root = await make('root', 'Radice'), content = CERT.enc.encode('Contratto n. 1\n'), certs = [root.cert]; put('ca.pem', io.pemOf(root.cert)); put('doc', content);
  const status = async (file, extra = {}) => { const o = (await read(file)).items.find(i => i.type === 'cms').obj; return Promise.all(o.signers.map(async s => (await cms.verifySigner(o, s, extra)).status)); };
  let signed = null;
  /* OpenSSL 3.0 non verifica le firme Ed25519 con attributi: per quelle basta il nostro controllo */
  for (const kind of Object.keys(KINDS).filter(k => k !== 'Ed25519')) {
    const who = await make('doc', 'Firma ' + kind, root, {}, kind); put('w.pem', io.pemOf(who.cert)); put('w.key', io.toPem('PRIVATE KEY', who.key.pkcs8));
    signed = await cms.signCms({ content, cert: who.cert, key: who.key, chain: certs, base: signed }); put('a.p7m', signed.der);
    openssl('cms -verify -in a.p7m -inform DER -CAfile ca.pem -purpose any -out letto'); assert.deepEqual(fs.readFileSync(at('letto')), fs.readFileSync(at('doc')));
    const apart = await cms.signCms({ content, detached: true, cert: who.cert, key: who.key }); put('a.p7s', apart.der);
    openssl('cms -verify -in a.p7s -inform DER -content doc -binary -CAfile ca.pem -purpose any -out letto');
    assert.deepEqual([await status('a.p7s'), await status('a.p7s', { content }), await status('a.p7s', { content: CERT.enc.encode('altro') })], [['NOT_CHECKED'], ['PASS'], ['FAIL']], kind);
    for (const [name, options] of [['o.p7m', '-nodetach -cades'], ['o2.p7m', '-nodetach -noattr'], ['o3.p7m', '-nodetach -stream -indef']]) {
      openssl(`cms -sign -binary -in doc -signer w.pem -inkey w.key -outform DER ${options} -out ${name}`); assert.deepEqual(await status(name), ['PASS'], kind + name);
      assert.deepEqual(Buffer.from((await read(name)).items[0].obj.content), fs.readFileSync(at('doc')));
    }
  }
  assert.deepEqual(await status('a.p7m'), ['PASS', 'PASS', 'PASS', 'PASS']);
  for (const how of ['-nodetach', '-nodetach -stream -indef']) { openssl(`cms -sign -binary -in ca.pem -signer w.pem -inkey w.key -outform DER ${how} -out dentro.p7m`); assert.equal((await read('dentro.p7m')).items[0].type, 'cms', 'un file firmato che contiene PEM resta un file firmato'); }
  const ed = await make('doc', 'Ed', root, {}, 'Ed25519'), own = await cms.signCms({ content, cert: ed.cert, key: ed.key }); assert.equal((await cms.verifySigner(own, own.signers[0])).status, 'PASS');
  const bytes = Uint8Array.from(signed.der), at0 = Buffer.from(bytes).indexOf('Contratto'); bytes[at0] = 0x4b; put('rotto.p7m', bytes); assert.ok((await status('rotto.p7m')).every(s => s === 'FAIL'));
  /* la marca la rilascia un servizio finto fatto con openssl ts */
  const tsa = await make('tsa', 'Orologio', root); put('tsa.pem', io.pemOf(tsa.cert)); put('tsa.key', io.toPem('PRIVATE KEY', tsa.key.pkcs8)); put('serie', '01');
  put('tsa.cnf', '[tsa]\ndefault_tsa=t\n[t]\nserial=serie\nsigner_cert=tsa.pem\nsigner_key=tsa.key\nsigner_digest=sha256\ncrypto_device=builtin\ndefault_policy=1.2.3.4\ndigests=sha256\ntsa_name=yes\ness_cert_id_chain=no\ncerts=ca.pem\n');
  put('q.tsq', await cms.stampRequest(signed.signers[2].signature)); openssl('ts -reply -config tsa.cnf -queryfile q.tsq -out r.tsr');
  const token = (await read('r.tsr')).items[0].obj; assert.ok(Math.abs(token.stamp.time - Date.now()) < 60000);
  await assert.rejects(cms.addStamp(signed, 0, token), /non riguarda/);
  const stamped = await cms.addStamp(signed, 2, token), v = await cms.verifySigner(stamped, stamped.signers.find(s => s.stamps.length)); put('t.p7m', stamped.der);
  assert.deepEqual([v.status, v.stamps.map(s => [s.status, s.by])], ['PASS', [['PASS', 'Orologio']]]);
  openssl('cms -verify -in t.p7m -inform DER -CAfile ca.pem -purpose any -out letto');
  await assert.rejects(async () => cms.signCms({ content, cert: root.cert, key: root.key }), /non può firmare/);
});

test('file cifrati: scambio nei due versi con chiavi RSA ed ECDH', async () => {
  const root = await make('root', 'Radice'), content = CERT.rand(5000), all = []; put('doc', content);
  for (const kind of ['RSA-2048', 'P-256', 'P-384', 'P-521']) {
    const key = await keys.generate(kind), cert = await pki.create({ subject: dn(kind), keyUsage: ['keyEncipherment', 'keyAgreement'], eku: [], days: 9 }, key.spki, root, key); all.push({ cert, key });
    put('w.pem', io.pemOf(cert)); put('w.key', io.toPem('PRIVATE KEY', key.pkcs8));
    put('mio.p7e', (await cms.encryptCms(content, [cert])).der); openssl('cms -decrypt -binary -in mio.p7e -inform DER -recip w.pem -inkey w.key -out letto'); assert.deepEqual(fs.readFileSync(at('letto')), Buffer.from(content), kind);
    const ways = ['-aes-256-cbc', '-aes-128-gcm', ...(kind === 'RSA-2048' ? ['-des3', '-aes-256-gcm -recip w.pem -keyopt rsa_padding_mode:oaep', '-aes128 -keyid'] : ['-aes-192-cbc -recip w.pem -keyopt ecdh_kdf_md:sha384', '-aes128 -keyid'])];
    for (const way of ways) {
      openssl(`cms -encrypt -binary -in doc -outform DER -out suo.p7e ${way.includes('-recip') ? way : way + ' -recip w.pem'}`);
      const o = await one('suo.p7e'); assert.deepEqual(await cms.decryptCms(o, all), content, kind + way);
    }
  }
  const many = await cms.encryptCms(content, all.map(x => x.cert)); for (const x of all) assert.deepEqual(await cms.decryptCms(many, [x]), content);
  await assert.rejects(cms.decryptCms(many, []), /nessun destinatario/);
  const broken = cms.parseCms(many.der.map((b, i) => i === many.der.length - 1 ? b ^ 1 : b)); await assert.rejects(cms.decryptCms(broken, all).then(r => assert.deepEqual(r, content)));
});

test('estensioni: ricevute CT, certificati qualificati, Microsoft, a mano', async () => {
  put('e.cnf', '[req]\ndistinguished_name=d\nprompt=no\nx509_extensions=e\n[d]\nCN=a\n[e]\n1.3.6.1.5.5.7.1.3=ASN1:SEQUENCE:qc\n1.3.6.1.4.1.311.21.7=ASN1:SEQUENCE:tpl\n1.3.6.1.5.5.7.48.1.5=ASN1:NULL\nnsCertType=server,sslCA\n[qc]\na=SEQUENCE:q1\nb=SEQUENCE:q2\nc=SEQUENCE:q3\n[q1]\no=OID:0.4.0.1862.1.1\n[q2]\no=OID:0.4.0.1862.1.6\nt=SEQUENCE:qt\n[qt]\no=OID:0.4.0.1862.1.6.1\n[q3]\no=OID:0.4.0.1862.1.2\nv=SEQUENCE:qv\n[qv]\nc=PRINTABLESTRING:EUR\na=INTEGER:5\ne=INTEGER:3\n[tpl]\no=OID:1.2.3.4\na=INTEGER:100\nb=INTEGER:7\n');
  openssl('req -x509 -new -newkey rsa:2048 -nodes -keyout k.pem -config e.cnf -out c.pem -days 9'); const c = await one('c.pem'), lines = oid => x509.extensionText(c.extensions.find(e => e.oid === oid));
  assert.deepEqual(lines('1.3.6.1.5.5.7.1.3'), ['Certificato qualificato UE', 'Tipo: firma elettronica', 'Limite di valore: 5000 EUR']);
  assert.deepEqual([lines('1.3.6.1.4.1.311.21.7'), lines('2.16.840.1.113730.1.1')], [['1.2.3.4, versione 100.7'], ['server SSL, CA SSL']]);
  const log = CERT.rand(32), sct = CERT.concat(Uint8Array.of(0, 49, 0, 47, 0), log, CERT.unhex('0000019000000000'), Uint8Array.of(0, 0, 4, 3, 0, 0)), key = await keys.generate('P-256');
  const mine = await pki.create({ subject: dn('b'), extraExtensions: [x509.ext('1.3.6.1.4.1.11129.2.4.2', false, CERT.der.octet(sct)), ...x509.customExtensions(['1.2.3.4=ciao', '1.2.3.5 = critical, DER:0c0463696164'])] }, key.spki, null, key);
  assert.equal(x509.extensionText(mine.extensions.find(e => e.oid.includes('11129')))[0], `Registro ${CERT.b64(log)}, 2024-06-10 02:35 UTC`);
  put('m.pem', io.pemOf(mine)); assert.match(openssl('x509 -in m.pem -noout -text'), /1\.2\.3\.4: \n\s+\.\.ciao\n\s+1\.2\.3\.5: critical/);
  for (const bad of ['ciao', '1.2.3=DER:0c', '1.2.3=']) assert.throws(() => x509.customExtensions([bad]), /[Ee]stensione/);
});

test('risposte OCSP firmate da noi, usi vincolati, CA già esistente, durata del calendario pubblico', async () => {
  const root = await make('root', 'Radice'), { leaves, root: none } = await pki.createPki({ issuer: root, template: 'web', hosts: ['a.example.it', 'b.example.it, 10.0.0.1'], org: 'X', country: 'IT', keyType: 'P-256', days: 90 }), [a, b] = leaves.map(x => x.cert);
  assert.equal(none, null); assert.equal(b.san.length, 2); put('ca.pem', io.pemOf(root.cert)); put('a.pem', io.pemOf(a)); openssl('verify -CAfile ca.pem a.pem');
  for (const [status, extra, word] of [['good', {}, /a\.pem: good/], ['revoked', { reason: 'keyCompromise', date: new Date(Date.now() - day) }, /a\.pem: revoked[\s\S]*keyCompromise/], ['unknown', {}, /a\.pem: unknown/]]) {
    const r = await x509.buildOcspResponse({ cert: a, issuer: root.cert, key: root.key, status, ...extra }); put('r.ocsp', r.der);
    assert.match(openssl('ocsp -respin r.ocsp -issuer ca.pem -cert a.pem -CAfile ca.pem -no_nonce'), word); assert.equal((await x509.verifyOcsp(r, root.cert)).ok, true);
  }
  for (const [id, text] of [['tsa', /Extended Key Usage: critical\s+Time Stamping/], ['ocsp', /OCSP No Check/], ['dc', /1\.3\.6\.1\.5\.2\.3\.5|Signing KDC/], ['rdp', /1\.3\.6\.1\.4\.1\.311\.54\.1\.2/]]) { put('t.pem', io.pemOf((await make(id, 'x', root)).cert)); assert.match(openssl('x509 -in t.pem -noout -text'), text, id); }
  const long = async (from, days) => chain.inspect((await make('web', 'p.example.it', root, { san: san('p.example.it'), policies: ['2.23.140.1.2.1'], notBefore: new Date(from), days })).cert).filter(x => x.group === 'Conformità').length;
  assert.deepEqual([await long('2026-03-14', 398), await long('2026-03-15', 201), await long('2026-03-15', 200), await long('2027-03-15', 101), await long('2029-03-15', 48)], [0, 1, 0, 1, 1]);
});

test('promemoria, configurazioni e record DNS', async () => {
  const { cert, key } = await make('web', 'www.example.it', null, { san: san('www.example.it\n*.example.it\n10.0.0.1'), subject: [['C', 'IT'], ['O', 'Prova #1, "S.p.A." $x'], ['CN', 'www.example.it']] }), p = pki.profileOf(cert);
  put('r.cnf', report.opensslConf(p, cert.key)); openssl('req -new -newkey ec -pkeyopt ec_paramgen_curve:P-256 -nodes -keyout k.pem -out r.csr -config r.cnf');
  const csr = await one('r.csr'); assert.equal(csr.subject.str, cert.subject.str); assert.deepEqual([csr.san.map(x509.gnText).sort(), csr.keyUsage, csr.eku], [cert.san.map(x509.gnText).sort(), cert.keyUsage, cert.eku]);
  assert.match(report.certreqInf(p, cert.key), /KeyAlgorithm = ECDSA_P256\r\nKeyUsage = 0x80\r\n[\s\S]*_continue_ = "dns=www\.example\.it&"[\s\S]*"ipaddress=10\.0\.0\.1"/);
  const ics = report.ics([cert]); assert.ok(ics.split('\r\n').every(l => Buffer.byteLength(l) <= 75)); assert.match(ics, /DTSTART;VALUE=DATE:\d{8}\r\nSUMMARY:Scade il certificato www\.example\.it/);
  assert.equal(await other.tlsa(cert), ['_443._tcp.www', '*._tcp'].map(n => `${n}.example.it. IN TLSA 3 1 1 ${hex(await_(cert)).toLowerCase()}\n`).join(''));
  assert.match(other.dkim(await keys.generate('RSA-2048')), /^chiave1\._domainkey\.example\.it\. IN TXT \( "v=DKIM1; k=rsa; p=[^"]+"\n {2}"[^"]+" \)\n$/);
  function await_(c) { return require('node:crypto').createHash('sha256').update(c.spki).digest(); }
});
