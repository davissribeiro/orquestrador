"""Browser checks for intake, conversion and preservation of local projects."""
import os
import sys
import json
from playwright.sync_api import sync_playwright, expect

TASK = 'Consolidar esta planilha e devolver um arquivo .xlsx.'
PROJECT = 'Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish.'
VAGUE = 'Preciso melhorar meu projeto.'

def run(browser, width):
    ctx = browser.new_context(viewport={'width':width,'height':840},accept_downloads=True)
    page = ctx.new_page(); errors=[]
    page.on('pageerror',lambda err:errors.append(str(err)))
    page.goto(sys.argv[1])
    def nav(route): page.locator(f'#nav [data-page="{route}"]').click()
    def start(text):
        nav('home'); page.locator('[data-action="open"][data-id="demand"]').first.click()
        page.locator('[name="text"]').fill(text)
    def advance(): page.get_by_role('button',name='Continuar',exact=True).click()
    def state():
        return page.evaluate('''() => new Promise((resolve,reject)=>{ const r=indexedDB.open('orquestrador-v01'); r.onerror=reject; r.onsuccess=()=>{const db=r.result,t=db.transaction('state'),q=t.objectStore('state').get('main');q.onsuccess=()=>resolve(q.result);t.oncomplete=()=>db.close();}; })''')
    start(TASK); expect(page.locator('#intake-hint')).to_contain_text('Demanda pontual'); advance()
    expect(page.locator('#status')).to_have_text('Registro salvo.')
    assert state()['demands'][0]['text']==TASK and not state()['projects']
    start(VAGUE); expect(page.locator('#intake-hint')).to_contain_text('qual resultado'); advance()
    expect(page.locator('[name="text"]')).to_have_value(VAGUE)
    assert len(state()['demands'])==1
    page.locator('[name="kind"]').select_option('clarify'); advance()
    expect(page.locator('#status')).to_have_text('Registro salvo.')
    assert state()['demands'][-1]['kind']=='clarify'
    start(PROJECT); expect(page.locator('#intake-hint')).to_contain_text('Projeto'); advance()
    expect(page.locator('textarea[readonly]')).to_have_value(PROJECT)
    expect(page.locator('[name="name"]')).to_have_value('')
    page.locator('[name="name"]').fill('Analisador PGN')
    page.locator('[name="objective"]').fill('Analisar partidas')
    page.locator('[name="deliverable"]').fill('Página com resultados')
    page.locator('[data-form="project"] button.primary').click()
    expect(page.locator('#status')).to_have_text('Registro salvo.')
    assert state()['projects'][0]['originalRequest']==PROJECT and 'plan' not in state()['projects'][0]
    page.reload(); nav('projects'); page.locator('article').filter(has_text='Analisador PGN').locator('[data-action="edit"]').click()
    expect(page.locator('textarea[readonly]')).to_have_value(PROJECT)
    expect(page.locator('[name="deliverable"]')).to_have_value('Página com resultados')
    start(PROJECT+' Versão local.'); page.locator('[name="kind"]').select_option('task'); advance()
    expect(page.locator('#status')).to_have_text('Registro salvo.')
    local=page.locator('article').filter(has_text='Versão local.')
    local.locator('[data-action="promote"]').click(); page.locator('[data-action="cancel"]').click()
    assert len(state()['demands'])==3 and len(state()['projects'])==1
    nav('home'); local.locator('[data-action="promote"]').click()
    page.locator('[name="name"]').fill('Versão local'); page.locator('[data-form="project"] button.primary').click()
    expect(page.locator('#status')).to_have_text('Registro salvo.')
    assert len(state()['demands'])==2 and len(state()['projects'])==2
    # Open the existing experimental planner and verify that editing the project retains the plan.
    card=page.locator('article').filter(has_text='Analisador PGN')
    card.locator('[data-action="plan-project"]').click()
    expect(page.locator('.step').first).to_be_visible()
    before=state(); assert before['projects'][0]['plan']['steps']
    nav('projects'); card.locator('[data-action="edit"]').click();page.locator('[name="objective"]').fill('Objetivo revisado')
    page.locator('[data-form="project"] button.primary').click();expect(page.locator('#status')).to_have_text('Registro salvo.')
    assert before['projects'][0]['plan']==state()['projects'][0]['plan']
    # Round-trip the new fields and existing plan via the real backup controls.
    nav('settings'); before=state()
    with page.expect_download() as info: page.locator('[data-action="export"]').click()
    assert json.loads(info.value.path().read_text())==before
    page.locator('#backup').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(before).encode()})
    page.once('dialog',lambda d:d.accept());page.locator('[data-action="import"]').click()
    expect(page.locator('#status')).to_have_text('Dados atualizados.');assert state()==before
    assert not errors,errors
    print(f'OK {width}px: pontual, vago, projeto, correção manual, conversão, plano preservado e backup')
    ctx.close()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200,390): run(browser,width)
    browser.close()
