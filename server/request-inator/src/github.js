import {InputError, documentRequest} from './analysis.js';

const encode = value => encodeURIComponent(value);
const base64 = value => btoa(String.fromCharCode(...new TextEncoder().encode(value)));
const decode64 = value => new TextDecoder().decode(Uint8Array.from(atob(value.replace(/\s/g, '')), c => c.charCodeAt(0)));

export async function installationToken(env, fetcher = fetch) {
  if (env.GITHUB_TOKEN) return env.GITHUB_TOKEN;
  if (!env.GITHUB_APP_ID || !/^\d+$/.test(env.GITHUB_INSTALLATION_ID || '')) throw new Error('Missing GitHub App configuration');
  const pem = env.GITHUB_APP_PRIVATE_KEY || '';
  if (!pem.includes('-----BEGIN PRIVATE KEY-----')) throw new Error('App key must use PKCS8 PEM format');
  const der = Uint8Array.from(atob(pem.replace(/-----[^-]+-----|\s/g, '')), c => c.charCodeAt(0));
  const key = await crypto.subtle.importKey('pkcs8', der, {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'}, false, ['sign']);
  const url64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
  const encodeJson = value => url64(new TextEncoder().encode(JSON.stringify(value)));
  const now = Math.floor(Date.now() / 1000);
  const message = `${encodeJson({alg: 'RS256', typ: 'JWT'})}.${encodeJson({iat: now - 60, exp: now + 540, iss: env.GITHUB_APP_ID})}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(message));
  const response = await fetcher(`https://api.github.com/app/installations/${env.GITHUB_INSTALLATION_ID}/access_tokens`, {
    method: 'POST', redirect: 'error', signal: AbortSignal.timeout(8000),
    headers: {'Authorization': `Bearer ${message}.${url64(signature)}`, 'Accept': 'application/vnd.github+json',
      'User-Agent': 'Request-inator', 'Content-Type': 'application/json', 'X-GitHub-Api-Version': '2022-11-28'},
    body: JSON.stringify({repositories: [env.GITHUB_REPOSITORY.split('/')[1]], permissions: {contents: 'write', pull_requests: 'write'}})
  });
  if (!response.ok) throw new Error('GitHub App authentication failed');
  const result = await response.json();
  if (!result.token || !result.expires_at || Date.parse(result.expires_at) <= Date.now()) throw new Error('Invalid installation token');
  return result.token;
}

export async function createRequestPr(env, request, digest, receivedAt, fetcher = fetch) {
  const token = await installationToken(env, fetcher);
  const repo = env.GITHUB_REPOSITORY;
  const [owner] = repo.split('/');
  const branch = `docs/request-inator/${env.REQUEST_OWNER}/request-${request.requestId}`;
  const file = `docs/requests/${request.requestId}.md`;
  async function api(path, method = 'GET', body) {
    const response = await fetcher(`https://api.github.com/repos/${repo}${path}`, {
      method, redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: {'Authorization': `Bearer ${token}`, 'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Request-inator', 'Content-Type': 'application/json'},
      ...(body ? {body: JSON.stringify(body)} : {})
    });
    if (response.status === 404) return null;
    if (!response.ok) {
      const error = new Error(`GitHub ${method}: ${response.status}`);
      error.status = response.status;
      throw error;
    }
    return response.json();
  }
  const existingPr = async () => (await api(`/pulls?state=all&head=${encode(`${owner}:${branch}`)}&per_page=1`))?.[0];
  const marker = `<!-- request-inator:${request.requestId}:${digest} -->`;
  let head = await api(`/git/ref/heads/${encode(branch)}`);
  let baseSha;
  if (!head) {
    const base = await api(`/git/ref/heads/${encode(env.BASE_BRANCH)}`);
    if (!base) throw new Error('Configured base branch is unavailable');
    baseSha = base.object.sha;
    try { head = await api('/git/refs', 'POST', {ref: `refs/heads/${branch}`, sha: baseSha}); }
    catch (error) { if (error.status !== 422) throw error; head = await api(`/git/ref/heads/${encode(branch)}`); if (!head) throw error; }
  }
  baseSha ||= head.object.sha;
  let content = await api(`/contents/${file}?ref=${encode(branch)}`);
  if (content && !decode64(content.content).startsWith(marker)) throw new InputError('Identificativo già usato per un altro contenuto. Modifica il testo e riprova.', 409);
  if (!content) {
    try {
      await api(`/contents/${file}`, 'PUT', {
        branch, message: `docs: analyse community request ${request.requestId}`,
        content: base64(documentRequest(request, {digest, receivedAt, owner: env.REQUEST_OWNER, baseSha}))
      });
    } catch (error) {
      if (![409, 422].includes(error.status)) throw error;
      content = await api(`/contents/${file}?ref=${encode(branch)}`);
      if (!content || !decode64(content.content).startsWith(marker)) throw error;
    }
  }
  let pull = await existingPr();
  if (!pull) {
    // Keep untrusted text out of the PR title/body; it is escaped in the document.
    try {
      pull = await api('/pulls', 'POST', {
        head: branch, base: env.BASE_BRANCH, draft: true, maintainer_can_modify: true,
        title: `[Request-inator] Richiesta ${request.requestId.slice(0, 8)}`,
        body: `Richiesta pubblica senza account, ricevuta il ${receivedAt}.\n\nAnalisi iniziale: [documento della richiesta](https://github.com/${repo}/blob/${branch}/${file}).\n\nReferente umano: @${env.REQUEST_OWNER}. Automazione: Request-inator.\n\nLa PR propone solo un documento di triage; impatto, fattibilità ed evidenze devono essere verificati prima dello sviluppo. L'autore è anonimo o autodichiarato. Nessun merge, approvazione o deploy automatico.\n\nID: ${request.requestId}`
      });
    } catch (error) { if (error.status !== 422) throw error; pull = await existingPr(); if (!pull) throw error; }
  }
  if (!pull || !new RegExp(`^https://github\\.com/${repo.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/pull/\\d+$`).test(pull.html_url)) throw new Error('Invalid GitHub PR response');
  return {pullRequestUrl: pull.html_url};
}
