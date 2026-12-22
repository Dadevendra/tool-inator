"""Optional UI regression checks. Install the pinned tools in requirements-browser.txt."""
import base64
import functools
import http.server
import json
import threading
import zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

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
            browser = playwright.chromium.launch()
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
            # One drawer per tool; the search covers projects and Vesper's notes.
            drawers = page.locator('#index li:visible')
            expect(drawers).to_have_count(tool_count)
            search = page.get_by_label('Cerca uno strumento')
            search.fill('RETE')
            expect(drawers).to_have_text(['Subnet-inator', 'FileTrasf-inator', 'FabricIP-inator'])
            search.fill('nessuno-lo-ha')
            expect(page.locator('#empty a')).to_have_attribute('href', '#requests')
            search.fill('')
            page.locator('#index a', has_text='Passw-inator').click()
            expect(page.locator('iframe[title="Passw-inator"]')).to_be_visible()
            page.get_by_role('link', name='Tool-inator, homepage').click()
            # Scrolling walks along the bench: the third stop shows the third project.
            expect(page.locator('.lab.lit')).to_be_visible(timeout=30000)
            third = page.locator('.stop').nth(2)
            third.evaluate('stop => scrollTo({top: stop.offsetHeight * 2.8, behavior: "instant"})')
            expect(third.locator('.card.on')).to_be_visible()
            expect(page.locator('#hint')).not_to_be_empty()
            page.get_by_role('button', name='Smonta').click()
            expect(page.get_by_role('button', name='Rimonta')).to_have_attribute('aria-pressed', 'true')
            page.get_by_role('button', name='Luce del laboratorio').click()
            expect(page.locator('html')).to_have_class('night')
            page.get_by_role('button', name='Luce del laboratorio').click()
            third.locator('.card-link').click()
            expect(page.locator('iframe[title="Convert-inator"]')).to_be_visible()
            page.get_by_role('link', name='Tool-inator, homepage').click()
            expect(third.locator('.card')).to_be_focused()
            # Without WebGL the same cards become a plain list.
            plain = browser.new_page()
            plain.on('pageerror', lambda error: errors.append(str(error)))
            plain.route('**/*', lambda route: route.continue_() if route.request.url.startswith(base) else route.abort())
            plain.add_init_script('HTMLCanvasElement.prototype.getContext = () => null')
            plain.goto(f'{base}/index.html')
            expect(plain.locator('.lab.plain .card').last).to_be_visible()
            expect(plain.locator('#stage')).to_be_hidden()
            plain.close()
            page.evaluate('scrollTo({top: 0, behavior: "instant"})')
            page.wait_for_function('Number(getComputedStyle(document.getElementById("intro")).getPropertyValue("--p")) === 0')
            spelling = page.locator('#index a', has_text='Spelling-inator')
            spelling.click()
            expect(page).to_have_url(f'{base}/index.html#tool=Spelling-inator.html')
            spell = page.frame_locator('iframe[title="Spelling-inator"]')
            spell.locator('#testo').fill('Matteo 123')
            expect(spell.locator('#out')).to_contain_text('Milano', ignore_case=True)
            page.get_by_role('link', name='Tool-inator, homepage').press('Enter')
            expect(spelling).to_be_focused()
            spelling.click()
            expect(spell.locator('#testo')).to_have_value('Matteo 123')
            # Regional modes merged from main keep working inside the embedded frame.
            for mode, words in [('sc', ['abba', 'bentu', 'cane']),
                                ('egl', ['amigh', 'butéga', 'cambra']),
                                ('scn', ['aranciu', 'beddu', 'cannolu'])]:
                spell.locator('#other-mode').select_option(mode)
                spell.locator('#testo').fill('ABC')
                for word in words:
                    expect(spell.locator('#out')).to_contain_text(word, ignore_case=True)
            spell.locator('.seg button[data-mode="it"]').click()
            page.get_by_role('link', name='Tool-inator, homepage').click()
            page.locator('#index a', has_text='Crono-inator').click()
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
                page.locator('#index a', has_text=tool).click()
                expect(page).to_have_url(f'{base}/index.html#tool={tool}.html')
                frame = page.frame_locator(f'iframe[title="{tool}"]')
                expect(frame.locator('html')).to_have_attribute('data-lab-embedded', 'true')
                expect(frame.locator('[data-lab-home]')).to_be_hidden()
                page.get_by_role('link', name='Tool-inator, homepage').click()
                expect(page.locator('#homeView')).to_be_visible()
            # Subnet-inator: IPv4 network boundaries and RFC 3021 handling.
            page.get_by_role('link', name='Tool-inator, homepage').click()
            page.locator('#index a', has_text='Subnet-inator').click()
            subnet = page.frame_locator('iframe[title="Subnet-inator"]')
            expect(subnet.locator('#results')).to_contain_text('192.168.1.0')
            expect(subnet.locator('#results')).to_contain_text('192.168.1.255')
            subnet.locator('#prefix').fill('31')
            subnet.locator('#calc').click()
            expect(subnet.locator('#results .stat').filter(has_text='Host utilizzabili').locator('strong')).to_have_text('2')
            page.get_by_role('link', name='Tool-inator, homepage').click()

            # Diff-inator: line alignment, change counts and escaped user content.
            page.locator('#index a', has_text='Diff-inator').click()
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
            page.locator('#index a', has_text='Passw-inator').click()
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

            page.goto(f'{base}/index.html#tool=../../outside.html')
            expect(page.locator('#homeView')).to_be_visible()
            expect(page.locator('#toolView')).to_be_hidden()
            expect(page.locator('iframe[src*="outside"]')).to_have_count(0)
            for width in [375, 320]:
                page.set_viewport_size({'width': width, 'height': 812})
                page.locator('#requests').scroll_into_view_if_needed()
                assert_width(page)
                page.locator('#index a', has_text='Spelling-inator').click()
                assert_width(page)
                page.get_by_role('link', name='Tool-inator, homepage').click()
            # Request-inator is a permanent, expanded intake section at the bottom of the homepage.
            expect(page.locator('#requests')).to_be_visible()
            expect(page.locator('#requests [data-request-form]')).to_be_visible()
            expect(page.get_by_role('button', name='Invia richiesta')).to_be_disabled()
            expect(page.locator('.request-form [role=status]')).to_contain_text('Invio in attivazione')
            for file in ['Crono-inator.html', 'Spelling-inator.html', 'Request-inator.html', 'Convert-inator.html']:
                page.goto(f'{base}/{file}')
                expect(page.locator('[data-lab-home]')).to_be_visible()
                page.locator('[data-lab-home]').click()
                expect(page).to_have_url(__import__('re').compile(r'/index\.html#(tools|requests)$'))
            page.goto((ROOT / 'index.html').as_uri())
            page.locator('#index a', has_text='Crono-inator').click()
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
            assert not errors, errors
            print(f'PASS: Chromium {browser.version}; navigation, history, retained state, keyboard, mobile, standalone, file://, regional spelling, Qreator, Subnet, Diff, Passw embedded, Layer colour layers and exports, request form; no JS exceptions.')
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
