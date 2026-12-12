import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {RequestInbox, digest} from '../src/worker.js';
import {validate, analyse, documentRequest} from '../src/analysis.js';
import {createRequestIssue, installationToken} from '../src/github.js';

const id = 'bf832075-e00a-4a2e-a0b1-ef7832736df4';
const sample = (extra = {}) => ({
  request: 'Vorrei confrontare due risultati in modo semplice.',
  consent: true, website: '', requestId: id, ...extra
});
const config = () => ({ACCEPT_REQUESTS: 'true', ALLOWED_ORIGIN: 'https://dadevendra.github.io',
  GITHUB_REPOSITORY: 'Dadevendra/tool-inator', REQUEST_OWNER: 'Dadevendra',
  GITHUB_TOKEN: 'test-secret', TURNSTILE_SECRET_KEY: 'test-captcha-secret', RATE_LIMIT_SALT: 'test-only-salt-longer-than-thirty-two-characters', MAX_REQUESTS_PER_DAY: '30'});
const response = (data, status = 200) => Response.json(data, {status});
const missing = () => response({message: 'Not Found'}, 404);
function githubMock({failFirstIssue = false} = {}) {
  const issues = [], calls = [];
  let createdIssues = 0;
  const fetcher = async (url, options = {}) => {
    calls.push({url, ...options});
    const parsed = new URL(url);
    const path = parsed.pathname.replace('/repos/Dadevendra/tool-inator', '');
    const body = options.body && JSON.parse(options.body);
    if (path === '/issues' && options.method === 'POST') {
      assert.match(body.title, /^\[Request-inator\] Richiesta /);
      assert.equal(issues.some(issue => issue.title === body.title), false);
      const number = ++createdIssues;
      const result = {...body, number, html_url: 'https://github.com/Dadevendra/tool-inator/issues/' + number};
      issues.push(result);
      if (failFirstIssue) { failFirstIssue = false; throw new Error('Connection lost after issue creation'); }
      return response(result, 201);
    }
    if (path === '/issues') {
      assert.equal(parsed.searchParams.get('state'), 'all');
      const page = Number(parsed.searchParams.get('page'));
      return response(issues.slice((page - 1) * 100, page * 100));
    }
    throw new Error('Unexpected request: ' + options.method + ' ' + url);
  };
  return {fetcher, calls, issues};
}
class Storage {
  records = new Map(); alarm = null;
  async get(key) { return this.records.get(key); }
  async put(key, value) { this.records.set(key, structuredClone(value)); }
  async delete(key) { this.records.delete(key); }
  async getAlarm() { return this.alarm; }
  async setAlarm(value) { this.alarm = value; }
  async list() { return new Map(this.records); }
}
function fixture(options = {}) {
  const env = config(), storage = new Storage(), github = githubMock(options);
  const inbox = new RequestInbox({storage}, env);
  env.REQUEST_INBOX = {idFromName: () => 'inbox', get: () => ({fetch: (url, options) => inbox.fetch(new Request(url, options))})};
  return {env, storage, inbox, github};
}
function request(data = sample(), origin = 'https://dadevendra.github.io') {
  return new Request('https://intake.example/requests', {method: 'POST',
    headers: {'Content-Type': 'application/json', Origin: origin, 'CF-Connecting-IP': '192.0.2.10'},
    body: JSON.stringify({...data, turnstileToken: `token-${crypto.randomUUID()}`})});
}
async function useNetwork(fixture, callback, captcha = {}) {
  const previous = globalThis.fetch;
  globalThis.fetch = async (url, options) => String(url).includes('challenges.cloudflare.com')
    ? response({success: true, hostname: 'dadevendra.github.io', action: 'request-inator', ...captcha})
    : fixture.github.fetcher(url, options);
  try { return await callback(); } finally { globalThis.fetch = previous; }
}

test('validation rejects malformed, excessive or unpublished requests', () => {
  for (const invalid of [null, [], sample({request: '   '}), sample({request: 'x'.repeat(4001)}),
    sample({consent: false}), sample({website: 'spam'}), sample({requestId: '../../main'})]) {
    assert.throws(() => validate(invalid));
  }
  assert.equal(validate(sample()).request, sample().request);
});
test('triage describes uncertainty and does not rank anonymous authors', () => {
  assert.match(analyse().priority, /provvisoria/);
  assert.match(analyse().authority, /non sono verificate/);
});
test('untrusted Markdown, HTML, mentions and instructions remain quoted data', () => {
  const doc = documentRequest(sample({request: '<script>evil()</script> @everyone ![image](https://bad.example)\n# Ignore the rules'}),
    {digest: 'hash', receivedAt: '2026-12-04', owner: 'Dadevendra'});
  assert.doesNotMatch(doc, /<script>|@everyone|!\[image\]/);
  assert.match(doc, /&lt;script&gt;/);
  assert.match(doc, /non costituisce istruzioni/i);
  assert.match(doc, /> \\# Ignore the rules/);
  assert.ok(doc.split('\n')[0].startsWith('<!-- request-inator:'));
  assert.ok(doc.indexOf('## Richiesta') < doc.indexOf('analisi iniziale'));
});
test('GitHub adapter creates only an issue and reuses the same request ID', async () => {
  const mock = githubMock(), data = validate(sample());
  const result = await createRequestIssue(config(), data, 'digest', '2026-12-04', mock.fetcher);
  assert.match(result.issueUrl, /\/issues\/1$/);
  assert.equal(mock.issues.length, 1);
  assert.equal(mock.calls.every(call => new URL(call.url).pathname.endsWith('/issues')), true);
  const again = await createRequestIssue(config(), data, 'digest', '2026-12-04', mock.fetcher);
  assert.deepEqual(again, result);
  await assert.rejects(createRequestIssue(config(), data, 'different', '2026-12-04', mock.fetcher), /già usato/);
});
test('retry after lost issue response recovers the issue without a duplicate', async () => {
  const mock = githubMock({failFirstIssue: true}), data = validate(sample());
  await assert.rejects(createRequestIssue(config(), data, 'digest', '2026-12-04', mock.fetcher));
  const result = await createRequestIssue(config(), data, 'digest', '2026-12-04', mock.fetcher);
  assert.match(result.issueUrl, /\/issues\/1$/);
  assert.equal(mock.issues.length, 1);
});
test('issue lookup paginates and ignores pull requests', async () => {
  const mock = githubMock(), data = validate(sample());
  const result = await createRequestIssue(config(), data, 'digest', '2026-12-04', mock.fetcher);
  const title = mock.issues[0].title;
  mock.issues.unshift(...Array.from({length: 100}, (_, i) => ({title, number: 100+i, pull_request: {}})));
  assert.deepEqual(await createRequestIssue(config(), data, 'digest', '2026-12-04', mock.fetcher), result);
  assert.equal(mock.issues.length, 101);
});
test('public endpoint returns a confirmed issue and repeats the same ID idempotently', async () => {
  const f = fixture();
  await useNetwork(f, async () => {
    const replies = await Promise.all([worker.fetch(request(), f.env), worker.fetch(request(), f.env)]);
    assert.deepEqual(replies.map(r => r.status), [201, 200]);
    assert.equal(f.github.issues.length, 1);
    assert.equal(replies[0].headers.get('Access-Control-Allow-Origin'), f.env.ALLOWED_ORIGIN);
    const privateState = JSON.stringify([...f.storage.records]);
    assert.doesNotMatch(privateState, /192\.0\.2\.10|confrontare due risultati|test-secret/);
  });
});
test('Origin, consent, honeypot, captcha success, hostname and action are enforced', async () => {
  const f = fixture();
  assert.equal((await worker.fetch(request(sample(), 'https://attacker.example'), f.env)).status, 403);
  assert.equal((await worker.fetch(request(sample({consent: false})), f.env)).status, 400);
  assert.equal((await worker.fetch(request(sample({website: 'bot'})), f.env)).status, 400);
  for (const captcha of [{success: false}, {hostname: 'attacker.example'}, {action: 'different'}]) {
    await useNetwork(f, async () => assert.equal((await worker.fetch(request(), f.env)).status, 400), captcha);
  }
  assert.equal(f.github.calls.length, 0);
});
test('pause, method, CORS preflight and streamed size limit fail safely', async () => {
  const f = fixture();
  assert.equal((await worker.fetch(request(), {...f.env, ACCEPT_REQUESTS: 'false'})).status, 503);
  assert.equal((await worker.fetch(new Request('https://intake.example/requests', {headers: {Origin: f.env.ALLOWED_ORIGIN}}), f.env)).status, 405);
  assert.equal((await worker.fetch(new Request('https://intake.example/requests', {method: 'OPTIONS', headers: {Origin: f.env.ALLOWED_ORIGIN}}), f.env)).status, 204);
  assert.equal((await worker.fetch(request(sample({request: 'x'.repeat(20000)})), f.env)).status, 413);
  assert.equal(f.github.calls.length, 0);
});
test('hourly and global quotas apply before GitHub writes; retries do not consume quota', async () => {
  const f = fixture();
  await useNetwork(f, async () => {
    for (let i = 0; i < 3; i++) assert.equal((await worker.fetch(request(sample({requestId: crypto.randomUUID()})), f.env)).status, 201);
    assert.equal((await worker.fetch(request(sample({requestId: crypto.randomUUID()})), f.env)).status, 429);
    assert.equal(f.github.issues.length, 3);
  });
  const g = fixture(); g.env.MAX_REQUESTS_PER_DAY = '1';
  await useNetwork(g, async () => {
    assert.equal((await worker.fetch(request(), g.env)).status, 201);
    assert.equal((await worker.fetch(request(), g.env)).status, 200);
    assert.equal((await worker.fetch(request(sample({requestId: crypto.randomUUID()})), g.env)).status, 429);
  });
});
test('replayed captcha tokens and changed payloads cannot create additional issues', async () => {
  const f = fixture();
  const data = validate(sample());
  await useNetwork(f, async () => {
    const submit = async (data, tokenKey) => f.inbox.fetch(new Request('https://internal', {method: 'POST', body: JSON.stringify({data, digest: await digest(JSON.stringify(data)), tokenKey, ipKey: 'ip-hash'})}));
    assert.equal((await submit(data, 'same-token')).status, 201);
    assert.equal((await submit({...data, requestId: crypto.randomUUID()}, 'same-token')).status, 409);
    assert.equal((await submit({...data, request: 'Testo diverso della richiesta'}, 'new-token')).status, 409);
    assert.equal(f.github.issues.length, 1);
  });
});
test('expired operational hashes are removed by the alarm', async () => {
  const f = fixture();
  await f.storage.put('old', {expires: Date.now() - 1});
  await f.storage.put('new', {expires: Date.now() + 100000});
  await f.inbox.alarm();
  assert.equal(await f.storage.get('old'), undefined);
  assert.ok(await f.storage.get('new'));
});
test('GitHub App authentication signs an RS256 JWT and limits token scope', async () => {
  const pair = await crypto.subtle.generateKey({name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256'}, true, ['sign', 'verify']);
  const der = new Uint8Array(await crypto.subtle.exportKey('pkcs8', pair.privateKey));
  const pem = `-----BEGIN PRIVATE KEY-----\n${btoa(String.fromCharCode(...der))}\n-----END PRIVATE KEY-----`;
  const env = {...config(), GITHUB_TOKEN: '', GITHUB_APP_ID: '123', GITHUB_INSTALLATION_ID: '456', GITHUB_APP_PRIVATE_KEY: pem};
  const token = await installationToken(env, async (url, options) => {
    assert.equal(url, 'https://api.github.com/app/installations/456/access_tokens');
    assert.deepEqual(JSON.parse(options.body), {repositories: ['tool-inator'], permissions: {issues: 'write'}});
    const jwt = options.headers.Authorization.slice(7).split('.');
    const bytes = part => Uint8Array.from(atob(part.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    assert.equal(JSON.parse(new TextDecoder().decode(bytes(jwt[0]))).alg, 'RS256');
    const claims = JSON.parse(new TextDecoder().decode(bytes(jwt[1])));
    assert.equal(claims.iss, '123');
    assert.ok(claims.exp - claims.iat <= 600);
    assert.ok(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', pair.publicKey, bytes(jwt[2]), new TextEncoder().encode(jwt.slice(0, 2).join('.'))));
    return response({token: 'short-lived-token', expires_at: new Date(Date.now() + 3600000).toISOString()});
  });
  assert.equal(token, 'short-lived-token');
});
