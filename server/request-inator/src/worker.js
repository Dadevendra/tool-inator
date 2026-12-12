import {InputError, validate} from './analysis.js';
import {createRequestIssue} from './github.js';

const HOUR = 3600000, DAY = 24 * HOUR, BODY_LIMIT = 18000;
export const json = (data, status = 200) => Response.json(data, {status});
const hex = bytes => Array.from(new Uint8Array(bytes), x => x.toString(16).padStart(2, '0')).join('');
export const digest = async text => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));

async function privateIpKey(ip, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(salt), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(ip)));
}
async function readJson(request) {
  if (!request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json')) throw new InputError('Formato richiesta non valido.', 415);
  const reader = request.body?.getReader();
  if (!reader) throw new InputError('Richiesta vuota.');
  const chunks = [];
  let size = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > BODY_LIMIT) { await reader.cancel(); throw new InputError('Richiesta troppo lunga.', 413); }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  try { return JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(bytes)); }
  catch { throw new InputError('Contenuto JSON non valido.'); }
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const allowed = origin === env.ALLOWED_ORIGIN && /^https:\/\/[^/]+$/.test(origin || '');
    let response;
    try {
      if (new URL(request.url).pathname !== '/requests') throw new InputError('Percorso non disponibile.', 404);
      if (!allowed) throw new InputError('Origine non autorizzata.', 403);
      if (request.method === 'OPTIONS') response = new Response(null, {status: 204});
      else {
        if (request.method !== 'POST') throw new InputError('Metodo non consentito.', 405);
        const githubConfigured = env.GITHUB_TOKEN || (env.GITHUB_APP_ID && env.GITHUB_INSTALLATION_ID && env.GITHUB_APP_PRIVATE_KEY);
        if (env.ACCEPT_REQUESTS !== 'true' || !githubConfigured || !env.TURNSTILE_SECRET_KEY || !env.REQUEST_INBOX || !env.RATE_LIMIT_SALT || env.RATE_LIMIT_SALT.length < 32) throw new InputError('Invio temporaneamente non disponibile. Riprova più tardi.', 503);
        if (!/^[\w.-]+\/[\w.-]+$/.test(env.GITHUB_REPOSITORY || '') || !/^[\w-]+$/.test(env.REQUEST_OWNER || '')) throw new Error('Invalid service configuration');
        const raw = await readJson(request);
        const data = validate(raw);
        if (typeof raw.turnstileToken !== 'string' || !raw.turnstileToken || raw.turnstileToken.length > 2048) throw new InputError('Completa il controllo anti-abuso.');
        const ip = request.headers.get('CF-Connecting-IP');
        if (!ip) throw new InputError('Impossibile verificare l’origine della connessione.', 403);
        const verification = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST', signal: AbortSignal.timeout(8000),
          headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({secret: env.TURNSTILE_SECRET_KEY, response: raw.turnstileToken})
        });
        if (!verification.ok) throw new Error('Captcha provider unavailable');
        const captcha = await verification.json();
        if (captcha.success !== true || captcha.hostname !== new URL(origin).hostname || captcha.action !== 'request-inator') throw new InputError('Controllo anti-abuso scaduto o non valido. Riprova.');
        const inbox = env.REQUEST_INBOX.get(env.REQUEST_INBOX.idFromName('public-intake'));
        response = await inbox.fetch('https://internal/submit', {
          method: 'POST', body: JSON.stringify({data, digest: await digest(JSON.stringify(data)),
            ipKey: await privateIpKey(ip, env.RATE_LIMIT_SALT), tokenKey: await digest(raw.turnstileToken)})
        });
      }
    } catch (error) {
      if (!(error instanceof InputError)) console.error('Request-inator request failed:', error.message);
      response = json({error: error instanceof InputError ? error.message : 'Il servizio non risponde. Riprova con lo stesso testo.'}, error instanceof InputError ? error.status : 503);
    }
    const headers = new Headers(response.headers);
    headers.set('Cache-Control', 'no-store');
    headers.set('Vary', 'Origin');
    headers.set('X-Content-Type-Options', 'nosniff');
    if (allowed) {
      headers.set('Access-Control-Allow-Origin', origin);
      headers.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
      headers.set('Access-Control-Allow-Headers', 'Content-Type');
    }
    return new Response(response.body, {status: response.status, headers});
  }
};

// One inbox serializes admissions AND GitHub writes. State survives Worker restarts.
// It stores hashes, quotas and issue URLs, never visitor text, IP addresses or tokens.
export class RequestInbox {
  constructor(state, env) { this.storage = state.storage; this.env = env; this.queue = Promise.resolve(); }
  fetch(request) {
    const task = this.queue.then(async () => {
      try { return await this.submit(await request.json()); }
      catch (error) {
        // Log only the internal error message: never visitor text, IP addresses or tokens.
        if (!(error instanceof InputError)) console.error('Request-inator issue creation failed:', error.message);
        return json({error: error instanceof InputError ? error.message : 'Creazione dell’issue non riuscita. Riprova con lo stesso testo.'}, error instanceof InputError ? error.status : 503);
      }
    });
    this.queue = task.catch(() => {});
    return task;
  }
  async submit(input) {
    const now = Date.now();
    const key = `request:${input.data.requestId}`;
    const existing = await this.storage.get(key);
    if (existing && existing.digest !== input.digest) throw new InputError('Identificativo già utilizzato. Modifica il testo e riprova.', 409);
    if (existing?.result) return json(existing.result);
    const tokenKey = `token:${input.tokenKey}`;
    if (await this.storage.get(tokenKey)) throw new InputError('Controllo anti-abuso già usato. Riprova.', 409);
    await this.storage.put(tokenKey, {expires: now + 10 * 60000});
    if (!existing) {
      const ipKey = `rate:${Math.floor(now / HOUR)}:${input.ipKey}`;
      const dailyKey = `daily:${Math.floor(now / DAY)}`;
      const ipCount = await this.storage.get(ipKey);
      const dailyCount = await this.storage.get(dailyKey);
      if ((ipCount?.count || 0) >= 3) throw new InputError('Limite di 3 richieste all’ora raggiunto per questa connessione. Riprova più tardi.', 429);
      const maximum = Math.max(1, Math.min(100, Number(this.env.MAX_REQUESTS_PER_DAY) || 30));
      if ((dailyCount?.count || 0) >= maximum) throw new InputError('La coda ha raggiunto il limite giornaliero. Riprova domani.', 429);
      await this.storage.put(ipKey, {count: (ipCount?.count || 0) + 1, expires: now + HOUR});
      await this.storage.put(dailyKey, {count: (dailyCount?.count || 0) + 1, expires: now + DAY});
      await this.storage.put(key, {digest: input.digest, receivedAt: new Date(now).toISOString(), expires: now + 7 * DAY});
    }
    if (!await this.storage.getAlarm()) await this.storage.setAlarm(now + HOUR);
    const record = existing || await this.storage.get(key);
    const result = await createRequestIssue(this.env, input.data, input.digest, record.receivedAt);
    await this.storage.put(key, {...record, result});
    return json(result, 201);
  }
  async alarm() {
    const records = await this.storage.list();
    for (const [key, record] of records) if (record.expires <= Date.now()) await this.storage.delete(key);
    if ((await this.storage.list({limit: 1})).size) await this.storage.setAlarm(Date.now() + HOUR);
  }
}
