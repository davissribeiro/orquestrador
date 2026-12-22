"""Run against a locally served kit in a fresh Chromium profile."""
import json
import os
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright, expect

KEYS = ('demands', 'projects', 'models', 'experiences')
FIXTURE = dict(schema=1, theme='dark', demands=[dict(id='d', text='Planilha')],
               projects=[dict(id='p', name='Xadrez', description='PGN', state='Planejado')],
               models=[dict(id='m', name='Modelo local', platform='Web', plan='', reasoning='',
                            availability='Disponível', tools='', constraints='')],
               experiences=[dict(id='e', model='Modelo local', task='Teste', delivery='', friction='', notes='')])

def run(browser, width):
    page = browser.new_page(viewport={'width': width, 'height': 820}, accept_downloads=True)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(sys.argv[1])
    nav = lambda route: page.locator(f'#nav [data-page="{route}"]').click()
    nav('settings')
    def backup():
        with page.expect_download() as info:
            page.locator('[data-action="export"]').click()
        return json.loads(Path(info.value.path()).read_text())
    def restore(payload):
        page.locator('#backup').set_input_files({'name':'backup.json', 'mimeType':'application/json', 'buffer':json.dumps(payload).encode()})
        page.once('dialog', lambda d: d.accept())
        page.locator('[data-action="import"]').click()
        expect(page.locator('#status')).to_have_text('Dados atualizados.')
    restore(FIXTURE)
    saved = backup()
    assert saved == FIXTURE
    clear = page.get_by_role('button', name='Limpar cadastros')
    def cancel(d):
        assert all(x in d.message for x in ('Demandas: 1','Projetos (com seus planos): 1','Modelos pessoais: 1','Experiências: 1'))
        d.dismiss()
    page.once('dialog', cancel)
    clear.click()
    assert backup() == saved
    page.once('dialog', lambda d: d.accept())
    clear.click()
    expect(clear).to_be_disabled()
    expect(page.locator('#status')).to_have_text('Cadastros locais apagados.')
    page.reload()
    nav('settings')
    expect(clear).to_be_disabled()
    assert backup() == {**saved, **{k:[] for k in KEYS}}
    nav('catalog')
    expect(page.locator('#catalog-search')).to_be_visible()
    nav('settings')
    restore(saved)
    expect(clear).to_be_enabled()
    assert backup() == saved
    assert not errors, errors
    page.close()
    print(f'OK {width}px: cancelar, limpar, recarregar, preservar tema e catálogo, restaurar backup')

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
    for width in (1200, 390):
        run(browser, width)
    browser.close()
