/* Motore di Omissis-inator, senza interfaccia e senza librerie: lo usano la pagina e i test in Node.
   anonymize(testo) restituisce pezzi {s} liberi, {s, keep} mostrati per scelta e {s, t} sostituiti dal segnaposto t;
   restore(risposta) rimette i valori. Nei log restano orari, porte, azioni e codici; le configurazioni di rete diventano
   un solo segnaposto, oppure, con state.config = false, restano con i dati nascosti. */
globalThis.OMISSIS = (() => {
'use strict';
const L = '(?<![\\p{L}\\p{N}_])', R = '(?![\\p{L}\\p{N}_])';
const rx = (source, flags = '') => new RegExp(`${L}(?:${source})${R}`, 'gu' + flags);
const norm = s => s.toLowerCase().replace(/\s+/g, ' ');

/* ---------- controlli sui valori ---------- */
const luhn = s => [...s.replace(/\D/g, '')].reverse().reduce((sum, c, i) => sum + (i % 2 ? (c * 2 > 9 ? c * 2 - 9 : c * 2) : +c), 0) % 10 === 0;
const mod97 = s => { s = s.replace(/\s/g, '').toUpperCase(); let r = 0; for (const c of s.slice(4) + s.slice(0, 4)) for (const d of String(parseInt(c, 36))) r = (r * 10 + +d) % 97; return r === 1; };
/* maschere, wildcard e loopback non dicono di chi è la rete */
const address = s => s.includes(':') || (s.split('.').every(n => n < 256) && !/^(?:0|127|255)\./.test(s));
const reach = s => /^(?:10\.|192\.168\.|169\.254\.|172\.(?:1[6-9]|2\d|3[01])\.|100\.(?:6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|f[cd]|fe80)/i.test(s) ? 'IP_PRIVATO' : 'IP_PUBBLICO';
const GENERIC = new Set('admin administrator root system guest anonymous nobody unknown none null n/a localhost any all always default enable disable enabled disabled error warn warning info notice debug critical alert fatal trace not is was has from on in failed logged login logout'.split(' '));
const own = s => /\p{L}|\d{4}/u.test(s) && !GENERIC.has(s.toLowerCase());

/* ---------- configurazioni di rete: blocchi di righe ---------- */
const LOG = /^\s*(?:<\d+>)?(?:\d{4}[-\/]\d{2}[-\/]\d{2}|[A-Z][a-z]{2} +\d{1,2} \d|date=|\[?\d{1,2}[:\/]\d|\{)|%[A-Z]\w*-/;
const START = new RegExp('^\\s*(?:(?:no )?interface \\S+(?: ?\\d\\S*)?\\s*$|(?:no )?(?:ip|ipv6) (?:route|address|access-list|access-group|nat|vrf|dhcp|domain|name-server|ssh|http|prefix-list|default-gateway|routing)\\b|access-list \\S|access-group \\S|object(?:-group)? \\S+ \\S|nat \\(|route \\S+ \\d|router (?:bgp|ospf|eigrp|rip|isis)\\b|network \\d|neighbor \\S+ \\S|(?:hostname|switchname) \\S+\\s*$|version \\d[\\d.]*\\s*$|vlan \\d[\\d,-]*\\s*$|vrf \\S|crypto (?:isakmp|ikev[12]|ipsec|map|pki|key|ca)\\b|tunnel-group \\S|group-policy \\S|snmp-server \\S|(?:radius|tacacs)(?:-server| server) \\S|aaa (?:new-model|authentication|authorization|accounting|group)\\b|username \\S+ (?:password|secret|privilege|nopassword)\\b|enable (?:secret|password) \\S|line (?:vty|con|aux)\\b|logging (?:host|trap|buffered)\\b|ntp server \\S|switchport \\S|spanning-tree \\S|channel-group \\d|standby \\d|(?:class|policy|route)-map \\S|security-level \\d|nameif \\S|service (?:timestamps|password-encryption)|building configuration|current configuration|#config-version='
  + '|config (?:vdom|global|system|firewall|router|vpn|user|log|wireless-controller|switch-controller|webfilter|ips|antivirus|application|endpoint-control)\\b'
  + '|(?:set|delete) (?:deviceconfig|network|rulebase|shared|vsys|address|address-group|service|service-group|zone|mgt-config|system|interfaces|protocols|security|firewall|routing-options|vlans|groups|applications|policy-options|snmp)\\s\\S'
  + '|(?:system|interfaces|protocols|security|firewall|routing-options|vlans|policy-options) \\{)', 'i');
const MORE = /^(?:\s+\S|[!#}]|(?:next|end|exit|quit|shutdown)\s*$|(?:set|unset|edit|config|no|description|service|boot|banner|aaa|logging|ntp) |[\w-]+ \{)/i;
function configs(text) {
  const parts = [], lines = text.split('\n'), at = []; let done = 0, offset = 0;
  for (const line of lines) { at.push(offset); offset += line.length + 1; }
  for (let i = 0; i < lines.length; i++) {
    if (LOG.test(lines[i]) || !START.test(lines[i])) continue;
    let last = i;
    for (let j = i + 1; j < lines.length && !LOG.test(lines[j]); j++) {
      if (START.test(lines[j]) || MORE.test(lines[j])) last = j;
      else if (lines[j].trim()) break;
    }
    const end = at[last] + lines[last].length;
    parts.push({s: text.slice(done, at[i])}, {s: text.slice(at[i], end), cfg: true});
    done = end; i = last;
  }
  return [...parts, {s: text.slice(done)}];
}
const XML = /<(config|devices|rulebase|entry)\b[^>]*>[\s\S]*<\/\1>/g;

/* Solo dentro una configurazione: [tipo, regola, controllo] */
const INSIDE = [
  ['CHIAVE', /(?<=\b(?:password|passwd|secret|psksecret|pre-shared-key|community|key|key-string|passphrase|md5|private-key)[ \t]+(?:(?:ENC|encrypted|ascii-text|\d{1,3})[ \t]+)*)(?!(?:ENC|encrypted|ascii-text|\d{1,3})[ \t]+\S)[^\s"]+/gi],
  ['CHIAVE', /(?<=\b(?:password|passwd|secret|psksecret|pre-shared-key|community|key|key-string|passphrase|private-key)[ \t]+(?:ENC[ \t]+)?)"[^"]+"/gi],
  ['OGGETTO', /(?<=^[ \t]*(?:set )?(?:description|comments?|alias|location|contact|snmp-server (?:location|contact)|banner \w+)[ \t]+)\S[^\n]*/gim],
  ['OGGETTO', /"[^"\n]+"/g, s => own(s.slice(1, -1))],
  ['OGGETTO', /(?<=^[ \t]*(?:set address|set address-group|set service|set zone|set tag|object(?:-group)? \w[\w-]*|(?:class|policy|route)-map|crypto map|tunnel-group|group-policy|access-list|ip access-list \w+|(?:ip )?vrf(?: definition)?|vrf forwarding|ip vrf forwarding|nameif|name|edit)[ \t]+)[^\s"]+/gim, own],
  ['HOST', /(?<=\b(?:hostname|switchname)[ \t]+)[^\s"]+/gi, own],
  ['UTENTE', /(?<=^[ \t]*username[ \t]+)\S+/gim, own],
];

/* ---------- campi dei log: chiave=valore, "chiave":"valore", chiave: valore ---------- */
const field = (type, keys, spoken) => [
  [type, new RegExp(`(?<=${L}(?:${keys})(?:=|"\\s*:\\s*)")[^"\\n]+`, 'giu'), own],
  [type, new RegExp(`(?<=${L}(?:${keys})(?:=| = ))[^\\s"',;|&<>()\\[\\]]+`, 'giu'), own],
  [type, new RegExp(`(?<=${L}(?:${spoken})[ \\t]*:[ \\t]*)[^\\s"',;|&<>()\\[\\]]+`, 'giu'), own],
];
const FIELDS = [
  ...field('UTENTE', '[\\w-]*user(?:_?name)?|usr|srcuser|dstuser|suser|duser|unauthuser|xauthuser|account|accountname|login|logonuser', 'user|username|user name|utente|account|account name|nome account|login'),
  ...field('HOST', '[\\w-]*(?:host|device|computer|domain)[-_]?name|host|devname|srcname|dstname|shost|dhost|dvchost|srchost|dsthost|computer|workstation|server|server_name|sni|[\\w-]*domain', 'hostname|computer|computer name|workstation name|source workstation|account domain|nome computer|dominio account'),
  ...field('SERIALE', 'devid|serial|serialno|serial_number|sn', 'serial number|s\\/n|seriale|numero di serie'),
  ...field('OGGETTO', 'policyname|vpntunnel|vpn|tunnel|ssid|ap|group|group_name|cn|ou|dc', 'ssid|vpn'),
  ['UTENTE', /(?<=\b(?:password|publickey|keyboard-interactive\/pam) for (?:invalid user |user )?)(?!invalid user |user )[\w.@\\-]+/gi, own],
  ['UTENTE', /(?<=\b(?:user|utente|account) ["'<])[^"'<>\n]+/gi, own],
  ['UTENTE', /(?<=\b(?:invalid|for) user )[\w.@\\-]+/gi, own],
  ['UTENTE', /(?<=\bby )[\w.@\\-]+(?= on (?:vty|console|tty|con|ssh|https?)\w*\b)/g, own],
  ['UTENTE', /(?<= )[\w.@\\-]*\w(?= \[\d{1,2}\/[A-Z][a-z]{2}\/\d{4}:)/g, own],
  ['URL', /(?<="(?:GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS|CONNECT) )[^\s"]{2,}/g],
  ['SERIALE', /(?<=,)\d{12,15}(?=,(?:TRAFFIC|THREAT|SYSTEM|CONFIG|GLOBALPROTECT|USERID|HIPMATCH|DECRYPTION|AUTHENTICATION),)/g],
  ['UTENTE', /(?<![\w:\\.\/])(?!HK[A-Z_]+\\)[A-Za-z][\w-]+\\[\w.$-]+/g],
  ['UTENTE', /(?<=(?:\\Users\\|\/home\/|\/Users\/))[^\\\/\s:"']+/g, s => own(s) && !/^public$/i.test(s)],
  ['HOST', /(?<=^(?:<\d+>\d? ?)?(?:[A-Z][a-z]{2} +\d{1,2}(?: \d{4})? \d{2}:\d{2}:\d{2}(?:\.\d+)?|\d{4}-\d{2}-\d{2}T[\d:.]+(?:Z|[+-]\d{2}:?\d{2})?) )[\w.-]+(?= )/gm, own],
  ['HOST', /^[\w.-]*\w(?=(?:\([\w.-]+\))?[#>](?: ?\w|\s*$))/gm, own],
  ['HOST', /\b[\w.-]+@[\w-]+(?=:[~\/])/g],
  ['SERIALE', /\bF[A-Z0-9]{3,7}TK[A-Z0-9]{8}\b|\b[A-Z]{3}\d{4}[A-Z0-9]{4}\b/g],
];

/* ---------- formati riconoscibili ovunque ---------- */
const CAP = "(?:[dD]['’])?\\p{Lu}[\\p{L}'’-]*\\p{L}", OF = 'd[ei]|de[il]|dell[aeo]|degli';
const MONTH = 'gennaio|febbraio|marzo|aprile|maggio|giugno|luglio|agosto|settembre|ottobre|novembre|dicembre';
/* un numero attaccato a =, punto, barra o trattino è un identificativo di log, non un telefono */
const LONE = '(?<![\\p{L}\\p{N}_=+]|=["\']|[\\p{L}\\p{N}_][-.\\/])';
const SECRETS = [
  ['CHIAVE', /-----BEGIN ([A-Z0-9 ]+)-----[\s\S]*?(?:-----END \1-----|$(?![\s\S]))/g],
  ['CHIAVE', /(?<=\bBearer |\bBasic )[\w.~+\/=-]{8,}/g],
  ['CHIAVE', /(?<=\bcookie: ?)[^\n]+/gi],
  ['CHIAVE', /(?<=(?:password|passwd|pwd|passcode|passphrase|pin|psk|token|secret|community|api[ _-]?key)["']?\s*(?:[:=]|è)\s*["']?)[^\s"',;&]+/gi],
  ['CHIAVE', /\b(?:sk|pk|rk)[-_][\w-]{16,}|\bgh[a-z]_\w{20,}|\bgithub_pat_\w{20,}|\bAKIA[A-Z0-9]{16}\b|\bAIza[\w-]{30,}|\bxox[a-z]-[\w-]{10,}|\beyJ[\w-]+\.[\w-]+\.[\w-]*/g],
  ['EMAIL', /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu],
  ['URL', /(?:https?:\/\/|www\.)[^\s<>"]*[^\s<>".,;:!?)\]]/gi],
  ['MAC', rx('(?:[\\da-f]{2}[:-]){5}[\\da-f]{2}|(?:[\\da-f]{4}\\.){2}[\\da-f]{4}', 'i')],
  [reach, rx('(?:\\d{1,3}\\.){3}\\d{1,3}|(?:[\\da-f]{1,4}:){7}[\\da-f]{1,4}|[\\da-f]{1,4}(?::[\\da-f]{1,4}){0,6}::(?:[\\da-f]{1,4}(?::[\\da-f]{1,4}){0,6})?', 'i'), address],
];
const FORMATS = [
  ['HOST', rx('(?:[a-z\\d_-]+\\.)+(?:it|com|net|org|eu|io|ai|dev|app|cloud|info|biz|gov|edu|fr|de|es|uk|ch|us|local|lan|internal|intra|corp|home|arpa)(?!\\.[\\p{L}])(?:\\/[^\\s<>"]*[^\\s<>".,;:!?)\\]])?', 'i')],
  ['IBAN', rx('IT\\d{2} ?[A-Z](?: ?\\d){10}(?: ?[A-Z0-9]){12}', 'i')],
  ['IBAN', rx('[A-Z]{2}\\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?'), mod97],
  ['CF', rx('[A-Z]{6}[\\dLMNP-V]{2}[A-Z][\\dLMNP-V]{2}[A-Z][\\dLMNP-V]{3}[A-Z]', 'i')],
  /* le date seguite dall'ora sono quelle dei log: restano */
  ['DATA', rx(`(?:\\d{1,2}([\\/.-])\\d{1,2}\\1(?:\\d{4}|\\d{2})|\\d{4}-\\d{2}-\\d{2}|\\d{1,2}°? (?:${MONTH})(?: \\d{4})?)(?!(?: \\d{4})?[T ,]*(?:time=)?\\d{1,2}:\\d{2})`, 'i')],
  ['CARTA', new RegExp(`${LONE}\\d(?:[ -]?\\d){12,18}${R}`, 'gu'), s => /^[3-6]/.test(s) && luhn(s)],
  ['PIVA', /(?<=\b(?:p\.? ?iva|partita iva|vat)[ :.]*(?:n\.? ?)?)(?:IT ?)?\d{11}\b/gi],
  ['PIVA', new RegExp(`${LONE}(?:IT ?)?\\d{11}${R}`, 'gu'), luhn],
  ['TELEFONO', /(?<![\p{L}\p{N}])(?:\+\d|(?<![=.\/"-])00[1-9])\d{0,2}(?:[ .()\/-]{0,2}\d){6,12}(?!\d)/gu],
  ['TELEFONO', new RegExp(`${LONE}(?:3\\d{2}[ .\\/-]?(?:\\d{6,7}|\\d{3}[ .-]\\d{3,4}|\\d{3}[ .-]\\d{2}[ .-]\\d{2}|\\d{2}[ .-]\\d{2}[ .-]\\d{3})|\\(?0[1-9]\\d{0,2}\\)?[ .\\/-]?(?:\\d{5,8}|\\d{3,4}[ .-]\\d{3,4}))(?![\\p{L}\\p{N}])`, 'gu')],
  ['TARGA', rx('[A-Z]{2} ?\\d{3} ?[A-Z]{2}')],
  ['INDIRIZZO', rx(`(?:[Vv]ia|[Vv]iale|[Pp]iazza|[Pp]iazzale|[Pp]\\.zza|[Cc]orso|[Ll]argo|[Vv]icolo|[Ss]trada|VIA|VIALE|PIAZZA|CORSO) (?:(?:${OF}|\\d{1,2}|[A-Z]\\.) ?)*${CAP}(?: (?:(?:${OF}|e) )?${CAP}){0,3}(?:,? ?(?:n\\.?|n°|civico)? ?\\d{1,4}(?:[a-zA-Z]|\\/\\w{1,3})?${R}(?:,? ?(?:- ?)?\\d{5} ${CAP}(?: ${CAP}){0,2}(?: \\([A-Z]{2}\\))?)?)?`),
    /* «via HTTPS» e «via GigabitEthernet0/1» sono instradamenti */
    s => !/^via (?:\p{Lu}+$|(?:Gigabit|TenGig|FastEth|Ethernet|Port-|Tunnel|Vlan|Loopback|Serial|Web|Console|Internet))/u.test(s)],
];

/* ---------- nomi di persona ---------- */
/* shortcut: nomi riconosciuti da un elenco; se ne sfuggono troppi serve un modello linguistico locale */
const NAMES = 'Adriano Alberto Alessandra Alessandro Alessia Alessio Alex Alice Amedeo Andrea Angela Angelo Anna Annalisa Antonella Antonio Arianna Aurora Barbara Beatrice Benedetta Bruno Camilla Carla Carlo Carmela Carmelo Caterina Cecilia Chiara Cinzia Claudia Claudio Corrado Cristian Cristiano Cristina Daniela Daniele Dario Davide Debora Diego Domenico Donatella Edoardo Elena Eleonora Elia Elisa Elisabetta Emanuela Emanuele Emilio Emma Enrico Enzo Erica Ernesto Eugenio Fabio Fabrizio Federica Federico Filippo Flavio Franca Francesca Francesco Franco Gabriele Gabriella Gaetano Gaia Gennaro Giacomo Gianluca Gianni Giorgia Giorgio Giovanna Giovanni Giulia Giulio Giuseppe Giuseppina Grazia Greta Guido Ilaria Irene Isabella Ivan Ivano Jacopo Laura Leonardo Letizia Lorenzo Luca Lucia Luciano Ludovica Luigi Luisa Manuel Manuela Marcello Marco Margherita Maria Marina Mario Marta Martina Massimiliano Massimo Matilde Matteo Mattia Maurizio Mauro Michela Michele Miriam Mirko Monica Nadia Nicola Nicole Noemi Olga Omar Orazio Paola Paolo Pasquale Patrizia Piero Pietro Raffaele Raffaella Renato Riccardo Rita Roberta Roberto Rocco Romano Rosa Rosaria Salvatore Samuele Sandra Sandro Sara Sebastiano Serena Sergio Silvia Silvio Simona Simone Sofia Stefania Stefano Teresa Tiziana Tommaso Ugo Umberto Valentina Valeria Valerio Vanessa Veronica Vincenzo Viola Vito Vittoria Vittorio Ahmed Ali Anastasia Andrei David Elizabeth Fatima James Jennifer John Jose Juan Karim Maryam Michael Mohamed Mohammed Muhammad Olena Peter Robert Thomas William Youssef'.split(' ');
/* anche parole comuni: valgono come nomi solo con la maiuscola */
const COMMON = new Set('alice aurora bruno chiara franca franco gaia grazia margherita marina massimo romano rosa rocco serena viola vittoria ali'.split(' '));
const PEOPLE = [
  ['NOME', new RegExp(`(?<=${L}(?:[Ss]ig|[Ss]ig\\.ra|[Dd]ott|[Dd]ott\\.ssa|[Dd]r|[Aa]vv|[Ii]ng|[Pp]rof|[Pp]rof\\.ssa|[Gg]eom|[Rr]ag|[Ss]ignor|[Ss]ignora|[Dd]ottor|[Dd]ottoressa|Mr|Mrs|Ms)\\.? )${CAP}(?: ${CAP}){0,2}${R}`, 'gu')],
  ['NOME', rx(`(?:${NAMES.flatMap(n => [n, n.toUpperCase(), ...(COMMON.has(n.toLowerCase()) ? [] : [n.toLowerCase()])]).join('|')})(?:[ \\t]${CAP}){0,3}`)],
];
const words = list => rx([...list].sort((a, b) => b.length - a.length).map(w => w.replace(/[\\^$.*+?()[\]{}|\/]/g, '\\$&').replace(/ /g, '\\s+')).join('|'), 'i');

/* ---------- segnaposto ---------- */
const state = {byKey: new Map(), byToken: new Map(), count: {}, hide: new Set(), keep: new Set(), config: true};
function reset() { for (const k of ['byKey', 'byToken', 'hide', 'keep']) state[k].clear(); state.count = {}; }
function token(type, value, text) {
  /* maiuscole e spazi contano: il ritorno deve essere esatto */
  const key = `${type}|${value}`;
  if (!state.byKey.has(key)) {
    let t;
    do t = `[${type}_${state.count[type] = (state.count[type] || 0) + 1}]`; while (text.includes(t));
    state.byKey.set(key, t); state.byToken.set(t, value);
  }
  return state.byKey.get(key);
}

function anonymize(text) {
  let parts = configs(text);
  const apply = ([type, re, ok = () => true], inside) => {
    parts = parts.flatMap(p => {
      if (p.t || p.keep || (inside && !p.cfg)) return [p];
      const out = []; let i = 0;
      for (const m of p.s.matchAll(re)) {
        const s = m[0];
        if (!s || !ok(s)) continue;
        out.push({...p, s: p.s.slice(i, m.index)}, state.keep.has(norm(s)) ? {s, keep: true} : {s, t: token(typeof type === 'function' ? type(s) : type, s, text)});
        i = m.index + s.length;
      }
      return i ? [...out, {...p, s: p.s.slice(i)}].filter(x => x.s) : [p];
    });
  };
  if (state.config) {
    parts = parts.map(p => p.cfg ? {s: p.s, t: token('CONFIG', p.s, text)} : p);
    apply(['CONFIG', XML]);
  }
  INSIDE.forEach(rule => apply(rule, true));
  SECRETS.forEach(rule => apply(rule));
  FIELDS.forEach(rule => apply(rule));
  FORMATS.forEach(rule => apply(rule));
  if (state.hide.size) apply(['DATO', words(state.hide)]);
  PEOPLE.forEach(rule => apply(rule));
  /* trovato una volta, nascosto ovunque: «Rossi» dopo «Mario Rossi», l'apparato e l'utente nominati nel resto del testo */
  const again = (type, pieces) => {
    const found = new Set(parts.filter(p => p.t?.startsWith(`[${type}_`)).flatMap(p => pieces(p.s)).map(norm));
    if (found.size) apply([type, words(found)]);
  };
  again('NOME', s => s.split(/\s+/).filter(w => w.length > 2 && !COMMON.has(w.toLowerCase())));
  const long = w => w.length > 3 && own(w);
  again('HOST', s => [s, s.split(/[.\/]/)[0]].filter(w => long(w) && (w === s || /[\d-]/.test(w))));
  again('UTENTE', s => [s, s.split('\\').pop()].filter(long));
  return parts.filter(p => p.s);
}
/* accetta i segnaposto con gli escape Markdown: \[IP\_PRIVATO\_1\] */
const restore = s => s.replace(/\\\[[A-Z]+(?:\\?_[A-Z]+)?\\?_\d+\\\]|\[[A-Z]+(?:\\?_[A-Z]+)?\\?_\d+\]/g, m => state.byToken.get(m.replaceAll('\\', '')) ?? m);

return {anonymize, restore, reset, state, norm};
})();
