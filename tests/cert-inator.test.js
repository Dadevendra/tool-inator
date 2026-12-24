/* Il motore di Cert-inator confrontato con OpenSSL, nei due versi: legge ciò che OpenSSL scrive e scrive ciò che OpenSSL accetta.
   Richiede openssl 3 nel PATH; keytool, se c'è, prova anche i keystore Java. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { spawnSync } = require('node:child_process');
require('../assets/cert-inator/motore.js');
const { io, keys, x509, pkcs, chain, pki, report, hex } = CERT;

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

test('chiavi: ogni formato di OpenSSL si legge, ogni formato nostro si rilegge', async () => {
  for (const [kind, options] of Object.entries(KINDS)) {
    openssl(`genpkey ${options} -out k.pem`);
    const pub = openssl('pkey -in k.pem -pubout'), files = [['k.pem']];
    openssl('pkey -in k.pem -outform DER -out k.der'); files.push(['k.der']);
    for (const cipher of ['aes-128-cbc', 'aes-256-cbc', 'des3']) { openssl(`pkcs8 -topk8 -in k.pem -v2 ${cipher} -passout pass:sègreta -out ${cipher}.pem`); files.push([`${cipher}.pem`, 'sègreta']); }
    openssl('pkcs8 -topk8 -in k.pem -v1 PBE-SHA1-3DES -passout pass:segreta -out v1.der -outform DER'); files.push(['v1.der', 'segreta']);
    if (kind !== 'Ed25519') {
      openssl('pkey -in k.pem -traditional -out trad.pem'); files.push(['trad.pem']);
      for (const cipher of ['aes128', 'aes192', 'aes256', 'des3']) { openssl(`pkey -in k.pem -traditional -${cipher} -passout pass:segreta -out t-${cipher}.pem`); files.push([`t-${cipher}.pem`, 'segreta']); }
    }
    for (const [file, password] of files) {
      const key = await one(file, password);
      assert.equal(io.toPem('PUBLIC KEY', key.spki), pub, `${kind} ${file}`);
      if (password) {
        assert.equal((await read(file)).needsPassword, true, file);
        const wrong = await read(file, 'sbagliata');
        assert.equal(wrong.items.length, 0, file); assert.match(wrong.errors[0], /Password errata|Algoritmo di chiave|ASN\.1|PKCS#8/, file);
      }
    }
    put('pub.pem', pub); assert.deepEqual((await one('pub.pem')).spki, (await one('k.pem')).spki);
    const mine = await keys.generate(kind);
    put('m.pem', io.toPem('PRIVATE KEY', mine.pkcs8)); openssl('pkey -in m.pem -check -noout');
    assert.equal(openssl('pkey -in m.pem -pubout'), io.toPem('PUBLIC KEY', mine.spki));
    for (const old of [false, true]) { put('me.pem', io.toPem('ENCRYPTED PRIVATE KEY', await keys.encryptPkcs8(mine.pkcs8, 'segreta', old))); assert.equal(openssl('pkey -in me.pem -passin pass:segreta -pubout'), io.toPem('PUBLIC KEY', mine.spki)); }
    if (kind !== 'Ed25519') { const t = keys.toTraditional(mine); put('mt.pem', io.toPem(t.label, t.der)); assert.equal(openssl('pkey -in mt.pem -pubout'), io.toPem('PUBLIC KEY', mine.spki)); }
  }
});

test('certificati di OpenSSL: campi, estensioni, impronte e firme', async () => {
  put('ext.cnf', `[req]\ndistinguished_name=d\nprompt=no\nutf8=yes\nx509_extensions=e\n[d]\nC=IT\nO=Società di Prova\nCN=www.example.it\n[e]\nsubjectAltName=DNS:www.example.it,DNS:*.example.it,IP:10.1.2.3,IP:2001:db8::1,email:a@example.it,URI:https://example.it/x,RID:1.2.3.4,otherName:1.3.6.1.4.1.311.20.2.3;UTF8:mario@example.it\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth,clientAuth,1.2.3.4.5\nbasicConstraints=critical,CA:FALSE\ncertificatePolicies=2.23.140.1.2.1,1.2.3.4\ncrlDistributionPoints=URI:http://crl.example.it/a.crl\nauthorityInfoAccess=OCSP;URI:http://ocsp.example.it,caIssuers;URI:http://example.it/ca.crt\ntlsfeature=status_request\nnsComment=ciao\n`);
  for (const [kind, options, digest] of [['RSA-2048', KINDS['RSA-2048'], '-sha256'], ['RSA-2048', KINDS['RSA-2048'], '-sha512'], ['RSA-2048', KINDS['RSA-2048'], '-sha1'], ['RSA-2048', KINDS['RSA-2048'], '-sha256 -sigopt rsa_padding_mode:pss -sigopt rsa_pss_saltlen:32'], ['PSS', '-algorithm RSA-PSS -pkeyopt rsa_keygen_bits:2048', '-sha256'], ['P-256', KINDS['P-256'], '-sha256'], ['P-384', KINDS['P-384'], '-sha384'], ['P-521', KINDS['P-521'], '-sha512'], ['Ed25519', KINDS.Ed25519, '']]) {
    openssl(`genpkey ${options} -out k.pem`);
    openssl(`req -x509 -new -key k.pem -config ext.cnf -days 90 ${digest} -out c.pem`.replace(/ +/g, ' '));
    openssl('x509 -in c.pem -outform DER -out c.der');
    for (const file of ['c.pem', 'c.der']) {
      const c = await one(file), label = kind + digest;
      assert.equal('serial=' + c.serial.replace(/:/g, ''), openssl('x509 -in c.pem -noout -serial').trim());
      assert.equal(`sha256 Fingerprint=${(await x509.fingerprints(c.der))['SHA-256']}`, openssl('x509 -in c.pem -noout -sha256 -fingerprint').trim());
      assert.equal(+c.notAfter, Date.parse(openssl('x509 -in c.pem -noout -enddate').split('=')[1]));
      assert.equal(c.subject.str, 'C=IT, O=Società di Prova, CN=www.example.it');
      assert.deepEqual(c.san.map(x509.gnText), ['DNS:www.example.it', 'DNS:*.example.it', 'IP:10.1.2.3', 'IP:2001:db8::1', 'email:a@example.it', 'URI:https://example.it/x', 'registeredID:1.2.3.4', 'otherName 1.3.6.1.4.1.311.20.2.3:mario@example.it']);
      assert.deepEqual(c.keyUsage, ['digitalSignature', 'keyEncipherment']);
      assert.ok(c.eku.includes('1.2.3.4.5') && !c.isCA);
      assert.deepEqual([chain.crlUrls(c), chain.ocspUrls(c), chain.issuerUrls(c)], [['http://crl.example.it/a.crl'], ['http://ocsp.example.it'], ['http://example.it/ca.crt']]);
      assert.equal(await chain.verifySig(c, c), true, label);
      assert.ok(keys.sameKey(c.spki, (await one('k.pem')).spki), label);
      const broken = x509.parseCertificate(Uint8Array.from(c.der, (b, i) => i === c.der.length - 3 ? b ^ 1 : b));
      assert.notEqual(await chain.verifySig(broken, broken), true, label);
      assert.match(report.text(c), /X509v3 extensions:/);
      assert.equal(chain.inspect(c).some(x => x.status === 'FAIL'), digest === '-sha1');
    }
  }
});

test('SHA-1 e SHA-256 sincrone uguali a quelle di sistema', () => {
  for (const [name, node] of [['SHA-1', 'sha1'], ['SHA-256', 'sha256']]) for (const n of [0, 1, 55, 56, 63, 64, 65, 300]) { const data = require('node:crypto').randomBytes(n); assert.equal(hex(CERT.legacy[name](data)).toLowerCase(), require('node:crypto').createHash(node).update(data).digest('hex'), `${name} ${n}`); }
});

test('PKCS#12 e PKCS#7: scambio nei due versi, file vecchi compresi', async () => {
  const root = await make('root', 'Radice', null, {}, 'RSA-2048'), leaf = await make('web', 'web.example.it', root, { san: san('web.example.it') }, 'RSA-2048');
  put('l.pem', io.pemOf(leaf.cert)); put('l.key', io.toPem('PRIVATE KEY', leaf.key.pkcs8)); put('r.pem', io.pemOf(root.cert));
  const same = async (file, password) => {
    const r = await read(file, password); assert.deepEqual(r.errors, [], file);
    assert.deepEqual(r.items.map(i => i.type).sort(), ['cert', 'cert', 'key'], file);
    assert.deepEqual(r.items.find(i => i.type === 'key').obj.spki, leaf.key.spki, file);
    assert.ok(r.items.some(i => hex(i.obj.der || []) === hex(leaf.cert.der)), file);
  };
  for (const [name, options] of [['new', ''], ['old', '-legacy'], ['mixed', '-keypbe AES-256-CBC -certpbe NONE -macalg sha512'], ['3des', '-legacy -keypbe PBE-SHA1-3DES -certpbe PBE-SHA1-3DES -macalg sha1'], ['rc2', '-legacy -keypbe PBE-SHA1-RC2-128 -certpbe PBE-SHA1-RC2-40']]) {
    openssl(`pkcs12 -export ${options} -in l.pem -inkey l.key -certfile r.pem -passout pass:pàss -out ${name}.pfx`.replace(/ +/g, ' '));
    await same(`${name}.pfx`, 'pàss');
    const closed = await read(`${name}.pfx`); assert.ok(closed.needsPassword && !closed.errors.length, name);
    assert.match((await read(`${name}.pfx`, 'no')).items[0].message, /Password errata/);
  }
  openssl('pkcs12 -export -in l.pem -inkey l.key -certfile r.pem -passout pass: -out empty.pfx'); await same('empty.pfx', '');
  openssl('pkcs12 -export -nomac -in l.pem -inkey l.key -certfile r.pem -passout pass:pass1234 -out nomac.pfx'); await same('nomac.pfx', 'pass1234');
  assert.equal((await read('nomac.pfx')).needsPassword, true);
  for (const legacy of [false, true]) {
    put('mine.pfx', await pkcs.buildPkcs12({ certs: [root.cert, leaf.cert], key: leaf.key, password: 'pass1234', friendlyName: 'web', legacy }));
    const extra = legacy ? ' -legacy' : '';
    assert.equal(openssl('pkcs12 -in mine.pfx -passin pass:pass1234 -nodes' + extra).match(/BEGIN (CERTIFICATE|PRIVATE KEY)/g).length, 3);
    assert.match(openssl('pkcs12 -in mine.pfx -passin pass:pass1234 -nodes -clcerts -nokeys' + extra), /web\.example\.it/);
    await same('mine.pfx', 'pass1234');
    if (run('keytool', ['-help']).ok) { const r = run('keytool', ['-list', '-keystore', 'mine.pfx', '-storepass', 'pass1234', '-storetype', 'PKCS12']); assert.ok(r.ok && /PrivateKeyEntry/.test(r.out), r.out); }
  }
  await assert.rejects(pkcs.buildPkcs12({ certs: [root.cert], key: leaf.key, password: 'x' }), /non corrisponde/);
  openssl('crl2pkcs7 -nocrl -certfile l.pem -certfile r.pem -outform DER -out b.p7b');
  assert.equal((await read('b.p7b')).items.length, 2);
  put('m.p7b', io.toPem('PKCS7', pkcs.buildPkcs7([leaf.cert, root.cert])));
  assert.equal(openssl('pkcs7 -in m.p7b -print_certs').match(/BEGIN CERT/g).length, 2);
  assert.equal((await read('m.p7b')).items.length, 2);
});

test('certificati emessi: OpenSSL accetta la catena con ogni tipo di chiave', async () => {
  for (const type of Object.keys(KINDS)) {
    const p = await pki.createPki({ root: 'Radice ' + type, inter: 'Intermedia', hosts: ['srv.example.it, 10.0.0.9, 2001:db8::9'], org: 'Prova', country: 'IT', keyType: type, days: 90 });
    put('root.pem', io.pemOf(p.root.cert)); put('inter.pem', io.pemOf(p.inter.cert)); put('leaf.pem', io.pemOf(p.leaves[0].cert));
    for (const host of ['-verify_hostname srv.example.it', '-verify_ip 10.0.0.9', '-verify_ip 2001:db8::9']) assert.match(openssl(`verify -x509_strict -purpose sslserver ${host} -CAfile root.pem -untrusted inter.pem leaf.pem`), /OK/);
    assert.equal(p.leaves[0].cert.keyUsage.includes('keyEncipherment'), type.startsWith('RSA'));
  }
  for (const sigAlg of ['SHA384-RSA', 'SHA512-RSA', 'SHA256-RSAPSS', 'SHA384-RSAPSS', 'SHA512-RSAPSS']) { const c = await make('root', sigAlg, null, { sigAlg }, 'RSA-2048'); put('s.pem', io.pemOf(c.cert)); openssl('verify -check_ss_sig -CAfile s.pem s.pem'); }
  const full = await make('web', 'completo.example.it', null, { san: san('completo.example.it\nemail:a@example.it\nURI:https://example.it\ndirName:CN=x, O=y\notherName:1.3.6.1.4.1.311.20.2.3;mario@example.it'), serial: '0A:FF', policies: ['1.2.3.4 https://example.it/cps'], crlUrls: ['http://example.it/a.crl'], ocspUrls: ['http://ocsp.example.it'], caIssuerUrls: ['http://example.it/ca.crt'], mustStaple: true });
  put('f.pem', io.pemOf(full.cert)); const text = openssl('x509 -in f.pem -noout -text');
  for (const part of ['Serial Number: 2815', 'DNS:completo.example.it', 'DirName:CN=x + O=y|DirName:', 'CPS: https://example.it/cps', 'URI:http://example.it/a.crl', 'OCSP - URI:http://ocsp.example.it', 'CA Issuers - URI:http://example.it/ca.crt', 'status_request', 'O = "Prova, S.p.A."']) assert.match(text, new RegExp(part.split('|').map(s => s.replace(/[.+*?()[\]\\]/g, '\\$&')).join('|')), part);
});

test('limiti della CA: niente certificati che un verificatore rifiuterebbe', async () => {
  const root = await make('root', 'Radice', null, { days: 100 }), inter = await make('inter', 'Intermedia', root), leaf = await make('web', 'a.example.it', inter, { san: san('a.example.it') }), notes = [];
  await assert.rejects(make('inter', 'Sotto', inter), /pathLen 0/);
  await assert.rejects(make('web', 'b.example.it', leaf, { san: san('b.example.it') }), /non è una CA/);
  await assert.rejects(make('web', 'b.example.it', { cert: root.cert, key: inter.key }), /non corrisponde/);
  await assert.rejects(make('web', 'b.example.it', null, { notBefore: noon, notAfter: new Date(noon - day) }), /successiva/);
  await assert.rejects(make('web', 'x'.repeat(65), null), /64 caratteri/);
  const long = await pki.create({ ...template('web'), subject: dn('l'), days: 5000 }, leaf.key.spki, root, null, notes);
  assert.equal(+long.notAfter, +root.cert.notAfter); assert.equal(notes.length, 1);
  for (const [text, wrong] of [['a_b.example.it', false], ['*.example.it', false], ['*.it', true], ['a.*.it', true], ['-a.example.it', true], ['IP:300.1.1.1', true], ['IP:fe80::1', false], ['a b.example.it', true], ['email:nome', true], ['URI:/percorso', true]]) assert.equal(!!x509.validateSan(san(text)[0]), wrong, text);
  assert.equal(san('città.example.it')[0].value, 'xn--citt-3na.example.it');
});

test('CSR: scambio nei due versi e firma con la propria CA', async () => {
  for (const [kind, options] of Object.entries(KINDS)) {
    const key = await keys.generate(kind), mine = await pki.request({ subject: dn('csr.example.it'), san: san('csr.example.it, 10.0.0.1'), keyUsage: ['digitalSignature', 'keyEncipherment'], eku: ['serverAuth'] }, key);
    put('q.pem', io.pemOf(mine)); assert.match(openssl('req -in q.pem -verify -noout -text'), /verify OK[\s\S]*DNS:csr\.example\.it|DNS:csr\.example\.it[\s\S]*verify OK/);
    assert.equal(await x509.verifyCsr(await one('q.pem')), true);
    openssl(`genpkey ${options} -out k.pem`); openssl('req -new -key k.pem -subj /CN=esterna.example.it -addext subjectAltName=DNS:esterna.example.it -out e.pem');
    const csr = await one('e.pem'); assert.equal(await x509.verifyCsr(csr), true);
    const ca = await make('root', 'Radice', null), cert = await pki.create({ ...template('web'), ...pki.profileOf(csr), san: csr.san, keyUsage: template('web').keyUsage, eku: ['serverAuth'] }, csr.spki, ca, null);
    put('ca.pem', io.pemOf(ca.cert)); put('signed.pem', io.pemOf(cert)); openssl('verify -x509_strict -CAfile ca.pem -verify_hostname esterna.example.it signed.pem');
    assert.ok(keys.sameKey(cert.spki, (await one('k.pem')).spki));
  }
});

test('rinnovo: resta tutto identico tranne date, serie e ciò che si cambia', async () => {
  put('odd.cnf', '[req]\ndistinguished_name=d\nprompt=no\nx509_extensions=e\n[d]\nCN=vecchio.example.it\n0.OU=Uno\n1.OU=Due\n[e]\nsubjectAltName=DNS:vecchio.example.it\n1.2.3.4.5=ASN1:UTF8String:sconosciuta\nkeyUsage=digitalSignature\n');
  openssl('req -x509 -newkey rsa:2048 -nodes -keyout o.key -config odd.cnf -days 30 -out o.pem');
  const cert = await one('o.pem'), key = await one('o.key'), before = { ...pki.profileOf(cert), san: cert.san.map(({ type, value }) => ({ type, value })), permitted: [], excluded: [] };
  const again = await pki.renew({ cert, before, profile: { ...before, days: 60 }, spki: cert.spki, issuer: null, key });
  assert.deepEqual(again.subject.der, cert.subject.der); assert.notEqual(again.serial, cert.serial);
  assert.equal(Math.round((again.notAfter - again.notBefore) / day), 60);
  for (const e of cert.extensions) assert.deepEqual(again.extensions.find(x => x.oid === e.oid).raw, e.raw, e.name);
  put('o2.pem', io.pemOf(again)); openssl('verify -check_ss_sig -CAfile o2.pem o2.pem');
  const ca = await make('root', 'Radice', null), other = await pki.renew({ cert, before, profile: { ...before, san: san('nuovo.example.it') }, spki: cert.spki, issuer: ca });
  assert.deepEqual(other.san.map(s => s.value), ['nuovo.example.it']); assert.equal(other.aki, ca.cert.ski); assert.ok(other.ext('2.5.29.15'));
  put('ca.pem', io.pemOf(ca.cert)); put('o3.pem', io.pemOf(other)); openssl('verify -CAfile ca.pem -verify_hostname nuovo.example.it o3.pem');
});

test('CRL e OCSP: scambio nei due versi', async () => {
  const ca = await make('root', 'Radice', null, {}, 'RSA-2048'), good = await make('web', 'buono.example.it', ca, { san: san('buono.example.it') }), bad = await make('web', 'revocato.example.it', ca, { san: san('revocato.example.it') });
  put('ca.pem', io.pemOf(ca.cert)); put('ca.key', io.toPem('PRIVATE KEY', ca.key.pkcs8)); put('good.pem', io.pemOf(good.cert)); put('bad.pem', io.pemOf(bad.cert));
  const crl = await x509.buildCrl(ca.cert, ca.key, [{ serial: bad.cert.serial, date: noon, reason: 'keyCompromise' }], 7, 30);
  put('mine.crl', io.pemOf(crl)); assert.match(openssl('crl -in mine.crl -CAfile ca.pem -noout -text'), /verify OK[\s\S]*Key Compromise|Key Compromise[\s\S]*verify OK/);
  openssl('verify -crl_check -CAfile ca.pem -CRLfile mine.crl good.pem');
  assert.match(run('openssl', 'verify -crl_check -CAfile ca.pem -CRLfile mine.crl bad.pem'.split(' ')).out, /certificate revoked/);
  put('index.txt', ''); put('number', '01\n');
  put('ca.cnf', `[ca]\ndefault_ca=c\n[c]\ndatabase=${at('index.txt')}\ncrlnumber=${at('number')}\ndefault_md=sha256\ndefault_crl_days=5\nnew_certs_dir=${dir}\nserial=${at('serial')}\npolicy=p\n[p]\ncommonName=supplied\n`);
  openssl('ca -config ca.cnf -cert ca.pem -keyfile ca.key -valid good.pem'); openssl('ca -config ca.cnf -cert ca.pem -keyfile ca.key -revoke bad.pem -crl_reason superseded'); openssl('ca -config ca.cnf -cert ca.pem -keyfile ca.key -gencrl -out theirs.crl');
  const theirs = await one('theirs.crl'); assert.equal(await x509.verifyCrl(theirs, ca.cert), true); assert.deepEqual(theirs.revoked.map(r => [r.serial, r.reason]), [[bad.cert.serial, 'superseded']]);
  const revoca = async (c, opts) => { const [p] = await chain.paths(c, [ca.cert]); return statuses(await chain.validate(p, opts), 'Revoca')[0]; };
  for (const list of [crl, theirs]) { assert.equal(await revoca(good.cert, { crls: [list] }), 'PASS'); assert.equal(await revoca(bad.cert, { crls: [list] }), 'FAIL'); }
  assert.equal(await revoca(good.cert, { crls: [crl], time: new Date(+noon + 40 * day) }), 'NOT_CHECKED');
  const stranger = await make('root', 'Radice', null), forged = await x509.buildCrl(stranger.cert, stranger.key, [], 1, 30);
  assert.equal(await revoca(bad.cert, { crls: [forged] }), 'NOT_CHECKED');
  for (const [who, name, expected] of [[good, 'good', 'PASS'], [bad, 'bad', 'FAIL']]) {
    put('req.der', await x509.buildOcspRequest(who.cert, ca.cert)); assert.match(openssl('ocsp -reqin req.der -req_text -noverify'), new RegExp(who.cert.serial.replace(/:/g, ''), 'i'));
    openssl(`ocsp -index index.txt -CA ca.pem -rsigner ca.pem -rkey ca.key -reqin req.der -respout ${name}.ocsp -ndays 5`);
    const answer = await one(`${name}.ocsp`); assert.equal((await x509.verifyOcsp(answer, ca.cert)).ok, true); assert.equal(await revoca(who.cert, { ocsps: [answer] }), expected);
    assert.equal((await x509.verifyOcsp(answer, stranger.cert)).ok, false);
  }
});

test('verifica: stesso verdetto di OpenSSL sui casi che devono fallire', async () => {
  const root = await make('root', 'Radice', null), inter = await make('inter', 'Intermedia', root), wide = await make('inter', 'Larga', root, { pathLen: 0 });
  const signedAnyway = (issuer, profile, key) => x509.issue({ ...profile, notBefore: profile.notBefore || new Date(+noon - 3600000), notAfter: profile.notAfter || new Date(+noon + 50 * day) }, key.spki, issuer, null);
  const key = await keys.generate('P-256'), web = { ...template('web'), keyUsage: ['digitalSignature'], subject: dn('x.example.it'), san: san('x.example.it') };
  const deep = { key, cert: await signedAnyway(wide, { ...template('inter'), subject: dn('Troppo sotto') }, key) }, plain = await make('web', 'finale.example.it', root, { san: san('finale.example.it') });
  const limited = await make('inter', 'Vincolata', root, { permitted: san('DNS:example.it\nIP:10.0.0.0/8'), excluded: san('DNS:no.example.it') }), strict = await make('inter', 'Severa', root, { policies: ['1.2.3.4'], extraExtensions: [x509.ext('2.5.29.36', true, CERT.der.seq(CERT.der.tlv(0x80, Uint8Array.of(0))))] });
  const cases = {
    'tutto bene': [web, inter, [inter], true], 'scaduto': [{ ...web, notBefore: new Date(+noon - 9 * day), notAfter: new Date(+noon - day) }, inter, [inter], false, 'Date'], 'non ancora valido': [{ ...web, notBefore: new Date(+noon + day) }, inter, [inter], false, 'Date'],
    'pathLen superato': [web, deep, [deep, wide], false, 'Vincoli delle CA'], 'emesso da chi non è una CA': [web, plain, [plain], false, 'Vincoli delle CA'], 'uso sbagliato': [{ ...web, eku: ['clientAuth'] }, inter, [inter], false, 'Usi'],
    'nome permesso': [web, limited, [limited], true], 'nome fuori dai permessi': [{ ...web, san: san('x.example.com') }, limited, [limited], false, 'Nomi'], 'nome escluso': [{ ...web, san: san('a.no.example.it') }, limited, [limited], false, 'Nomi'], 'IP permesso': [{ ...web, san: san('x.example.it, 10.9.9.9') }, limited, [limited], true], 'IP fuori': [{ ...web, san: san('x.example.it, 192.168.0.1') }, limited, [limited], false, 'Nomi'],
    'criterio presente': [{ ...web, policies: ['1.2.3.4'] }, strict, [strict], true], 'criterio assente': [web, strict, [strict], false, 'Criteri'], 'estensione critica sconosciuta': [{ ...web, extraExtensions: [x509.ext('1.2.3.4.5', true, CERT.der.nul())] }, inter, [inter], false, 'Estensioni'],
  };
  put('root.pem', io.pemOf(root.cert));
  /* 2.5.29.32.0 = qualsiasi criterio: è l'insieme iniziale della RFC 5280, che OpenSSL altrimenti lascia vuoto */
  for (const [name, [profile, issuer, others, expected, group]] of Object.entries(cases)) {
    const cert = await signedAnyway(issuer, profile, key), [p] = await chain.paths(cert, [root.cert, ...others.map(o => o.cert)]), checks = await chain.validate(p, { purpose: 'serverAuth' });
    put('x.pem', io.pemOf(cert)); put('others.pem', others.map(o => io.pemOf(o.cert)).join(''));
    assert.equal(run('openssl', 'verify -purpose sslserver -policy_check -policy 2.5.29.32.0 -CAfile root.pem -untrusted others.pem x.pem'.split(' ')).ok, expected, `openssl: ${name}`);
    assert.equal(chain.verdict(checks) !== 'FAIL', expected, `${name}\n${JSON.stringify(checks.filter(c => c.status === 'FAIL'))}`);
    if (group) assert.ok(statuses(checks, group).includes('FAIL'), `${name}: ${group}`);
  }
  const leaf = await signedAnyway(inter, web, key), twin = await make('inter', 'Intermedia', root);
  const [wrong] = await chain.paths(leaf, [twin.cert, root.cert]); assert.ok(!wrong.complete && wrong.certs.length === 1);
  assert.ok(statuses(await chain.validate(wrong), 'Catena').includes('FAIL'));
  const [open] = await chain.paths(leaf, [inter.cert]), partial = await chain.validate(open); assert.deepEqual(statuses(partial, 'Catena'), ['NOT_CHECKED']); assert.notEqual(chain.verdict(partial), 'FAIL');
  /* un byte cambiato nella firma: né la radice né ciò che firma può passare per buono */
  const spoil = c => x509.parseCertificate(Uint8Array.from(c.der, (b, i) => i === c.der.length - 3 ? b ^ 1 : b));
  for (const [cert, others] of [[spoil(root.cert), []], [spoil(inter.cert), [root.cert]], [spoil(leaf), [inter.cert, root.cert]]]) {
    const [p] = await chain.paths(cert, others), checks = await chain.validate(p);
    assert.ok(statuses(checks, 'Firma').includes('FAIL') && chain.verdict(checks) === 'FAIL', cert.name);
  }
  const [first] = await chain.paths(leaf, [root.cert, twin.cert, inter.cert, leaf]); assert.deepEqual(first.certs.map(c => c.name), ['x.example.it', 'Intermedia', 'Radice']);
});

test('nome host: solo i SAN, il jolly copre un livello', async () => {
  const c = (await make('web', 'cn.example.it', null, { san: san('*.example.it, example.it, 10.0.0.1, 2001:db8::1') })).cert;
  for (const [host, ok] of [['a.example.it', true], ['A.EXAMPLE.IT.', true], ['example.it', true], ['a.b.example.it', false], ['10.0.0.1', true], ['10.0.0.2', false], ['[2001:0db8::0001]', true], ['example.com', false], ['.example.it', false], ['https://a.example.it:8443/x?y', true], ['a.example.it:443', true], ['2001:db8::1', true], ['[2001:db8::1]:443', true], ['città.example.it', true]]) assert.equal(!!chain.matchHost(c, host), ok, host);
  assert.equal(chain.matchHost((await make('web', 'cn.example.it', null)).cert, 'cn.example.it'), null);
  for (const days of [825, 826]) assert.equal(chain.inspect((await make('web', 'a.example.it', null, { san: san('a.example.it'), days })).cert).some(x => /Dura/.test(x.title)), days > 825);
});

test('ingressi strani: un errore chiaro, mai un blocco', async () => {
  const { cert, key } = await make('web', 'a.example.it', null, { san: san('a.example.it') }), pem = io.pemOf(cert);
  assert.equal((await io.load('testo prima\r\n' + pem.replace(/\n/g, '\r\n') + 'testo dopo\n' + pem)).items.length, 2);
  assert.equal((await io.load(Buffer.from('\ufeff' + pem, 'utf16le'))).items.length, 1);
  assert.equal((await io.load(CERT.b64(cert.der))).items.length, 1);
  assert.equal((await io.load(CERT.concat(cert.der, Uint8Array.of(13, 10)))).items.length, 1);
  for (const [text, message] of [['', /vuoto/], ['ciao', /Non è un certificato/], [pem.slice(0, 200), /incompleto/], [pem.replace('MII', '!!!'), /Base64/], ['-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----', /ssh-keygen/], [new Uint8Array([0xfe, 0xed, 0xfe, 0xed, 0, 0]), /keytool/]]) { const r = await io.load(text); assert.equal(r.items.length, 0); assert.match(r.errors[0], message); }
  let seed = 1; const next = n => (seed = Math.imul(seed, 1103515245) + 12345 >>> 0) % n;
  const pfx = await pkcs.buildPkcs12({ certs: [cert], key, password: 'x', legacy: true }), crl = await x509.buildCrl((await make('root', 'R', null)).cert, (await make('root', 'R', null)).key, [], 1, 1).catch(e => e);
  assert.match(crl.message, /non corrisponde/);
  for (const source of [cert.der, key.pkcs8, pfx]) for (let i = 0; i < 150; i++) {
    const bytes = Uint8Array.from(source); for (let k = 0; k <= i % 3; k++) bytes[next(bytes.length)] = next(256);
    const r = await io.load(i % 5 ? bytes : bytes.subarray(0, next(bytes.length)), 'x');
    for (const { type, obj } of r.items) if (type === 'cert') { report.text(obj); await chain.validate((await chain.paths(obj, []))[0]); }
  }
});

test('rapporti e archivi: PDF, CSV e ZIP ben formati', async () => {
  const { cert } = await make('web', 'a.example.it', null, { san: san('a.example.it') }), [p] = await chain.paths(cert, []), parts = await report.sections([cert, cert, cert], await chain.validate(p));
  const file = Buffer.from(report.pdf('Prova (è così)', parts)).toString('latin1'), xref = +file.match(/startxref\n(\d+)/)[1];
  assert.equal(file.slice(xref, xref + 4), 'xref');
  [...file.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].forEach((m, i) => assert.ok(file.startsWith(`${i + 1} 0 obj`, +m[1])));
  assert.equal(report.csv([['=1+1', 'a;b', 'c"d', -5]]), '\ufeff\'=1+1;"a;b";"c""d";-5\r\n');
  put('a.zip', report.zip([{ name: 'città/a.txt', data: CERT.enc.encode('ciao') }, { name: 'b', data: cert.der }]));
  const check = run('python3', ['-c', 'import zipfile;z=zipfile.ZipFile("a.zip");print(z.testzip(),z.namelist(),z.read("città/a.txt"))']); assert.match(check.out, /None \['città\/a\.txt', 'b'\] b'ciao'/);
  assert.equal(JSON.parse(JSON.stringify(await report.data(cert))).subjectAlternativeNames[0].value, 'a.example.it');
});
