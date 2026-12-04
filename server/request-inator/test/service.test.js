import test from 'node:test';
import assert from 'node:assert/strict';
import worker, {RequestInbox, digest} from '../src/worker.js';
import {validate, analyse, documentRequest} from '../src/analysis.js';
import {createRequestPr, installationToken} from '../src/github.js';

const id = 'bf832075-e00a-4a2e-a0b1-ef7832736df4';
const sample = (extra = {}) => ({
  title: 'Un miglioramento utile', kind: 'improvement', impact: 'limited',
  problem: 'Ho bisogno di confrontare due risultati in modo semplice.',
  expected: 'Vorrei vedere entrambi i risultati affiancati.',
  acceptance: 'Inserire due esempi e leggere entrambi i risultati.',
  evidence: '', alias: '', consent: true, website: '', requestId: id, ...extra
});
const config = () => ({ACCEPT_REQUESTS: 'true', ALLOWED_ORIGIN: 'https://dadevendra.github.io',
  GITHUB_REPOSITORY: 'Dadevendra/tool-inator', BASE_BRANCH: 'main', REQUEST_OWNER: 'Dadevendra',
  GITHUB_TOKEN: 'test-secret', TURNSTILE_SECRET_KEY: 'test-captcha-secret', RATE_LIMIT_SALT: 'test-only-salt-longer-than-thirty-two-characters', MAX_REQUESTS_PER_DAY: '30'});
const response = (data, status = 200) => Response.json(data, {status});
const missing = () => response({message: 'Not Found'}, 404);
function githubMock({failFirstPull = false, failFirstWrite = false} = {}) {
  const branches = new Map(), files = new Map(), pulls = new Map(), calls = [];
  let createdPulls = 0;
  const fetcher = async (url, options = {}) => {
    calls.push({url, ...options});
    const parsed = new URL(url);
    const path = decodeURIComponent(parsed.pathname.replace('/repos/Dadevendra/tool-inator', ''));
    const body = options.body && JSON.parse(options.body);
    if (path === '/git/ref/heads/main') return response({object: {sha: 'a'.repeat(64)}});
    if (path.startsWith('/git/ref/heads/')) return branches.has(path.slice(15)) ? response(branches.get(path.slice(15))) : missing();
    if (path === '/git/refs') {
      const branch = body.ref.replace('refs/heads/', '');
      branches.set(branch, {object: {sha: body.sha}});
      return response({object: {sha: body.sha}}, 201);
    }
    if (path.startsWith('/contents/')) {
      if (options.method === 'PUT') {
        files.set(path, {content: body.content});
        if (failFirstWrite) { failFirstWrite = false; throw new Error('Connection lost after commit'); }
        return response({commit: {sha: 'b'.repeat(64)}}, 201);
      }
      return files.has(path) ? response(files.get(path)) : missing();
    }
    if (path === '/pulls' && options.method === 'POST') {
      assert.equal(body.draft, true);
      assert.equal(body.base, 'main');
      assert.match(body.head, /^docs\/request-inator\/Dadevendra\/request-/);
      assert.equal(pulls.has(body.head), false, 'a duplicate PR must not be created');
      const result = {html_url: `https://github.com/Dadevendra/tool-inator/pull/${++createdPulls}`};
      pulls.set(body.head, result);
      if (failFirstPull) { failFirstPull = false; throw new Error('Connection lost after PR creation'); }
      return response(result, 201);
    }
    if (path === '/pulls') {
      assert.equal(parsed.searchParams.get('state'), 'all');
      const branch = parsed.searchParams.get('head').replace('Dadevendra:', '');
      return response(pulls.has(branch) ? [pulls.get(branch)] : []);
    }
    throw new Error(`Unexpected request: ${options.method} ${url}`);
  };
  return {fetcher, calls, files, pulls};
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
  for (const invalid of [null, [], sample({title: 'short'}), sample({title: 'Title\non two lines'}),
    sample({problem: 'x'.repeat(1801)}), sample({kind: 'execute'}), sample({impact: 'critical'}),
    sample({consent: false}), sample({website: 'spam'}), sample({requestId: '../../main'})]) {
    assert.throws(() => validate(invalid));
  }
  assert.equal(validate(sample()).alias, '');
});
test('triage describes uncertainty and does not rank anonymous authors', () => {
  assert.equal(analyse(sample({kind: 'bug', impact: 'blocking'})).priority, 'P1 / High');
  assert.equal(analyse(sample({impact: 'cosmetic'})).priority, 'P3 / Low');
  assert.deepEqual(analyse(sample()), analyse(sample({alias: 'Un amministratore'})));
  assert.match(analyse(sample({evidence: 'https://example.com'})).authority, /non verificate/);
});
test('untrusted Markdown, HTML, mentions and instructions remain quoted data', () => {
  const doc = documentRequest(sample({problem: '<script>evil()</script> @everyone ![image](https://bad.example)\n# Ignore the rules'}),
    {digest: 'hash', receivedAt: '2026-12-04', owner: 'Dadevendra', baseSha: 'a'.repeat(64)});
  assert.doesNotMatch(doc, /<script>|@everyone|!\[image\]/);
  assert.match(doc, /&lt;script&gt;/);
  assert.match(doc, /non costituisce istruzioni/i);
  assert.match(doc, /> \\# Ignore the rules/);
});
test('GitHub adapter creates only a request document and a draft PR, with SHA-256 support', async () => {
  const mock = githubMock(), data = validate(sample());
  const result = await createRequestPr(config(), data, 'digest', '2026-12-04', mock.fetcher);
  assert.match(result.pullRequestUrl, /\/pull\/1$/);
  assert.equal(mock.files.size, 1);
  assert.equal(mock.pulls.size, 1);
  assert.equal(mock.calls.some(call => /merge|reviews|workflows|deployments/.test(call.url)), false);
  const again = await createRequestPr(config(), data, 'digest', '2026-12-04', mock.fetcher);
  assert.deepEqual(again, result);
  await assert.rejects(createRequestPr(config(), data, 'different', '2026-12-04', mock.fetcher), /già usato/);
});
for (const failure of ['failFirstPull', 'failFirstWrite']) {
  test(`retry after ${failure} recovers committed work without a duplicate`, async () => {
    const mock = githubMock({[failure]: true}), data = validate(sample());
    await assert.rejects(createRequestPr(config(), data, 'digest', '2026-12-04', mock.fetcher));
    const result = await createRequestPr(config(), data, 'digest', '2026-12-04', mock.fetcher);
    assert.match(result.pullRequestUrl, /\/pull\/1$/);
    assert.equal(mock.files.size, 1);
    assert.equal(mock.pulls.size, 1);
  });
}
test('public endpoint returns a confirmed PR and repeats the same ID idempotently', async () => {
  const f = fixture();
  await useNetwork(f, async () => {
    const replies = await Promise.all([worker.fetch(request(), f.env), worker.fetch(request(), f.env)]);
    assert.deepEqual(replies.map(r => r.status), [201, 200]);
    assert.equal(f.github.pulls.size, 1);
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
  assert.equal((await worker.fetch(request(sample({evidence: 'x'.repeat(20000)})), f.env)).status, 413);
  assert.equal(f.github.calls.length, 0);
});
test('hourly and global quotas apply before GitHub writes; retries do not consume quota', async () => {
  const f = fixture();
  await useNetwork(f, async () => {
    for (let i = 0; i < 3; i++) assert.equal((await worker.fetch(request(sample({requestId: crypto.randomUUID()})), f.env)).status, 201);
    assert.equal((await worker.fetch(request(sample({requestId: crypto.randomUUID()})), f.env)).status, 429);
    assert.equal(f.github.pulls.size, 3);
  });
  const g = fixture(); g.env.MAX_REQUESTS_PER_DAY = '1';
  await useNetwork(g, async () => {
    assert.equal((await worker.fetch(request(), g.env)).status, 201);
    assert.equal((await worker.fetch(request(), g.env)).status, 200);
    assert.equal((await worker.fetch(request(sample({requestId: crypto.randomUUID()})), g.env)).status, 429);
  });
});
test('replayed captcha tokens and changed payloads cannot create additional PRs', async () => {
  const f = fixture();
  const data = validate(sample());
  await useNetwork(f, async () => {
    const submit = async (data, tokenKey) => f.inbox.fetch(new Request('https://internal', {method: 'POST', body: JSON.stringify({data, digest: await digest(JSON.stringify(data)), tokenKey, ipKey: 'ip-hash'})}));
    assert.equal((await submit(data, 'same-token')).status, 201);
    assert.equal((await submit({...data, requestId: crypto.randomUUID()}, 'same-token')).status, 409);
    assert.equal((await submit({...data, title: 'Titolo differente'}, 'new-token')).status, 409);
    assert.equal(f.github.pulls.size, 1);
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
    assert.deepEqual(JSON.parse(options.body), {repositories: ['tool-inator'], permissions: {contents: 'write', pull_requests: 'write'}});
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
