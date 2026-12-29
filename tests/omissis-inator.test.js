/* Il motore di Omissis-inator: che cosa deve sparire, che cosa deve restare leggibile, e il ritorno esatto al testo di partenza.
   Dati inventati: indirizzi e domini riservati alla documentazione. */
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
require('../assets/omissis-inator/motore.js');
const { anonymize, restore, reset, state } = OMISSIS;
const anon = text => anonymize(text).map(p => p.t || p.s).join('');
const fresh = text => { reset(); const out = anon(text); assert.equal(restore(out), text); return out; };
const gone = (out, ...words) => words.forEach(w => assert.ok(!out.toLowerCase().includes(w.toLowerCase()), `«${w}» è rimasto in:\n${out}`));
const kept = (out, ...words) => words.forEach(w => assert.ok(out.includes(w), `«${w}» manca in:\n${out}`));

test('ogni formato diventa il suo segnaposto', () => {
  for (const [text, secret, type] of [
    ['scrivi a mario.rossi@example.it ora', 'mario.rossi@example.it', 'EMAIL'],
    ['chiama 333 555 0142 oggi', '333 555 0142', 'TELEFONO'],
    ['chiama +39 333 5550142.', '+39 333 5550142', 'TELEFONO'],
    ['ufficio 051 555 0123', '051 555 0123', 'TELEFONO'],
    ['iban IT60X0542811101000000123456 intestato', 'IT60X0542811101000000123456', 'IBAN'],
    ['iban IT60 X054 2811 1010 0000 0123 456 ok', 'IT60 X054 2811 1010 0000 0123 456', 'IBAN'],
    ['iban DE89 3704 0044 0532 0130 00 ok', 'DE89 3704 0044 0532 0130 00', 'IBAN'],
    ['cf rssmra85m01h501z ok', 'rssmra85m01h501z', 'CF'],
    ['P.IVA 01234567890', '01234567890', 'PIVA'],
    ['carta 4111 1111 1111 1111 scade', '4111 1111 1111 1111', 'CARTA'],
    ['server 192.168.1.10 giù', '192.168.1.10', 'IP_PRIVATO'],
    ['server 203.0.113.7:443 giù', '203.0.113.7', 'IP_PUBBLICO'],
    ['host fe80::1ff:fe23:4567:890a giù', 'fe80::1ff:fe23:4567:890a', 'IP_PRIVATO'],
    ['mac 00:1a:2b:3c:4d:5e ok', '00:1a:2b:3c:4d:5e', 'MAC'],
    ['mac 001a.2b3c.4d5e ok', '001a.2b3c.4d5e', 'MAC'],
    ['nato il 12/03/1985 a', '12/03/1985', 'DATA'],
    ['nato il 12 marzo 1985 a', '12 marzo 1985', 'DATA'],
    ['auto AB 123 CD blu', 'AB 123 CD', 'TARGA'],
    ['password: Pippo!23 grazie', 'Pippo!23', 'CHIAVE'],
    ['Authorization: Bearer abc.DEF-123', 'abc.DEF-123', 'CHIAVE'],
    ['vedi https://example.it/u?id=9, ok', 'https://example.it/u?id=9', 'URL'],
    ['ping fw-mi-01.cliente.local, giù', 'fw-mi-01.cliente.local', 'HOST'],
    ['fw-mi-01# show clock', 'fw-mi-01', 'HOST'],
    ['accesso di ACME\\mrossi negato', 'ACME\\mrossi', 'UTENTE'],
    ['apri C:\\Users\\mrossi\\log.txt', 'mrossi', 'UTENTE'],
    ['utente: mrossi non entra', 'mrossi', 'UTENTE'],
    ['seriale FCW2137G0AB guasto', 'FCW2137G0AB', 'SERIALE'],
    ['abita in via Giuseppe Garibaldi 12/A, 40121 Bologna (BO).', 'via Giuseppe Garibaldi 12/A, 40121 Bologna (BO)', 'INDIRIZZO'],
    ['il dott. Brambilla dice', 'Brambilla', 'NOME'],
    ["parla MARIO D'ANGELO qui", "MARIO D'ANGELO", 'NOME'],
    ['ho visto matteo ieri', 'matteo', 'NOME'],
  ]) assert.equal(fresh(text), text.replace(secret, `[${type}_1]`));
});

test('log FortiGate: restano orari, azioni, porte e codici', () => {
  const out = fresh('date=2026-12-28 time=10:22:33 devname="FW-ACME-01" devid="FGT60FTK20012345" eventtime=1735380153123456789 tz="+0100" logid="0000000013" type="traffic" level="notice" vd="root" srcip=10.20.30.40 srcname="PC-ROSSI" srcport=51544 srcintf="port2" dstip=203.0.113.25 dstport=443 policyid=12 sessionid=3456789012 action="deny" user="mrossi" group="VPN-ACME" policyname="Uscita ACME" service="HTTPS" sentbyte=1520');
  gone(out, 'acme', 'rossi', 'FGT60', '10.20', '203.0');
  kept(out, 'date=2026-12-28 time=10:22:33', 'eventtime=1735380153123456789', 'logid="0000000013"', 'srcport=51544', 'srcintf="port2"', 'dstport=443', 'policyid=12', 'sessionid=3456789012', 'action="deny"', 'service="HTTPS"', 'vd="root"');
});

test('syslog, ASA, SSH e JSON', () => {
  let out = fresh('Dec 28 10:22:33 fw-mi-01 sshd[812]: Failed password for invalid user mrossi from 198.51.100.4 port 51022 ssh2\nDec 28 10:22:35 fw-mi-01 sshd[812]: fw-mi-01: mrossi disconnected, root still active');
  gone(out, 'mi-01', 'mrossi', '198.51');
  kept(out, 'Dec 28 10:22:33 [HOST_1] sshd[812]: Failed password for invalid user [UTENTE_1] from [IP_PUBBLICO_1] port 51022 ssh2', 'root still active');
  out = fresh('%ASA-4-113019: Group = ACME-VPN, Username = mrossi, IP = 198.51.100.4, Session disconnected. Duration: 0h:05m:12s, Reason: Idle Timeout\n%ASA-6-302013: Built outbound TCP connection 14523 for outside:203.0.113.9/443 to inside:10.1.1.5/50122');
  gone(out, 'acme', 'mrossi', '198.51', '203.0', '10.1.1');
  kept(out, '%ASA-4-113019', 'Duration: 0h:05m:12s, Reason: Idle Timeout', 'connection 14523 for outside:[IP_PUBBLICO_2]/443 to inside:[IP_PRIVATO_1]/50122');
  out = fresh('{"ts":"2026-12-28T10:22:33Z","level":"ERROR","user":"mrossi","hostname": "srv-acme","status":500}');
  gone(out, 'mrossi', 'acme');
  kept(out, '"ts":"2026-12-28T10:22:33Z","level":"ERROR"', '"status":500');
});

test('Palo Alto, ISE, IOS, access log ed eventi Windows', () => {
  let out = fresh('1,2026/12/28 10:22:33,012345678901234,TRAFFIC,end,2561,2026/12/28 10:22:33,10.1.1.5,203.0.113.8,0.0.0.0,0.0.0.0,intrazone-default,acme\\mrossi,,ssl,vsys1,trust,untrust,ethernet1/1');
  gone(out, 'mrossi', 'acme', '0123456789', '10.1.1');
  kept(out, 'TRAFFIC,end,2561,2026/12/28 10:22:33', ',ssl,vsys1,trust,untrust,ethernet1/1');
  out = fresh('<134>Dec 28 2026 10:22:33 ise-acme CISE_Failed_Attempts 0000012 1 0 2026-12-28 10:22:33.123 +01:00 UserName=mrossi, NetworkDeviceName=SW-ACME-1, AD-Domain=acme.local');
  gone(out, 'mrossi', 'acme');
  kept(out, 'CISE_Failed_Attempts 0000012 1 0 2026-12-28 10:22:33.123 +01:00');
  gone(fresh('%SYS-5-CONFIG_I: Configured from console by mrossi on vty0 (10.0.0.9)'), 'mrossi');
  out = fresh('203.0.113.9 - mrossi [28/Dec/2026:10:22:33 +0100] "GET /clienti/acme?id=5 HTTP/1.1" 200 1532');
  gone(out, 'mrossi', 'acme');
  kept(out, '[28/Dec/2026:10:22:33 +0100] "GET [URL_1] HTTP/1.1" 200 1532');
  gone(fresh('An account failed to log on.\n\tAccount Name:\t\tmrossi\n\tAccount Domain:\t\tACME\n\tWorkstation Name:\tPC-ROSSI'), 'mrossi', 'acme', 'pc-rossi');
});

test('un log senza dati riservati non cambia', () => {
  for (const text of [
    '2026-12-28T10:22:33Z ERROR java.net.SocketTimeoutException: connect timed out after 30000 ms at java.net.Socket.connect(Socket.java:606)',
    '12/28/2026 10:22:33 PM interface GigabitEthernet0/1 changed state to down, 340 10 20 30 packets, mask 255.255.255.0, version 7.4.5',
    'Failed password for root from console; user not found; next hop via GigabitEthernet0/2, via HTTPS',
    'La riunione dura 45 minuti, alle 10:30:45, costa 1.250,00 euro. Una stanza chiara.',
  ]) assert.equal(fresh(text), text);
});

const CISCO = `hostname SW-ACME-01
!
username admin privilege 15 secret 5 $1$abcd$EfGhIjKl
!
interface Vlan10
 description Uffici ACME
 ip address 10.10.10.1 255.255.255.0
!
snmp-server community AcmeRead RO
ip route 0.0.0.0 0.0.0.0 203.0.113.1
end`;
const FORTI = `config system interface
    edit "wan-acme"
        set ip 203.0.113.2 255.255.255.252
        set alias "Fibra ACME"
        set allowaccess ping https
    next
end
config vpn ipsec phase1-interface
    edit "VPN-ACME"
        set psksecret ENC SH2abcdEFGH==
        set mtu 1500
    next
end`;
const PALO = `set deviceconfig system hostname PA-ACME
set address SRV-ACME ip-netmask 10.5.5.5/32
set rulebase security rules "Uscita ACME" action allow`;

test('le configurazioni di rete spariscono intere, il log intorno resta', () => {
  for (const config of [CISCO, FORTI, PALO, '<config version="10.2.0"><entry name="ACME"/></config>', 'access-list OUT extended permit tcp any host 10.1.1.1 eq 443']) {
    assert.equal(fresh(`Non naviga:\n${config}\n\ndate=2026-12-28 time=10:22:33 action="deny"`), 'Non naviga:\n[CONFIG_1]\n\ndate=2026-12-28 time=10:22:33 action="deny"');
  }
  assert.equal(fresh(`${CISCO}\nDec 28 10:22:33 sw sshd[1]: start`), '[CONFIG_1]\nDec 28 10:22:33 [HOST_1] sshd[1]: start');
});

test('configurazione lasciata per scelta: struttura leggibile, dati nascosti', () => {
  state.config = false;
  try {
    let out = fresh(CISCO);
    gone(out, 'acme', 'EfGh', '10.10.10', '203.0');
    kept(out, 'interface Vlan10', '255.255.255.0', 'ip route 0.0.0.0 0.0.0.0 [IP_PUBBLICO_1]', 'privilege 15 secret 5 [CHIAVE_1]');
    out = fresh(FORTI);
    gone(out, 'acme', 'SH2', '203.0');
    kept(out, 'set allowaccess ping https', 'set mtu 1500', 'set psksecret ENC [CHIAVE_1]');
    gone(fresh(PALO), 'uscita acme', '10.5.5.5');
  } finally { state.config = true; }
});

test('chiavi private e certificati, anche tagliati a metà', () => {
  gone(fresh('-----BEGIN RSA PRIVATE KEY-----\nMIIEabc\n-----END RSA PRIVATE KEY-----'), 'MIIE');
  gone(fresh('-----BEGIN CERTIFICATE-----\nMIIDabc\nxyz'), 'MIID', 'xyz');
});

test('stesso valore, stesso segnaposto; ritorno esatto anche con gli escape Markdown', () => {
  const text = 'Mario Rossi e poi Rossi. MARIO ROSSI firma, Mario Rossi conferma.', out = fresh(text);
  gone(out, 'rossi', 'mario');
  assert.equal(out.split('[NOME_1]').length, 3);
  assert.equal(restore('\\[NOME\\_1\\]'), 'Mario Rossi');
  anon('server 10.0.0.1');
  assert.equal(restore('\\[IP\\_PRIVATO\\_1\\] e [IP_PRIVATO_9]'), '10.0.0.1 e [IP_PRIVATO_9]');
  assert.equal(fresh('Nel testo [EMAIL_1] e a@example.it'), 'Nel testo [EMAIL_1] e [EMAIL_2]');
});

test('scelte a mano: parole nascoste e valori mostrati', () => {
  reset(); state.hide.add('rossi'); state.hide.add('c++ srl');
  gone(anon('Mario Rossi, C++ Srl, info@rossi.example.it'), 'mario', 'rossi', 'srl');
  reset(); state.keep.add('10.0.0.1');
  assert.equal(anon('da 10.0.0.1 a 10.0.0.2'), 'da 10.0.0.1 a [IP_PRIVATO_1]');
});

test('un log da 1 MB si elabora in pochi secondi', () => {
  const line = 'date=2026-12-28 time=10:22:33 devname="FW-ACME-01" srcip=10.20.30.40 dstip=203.0.113.25 dstport=443 action="deny" user="mrossi"\n';
  reset(); const start = Date.now(); anon(line.repeat(Math.ceil(1e6 / line.length)));
  assert.ok(Date.now() - start < 10000, `${Date.now() - start} ms`);
});
