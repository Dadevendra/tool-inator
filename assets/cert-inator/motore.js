/* Motore di Cert-inator: ASN.1, X.509, CSR, CRL, OCSP, chiavi, PKCS#7 e PKCS#12, senza librerie. Le operazioni con le chiavi
   le fa WebCrypto; qui si leggono e si scrivono i formati. Nessuna funzione tocca la rete o la pagina, così le prove girano
   anche in Node: tests/cert-inator.test.js lo confronta con OpenSSL. */
'use strict';
(function () {
const CERT = globalThis.CERT = {};
const enc = new TextEncoder();
const hex = (b, sep = '') => Array.from(b, x => x.toString(16).padStart(2, '0')).join(sep).toUpperCase();
const unhex = s => { s = s.replace(/[^0-9a-f]/gi, ''); if (s.length % 2) s = '0' + s; return Uint8Array.from(s.match(/../g) || [], h => parseInt(h, 16)); };
const concat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let p = 0; for (const x of a) { o.set(x, p); p += x.length; } return o; };
const equal = (a, b) => !!a && !!b && a.length === b.length && a.every((v, i) => v === b[i]);
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s.replace(/\s+/g, '')), c => c.charCodeAt(0));
const rand = n => crypto.getRandomValues(new Uint8Array(n));

/* ---------- parser (DER + BER indefinite) ---------- */
function parseAt(buf, pos, end, depth) {
  if (depth > 64) throw new Error('ASN.1: struttura troppo annidata');
  const start = pos;
  if (pos >= end) throw new Error('ASN.1: dati troncati');
  const first = buf[pos++];
  const cls = first >> 6, constructed = !!(first & 0x20);
  let tag = first & 0x1f;
  if (tag === 0x1f) { tag = 0; let b; do { if (pos >= end) throw new Error('ASN.1: tag troncato'); b = buf[pos++]; tag = tag * 128 + (b & 0x7f); } while (b & 0x80); }
  if (pos >= end) throw new Error('ASN.1: lunghezza mancante');
  let len = buf[pos++], indefinite = false;
  if (len === 0x80) { if (!constructed) throw new Error('ASN.1: lunghezza indefinita non valida'); indefinite = true; }
  else if (len & 0x80) { const n = len & 0x7f; if (n > 4) throw new Error('ASN.1: lunghezza non supportata'); len = 0; for (let i = 0; i < n; i++) len = len * 256 + buf[pos++]; }
  const hlen = pos - start;
  const node = { cls, constructed, tag, offset: start, hlen, depth, indefinite };
  if (indefinite) {
    node.children = [];
    for (;;) {
      if (pos + 2 > end) throw new Error('ASN.1: fine contenuto mancante');
      if (buf[pos] === 0 && buf[pos + 1] === 0) break;
      const c = parseAt(buf, pos, end, depth + 1); node.children.push(c); pos += c.raw.length;
    }
    node.len = pos - start - hlen; node.content = buf.subarray(start + hlen, pos); node.raw = buf.subarray(start, pos + 2);
  } else {
    if (pos + len > end) throw new Error('ASN.1: lunghezza oltre la fine dei dati (file incompleto o corrotto)');
    node.len = len; node.content = buf.subarray(pos, pos + len); node.raw = buf.subarray(start, pos + len);
    if (constructed) { node.children = []; let p = pos; while (p < pos + len) { const c = parseAt(buf, p, pos + len, depth + 1); node.children.push(c); p += c.raw.length; } }
  }
  return node;
}
function parse(buf, allowTrailing) {
  const n = parseAt(buf, 0, buf.length, 0);
  if (!allowTrailing && n.raw.length !== buf.length) throw new Error('ASN.1: byte in eccesso dopo la struttura');
  return n;
}
/* OCTET STRING anche costruita (BER) */
const octets = n => n.constructed ? concat(...n.children.map(octets)) : n.content;
const readOid = c => {
  if (!c.length) return '';
  const out = []; let v = 0n;
  for (let i = 0; i < c.length; i++) {
    v = v * 128n + BigInt(c[i] & 0x7f);
    if (!(c[i] & 0x80)) { if (!out.length) { const f = v < 80n ? v / 40n : 2n; out.push(f, v - f * 40n); } else out.push(v); v = 0n; }
  }
  return out.join('.');
};
const readInt = c => { let v = 0n; for (const b of c) v = (v << 8n) | BigInt(b); if (c.length && c[0] & 0x80) v -= 1n << BigInt(8 * c.length); return v; };
const readString = n => {
  const c = octets(n);
  if (n.tag === 30) { let s = ''; for (let i = 0; i + 1 < c.length; i += 2) s += String.fromCharCode(c[i] << 8 | c[i + 1]); return s; }
  if (n.tag === 28) { let s = ''; for (let i = 0; i + 3 < c.length; i += 4) s += String.fromCodePoint((c[i] << 24 | c[i + 1] << 16 | c[i + 2] << 8 | c[i + 3]) >>> 0); return s; }
  if (n.tag === 12) return new TextDecoder().decode(c);
  return String.fromCharCode(...c);
};
const readTime = n => {
  const s = String.fromCharCode(...n.content);
  const m = n.tag === 23 ? /^(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?(Z|[+-]\d{4})$/.exec(s) : /^(\d{4})(\d\d)(\d\d)(\d\d)(\d\d)(\d\d)?(?:\.\d+)?(Z|[+-]\d{4})$/.exec(s);
  if (!m) throw new Error('Data ASN.1 non valida: ' + s);
  let y = +m[1]; if (n.tag === 23) y += y < 50 ? 2000 : 1900;
  const d = new Date(Date.UTC(2000, +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0))); d.setUTCFullYear(y);
  if (m[7] !== 'Z') d.setTime(d.getTime() - (m[7][0] === '+' ? 1 : -1) * (+m[7].slice(1, 3) * 60 + +m[7].slice(3)) * 60000);
  return d;
};

/* ---------- encoder ---------- */
const lenBytes = n => { if (n < 128) return [n]; const o = []; while (n) { o.unshift(n & 255); n = Math.floor(n / 256); } return [0x80 | o.length, ...o]; };
const tlv = (tagByte, content) => concat(Uint8Array.from([tagByte, ...lenBytes(content.length)]), content);
const der = {
  tlv,
  seq: (...a) => tlv(0x30, concat(...a)),
  set: (...a) => tlv(0x31, concat(...a.slice().sort(cmpBytes))),
  int: v => {
    if (v instanceof Uint8Array) { let i = 0; while (i < v.length - 1 && v[i] === 0) i++; v = v.subarray(i); return tlv(2, v[0] & 0x80 ? concat(Uint8Array.of(0), v) : v); }
    v = BigInt(v); const o = [];
    if (v >= 0n) { do { o.unshift(Number(v & 255n)); v >>= 8n; } while (v); if (o[0] & 0x80) o.unshift(0); }
    else { do { o.unshift(Number(v & 255n)); v >>= 8n; } while (v !== -1n); if (!(o[0] & 0x80)) o.unshift(255); }
    return tlv(2, Uint8Array.from(o));
  },
  enumerated: v => tlv(10, Uint8Array.of(v)),
  bool: v => tlv(1, Uint8Array.of(v ? 255 : 0)),
  nul: () => Uint8Array.of(5, 0),
  oid: s => {
    if (!/^[0-2](\.\d+)+$/.test(s)) throw new Error('OID non valido: ' + s);
    const p = s.split('.').map(BigInt); const out = [];
    for (let v of [p[0] * 40n + p[1], ...p.slice(2)]) { const t = [Number(v & 127n)]; v >>= 7n; while (v) { t.unshift(Number(v & 127n) | 128); v >>= 7n; } out.push(...t); }
    return tlv(6, Uint8Array.from(out));
  },
  octet: b => tlv(4, b),
  bits: (b, unused = 0) => tlv(3, concat(Uint8Array.of(unused), b)),
  namedBits: flags => { let last = flags.lastIndexOf(true); if (last < 0) return tlv(3, Uint8Array.of(0)); const b = new Uint8Array((last >> 3) + 1); flags.forEach((f, i) => { if (f) b[i >> 3] |= 128 >> (i & 7); }); return tlv(3, concat(Uint8Array.of(7 - (last & 7)), b)); },
  utf8: s => tlv(12, enc.encode(s)),
  printable: s => tlv(19, enc.encode(s)),
  ia5: s => { if (/[^\x00-\x7f]/.test(s)) throw new Error('Il valore "' + s + '" contiene caratteri non ASCII (usare punycode per i domini internazionali)'); return tlv(22, enc.encode(s)); },
  bmp: s => { const b = []; for (let i = 0; i < s.length; i++) b.push(s.charCodeAt(i) >> 8, s.charCodeAt(i) & 255); return tlv(30, Uint8Array.from(b)); },
  time: d => {
    const p = n => String(n).padStart(2, '0'), y = d.getUTCFullYear();
    const rest = p(d.getUTCMonth() + 1) + p(d.getUTCDate()) + p(d.getUTCHours()) + p(d.getUTCMinutes()) + p(d.getUTCSeconds()) + 'Z';
    return y >= 1950 && y < 2050 ? tlv(23, enc.encode(p(y % 100) + rest)) : tlv(24, enc.encode(y + rest));
  },
  explicit: (n, ...a) => tlv(0xa0 | n, concat(...a)),
  implicit: (n, encoded, constructed) => { const o = Uint8Array.from(encoded); o[0] = 0x80 | (constructed || (o[0] & 0x20) ? 0x20 : 0) | n; return o; },
};
function cmpBytes(a, b) { for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i]; return a.length - b.length; }
Object.assign(CERT, { enc, hex, unhex, concat, equal, b64, unb64, rand, parse, parseAt, octets, readOid, readInt, readString, readTime, der });

CERT.OID = {};
`2.5.4.3 CN commonName|2.5.4.4 SN surname|2.5.4.5 serialNumber serialNumber|2.5.4.6 C countryName|2.5.4.7 L localityName|2.5.4.8 ST stateOrProvinceName|2.5.4.9 street streetAddress|2.5.4.10 O organizationName|2.5.4.11 OU organizationalUnitName|2.5.4.12 title title|2.5.4.13 description description|2.5.4.15 businessCategory businessCategory|2.5.4.17 postalCode postalCode|2.5.4.42 GN givenName|2.5.4.46 dnQualifier dnQualifier|2.5.4.65 pseudonym pseudonym|2.5.4.97 organizationIdentifier organizationIdentifier|1.2.840.113549.1.9.1 emailAddress emailAddress|0.9.2342.19200300.100.1.1 UID userId|0.9.2342.19200300.100.1.25 DC domainComponent|1.3.6.1.4.1.311.60.2.1.1 jurisdictionL jurisdictionLocality|1.3.6.1.4.1.311.60.2.1.2 jurisdictionST jurisdictionState|1.3.6.1.4.1.311.60.2.1.3 jurisdictionC jurisdictionCountry`.split('|').forEach(s => { const [o, short, long] = s.split(' '); CERT.OID[o] = long; (CERT.DN_SHORT = CERT.DN_SHORT || {})[o] = short; });
`1.2.840.113549.1.1.1 rsaEncryption|1.2.840.113549.1.1.2 md2WithRSAEncryption|1.2.840.113549.1.1.4 md5WithRSAEncryption|1.2.840.113549.1.1.5 sha1WithRSAEncryption|1.2.840.113549.1.1.7 RSAES-OAEP|1.2.840.113549.1.1.8 mgf1|1.2.840.113549.1.1.10 rsassaPss|1.2.840.113549.1.1.11 sha256WithRSAEncryption|1.2.840.113549.1.1.12 sha384WithRSAEncryption|1.2.840.113549.1.1.13 sha512WithRSAEncryption|1.2.840.113549.1.1.14 sha224WithRSAEncryption|1.2.840.10045.2.1 id-ecPublicKey|1.2.840.10045.3.1.7 prime256v1 (P-256)|1.3.132.0.34 secp384r1 (P-384)|1.3.132.0.35 secp521r1 (P-521)|1.3.132.0.10 secp256k1|1.3.36.3.3.2.8.1.1.7 brainpoolP256r1|1.3.36.3.3.2.8.1.1.11 brainpoolP384r1|1.3.36.3.3.2.8.1.1.13 brainpoolP512r1|1.2.840.10045.4.1 ecdsa-with-SHA1|1.2.840.10045.4.3.1 ecdsa-with-SHA224|1.2.840.10045.4.3.2 ecdsa-with-SHA256|1.2.840.10045.4.3.3 ecdsa-with-SHA384|1.2.840.10045.4.3.4 ecdsa-with-SHA512|1.3.101.110 X25519|1.3.101.111 X448|1.3.101.112 Ed25519|1.3.101.113 Ed448|1.2.840.10040.4.1 dsa|1.2.840.10040.4.3 dsa-with-SHA1|2.16.840.1.101.3.4.3.2 dsa-with-SHA256|1.3.14.3.2.26 sha1|2.16.840.1.101.3.4.2.1 sha256|2.16.840.1.101.3.4.2.2 sha384|2.16.840.1.101.3.4.2.3 sha512|1.2.840.113549.2.5 md5|
2.5.29.9 Subject Directory Attributes|2.5.29.14 Subject Key Identifier|2.5.29.15 Key Usage|2.5.29.16 Private Key Usage Period|2.5.29.17 Subject Alternative Name|2.5.29.18 Issuer Alternative Name|2.5.29.19 Basic Constraints|2.5.29.20 CRL Number|2.5.29.21 CRL Reason Code|2.5.29.24 Invalidity Date|2.5.29.27 Delta CRL Indicator|2.5.29.28 Issuing Distribution Point|2.5.29.29 Certificate Issuer|2.5.29.30 Name Constraints|2.5.29.31 CRL Distribution Points|2.5.29.32 Certificate Policies|2.5.29.33 Policy Mappings|2.5.29.35 Authority Key Identifier|2.5.29.36 Policy Constraints|2.5.29.37 Extended Key Usage|2.5.29.46 Freshest CRL|2.5.29.54 Inhibit Any Policy|2.5.29.32.0 anyPolicy|2.5.29.37.0 anyExtendedKeyUsage|1.3.6.1.5.5.7.1.1 Authority Information Access|1.3.6.1.5.5.7.1.3 Qualified Certificate Statements|1.3.6.1.5.5.7.1.11 Subject Information Access|1.3.6.1.5.5.7.1.24 TLS Feature (Must-Staple)|1.3.6.1.5.5.7.48.1 OCSP|1.3.6.1.5.5.7.48.2 CA Issuers|1.3.6.1.5.5.7.48.3 Time Stamping (SIA)|1.3.6.1.5.5.7.48.5 CA Repository|1.3.6.1.5.5.7.48.1.1 OCSP Basic Response|1.3.6.1.5.5.7.48.1.2 OCSP Nonce|1.3.6.1.5.5.7.48.1.5 OCSP No Check|1.3.6.1.5.5.7.2.1 CPS|1.3.6.1.5.5.7.2.2 User Notice|
1.3.6.1.5.5.7.3.1 TLS Web Server Authentication|1.3.6.1.5.5.7.3.2 TLS Web Client Authentication|1.3.6.1.5.5.7.3.3 Code Signing|1.3.6.1.5.5.7.3.4 E-mail Protection|1.3.6.1.5.5.7.3.5 IPsec End System|1.3.6.1.5.5.7.3.6 IPsec Tunnel|1.3.6.1.5.5.7.3.7 IPsec User|1.3.6.1.5.5.7.3.8 Time Stamping|1.3.6.1.5.5.7.3.9 OCSP Signing|1.3.6.1.5.5.7.3.17 IPsec IKE|1.3.6.1.5.5.7.3.36 Document Signing|1.3.6.1.5.5.8.2.2 IKE Intermediate|1.3.6.1.4.1.311.10.3.12 Microsoft Document Signing|1.3.6.1.4.1.311.10.3.4 Microsoft Encrypting File System|1.3.6.1.4.1.311.20.2.2 Microsoft Smartcard Logon|1.2.840.113583.1.1.5 Adobe PDF Signing|
2.16.840.1.113730.1.1 Netscape Cert Type|2.16.840.1.113730.1.13 Netscape Comment|1.3.6.1.4.1.311.20.2 Microsoft Certificate Template Name|1.3.6.1.4.1.311.21.1 Microsoft CA Version|1.3.6.1.4.1.311.21.7 Microsoft Certificate Template Info|1.3.6.1.4.1.311.21.10 Microsoft Application Policies|1.3.6.1.4.1.311.20.2.3 Microsoft UPN|1.3.6.1.4.1.11129.2.4.2 CT Precertificate SCTs|1.3.6.1.4.1.11129.2.4.3 CT Precertificate Poison|
2.23.140.1.1 CA/B EV|2.23.140.1.2.1 CA/B Domain Validated|2.23.140.1.2.2 CA/B Organization Validated|2.23.140.1.2.3 CA/B Individual Validated|1.3.6.1.4.1.44947.1.1.1 ISRG Domain Validated|
1.2.840.113549.1.7.1 pkcs7-data|1.2.840.113549.1.7.2 pkcs7-signedData|1.2.840.113549.1.7.6 pkcs7-encryptedData|1.2.840.113549.1.9.3 contentType|1.2.840.113549.1.9.4 messageDigest|1.2.840.113549.1.9.14 extensionRequest|1.2.840.113549.1.9.7 challengePassword|1.2.840.113549.1.9.2 unstructuredName|1.2.840.113549.1.9.20 friendlyName|1.2.840.113549.1.9.21 localKeyID|1.2.840.113549.1.9.22.1 x509Certificate|1.2.840.113549.1.12.10.1.1 keyBag|1.2.840.113549.1.12.10.1.2 pkcs8ShroudedKeyBag|1.2.840.113549.1.12.10.1.3 certBag|1.2.840.113549.1.12.10.1.4 crlBag|1.2.840.113549.1.12.10.1.6 safeContentsBag|1.2.840.113549.1.12.1.3 pbeWithSHA1And3-KeyTripleDES-CBC|1.2.840.113549.1.12.1.4 pbeWithSHA1And2-KeyTripleDES-CBC|1.2.840.113549.1.12.1.5 pbeWithSHA1And128BitRC2-CBC|1.2.840.113549.1.12.1.6 pbeWithSHA1And40BitRC2-CBC|1.2.840.113549.1.5.12 PBKDF2|1.2.840.113549.1.5.13 PBES2|1.2.840.113549.2.7 hmacWithSHA1|1.2.840.113549.2.9 hmacWithSHA256|1.2.840.113549.2.10 hmacWithSHA384|1.2.840.113549.2.11 hmacWithSHA512|1.2.840.113549.3.7 des-EDE3-CBC|2.16.840.1.101.3.4.1.2 aes-128-CBC|2.16.840.1.101.3.4.1.22 aes-192-CBC|2.16.840.1.101.3.4.1.42 aes-256-CBC`.split('|').forEach(s => { s = s.trim(); if (!s) return; const i = s.indexOf(' '); CERT.OID[s.slice(0, i)] = s.slice(i + 1); });
CERT.oidName = o => CERT.OID[o] || o;

/* Algoritmi non presenti in WebCrypto, necessari per leggere file legacy (PEM cifrati e PKCS#12 di vecchia generazione) */
(() => {
const { concat } = CERT;
function md5(data) {
  const s = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);
  const n = ((data.length + 8 >> 6) + 1) * 64, m = new Uint8Array(n); m.set(data); m[data.length] = 128;
  const dv = new DataView(m.buffer); dv.setUint32(n - 8, (data.length * 8) >>> 0, true); dv.setUint32(n - 4, Math.floor(data.length / 0x20000000), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let off = 0; off < n; off += 64) {
    let a = a0, b = b0, c = c0, d = d0;
    for (let i = 0; i < 64; i++) {
      let f, g;
      if (i < 16) { f = (b & c) | (~b & d); g = i; } else if (i < 32) { f = (d & b) | (~d & c); g = (5 * i + 1) % 16; }
      else if (i < 48) { f = b ^ c ^ d; g = (3 * i + 5) % 16; } else { f = c ^ (b | ~d); g = (7 * i) % 16; }
      const t = d; d = c; c = b; const x = (a + f + K[i] + dv.getUint32(off + 4 * g, true)) >>> 0;
      b = (b + ((x << s[i]) | (x >>> (32 - s[i])))) >>> 0; a = t;
    }
    a0 = (a0 + a) >>> 0; b0 = (b0 + b) >>> 0; c0 = (c0 + c) >>> 0; d0 = (d0 + d) >>> 0;
  }
  const out = new Uint8Array(16), o = new DataView(out.buffer);
  [a0, b0, c0, d0].forEach((v, i) => o.setUint32(4 * i, v, true)); return out;
}
/* SHA-1 e SHA-256 sincrone: la derivazione di PKCS#12 le ripete anche 100.000 volte, e passando ogni volta da WebCrypto durerebbe secondi */
function padded(data) {
  const n = ((data.length + 8 >> 6) + 1) * 64, m = new Uint8Array(n); m.set(data); m[data.length] = 128;
  const v = new DataView(m.buffer); v.setUint32(n - 4, data.length * 8); return v;
}
const words = h => { const o = new Uint8Array(h.length * 4), v = new DataView(o.buffer); h.forEach((x, i) => v.setUint32(4 * i, x)); return o; };
const W = new Int32Array(80), rot = (x, n) => x << n | x >>> 32 - n;
function sha1(data) {
  const v = padded(data), h = new Int32Array([0x67452301, 0xefcdab89, 0x98badcfe, 0x10325476, 0xc3d2e1f0]);
  for (let at = 0; at < v.byteLength; at += 64) {
    let [a, b, c, d, e] = h;
    for (let i = 0; i < 80; i++) {
      W[i] = i < 16 ? v.getInt32(at + 4 * i) : rot(W[i - 3] ^ W[i - 8] ^ W[i - 14] ^ W[i - 16], 1);
      const t = rot(a, 5) + e + W[i] + (i < 20 ? (b & c | ~b & d) + 0x5a827999 : i < 40 ? (b ^ c ^ d) + 0x6ed9eba1 : i < 60 ? (b & c | b & d | c & d) + 0x8f1bbcdc : (b ^ c ^ d) + 0xca62c1d6) | 0;
      e = d; d = c; c = rot(b, 30); b = a; a = t;
    }
    h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e;
  }
  return words(h);
}
const PRIMES = []; for (let n = 2; PRIMES.length < 64; n++) if (PRIMES.every(q => n % q)) PRIMES.push(n);
const fraction = x => (x % 1) * 2 ** 32 | 0, K256 = Int32Array.from(PRIMES, q => fraction(Math.cbrt(q)));
function sha256(data) {
  const v = padded(data), H = Int32Array.from(PRIMES.slice(0, 8), q => fraction(Math.sqrt(q)));
  for (let at = 0; at < v.byteLength; at += 64) {
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      if (i < 16) W[i] = v.getInt32(at + 4 * i);
      else { const x = W[i - 15], y = W[i - 2]; W[i] = W[i - 16] + (rot(x, 25) ^ rot(x, 14) ^ x >>> 3) + W[i - 7] + (rot(y, 15) ^ rot(y, 13) ^ y >>> 10); }
      const t = h + (rot(e, 26) ^ rot(e, 21) ^ rot(e, 7)) + (e & f ^ ~e & g) + K256[i] + W[i] | 0, u = (rot(a, 30) ^ rot(a, 19) ^ rot(a, 10)) + (a & b ^ a & c ^ b & c) | 0;
      h = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0;
    }
    [a, b, c, d, e, f, g, h].forEach((x, i) => { H[i] += x; });
  }
  return words(H);
}
/* DES / 3DES */
const T = s => s.split(' ').map(Number);
const IP = T('58 50 42 34 26 18 10 2 60 52 44 36 28 20 12 4 62 54 46 38 30 22 14 6 64 56 48 40 32 24 16 8 57 49 41 33 25 17 9 1 59 51 43 35 27 19 11 3 61 53 45 37 29 21 13 5 63 55 47 39 31 23 15 7');
const FP = []; IP.forEach((v, i) => FP[v - 1] = i + 1);
const E = T('32 1 2 3 4 5 4 5 6 7 8 9 8 9 10 11 12 13 12 13 14 15 16 17 16 17 18 19 20 21 20 21 22 23 24 25 24 25 26 27 28 29 28 29 30 31 32 1');
const P = T('16 7 20 21 29 12 28 17 1 15 23 26 5 18 31 10 2 8 24 14 32 27 3 9 19 13 30 6 22 11 4 25');
const PC1 = T('57 49 41 33 25 17 9 1 58 50 42 34 26 18 10 2 59 51 43 35 27 19 11 3 60 52 44 36 63 55 47 39 31 23 15 7 62 54 46 38 30 22 14 6 61 53 45 37 29 21 13 5 28 20 12 4');
const PC2 = T('14 17 11 24 1 5 3 28 15 6 21 10 23 19 12 4 26 8 16 7 27 20 13 2 41 52 31 37 47 55 30 40 51 45 33 48 44 49 39 56 34 53 46 42 50 36 29 32');
const SH = T('1 1 2 2 2 2 2 2 1 2 2 2 2 2 2 1');
const S = ['e4d12fb83a6c5907 0f74e2d1a6cb9538 41e8d62bfc973a50 fc8249175b3ea06d','f18e6b34972dc05a 3d47f28ec01a69b5 0e7ba4d158c6932f d8a13f42b67c05e9','a09e63f51dc7b428 d709346a285ecbf1 d6498f30b12c5ae7 1ad069874fe3b52c','7de3069a1285bc4f d8b56f03472c1ae9 a690cb7df13e5284 3f06a1d8945bc72e','2c417ab6853fd0e9 eb2c47d150fa3986 421bad78f9c5630e b8c71e2d6f09a453','c1af92680d34e75b af427c9561de0b38 9ef528c3704a1db6 432c95fabe17608d','4b2ef08d3c975a61 d0b7491ae35c2f86 14bdc37eaf680592 6bd814a7950fe23c','d2846fb1a93e50c7 1fd8a374c56b0e92 7b419ce206adf358 21e74a8dfc90356b'].map(s => Array.from(s.replace(/ /g, ''), c => parseInt(c, 16)));
const toBits = b => { const o = []; for (const x of b) for (let i = 7; i >= 0; i--) o.push((x >> i) & 1); return o; };
const perm = (b, t) => t.map(i => b[i - 1]);
function subkeys(key) {
  const k = perm(toBits(key), PC1); let c = k.slice(0, 28), d = k.slice(28);
  return SH.map(s => { c = c.slice(s).concat(c.slice(0, s)); d = d.slice(s).concat(d.slice(0, s)); return perm(c.concat(d), PC2); });
}
function desBlock(bits, ks) {
  const b = perm(bits, IP); let l = b.slice(0, 32), r = b.slice(32);
  for (const k of ks) {
    const x = perm(r, E).map((v, i) => v ^ k[i]), s = [];
    for (let j = 0; j < 8; j++) { const q = x.slice(6 * j, 6 * j + 6); const v = S[j][(q[0] * 2 + q[5]) * 16 + q[1] * 8 + q[2] * 4 + q[3] * 2 + q[4]]; s.push(v >> 3 & 1, v >> 2 & 1, v >> 1 & 1, v & 1); }
    const f = perm(s, P); [l, r] = [r, l.map((v, i) => v ^ f[i])];
  }
  return perm(r.concat(l), FP);
}
const fromBits = b => Uint8Array.from({ length: b.length / 8 }, (_, i) => b.slice(8 * i, 8 * i + 8).reduce((a, v) => a * 2 + v, 0));
function cbc(data, iv, decrypt, block) {
  if (!decrypt) { const p = 8 - data.length % 8; data = concat(data, new Uint8Array(p).fill(p)); }
  if (data.length % 8 || !data.length) throw new Error('Dati cifrati di lunghezza non valida');
  const out = new Uint8Array(data.length); let prev = iv;
  for (let i = 0; i < data.length; i += 8) {
    const cur = data.slice(i, i + 8);
    if (decrypt) { const d = block(cur); for (let j = 0; j < 8; j++) out[i + j] = d[j] ^ prev[j]; prev = cur; }
    else { prev = block(cur.map((v, j) => v ^ prev[j])); out.set(prev, i); }
  }
  if (!decrypt) return out;
  const p = out[out.length - 1];
  if (p < 1 || p > 8 || out.slice(out.length - p).some(v => v !== p)) throw new Error('Password errata o dati corrotti (padding non valido)');
  return out.slice(0, out.length - p);
}
function des3(data, key, iv, decrypt) {
  if (key.length === 16) key = concat(key, key.subarray(0, 8));
  const k = [0, 8, 16].map(o => subkeys(key.subarray(o, o + 8)));
  const rev = k.map(x => x.slice().reverse());
  const block = decrypt ? b => fromBits(desBlock(desBlock(desBlock(toBits(b), rev[2]), k[1]), rev[0]))
                        : b => fromBits(desBlock(desBlock(desBlock(toBits(b), k[0]), rev[1]), k[2]));
  return cbc(data, iv, decrypt, block);
}
const PITABLE = CERT.unhex('d978f9c419ddb5ed28e9fd794aa0d89dc67e37832b76538e624c6488448bfba2179a59f587b34f1361456d8d09817d32bd8f40eb86b77b0bf09521225c6b4e8254d66593ce60b21c7356c014a78cf1dc1275ca1f3bbee4d1423dd430a33cb6266fbf0eda4669075727f21d9bbc944303f811c7f690ef3ee706c3d52fc8661ed708e8eade8052eef784aa72ac354d6a2a961ad2715a1549744b9fd05e0418a4ecc2e0416e0f51cbcc2491af50a1f47039997c3a8523b8b47afc02365b255597312d5dfa98e38a92ae05df2910676cbac9d300e6cfe19ea82c6316013f58e289a90d38341bab33ffb0bb480c5fb9b1cd2ec5f3db47e5a59c770aa62068fe7fc1ad');
function rc2(data, key, iv, effBits, decrypt) {
  const L = new Uint8Array(128); L.set(key); const T0 = key.length, T8 = (effBits + 7) >> 3, TM = 255 % (1 << (8 + effBits - 8 * T8));
  for (let i = T0; i < 128; i++) L[i] = PITABLE[(L[i - 1] + L[i - T0]) & 255];
  L[128 - T8] = PITABLE[L[128 - T8] & TM];
  for (let i = 127 - T8; i >= 0; i--) L[i] = PITABLE[L[i + 1] ^ L[i + T8]];
  const K = Array.from({ length: 64 }, (_, i) => L[2 * i] | L[2 * i + 1] << 8), s = [1, 2, 3, 5];
  const rol = (v, n) => ((v << n) | (v >>> (16 - n))) & 0xffff;
  const dec = b => {
    const R = [0, 1, 2, 3].map(i => b[2 * i] | b[2 * i + 1] << 8); let j = 63;
    for (let r = 15; r >= 0; r--) {
      for (let i = 3; i >= 0; i--) { R[i] = rol(R[i], 16 - s[i]); R[i] = (R[i] - K[j--] - (R[(i + 3) % 4] & R[(i + 2) % 4]) - (~R[(i + 3) % 4] & R[(i + 1) % 4])) & 0xffff; }
      if (r === 11 || r === 5) for (let i = 3; i >= 0; i--) R[i] = (R[i] - K[R[(i + 3) % 4] & 63]) & 0xffff;
    }
    return Uint8Array.from(R.flatMap(v => [v & 255, v >> 8]));
  };
  if (!decrypt) throw new Error('RC2 è supportato solo in lettura');
  return cbc(data, iv, true, dec);
}
CERT.legacy = { md5, 'SHA-1': sha1, 'SHA-256': sha256, des3, rc2 };
})();

(() => {
const { der, parse, concat, equal, readOid, readInt, hex, b64, unb64, rand, enc } = CERT;
const subtle = () => crypto.subtle;
const CURVES = { '1.2.840.10045.3.1.7': ['P-256', 256, 32], '1.3.132.0.34': ['P-384', 384, 48], '1.3.132.0.35': ['P-521', 521, 66] };
const O = { rsa: '1.2.840.113549.1.1.1', ec: '1.2.840.10045.2.1', ed: '1.3.101.112', pss: '1.2.840.113549.1.1.10' };
const bitLength = bytes => { let i = 0; while (i < bytes.length && !bytes[i]) i++; if (i === bytes.length) return 0; return (bytes.length - i - 1) * 8 + bytes[i].toString(2).length; };

function spkiInfo(spki) {
  const n = parse(spki); const [alg, key] = n.children;
  const oid = readOid(alg.children[0].content), data = key.content.subarray(1);
  const info = { algOid: oid, alg: CERT.oidName(oid), bits: null, keyBytes: data };
  if (oid === O.rsa || oid === O.pss) {
    const r = parse(data); info.alg = oid === O.rsa ? 'RSA' : 'RSA-PSS';
    info.n = r.children[0].content; info.e = readInt(r.children[1].content); info.bits = bitLength(info.n);
  } else if (oid === O.ec) {
    const c = alg.children[1] && alg.children[1].tag === 6 ? readOid(alg.children[1].content) : null;
    info.alg = 'EC'; info.curveOid = c; info.curve = CURVES[c] ? CURVES[c][0] : (c ? CERT.oidName(c) : 'parametri espliciti');
    info.bits = CURVES[c] ? CURVES[c][1] : Math.floor((data.length - 1) / 2) * 8; info.point = data;
  } else if (oid === O.ed) { info.alg = 'Ed25519'; info.bits = 256; }
  return info;
}
const keyLabel = i => i.alg === 'EC' ? 'ECDSA ' + i.curve : i.alg === 'Ed25519' ? 'Ed25519' : i.alg + ' ' + (i.bits || '?') + ' bit';

const rsaSpki = (n, e) => der.seq(der.seq(der.oid(O.rsa), der.nul()), der.bits(der.seq(n, e)));
const ecSpki = (oid, point) => der.seq(der.seq(der.oid(O.ec), der.oid(oid)), der.bits(point));
const edSpki = x => der.seq(der.seq(der.oid(O.ed)), der.bits(x));
const b64url = s => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));

/* da PKCS#8 in chiaro a oggetto chiave */
async function fromPkcs8(p8) {
  const n = parse(p8);
  if (!n.children || n.children.length < 3 || n.children[0].tag !== 2 || n.children[2].tag !== 4) throw new Error('Struttura PKCS#8 non valida');
  const alg = n.children[1], oid = readOid(alg.children[0].content), inner = n.children[2].content;
  let spki = null;
  if (oid === O.rsa || oid === O.pss) { const r = parse(inner); spki = rsaSpki(r.children[1].raw, r.children[2].raw); }
  else if (oid === O.ec) {
    const c = readOid(alg.children[1].content), k = parse(inner);
    const pub = k.children.find(x => x.cls === 2 && x.tag === 1);
    if (pub) spki = ecSpki(c, pub.children[0].content.subarray(1));
    else if (CURVES[c]) { const key = await subtle().importKey('pkcs8', p8, { name: 'ECDSA', namedCurve: CURVES[c][0] }, true, ['sign']); const j = await subtle().exportKey('jwk', key); spki = ecSpki(c, concat(Uint8Array.of(4), b64url(j.x), b64url(j.y))); }
  } else if (oid === O.ed) {
    const key = await subtle().importKey('pkcs8', p8, { name: 'Ed25519' }, true, ['sign']);
    spki = edSpki(b64url((await subtle().exportKey('jwk', key)).x));
  }
  if (!spki) throw new Error('Algoritmo di chiave non supportato: ' + CERT.oidName(oid));
  if (oid === O.pss) p8 = der.seq(der.int(0), der.seq(der.oid(O.rsa), der.nul()), der.octet(inner));
  return { pkcs8: Uint8Array.from(p8), spki, info: spkiInfo(spki) };
}
/* la stessa chiave RSA può essere dichiarata come RSA o RSA-PSS: conta il contenuto, non l'etichetta */
const sameKey = (a, b) => { const [x, y] = [a, b].map(k => parse(k).children); return equal(x[1].content, y[1].content) && (equal(x[0].raw, y[0].raw) || [a, b].every(k => spkiInfo(k).alg.startsWith('RSA'))); };
const fromSpki = spki => ({ pkcs8: null, spki: Uint8Array.from(spki), info: spkiInfo(spki) });
const fromPkcs1Private = d => fromPkcs8(der.seq(der.int(0), der.seq(der.oid(O.rsa), der.nul()), der.octet(d)));
function fromPkcs1Public(d) { const r = parse(d); return fromSpki(rsaSpki(r.children[0].raw, r.children[1].raw)); }
function fromSec1(d, curve) {
  const k = parse(d); const p = k.children.find(x => x.cls === 2 && x.tag === 0);
  const c = p ? readOid(p.children[0].content) : curve;
  if (!c) throw new Error('Chiave EC senza indicazione della curva');
  const pub = k.children.find(x => x.cls === 2 && x.tag === 1);
  return fromPkcs8(der.seq(der.int(0), der.seq(der.oid(O.ec), der.oid(c)), der.octet(der.seq(der.int(1), k.children[1].raw, ...(pub ? [pub.raw] : [])))));
}
function toTraditional(key) {
  if (!key.pkcs8) throw new Error('Chiave privata non disponibile');
  const n = parse(key.pkcs8);
  if (key.info.alg === 'RSA') return { label: 'RSA PRIVATE KEY', der: n.children[2].content };
  if (key.info.alg === 'EC') {
    const k = parse(n.children[2].content); const pub = k.children.find(x => x.cls === 2 && x.tag === 1);
    return { label: 'EC PRIVATE KEY', der: der.seq(k.children[0].raw, k.children[1].raw, der.explicit(0, der.oid(key.info.curveOid)), ...(pub ? [pub.raw] : [])) };
  }
  throw new Error('Per ' + key.info.alg + ' esiste solo il formato PKCS#8');
}
async function generate(type) {
  let alg, usage = ['sign', 'verify'];
  if (/^RSA-\d+$/.test(type)) alg = { name: 'RSASSA-PKCS1-v1_5', modulusLength: +type.slice(4), publicExponent: Uint8Array.of(1, 0, 1), hash: 'SHA-256' };
  else if (/^P-(256|384|521)$/.test(type)) alg = { name: 'ECDSA', namedCurve: type };
  else if (type === 'Ed25519') alg = { name: 'Ed25519' };
  else throw new Error('Tipo di chiave sconosciuto: ' + type);
  let pair;
  try { pair = await subtle().generateKey(alg, true, usage); }
  catch (e) { throw new Error('Il browser non riesce a generare una chiave ' + type + ': ' + e.message); }
  return fromPkcs8(new Uint8Array(await subtle().exportKey('pkcs8', pair.privateKey)));
}

/* ---------- cifratura basata su password ---------- */
const HASH = { '1.3.14.3.2.26': 'SHA-1', '2.16.840.1.101.3.4.2.1': 'SHA-256', '2.16.840.1.101.3.4.2.2': 'SHA-384', '2.16.840.1.101.3.4.2.3': 'SHA-512' };
const HMAC = { '1.2.840.113549.2.7': 'SHA-1', '1.2.840.113549.2.9': 'SHA-256', '1.2.840.113549.2.10': 'SHA-384', '1.2.840.113549.2.11': 'SHA-512' };
const AES = { '2.16.840.1.101.3.4.1.2': 16, '2.16.840.1.101.3.4.1.22': 24, '2.16.840.1.101.3.4.1.42': 32 };
const MAXITER = 2e6;
async function pkcs12Kdf(hash, password, salt, iter, id, n) {
  const u = { 'SHA-1': 20, 'SHA-256': 32, 'SHA-384': 48, 'SHA-512': 64 }[hash], v = hash === 'SHA-1' || hash === 'SHA-256' ? 64 : 128;
  if (iter > MAXITER) throw new Error('Numero di iterazioni eccessivo');
  const pw = new Uint8Array(password === null ? 0 : (password.length + 1) * 2);
  if (password !== null) for (let i = 0; i < password.length; i++) { pw[2 * i] = password.charCodeAt(i) >> 8; pw[2 * i + 1] = password.charCodeAt(i) & 255; }
  const fill = x => { const len = v * Math.ceil(x.length / v), o = new Uint8Array(len); for (let i = 0; i < len; i++) o[i] = x[i % x.length]; return o; };
  const D = new Uint8Array(v).fill(id), I = concat(fill(salt), fill(pw)), out = new Uint8Array(n);
  for (let done = 0; done < n; done += u) {
    let A = concat(D, I);
    for (let i = 0; i < iter; i++) A = CERT.legacy[hash] ? CERT.legacy[hash](A) : new Uint8Array(await subtle().digest(hash, A));
    out.set(A.subarray(0, Math.min(u, n - done)), done);
    const B = new Uint8Array(v); for (let i = 0; i < v; i++) B[i] = A[i % u];
    for (let j = 0; j < I.length; j += v) { let c = 1; for (let k = v - 1; k >= 0; k--) { c += I[j + k] + B[k]; I[j + k] = c & 255; c >>= 8; } }
  }
  return out;
}
async function pbkdf2(password, salt, iterations, hash, len) {
  if (iterations > MAXITER) throw new Error('Numero di iterazioni eccessivo');
  const k = await subtle().importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  return new Uint8Array(await subtle().deriveBits({ name: 'PBKDF2', salt, iterations, hash }, k, len * 8));
}
async function aesCbc(data, key, iv, decrypt) {
  const k = await subtle().importKey('raw', key, 'AES-CBC', false, [decrypt ? 'decrypt' : 'encrypt']);
  try { return new Uint8Array(await subtle()[decrypt ? 'decrypt' : 'encrypt']({ name: 'AES-CBC', iv }, k, data)); }
  catch (e) { throw new Error('Password errata o dati corrotti'); }
}
async function pbeDecrypt(alg, data, password) {
  const oid = readOid(alg.children[0].content), p = alg.children[1];
  if (oid === '1.2.840.113549.1.5.13') {
    const [kdf, cipher] = p.children;
    if (readOid(kdf.children[0].content) !== '1.2.840.113549.1.5.12') throw new Error('Funzione di derivazione non supportata (' + CERT.oidName(readOid(kdf.children[0].content)) + ', ad esempio scrypt)');
    const kp = kdf.children[1].children, salt = kp[0].content, iter = Number(readInt(kp[1].content));
    const prf = kp.slice(2).find(x => x.tag === 16), hash = prf ? HMAC[readOid(prf.children[0].content)] : 'SHA-1';
    const co = readOid(cipher.children[0].content), iv = cipher.children[1].content;
    const len = AES[co] || (co === '1.2.840.113549.3.7' ? 24 : 0);
    if (!len || !hash) throw new Error('Cifrario non supportato: ' + CERT.oidName(co));
    const key = await pbkdf2(password, salt, iter, hash, len);
    return AES[co] ? aesCbc(data, key, iv, true) : CERT.legacy.des3(data, key, iv, true);
  }
  const t = { '1.2.840.113549.1.12.1.3': ['3des', 24], '1.2.840.113549.1.12.1.4': ['3des', 16], '1.2.840.113549.1.12.1.5': ['rc2', 16], '1.2.840.113549.1.12.1.6': ['rc2', 5] }[oid];
  if (!t) throw new Error('Algoritmo di cifratura non supportato: ' + CERT.oidName(oid));
  const salt = p.children[0].content, iter = Number(readInt(p.children[1].content));
  const key = await pkcs12Kdf('SHA-1', password, salt, iter, 1, t[1]), iv = await pkcs12Kdf('SHA-1', password, salt, iter, 2, 8);
  return t[0] === '3des' ? CERT.legacy.des3(data, key, iv, true) : CERT.legacy.rc2(data, key, iv, t[1] * 8, true);
}
/* ritorna {alg, data} */
async function pbeEncrypt(data, password, legacy) {
  if (legacy) {
    const salt = rand(8), iter = 2048;
    const key = await pkcs12Kdf('SHA-1', password, salt, iter, 1, 24), iv = await pkcs12Kdf('SHA-1', password, salt, iter, 2, 8);
    return { alg: der.seq(der.oid('1.2.840.113549.1.12.1.3'), der.seq(der.octet(salt), der.int(iter))), data: CERT.legacy.des3(data, key, iv, false) };
  }
  const salt = rand(16), iv = rand(16), iter = 600000;
  const key = await pbkdf2(password, salt, iter, 'SHA-256', 32);
  const alg = der.seq(der.oid('1.2.840.113549.1.5.13'), der.seq(
    der.seq(der.oid('1.2.840.113549.1.5.12'), der.seq(der.octet(salt), der.int(iter), der.seq(der.oid('1.2.840.113549.2.9'), der.nul()))),
    der.seq(der.oid('2.16.840.1.101.3.4.1.42'), der.octet(iv))));
  return { alg, data: await aesCbc(data, key, iv, false) };
}
async function encryptPkcs8(p8, password, legacy) {
  if (!password) throw new Error('Serve una password per cifrare la chiave');
  const r = await pbeEncrypt(p8, password, legacy);
  return der.seq(r.alg, der.octet(r.data));
}
async function decryptPkcs8(d, password) {
  const n = parse(d);
  const plain = await pbeDecrypt(n.children[0], CERT.octets(n.children[1]), password);
  try { parse(plain); } catch (e) { throw new Error('Password errata'); }
  return fromPkcs8(plain);
}
/* PEM cifrato in formato tradizionale OpenSSL (Proc-Type/DEK-Info) */
async function decryptLegacyPem(block, password) {
  const [name, ivHex] = (block.headers['DEK-Info'] || '').split(',');
  const iv = CERT.unhex(ivHex || ''), len = { 'AES-128-CBC': 16, 'AES-192-CBC': 24, 'AES-256-CBC': 32, 'DES-EDE3-CBC': 24 }[name];
  if (!len) throw new Error('Cifratura PEM non supportata: ' + (name || 'sconosciuta'));
  let key = new Uint8Array(0), prev = new Uint8Array(0);
  while (key.length < len) { prev = CERT.legacy.md5(concat(prev, enc.encode(password), iv.subarray(0, 8))); key = concat(key, prev); }
  key = key.subarray(0, len);
  const plain = name === 'DES-EDE3-CBC' ? CERT.legacy.des3(block.der, key, iv, true) : await aesCbc(block.der, key, iv, true);
  try { parse(plain); } catch (e) { throw new Error('Password errata'); }
  return block.label === 'RSA PRIVATE KEY' ? fromPkcs1Private(plain) : fromSec1(plain);
}

/* ---------- firme ---------- */
const SIG = {
  'SHA256-RSA': ['1.2.840.113549.1.1.11', 'RSA', 'SHA-256'], 'SHA384-RSA': ['1.2.840.113549.1.1.12', 'RSA', 'SHA-384'], 'SHA512-RSA': ['1.2.840.113549.1.1.13', 'RSA', 'SHA-512'], 'SHA1-RSA': ['1.2.840.113549.1.1.5', 'RSA', 'SHA-1'],
  'SHA256-RSAPSS': [O.pss, 'PSS', 'SHA-256'], 'SHA384-RSAPSS': [O.pss, 'PSS', 'SHA-384'], 'SHA512-RSAPSS': [O.pss, 'PSS', 'SHA-512'],
  'SHA256-ECDSA': ['1.2.840.10045.4.3.2', 'EC', 'SHA-256'], 'SHA384-ECDSA': ['1.2.840.10045.4.3.3', 'EC', 'SHA-384'], 'SHA512-ECDSA': ['1.2.840.10045.4.3.4', 'EC', 'SHA-512'], 'SHA1-ECDSA': ['1.2.840.10045.4.1', 'EC', 'SHA-1'],
  'Ed25519': [O.ed, 'Ed25519', null],
};
const sigChoices = info => Object.keys(SIG).filter(k => !k.startsWith('SHA1-') && (info.alg === 'RSA' ? ['RSA', 'PSS'].includes(SIG[k][1]) : info.alg === 'EC' ? SIG[k][1] === 'EC' : info.alg === SIG[k][1]));
const defaultSig = info => info.alg === 'RSA' ? 'SHA256-RSA' : info.alg === 'EC' ? (info.bits > 384 ? 'SHA512-ECDSA' : info.bits > 256 ? 'SHA384-ECDSA' : 'SHA256-ECDSA') : 'Ed25519';
const hashOid = h => Object.keys(HASH).find(k => HASH[k] === h);
const saltLenOf = h => ({ 'SHA-1': 20, 'SHA-256': 32, 'SHA-384': 48, 'SHA-512': 64 })[h];
function sigAlgId(name) {
  const s = SIG[name]; if (!s) throw new Error('Algoritmo di firma sconosciuto: ' + name);
  if (s[1] === 'RSA') return der.seq(der.oid(s[0]), der.nul());
  if (s[1] === 'PSS') { const h = der.seq(der.oid(hashOid(s[2])), der.nul()); return der.seq(der.oid(s[0]), der.seq(der.explicit(0, h), der.explicit(1, der.seq(der.oid('1.2.840.113549.1.1.8'), h)), der.explicit(2, der.int(saltLenOf(s[2]))))); }
  return der.seq(der.oid(s[0]));
}
function ecdsaRawToDer(raw) { const n = raw.length / 2; return der.seq(der.int(raw.subarray(0, n)), der.int(raw.subarray(n))); }
function ecdsaDerToRaw(sig, size) {
  const n = parse(sig), out = new Uint8Array(size * 2);
  n.children.forEach((c, i) => { let v = c.content; while (v.length > size && v[0] === 0) v = v.subarray(1); if (v.length > size) throw new Error('firma ECDSA malformata'); out.set(v, size * (i + 1) - v.length); });
  return out;
}
async function sign(key, name, data) {
  if (!key || !key.pkcs8) throw new Error('Per firmare serve la chiave privata');
  const s = SIG[name], i = key.info;
  if (!sigChoices(i).concat(['SHA1-RSA', 'SHA1-ECDSA']).includes(name)) throw new Error(name + ' non è compatibile con una chiave ' + keyLabel(i));
  const imp = s[1] === 'RSA' ? { name: 'RSASSA-PKCS1-v1_5', hash: s[2] } : s[1] === 'PSS' ? { name: 'RSA-PSS', hash: s[2] } : s[1] === 'EC' ? { name: 'ECDSA', namedCurve: i.curve } : { name: 'Ed25519' };
  const k = await subtle().importKey('pkcs8', key.pkcs8, imp, false, ['sign']);
  const alg = s[1] === 'PSS' ? { name: 'RSA-PSS', saltLength: saltLenOf(s[2]) } : s[1] === 'EC' ? { name: 'ECDSA', hash: s[2] } : { name: imp.name };
  const sig = new Uint8Array(await subtle().sign(alg, k, data));
  return s[1] === 'EC' ? ecdsaRawToDer(sig) : sig;
}
/* true = valida, false = non valida, null = non verificabile */
async function verify(algDer, spki, data, sig) {
  const a = parse(algDer), oid = readOid(a.children[0].content), info = spkiInfo(spki);
  let imp, alg;
  const name = Object.keys(SIG).find(k => SIG[k][0] === oid && SIG[k][1] !== 'PSS');
  if (oid === O.pss) {
    let hash = 'SHA-1', salt = 20;
    for (const c of (a.children[1] && a.children[1].children) || []) { if (c.tag === 0) hash = HASH[readOid(c.children[0].children[0].content)]; if (c.tag === 2) salt = Number(readInt(c.children[0].content)); }
    if (!hash) return null; if (!info.alg.startsWith('RSA')) return false;
    imp = { name: 'RSA-PSS', hash }; alg = { name: 'RSA-PSS', saltLength: salt };
  } else if (!name) return null;
  else {
    const [, type, hash] = SIG[name];
    if (type === 'RSA') { if (info.alg !== 'RSA') return false; imp = alg = { name: 'RSASSA-PKCS1-v1_5', hash }; }
    else if (type === 'EC') { if (info.alg !== 'EC') return false; const c = CURVES[info.curveOid]; if (!c) return null; imp = { name: 'ECDSA', namedCurve: c[0] }; alg = { name: 'ECDSA', hash }; try { sig = ecdsaDerToRaw(sig, c[2]); } catch (e) { return false; } }
    else { if (info.alg !== 'Ed25519') return false; imp = alg = { name: 'Ed25519' }; }
  }
  if (info.alg === 'RSA-PSS') { const k = parse(info.keyBytes).children; spki = rsaSpki(k[0].raw, k[1].raw); }
  try { const k = await subtle().importKey('spki', spki, imp, false, ['verify']); return await subtle().verify(alg, k, sig, data); }
  catch (e) { return null; }
}
const sigName = algDer => { const a = parse(algDer), oid = readOid(a.children[0].content); if (oid === O.pss) { const h = a.children[1] && a.children[1].children.find(c => c.tag === 0); return 'rsassaPss (' + (h ? CERT.oidName(readOid(h.children[0].children[0].content)) : 'sha1') + ')'; } return CERT.oidName(oid); };
const digest = async (h, d) => new Uint8Array(await subtle().digest(h, d));

CERT.keys = { spkiInfo, keyLabel, sameKey, fromPkcs8, fromSpki, fromPkcs1Private, fromPkcs1Public, fromSec1, toTraditional, generate, encryptPkcs8, decryptPkcs8, decryptLegacyPem, pbeDecrypt, pbeEncrypt, pkcs12Kdf, defaultSig, sigAlgId, sign, verify, sigName, digest, HASH };
})();

(() => {
const { der, parse, concat, equal, readOid, readInt, readString, readTime, hex, unhex, octets, enc } = CERT;

/* ---------- Distinguished Name ---------- */
const ATTR = { CN: '2.5.4.3', SN: '2.5.4.4', SERIALNUMBER: '2.5.4.5', C: '2.5.4.6', L: '2.5.4.7', ST: '2.5.4.8', S: '2.5.4.8', STREET: '2.5.4.9', O: '2.5.4.10', OU: '2.5.4.11', T: '2.5.4.12', GN: '2.5.4.42', E: '1.2.840.113549.1.9.1', EMAIL: '1.2.840.113549.1.9.1', EMAILADDRESS: '1.2.840.113549.1.9.1', DC: '0.9.2342.19200300.100.1.25', UID: '0.9.2342.19200300.100.1.1' };
const escapeDn = v => v.replace(/([,+"\\<>;])/g, '\\$1');
function parseName(node) {
  const rdns = node.children.map(set => set.children.map(atv => {
    const oid = readOid(atv.children[0].content), v = atv.children[1];
    return { oid, tag: v.tag, value: [12, 18, 19, 20, 22, 26, 28, 30].includes(v.tag) ? readString(v) : '#' + hex(v.raw) };
  }));
  const flat = rdns.flat();
  const get = o => flat.filter(a => a.oid === o).map(a => a.value).join(', ');
  return {
    der: node.raw, rdns, attrs: flat,
    str: rdns.map(r => r.map(a => (CERT.DN_SHORT[a.oid] || a.oid) + '=' + escapeDn(a.value)).join('+')).join(', '),
    /* confronto normalizzato (RFC 5280 7.1, versione semplificata) */
    norm: rdns.map(r => r.map(a => a.oid + '=' + a.value.trim().replace(/\s+/g, ' ').toLowerCase()).sort().join('+')).join('/'),
    CN: get('2.5.4.3'), O: get('2.5.4.10'), OU: get('2.5.4.11'), C: get('2.5.4.6'), ST: get('2.5.4.8'), L: get('2.5.4.7'), E: get('1.2.840.113549.1.9.1'),
  };
}
function attrValue(oid, v) {
  if (oid === '2.5.4.6') { if (!/^[A-Za-z]{2}$/.test(v)) throw new Error('Country deve essere un codice di 2 lettere (es. IT)'); return der.printable(v.toUpperCase()); }
  if (oid === '1.2.840.113549.1.9.1' || oid === '0.9.2342.19200300.100.1.25') return der.ia5(v);
  if (oid === '2.5.4.5') return der.printable(v);
  if (oid === '2.5.4.3' && v.length > 64) throw new Error('Il Common Name non può superare 64 caratteri');
  return der.utf8(v);
}
/* attrs: [[tipo, valore], ...] dove tipo è sigla o OID */
function buildName(attrs) {
  return der.seq(...attrs.filter(a => a[1] !== '' && a[1] != null).map(([k, v]) => {
    const oid = /^\d/.test(k) ? k : ATTR[k.toUpperCase()] || Object.keys(CERT.DN_SHORT).find(o => CERT.DN_SHORT[o].toLowerCase() === k.toLowerCase()); if (!oid) throw new Error('Attributo DN sconosciuto: ' + k);
    return der.set(der.seq(der.oid(oid), attrValue(oid, String(v))));
  }));
}
/* "CN=x, O=y\, z" -> [[k,v]] */
function parseDnString(s) {
  const parts = []; let cur = '', esc = false;
  for (const c of s) { if (esc) { cur += c; esc = false; } else if (c === '\\') esc = true; else if (c === ',') { parts.push(cur); cur = ''; } else cur += c; }
  parts.push(cur);
  return parts.map(p => p.trim()).filter(Boolean).map(p => { const i = p.indexOf('='); if (i < 1) throw new Error('Parte del DN senza "=": ' + p); return [p.slice(0, i).trim(), p.slice(i + 1).trim()]; });
}

/* ---------- IP ---------- */
function ipToBytes(s) {
  s = s.trim();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(s)) { const p = s.split('.').map(Number); if (p.every(x => x < 256)) return Uint8Array.from(p); }
  else if (s.includes(':')) {
    let v4 = [];
    const m = /^(.*:)(\d+\.\d+\.\d+\.\d+)$/.exec(s);
    if (m) { const b = ipToBytes(m[2]); v4 = [(b[0] << 8 | b[1]).toString(16), (b[2] << 8 | b[3]).toString(16)]; s = m[1] + v4.join(':'); }
    const halves = s.split('::');
    if (halves.length <= 2) {
      const a = halves[0] ? halves[0].split(':') : [], b = halves.length === 2 && halves[1] ? halves[1].split(':') : [];
      const fill = 8 - a.length - b.length;
      if (halves.length === 2 ? fill >= 1 : a.length === 8) {
        const g = halves.length === 2 ? [...a, ...Array(fill).fill('0'), ...b] : a;
        if (g.every(x => /^[0-9a-f]{1,4}$/i.test(x))) return Uint8Array.from(g.flatMap(x => { const n = parseInt(x, 16); return [n >> 8, n & 255]; }));
      }
    }
  }
  throw new Error('Indirizzo IP non valido: ' + s);
}
function ipFromBytes(b) {
  if (b.length === 4) return b.join('.');
  if (b.length === 16) {
    const g = []; for (let i = 0; i < 16; i += 2) g.push((b[i] << 8 | b[i + 1]).toString(16));
    let best = -1, len = 1;
    for (let i = 0; i < 8; i++) { let j = i; while (j < 8 && g[j] === '0') j++; if (j - i > len) { best = i; len = j - i; } }
    return best < 0 ? g.join(':') : g.slice(0, best).join(':') + '::' + g.slice(best + len).join(':');
  }
  if (b.length === 8 || b.length === 32) return ipFromBytes(b.subarray(0, b.length / 2)) + '/' + b.subarray(b.length / 2).reduce((n, x) => n + x.toString(2).replace(/0/g, '').length, 0);
  return hex(b, ':');
}

/* ---------- GeneralName ---------- */
const GN_TYPES = ['otherName', 'email', 'DNS', 'x400Address', 'dirName', 'ediPartyName', 'URI', 'IP', 'registeredID'];
function parseGeneralName(n) {
  const type = GN_TYPES[n.tag] || 'sconosciuto'; let value, oid;
  if (n.tag === 1 || n.tag === 2 || n.tag === 6) value = String.fromCharCode(...octets(n));
  else if (n.tag === 7) value = ipFromBytes(octets(n));
  else if (n.tag === 8) value = readOid(n.content);
  else if (n.tag === 4) value = parseName(n.children[0]).str;
  else if (n.tag === 0 && n.children) { oid = readOid(n.children[0].content); const v = n.children[1].children[0]; value = [12, 19, 22, 30].includes(v.tag) && v.cls === 0 ? readString(v) : '#' + hex(v.raw); }
  else value = '#' + hex(n.content);
  return { type, value, oid, raw: n.raw, node: n };
}
function buildGeneralName(g) {
  if (g.raw) return g.raw;
  const v = g.value.trim();
  switch (g.type) {
    case 'DNS': case 'email': case 'URI': return der.implicit({ DNS: 2, email: 1, URI: 6 }[g.type], der.ia5(v));
    case 'IP': { if (v.includes('/')) { const [ip, p] = v.split('/'); const b = ipToBytes(ip), m = new Uint8Array(b.length); if (!/^\d+$/.test(p) || +p > b.length * 8) throw new Error('Prefisso non valido: ' + v); for (let i = 0; i < +p; i++) m[i >> 3] |= 128 >> (i & 7); return der.tlv(0x87, concat(b, m)); } return der.tlv(0x87, ipToBytes(v)); }
    case 'registeredID': return der.implicit(8, der.oid(v));
    case 'dirName': return der.explicit(4, buildName(parseDnString(v)));
    case 'otherName': { const oid = g.oid || v.split(';')[0], val = g.oid ? v : v.slice(v.indexOf(';') + 1); if (!oid || !val) throw new Error('otherName: usare il formato OID;valore'); return der.tlv(0xa0, concat(der.oid(oid), der.explicit(0, der.utf8(val)))); }
  }
  throw new Error('Tipo di nome non generabile: ' + g.type);
}
const generalNames = seq => seq.children.map(parseGeneralName);
const gnText = g => (g.type === 'otherName' ? 'otherName ' + g.oid : g.type) + ':' + g.value;
function validateSan(g) {
  const v = g.value.trim();
  if (!v) return 'Valore vuoto';
  if (g.type === 'DNS') {
    if (v.length > 253) return 'Nome troppo lungo';
    if (/[^\x21-\x7e]/.test(v)) return 'Solo ASCII: convertire i nomi internazionali in punycode';
    const labels = v.replace(/\.$/, '').split('.');
    if (v.includes('*') && !(labels[0] === '*' && labels.length >= 3 && !v.slice(1).includes('*'))) return 'Wildcard ammesso solo come intera prima etichetta (es. *.esempio.it)';
    if (labels.some((l, i) => !(l === '*' && i === 0) && !/^[a-z0-9_]([a-z0-9_-]{0,61}[a-z0-9_])?$/i.test(l))) return 'Etichetta DNS non valida';
    if (/^\d+(\.\d+){3}$/.test(v)) return 'È un indirizzo IP: usare il tipo IP';
  }
  if (g.type === 'IP') { try { buildGeneralName(g); } catch (e) { return e.message; } }
  if (g.type === 'email' && !/^[^\s@]+@[^\s@]+$/.test(v)) return 'Indirizzo email non valido';
  if (g.type === 'URI' && !/^[a-z][a-z0-9+.-]*:\S+$/i.test(v)) return 'URI assoluto richiesto (es. https://…)';
  if (g.type !== 'IP') { try { buildGeneralName(g); } catch (e) { return e.message; } }
  return null;
}
/* testo libero -> lista SAN, con riconoscimento del tipo */
function parseSanText(text) {
  /* in otherName e dirName virgola e punto e virgola fanno parte del valore */
  return text.split('\n').flatMap(line => /^\s*(otherName|dirName)\s*[:=]/i.test(line) ? [line] : line.split(/[,;]+/)).map(s => s.trim()).filter(Boolean).map(s => {
    const m = /^(DNS|IP|IP Address|email|URI|RID|registeredID|dirName|otherName)\s*[:=]\s*(.+)$/i.exec(s);
    if (m) { const t = m[1].toLowerCase(); return { type: { dns: 'DNS', ip: 'IP', 'ip address': 'IP', email: 'email', uri: 'URI', rid: 'registeredID', registeredid: 'registeredID', dirname: 'dirName', othername: 'otherName' }[t], value: m[2].trim() }; }
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s) || /^urn:/i.test(s)) return { type: 'URI', value: s };
    if (/^\d+(\.\d+){3}$/.test(s) || /^[0-9a-f]*:[0-9a-f]*:[0-9a-f:.]*$/i.test(s)) return { type: 'IP', value: s };
    if (s.includes('@')) return { type: 'email', value: s };
    return { type: 'DNS', value: s };
  }).map(g => {
    if (g.type === 'DNS' && /[^\x00-\x7f]/.test(g.value)) { try { g.value = new URL('http://' + g.value).hostname; } catch (e) { /* lo segnala validateSan */ } }
    return g;
  });
}

/* ---------- Estensioni ---------- */
const KU = ['digitalSignature', 'nonRepudiation', 'keyEncipherment', 'dataEncipherment', 'keyAgreement', 'keyCertSign', 'cRLSign', 'encipherOnly', 'decipherOnly'];
const EKU = { serverAuth: '1.3.6.1.5.5.7.3.1', clientAuth: '1.3.6.1.5.5.7.3.2', codeSigning: '1.3.6.1.5.5.7.3.3', emailProtection: '1.3.6.1.5.5.7.3.4', timeStamping: '1.3.6.1.5.5.7.3.8', OCSPSigning: '1.3.6.1.5.5.7.3.9', ipsecIKE: '1.3.6.1.5.5.7.3.17', ikeIntermediate: '1.3.6.1.5.5.8.2.2', ipsecEndSystem: '1.3.6.1.5.5.7.3.5', ipsecTunnel: '1.3.6.1.5.5.7.3.6', ipsecUser: '1.3.6.1.5.5.7.3.7', documentSigning: '1.3.6.1.5.5.7.3.36', msDocumentSigning: '1.3.6.1.4.1.311.10.3.12', smartcardLogon: '1.3.6.1.4.1.311.20.2.2', anyExtendedKeyUsage: '2.5.29.37.0' };
const bitFlags = n => { const b = n.content, unused = b[0], out = []; for (let i = 0; i < (b.length - 1) * 8 - unused; i++) out.push(!!(b[1 + (i >> 3)] & 128 >> (i & 7))); return out; };
const DECODE = {
  '2.5.29.19': n => { const c = n.children; const ca = c[0] && c[0].tag === 1 ? !!c[0].content[0] : false; const p = c.find(x => x.tag === 2); return { ca, pathLen: p ? Number(readInt(p.content)) : null }; },
  '2.5.29.15': n => ({ usages: bitFlags(n).map((f, i) => f ? KU[i] : null).filter(Boolean) }),
  '2.5.29.37': n => ({ oids: n.children.map(c => readOid(c.content)) }),
  '2.5.29.14': n => ({ keyId: hex(n.content, ':') }),
  '2.5.29.35': n => { const o = {}; for (const c of n.children) { if (c.tag === 0) o.keyId = hex(c.content, ':'); if (c.tag === 1) o.issuer = c.children.map(parseGeneralName).map(gnText); if (c.tag === 2) o.serial = hex(c.content, ':'); } return o; },
  '2.5.29.17': n => ({ names: generalNames(n) }),
  '2.5.29.18': n => ({ names: generalNames(n) }),
  '2.5.29.32': n => ({ policies: n.children.map(p => ({ oid: readOid(p.children[0].content), qualifiers: (p.children[1] ? p.children[1].children : []).map(q => { const id = readOid(q.children[0].content), v = q.children[1]; if (id === '1.3.6.1.5.5.7.2.1') return { type: 'CPS', value: readString(v) }; const t = (v.children || []).find(x => x.tag !== 16); return { type: 'User Notice', value: t ? readString(t) : hex(v.raw) }; }) })) }),
  '2.5.29.33': n => ({ mappings: n.children.map(m => ({ issuer: readOid(m.children[0].content), subject: readOid(m.children[1].content) })) }),
  '2.5.29.36': n => { const o = {}; for (const c of n.children) o[c.tag === 0 ? 'requireExplicitPolicy' : 'inhibitPolicyMapping'] = Number(readInt(c.content)); return o; },
  '2.5.29.54': n => ({ skipCerts: Number(readInt(n.content)) }),
  '2.5.29.30': n => { const o = { permitted: [], excluded: [] }; for (const c of n.children) o[c.tag === 0 ? 'permitted' : 'excluded'] = c.children.map(st => parseGeneralName(st.children[0])); return o; },
  '2.5.29.31': n => decodeDps(n),
  '2.5.29.46': n => decodeDps(n),
  '1.3.6.1.5.5.7.1.1': n => ({ access: n.children.map(a => ({ method: readOid(a.children[0].content), location: parseGeneralName(a.children[1]) })) }),
  '1.3.6.1.5.5.7.1.11': n => ({ access: n.children.map(a => ({ method: readOid(a.children[0].content), location: parseGeneralName(a.children[1]) })) }),
  '1.3.6.1.5.5.7.1.24': n => ({ features: n.children.map(c => Number(readInt(c.content))) }),
  '2.5.29.20': n => ({ number: readInt(n.content).toString() }),
  '2.5.29.21': n => ({ reason: n.content[0] }),
  '2.16.840.1.113730.1.13': n => ({ comment: readString(n) }),
  '1.3.6.1.4.1.311.20.2': n => ({ comment: readString(n) }),
};
function decodeDps(n) {
  const urls = [], extra = [];
  for (const dp of n.children) for (const f of dp.children) {
    if (f.tag === 0) { for (const d of f.children) if (d.tag === 0) d.children.forEach(g => urls.push(parseGeneralName(g))); else extra.push('nome relativo'); }
    else extra.push(f.tag === 1 ? 'reasons' : 'cRLIssuer');
  }
  return { urls, extra };
}
function extensionText(e) {
  const d = e.decoded; if (!d) return e.error ? ['(estensione malformata: ' + e.error + ')', hex(e.value, ':')] : [hex(e.value, ':')];
  switch (e.oid) {
    case '2.5.29.19': return ['CA:' + (d.ca ? 'TRUE' : 'FALSE') + (d.pathLen !== null ? ', pathlen:' + d.pathLen : '')];
    case '2.5.29.15': return [d.usages.join(', ')];
    case '2.5.29.37': return d.oids.map(CERT.oidName);
    case '2.5.29.14': return [d.keyId];
    case '2.5.29.35': return [d.keyId && 'keyid:' + d.keyId, d.issuer && 'issuer: ' + d.issuer.join(', '), d.serial && 'serial: ' + d.serial].filter(Boolean);
    case '2.5.29.17': case '2.5.29.18': return d.names.map(gnText);
    case '2.5.29.32': return d.policies.flatMap(p => [CERT.oidName(p.oid) + (CERT.OID[p.oid] ? ' (' + p.oid + ')' : ''), ...p.qualifiers.map(q => '  ' + q.type + ': ' + q.value)]);
    case '2.5.29.33': return d.mappings.map(m => m.issuer + ' → ' + m.subject);
    case '2.5.29.36': return Object.entries(d).map(([k, v]) => k + ': ' + v);
    case '2.5.29.54': return ['skipCerts: ' + d.skipCerts];
    case '2.5.29.30': return [...d.permitted.map(g => 'Permesso ' + gnText(g)), ...d.excluded.map(g => 'Escluso ' + gnText(g))];
    case '2.5.29.31': case '2.5.29.46': return [...d.urls.map(gnText), ...(d.extra.length ? ['campi aggiuntivi: ' + d.extra.join(', ')] : [])];
    case '1.3.6.1.5.5.7.1.1': case '1.3.6.1.5.5.7.1.11': return d.access.map(a => CERT.oidName(a.method) + ' - ' + gnText(a.location));
    case '1.3.6.1.5.5.7.1.24': return d.features.map(f => f === 5 ? 'status_request (OCSP Must-Staple)' : f === 17 ? 'status_request_v2' : 'feature ' + f);
    case '2.5.29.20': return [d.number];
    case '2.5.29.21': return [REASONS[d.reason] || String(d.reason)];
    default: return d.comment !== undefined ? [d.comment] : [hex(e.value, ':')];
  }
}
function parseExtensions(seq) {
  return seq.children.map(x => {
    const c = x.children, oid = readOid(c[0].content), critical = c.length === 3 && !!c[1].content[0], value = octets(c[c.length - 1]);
    const e = { oid, name: CERT.oidName(oid), known: !!DECODE[oid], critical, value, raw: x.raw };
    if (DECODE[oid]) { try { e.decoded = DECODE[oid](parse(value)); } catch (err) { e.error = err.message; } }
    return e;
  });
}
const ext = (oid, critical, value) => der.seq(der.oid(oid), ...(critical ? [der.bool(true)] : []), der.octet(value));
const E = {
  basicConstraints: (ca, pathLen, critical = true) => ext('2.5.29.19', critical, der.seq(...(ca ? [der.bool(true)] : []), ...(ca && pathLen !== null && pathLen !== undefined && pathLen !== '' ? [der.int(pathLen)] : []))),
  keyUsage: (list, critical = true) => ext('2.5.29.15', critical, der.namedBits(KU.map(k => list.includes(k)))),
  extKeyUsage: (list, critical = false) => ext('2.5.29.37', critical, der.seq(...list.map(x => der.oid(EKU[x] || x)))),
  san: (names, critical = false, oid = '2.5.29.17') => ext(oid, critical, der.seq(...names.map(buildGeneralName))),
  ski: id => ext('2.5.29.14', false, der.octet(id)),
  aki: id => ext('2.5.29.35', false, der.seq(der.tlv(0x80, id))),
  policies: list => ext('2.5.29.32', false, der.seq(...list.map(p => { const [oid, cps] = p.split(/\s+/); return der.seq(der.oid(oid), ...(cps ? [der.seq(der.seq(der.oid('1.3.6.1.5.5.7.2.1'), der.ia5(cps)))] : [])); }))),
  crlDp: urls => ext('2.5.29.31', false, der.seq(...urls.map(u => der.seq(der.explicit(0, der.explicit(0, buildGeneralName({ type: 'URI', value: u }))))))),
  aia: (ocsp, issuers) => ext('1.3.6.1.5.5.7.1.1', false, der.seq(...[...ocsp.map(u => ['1.3.6.1.5.5.7.48.1', u]), ...issuers.map(u => ['1.3.6.1.5.5.7.48.2', u])].map(([m, u]) => der.seq(der.oid(m), buildGeneralName({ type: 'URI', value: u }))))),
  nameConstraints: (permitted, excluded) => ext('2.5.29.30', true, der.seq(...[[0, permitted], [1, excluded]].filter(x => x[1].length).map(([t, l]) => der.tlv(0xa0 | t, concat(...l.map(g => der.seq(buildGeneralName(g)))))))),
  mustStaple: () => ext('1.3.6.1.5.5.7.1.24', false, der.seq(der.int(5))),
};

/* ---------- Certificato ---------- */
function parseCertificate(bytes) {
  const root = parse(bytes);
  if (!root.children || root.children.length !== 3) throw new Error('Non è un certificato X.509');
  const [tbs, sigAlg, sig] = root.children;
  if (!tbs.children || sig.tag !== 3) throw new Error('Non è un certificato X.509');
  let i = 0; let version = 1;
  if (tbs.children[0].cls === 2 && tbs.children[0].tag === 0) { version = Number(readInt(tbs.children[0].children[0].content)) + 1; i = 1; }
  const [serial, innerAlg, issuer, validity, subject, spki, ...rest] = tbs.children.slice(i);
  if (!spki || serial.tag !== 2 || !validity.children || validity.children.length !== 2) throw new Error('Non è un certificato X.509');
  const extNode = rest.find(x => x.cls === 2 && x.tag === 3);
  const extensions = extNode ? parseExtensions(extNode.children[0]) : [];
  const c = {
    kind: 'cert', der: Uint8Array.from(bytes), tbs: tbs.raw, version,
    serial: hex(serial.content, ':'), serialBytes: serial.content, serialNegative: !!(serial.content[0] & 0x80),
    sigAlgDer: sigAlg.raw, innerSigAlgDer: innerAlg.raw, signature: sig.content.subarray(1),
    issuer: parseName(issuer), subject: parseName(subject),
    notBefore: readTime(validity.children[0]), notAfter: readTime(validity.children[1]),
    spki: spki.raw, extensions,
  };
  c.key = CERT.keys.spkiInfo(c.spki);
  c.sigAlg = CERT.keys.sigName(c.sigAlgDer);
  const g = o => { const e = extensions.find(x => x.oid === o); return e && e.decoded; };
  c.ext = o => g(o);
  const bc = g('2.5.29.19');
  c.isCA = !!(bc && bc.ca) || (version === 1 && c.subject.norm === c.issuer.norm);
  c.pathLen = bc ? bc.pathLen : null;
  c.keyUsage = g('2.5.29.15') ? g('2.5.29.15').usages : null;
  c.eku = g('2.5.29.37') ? g('2.5.29.37').oids : null;
  c.san = g('2.5.29.17') ? g('2.5.29.17').names : [];
  c.ski = g('2.5.29.14') ? g('2.5.29.14').keyId : null;
  c.aki = g('2.5.29.35') ? g('2.5.29.35').keyId : null;
  c.selfIssued = c.subject.norm === c.issuer.norm;
  c.name = c.subject.CN || (c.san[0] && c.san[0].value) || c.subject.str || '(senza nome)';
  return c;
}
async function fingerprints(bytes) {
  const o = {};
  for (const h of ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512']) o[h] = hex(await CERT.keys.digest(h, bytes), ':');
  return o;
}
const keyIdOf = async spki => CERT.keys.digest('SHA-1', parse(spki).children[1].content.subarray(1));
function randomSerial() { const b = CERT.rand(16); b[0] = (b[0] & 0x7f) | 0x40; return b; }
function serialFrom(s) {
  if (!s) return randomSerial();
  const t = s.replace(/[:\s]/g, '');
  if (!/^[0-9a-f]+$/i.test(t)) throw new Error('Il serial number va indicato in esadecimale');
  const b = unhex(t); if (b.every(x => !x)) throw new Error('Il serial number deve essere positivo');
  const v = b[0] & 0x80 ? concat(Uint8Array.of(0), b) : b;
  if (v.length > 20) throw new Error('Il serial number non può superare 20 byte');
  return v;
}
/* opts: {subject(der), issuer(der), spki, serial, notBefore, notAfter, extensions:[der], signerKey, sigAlg} */
async function buildCertificate(o) {
  if (!(o.notAfter > o.notBefore)) throw new Error('La data di fine validità deve essere successiva a quella di inizio');
  const alg = CERT.keys.sigAlgId(o.sigAlg);
  const tbs = der.seq(der.explicit(0, der.int(2)), der.int(o.serial), alg, o.issuer, der.seq(der.time(o.notBefore), der.time(o.notAfter)), o.subject, o.spki,
    ...(o.extensions.length ? [der.explicit(3, der.seq(...o.extensions))] : []));
  const seen = new Set();
  for (const x of o.extensions) { const id = readOid(parse(x).children[0].content); if (seen.has(id)) throw new Error('Estensione duplicata: ' + CERT.oidName(id)); seen.add(id); }
  const sig = await CERT.keys.sign(o.signerKey, o.sigAlg, tbs);
  return parseCertificate(der.seq(tbs, alg, der.bits(sig)));
}
/* profilo -> certificato. issuer = {cert, key} oppure null (self-signed) */
async function issue(p, subjectSpki, issuer, signerKey) {
  const subject = p.subjectDer || buildName(p.subject);
  if (parse(subject).children.length === 0 && !(p.san || []).length) throw new Error('Indicare almeno un attributo del Subject o un SAN');
  const key = issuer ? issuer.key : signerKey;
  if (!key || !key.pkcs8) throw new Error('Manca la chiave privata per firmare');
  if (issuer && !CERT.keys.sameKey(issuer.key.spki, issuer.cert.spki)) throw new Error('La chiave privata non corrisponde al certificato emittente');
  const now = new Date(Math.floor(Date.now() / 1000) * 1000);
  const notBefore = p.notBefore || new Date(now - 300000);
  const notAfter = p.notAfter || new Date(+notBefore + (p.days || 397) * 86400000);
  const exts = [];
  if (p.ca) exts.push(E.basicConstraints(true, p.pathLen));
  else if (p.basicConstraints !== false) exts.push(E.basicConstraints(false, null));
  if (p.keyUsage && p.keyUsage.length) exts.push(E.keyUsage(p.keyUsage));
  if (p.eku && p.eku.length) exts.push(E.extKeyUsage(p.eku));
  if (p.san && p.san.length) exts.push(E.san(p.san, parse(subject).children.length === 0));
  exts.push(E.ski(await keyIdOf(subjectSpki)));
  if (issuer) exts.push(E.aki(issuer.cert.ski ? unhex(issuer.cert.ski) : await keyIdOf(issuer.cert.spki)));
  if (p.policies && p.policies.length) exts.push(E.policies(p.policies));
  if (p.crlUrls && p.crlUrls.length) exts.push(E.crlDp(p.crlUrls));
  if ((p.ocspUrls || []).length || (p.caIssuerUrls || []).length) exts.push(E.aia(p.ocspUrls || [], p.caIssuerUrls || []));
  if ((p.permitted || []).length || (p.excluded || []).length) exts.push(E.nameConstraints(p.permitted || [], p.excluded || []));
  if (p.mustStaple) exts.push(E.mustStaple());
  for (const x of p.extraExtensions || []) exts.push(x);
  return buildCertificate({ subject, issuer: issuer ? issuer.cert.subject.der : subject, spki: subjectSpki, serial: serialFrom(p.serial), notBefore, notAfter, extensions: exts, signerKey: key, sigAlg: p.sigAlg || CERT.keys.defaultSig(key.info) });
}

/* ---------- CSR (PKCS#10) ---------- */
function parseCsr(bytes) {
  const root = parse(bytes);
  if (!root.children || root.children.length !== 3) throw new Error('Non è una CSR');
  const [info, sigAlg, sig] = root.children, c = info.children;
  if (!c || c.length < 3 || c[0].tag !== 2 || sig.tag !== 3) throw new Error('Non è una CSR');
  const attrs = c[3] ? c[3].children : [];
  let extensions = [], challenge = false;
  for (const a of attrs) {
    const oid = readOid(a.children[0].content);
    if (oid === '1.2.840.113549.1.9.14' || oid === '1.3.6.1.4.1.311.2.1.14') extensions = parseExtensions(a.children[1].children[0]);
    if (oid === '1.2.840.113549.1.9.7') challenge = true;
  }
  const r = { kind: 'csr', der: Uint8Array.from(bytes), tbs: info.raw, subject: parseName(c[1]), spki: c[2].raw, extensions, hasChallenge: challenge, sigAlgDer: sigAlg.raw, signature: sig.content.subarray(1) };
  r.key = CERT.keys.spkiInfo(r.spki); r.sigAlg = CERT.keys.sigName(r.sigAlgDer);
  const g = o => { const e = extensions.find(x => x.oid === o); return e && e.decoded; };
  r.ext = g;
  r.san = g('2.5.29.17') ? g('2.5.29.17').names : [];
  r.keyUsage = g('2.5.29.15') ? g('2.5.29.15').usages : null;
  r.eku = g('2.5.29.37') ? g('2.5.29.37').oids : null;
  r.name = r.subject.CN || (r.san[0] && r.san[0].value) || r.subject.str || '(CSR)';
  return r;
}
const verifyCsr = c => CERT.keys.verify(c.sigAlgDer, c.spki, c.tbs, c.signature);
async function buildCsr(p, key) {
  const subject = buildName(p.subject), exts = [];
  if (p.san && p.san.length) exts.push(E.san(p.san));
  if (p.keyUsage && p.keyUsage.length) exts.push(E.keyUsage(p.keyUsage));
  if (p.eku && p.eku.length) exts.push(E.extKeyUsage(p.eku));
  if (p.mustStaple) exts.push(E.mustStaple());
  const attrs = exts.length ? der.seq(der.oid('1.2.840.113549.1.9.14'), der.set(der.seq(...exts))) : new Uint8Array(0);
  const info = der.seq(der.int(0), subject, key.spki, der.tlv(0xa0, attrs));
  const name = p.sigAlg || CERT.keys.defaultSig(key.info);
  return parseCsr(der.seq(info, CERT.keys.sigAlgId(name), der.bits(await CERT.keys.sign(key, name, info))));
}

/* ---------- CRL ---------- */
const REASONS = ['unspecified', 'keyCompromise', 'cACompromise', 'affiliationChanged', 'superseded', 'cessationOfOperation', 'certificateHold', '(7)', 'removeFromCRL', 'privilegeWithdrawn', 'aACompromise'];
function parseCrl(bytes) {
  const root = parse(bytes);
  if (!root.children || root.children.length !== 3) throw new Error('Non è una CRL');
  const [tbs, sigAlg, sig] = root.children, c = tbs.children;
  let i = 0, version = 1;
  if (c[0].tag === 2) { version = Number(readInt(c[0].content)) + 1; i = 1; }
  const issuer = c[i + 1], thisU = c[i + 2];
  if (!issuer || !thisU || ![23, 24].includes(thisU.tag) || sig.tag !== 3) throw new Error('Non è una CRL');
  i += 3;
  let nextUpdate = null, revoked = [], extensions = [];
  if (c[i] && [23, 24].includes(c[i].tag) && c[i].cls === 0) nextUpdate = readTime(c[i++]);
  if (c[i] && c[i].cls === 0 && c[i].tag === 16) revoked = c[i++].children.map(e => {
    const x = e.children[2] ? parseExtensions(e.children[2]) : [];
    const r = x.find(y => y.oid === '2.5.29.21');
    return { serial: hex(e.children[0].content, ':'), date: readTime(e.children[1]), reason: r && r.decoded ? REASONS[r.decoded.reason] : null };
  });
  if (c[i] && c[i].cls === 2) extensions = parseExtensions(c[i].children[0]);
  const g = o => { const e = extensions.find(x => x.oid === o); return e && e.decoded; };
  const r = { kind: 'crl', der: Uint8Array.from(bytes), tbs: tbs.raw, version, issuer: parseName(issuer), thisUpdate: readTime(thisU), nextUpdate, revoked, extensions, sigAlgDer: sigAlg.raw, signature: sig.content.subarray(1), number: g('2.5.29.20') ? g('2.5.29.20').number : null, aki: g('2.5.29.35') ? g('2.5.29.35').keyId : null };
  r.sigAlg = CERT.keys.sigName(r.sigAlgDer);
  r.partial = extensions.some(e => e.oid === '2.5.29.27' || e.oid === '2.5.29.28');
  r.name = 'CRL ' + (r.issuer.CN || r.issuer.str) + (r.number ? ' #' + r.number : '');
  return r;
}
const verifyCrl = (crl, issuer) => CERT.keys.verify(crl.sigAlgDer, issuer.spki, crl.tbs, crl.signature);
/* revoked: [{serial, date, reason}] */
async function buildCrl(ca, key, revoked, number, days) {
  if (ca.keyUsage && !ca.keyUsage.includes('cRLSign')) throw new Error('La CA non ha Key Usage cRLSign');
  if (!CERT.keys.sameKey(ca.spki, key.spki)) throw new Error('La chiave non corrisponde alla CA');
  const name = CERT.keys.defaultSig(key.info), alg = CERT.keys.sigAlgId(name), now = new Date();
  const entries = revoked.map(r => der.seq(der.int(serialFrom(r.serial)), der.time(new Date(r.date)),
    ...(r.reason && r.reason !== 'unspecified' ? [der.seq(der.seq(der.oid('2.5.29.21'), der.octet(der.enumerated(REASONS.indexOf(r.reason)))))] : [])));
  const exts = [E.aki(ca.ski ? unhex(ca.ski) : await keyIdOf(ca.spki)), ext('2.5.29.20', false, der.int(number))];
  const tbs = der.seq(der.int(1), alg, ca.subject.der, der.time(now), der.time(new Date(+now + days * 86400000)), ...(entries.length ? [der.seq(...entries)] : []), der.explicit(0, der.seq(...exts)));
  return parseCrl(der.seq(tbs, alg, der.bits(await CERT.keys.sign(key, name, tbs))));
}

/* ---------- OCSP ---------- */
async function certId(cert, issuer) {
  return der.seq(der.seq(der.oid('1.3.14.3.2.26'), der.nul()), der.octet(await CERT.keys.digest('SHA-1', cert.issuer.der)), der.octet(await keyIdOf(issuer.spki)), der.int(cert.serialBytes));
}
const buildOcspRequest = async (cert, issuer) => der.seq(der.seq(der.seq(der.seq(await certId(cert, issuer)))));
function parseOcsp(bytes) {
  const root = parse(bytes);
  if (!root.children || root.children[0].tag !== 10) throw new Error('Non è una risposta OCSP');
  const status = ['successful', 'malformedRequest', 'internalError', 'tryLater', '(4)', 'sigRequired', 'unauthorized'][root.children[0].content[0]] || 'sconosciuto';
  const r = { kind: 'ocsp', der: Uint8Array.from(bytes), responseStatus: status, responses: [], certs: [], name: 'Risposta OCSP (' + status + ')' };
  if (!root.children[1]) return r;
  const rb = root.children[1].children[0];
  if (readOid(rb.children[0].content) !== '1.3.6.1.5.5.7.48.1.1') throw new Error('Tipo di risposta OCSP non supportato');
  const basic = parse(rb.children[1].content), [tbs, sigAlg, sig, certs] = basic.children;
  let c = tbs.children.slice(); if (c[0].cls === 2 && c[0].tag === 0) c.shift();
  const [rid, produced, list] = c;
  r.tbs = tbs.raw; r.sigAlgDer = sigAlg.raw; r.signature = sig.content.subarray(1); r.sigAlg = CERT.keys.sigName(sigAlg.raw);
  r.responderName = rid.tag === 1 ? parseName(rid.children[0]).str : null;
  r.responderKeyHash = rid.tag === 2 ? hex(rid.children[0].content) : null;
  r.responderId = r.responderName ? 'byName: ' + r.responderName : 'byKey: ' + r.responderKeyHash;
  r.producedAt = readTime(produced);
  r.responses = list.children.map(s => {
    const [id, st, thisU, ...rest] = s.children, next = rest.find(x => x.cls === 2 && x.tag === 0);
    const o = { hashAlg: CERT.oidName(readOid(id.children[0].children[0].content)), issuerNameHash: hex(id.children[1].content), issuerKeyHash: hex(id.children[2].content), serial: hex(id.children[3].content, ':'), status: ['good', 'revoked', 'unknown'][st.tag], thisUpdate: readTime(thisU), nextUpdate: next ? readTime(next.children[0]) : null };
    if (st.tag === 1) { o.revocationTime = readTime(st.children[0]); if (st.children[1]) o.reason = REASONS[st.children[1].children[0].content[0]]; }
    return o;
  });
  r.certs = certs ? certs.children[0].children.map(x => parseCertificate(x.raw)) : [];
  return r;
}
/* verifica la firma della risposta rispetto all'emittente del certificato */
async function verifyOcsp(resp, issuer) {
  if (!resp.tbs) return { ok: null, detail: 'La risposta non contiene dati firmati' };
  if (await CERT.keys.verify(resp.sigAlgDer, issuer.spki, resp.tbs, resp.signature)) return { ok: true, detail: 'Firmata direttamente dalla CA emittente' };
  for (const c of resp.certs) {
    if (!await CERT.keys.verify(resp.sigAlgDer, c.spki, resp.tbs, resp.signature)) continue;
    const byIssuer = await CERT.keys.verify(c.sigAlgDer, issuer.spki, c.tbs, c.signature);
    const delegated = c.eku && c.eku.includes('1.3.6.1.5.5.7.3.9');
    const time = resp.producedAt >= c.notBefore && resp.producedAt <= c.notAfter;
    if (byIssuer && delegated && time) return { ok: true, detail: 'Firmata da responder delegato "' + c.name + '"' };
    return { ok: false, detail: 'Il certificato del responder non è autorizzato dalla CA (' + (!byIssuer ? 'non firmato dalla CA' : !delegated ? 'manca EKU OCSPSigning' : 'fuori validità') + ')' };
  }
  return { ok: false, detail: 'La firma non è verificabile con la CA né con i certificati inclusi' };
}

CERT.x509 = { KU, EKU, parseName, buildName, parseDnString, ipToBytes, ipFromBytes, gnText, validateSan, parseSanText, extensionText, ext, E, parseCertificate, buildCertificate, issue, fingerprints, keyIdOf, serialFrom, parseCsr, verifyCsr, buildCsr, parseCrl, verifyCrl, buildCrl, buildOcspRequest, parseOcsp, verifyOcsp };
})();

(() => {
const { der, parse, concat, equal, readOid, readInt, readString, hex, octets, rand } = CERT;
const OID = { data: '1.2.840.113549.1.7.1', signed: '1.2.840.113549.1.7.2', encrypted: '1.2.840.113549.1.7.6' };

function parsePkcs7(bytes) {
  const n = parse(bytes);
  if (!n.children || n.children.length < 2 || n.children[0].tag !== 6 || readOid(n.children[0].content) !== OID.signed) throw new Error('Non è un PKCS#7 SignedData');
  const sd = n.children[1].children[0];
  const r = { certs: [], crls: [] };
  for (const c of sd.children.slice(3)) {
    if (c.cls === 2 && c.tag === 0) r.certs = c.children.filter(x => x.cls === 0).map(x => CERT.x509.parseCertificate(x.raw));
    else if (c.cls === 2 && c.tag === 1) r.crls = c.children.map(x => CERT.x509.parseCrl(x.raw));
  }
  return r;
}
function buildPkcs7(certs) {
  const sd = der.seq(der.int(1), der.set(), der.seq(der.oid(OID.data)),
    der.tlv(0xa0, concat(...certs.map(c => c.der))), der.set());
  return der.seq(der.oid(OID.signed), der.explicit(0, sd));
}

const isPkcs12 = bytes => { try { const n = parse(bytes, true); return n.children.length >= 2 && n.children[0].tag === 2 && readInt(n.children[0].content) === 3n && n.children[1].tag === 16 && n.children[1].children[0].tag === 6; } catch (e) { return false; } };
async function hmac(hash, key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}
async function parsePkcs12(bytes, password) {
  const root = parse(bytes, true);
  const [, authSafe, macData] = root.children;
  if (readOid(authSafe.children[0].content) !== OID.data) throw new Error('PKCS#12 firmato con chiave pubblica: modalità non supportata');
  const content = octets(authSafe.children[1].children[0]);
  const out = { certs: [], keys: [], crls: [], warnings: [] };
  let pw = password || '';
  if (macData) {
    const [digestInfo, salt, iterN] = macData.children;
    const hash = CERT.keys.HASH[readOid(digestInfo.children[0].children[0].content)];
    if (!hash) throw new Error('Algoritmo MAC del PKCS#12 non supportato: ' + CERT.oidName(readOid(digestInfo.children[0].children[0].content)));
    const expected = digestInfo.children[1].content, iter = iterN ? Number(readInt(iterN.content)) : 1;
    let ok = false;
    for (const cand of pw === '' ? ['', null] : [pw]) {
      const key = await CERT.keys.pkcs12Kdf(hash, cand, salt.content, iter, 3, expected.length);
      if (equal(await hmac(hash, key, content), expected)) { ok = true; pw = cand; break; }
    }
    if (!ok) { const e = new Error(password ? 'Password errata (verifica MAC fallita)' : 'Il file è protetto: inserire la password'); e.needsPassword = true; throw e; }
  }
  /* senza MAC una password sbagliata si scopre solo decifrando */
  const open = (alg, data) => CERT.keys.pbeDecrypt(alg, data, pw).catch(e => { e.needsPassword = !macData; throw e; });
  const bags = async seq => {
    for (const bag of seq.children) {
      const id = readOid(bag.children[0].content), val = bag.children[1].children[0];
      if (id === '1.2.840.113549.1.12.10.1.1') out.keys.push(await CERT.keys.fromPkcs8(val.raw));
      else if (id === '1.2.840.113549.1.12.10.1.2') out.keys.push(await CERT.keys.fromPkcs8(await open(val.children[0], octets(val.children[1]))));
      else if (id === '1.2.840.113549.1.12.10.1.3' && readOid(val.children[0].content) === '1.2.840.113549.1.9.22.1') out.certs.push(CERT.x509.parseCertificate(octets(val.children[1].children[0])));
      else if (id === '1.2.840.113549.1.12.10.1.4') out.crls.push(CERT.x509.parseCrl(octets(val.children[1].children[0])));
      else if (id === '1.2.840.113549.1.12.10.1.6') await bags(val);
      else out.warnings.push('Elemento ignorato: ' + CERT.oidName(id));
    }
  };
  for (const ci of parse(content, true).children) {
    const type = readOid(ci.children[0].content);
    if (type === OID.data) await bags(parse(octets(ci.children[1].children[0]), true));
    else if (type === OID.encrypted) {
      const eci = ci.children[1].children[0].children[1], alg = eci.children[1];
      await bags(parse(await open(alg, octets(eci.children[2])), true));
    } else out.warnings.push('Sezione non supportata: ' + CERT.oidName(type));
  }
  return out;
}
/* {certs:[cert], key, password, friendlyName, legacy} */
async function buildPkcs12({ certs, key, password, friendlyName, legacy }) {
  if (!password) throw new Error('Impostare una password per il PKCS#12');
  const attrs = async (i) => {
    const a = [];
    if (i === 0 && key) {
      if (friendlyName) a.push(der.seq(der.oid('1.2.840.113549.1.9.20'), der.set(der.bmp(friendlyName))));
      a.push(der.seq(der.oid('1.2.840.113549.1.9.21'), der.set(der.octet(await CERT.keys.digest('SHA-1', certs[0].der)))));
    }
    return a.length ? [der.set(...a)] : [];
  };
  let ordered = certs;
  if (key) { const i = certs.findIndex(c => CERT.keys.sameKey(c.spki, key.spki)); if (i < 0) throw new Error('La chiave privata non corrisponde a nessuno dei certificati'); ordered = [certs[i], ...certs.filter((_, j) => j !== i)]; certs = ordered; }
  const certBags = [];
  for (let i = 0; i < ordered.length; i++) certBags.push(der.seq(der.oid('1.2.840.113549.1.12.10.1.3'), der.explicit(0, der.seq(der.oid('1.2.840.113549.1.9.22.1'), der.explicit(0, der.octet(ordered[i].der)))), ...await attrs(i)));
  const infos = [];
  const enc = await CERT.keys.pbeEncrypt(der.seq(...certBags), password, legacy);
  infos.push(der.seq(der.oid(OID.encrypted), der.explicit(0, der.seq(der.int(0), der.seq(der.oid(OID.data), enc.alg, der.tlv(0x80, enc.data))))));
  if (key) {
    const bag = der.seq(der.oid('1.2.840.113549.1.12.10.1.2'), der.explicit(0, await CERT.keys.encryptPkcs8(key.pkcs8, password, legacy)), ...await attrs(0));
    infos.push(der.seq(der.oid(OID.data), der.explicit(0, der.octet(der.seq(bag)))));
  }
  const content = der.seq(...infos);
  const hash = legacy ? 'SHA-1' : 'SHA-256', salt = rand(legacy ? 8 : 16), iter = legacy ? 2048 : 100000, len = legacy ? 20 : 32;
  const mac = await hmac(hash, await CERT.keys.pkcs12Kdf(hash, password, salt, iter, 3, len), content);
  return der.seq(der.int(3), der.seq(der.oid(OID.data), der.explicit(0, der.octet(content))),
    der.seq(der.seq(der.seq(der.oid(legacy ? '1.3.14.3.2.26' : '2.16.840.1.101.3.4.2.1'), der.nul()), der.octet(mac)), der.octet(salt), der.int(iter)));
}
CERT.pkcs = { parsePkcs7, buildPkcs7, parsePkcs12, buildPkcs12, isPkcs12 };
})();

(() => {
const { parse, b64, unb64, enc, concat, hex } = CERT;
const toPem = (label, d) => '-----BEGIN ' + label + '-----\n' + b64(d).match(/.{1,64}/g).join('\n') + '\n-----END ' + label + '-----\n';

/* divide un testo in blocchi PEM; i blocchi rotti restano segnalati */
function pemBlocks(text) {
  const out = [], re = /-----BEGIN ([A-Z0-9 #]+?)-----([\s\S]*?)-----END \1-----/g; let m, last = 0; const junk = [];
  while ((m = re.exec(text))) {
    junk.push(text.slice(last, m.index)); last = re.lastIndex;
    const headers = {}; let body = m[2].replace(/\r/g, '');
    body = body.replace(/^\s*([A-Za-z-]+): *(.*)$/gm, (_, k, v) => { headers[k] = v.trim(); return ''; });
    const b = { label: m[1], headers, text: m[0] };
    try { if (!/^[A-Za-z0-9+/=\s]+$/.test(body)) throw new Error('caratteri non Base64'); b.der = unb64(body); if (!b.der.length) throw new Error('blocco vuoto'); }
    catch (e) { b.error = 'Base64 non valido: ' + e.message; }
    out.push(b);
  }
  junk.push(text.slice(last));
  const rest = junk.join('\n');
  const orphan = (rest.match(/-----BEGIN [A-Z0-9 #]+-----/g) || []).length;
  return { blocks: out, orphan };
}

const tryParse = (f) => { try { return f(); } catch (e) { return null; } };
/* riconosce una struttura DER sconosciuta */
async function sniffDer(d) {
  const X = CERT.x509, K = CERT.keys;
  const n = parse(d, true);
  if (!n.children) return null;
  d = n.raw;
  let o;
  if ((o = tryParse(() => X.parseCertificate(d)))) return { type: 'cert', obj: o };
  if ((o = tryParse(() => X.parseCsr(d)))) return { type: 'csr', obj: o };
  if ((o = tryParse(() => X.parseCrl(d)))) return { type: 'crl', obj: o };
  if ((o = tryParse(() => CERT.pkcs.parsePkcs7(d)))) return { type: 'pkcs7', obj: o };
  if (CERT.pkcs.isPkcs12(d)) return { type: 'pkcs12', obj: null };
  if ((o = tryParse(() => X.parseOcsp(d)))) return { type: 'ocsp', obj: o };
  const c = n.children;
  if (c.length >= 3 && c[0].tag === 2 && c[1].tag === 16 && c[2].tag === 4) return { type: 'key', obj: await K.fromPkcs8(d) };
  if (c.length === 2 && c[0].tag === 16 && c[1].tag === 4) return { type: 'enckey', obj: null };
  if (c.length === 9 && c.every(x => x.tag === 2)) return { type: 'key', obj: await K.fromPkcs1Private(d) };
  if (c.length >= 2 && c[0].tag === 2 && c[1].tag === 4 && c[0].content.length === 1 && c[0].content[0] === 1) return { type: 'key', obj: await K.fromSec1(d) };
  if (c.length === 2 && c[0].tag === 16 && c[1].tag === 3) return { type: 'pubkey', obj: K.fromSpki(d) };
  if (c.length === 2 && c[0].tag === 2 && c[1].tag === 2) return { type: 'pubkey', obj: K.fromPkcs1Public(d) };
  return null;
}
async function fromBlock(b, password) {
  const X = CERT.x509, K = CERT.keys;
  if (b.error) throw new Error(b.error);
  if (b.headers['Proc-Type']) {
    if (!password) return [{ type: 'enckey', needsPassword: true }];
    return [{ type: 'key', obj: await K.decryptLegacyPem(b, password) }];
  }
  switch (b.label) {
    case 'CERTIFICATE': case 'X509 CERTIFICATE': return [{ type: 'cert', obj: X.parseCertificate(b.der) }];
    case 'TRUSTED CERTIFICATE': { const n = CERT.parseAt(b.der, 0, b.der.length, 0); return [{ type: 'cert', obj: X.parseCertificate(n.raw) }]; }
    case 'CERTIFICATE REQUEST': case 'NEW CERTIFICATE REQUEST': return [{ type: 'csr', obj: X.parseCsr(b.der) }];
    case 'X509 CRL': return [{ type: 'crl', obj: X.parseCrl(b.der) }];
    case 'PRIVATE KEY': return [{ type: 'key', obj: await K.fromPkcs8(b.der) }];
    case 'RSA PRIVATE KEY': return [{ type: 'key', obj: await K.fromPkcs1Private(b.der) }];
    case 'EC PRIVATE KEY': return [{ type: 'key', obj: await K.fromSec1(b.der) }];
    case 'ENCRYPTED PRIVATE KEY': if (!password) return [{ type: 'enckey', needsPassword: true }]; return [{ type: 'key', obj: await K.decryptPkcs8(b.der, password) }];
    case 'PUBLIC KEY': return [{ type: 'pubkey', obj: K.fromSpki(b.der) }];
    case 'RSA PUBLIC KEY': return [{ type: 'pubkey', obj: K.fromPkcs1Public(b.der) }];
    case 'EC PARAMETERS': return [];
    case 'OPENSSH PRIVATE KEY': throw new Error('formato di OpenSSH, convertilo con ssh-keygen -p -m PEM -f chiave');
    default: return containers(await sniffDer(b.der), b.der, password);
  }
}
async function containers(r, d, password) {
  if (!r) throw new Error('è una struttura ASN.1, ma non un certificato, una chiave, una CSR, una CRL o una risposta OCSP');
  if (r.type === 'pkcs7') return [...r.obj.certs.map(c => ({ type: 'cert', obj: c })), ...r.obj.crls.map(c => ({ type: 'crl', obj: c }))];
  if (r.type === 'pkcs12') {
    let p;
    try { p = await CERT.pkcs.parsePkcs12(d, password); } catch (e) { if (e.needsPassword) return [{ type: 'pkcs12', needsPassword: true, message: e.message }]; throw e; }
    return [...p.certs.map(obj => ({ type: 'cert', obj })), ...p.keys.map(obj => ({ type: 'key', obj })), ...p.crls.map(obj => ({ type: 'crl', obj })), ...p.warnings.map(warning => ({ warning }))];
  }
  if (r.type === 'enckey') { if (!password) return [{ type: 'enckey', needsPassword: true }]; return [{ type: 'key', obj: await CERT.keys.decryptPkcs8(d, password) }]; }
  return [r];
}
/* input: stringa oppure Uint8Array. Ritorna {items, errors, needsPassword} */
async function load(input, password) {
  const res = { items: [], errors: [], needsPassword: false };
  const bytes = typeof input === 'string' ? enc.encode(input) : input;
  if (!bytes.length) { res.errors.push('Il file è vuoto'); return res; }
  /* PowerShell salva il testo rediretto in UTF-16 */
  const text = typeof input === 'string' ? input : new TextDecoder(bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : 'utf-8').decode(bytes);
  if (text.includes('-----BEGIN ')) {
    const { blocks, orphan } = pemBlocks(text);
    if (orphan) res.errors.push(orphan === 1 ? 'Un blocco PEM non ha la sua riga END: il testo è incompleto' : orphan + ' blocchi PEM non hanno la riga END: il testo è incompleto');
    for (let i = 0; i < blocks.length; i++) {
      try { for (const it of await fromBlock(blocks[i], password)) { res.items.push(it); if (it.needsPassword) res.needsPassword = true; } }
      catch (e) { res.errors.push((blocks.length > 1 ? 'Blocco ' + (i + 1) + ', ' : '') + blocks[i].label + ': ' + e.message); }
    }
    return res;
  }
  let d = bytes;
  if (hex(d.subarray(0, 4)) === 'FEEDFEED') { res.errors.push('È un keystore Java (JKS): convertilo in PKCS#12 con keytool -importkeystore -deststoretype pkcs12'); return res; }
  if (d[0] !== 0x30) {
    const t = text.trim();
    if (/^[A-Za-z0-9+/=\s]+$/.test(t) && t.length > 40) { try { d = unb64(t); } catch (e) { /* non base64 */ } }
    if (d[0] !== 0x30) { res.errors.push('Non è un certificato, una chiave, una CSR, una CRL o una risposta OCSP in formato PEM, DER o Base64'); return res; }
  }
  try { for (const it of await containers(await sniffDer(d), d, password)) { if (it.warning) { res.errors.push(it.warning); continue; } res.items.push(it); if (it.needsPassword) res.needsPassword = true; } }
  catch (e) { res.errors.push(e.message); }
  return res;
}
const pemOf = o => o.kind === 'cert' ? toPem('CERTIFICATE', o.der) : o.kind === 'csr' ? toPem('CERTIFICATE REQUEST', o.der) : o.kind === 'crl' ? toPem('X509 CRL', o.der) : '';
CERT.io = { toPem, load, pemOf };
})();


/* ---------- catena e verifica ---------- */
(() => {
const { equal, hex, parse } = CERT;
const DAY = 86400000;
const fmt = d => d ? d.toLocaleString('it-IT', { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' UTC' : '';
const id = c => c._id || (c._id = hex(c.der));
const sameEntity = (a, b) => a.subject.norm === b.subject.norm && CERT.keys.sameKey(a.spki, b.spki);
const verifySig = (child, parent) => CERT.keys.verify(child.sigAlgDer, parent.spki, child.tbs, child.signature);
const isSelfSigned = async c => c.selfIssued && (await verifySig(c, c)) !== false;
const aia = (c, method) => { const e = c.ext('1.3.6.1.5.5.7.1.1'); return e ? e.access.filter(a => a.method === method).map(a => a.location.value) : []; };
const ocspUrls = c => aia(c, '1.3.6.1.5.5.7.48.1'), issuerUrls = c => aia(c, '1.3.6.1.5.5.7.48.2');
const crlUrls = c => ((c.ext('2.5.29.31') || {}).urls || []).map(u => u.value);

/* tutti i percorsi possibili dal certificato verso una radice: completi e in corso di validità per primi */
async function paths(leaf, input) {
  const certs = [...new Map([leaf, ...input].map(c => [id(c), c])).values()], known = new Map();
  const issuersOf = async c => {
    if (!known.has(c)) {
      const list = [];
      for (const p of certs) if (p !== c && p.subject.norm === c.issuer.norm && await verifySig(c, p) !== false) list.push(p);
      known.set(c, list.sort((a, b) => (b.ski === c.aki) - (a.ski === c.aki) || b.notAfter - a.notAfter));
    }
    return known.get(c);
  };
  const out = [];
  const walk = async path => {
    if (out.length >= 32 || path.length > 12) return;
    const c = path[path.length - 1];
    if (await isSelfSigned(c)) { out.push({ certs: path, complete: true }); return; }
    const next = (await issuersOf(c)).filter(p => !path.some(x => sameEntity(x, p)));
    if (!next.length) {
      /* chi ha il nome (e, se indicata, la chiave) dell'emittente ma non ha fatto quella firma */
      const suspect = [...certs, c].find(p => p.subject.norm === c.issuer.norm && (p !== c || c.selfIssued) && !path.slice(0, -1).includes(p) && (!c.aki || !p.ski || c.aki === p.ski) && !path.slice(0, -1).some(x => sameEntity(x, p)));
      out.push({ certs: path, complete: false, suspect }); return;
    }
    for (const p of next) await walk([...path, p]);
  };
  await walk([certs[0]]);
  const stale = p => p.certs.some(c => new Date() > c.notAfter || new Date() < c.notBefore);
  return out.sort((a, b) => b.complete - a.complete || stale(a) - stale(b) || a.certs.length - b.certs.length);
}
async function issuerOf(c, certs) {
  for (const p of certs) if (p.subject.norm === c.issuer.norm && await verifySig(c, p) === true) return p;
  return null;
}

function matchHost(cert, host) {
  host = host.trim();
  /* si può incollare anche un indirizzo intero, con la porta o con lettere accentate */
  try { host = new URL(/^[a-z]+:\/\//i.test(host) ? host : 'http://' + (/^[\da-f:]+:[\da-f:.]*$/i.test(host) && host.split(':').length > 2 ? '[' + host + ']' : host)).hostname; } catch (e) { /* si confronta com'è scritto */ }
  host = host.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
  let ip = null; try { if (/^[\d.]+$/.test(host) || host.includes(':')) ip = CERT.x509.ipFromBytes(CERT.x509.ipToBytes(host)); } catch (e) { /* non è un IP */ }
  if (ip) return cert.san.find(s => s.type === 'IP' && s.value === ip) || null;
  return cert.san.find(s => {
    if (s.type !== 'DNS') return false;
    const p = s.value.toLowerCase().replace(/\.$/, '');
    if (p === host) return true;
    if (!p.startsWith('*.') || p.split('.').length < 3) return false;
    const i = host.indexOf('.');
    return i > 0 && host.slice(i + 1) === p.slice(2);
  }) || null;
}

/* vincoli sui nomi: true/false, null se il tipo di nome non è valutabile */
function ncMatch(type, constraint, name) {
  const c = constraint.toLowerCase(), n = name.toLowerCase();
  if (type === 'DNS') return !c || n === c || n.endsWith(c.startsWith('.') ? c : '.' + c);
  if (type === 'email') { const host = n.split('@').pop(); return c.includes('@') ? n === c : c.startsWith('.') ? host.endsWith(c) : host === c; }
  if (type === 'URI') { const m = /^[a-z][a-z0-9+.-]*:\/\/(?:[^@/]*@)?([^/:?#]+)/.exec(n); return !!m && (c.startsWith('.') ? m[1].endsWith(c) : m[1] === c); }
  if (type === 'IP') { const [a, p] = c.split('/'), x = CERT.x509.ipToBytes(a), y = CERT.x509.ipToBytes(n); if (x.length !== y.length) return false; for (let i = 0; i < +p; i++) if ((x[i >> 3] ^ y[i >> 3]) & 128 >> (i & 7)) return false; return true; }
  return null;
}
function checkNameConstraints(ca, cert) {
  const nc = ca.ext('2.5.29.30'), violations = [], unchecked = new Set();
  const names = cert.san.map(s => ({ type: s.type, value: s.value, dn: s.type === 'dirName' ? CERT.x509.parseName(s.node.children[0]) : null }));
  if (cert.subject.attrs.length) names.push({ type: 'dirName', dn: cert.subject, value: cert.subject.str });
  if (cert.subject.E) names.push({ type: 'email', value: cert.subject.E });
  const test = (g, n) => {
    if (g.type !== 'dirName') return ncMatch(g.type, g.value, n.value);
    const base = CERT.x509.parseName(g.node.children[0]).norm.split('/'), mine = n.dn.norm.split('/');
    return base.every((x, i) => mine[i] === x);
  };
  for (const n of names) {
    const allowed = nc.permitted.filter(g => g.type === n.type).map(g => test(g, n)), denied = nc.excluded.filter(g => g.type === n.type).map(g => test(g, n));
    if ([...allowed, ...denied].includes(null)) unchecked.add(n.type);
    else if (denied.includes(true)) violations.push(n.type + ':' + n.value + ' è escluso');
    else if (allowed.length && !allowed.includes(true)) violations.push(n.type + ':' + n.value + ' non è fra i nomi permessi');
  }
  return { violations, unchecked: [...unchecked] };
}

/* difetti propri di un certificato, senza guardare la catena */
function inspect(c, root = false) {
  const out = [], add = (group, status, title, detail = '', fix = '') => out.push({ group, status, title, detail, fix });
  for (const e of c.extensions) {
    if (e.error) add('Estensioni', 'FAIL', 'Estensione malformata: ' + e.name, e.error, 'Riemettere il certificato');
    else if (e.critical && !e.known) add('Estensioni', 'FAIL', 'Estensione critica sconosciuta: ' + e.name, e.oid, 'Chi non la comprende deve rifiutare il certificato');
  }
  const k = c.key, weak = (k.alg.startsWith('RSA') && k.bits < 2048) || (k.alg === 'EC' && k.bits < 224) || /^dsa/i.test(k.alg);
  add('Chiavi e algoritmi', weak ? 'FAIL' : 'PASS', (weak ? 'Chiave debole: ' : 'Chiave ') + CERT.keys.keyLabel(k), '', weak ? 'Usare RSA da 2048 bit o ECDSA P-256' : '');
  if (/md2|md5|sha1/i.test(c.sigAlg) && !root) add('Chiavi e algoritmi', 'FAIL', 'Firma con un algoritmo superato: ' + c.sigAlg, 'I browser non lo accettano', 'Riemettere con SHA-256');
  if (c.serialNegative || c.serialBytes.length > 20 || c.serialBytes.every(b => !b)) add('Conformità', 'WARN', 'Numero di serie fuori norma', 'Deve essere positivo e lungo al massimo 20 byte');
  if (!equal(c.sigAlgDer, c.innerSigAlgDer)) add('Conformità', 'FAIL', 'I due campi con l’algoritmo di firma non coincidono', '', 'Riemettere il certificato');
  if (c.isCA) return out;
  const server = !c.eku || c.eku.includes(CERT.x509.EKU.serverAuth), days = Math.round((c.notAfter - c.notBefore) / DAY);
  if (!c.san.length && server) add('Nomi', 'WARN', 'Nessun nome alternativo (SAN)', 'I browser ignorano il Common Name: per un sito il certificato non è valido', 'Riemettere il certificato con i SAN');
  if (c.keyUsage && c.keyUsage.includes('keyCertSign')) add('Usi', 'FAIL', 'keyCertSign su un certificato che non è una CA', '', 'Togliere keyCertSign');
  if (server && c.san.length && days > 825) add('Conformità', 'WARN', 'Dura ' + days + ' giorni', 'I dispositivi Apple non accettano server con un certificato di oltre 825 giorni, nemmeno in una rete interna', 'Riemettere con una durata minore');
  return out;
}

/* path: {certs, complete}; opts: {time, host, purpose, crls, ocsps} */
async function validate(path, opts = {}) {
  const { certs, complete, suspect } = path, leaf = certs[0], now = opts.time || new Date(), checks = [], last = certs[certs.length - 1];
  const add = (group, status, title, detail = '', fix = '') => checks.push({ group, status, title, detail, fix });
  const alone = certs.length === 1 && complete;
  for (const c of certs) {
    const left = Math.floor((c.notAfter - now) / DAY);
    if (now < c.notBefore) add('Date', 'FAIL', c.name + ' non è ancora valido', 'Vale dal ' + fmt(c.notBefore), 'Controllare l’orologio, o attendere');
    else if (now > c.notAfter) add('Date', 'FAIL', c.name + ' è scaduto', 'Il ' + fmt(c.notAfter), 'Rinnovare il certificato');
    else add('Date', left < 30 ? 'WARN' : 'PASS', c.name + (left < 30 ? ' sta per scadere' : ' è in corso di validità'), 'Scade il ' + fmt(c.notAfter) + ', fra ' + left + (left === 1 ? ' giorno' : ' giorni'), left < 30 ? 'Programmare il rinnovo' : '');
  }
  for (let i = 0; i < certs.length; i++) {
    const c = certs[i], p = certs[i + 1] || (complete ? c : null);
    if (!p && suspect) { add('Firma', 'FAIL', 'Firma di ' + c.name + ' non valida', 'Non corrisponde alla chiave di ' + suspect.name + ': il file è alterato, oppure l’emittente ha un’altra chiave', 'Procurarsi di nuovo entrambi i certificati'); continue; }
    if (!p) { add('Firma', 'NOT_CHECKED', 'Firma di ' + c.name, 'Manca il certificato di chi l’ha firmato: ' + c.issuer.str); continue; }
    const ok = await verifySig(c, p);
    add('Firma', ok ? 'PASS' : ok === null ? 'NOT_CHECKED' : 'FAIL', 'Firma di ' + c.name, ok ? 'Verificata con la chiave di ' + p.name + ' (' + c.sigAlg + ')' : ok === null ? 'Il browser non sa verificare ' + c.sigAlg + ' con ' + CERT.keys.keyLabel(p.key) : 'Non corrisponde alla chiave di ' + p.name);
    if (c.aki && p.ski && c.aki !== p.ski) add('Firma', 'WARN', 'Identificativi di chiave diversi fra ' + c.name + ' e ' + p.name, 'Alcuni programmi potrebbero non trovare l’emittente');
  }
  const url = issuerUrls(last), fetchIt = url.length ? 'Si scarica da ' + url[0] : '';
  if (alone && !leaf.isCA) add('Catena', 'WARN', 'Certificato autofirmato', 'Non lo garantisce nessuna CA: vale solo per chi lo installa a mano');
  else if (complete) add('Catena', 'PASS', 'Catena completa fino a ' + last.name, 'Un dispositivo la accetta solo se ha questa radice fra quelle fidate. SHA-256 della radice: ' + hex(await CERT.keys.digest('SHA-256', last.der), ':'));
  else if (suspect) add('Catena', 'NOT_CHECKED', 'La catena si ferma a ' + last.name, 'La sua firma non è valida');
  else if (last.isCA) add('Catena', 'NOT_CHECKED', 'La catena si ferma a ' + last.name, 'Manca ' + last.issuer.str + '. Se è la radice è normale: i server non la inviano, deve averla il dispositivo', fetchIt || 'Per verificare tutto aggiungere al banco anche la radice');
  else add('Catena', 'FAIL', 'Manca il certificato di chi ha emesso ' + last.name, last.issuer.str, fetchIt || 'Aggiungere al banco i certificati intermedi');

  for (let i = 1; i < certs.length; i++) {
    const c = certs[i], bc = c.ext('2.5.29.19');
    if (c.version === 3 && (!bc || !bc.ca)) add('Vincoli delle CA', 'FAIL', c.name + ' non è una CA', 'Non può emettere altri certificati');
    else if (c.keyUsage && !c.keyUsage.includes('keyCertSign')) add('Vincoli delle CA', 'FAIL', c.name + ' non può firmare certificati', 'Usi dichiarati: ' + c.keyUsage.join(', '));
    else add('Vincoli delle CA', 'PASS', c.name + ' può emettere certificati');
    if (bc && bc.pathLen !== null) {
      const below = certs.slice(1, i).filter(x => !x.selfIssued).length;
      if (below > bc.pathLen) add('Vincoli delle CA', 'FAIL', 'Troppe CA sotto ' + c.name, 'Sono ' + below + ', il limite (pathLen) è ' + bc.pathLen);
    }
    if (c.ext('2.5.29.30')) for (let j = 0; j < i; j++) {
      if (j && certs[j].selfIssued) continue;
      const r = checkNameConstraints(c, certs[j]);
      if (r.violations.length) add('Nomi', 'FAIL', certs[j].name + ' non rispetta i vincoli di ' + c.name, r.violations.join('; '));
      else if (r.unchecked.length) add('Nomi', 'NOT_CHECKED', 'Vincoli di ' + c.name, 'Tipi di nome non valutabili: ' + r.unchecked.join(', '));
      else add('Nomi', 'PASS', certs[j].name + ' rispetta i vincoli di ' + c.name);
    }
  }
  /* criteri (RFC 5280, 6.1): contano solo se una CA impone un criterio esplicito, da lei in giù */
  const mustHave = certs.some((c, i) => { const n = (c.ext('2.5.29.36') || {}).requireExplicitPolicy; return n !== undefined && (i ? n <= certs.slice(1, i).filter(x => !x.selfIssued).length + 1 : n === 0); });
  if (mustHave) {
    const below = (complete && !alone ? certs.slice(0, -1) : certs).slice().reverse();
    if (below.some(c => c.ext('2.5.29.33') || c.ext('2.5.29.54'))) add('Criteri', 'NOT_CHECKED', 'Criteri con equivalenze fra CA', 'La corrispondenza fra criteri di CA diverse non viene calcolata');
    else {
      let valid = ['2.5.29.32.0'];
      for (const c of below) { const mine = ((c.ext('2.5.29.32') || {}).policies || []).map(p => p.oid); if (!mine.includes('2.5.29.32.0')) valid = valid.includes('2.5.29.32.0') ? mine : valid.filter(o => mine.includes(o)); }
      add('Criteri', valid.length ? 'PASS' : 'FAIL', valid.length ? 'Criterio richiesto presente' : 'Manca un criterio comune a tutta la catena', valid.map(CERT.oidName).join(', '));
    }
  }
  certs.forEach((c, i) => inspect(c, complete && i === certs.length - 1).forEach(x => checks.push({ ...x, title: c.name + ': ' + x.title.charAt(0).toLowerCase() + x.title.slice(1) })));
  if (opts.purpose) {
    const oid = CERT.x509.EKU[opts.purpose], name = CERT.oidName(oid), bad = certs.filter((c, i) => !(complete && i && i === certs.length - 1) && c.eku && !c.eku.includes(oid) && !c.eku.includes('2.5.29.37.0'));
    add('Usi', bad.length ? 'FAIL' : 'PASS', bad.length ? 'Uso non consentito: ' + name : 'Uso consentito: ' + name, bad.length ? 'Non lo dichiara ' + bad.map(c => c.name).join(', ') : leaf.eku ? '' : 'Il certificato non pone limiti d’uso');
  }
  if (opts.host) { const m = matchHost(leaf, opts.host); add('Nomi', m ? 'PASS' : 'FAIL', m ? 'Il certificato vale per ' + opts.host : 'Il certificato non vale per ' + opts.host, m ? 'Grazie a ' + m.type + ':' + m.value : 'Vale per: ' + (leaf.san.map(s => s.value).join(', ') || 'nessun nome'), m ? '' : 'Riemetterlo con questo nome fra i SAN'); }
  if (!alone) for (let i = 0; i < certs.length - (complete ? 1 : 0); i++) {
    const r = await revocation(certs[i], certs[i + 1], now, opts);
    add('Revoca', r.status, r.status === 'FAIL' ? certs[i].name + ' è stato revocato' : r.status === 'PASS' ? certs[i].name + ' non è revocato' : 'Revoca di ' + certs[i].name, r.detail);
  }
  return checks;
}
async function revocation(c, issuer, now, { crls = [], ocsps = [] }) {
  if (!issuer) return { status: 'NOT_CHECKED', detail: 'Serve il certificato dell’emittente' };
  let good = '', why = '';
  for (const crl of crls) {
    if (crl.issuer.norm !== c.issuer.norm || await CERT.x509.verifyCrl(crl, issuer) !== true) continue;
    if (issuer.keyUsage && !issuer.keyUsage.includes('cRLSign')) { why = 'L’emittente non è autorizzato a firmare CRL'; continue; }
    const r = crl.revoked.find(x => x.serial === c.serial && x.reason !== 'removeFromCRL');
    if (r) return { status: 'FAIL', detail: 'Il ' + fmt(r.date) + (r.reason ? ', motivo ' + r.reason : '') + ', secondo la CRL del ' + fmt(crl.thisUpdate) };
    if (crl.partial) why = 'La CRL sul banco è parziale: non basta a escludere la revoca';
    else if (crl.thisUpdate > now || (crl.nextUpdate && crl.nextUpdate < now)) why = 'La CRL sul banco non è aggiornata: vale dal ' + fmt(crl.thisUpdate) + ' al ' + fmt(crl.nextUpdate);
    else good = 'Non compare nella CRL del ' + fmt(crl.thisUpdate);
  }
  for (const o of ocsps) for (const s of o.responses) {
    const hash = { sha1: 'SHA-1', sha256: 'SHA-256', sha384: 'SHA-384', sha512: 'SHA-512' }[s.hashAlg];
    if (s.serial !== c.serial || !hash || hex(await CERT.keys.digest(hash, parse(issuer.spki).children[1].content.subarray(1))) !== s.issuerKeyHash) continue;
    const v = await CERT.x509.verifyOcsp(o, issuer);
    if (!v.ok) why = 'Risposta OCSP non affidabile: ' + v.detail;
    else if (s.status === 'revoked') return { status: 'FAIL', detail: 'Il ' + fmt(s.revocationTime) + ', secondo la risposta OCSP' };
    else if (s.thisUpdate > +now + 300000 || (s.nextUpdate && s.nextUpdate < now)) why = 'La risposta OCSP sul banco non è aggiornata';
    else if (s.status === 'good') good = 'Risposta OCSP del ' + fmt(s.thisUpdate) + ': valido';
    else why = 'Il servizio OCSP non conosce questo certificato';
  }
  const urls = [...crlUrls(c), ...ocspUrls(c)];
  return good ? { status: 'PASS', detail: good } : { status: 'NOT_CHECKED', detail: why || (urls.length ? 'Per controllarla scaricare la CRL e metterla sul banco: ' + urls.join(', ') : 'Il certificato non dice dove controllarla') };
}
const verdict = checks => ['FAIL', 'WARN', 'PASS'].find(s => checks.some(c => c.status === s)) || 'NOT_CHECKED';
CERT.chain = { fmt, paths, issuerOf, inspect, validate, verdict, matchHost, verifySig, ocspUrls, issuerUrls, crlUrls };
})();

/* ---------- emissione ---------- */
(() => {
const { equal, unhex } = CERT;
const X = CERT.x509, E = X.E, DAY = 86400000;
const SIGN = ['digitalSignature'], TLS = ['digitalSignature', 'keyEncipherment'], CA = ['keyCertSign', 'cRLSign'];
const TEMPLATES = [
  { id: 'web', name: 'Server web', keyUsage: TLS, eku: ['serverAuth'], days: 397, keyType: 'RSA-2048' },
  { id: 'mtls', name: 'Server e client (mTLS, apparati di rete)', keyUsage: TLS, eku: ['serverAuth', 'clientAuth'], days: 397, keyType: 'RSA-2048' },
  { id: 'client', name: 'Client, utente o dispositivo', keyUsage: TLS, eku: ['clientAuth'], days: 365, keyType: 'RSA-2048' },
  { id: 'vpn', name: 'Gateway VPN (IPsec)', keyUsage: TLS, eku: ['serverAuth', 'ipsecIKE', 'ikeIntermediate'], days: 397, keyType: 'RSA-2048' },
  { id: 'mail', name: 'Posta elettronica (S/MIME)', keyUsage: ['digitalSignature', 'nonRepudiation', 'keyEncipherment'], eku: ['emailProtection'], days: 365, keyType: 'RSA-2048' },
  { id: 'code', name: 'Firma del codice', keyUsage: SIGN, eku: ['codeSigning'], days: 365, keyType: 'RSA-3072' },
  { id: 'root', name: 'CA radice', ca: true, keyUsage: CA, eku: [], days: 7300, keyType: 'RSA-4096' },
  { id: 'inter', name: 'CA intermedia', ca: true, pathLen: 0, keyUsage: CA, eku: [], days: 3650, keyType: 'RSA-3072' },
];
const nowSecond = () => Math.floor(Date.now() / 1000) * 1000;
/* chi firma deve essere una CA valida; il certificato non le sopravvive */
function underIssuer(issuer, profile, notes) {
  const notBefore = profile.notBefore || new Date(nowSecond() - 300000);
  let notAfter = profile.notAfter || new Date(+notBefore + (profile.days || 397) * DAY);
  if (issuer) {
    const c = issuer.cert;
    if (!c.isCA) throw new Error(c.name + ' non è una CA');
    if (c.keyUsage && !c.keyUsage.includes('keyCertSign')) throw new Error(c.name + ' non può firmare certificati (manca keyCertSign)');
    if (c.notAfter < new Date()) throw new Error('La CA ' + c.name + ' è scaduta');
    if (profile.ca && c.pathLen === 0) throw new Error(c.name + ' ha pathLen 0: non può emettere altre CA');
    if (notAfter > c.notAfter) { notAfter = c.notAfter; notes.push('Scadenza anticipata a quella della CA: ' + CERT.chain.fmt(notAfter)); }
  }
  return { ...profile, notBefore, notAfter };
}
/* con le chiavi a curva ellittica cifrare la chiave di sessione non ha senso e la RFC 8813 lo vieta */
const usable = (list, spki) => CERT.keys.spkiInfo(spki).alg.startsWith('RSA') ? list : list.filter(u => !/^(key|data)Encipherment$/.test(u));
/* issuer: {cert, key} oppure null per un certificato autofirmato con `key` */
async function create(profile, spki, issuer, key, notes = []) {
  return X.issue(underIssuer(issuer, { ...profile, keyUsage: usable(profile.keyUsage || [], spki) }, notes), spki, issuer, key);
}
const request = (profile, key) => X.buildCsr({ ...profile, keyUsage: usable(profile.keyUsage || [], key.spki) }, key);

/* il profilo di un certificato o di una CSR, per riempire il modulo */
const sanLine = g => g.type === 'otherName' ? 'otherName:' + g.oid + ';' + g.value : g.type + ':' + g.value;
function profileOf(c) {
  const bc = c.ext('2.5.29.19'), nc = c.ext('2.5.29.30'), policies = c.ext('2.5.29.32'), feature = c.ext('1.3.6.1.5.5.7.1.24');
  return {
    subject: c.subject.attrs.map(a => [CERT.DN_SHORT[a.oid] || a.oid, a.value]), san: c.san.map(sanLine),
    ca: !!(bc && bc.ca), pathLen: bc ? bc.pathLen : null, keyUsage: c.keyUsage || [],
    eku: (c.eku || []).map(o => Object.keys(X.EKU).find(k => X.EKU[k] === o) || o),
    policies: policies ? policies.policies.map(p => { const cps = p.qualifiers.find(q => q.type === 'CPS'); return p.oid + (cps ? ' ' + cps.value : ''); }) : [],
    crlUrls: CERT.chain.crlUrls(c), ocspUrls: CERT.chain.ocspUrls(c), caIssuerUrls: CERT.chain.issuerUrls(c),
    permitted: nc ? nc.permitted.map(sanLine) : [], excluded: nc ? nc.excluded.map(sanLine) : [], mustStaple: !!(feature && feature.features.includes(5)),
  };
}
const FIELDS = {
  '2.5.29.17': ['san'], '2.5.29.19': ['ca', 'pathLen'], '2.5.29.15': ['keyUsage'], '2.5.29.37': ['eku'], '2.5.29.32': ['policies'], '2.5.29.31': ['crlUrls'],
  '1.3.6.1.5.5.7.1.1': ['ocspUrls', 'caIssuerUrls'], '2.5.29.30': ['permitted', 'excluded'], '1.3.6.1.5.5.7.1.24': ['mustStaple'],
};
/* Rinnovo: ciò che nel modulo non è cambiato (`before` e `profile` uguali) resta identico byte per byte, estensioni sconosciute comprese */
async function renew({ cert, before, profile, spki, issuer, key, notes = [] }) {
  const p = underIssuer(issuer, profile, notes), same = keys => keys.every(k => JSON.stringify(before[k]) === JSON.stringify(profile[k]));
  const subject = same(['subject']) ? cert.subject.der : X.buildName(p.subject), signer = issuer ? issuer.key : key;
  const make = {
    '2.5.29.17': () => p.san.length && E.san(p.san, !p.subject.length), '2.5.29.19': () => E.basicConstraints(p.ca, p.pathLen), '2.5.29.15': () => p.keyUsage.length && E.keyUsage(p.keyUsage), '2.5.29.37': () => p.eku.length && E.extKeyUsage(p.eku),
    '2.5.29.32': () => p.policies.length && E.policies(p.policies), '2.5.29.31': () => p.crlUrls.length && E.crlDp(p.crlUrls), '1.3.6.1.5.5.7.1.1': () => p.ocspUrls.length + p.caIssuerUrls.length && E.aia(p.ocspUrls, p.caIssuerUrls),
    '2.5.29.30': () => p.permitted.length + p.excluded.length && E.nameConstraints(p.permitted, p.excluded), '1.3.6.1.5.5.7.1.24': () => p.mustStaple && E.mustStaple(),
  };
  const ski = await X.keyIdOf(spki), list = [], done = new Set();
  const aki = E.aki(!issuer ? ski : issuer.cert.ski ? unhex(issuer.cert.ski) : await X.keyIdOf(issuer.cert.spki));
  for (const e of cert.extensions) {
    done.add(e.oid);
    if (e.oid === '1.3.6.1.4.1.11129.2.4.2') continue; /* le ricevute CT valgono solo per il certificato originale */
    if (e.oid === '2.5.29.14') list.push(equal(spki, cert.spki) ? e.raw : E.ski(ski));
    else if (e.oid === '2.5.29.35') list.push(aki);
    else if (FIELDS[e.oid] && !same(FIELDS[e.oid])) { const x = make[e.oid](); if (x) list.push(x); }
    else list.push(e.raw);
  }
  for (const [oid, keys] of Object.entries(FIELDS)) if (!done.has(oid) && !same(keys)) { const x = make[oid](); if (x) list.push(x); }
  if (!done.has('2.5.29.14')) list.push(E.ski(ski));
  if (!done.has('2.5.29.35') && issuer) list.push(aki);
  return X.buildCertificate({ subject, issuer: issuer ? issuer.cert.subject.der : subject, spki, serial: X.serialFrom(p.serial), notBefore: p.notBefore, notAfter: p.notAfter, extensions: list, signerKey: signer, sigAlg: p.sigAlg || CERT.keys.defaultSig(signer.info) });
}

/* radice, intermedia facoltativa e un certificato per riga: "nome, altro nome, 10.0.0.1" */
async function createPki({ root, inter, hosts, org, country, keyType, days }) {
  const T = id => TEMPLATES.find(t => t.id === id), dn = name => [['C', country], ['O', org], ['CN', name]].filter(x => x[1]);
  const make = async (template, name, issuer, extra = {}) => { const key = await CERT.keys.generate(keyType); return { cert: await create({ ...T(template), subject: dn(name), ...extra }, key.spki, issuer, key), key }; };
  const top = await make('root', root, null, { pathLen: null }), middle = inter ? await make('inter', inter, top) : null, leaves = [];
  for (const line of hosts) {
    const san = X.parseSanText(line);
    for (const g of san) { const wrong = X.validateSan(g); if (wrong) throw new Error(g.value + ': ' + wrong); }
    leaves.push(await make('mtls', san[0].value.slice(0, 64), middle || top, { san, days }));
  }
  return { root: top, inter: middle, leaves };
}
CERT.pki = { TEMPLATES, create, request, renew, createPki, profileOf };
})();

/* ---------- testo, rapporti, archivi ---------- */
(() => {
const { hex, concat, enc } = CERT, { fmt } = CERT.chain, X = CERT.x509;
const daysLeft = (c, now = new Date()) => Math.floor((c.notAfter - now) / 86400000);
const colon = (b, pad) => hex(b, ':').toLowerCase().match(/.{1,45}/g).map(l => pad + l);
const utc = d => d ? d.toISOString().replace('T', ' ').slice(0, 19) + ' UTC' : '';

/* come "openssl x509 -text" */
function text(o) {
  const k = o.key, exts = o.extensions.flatMap(e => ['        ' + e.name + ': ' + (e.critical ? 'critical' : ''), ...X.extensionText(e).map(l => '            ' + l)]);
  const key = k && ['    Subject Public Key Info:', '        Public Key Algorithm: ' + k.alg + (k.curve ? ' ' + k.curve : ''), '        Public-Key: (' + k.bits + ' bit)', ...(k.n ? ['        Modulus:', ...colon(k.n, '            '), '        Exponent: ' + k.e] : ['        pub:', ...colon(k.keyBytes, '            ')])];
  const sig = ['    Signature Algorithm: ' + o.sigAlg, '    Signature Value:', ...colon(o.signature, '        ')];
  if (o.kind === 'cert') return ['Certificate:', '    Version: ' + o.version, '    Serial Number: ' + o.serial.toLowerCase(), '    Issuer: ' + o.issuer.str, '    Validity', '        Not Before: ' + utc(o.notBefore), '        Not After : ' + utc(o.notAfter), '    Subject: ' + o.subject.str, ...key, '    X509v3 extensions:', ...exts, ...sig].join('\n');
  if (o.kind === 'csr') return ['Certificate Request:', '    Subject: ' + o.subject.str, ...key, '    Requested Extensions:', ...exts, ...sig].join('\n');
  return ['Certificate Revocation List (CRL):', '    Issuer: ' + o.issuer.str, '    Last Update: ' + utc(o.thisUpdate), '    Next Update: ' + utc(o.nextUpdate), '    CRL extensions:', ...exts, o.revoked.length ? 'Revoked Certificates:' : 'No Revoked Certificates.', ...o.revoked.flatMap(r => ['    Serial Number: ' + r.serial.toLowerCase(), '        Revocation Date: ' + utc(r.date), ...(r.reason ? ['        Reason: ' + r.reason] : [])]), ...sig].join('\n');
}
async function data(c) {
  return {
    subject: c.subject.str, issuer: c.issuer.str, serialNumber: c.serial, version: c.version, notBefore: c.notBefore.toISOString(), notAfter: c.notAfter.toISOString(), isCA: c.isCA, selfIssued: c.selfIssued,
    signatureAlgorithm: c.sigAlg, publicKey: { algorithm: c.key.alg, bits: c.key.bits, ...(c.key.curve ? { curve: c.key.curve } : {}) }, fingerprints: await X.fingerprints(c.der),
    subjectAlternativeNames: c.san.map(s => ({ type: s.type, value: s.value, ...(s.oid ? { oid: s.oid } : {}) })), extensions: c.extensions.map(e => ({ oid: e.oid, name: e.name, critical: e.critical, value: X.extensionText(e) })),
  };
}
const STATUS = { PASS: 'Superato', WARN: 'Attenzione', FAIL: 'Non superato', NOT_CHECKED: 'Non verificato' };
/* sezioni [titolo, [[nome, valore]]] di un rapporto: certificati ed eventuale esito della verifica */
async function sections(certs, checks) {
  const out = [];
  if (checks) out.push(['Esito delle verifiche', [...checks].sort((a, b) => Object.keys(ORDER).indexOf(a.status) - Object.keys(ORDER).indexOf(b.status)).map(c => [STATUS[c.status] + ' · ' + c.group, [c.title, c.detail, c.fix].filter(Boolean).join('\n')])]);
  for (const c of certs) {
    const f = await X.fingerprints(c.der);
    out.push([c.name, [['Soggetto', c.subject.str], ['Emittente', c.issuer.str], ['Nomi alternativi', c.san.map(X.gnText).join(', ')], ['Valido dal', utc(c.notBefore)], ['Valido fino al', utc(c.notAfter)], ['Numero di serie', c.serial], ['Chiave', CERT.keys.keyLabel(c.key)], ['Firma', c.sigAlg], ['SHA-256', f['SHA-256']], ['SHA-1', f['SHA-1']], ...c.extensions.filter(e => e.oid !== '2.5.29.17').map(e => [e.name + (e.critical ? ' (critica)' : ''), X.extensionText(e).join('\n')])].filter(r => r[1])]);
  }
  return out;
}
const ORDER = { FAIL: 0, WARN: 1, NOT_CHECKED: 2, PASS: 3 };
/* un valore che inizia con = + - @ verrebbe eseguito da Excel come formula */
const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+$/.test(s)) s = "'" + s; return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
/* punto e virgola e BOM: è il formato che Excel apre bene in italiano */
const csv = rows => '\ufeff' + rows.map(r => r.map(cell).join(';')).join('\r\n') + '\r\n';

/* PDF essenziale, con i font di sistema */
function pdf(title, parts) {
  const win = s => String(s).replace(/→/g, '->').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[—–]/g, '-').replace(/…/g, '...').replace(/€/g, 'EUR').replace(/[^\x20-\x7e\xa0-\xff]/g, '?').replace(/([\\()])/g, '\\$1');
  const wrap = (s, n) => String(s).split('\n').flatMap(line => { const out = []; while (line.length > n) { let i = line.lastIndexOf(' ', n); if (i < n / 2) i = n; out.push(line.slice(0, i)); line = line.slice(i).replace(/^ /, ''); } out.push(line); return out; });
  const pages = [[]]; let y = 800;
  const room = need => { if (y < need) { pages.push([]); y = 800; } };
  const put = (font, size, x, s) => pages[pages.length - 1].push(`BT /${font} ${size} Tf ${x} ${y} Td (${win(s)}) Tj ET`);
  put('F2', 17, 40, title); y -= 18; put('F1', 9, 40, 'Cert-inator, ' + fmt(new Date())); y -= 26;
  for (const [heading, rows] of parts) {
    room(90); put('F2', 12, 40, heading.slice(0, 80)); y -= 16;
    for (const [k, v] of rows) {
      const left = wrap(k, 27), right = wrap(v, 72);
      for (let i = 0; i < Math.max(left.length, right.length); i++) { room(45); if (left[i]) put('F2', 8, 40, left[i]); if (right[i]) put('F3', 8, 185, right[i]); y -= 10.5; }
      y -= 2;
    }
    y -= 8;
  }
  const font = n => `<< /Type /Font /Subtype /Type1 /BaseFont /${n} /Encoding /WinAnsiEncoding >>`, objs = ['<< /Type /Catalog /Pages 2 0 R >>', '', font('Helvetica'), font('Helvetica-Bold'), font('Courier')], kids = [];
  pages.forEach((p, i) => {
    const stream = p.join('\n') + `\nBT /F1 8 Tf 500 25 Td (Pagina ${i + 1} di ${pages.length}) Tj ET`, n = objs.length + 1;
    kids.push(n + ' 0 R');
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${n + 1} 0 R >>`, `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`;
  let out = '%PDF-1.4\n'; const at = objs.map((o, i) => { const n = out.length; out += `${i + 1} 0 obj\n${o}\nendobj\n`; return n; }), xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + at.map(n => String(n).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Uint8Array.from(out, c => c.charCodeAt(0));
}
/* ZIP senza compressione: [{name, data}] */
const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
function zip(files) {
  const le = (v, n) => Uint8Array.from({ length: n }, (_, i) => (v >>> (8 * i)) & 255), locals = [], central = []; let off = 0;
  for (const { name: path, data: d } of files) {
    const name = enc.encode(path); let c = 0xffffffff; for (const b of d) c = CRC[(c ^ b) & 255] ^ (c >>> 8); c = (c ^ 0xffffffff) >>> 0;
    const common = concat(le(20, 2), le(0x800, 2), le(0, 2), le(0, 2), le(0x21, 2), le(c, 4), le(d.length, 4), le(d.length, 4), le(name.length, 2), le(0, 2)), l = concat(le(0x04034b50, 4), common, name, d);
    central.push(concat(le(0x02014b50, 4), le(20, 2), common, le(0, 2), le(0, 2), le(0, 2), le(0, 4), le(off, 4), name));
    locals.push(l); off += l.length;
  }
  const cd = concat(...central);
  return concat(...locals, cd, le(0x06054b50, 4), le(0, 4), le(files.length, 2), le(files.length, 2), le(cd.length, 4), le(off, 4), le(0, 2));
}
CERT.report = { daysLeft, text, data, sections, csv, pdf, zip, STATUS };
})();
})();
