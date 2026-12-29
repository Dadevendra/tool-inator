"""Optional UI regression checks. Install the pinned tools in requirements-browser.txt."""
import base64
import functools
import http.server
import json
import re
import threading
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

import cert_smoke

ROOT = Path(__file__).resolve().parents[1]


def assert_width(page):
    sizes = page.evaluate('''() => ({viewport: innerWidth, width: document.documentElement.scrollWidth,
      overflow: [...document.querySelectorAll('body *')].map(e => ({tag:e.tagName, cls:e.className,
        left:e.getBoundingClientRect().left, right:e.getBoundingClientRect().right,
        width:e.getBoundingClientRect().width, scroll:e.scrollWidth, client:e.clientWidth})).filter(e => e.width && (e.right > innerWidth + 1 || e.scroll > e.client + 1)).slice(0, 20)})''')
    assert sizes['width'] <= sizes['viewport'], json.dumps(sizes)


def main():
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(ROOT))
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    base = f'http://127.0.0.1:{server.server_port}'
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(args=['--enable-unsafe-swiftshader'])
            page = browser.new_page(viewport={'width': 1365, 'height': 900})
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            # External fonts and favicons are irrelevant to these local checks.
            page.route('**/*', lambda route: route.continue_() if route.request.url.startswith((base, 'file:')) else route.abort())
            # Check the unconfigured state independently of the committed public configuration.
            page.route('**/assets/request-inator-config.js', lambda route: route.fulfill(
                content_type='application/javascript', body='window.REQUEST_INATOR_CONFIG={endpoint:"",turnstileSiteKey:""};'))
            page.goto(f'{base}/index.html')
            tool_count = page.locator('.tool-card').count()
            expect(page.locator('#toolCount')).to_contain_text(f'{tool_count:02d} invenzioni attualmente disponibili')
            # The search covers the bench and Vesper's notes, and hides the sections left empty.
            cards = page.locator('.tool-card:visible h3')
            expect(cards).to_have_count(tool_count)
            search = page.get_by_label('Cerca uno strumento')
            search.fill('RETE')
            expect(cards).to_have_text(['Subnet-inator', 'FileTrasf-inator', 'FabricIP-inator'])
            search.fill('festivita')
            expect(cards).to_have_text(['Crono-inator'])
            search.fill('balilla')
            expect(page.locator('#tools')).to_be_hidden()
            search.fill('nessuno-lo-ha')
            expect(page.locator('#empty a')).to_have_attribute('href', '#requests')
            search.fill('')
            expect(cards).to_have_count(tool_count)
            expect(page.locator('#empty')).to_be_hidden()
            # The lamp key switches theme, keeps it after a reload and is followed by the open tool.
            theme = 'document.documentElement.dataset.theme + getComputedStyle(document.documentElement).colorScheme'
            lamp = browser.new_page(color_scheme='light')
            lamp.on('pageerror', lambda error: errors.append(str(error)))
            lamp.goto(f'{base}/index.html#tool=Subnet-inator.html')
            tool = lamp.frame_locator('iframe[title="Subnet-inator"]')
            expect(tool.locator('h1')).to_be_visible()
            expect(tool.locator('.lamp-key')).to_have_count(0)
            key = lamp.get_by_role('button', name='Modalità scura')
            expect(key).to_have_attribute('aria-pressed', 'false')
            key.click()
            expect(key).to_have_attribute('aria-pressed', 'true')
            expect(tool.locator('html')).to_have_attribute('data-theme', 'dark')
            lamp.reload()
            assert lamp.evaluate(theme) == 'darkdark'
            lamp.goto(f'{base}/Diff-inator.html')
            assert lamp.evaluate(theme) == 'darkdark'
            lamp.get_by_role('button', name='Modalità scura').click()
            expect(lamp.locator('html')).to_have_attribute('data-theme', 'light')
            lamp.close()
            # Every tool has a sheet: the machine is rendered, Vesper's sketch stays a sketch.
            sheets = page.get_by_role('button', name='Scheda di')
            expect(sheets).to_have_count(tool_count)
            sheet = page.get_by_role('dialog')
            for name, words in [('Crono-inator', 'Festività italiane'), ('Convert-inator', '40 grandezze'), ('Planim-inator', 'francescofdd5.github.io'), ('Balilla-inator', 'matiz311.github.io')]:
                key = page.get_by_role('button', name=f'Scheda di {name}')
                key.click()
                expect(sheet.get_by_role('heading')).to_have_text(name)
                expect(sheet).to_contain_text(words)
                expect(sheet.locator('canvas.on')).to_have_count(1)
                page.keyboard.press('Escape')
                expect(sheet).to_be_hidden()
                expect(key).to_be_focused()
            page.get_by_role('button', name='Scheda di Spelling-inator').click()
            # The machine answers to a click on it and to a typed letter.
            machine = sheet.locator('canvas.on')
            views = [machine.screenshot()]
            for act in (machine.click, lambda: page.keyboard.press('F')):
                act()
                views.append(machine.screenshot())
            assert len(set(views)) == 3
            sheet.get_by_role('link', name='Apri Spelling-inator').click()
            expect(page).to_have_url(f'{base}/index.html#tool=Spelling-inator.html')
            page.get_by_role('link', name='Tool-inator, homepage').click()
            # Every picture on the page exists.
            for picture in page.locator('main img').evaluate_all('images => images.map(image => image.getAttribute("src"))'):
                assert (ROOT / picture).is_file(), picture
            spelling = page.get_by_role('link', name='Apri Spelling-inator')
            spelling.click()
            expect(page).to_have_url(f'{base}/index.html#tool=Spelling-inator.html')
            spell = page.frame_locator('iframe[title="Spelling-inator"]')
            spell.locator('#testo').fill('Matteo 123')
            expect(spell.locator('#out')).to_contain_text('Milano', ignore_case=True)
            # Without text there is no answer box that could be taken for the input.
            spell.locator('#cancella').click()
            expect(spell.locator('#out')).to_be_empty()
            assert spell.locator('#out').evaluate('node => getComputedStyle(node).boxShadow') == 'none'
            spell.locator('#testo').fill('Matteo 123')
            page.get_by_role('link', name='Tool-inator, homepage').press('Enter')
            expect(page.locator('.tool-card').first).to_be_focused()
            spelling.click()
            expect(spell.locator('#testo')).to_have_value('Matteo 123')
            # Regional modes merged from main keep working inside the embedded frame.
            for mode, words in [('sc', ['abba', 'bentu', 'cane']),
                                ('egl', ['amigh', 'butéga', 'cambra']),
                                ('scn', ['aranciu', 'beddu', 'cannolu'])]:
                spell.locator(f'[data-mode={mode}]').click()
                spell.locator('#testo').fill('ABC')
                for word in words:
                    expect(spell.locator('#out')).to_contain_text(word, ignore_case=True)
            spell.locator('[data-mode=it]').click()
            page.get_by_role('link', name='Tool-inator, homepage').click()
            page.get_by_role('link', name='Apri Crono-inator').click()
            crono = page.frame_locator('iframe[title="Crono-inator"]')
            crono.get_by_role('link', name='Fusi orari', exact=True).click()
            expect(page).to_have_url(f'{base}/index.html#tool=Crono-inator.html&view=fusi')
            expect(crono.locator('#v-fusi')).to_be_visible()
            page.go_back()
            expect(crono.locator('#v-calcolo')).to_be_visible()
            page.go_forward()
            expect(crono.locator('#v-fusi')).to_be_visible()
            page.reload()
            expect(page.frame_locator('iframe[title="Crono-inator"]').locator('#v-fusi')).to_be_visible()
            page.get_by_role('link', name='Tool-inator, homepage').click()
            # Newly added local tools use the same embedded navigation.
            for tool in ['Convert-inator', 'Qreator-inator']:
                page.get_by_role('link', name=f'Apri {tool}').click()
                expect(page).to_have_url(f'{base}/index.html#tool={tool}.html')
                frame = page.frame_locator(f'iframe[title="{tool}"]')
                expect(frame.locator('html')).to_have_attribute('data-lab-embedded', 'true')
                expect(frame.locator('[data-lab-home]')).to_be_hidden()
                if tool == 'Convert-inator':
                    # The frame is as tall as its page: the dialog must open in the part on screen.
                    frame.locator('#ub').click()
                    expect(frame.locator('#sheet')).to_be_in_viewport(ratio=.9)
                    frame.locator('#close').click()
                else:
                    expect(frame.locator('#f-text')).to_be_visible()
                    expect(frame.locator('#f-ssid')).to_be_hidden()
                page.get_by_role('link', name='Tool-inator, homepage').click()
                expect(page.locator('#homeView')).to_be_visible()
            # Subnet-inator: IPv4 network boundaries and RFC 3021 handling.
            page.get_by_role('link', name='Tool-inator, homepage').click()
            page.get_by_role('link', name='Apri Subnet-inator').click()
            subnet = page.frame_locator('iframe[title="Subnet-inator"]')
            expect(subnet.locator('#results')).to_contain_text('192.168.1.0')
            expect(subnet.locator('#results')).to_contain_text('192.168.1.255')
            # Each lever is a bit of the address.
            subnet.get_by_role('button', name='Ottetto 4, bit da 64').click()
            expect(subnet.locator('#address')).to_have_value('192.168.1.74')
            subnet.locator('#prefix').fill('31')
            subnet.locator('#calc').click()
            expect(subnet.locator('#results .stat').filter(has_text='Host utilizzabili').locator('strong')).to_have_text('2')
            page.get_by_role('link', name='Tool-inator, homepage').click()

            # Diff-inator: line alignment, change counts and escaped user content.
            page.get_by_role('link', name='Apri Diff-inator').click()
            diff = page.frame_locator('iframe[title="Diff-inator"]')
            diff.locator('#left').fill('alpha\nbeta\n<img src=x>')
            diff.locator('#right').fill('alpha\nBETA\n<img src=x>\nnew')
            diff.locator('#compare').click()
            expect(diff.locator('#stats .changed strong')).to_have_text('1')
            expect(diff.locator('#stats .added strong')).to_have_text('1')
            expect(diff.locator('#diff img')).to_have_count(0)

            # Long uninterrupted strings must wrap inside their own diff column.
            long_token = 'https://example.invalid/' + 'A' * 180
            diff.locator('#left').fill(long_token + '\nold')
            diff.locator('#right').fill(long_token + '\nnew')
            diff.locator('#compare').click()
            first_code = diff.locator('.diff-row .code').first
            expect(first_code).to_have_css('white-space', 'pre-wrap')
            expect(first_code).to_have_css('overflow-wrap', 'anywhere')
            assert first_code.evaluate('(el) => el.scrollWidth <= el.clientWidth + 1')

            # Export is a plain-text .txt file, not a patch download.
            with page.expect_download() as download_info:
                diff.locator('#export').click()
            exported = download_info.value
            assert exported.suggested_filename == 'diff-inator.txt'
            exported_path = exported.path()
            assert exported_path is not None
            exported_text = __import__('pathlib').Path(exported_path).read_text(encoding='utf-8')
            assert exported_text.startswith('--- originale.txt\n+++ modificato.txt\n')
            assert 'old' in exported_text and 'new' in exported_text
            page.get_by_role('link', name='Tool-inator, homepage').click()

            # Passw-inator: every selected character class must be represented.
            page.get_by_role('link', name='Apri Passw-inator').click()
            password = page.frame_locator('iframe[title="Passw-inator"]')
            password.locator('#count').select_option('1')
            password.locator('#generate').click()
            generated = password.locator('#output .password code').inner_text()
            assert len(generated) == 20
            assert __import__('re').search(r'[a-z]', generated)
            assert __import__('re').search(r'[A-Z]', generated)
            assert __import__('re').search(r'\d', generated)
            assert __import__('re').search(r'[^A-Za-z0-9]', generated)
            page.get_by_role('link', name='Tool-inator, homepage').click()

            # Layer-inator: colour layers work offline; the missing engine is reported.
            page.goto(f'{base}/Layer-inator.html')
            art = page.evaluate('''() => {const c = document.createElement('canvas'); c.width = 60; c.height = 40;
              const g = c.getContext('2d'); g.fillStyle = '#e02020'; g.fillRect(0, 0, 30, 40);
              g.fillStyle = '#2050d0'; g.fillRect(30, 0, 20, 40); return c.toDataURL().split(',')[1]}''')
            page.locator('#file').set_input_files({'name': 'Logo prova.png', 'mimeType': 'image/png', 'buffer': base64.b64decode(art)})
            expect(page.locator('#error')).to_contain_text('motore di analisi non è stato scaricato')
            page.locator('#mode').select_option('graphic')
            expect(page.locator('#status')).to_contain_text('2 livelli · 60 × 40 px')
            expect(page.locator('#error')).to_be_empty()
            with page.expect_download() as download_info:
                page.locator('#saveZip').click()
            assert download_info.value.suggested_filename == 'logo-prova-livelli.zip'
            with zipfile.ZipFile(download_info.value.path()) as archive:
                assert archive.testzip() is None
                assert archive.namelist() == ['01-colore-2050d0.png', '02-colore-e02020.png']
            with page.expect_download() as download_info:
                page.locator('#savePsd').click()
            assert Path(download_info.value.path()).read_bytes()[:6] == b'8BPS\x00\x01'
            page.locator('[data-view=exploded]').click()
            expect(page.locator('.sheet')).to_have_count(2)
            page.locator('#file2').set_input_files({'name': 'rotto.png', 'mimeType': 'image/png', 'buffer': b'no'})
            expect(page.locator('#error')).to_contain_text('non è un\'immagine leggibile')
            page.set_viewport_size({'width': 320, 'height': 812})
            assert_width(page)
            page.set_viewport_size({'width': 1365, 'height': 900})

            # Valut-inator: official euro rates and consumer prices, with the rates saved in the page.
            page.goto(f'{base}/Valut-inator.html')
            expect(page.locator('#risultato')).to_have_text('651,66 euro')
            expect(page.locator('#fonte')).to_have_text(re.compile(r'^Cambi aggiornati al \d+ \w+ \d{4}\. Prezzi aggiornati al \d{4}'))
            page.locator('#a').select_option('USD')
            expect(page.locator('#fonte')).to_contain_text('quelli di oggi non sono stati scaricati')
            page.locator('#a').select_option('EUR')
            page.locator('#importo').fill('1.936,27')
            page.locator('#annoDa').fill('2002')
            expect(page.locator('#cosa')).to_have_text('1936,27 lire italiane al cambio fisso')
            expect(page.locator('#risultato')).to_have_text('1 euro')
            page.locator('#scambia').click()
            expect(page.locator('#da')).to_have_value('EUR')
            page.locator('#importo').fill('dieci')
            expect(page.locator('#errore')).to_contain_text('Scrivi un importo')
            expect(page.locator('#esito')).to_be_hidden()

            # Input as phones and people write it: curly quotes, halves, CIDR notation, commas for dots.
            page.goto(f'{base}/Spelling-inator.html')
            page.locator('#testo').fill('L’A')
            expect(page.locator('#out')).to_contain_text('apostrofo')
            page.goto(f'{base}/Crono-inator.html')
            for typed, read in [('un’ora e mezza', '1,5 ore'), ('tre giorni e 4 ore', '3 giorni, 4 ore'), ('2 anni e mezzo', '2 anni, 6 mesi'), ('2 ore e un quarto', 'Non ho capito')]:
                page.locator('#cExpr').fill(typed)
                expect(page.locator('#cParsed')).to_contain_text(read)
            page.goto(f'{base}/Crono-inator.html#timestamp')
            page.locator('#tIn').fill('1700000000.5')
            expect(page.locator('#tUtc')).to_have_text('2023-11-14 22:13:20 UTC')
            page.locator('#tIn').fill('x')
            expect(page.locator('#tUtc')).to_be_hidden()
            page.goto(f'{base}/Subnet-inator.html')
            page.locator('#address').fill('10,0,0,70/26')
            expect(page.locator('#results')).to_contain_text('10.0.0.64 / 26')
            page.goto(f'{base}/Diff-inator.html')
            page.locator('#right').fill('a\nb')
            expect(page.locator('#stats .added strong')).to_have_text('2')
            expect(page.locator('#stats .changed strong')).to_have_text('0')
            page.goto(f'{base}/Convert-inator.html')
            assert page.evaluate('fmt(2 ** 40)') == '1.099.511.627.776'
            # The QR library is blocked here: a stand-in shows the bytes it would receive.
            page.goto(f'{base}/Qreator-inator.html')
            expect(page.locator('#hint')).to_contain_text('Non riesco a caricare il generatore')
            page.evaluate('() => {window.QRCodeStyling = class {constructor(options) {window.qr = options.data} getRawData() {return Promise.reject(Error())}}}')
            page.locator('#f-text').fill('Menù € 😀')
            expect(page.locator('#hint')).to_contain_text('Testo troppo lungo')
            assert page.evaluate('new TextDecoder().decode(Uint8Array.from(qr, c => c.charCodeAt()))') == 'Menù € 😀'

            # Omissis-inator: what leaves the page, what comes back, and no stale result to copy.
            page.goto(f'{base}/Omissis-inator.html')
            sheet = page.locator('#sheet')
            expect(sheet).to_contain_text('time=10:22:33')
            expect(sheet).to_contain_text('[CONFIG_1]')
            expect(sheet).not_to_contain_text(re.compile('acme|rossi|203[.]0', re.I))
            page.locator('#config').uncheck()
            expect(sheet).to_contain_text('set psksecret ENC [CHIAVE_1]')
            page.locator('#source').fill('Zefiro non raggiunge 10.0.0.1')
            expect(page.locator('#outPanel')).to_be_hidden()
            page.get_by_role('button', name='Passa il rullo').click()
            sheet.get_by_role('button', name='Zefiro').click()
            expect(sheet).to_have_text('[DATO_1] non raggiunge [IP_PRIVATO_1]')
            page.locator('#answer').fill('Riavvia [DATO_1] e [HOST_9]')
            expect(page.locator('#back')).to_have_text('Riavvia Zefiro e [HOST_9]')
            expect(page.locator('#unknown')).to_contain_text('[HOST_9]')

            page.goto(f'{base}/index.html#tool=../../outside.html')
            expect(page.locator('#homeView')).to_be_visible()
            expect(page.locator('#toolView')).to_be_hidden()
            expect(page.locator('iframe[src*="outside"]')).to_have_count(0)
            for width in [375, 320]:
                page.set_viewport_size({'width': width, 'height': 812})
                page.locator('#requests').scroll_into_view_if_needed()
                assert_width(page)
                page.get_by_role('link', name='Apri Spelling-inator').click()
                assert_width(page)
                page.get_by_role('link', name='Tool-inator, homepage').click()
            # Request-inator is a permanent, expanded intake section at the bottom of the homepage.
            expect(page.locator('#requests')).to_be_visible()
            expect(page.locator('#requests [data-request-form]')).to_be_visible()
            expect(page.get_by_role('button', name='Invia richiesta')).to_be_disabled()
            expect(page.locator('.request-form [role=status]')).to_contain_text('Invio in attivazione')
            # Every page of the collection, future tools included, still at 320 px.
            for file in sorted(path.name for path in ROOT.glob('*-inator.html')):
                page.goto(f'{base}/{file}')
                assert_width(page)
                expect(page.get_by_role('button', name='Modalità scura')).to_be_visible()
                if file != 'Request-inator.html':
                    assert page.locator('.mark img').evaluate('image => image.decode().then(() => [image.naturalWidth, image.naturalHeight])') == [560, 500], file
                expect(page.locator('[data-lab-home]')).to_be_visible()
                page.locator('[data-lab-home]').click()
                expect(page).to_have_url(__import__('re').compile(r'/index\.html#(tools|requests)$'))
            page.goto((ROOT / 'index.html').as_uri())
            page.get_by_role('link', name='Apri Crono-inator').click()
            page.frame_locator('iframe[title="Crono-inator"]').get_by_role('link', name='Somma ore', exact=True).click()
            expect(page.frame_locator('iframe[title="Crono-inator"]').locator('#v-durate')).to_be_visible()
            page.get_by_role('link', name='Tool-inator, homepage').click()

            # Exercise the real form with an explicitly fake captcha/provider.
            submitted = []
            page.route('**/assets/request-inator-config.js', lambda route: route.fulfill(
                content_type='application/javascript', body='window.REQUEST_INATOR_CONFIG={endpoint:"https://intake.example/requests",turnstileSiteKey:"test-only"};'))
            page.route('https://challenges.cloudflare.com/**', lambda route: route.fulfill(
                content_type='application/javascript', body='window.turnstile={render:(node,options)=>{options.callback("test-only-token");return 1},reset:()=>{}};window.requestInatorCaptchaReady();'))
            def receive(route):
                if route.request.method == 'OPTIONS':
                    route.fulfill(status=204, headers={'Access-Control-Allow-Origin': base,
                        'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'Content-Type'})
                    return
                submitted.append(route.request.post_data_json)
                route.fulfill(status=201, content_type='application/json', headers={'Access-Control-Allow-Origin': base},
                              body=json.dumps({'issueUrl': 'https://github.com/Dadevendra/tool-inator/issues/999'}))
            page.route('https://intake.example/requests', receive)
            page.goto(f'{base}/index.html#requests')
            expect(page.locator('#requests')).to_be_visible()
            expect(page.locator('#requests [data-request-form]')).to_be_visible()
            page.get_by_label('Cosa vorresti aggiungere o migliorare?').fill('Voglio confrontare due risultati nello stesso momento.')
            page.locator('input[name=consent]').check()
            page.get_by_role('button', name='Invia richiesta').click()
            expect(page.locator('.request-form [role=status]')).to_contain_text('Richiesta ricevuta')
            assert len(submitted) == 1 and submitted[0]['consent'] is True
            expect(page.get_by_role('link', name='Segui la richiesta su GitHub')).to_have_attribute('href', 'https://github.com/Dadevendra/tool-inator/issues/999')
            # Cert-inator: every function, with the downloaded files judged by OpenSSL.
            cert_smoke.check(browser, base, errors)
            assert not errors, errors
            print(f'PASS: Chromium {browser.version}; navigation, history, retained state, keyboard, mobile, standalone, file://, regional spelling, Qreator, Subnet, Diff, Passw embedded, Layer colour layers and exports, Valut, Cert against OpenSSL, Omissis, typed input, request form; no JS exceptions.')
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
