(() => {
  'use strict';
  const config = window.REQUEST_INATOR_CONFIG || {};
  let endpoint;
  try {
    endpoint = new URL(config.endpoint);
    if (endpoint.protocol !== 'https:' && !(endpoint.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(endpoint.hostname))) endpoint = null;
  } catch { endpoint = null; }
  const configured = endpoint && typeof config.turnstileSiteKey === 'string' && config.turnstileSiteKey.length > 0;
  const forms = [];
  document.querySelectorAll('[data-request-form]').forEach((host, index) => {
    host.innerHTML = `<form class="request-form">
      <label>Cosa vorresti aggiungere o migliorare? <textarea name="request" required maxlength="4000" placeholder="Descrivi la tua idea o il problema da risolvere."></textarea></label>
      <label class="request-trap" aria-hidden="true">Lascia vuoto <input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="request-consent"><input name="consent" type="checkbox" required><span>Accetto la pubblicazione del testo su GitHub. Non inserirò dati personali, riservati o segnalazioni di sicurezza sensibili.</span></label>
      <small>Nessun account richiesto. Invio protetto da Cloudflare Turnstile; la richiesta sarà valutata prima dello sviluppo.</small>
      <div class="request-captcha" id="request-captcha-${index}"></div>
      <button type="submit" ${configured ? '' : 'disabled'}>Invia richiesta</button>
      <p role="status" aria-live="polite"></p>
    </form>`;
    const form = host.querySelector('form');
    const status = form.querySelector('[role=status]');
    const button = form.querySelector('button');
    let token = '', widget = null, requestId = '', fingerprint = '';
    if (!configured) status.textContent = 'Invio in attivazione. Puoi preparare il testo; il servizio di ricezione deve ancora essere configurato.';
    const details = host.closest('details');
    const entry = {mount() {
      if (widget !== null || (details && !details.open) || !window.turnstile) return;
      widget = window.turnstile.render(form.querySelector('.request-captcha'), {
        sitekey: config.turnstileSiteKey, action: 'request-inator', size: 'compact', theme: window.labTheme.dark() ? 'dark' : 'light',
        callback(value) { token = value; },
        'expired-callback'() { token = ''; },
        'error-callback'() { token = ''; status.textContent = 'Controllo anti-abuso non disponibile. Riprova tra poco.'; }
      });
    }};
    forms.push(entry);
    if (details) details.addEventListener('toggle', () => { if (details.open && configured) entry.mount(); });
    form.addEventListener('input', () => {
      if (configured && button.textContent === 'Richiesta inviata') {
        button.disabled = false;
        button.textContent = 'Invia richiesta';
      }
    });
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!configured || !form.reportValidity() || button.disabled) return;
      if (!token) { status.textContent = 'Completa il controllo anti-abuso prima di inviare.'; return; }
      const data = Object.fromEntries(new FormData(form));
      data.consent = form.elements.consent.checked;
      delete data['cf-turnstile-response'];
      const current = JSON.stringify(data);
      if (current !== fingerprint) { requestId = crypto.randomUUID(); fingerprint = current; }
      button.disabled = true;
      status.textContent = 'Invio in corso…';
      try {
        const response = await fetch(endpoint.href, {
          method: 'POST', credentials: 'omit', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({...data, requestId, turnstileToken: token}), signal: AbortSignal.timeout(45000)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Invio non riuscito. Riprova tra poco.');
        const url = new URL(result.issueUrl);
        if (url.protocol !== 'https:' || url.hostname !== 'github.com' || !/^\/[^/]+\/[^/]+\/issues\/\d+$/.test(url.pathname)) throw new Error('Risposta del servizio non valida. Riprova con lo stesso testo.');
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = 'Segui la richiesta su GitHub';
        status.replaceChildren(document.createTextNode('Richiesta ricevuta. L’issue è pronta per la valutazione. '), link);
        button.textContent = 'Richiesta inviata';
      } catch (error) {
        status.textContent = error.name === 'TimeoutError' || error.name === 'TypeError'
          ? 'Il servizio non risponde. Il testo è ancora qui: riprova senza modificarlo per recuperare la stessa richiesta.'
          : error.message;
        button.disabled = false;
      } finally {
        token = '';
        if (widget !== null && window.turnstile) window.turnstile.reset(widget);
      }
    });
  });
  if (configured && forms.length) {
    window.requestInatorCaptchaReady = () => forms.forEach(form => form.mount());
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=requestInatorCaptchaReady&render=explicit';
    script.async = true;
    script.onerror = () => document.querySelectorAll('.request-form [role=status]').forEach(status => {
      status.textContent = 'Impossibile caricare il controllo anti-abuso. Controlla la connessione e ricarica la pagina.';
    });
    document.head.append(script);
  }
})();
