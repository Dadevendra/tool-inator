"""Cert-inator nel browser: filtri del banco, nomi alternativi, modelli per riga, gerarchia, confronto di più elementi,
rapporti, ASN.1 e OID. OpenSSL giudica i file scaricati."""
import json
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
        page.on('pageerror', lambda error: errors.append(f'Cert-inator, strumenti: {error}'))
        asked, answer = [], [True]

        def reply(dialog):
            asked.append(dialog.message)
            dialog.accept() if answer[0] else dialog.dismiss()
        page.on('dialog', reply)
        page.goto(f'{base}/Cert-inator.html')
        bench, view, made, toast = page.locator('.foglio'), page.locator('#v-leggi'), page.locator('#creato'), page.locator('#toast')

        def tab(name):
            page.locator('#tabs').get_by_role('link', name=name, exact=True).click()

        def sheet(text):
            return page.locator('.foglio', has_text=text).first

        def save(button, name=None, scope=page):
            with page.expect_download() as info:
                scope.get_by_role('button', name=button, exact=True).first.click()
            name = name or info.value.suggested_filename
            info.value.save_as(here / name)
            return name

        def load(*names):
            page.locator('#file').set_input_files([here / name for name in names])

        # Un OID si riconosce anche con il banco vuoto.
        tab('Confronta')
        expect(page.locator('#vuoto')).to_contain_text('almeno due elementi')
        for text, found in (('2.5.29.17', '2.5.29.17 è Subject Alternative Name.'), ('server auth', re.compile('1.3.6.1.5.5.7.3.1')), ('1.3.6.1.4.1.311.99', re.compile('numero 311')), ('1.2.3', 'Non conosco questo OID.')):
            page.locator('#xImpronta').fill(text)
            expect(page.locator('#xTrovata')).to_have_text(found)

        # Banco: scadenze, ricerca, ordine, doppioni.
        (here / 'ca.cnf').write_text('[ca]\ndefault_ca=c\n[c]\ndatabase=indice\nrand_serial=yes\nnew_certs_dir=.\ndefault_md=sha256\npolicy=p\n[p]\ncommonName=supplied\n')
        (here / 'indice').touch()
        for name, days in (('uno', 5), ('due', 40), ('tre', 200), ('scaduto', 0)):
            openssl(f'req -newkey rsa:2048 -nodes -keyout {name}.key -out {name}.csr -subj /CN={name}.example.it')
            (here / 'ext').write_text(f'subjectAltName=DNS:{name}.example.it,DNS:altro-{name}.example.it\n')
            # Non tutte le versioni di `openssl x509` fanno un certificato già scaduto; `openssl ca` sì.
            openssl(f'x509 -req -in {name}.csr -signkey {name}.key -days {days} -extfile ext -out {name}.pem' if days else
                    f'ca -batch -notext -config ca.cnf -selfsign -keyfile {name}.key -in {name}.csr -startdate 20200101000000Z -enddate 20210101000000Z -extfile ext -out {name}.pem')
        load('tre.pem', 'uno.pem', 'due.pem', 'scaduto.pem', 'uno.key')
        expect(bench).to_have_count(5)
        expect(toast).to_have_text('Sul banco: 5 elementi nuovi')
        load('uno.pem')
        expect(toast).to_have_text('Era già sul banco: uno.example.it')
        (here / 'doppio.pem').write_text((here / 'uno.pem').read_text() * 2 + (here / 'due.pem').read_text())
        load('doppio.pem')
        expect(toast).to_have_text('Sul banco: 0 elementi nuovi, 3 doppioni scartati')
        scade = page.locator('#bScade')
        for value, names in (('7', ['uno']), ('60', ['uno', 'due']), ('oltre', ['tre']), ('scaduti', ['scaduto'])):
            scade.select_option(value)
            shown = page.locator('.foglio b').all_inner_texts()
            assert sorted(shown) == sorted(f'{n}.example.it' for n in names), (value, shown)
        scade.select_option('')
        page.locator('#bOrdine').select_option('scade')
        assert page.locator('.foglio b').all_inner_texts()[0] == 'scaduto.example.it'
        page.locator('#bCerca').fill('ALTRO-due')
        expect(bench).to_have_count(1)
        expect(page.locator('#bConta')).to_have_text('1 di 5 elementi')
        assert (here / save('Elenco per Excel')).read_text(encoding='utf-8-sig').count('example.it;Certificato') == 1
        page.locator('#bCerca').fill('niente')
        expect(bench).to_have_count(0)
        # Un file nuovo si vede sempre, anche con il filtro acceso.
        load('due.key')
        expect(bench).to_have_count(6)

        # Converti: un solo PEM con tutti i certificati; una chiave in chiaro esce solo dopo la conferma.
        sheet('Certificatouno').click()
        tab('Converti')
        page.locator('#fFormato').select_option(label='Tutti i certificati in PEM')
        name = save('Scarica', scope=page.locator('#v-converti'))
        assert name == 'banco.pem' and (here / name).read_text().count('BEGIN CERTIFICATE') == 4
        page.locator('#fFormato').select_option(label='PEM unico con la chiave')
        assert not asked
        answer[0] = False
        page.locator('#fScarica').click()
        page.wait_for_timeout(200)
        assert len(asked) == 1 and 'senza password' in asked[0]
        answer[0] = True
        assert 'PRIVATE KEY' in (here / save('Scarica', scope=page.locator('#v-converti'))).read_text() and len(asked) == 2
        page.locator('#fPassword').fill('x')
        assert 'ENCRYPTED PRIVATE KEY' in (here / save('Scarica', scope=page.locator('#v-converti'))).read_text() and len(asked) == 2
        page.locator('#svuota').click()
        expect(bench).to_have_count(0)
        load('uno.pem', 'due.pem', 'tre.pem', 'uno.key')
        expect(scade.locator('option:checked')).to_have_text('Tutte')
        expect(page.locator('#bOrdine option:checked')).to_have_text('Di arrivo')
        page.locator('#svuota').click()

        # Crea: nomi ripetuti, errori mentre si scrive, spiegazioni.
        tab('Crea')
        names = page.locator('#cSan')
        names.fill('b.example.it\na.example.it\nA.example.it\n10.0.0.1')
        expect(page.locator('#cSanDice')).to_have_text('2 DNS, 1 IP. 1 è ripetuto: entrerà una volta sola')
        page.locator('#cSanOrdina').click()
        expect(names).to_have_value('a.example.it\nb.example.it\n10.0.0.1')
        names.fill('a.example.it\nx y')
        expect(page.locator('#cSanMale')).to_have_text('x y: Un nome di rete non può contenere spazi')
        expect(names).to_have_attribute('aria-invalid', 'true')
        names.fill('b.example.it\nB.example.it')
        expect(page.locator('#cSanMale')).to_be_empty()
        page.get_by_role('button', name='Spiega: Firmato da').click()
        expect(page.locator('#cFirmaAiuto')).to_be_visible()
        page.locator('#cCN').fill('b.example.it')
        page.locator('#cChiave').select_option('P-256')
        page.locator('#crea').click()
        expect(made.locator('h2')).to_have_text('Certificato creato')
        assert openssl(f"x509 -in {save('Scarica il certificato', scope=made)} -noout -text").count('DNS:') == 1
        page.locator('#svuota').click()

        # CA completa: un modello per riga; l'albero mostra chi ha firmato chi.
        page.locator('[data-cosa=pki]').click()
        page.locator('#pHost').fill('www.example.it\nvpn.example.it, 10.0.0.1\nMario Rossi')
        page.locator('#pModello').select_option('web')
        expect(page.locator('#pHostMale')).to_contain_text('Mario Rossi')
        page.get_by_label('Modello di vpn.example.it').select_option('vpn')
        page.get_by_label('Modello di Mario Rossi').select_option('code')
        expect(page.locator('#pHostMale')).to_be_empty()
        # Le righe si spostano, il modello scelto resta con il suo nome.
        page.locator('#pHost').fill('Mario Rossi\nwww.example.it\nvpn.example.it, 10.0.0.1')
        expect(page.get_by_label('Modello di Mario Rossi')).to_have_value('code')
        page.locator('#cChiave').select_option('P-256')
        page.locator('#crea').click()
        expect(made.locator('h2')).to_have_text('CA creata, con 3 certificati')
        expect(made.locator('.rami > li')).to_have_count(1)
        expect(made.locator('.rami ul ul > li')).to_have_count(3)
        asked.clear()
        with zipfile.ZipFile(here / save('Scarica lo ZIP', scope=made)) as archive:
            archive.extractall(here / 'pki')
        assert len(asked) == 1
        for name, usage in (('www.example.it', 'TLS Web Server Authentication'), ('vpn.example.it', 'ipsec'), ('Mario_Rossi', 'Code Signing')):
            text = openssl(f'x509 -in pki/certificati/{name}.crt -noout -text')
            assert usage.lower() in text.lower(), text
            openssl(f'verify -x509_strict -CAfile pki/ca/CA_radice_interna.crt -untrusted pki/ca/CA_intermedia_interna.crt pki/certificati/{name}.crt')

        # La catena si crea e si riordina con il mouse, con le frecce e con il dito.
        def drag(target, rows, start, end):
            grip = target.locator(f'{rows} .maniglia')
            grip.nth(start).scroll_into_view_if_needed()
            a, b = grip.nth(start).bounding_box(), grip.nth(end).bounding_box()
            x, y = a['x'] + a['width'] / 2, a['height'] / 2
            target.mouse.move(x, a['y'] + y)
            target.mouse.down()
            target.mouse.move(x, b['y'] + y, steps=12)
            target.mouse.up()
        steps = page.locator('#pCatena input')

        def order():
            return [box.input_value() for box in steps.all()]
        page.locator('[data-cosa=pki]').click()
        page.locator('#pDa').select_option('')
        for name in ('Reparto', 'Gruppo'):
            page.locator('#pAggiungi').click()
            page.keyboard.type(name)
        drag(page, '#pCatena', 3, 1)
        assert order() == ['CA radice interna', 'Gruppo', 'CA intermedia interna', 'Reparto']
        page.keyboard.press('ArrowDown')
        assert order() == ['CA radice interna', 'CA intermedia interna', 'Gruppo', 'Reparto']
        page.keyboard.press('ArrowUp')
        page.get_by_role('button', name='Togli CA intermedia 2').click()
        steps.nth(0).fill('Radice lunga')
        steps.nth(2).fill('Radice lunga')
        page.locator('#pHost').fill('lunga.example.it')
        page.locator('#crea').click()
        expect(page.locator('#cErrore')).to_contain_text('stesso nome')
        steps.nth(2).fill('Reparto')
        page.locator('#crea').click()
        expect(made.locator('h2')).to_have_text('CA creata, con 1 certificato')
        assert made.locator('.rami b').all_inner_texts() == ['Radice lunga', 'Gruppo', 'Reparto', 'lunga.example.it']
        with zipfile.ZipFile(here / save('Scarica lo ZIP', scope=made)) as archive:
            archive.extractall(here / 'lunga')

        def subjects(text):
            return re.findall(r'subject=.*?CN ?= ?([^\n,]+)', text)

        def in_pem(name):
            return subjects(openssl(f'storeutl -noout -text -certs {name}').replace('Subject: ', 'subject='))
        chain = 'lunga/certificati/lunga.example.it-catena.pem'
        assert in_pem(chain) == ['lunga.example.it', 'Reparto', 'Gruppo']
        openssl(f'verify -x509_strict -CAfile lunga/ca/Radice_lunga.crt -untrusted {chain} lunga/certificati/lunga.example.it.crt')

        tab('Verifica')
        page.get_by_role('button', name='Riordina o modifica').click()
        row, note, convert = page.locator('#fFila b'), page.locator('#fFilaDice'), page.locator('#v-converti')
        expect(row).to_have_text(['lunga.example.it', 'Reparto', 'Gruppo'])
        expect(note).to_have_text('Ognuno è firmato da quello sotto.')
        expect(page.locator('#fOrdina')).to_be_hidden()
        drag(page, '#fFila', 0, 2)
        expect(row).to_have_text(['Reparto', 'Gruppo', 'lunga.example.it'])
        expect(page.get_by_role('button', name='Sposta lunga.example.it, 3 di 3')).to_be_focused()
        expect(note).to_contain_text('Dove la linea è spezzata')
        expect(page.locator('#fFila .rotto')).to_have_count(1)
        assert in_pem(save('Scarica', 'mia.pem', convert)) == ['Reparto', 'Gruppo', 'lunga.example.it']
        page.get_by_role('button', name='Sposta Reparto, 1 di 3').press('ArrowDown')
        expect(row).to_have_text(['Gruppo', 'Reparto', 'lunga.example.it'])
        expect(note).to_contain_text('Ognuno è firmato da quello sopra')
        page.get_by_role('button', name='Togli Reparto', exact=True).click()
        expect(row).to_have_text(['Gruppo', 'lunga.example.it'])
        page.locator('#fAggiungi').select_option(label='CA intermedia: Reparto')
        page.locator('#fAggiungi').select_option(label='CA radice: Radice lunga')
        expect(row).to_have_text(['Gruppo', 'lunga.example.it', 'Reparto', 'Radice lunga'])
        # Con la chiave il suo certificato resta il primo; l'ordine degli altri si cambia.
        page.locator('#fFormato').select_option(label='PFX (PKCS#12)')
        expect(row).to_have_text(['lunga.example.it', 'Gruppo', 'Reparto', 'Radice lunga'])
        expect(page.locator('#fFila li').first.locator('button')).to_have_count(0)
        page.locator('#fPassword').fill('x')
        name = save('Scarica', scope=convert)
        assert subjects(openssl(f'pkcs12 -in {name} -passin pass:x -nokeys')) == ['lunga.example.it', 'Gruppo', 'Reparto', 'Radice lunga']
        page.locator('#fFormato').select_option(label='P7B (PKCS#7)')
        name = save('Scarica', scope=convert)
        assert subjects(openssl(f'pkcs7 -in {name} -print_certs -noout')) == ['Gruppo', 'lunga.example.it', 'Reparto', 'Radice lunga']
        page.locator('#fOrdina').click()
        expect(row).to_have_text(['lunga.example.it', 'Reparto', 'Gruppo', 'Radice lunga'])
        expect(page.locator('#fOrdina')).to_be_hidden()
        page.locator('#fFormato').select_option(label='Tutti i certificati in PEM')
        expect(row).to_have_count(9)
        expect(page.locator('#fFila .rotto')).to_have_count(0)
        # Un elenco lungo scorre, anche mentre si trascina verso il bordo.
        names = row.all_inner_texts()
        page.locator('#fFila .maniglia').last.scroll_into_view_if_needed()
        assert page.locator('#fFila').evaluate('list => list.scrollTop') > 0
        a, b = page.locator('#fFila .maniglia').last.bounding_box(), page.locator('#fFila').bounding_box()
        page.mouse.move(a['x'] + 16, a['y'] + 16)
        page.mouse.down()
        page.mouse.move(a['x'] + 16, b['y'] - 10, steps=10)
        for shift in range(60):
            page.mouse.move(a['x'] + 16, b['y'] - 10 - shift % 2)
        page.mouse.up()
        expect(row).to_have_text([names[-1], *names[:-1]])
        # Un altro elemento riparte dalla sua catena.
        sheet('Certificatowww').click()
        page.locator('#fFormato').select_option(label='Catena in PEM')
        expect(row).to_have_text(['www.example.it', 'CA intermedia interna'])

        phone = browser.new_page(viewport={'width': 390, 'height': 800}, has_touch=True, is_mobile=True)
        phone.on('pageerror', lambda error: errors.append(f'Cert-inator, telefono: {error}'))
        phone.goto(f'{base}/Cert-inator.html#crea')
        phone.locator('#tabs').get_by_role('link', name='Crea', exact=True).tap()
        phone.locator('[data-cosa=pki]').tap()
        phone.locator('#pCatena').scroll_into_view_if_needed()
        grips, touch = phone.locator('#pCatena .maniglia'), phone.context.new_cdp_session(phone)
        a, b = grips.nth(0).bounding_box(), grips.nth(1).bounding_box()
        assert min(a['width'], a['height']) >= 44
        x, y = a['x'] + a['width'] / 2, a['height'] / 2
        touch.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': a['y'] + y}]})
        for part in range(1, 11):
            touch.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x, 'y': a['y'] + y + (b['y'] - a['y']) * part / 10}]})
        touch.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        assert [box.input_value() for box in phone.locator('#pCatena input').all()] == ['CA intermedia interna', 'CA radice interna']
        phone.close()

        # Verifica: rapporti in ogni formato, albero da cui si sceglie un altro certificato.
        sheet('Certificatowww').click()
        tab('Verifica')
        tree = page.locator('#vAlbero')
        expect(tree.locator('li')).to_have_count(9)
        page.locator('#vHost').fill('sbagliato.example.it')
        expect(page.locator('#vEsito h2')).to_have_text('Non valido')
        sizes = {}
        for value in ('pdf', 'breve', 'txt', 'csv', 'json'):
            page.locator('#vRapporto').select_option(value)
            sizes[value] = (here / save('Scarica il rapporto', value)).read_bytes()
        assert sizes['pdf'].startswith(b'%PDF') and len(sizes['breve']) < len(sizes['pdf'])
        assert 'non vale per sbagliato' in sizes['txt'].decode() and sizes['csv'].decode('utf-8-sig').startswith('Esito;Gruppo')
        data = json.loads(sizes['json'])
        assert data['verdict'] == 'FAIL' and len(data['chain']) == 3 and any(c['status'] == 'FAIL' for c in data['checks'])
        page.locator('#vHost').fill('')
        tree.get_by_role('button', name='vpn.example.it').click()
        expect(page.locator('#vTitolo')).to_have_text('vpn.example.it')
        tab('Converti')
        page.locator('#fFormato').select_option(label='Solo le CA intermedie in PEM')
        name = save('Scarica', scope=page.locator('#v-converti'))
        assert (here / name).read_text() == (here / 'pki/ca/CA_intermedia_interna.crt').read_text()

        # Confronta: tre certificati, poi le loro catene.
        tab('Confronta')
        result, others = page.locator('#xEsito'), page.locator('#xAltri .check')
        others.filter(has_text='Certificato: www').click()
        others.filter(has_text='Certificato: Mario').click()
        others.filter(has_text='CA radice interna').first.click()  # era il primo del banco, scelto da solo
        expect(result.locator('thead th')).to_have_count(4)
        expect(result.locator('tr', has_text='Extended Key Usage')).to_contain_text('Code Signing')
        page.locator('#xCatene').check()
        expect(result.locator('h2')).to_have_text('1 differenza')
        page.locator('#xSolo').uncheck()
        expect(result.locator('tbody tr')).to_have_count(3)
        page.locator('#xSolo').check()
        page.locator('#xCatene').uncheck()

        # Leggi: spiegazioni, copia di un valore, tabella dei nomi, ASN.1 con ricerca ed esportazione.
        sheet('Certificatovpn').click()
        tab('Leggi')
        view.get_by_role('button', name='Emittente', exact=True).click()
        expect(view.locator('.spiegazione')).to_contain_text('La CA che lo ha firmato')
        view.get_by_role('button', name='Copia: Numero di serie').click()
        expect(toast).to_have_text('Copiato')
        assert page.evaluate('navigator.clipboard.readText()').replace(':', '') in openssl('x509 -in pki/certificati/vpn.example.it.crt -noout -serial')
        view.locator('summary', has_text='SHA-384').click()
        expect(view).to_contain_text(openssl('x509 -in pki/certificati/vpn.example.it.crt -noout -sha512 -fingerprint').split('=')[1].strip())
        view.locator('summary', has_text='Nomi alternativi, 2').click()
        page.locator('#sanCerca').fill('10.0')
        expect(view.locator('tbody tr')).to_have_count(1)
        assert 'IP;10.0.0.1' in (here / save('Elenco per Excel', 'nomi.csv', view)).read_text(encoding='utf-8-sig')
        view.locator('summary', has_text='Struttura ASN.1').click()
        page.locator('#asnCerca').fill('2.5.29.17')
        expect(view.locator('pre:visible')).to_contain_text('[2] vpn.example.it')
        assert 'OID Key Usage (2.5.29.15)' in (here / save('Scarica la struttura')).read_text()

        # Un ASN.1 di altro tipo si legge lo stesso; un PFX dice come è fatto.
        (here / 'g.cnf').write_text('asn1=SEQUENCE:s\n[s]\na=UTF8String:ciao\nb=INTEGER:7\n')
        openssl('asn1parse -genconf g.cnf -noout -out altro.der')
        load('altro.der')
        expect(view.locator('h2').first).to_have_text('altro.der')
        expect(view.locator('.asn')).to_contain_text('ciao')
        for name in ('Converti', 'Confronta', 'Verifica', 'Revoca', 'Firma', 'Crea', 'Leggi'):
            tab(name)
        expect(page.locator('#errore')).to_be_empty()
        openssl('pkcs12 -export -legacy -in uno.pem -inkey uno.key -name etichetta -passout pass:x -out p.pfx')
        load('p.pfx')
        page.locator('#password').fill('x')
        page.locator('#password').press('Enter')
        expect(view.locator('h2').first).to_have_text('uno.example.it')
        view.locator('summary', has_text='Nel file PFX').click()
        expect(view).to_contain_text('etichetta')
        expect(view).to_contain_text('RC2 a 40 bit, superata')

        # Rinnovo: un'estensione dell'originale si può lasciare indietro.
        openssl('req -x509 -key uno.key -out proprio.pem -days 30 -subj /CN=proprio.example.it -addext 1.2.3.4=ASN1:UTF8String:uno -addext 1.2.3.5=ASN1:UTF8String:due')
        load('proprio.pem')
        view.get_by_role('button', name='Rinnova o modifica').click()
        page.locator('#modulo summary', has_text='altre estensioni').click()
        page.locator('#cTieni .check', has_text='1.2.3.4').click()
        page.locator('#crea').click()
        expect(made.locator('h2')).to_have_text('Certificato creato')
        text = openssl(f"x509 -in {save('Scarica il certificato', 'rinnovato.pem', made)} -noout -text")
        assert '1.2.3.4:' not in text and '1.2.3.5:' in text

        # Schermo stretto: niente esce dal riquadro.
        page.set_viewport_size({'width': 320, 'height': 812})
        for item in ('altro.der', 'vpn.example.it'):
            sheet(item).click()
            for name in ('Leggi', 'Verifica', 'Crea', 'Converti', 'Confronta', 'Revoca'):
                tab(name)
                page.wait_for_timeout(120)
                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'{item}: {name}'
        page.close()
