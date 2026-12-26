"""Two-step entry and draft protection in Chromium."""
import os, sys, json
from playwright.sync_api import sync_playwright, expect

TASK='Consolidar esta planilha e devolver um arquivo .xlsx.'
PROJECT='Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish.'
VAGUE='Preciso melhorar meu projeto.'
PARTIAL='Quero criar um aplicativo de'
REVIEWS=['Quero que a ia faça uma revisão em um documento word de 20 páginas referente a erros gramaticais.', 'Quero enviar um documento word de 20 paginas e a ia me entregar ele revisado gramaticalmente']

def run(browser,width):
    ctx=browser.new_context(viewport={'width':width,'height':840},accept_downloads=True)
    page=ctx.new_page();errors=[];page.on('pageerror',lambda err:errors.append(str(err)));page.goto(sys.argv[1])
    def nav(route):page.locator(f'#nav [data-page="{route}"]').click()
    panel=page.locator('form.panel'); choice=page.locator('[name="kind"]'); hint=page.locator('#intake-hint')
    def buttons():return panel.get_by_role('button').all_text_contents()
    def advance():panel.get_by_role('button',name='Continuar',exact=True).click()
    def start(text):
        nav('home');page.get_by_role('button',name='Novo pedido',exact=True).click()
        page.locator('[name="text"]').fill(text)
        assert buttons()==['Continuar','Cancelar'];expect(choice).to_have_count(0);expect(hint).to_have_count(0)
    def decision(text):
        start(text);advance();assert buttons()==['Continuar','Voltar','Cancelar']
        expect(panel.locator('[data-readonly-text]')).to_have_text(text)
    def guard(click,accept=False):
        seen=[]
        def handle(d):
            seen.append(d.message)
            d.accept() if accept else d.dismiss()
        page.once('dialog',handle);click();assert len(seen)==1 and 'não salvos' in seen[0]
    def db():
        return page.evaluate('''() => new Promise(resolve=>{const r=indexedDB.open('orquestrador-v01');r.onsuccess=()=>{const db=r.result,t=db.transaction('state'),q=t.objectStore('state').get('main');q.onsuccess=()=>resolve(q.result);t.oncomplete=()=>db.close();};})''')
    nav('projects');expect(page.get_by_role('button',name='Novo projeto',exact=True)).to_have_count(0)
    expect(page.get_by_role('button',name='Criar o primeiro projeto')).to_have_count(0)
    assert page.locator('#nav').evaluate("e=>{const a=e.querySelector('[data-page=analyzer]');return a.previousElementSibling.textContent==='Laboratório'&&a.nextElementSibling.textContent==='Modelos'&&a.previousElementSibling.previousElementSibling.dataset.page==='projects'}")
    for text in REVIEWS:
        decision(text);expect(hint).to_contain_text('Demanda pontual');guard(lambda:panel.get_by_role('button',name='Cancelar').click(),True)
    decision(TASK);expect(hint).to_contain_text('Demanda pontual');advance()
    expect(page.get_by_role('heading',name='O que vamos fazer hoje?')).to_be_visible();expect(page.get_by_role('heading',name='Demandas registradas')).to_be_visible();expect(page.locator('#status')).to_have_text('Demanda cadastrada.')
    assert db()['demands'][0]['text']==TASK and db()['demands'][0]['kind']=='task'
    for text in (PARTIAL,VAGUE):
        decision(text);expect(hint).to_contain_text('Precisa esclarecer');expect(page.locator('#intake-pending')).to_be_visible()
        expect(choice).to_have_value('auto');advance();expect(page.locator('#status')).to_have_text('Demanda salva para esclarecer.')
        assert db()['demands'][-1]['kind']=='clarify'
    decision(PARTIAL);panel.get_by_role('button',name='Voltar',exact=True).click();expect(page.locator('[name="text"]')).to_have_value(PARTIAL)
    page.locator('[name="text"]').fill(PROJECT);advance();expect(hint).to_contain_text('Projeto');advance()
    expect(page.get_by_role('heading',name='Projetos',exact=True)).to_be_visible()
    labels=panel.locator('.form-grid > label').evaluate_all("nodes=>nodes.map(n=>n.firstChild.textContent)")
    assert labels[:6]==['Título','Situação','Pedido original','Objetivos','Entrega esperada','Contexto adicional (se necessário)'],labels
    title=panel.locator('[name="name"]');title.fill('Analisador PGN');panel.locator('[name="objective"]').fill('Analisar partidas')
    panel.get_by_role('button',name='Voltar e mudar tipo').click();expect(panel.locator('[data-readonly-text]')).to_have_text(PROJECT)
    choice.select_option('task');choice.select_option('project');advance();expect(title).to_have_value('Analisador PGN')
    panel.locator('[name="deliverable"]').fill('Página com resultados');panel.get_by_role('button',name='Criar projeto',exact=True).click()
    expect(page.locator('#status')).to_have_text('Registro salvo.');assert db()['projects'][0]['originalRequest']==PROJECT
    decision(PROJECT);advance();title.fill('Rascunho não salvo');panel.locator('[name="description"]').fill('Contexto a preservar')
    card=page.locator('article').filter(has_text='Analisador PGN')
    guard(lambda:card.locator('[data-action="edit"]').click());expect(title).to_have_value('Rascunho não salvo')
    guard(lambda:nav('models'));expect(panel.locator('[name="description"]')).to_have_value('Contexto a preservar')
    guard(lambda:page.locator('[data-action="filter-projects"]').first.click());expect(title).to_have_value('Rascunho não salvo')
    guard(lambda:panel.get_by_role('button',name='Cancelar').click());expect(title).to_have_value('Rascunho não salvo')
    guard(lambda:card.locator('[data-action="edit"]').click(),True);expect(title).to_have_value('Analisador PGN')
    panel.get_by_role('button',name='Cancelar').click();expect(panel).to_have_count(0)
    nav('home');expect(page.get_by_role('heading',name='Projetos recentes')).to_be_visible();expect(page.get_by_role('heading',name='Demandas registradas')).to_be_visible()
    card.locator('[data-action="plan-project"]').click();expect(page.locator('.mini').first).to_be_visible()
    before=db();assert before['projects'][0]['plan']['steps']
    nav('settings')
    with page.expect_download() as info:page.locator('[data-action="export"]').click()
    assert json.loads(info.value.path().read_text())==before
    page.locator('#backup').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':json.dumps(before).encode()})
    page.once('dialog',lambda d:d.accept());page.locator('[data-action="import"]').click();expect(page.locator('#status')).to_have_text('Dados atualizados.')
    assert db()==before and not errors,errors
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
    print(f'OK {width}px: duas etapas, revisão, pendente automático, projeto, rascunho protegido, navegação e backup')
    ctx.close()

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200,390,320):run(browser,width)
    browser.close()
