"""Cert-inator nel browser: si usa ogni funzione come farebbe una persona e OpenSSL giudica i file scaricati."""
import re
import subprocess
import tempfile
import zipfile
from pathlib import Path

from playwright.sync_api import expect


def check(browser, base, errors):
    with tempfile.TemporaryDirectory() as folder:
        here = Path(folder)

        def openssl(line, ok=True):
            result = subprocess.run(['openssl', *line.split()], cwd=here, capture_output=True, text=True)
            assert (result.returncode == 0) is ok, f'openssl {line}\n{result.stdout}{result.stderr}'
            return result.stdout + result.stderr

        page = browser.new_page(viewport={'width': 1365, 'height': 900}, permissions=['clipboard-read', 'clipboard-write'])
        page.on('pageerror', lambda error: errors.append(f'Cert-inator: {error}'))
        page.on('console', lambda message: message.type == 'error' and 'favicon' not in message.location['url'] and errors.append(f'Cert-inator: {message.text}'))
        page.goto(f'{base}/Cert-inator.html')
        bench, sheet = page.locator('.foglio'), lambda name: page.locator('.foglio', has_text=name).first

        def tab(name):
            page.locator('#tabs').get_by_role('link', name=name, exact=True).click()

        # Una chiave che esce in chiaro chiede conferma ogni volta; le altre domande riguardano le chiavi mai scaricate.
        dialogs, answer = [], [True]

        def reply(dialog):
            if 'senza password' not in dialog.message:
                dialogs.append(dialog.message)
            dialog.accept() if answer[0] else dialog.dismiss()
        page.on('dialog', reply)

        def save(button, name=None, scope=page):
            with page.expect_download() as info:
                scope.get_by_role('button', name=button, exact=True).first.click()
            name = name or info.value.suggested_filename
            info.value.save_as(here / name)
            return name

        def against(label):
            """In Confronta lascia scelto solo l'elemento indicato."""
            boxes, wanted = page.locator('#xAltri .check'), page.locator('#xAltri .check', has_text=label).first.inner_text()
            for name in [wanted, *boxes.filter(has=page.locator('input:checked')).all_inner_texts()]:
                boxes.filter(has_text=re.compile(f'^{re.escape(name)}$')).first.locator('input').set_checked(name == wanted)

        def clear():
            page.locator('#svuota').click()
            expect(bench).to_have_count(0)

        def paste(text):
            page.locator('#incolla').fill(text)
            expect(page.locator('#incolla')).to_have_value('')

        # Banco: testo di s_client, file di ogni tipo, password sbagliata e giusta, errori chiari.
        openssl('req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.pem -days 900 -subj /CN=Radice -addext keyUsage=critical,keyCertSign,cRLSign')
        openssl('req -newkey rsa:2048 -nodes -keyout srv.key -out srv.csr -subj /CN=srv.example.it')
        (here / 'ext').write_text('subjectAltName=DNS:srv.example.it,IP:10.0.0.5\nbasicConstraints=critical,CA:FALSE\nextendedKeyUsage=serverAuth\ncrlDistributionPoints=URI:http://crl.example.it/r.crl\nauthorityInfoAccess=OCSP;URI:http://ocsp.example.it\n1.2.3.4=ASN1:UTF8String:mia\n')
        openssl('x509 -req -in srv.csr -CA ca.pem -CAkey ca.key -days 60 -extfile ext -out srv.pem')
        openssl('pkcs12 -export -legacy -in srv.pem -inkey srv.key -certfile ca.pem -passout pass:segreta -out vecchio.pfx')
        openssl('pkcs12 -export -in srv.pem -inkey srv.key -passout pass: -out vuota.pfx')
        page.locator('#incolla').fill('non è un certificato')
        expect(page.locator('#errore')).to_contain_text('Non è un certificato')
        chain = (here / 'srv.pem').read_text() + (here / 'ca.pem').read_text()
        paste('CONNECTED(00000003)\ndepth=1 CN = Radice\n---\nCertificate chain\n 0 s:CN = srv.example.it\n' + chain + '---\nServer certificate\n')
        expect(bench).to_have_count(2)
        expect(sheet('srv.example.it')).to_have_attribute('aria-pressed', 'true')
        expect(page.locator('#errore')).to_be_empty()
        paste(chain)
        expect(bench).to_have_count(2)
        page.locator('#file').set_input_files([here / 'vecchio.pfx', here / 'vuota.pfx'])
        expect(page.locator('#chiusoNome')).to_contain_text('vecchio.pfx è protetto')
        page.locator('#password').fill('sbagliata')
        page.locator('#password').press('Enter')
        expect(page.locator('#chiusoErrore')).to_contain_text('Password errata')
        page.locator('#password').fill('segreta')
        page.locator('#password').press('Enter')
        expect(bench).to_have_count(3)
        # Il PFX con la password vuota si è aperto senza chiedere niente.
        expect(page.locator('#chiuso')).to_be_hidden()
        expect(sheet('srv.example.it')).to_contain_text('con chiave')

        # Leggi: dati, impronte, testo, ASN.1, esportazioni.
        view = page.locator('#v-leggi')
        expect(view).to_contain_text('DNS:srv.example.it, IP:10.0.0.5')
        expect(view).to_contain_text(openssl('x509 -in srv.pem -noout -sha256 -fingerprint').split('=')[1].strip())
        view.get_by_text('Testo completo').click()
        expect(view.locator('pre:visible')).to_contain_text('X509v3 extensions')
        view.get_by_text('Struttura ASN.1').click()
        expect(view.locator('.asn')).to_contain_text('sha256WithRSAEncryption (1.2.840.113549.1.1.11)')
        assert (here / save('Rapporto PDF')).read_bytes().startswith(b'%PDF-1.4')
        assert '"IP"' in (here / save('Dati JSON')).read_text()
        assert 'srv.example.it;Certificato;Radice' in (here / save('Elenco per Excel')).read_text(encoding='utf-8-sig')

        view.get_by_role('button', name='Copia PEM').click()
        expect(page.locator('#toast')).to_have_text('Copiato')
        assert page.evaluate('navigator.clipboard.readText()').split() == (here / 'srv.pem').read_text().split()

        # Verifica: esito, nome sbagliato, data futura, catena scaricata.
        tab('Verifica')
        verdict = page.locator('#vEsito h2')
        expect(verdict).to_have_text('Valido')
        expect(page.locator('#vEsito .catena li')).to_have_count(2)
        page.locator('#vHost').fill('altro.example.it')
        expect(verdict).to_have_text('Non valido')
        expect(page.locator('#vProve')).to_contain_text('non vale per altro.example.it')
        page.locator('#vHost').fill('10.0.0.5')
        expect(verdict).to_have_text('Valido')
        page.locator('#vUso').select_option('clientAuth')
        expect(page.locator('#vProve')).to_contain_text('Uso non consentito')
        page.locator('#vUso').select_option('')
        page.locator('#vData').fill('2099-01-01')
        expect(page.locator('#vProve')).to_contain_text('è scaduto')
        page.locator('#vData').fill('')
        save('Scarica la catena', 'catena.pem')
        openssl('verify -CAfile ca.pem catena.pem')
        assert (here / save('Scarica il rapporto', 'verifica.pdf')).stat().st_size > 2000
        page.get_by_role('button', name='Togli Radice dal banco').click()
        expect(page.locator('.catena .manca')).to_contain_text('Radice')
        expect(page.locator('#vProve')).to_contain_text('Manca il certificato di chi ha emesso')
        tab('Leggi')
        page.get_by_role('button', name='Rinnova o modifica').click()
        expect(page.locator('#cosaDice')).to_contain_text('crea una richiesta CSR e mandagliela')
        page.evaluate('''texts => {const data = new DataTransfer(); texts.forEach((text, i) => data.items.add(new File([text], `${i}.pem`)));
          document.getElementById('banco').dispatchEvent(new DragEvent('drop', {dataTransfer: data, bubbles: true, cancelable: true}))}''', [(here / name).read_text() for name in ('ca.pem', 'ca.key')])
        expect(bench).to_have_count(4)

        # Converti: ogni formato di ogni elemento, aperto da OpenSSL.
        def convert(item, label, password='', old=False):
            sheet(item).click()
            tab('Converti')
            page.locator('#fFormato').select_option(label=label)
            if page.locator('#fSegreto').is_visible():
                page.locator('#fPassword').fill(password)
                page.locator('#fCompat').set_checked(old)
            return save('Scarica', scope=page.locator('#v-converti'))
        modulus = openssl('rsa -in srv.key -noout -modulus')
        leaf, key = 'Certificatosrv', 'Chiave privataRSA 2048 bit di srv'
        assert openssl(f"x509 -in {convert(leaf, 'PEM')} -noout -modulus") == modulus
        openssl(f"x509 -inform DER -in {convert(leaf, 'DER')} -noout")
        openssl(f"verify -CAfile ca.pem {convert(leaf, 'Catena in PEM')}")
        assert openssl(f"pkcs7 -in {convert(leaf, 'P7B (PKCS#7)')} -print_certs").count('BEGIN') == 2
        page.locator('#fFormato').select_option(label='PFX (PKCS#12)')
        page.locator('#fPassword').fill('')
        page.locator('#fScarica').click()
        expect(page.locator('#fErrore')).to_contain_text('Scrivi una password')
        for old in (False, True):
            name = convert(leaf, 'PFX (PKCS#12)', 'nuova', old)
            assert openssl(f"pkcs12 -in {name} -passin pass:nuova -nodes{' -legacy' if old else ''}").count('BEGIN') == 3
        name = convert(leaf, 'PEM unico con la chiave')
        assert openssl(f'x509 -in {name} -noout -modulus') == openssl(f'rsa -in {name} -noout -modulus') == modulus
        openssl(f"pkey -pubin -in {convert(leaf, 'Chiave pubblica')} -noout")
        assert openssl(f"rsa -in {convert(key, 'PEM (PKCS#8)')} -noout -modulus") == modulus
        assert openssl(f"rsa -in {convert(key, 'PEM (PKCS#8)', 'x1')} -passin pass:x1 -noout -modulus") == modulus
        name = convert(key, 'PEM tradizionale (PKCS#1)')
        assert 'BEGIN RSA PRIVATE KEY' in (here / name).read_text() and openssl(f'rsa -in {name} -noout -modulus') == modulus
        assert openssl(f"rsa -inform DER -in {convert(key, 'DER (PKCS#8)')} -noout -modulus") == modulus
        expect(page.locator('#fTesto')).to_contain_text('non viene mostrata')
        with zipfile.ZipFile(here / convert(leaf, 'Tutto il banco in ZIP', 'zip1')) as archive:
            assert archive.testzip() is None and len(archive.namelist()) == 4
            assert sum(b'ENCRYPTED PRIVATE KEY' in archive.read(n) for n in archive.namelist()) == 2

        # Crea: dalla CSR, che non può farsi CA da sola; rinnovo che conserva le estensioni; errori.
        openssl('req -new -key srv.key -subj /CN=furbo.example.it -addext subjectAltName=DNS:furbo.example.it -addext basicConstraints=critical,CA:TRUE -out furbo.csr')
        page.locator('#file').set_input_files(here / 'furbo.csr')
        tab('Leggi')
        expect(view).to_contain_text('firma valida')
        page.get_by_role('button', name='Firma con una CA').click()
        expect(page.locator('#cosaDice')).to_contain_text('chiede un certificato da CA')
        expect(page.locator('#cFirma option:checked')).to_have_text('Radice')
        made = page.locator('#creato')

        def create(expected):
            page.locator('#crea').click()
            expect(made).to_be_visible(timeout=60000)
            expect(made.locator('h2')).to_have_text(expected)
        create('Certificato creato')
        name = save('Scarica il certificato', scope=made)
        openssl(f'verify -x509_strict -CAfile ca.pem -verify_hostname furbo.example.it {name}')
        assert 'CA:FALSE' in openssl(f'x509 -in {name} -noout -text')
        sheet(leaf).click()
        tab('Leggi')
        page.get_by_role('button', name='Rinnova o modifica').click()
        page.locator('#cSan').fill('srv.example.it\n10.0.0.5\nnuovo.example.it')
        page.locator('#cGiorni').fill('0')
        page.locator('#crea').click()
        expect(page.locator('#cErrore')).to_contain_text('La durata va da')
        page.locator('#cGiorni').fill('45')
        create('Certificato creato')
        save('Scarica il certificato', 'rinnovo.pem', made)
        openssl('verify -CAfile ca.pem -verify_hostname nuovo.example.it rinnovo.pem')
        text = openssl('x509 -in rinnovo.pem -noout -text')
        assert '1.2.3.4:' in text and 'http://crl.example.it/r.crl' in text and openssl('x509 -in rinnovo.pem -noout -modulus') == modulus
        # Da zero, con le opzioni; poi richiesta e chiave.
        page.locator('#cCN').fill('api.example.it')
        page.locator('#cSan').fill('non valido!')
        page.locator('#crea').click()
        expect(page.locator('#cErrore')).to_contain_text('non valido!')
        page.locator('#cSan').fill('')
        page.locator('#cChiave').select_option('P-384')
        page.locator('#cFirma').select_option(label='Radice')
        for group in page.locator('#modulo summary').all():
            group.click()
        page.locator('#cO').fill('Prova, S.p.A.')
        page.locator('#cCriteri').fill('1.2.3.4.5')
        page.locator('#cOcsp').fill('http://ocsp.example.it')
        page.locator('#cPss').check()
        page.locator('#cSerie').fill('AB:CD')
        create('Certificato creato')
        expect(made).to_contain_text('aggiunto anche fra i SAN')
        name = save('Scarica il certificato', scope=made)
        save('Scarica la chiave', 'api.key', made)
        openssl(f'verify -x509_strict -CAfile ca.pem -verify_hostname api.example.it {name}')
        text = openssl(f'x509 -in {name} -noout -text')
        for part in ('Prova, S.p.A.', 'Policy: 1.2.3.4.5', 'rsassaPss', 'secp384r1', 'Serial Number: 43981'):
            assert part in text, part
        assert openssl('pkey -in api.key -pubout') == openssl(f'x509 -in {name} -noout -pubkey')
        page.locator('[data-cosa=csr]').click()
        page.locator('#cPss').uncheck()
        page.locator('#cChiave').select_option('RSA-2048')
        create('Richiesta creata')
        assert 'verify OK' in openssl(f"req -in {save('Scarica la richiesta', scope=made)} -verify -noout")
        page.locator('[data-cosa=key]').click()
        page.locator('#cChiave').select_option('Ed25519')
        create('Chiave creata')
        openssl(f"pkey -in {save('Scarica la chiave', scope=made)} -check -noout")

        # Confronta: chiave giusta, chiave sbagliata, differenze, impronta.
        sheet(leaf).click()
        tab('Confronta')
        result = page.locator('#xEsito')
        against('Chiave privata: RSA 2048 bit di srv.example.it')
        expect(result).to_contain_text('Stessa chiave')
        against('Chiave privata: RSA 2048 bit di Radice')
        expect(result).to_contain_text('Chiavi diverse')
        against('CA radice: Radice')
        expect(result).to_contain_text('differenze')
        page.locator('#xImpronta').fill(openssl('x509 -in ca.pem -noout -sha1 -fingerprint').strip())
        expect(page.locator('#xTrovata')).to_have_text('È l’impronta SHA-1 di Radice.')

        # Revoca: la seconda CRL conserva la prima; Verifica la usa; richiesta e risposta OCSP.
        tab('Revoca')
        serial = openssl('x509 -in srv.pem -noout -serial').strip().split('=')[1]
        page.locator('#rCert .check', has_text='srv.example.it').first.click()
        page.locator('#rMotivo').select_option('keyCompromise')
        page.get_by_role('button', name='Crea CRL').click()
        expect(view).to_contain_text('CRL numero 1')
        tab('Revoca')
        page.locator('#rSerie').fill('12:34')
        page.get_by_role('button', name='Crea CRL').click()
        expect(view).to_contain_text('CRL numero 2')
        expect(view.locator('tbody tr')).to_have_count(2)
        page.locator('#serie').fill('12:34')
        expect(view.locator('tbody tr')).to_have_count(1)
        tab('Converti')
        page.locator('#fFormato').select_option(label='PEM')
        save('Scarica', 'radice.crl', page.locator('#v-converti'))
        text = openssl('crl -in radice.crl -CAfile ca.pem -noout -text')
        assert 'verify OK' in text and serial in text and 'Key Compromise' in text
        assert 'certificate revoked' in openssl('verify -crl_check -CAfile ca.pem -CRLfile radice.crl srv.pem', ok=False)
        sheet(leaf).click()
        tab('Verifica')
        expect(verdict).to_have_text('Non valido')
        expect(page.locator('#vProve')).to_contain_text('è stato revocato')
        tab('Revoca')
        expect(page.locator('#rOcsp pre')).to_contain_text('http://ocsp.example.it')
        save('Scarica la richiesta OCSP', 'domanda')
        (here / 'index').write_text(f'V\t990101000000Z\t\t{serial}\tunknown\t/CN=srv.example.it\n')
        openssl('ocsp -index index -CA ca.pem -rsigner ca.pem -rkey ca.key -reqin domanda -respout risposta.ocsp -ndays 5')
        page.locator('#file').set_input_files(here / 'risposta.ocsp')
        tab('Leggi')
        expect(view.locator('h2').first).to_have_text('Risposta OCSP')
        expect(view.locator('.sigillo')).to_have_class(re.compile('PASS'))

        # CA completa: ogni file dello ZIP funziona.
        clear()
        tab('Crea')
        page.locator('[data-cosa=pki]').click()
        page.locator('#pHost').fill('fw01.example.it, 10.0.0.1\n*.example.it, example.it')
        page.locator('#pPassword').fill('zip2')
        page.locator('#cChiave').select_option('RSA-2048')
        create('CA creata, con 2 certificati')
        expect(bench).to_have_count(8)
        # Le chiavi nuove si perderebbero chiudendo la pagina: il browser avvisa finché non sono scaricate.
        leaving = "() => !dispatchEvent(new Event('beforeunload', {cancelable: true}))"
        assert page.evaluate(leaving)
        with zipfile.ZipFile(here / save('Scarica lo ZIP', scope=made)) as archive:
            assert archive.testzip() is None
            archive.extractall(here / 'pki')
        assert not page.evaluate(leaving)
        for name, host in (('fw01.example.it', '-verify_ip 10.0.0.1'), ('wildcard.example.it', '-verify_hostname www.example.it')):
            path = f'pki/certificati/{name}'
            openssl(f'verify -x509_strict {host} -CAfile pki/ca/CA_radice_interna.crt -untrusted {path}-catena.pem {path}.crt')
            assert openssl(f'pkey -in {path}.key -passin pass:zip2 -pubout') == openssl(f'x509 -in {path}.crt -noout -pubkey')
            assert openssl(f'pkcs12 -in {path}.pfx -passin pass:zip2 -nodes').count('BEGIN') == 4

        # Chiave pubblica, CSR e chiave EC: lettura, copia, ogni formato.
        dialogs.clear()
        page.locator('#svuota').click()  # tutto è stato scaricato: nessuna domanda
        expect(bench).to_have_count(0)
        assert not dialogs, dialogs

        def load(*names):
            page.locator('#file').set_input_files([here / name for name in names])

        def copied():
            expect(page.locator('#toast')).to_have_text('Copiato')
            return page.evaluate('navigator.clipboard.readText()').split()
        openssl('genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out ec.key')
        openssl('pkey -in srv.key -pubout -out srv.pub')
        load('srv.pub')
        tab('Leggi')
        view.get_by_role('button', name='Copia la chiave pubblica').click()
        assert copied() == (here / 'srv.pub').read_text().split()
        public = 'Chiave pubblica'
        openssl(f"pkey -pubin -in {convert(public, 'PEM')} -noout")
        openssl(f"pkey -pubin -inform DER -in {convert(public, 'DER')} -noout")
        load('srv.csr', 'ec.key')
        expect(bench).to_have_count(3)
        tab('Leggi')
        sheet('Richiesta').click()
        view.get_by_role('button', name='Copia PEM').click()
        assert copied() == (here / 'srv.csr').read_text().split()
        view.get_by_text('Testo completo').click()
        view.get_by_role('button', name='Copia il testo').click()
        assert 'srv.example.it' in ' '.join(copied())
        openssl(f"req -in {convert('Richiesta', 'PEM')} -verify -noout")
        openssl(f"req -inform DER -in {convert('Richiesta', 'DER')} -verify -noout")
        page.locator('#fFormato').select_option(label='PEM')
        page.locator('#fCopia').click()
        assert copied() == (here / 'srv.csr').read_text().split()
        name = convert('Chiave privata', 'PEM tradizionale (SEC1)')
        assert 'BEGIN EC PRIVATE KEY' in (here / name).read_text()
        spki = openssl('pkey -in ec.key -pubout')
        assert openssl(f'ec -in {name} -pubout').count(spki.splitlines()[1]) == 1
        for old in (False, True):
            assert openssl(f"pkey -inform DER -in {convert('Chiave privata', 'DER (PKCS#8)', 'x2', old)} -passin pass:x2 -pubout") == spki
        page.locator('[data-mostra=fPassword]').check()
        expect(page.locator('#fPassword')).to_have_attribute('type', 'text')

        # Una richiesta manomessa non si firma; un file protetto si può rifiutare; il testo si può trascinare.
        drop_text = "text => {const data = new DataTransfer(); data.setData('text', text); document.getElementById('banco').dispatchEvent(new DragEvent('drop', {dataTransfer: data, bubbles: true, cancelable: true}))}"
        page.locator('#svuota').click()
        page.evaluate(drop_text, (here / 'ca.pem').read_text() + (here / 'ca.key').read_text())
        expect(bench).to_have_count(2)
        openssl('req -in srv.csr -outform DER -out storta.csr')
        openssl('x509 -in srv.pem -outform DER -out storto.cer')
        for name in ('storta.csr', 'storto.cer'):
            data = bytearray((here / name).read_bytes())
            data[-3] ^= 1
            (here / name).write_bytes(data)
        load('storta.csr')
        tab('Leggi')
        expect(view).to_contain_text('la firma non corrisponde alla chiave')
        page.get_by_role('button', name='Firma con una CA').click()
        page.locator('#crea').click()
        expect(page.locator('#cErrore')).to_contain_text('La firma della richiesta non è valida')
        load('storto.cer')
        tab('Leggi')
        view.get_by_role('button', name='Verifica', exact=True).click()
        expect(verdict).to_have_text('Non valido')
        expect(page.locator('.catena .rotto')).to_contain_text('srv.example.it')
        load('vecchio.pfx')
        page.locator('#chiuso').get_by_role('button', name='Apri').click()
        expect(page.locator('#chiusoErrore')).not_to_be_empty()
        page.locator('#rinuncia').click()
        expect(page.locator('#chiuso')).to_be_hidden()
        expect(bench).to_have_count(4)

        # Crea: modello, partenza da un elemento, chiave del banco, CA vincolata, date, firma scelta.
        tab('Crea')
        page.locator('[data-cosa=cert]').click()
        page.locator('#cOrigine').select_option(label='CA radice: Radice')
        expect(page.locator('#cCN')).to_have_value('Radice')
        page.locator('#cOrigine').select_option('')
        expect(page.locator('#cCN')).to_have_value('')
        page.locator('#cModello').select_option('client')
        assert page.locator('#cEKU input:checked').evaluate_all('all => all.map(i => i.value)') == ['clientAuth']
        page.locator('#cCN').fill('Filiale')
        page.locator('#cSi').fill('filiale.example.it')
        page.locator('#cFirma').select_option(label='Radice')
        page.locator('#crea').click()
        expect(page.locator('#cErrore')).to_contain_text('valgono solo per una CA')
        page.locator('#cModello').select_option('web')
        page.locator('#cCA').check()
        page.locator('#cEKU input:checked').uncheck()
        page.locator('#cPath').fill('0')
        page.locator('#cHash').select_option('SHA512')
        page.locator('#cChiave').select_option('P-256')
        create('Certificato creato')
        name = save('Scarica il certificato', 'filiale.pem', made)
        text = openssl('x509 -in filiale.pem -noout -text')
        for part in ('CA:TRUE, pathlen:0', 'Certificate Sign, CRL Sign', 'Permitted:', 'DNS:filiale.example.it', 'sha512WithRSAEncryption'):
            assert part in text, part
        made.get_by_role('button', name='PFX e altri formati').click()
        expect(page.locator('#fTitolo')).to_have_text('Filiale')
        # La chiave appena creata non è scaricata: per toglierla serve un sì.
        remove = page.get_by_role('button', name='Togli ECDSA P-256 di Filiale dal banco')
        count = bench.count()
        answer[0] = False
        remove.click()
        expect(bench).to_have_count(count)
        answer[0] = True
        remove.click()
        expect(bench).to_have_count(count - 1)
        load('ec.key')
        expect(bench).to_have_count(count)
        for start, note in (('2020-01-01', 'scaduto da'), ('2090-01-01', 'vale dal')):
            tab('Crea')
            page.locator('#cModello').select_option('web')
            page.locator('#cSi').fill('')
            page.locator('#cCN').fill(f'data{start[:4]}.example.it')
            page.locator('#cChiave').select_option(page.locator('#cChiave option', has_text='Sul banco: ECDSA P-256').get_attribute('value'))
            page.locator('#cFirma').select_option('')
            page.locator('#cDal').fill(start)
            page.locator('#cGiorni').fill('30')
            if start < '2021':
                page.locator('#cPss').check()
                page.locator('#crea').click()
                expect(page.locator('#cErrore')).to_contain_text('RSA-PSS richiede')
                page.locator('#cPss').uncheck()
            create('Certificato creato')
            expect(sheet(f'Certificatodata{start[:4]}')).to_contain_text(note)
            name = save('Scarica il certificato', scope=made)
            assert openssl(f'x509 -in {name} -noout -pubkey') == spki
            assert openssl(f'x509 -in {name} -noout -startdate -dateopt iso_8601').strip() == f'notBefore={start} 00:00:00Z'
            page.locator('#cDal').fill('')
        page.locator('[data-cosa=pki]').click()
        for field, value, message in (('#pHost', '', 'almeno un nome'), ('#cGiorni', '0', 'da 1 a 3650'), ('#pCatena input >> nth=0', '', 'Dai un nome')):
            page.locator('#pHost').fill('uno.example.it')
            page.locator(field).fill(value)
            page.locator('#crea').click()
            expect(page.locator('#cErrore')).to_contain_text(message)
            page.locator('#cGiorni').fill('30')

        # Due radici con lo stesso nome e la stessa chiave: la catena si può scegliere.
        dialogs.clear()
        page.locator('#svuota').click()
        expect(bench).to_have_count(0)
        openssl('req -x509 -key ca.key -out ca2.pem -days 5 -subj /CN=Radice -addext keyUsage=critical,keyCertSign,cRLSign')
        load('srv.pem', 'ca.pem', 'ca2.pem', 'ca.key')
        sheet('Certificatosrv').click()
        tab('Verifica')
        expect(page.locator('#vPercorso option')).to_have_count(2)
        expect(verdict).to_have_text('Valido')
        page.locator('#vPercorso').select_option('1')
        expect(page.locator('#vEsito .catena li').last).to_contain_text('scade fra')
        expect(verdict).to_have_text('Valido, con avvertenze')
        page.get_by_role('button', name='Togli Radice dal banco').last.click()

        # Revoca: ripensarci, sceglierne la base, due CRL e due risposte OCSP a confronto, elenco per Excel.
        for number in ('12:34', '56:78'):
            tab('Revoca')
            box = page.locator('#rCert .check', has_text='srv.example.it')
            expect(box).to_have_count(1)
            box.click()
            if number == '12:34':  # segnato e poi tolto dal banco: non deve finire nella CRL
                page.get_by_role('button', name='Togli srv.example.it dal banco').click()
                expect(box).to_have_count(0)
                load('srv.pem')
                expect(box.locator('input')).not_to_be_checked()
            else:
                box.click()
            page.locator('#rBase').select_option('zero')
            page.locator('#rSerie').fill(number)
            page.get_by_role('button', name='Crea CRL').click()
            expect(view.locator('tbody tr')).to_have_count(1)
            expect(view.locator('tbody')).to_contain_text(number)
            assert number in (here / save('Elenco per Excel', scope=view)).read_text(encoding='utf-8-sig')
        tab('Confronta')
        against('CRL: Radice')
        expect(result).to_contain_text('Numeri di serie presenti in una sola CRL')
        expect(result).to_contain_text('12:34')
        expect(result).to_contain_text('56:78')
        against('Chiave privata: RSA 2048 bit di Radice')
        expect(result).to_contain_text('niente da confrontare')
        tab('Revoca')
        page.locator('#rGiorni').fill('0')
        page.get_by_role('button', name='Crea CRL').click()
        expect(page.locator('#rErrore')).to_contain_text('da 1 a 3650')
        sheet('Certificatosrv').click()
        page.get_by_role('button', name='Copia il comando').click()
        assert copied()[0] == 'curl' and page.evaluate('navigator.clipboard.readText()').endswith('"http://ocsp.example.it"')
        (here / 'index').write_text(f'R\t990101000000Z\t261201000000Z,keyCompromise\t{serial}\tunknown\t/CN=srv.example.it\n')
        openssl('ocsp -index index -CA ca.pem -rsigner ca.pem -rkey ca.key -reqin domanda -respout revocato.ocsp -ndays 5')
        load('risposta.ocsp', 'revocato.ocsp')
        reply = page.locator('.foglio', has_text='Risposta OCSP')
        expect(reply).to_have_count(2)
        reply.last.click()
        tab('Leggi')
        expect(view.locator('.sigillo')).to_have_class(re.compile('FAIL'))
        expect(view).to_contain_text('keyCompromise')
        tab('Confronta')
        against('Risposta OCSP')
        expect(result).to_contain_text('revoked')
        rows = result.locator('tbody tr').count()
        page.locator('#xSolo').uncheck()
        assert result.locator('tbody tr').count() > rows
        assert 'Cert Status: good' in openssl(f"ocsp -respin {convert('Risposta OCSP', 'DER')} -text -noverify")

        # ZIP di un banco misto, CA senza password e con nomi ripetuti, emittente da scaricare, esempio.
        load('srv.pub')
        with zipfile.ZipFile(here / convert('Certificatosrv', 'Tutto il banco in ZIP')) as archive:
            names = archive.namelist()
            assert len(names) == len(set(names)) == bench.count() and {'risposta.ocsp', 'risposta-2.ocsp', 'Radice.crl.pem', 'Radice-2.crl.pem'} <= set(names), names
            assert sum(b'BEGIN PRIVATE KEY' in archive.read(n) for n in names) == 1
        page.locator('#svuota').click()
        tab('Crea')
        page.get_by_label('CA radice', exact=True).fill('Radice due')
        page.get_by_role('button', name='Togli CA intermedia').click()
        page.locator('#pPassword').fill('')
        page.locator('#pHost').fill('doppio.example.it\ndoppio.example.it')
        page.locator('#cChiave').select_option('P-256')
        create('CA creata, con 2 certificati')
        with zipfile.ZipFile(here / save('Scarica lo ZIP', scope=made)) as archive:
            archive.extractall(here / 'pki2')
        for name in ('doppio.example.it', 'doppio.example.it-2'):
            openssl(f'verify -x509_strict -CAfile pki2/ca/Radice_due.crt pki2/certificati/{name}.crt')
            assert openssl(f'pkey -in pki2/certificati/{name}.key -pubout') == openssl(f'x509 -in pki2/certificati/{name}.crt -noout -pubkey')
        page.locator('#svuota').click()
        (here / 'ext').write_text('subjectAltName=DNS:lontano.example.it\nauthorityInfoAccess=caIssuers;URI:http://ca.example.it/radice.cer\n')
        openssl('x509 -req -in srv.csr -CA ca.pem -CAkey ca.key -days 60 -extfile ext -out lontano.pem')
        load('lontano.pem')
        tab('Verifica')
        expect(page.locator('.catena .manca a')).to_have_attribute('href', 'http://ca.example.it/radice.cer')
        page.locator('#svuota').click()
        page.locator('#esempio').click()
        expect(bench).to_have_count(5)
        expect(verdict).to_have_text('Valido')
        assert not dialogs, dialogs

        # Tutto resta nella pagina e niente esce dal riquadro su uno schermo stretto.
        assert page.evaluate('localStorage.length + sessionStorage.length + document.cookie.length') == 0
        page.set_viewport_size({'width': 320, 'height': 812})
        for name in ('Leggi', 'Verifica', 'Crea', 'Converti', 'Confronta', 'Revoca'):
            tab(name)
            page.wait_for_timeout(150)
            assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), name
        page.locator('#svuota').click()
        expect(bench).to_have_count(0)
        page.close()
