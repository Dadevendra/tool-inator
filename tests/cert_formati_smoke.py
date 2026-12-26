"""Cert-inator nel browser: file firmati e cifrati, formati di Java, SSH e web, CA esistente, promemoria.
OpenSSL, keytool e ssh-keygen giudicano i file scaricati; gli ultimi due solo se sono installati."""
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

from playwright.sync_api import expect


def check(browser, base, errors):
    with tempfile.TemporaryDirectory() as folder:
        here = Path(folder)

        def run(line, ok=True):
            result = subprocess.run(line.split(), cwd=here, capture_output=True, text=True)
            assert (result.returncode == 0) is ok, f'{line}\n{result.stdout}{result.stderr}'
            return result.stdout + result.stderr

        page = browser.new_page(viewport={'width': 1365, 'height': 900})
        page.on('pageerror', lambda error: errors.append(f'Cert-inator, formati: {error}'))
        page.on('dialog', lambda dialog: dialog.accept())
        page.goto(f'{base}/Cert-inator.html')
        bench, view, sign, made = page.locator('.foglio'), page.locator('#v-leggi'), page.locator('#v-firma'), page.locator('#creato')

        def sheet(text):
            return page.locator('.foglio', has_text=text).first

        def tab(name):
            page.locator('#tabs').get_by_role('link', name=name, exact=True).click()

        def save(button, name=None, scope=page):
            with page.expect_download() as info:
                scope.get_by_role('button', name=button, exact=True).first.click()
            name = name or info.value.suggested_filename
            info.value.save_as(here / name)
            return name

        def load(*names):
            page.locator('#file').set_input_files([here / name for name in names])

        def convert(item, label, password=None):
            sheet(item).click()
            tab('Converti')
            page.locator('#fFormato').select_option(label=label)
            if password is not None:
                page.locator('#fPassword').fill(password)
            return save('Scarica', scope=page.locator('#v-converti'))

        # Il collegamento al programma si apre in un'altra scheda, senza perdere il banco.
        link = page.get_by_role('link', name='Potenzia a Ultracert-inator')
        expect(link).to_have_attribute('href', 'https://github.com/Dadevendra/ultracert-inator')
        expect(link).to_have_attribute('target', '_blank')

        tab('Firma')
        expect(page.locator('#sVai')).to_be_disabled()
        run('openssl req -x509 -newkey rsa:2048 -nodes -keyout ca.key -out ca.pem -days 900 -subj /CN=Radice -addext keyUsage=critical,keyCertSign,cRLSign')
        for name in ('anna', 'bruno'):
            run(f'openssl req -newkey rsa:2048 -nodes -keyout {name}.key -out {name}.csr -subj /CN={name}')
            (here / 'ext').write_text('basicConstraints=critical,CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=emailProtection\nsubjectAltName=email:x@example.it\nauthorityKeyIdentifier=keyid\n')
            run(f'openssl x509 -req -in {name}.csr -CA ca.pem -CAkey ca.key -days 60 -extfile ext -out {name}.pem')
        (here / 'contratto.pdf').write_bytes(b'%PDF-1.4\r\nun contratto\n\x00\xff')
        text = (here / 'contratto.pdf').read_bytes()
        load('anna.pem', 'anna.key', 'ca.pem')
        expect(bench).to_have_count(3)

        # Firma con il contenuto: OpenSSL la accetta, la pagina la rilegge, una seconda firma si aggiunge.
        page.locator('#sVai').click()
        expect(page.locator('#sErrore')).to_contain_text('Scegli prima il file')
        page.locator('#sFile').set_input_files(here / 'contratto.pdf')
        expect(page.locator('#sFileNome')).to_contain_text('contratto.pdf')
        page.locator('#sVai').click()
        expect(page.locator('#sEsito')).to_contain_text('File firmato')
        assert save('Scarica', scope=page.locator('#sEsito')) == 'contratto.pdf.p7m'
        run('openssl cms -verify -binary -inform DER -in contratto.pdf.p7m -CAfile ca.pem -out uscito.pdf')
        assert (here / 'uscito.pdf').read_bytes() == text
        page.reload()
        load('contratto.pdf.p7m')
        tab('Leggi')
        expect(view).to_contain_text('1 firma valida')
        expect(view).to_contain_text('Firma di anna')
        assert save('Scarica il contenuto', scope=view) == 'contratto.pdf' and (here / 'contratto.pdf').read_bytes() == text
        load('bruno.pem', 'bruno.key')
        sheet('contratto.pdf').click()
        tab('Leggi')
        view.get_by_role('button', name='Aggiungi una firma').click()
        expect(page.locator('#sFileNome')).to_contain_text('già firmato')
        page.locator('#sVai').click()
        expect(page.locator('#sEsito')).to_contain_text('2 firme')
        save('Scarica', 'due.p7m', page.locator('#sEsito'))
        run('openssl cms -verify -binary -inform DER -in due.p7m -CAfile ca.pem -out uscito.pdf')
        page.locator('#sEsito').get_by_role('button', name='Metti sul banco').click()
        expect(view).to_contain_text('2 firme valide')

        # Firma separata: si controlla solo con il file giusto.
        tab('Firma')
        page.locator('#sFile').set_input_files(here / 'contratto.pdf')
        page.locator('#sSeparata').check()
        page.locator('#sVai').click()
        assert save('Scarica', scope=page.locator('#sEsito')) == 'contratto.pdf.p7s'
        run('openssl cms -verify -binary -inform DER -in contratto.pdf.p7s -content contratto.pdf -CAfile ca.pem -out uscito.pdf')
        load('contratto.pdf.p7s')
        tab('Leggi')
        expect(view).to_contain_text('scegli il file a cui si riferisce')
        (here / 'altro.pdf').write_bytes(b'altro')
        view.locator('input[type=file]').set_input_files(here / 'altro.pdf')
        expect(view.locator('.sigillo')).to_have_class(re.compile('FAIL'))
        view.locator('input[type=file]').set_input_files(here / 'contratto.pdf')
        expect(view.locator('.sigillo')).to_have_class(re.compile('PASS'))

        # Cifra per un destinatario: OpenSSL lo apre, la pagina anche ma solo con la chiave.
        tab('Firma')
        page.locator('[data-cosa=cifra]').click()
        page.locator('#sVai').click()
        expect(page.locator('#sErrore')).to_contain_text('almeno un destinatario')
        page.locator('#sPerChi .check', has_text='bruno').click()
        page.locator('#sVai').click()
        expect(page.locator('#sEsito')).to_contain_text('Lo può aprire bruno')
        assert save('Scarica', scope=page.locator('#sEsito')) == 'contratto.pdf.p7e'
        run('openssl cms -decrypt -binary -inform DER -in contratto.pdf.p7e -recip bruno.pem -inkey bruno.key -out uscito.pdf')
        assert (here / 'uscito.pdf').read_bytes() == text
        page.reload()
        load('contratto.pdf.p7e')
        tab('Leggi')
        expect(view).to_contain_text('per aprirlo metti sul banco')
        load('bruno.pem', 'bruno.key')
        sheet('contratto.pdf').click()
        assert save('Decifra', 'chiaro.pdf', view) == 'chiaro.pdf' and (here / 'chiaro.pdf').read_bytes() == text

        # Formati di Java, SSH, web e DNS.
        load('ca.pem', 'ca.key')
        person, key = 'Certificatobruno', 'Chiave privataRSA 2048 bit di bruno'
        sheet(person).click()
        tab('Converti')
        page.locator('#fFormato').select_option(label='Keystore Java (JKS)')
        page.locator('#fPassword').fill('corta')
        page.locator('#fScarica').click()
        expect(page.locator('#fErrore')).to_contain_text('almeno 6 caratteri')
        store, trust = convert(person, 'Keystore Java (JKS)', 'segreta'), convert(person, 'Truststore Java (JKS)', 'segreta')
        if shutil.which('keytool'):
            assert 'PrivateKeyEntry' in run(f'keytool -list -keystore {store} -storepass segreta')
            assert run(f'keytool -list -keystore {trust} -storepass segreta').count('trustedCertEntry') == 2
        ssh = convert(key, 'OpenSSH', 'segreta')
        (here / ssh).chmod(0o600)
        line = (here / convert(key, 'OpenSSH pubblica')).read_text()
        assert line.startswith('ssh-rsa AAAA')
        if shutil.which('ssh-keygen'):
            assert run(f'ssh-keygen -y -P segreta -f {ssh}').split()[1] == line.split()[1]
        assert '"d"' in (here / convert(key, 'JWK')).read_text() and '"d"' not in (here / convert(key, 'JWK pubblica (JWKS)')).read_text()
        assert 'v=DKIM1' in (here / convert(key, 'Record DNS DKIM')).read_text()
        name = convert(person, 'Configurazione OpenSSL')
        run(f'openssl req -new -newkey rsa:2048 -nodes -keyout nuova.key -config {name} -out nuova.csr')
        assert 'x@example.it' in run('openssl req -in nuova.csr -noout -text')
        assert '[NewRequest]' in (here / convert(person, 'Configurazione certreq')).read_text(encoding='utf-8-sig')
        assert '_443._tcp' in (here / convert('CA radiceRadice', 'Record DNS TLSA (DANE)')).read_text()
        assert (here / save('Promemoria scadenze')).read_text().count('BEGIN:VEVENT') == 2

        # Lo stesso materiale si riapre: keystore con password, chiave SSH protetta, JWK.
        page.locator('#svuota').click()
        for name in (store, ssh):
            load(name)
            expect(page.locator('#chiusoNome')).to_contain_text(f'{name} è protetto')
            page.locator('#password').fill('segreta')
            page.locator('#password').press('Enter')
            expect(sheet('Chiave privata')).to_be_visible()
            page.locator('#svuota').click()
            expect(bench).to_have_count(0)

        # Una CA sul banco firma più certificati insieme, con estensioni e una risposta OCSP.
        load('ca.pem', 'ca.key')
        tab('Crea')
        page.locator('[data-cosa=pki]').click()
        page.locator('#pDa').select_option(label='Radice')
        expect(page.locator('#pNuova')).to_be_hidden()
        page.locator('#pHost').fill('uno.example.it\ndue.example.it')
        page.locator('#pModello').select_option('web')
        page.locator('#cChiave').select_option('P-256')
        page.locator('#cGiorni').fill('90')
        page.locator('#crea').click()
        expect(made).to_contain_text('2 certificati creati')
        with zipfile.ZipFile(here / save('Scarica lo ZIP', scope=made)) as archive:
            archive.extractall(here / 'pki')
        for name in ('uno', 'due'):
            run(f'openssl verify -x509_strict -verify_hostname {name}.example.it -CAfile ca.pem pki/certificati/{name}.example.it.crt')
        page.locator('[data-cosa=cert]').click()
        page.locator('#cCN').fill('tre.example.it')
        page.locator('#modulo summary', has_text='altre estensioni').click()
        page.locator('#cEstensioni').fill('sbagliata')
        page.locator('#cFirma').select_option(label='Radice')
        page.locator('#crea').click()
        expect(page.locator('#cErrore')).to_contain_text('sbagliata')
        page.locator('#cEstensioni').fill('1.2.3.4=ciao')
        page.locator('#crea').click()
        expect(made.locator('h2')).to_have_text('Certificato creato')
        name = save('Scarica il certificato', scope=made)
        assert '1.2.3.4:' in run(f'openssl x509 -in {name} -noout -text')
        sheet('Certificatotre').click()
        tab('Revoca')
        page.get_by_role('button', name='Crea una risposta OCSP').click()
        expect(view.locator('h2').first).to_have_text('Risposta OCSP')
        expect(view.locator('.sigillo')).to_have_class(re.compile('PASS'))
        run(f"openssl ocsp -respin {convert('Risposta OCSP', 'DER')} -issuer ca.pem -cert {name} -CAfile ca.pem")

        # Con lo schermo stretto niente esce dal riquadro, da vuoto e con i file firmati sul banco.
        load('due.p7m', 'contratto.pdf.p7e')
        page.set_viewport_size({'width': 320, 'height': 812})
        for item in ('due', 'contratto'):
            sheet(item).click()
            for name in ('Leggi', 'Converti', 'Firma', 'Confronta', 'Verifica', 'Revoca'):
                tab(name)
                page.wait_for_timeout(100)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{item}: {name}'
        page.close()
