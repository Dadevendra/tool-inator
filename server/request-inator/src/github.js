import {InputError, documentRequest} from './analysis.js';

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
    body: JSON.stringify({repositories: [env.GITHUB_REPOSITORY.split('/')[1]], permissions: {issues: 'write'}})
  });
  if (!response.ok) throw new Error('GitHub App authentication failed: ' + response.status);
  const result = await response.json();
  if (!result.token || !result.expires_at || Date.parse(result.expires_at) <= Date.now()) throw new Error('Invalid installation token');
  return result.token;
}

export async function createRequestIssue(env, request, digest, receivedAt, fetcher = fetch) {
  const token = await installationToken(env, fetcher);
  const repo = env.GITHUB_REPOSITORY;
  const title = '[Request-inator] Richiesta ' + request.requestId;
  const prefix = '<!-- request-inator:' + request.requestId + ':';
  const marker = prefix + digest + ' -->';
  async function api(path, method = 'GET', body) {
    const response = await fetcher('https://api.github.com/repos/' + repo + path, {
      method, redirect: 'error', signal: AbortSignal.timeout(8000),
      headers: {'Authorization': 'Bearer ' + token, 'Accept': 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'Request-inator', 'Content-Type': 'application/json'},
      ...(body ? {body: JSON.stringify(body)} : {})
    });
    if (!response.ok) throw new Error('GitHub ' + method + ': ' + response.status);
    return response.json();
  }
  // Recover an issue after a lost response. Listing includes closed issues
  // and pull requests; the latter are excluded explicitly.
  let issue = null;
  for (let page = 1; ; page++) {
    const items = await api('/issues?state=all&sort=created&direction=desc&per_page=100&page=' + page);
    if (!Array.isArray(items)) throw new Error('Invalid issue listing');
    issue = items.find(item => !item.pull_request && (item.title === title || item.body?.startsWith(prefix)));
    if (issue) {
      if (!issue.body?.startsWith(marker)) throw new InputError('Identificativo già usato per un altro contenuto. Modifica il testo e riprova.', 409);
      break;
    }
    if (items.length < 100) break;
  }
  if (!issue) issue = await api('/issues', 'POST', {
    title, body: documentRequest(request, {digest, receivedAt, owner: env.REQUEST_OWNER})
  });
  const url = new URL(issue.html_url);
  if (url.protocol !== 'https:' || url.hostname !== 'github.com' || url.pathname !== '/'+repo+'/issues/'+issue.number || !Number.isInteger(issue.number) || issue.number < 1) throw new Error('Invalid GitHub issue response');
  return {issueUrl: url.href};
}
