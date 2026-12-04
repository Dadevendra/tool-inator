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
      <label>Titolo della richiesta <input name="title" required minlength="8" maxlength="120" placeholder="Descrivi in poche parole cosa ti serve"></label>
      <div class="request-row">
        <label>Tipo <select name="kind"><option value="improvement">Miglioramento</option><option value="new-tool">Nuovo strumento</option><option value="bug">Problema o errore</option></select></label>
        <label>Impatto <select name="impact"><option value="limited">Limitato: esiste un'alternativa</option><option value="blocking">Bloccante: non riesco a procedere</option><option value="cosmetic">Estetico o comodità</option></select></label>
      </div>
      <label>Problema o necessità <textarea name="problem" required minlength="20" maxlength="1800" placeholder="Quando si presenta? Chi ne beneficia? Se è un errore, indica i passaggi per riprodurlo."></textarea></label>
      <label>Risultato atteso <textarea name="expected" required minlength="20" maxlength="1400" placeholder="Cosa dovrebbe fare lo strumento? Fai un esempio concreto."></textarea></label>
      <label>Come verificare il risultato <textarea name="acceptance" required minlength="15" maxlength="1000" placeholder="Descrivi almeno un caso con input e risultato atteso."></textarea></label>
      <label>Evidenze e riferimenti (facoltativo) <textarea name="evidence" maxlength="1200" placeholder="Passaggi, esempi senza dati personali e link a fonti verificabili. I riferimenti saranno controllati durante la review."></textarea></label>
      <label>Nome o pseudonimo (facoltativo) <input name="alias" maxlength="80" autocomplete="nickname" placeholder="Puoi lasciare vuoto e inviare come anonimo"></label>
      <label class="request-trap" aria-hidden="true">Lascia vuoto <input name="website" tabindex="-1" autocomplete="off"></label>
      <label class="request-consent"><input name="consent" type="checkbox" required><span>Accetto di pubblicare richiesta e pseudonimo nella repository GitHub pubblica. Non inserirò credenziali, dati riservati o segnalazioni di sicurezza sensibili.</span></label>
      <small>Il controllo anti-abuso è fornito da Cloudflare Turnstile. Il servizio applica limiti di invio per proteggere la coda. Non sono richiesti e-mail o account. Il nome indicato non viene verificato. L'invio non garantisce accettazione o sviluppo.</small>
      <div class="request-captcha" id="request-captcha-${index}"></div>
      <button type="submit" ${configured ? '' : 'disabled'}>Invia richiesta</button>
      <p role="status" aria-live="polite"></p>
    </form>`;
    const form = host.querySelector('form');
    const status = form.querySelector('[role=status]');
    const button = form.querySelector('button');
    let token = '', widget = null, requestId = '', fingerprint = '';
    if (!configured) status.textContent = 'Invio in attivazione. Puoi preparare il testo; il servizio di ricezione deve ancora essere configurato.';
    const entry = {mount() {
      widget = window.turnstile.render(form.querySelector('.request-captcha'), {
        sitekey: config.turnstileSiteKey, action: 'request-inator', size: 'flexible',
        callback(value) { token = value; },
        'expired-callback'() { token = ''; },
        'error-callback'() { token = ''; status.textContent = 'Controllo anti-abuso non disponibile. Riprova tra poco.'; }
      });
    }};
    forms.push(entry);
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
      status.textContent = 'Invio in corso e preparazione della PR…';
      try {
        const response = await fetch(endpoint.href, {
          method: 'POST', credentials: 'omit', headers: {'Content-Type': 'application/json'},
          body: JSON.stringify({...data, requestId, turnstileToken: token}), signal: AbortSignal.timeout(45000)
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || 'Invio non riuscito. Riprova tra poco.');
        const url = new URL(result.pullRequestUrl);
        if (url.protocol !== 'https:' || url.hostname !== 'github.com' || !/^\/[^/]+\/[^/]+\/pull\/\d+$/.test(url.pathname)) throw new Error('Risposta del servizio non valida. Riprova con lo stesso testo.');
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = 'Segui la richiesta su GitHub';
        status.replaceChildren(document.createTextNode('Richiesta ricevuta. La PR in bozza è pronta per la valutazione. '), link);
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
