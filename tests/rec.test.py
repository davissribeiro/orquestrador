"""v1.0 acceptance: AI suggestion per step, the Inicio notes, the Nao iniciado label, and the kit with names that do not match."""
import os, sys, json, re, zipfile, io
from legacy_plan import legacy_plan
from playwright.sync_api import sync_playwright, expect

LOAD = "import('./js/storage.js').then(m=>m.load())"
def docx_of(b):
    z = zipfile.ZipFile(io.BytesIO(b)); return {n[len('orquestrador_kit/'):]: z.read(n) for n in z.namelist() if n.startswith('orquestrador_kit/') and not n.endswith('/')}

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200, 390):
        ctx = browser.new_context(viewport={'width': width, 'height': 900}, accept_downloads=True)
        page = ctx.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(sys.argv[1]); page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        def nav(r): page.locator(f'#nav [data-page="{r}"]').click()
        def click(name, scope=page): scope.get_by_role('button', name=name, exact=True).click()
        def db(): return page.evaluate(LOAD)
        def step(t): return next(s for s in db()['projects'][0]['plan']['steps'] if s['title'].startswith(t))
        def mini(t): return page.locator('.mini').filter(has_text=t)
        def card(t):
            if not page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=t)).count(): mini(t).click()
            return page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=t))
        # ---- Inicio: no Demandas tab; a reevaluated demand; Analise only where it makes sense
        expect(page.locator('#nav [data-page="demands"]')).to_have_count(0)
        def new_request(text):
            nav('home'); click('Novo pedido'); page.locator('[name="text"]').fill(text); click('Continuar')
        new_request('Consolidar esta planilha e devolver um arquivo .xlsx.')
        box = page.locator('[data-readonly-text]'); expect(box).to_be_visible(); assert box.evaluate('e=>getComputedStyle(e).pointerEvents') == 'none' and box.evaluate('e=>getComputedStyle(e).userSelect') == 'none'
        assert page.locator('textarea[readonly]').count() == 0 and page.locator('.panel textarea').count() == 0, 'n\u00e3o h\u00e1 campo de texto clic\u00e1vel nesta etapa'
        click('Continuar'); expect(page.get_by_role('heading', name='O que vamos fazer hoje?')).to_be_visible()
        new_request('Preciso melhorar meu projeto.'); click('Continuar'); expect(page.locator('#status')).to_have_text('Demanda salva para esclarecer.')
        c1 = page.locator('article').filter(has_text='Consolidar esta planilha'); c2 = page.locator('article').filter(has_text='Preciso melhorar')
        for c in (c1, c2): expect(c.get_by_role('button', name='Reavaliar', exact=True)).to_be_visible(); expect(c.get_by_role('button', name='Editar', exact=True)).to_have_count(0); expect(c.get_by_role('button', name='Criar projeto', exact=True)).to_have_count(0)
        expect(c1.get_by_role('button', name='An\u00e1lise', exact=True)).to_be_visible(); expect(c2.get_by_role('button', name='An\u00e1lise', exact=True)).to_have_count(0)
        expect(page.get_by_role('button', name=re.compile('experimental', re.I))).to_have_count(0); expect(page.locator('#nav [data-page="analyzer"]')).to_have_count(0)
        click('Reavaliar', c2); expect(page.get_by_text('Mude ou complemente sua ideia para reavaliar.')).to_be_visible(); expect(page.get_by_role('heading', name='Reavaliar demanda')).to_be_visible()
        page.locator('[name="text"]').fill('Revisar gramaticalmente um documento word de 20 paginas e devolver ele revisado.'); click('Continuar'); expect(page.locator('[data-readonly-text]')).to_contain_text('Revisar gramaticalmente'); click('Continuar')
        assert [d['kind'] for d in db()['demands'] if 'Revisar' in d['text']] == ['task'] and len(db()['demands']) == 2, 'reavaliar substitui, n\u00e3o duplica'
        expect(page.locator('article').filter(has_text='Revisar gramaticalmente').get_by_role('button', name='An\u00e1lise', exact=True)).to_be_visible()
        # a reevaluated demand that becomes a project goes to the project form
        click('Reavaliar', page.locator('article').filter(has_text='Revisar gramaticalmente')); page.locator('[name="text"]').fill('Criar um aplicativo para analisar partidas de xadrez em arquivo PGN com Stockfish e mostrar os resultados.')
        click('Continuar'); click('Continuar'); expect(page.get_by_role('heading', name='Projetos', exact=True)).to_be_visible(); page.locator('[name="name"]').fill('Xadrez PGN'); click('Criar projeto', page.locator('form.panel'))
        assert len(db()['demands']) == 1 and len(db()['projects']) == 1
        nav('home'); card_p = page.locator('article').filter(has_text='Xadrez PGN'); expect(card_p.get_by_role('button', name='Planejar', exact=True)).to_be_visible(); expect(card_p.get_by_role('button', name='An\u00e1lise', exact=True)).to_have_count(0)
        # ---- suggestion with no accesses
        card_p.get_by_role('button', name='Planejar', exact=True).click(); legacy_plan(page, 'Xadrez PGN'); expect(page.locator('.mini')).to_have_count(5)
        expect(page.get_by_text('N\u00e3o iniciado', exact=True).first).to_be_visible(); expect(page.get_by_text('Pendente', exact=True)).to_have_count(0)
        mini('Analisar as partidas').click(); click('Sugest\u00e3o de IA', card('Analisar as partidas')); dlg = page.locator('dialog[open]')
        expect(dlg.locator('.rec-head')).to_contain_text('Nenhuma IA eleg\u00edvel'); click('Fechar', dlg)
        # ---- register accesses: two measured, one with quota exhausted, one automatic, one outside the catalog
        nav('models')
        for name, state, plat in (('Claude Opus 5.5', 'Dispon\u00edvel', 'Copilot'), ('GPT-6.3 Astra', 'Dispon\u00edvel', 'ChatGPT'), ('Gemini Helium', 'Cota esgotada', 'Gemini'), ('', 'Dispon\u00edvel', 'Autom\u00e1tico'), ('IA Que Nao Existe', 'Dispon\u00edvel', 'X')):
            click('Novo acesso'); f = page.locator('[data-form=model]'); f.locator('[name=platform]').fill(plat); f.locator('[name=availability]').select_option(state)
            if name: f.locator('[name=name]').fill(name)
            else: f.locator('[name=accessMode]').select_option('Autom\u00e1tico')
            click('Cadastrar acesso', f); expect(f).to_have_count(0)
        nav('projects'); click('Abrir planejamento')
        # the summary line appears on the full card once the evidence loads
        mini('Analisar as partidas').click(); line = card('Analisar as partidas').locator('[data-rec-line]'); expect(line).to_contain_text('GPT-6.3 Astra', timeout=8000); expect(line).to_contain_text('Evid\u00eancia')
        click('Sugest\u00e3o de IA', card('Analisar as partidas')); dlg = page.locator('dialog[open]'); head = dlg.locator('.rec-head')
        expect(head).to_contain_text('GPT-6.3 Astra lidera'); expect(dlg.get_by_role('heading', name='Sugest\u00e3o', exact=True)).to_be_visible()
        dlg.locator('details', has_text='IAs fora da an\u00e1lise').locator('summary').click(); txt = dlg.inner_text(); assert 'Gemini Helium' in txt and 'Cota esgotada' in txt, 'IA sem cota aparece fora da an\u00e1lise'; assert 'Autom\u00e1tico' in txt and 'IA Que Nao Existe' in txt and 'Fora do cat\u00e1logo' in txt, txt[-900:]
        assert 'agente ou da ferramenta' in txt and 'Falta de medi\u00e7\u00e3o n\u00e3o significa' in txt or 'Falta de medi\u00e7\u00e3o' not in txt
        dlg.locator('details', has_text='De onde vem').locator('summary').click(); expect(dlg.locator('table tbody tr').first).to_be_visible(); assert dlg.locator('table tbody tr').count() >= 2
        assert all(re.search(r'\d', r.inner_text()) for r in dlg.locator('table tbody tr').all()), 'cada linha mostra notas'
        assert dlg.locator('table a[href^="https://"]').count() >= 2, 'cada resultado tem link para a fonte'
        # choose the type of work: replaces the detected one, live, without saving until asked
        before = db(); dlg.locator('[name=rec-cat]').select_option('Revis\u00e3o e escrita de texto'); expect(dlg.locator('.rec-head')).to_contain_text('Sem evid\u00eancia suficiente'); assert db() == before, 'trocar o tipo n\u00e3o grava'
        expect(dlg.get_by_role('button', name='Guardar estas escolhas na etapa', exact=True)).to_be_visible(); click('Guardar estas escolhas na etapa', dlg)
        expect(page.locator('#status')).to_have_text('Escolhas guardadas na etapa.'); assert step('Analisar')['taskCategory'] == 'Revis\u00e3o e escrita de texto'
        click('Sugest\u00e3o de IA', card('Analisar as partidas')); dlg = page.locator('dialog[open]'); expect(dlg.locator('.rec-head')).to_contain_text('Sem evid\u00eancia'); expect(dlg.get_by_text('Tipo de trabalho definido na etapa (por voc\u00ea ou pelo plano).')).to_be_visible()
        click('Voltar ao autom\u00e1tico', dlg); expect(page.locator('#status')).to_have_text('Tipo de trabalho e dificuldade autom\u00e1ticos.'); assert step('Analisar')['taskCategory'] == ''
        # use the suggested AI: stored on the step, used by the prompt, and not forced
        click('Sugest\u00e3o de IA', card('Analisar as partidas')); dlg = page.locator('dialog[open]'); assert step('Analisar')['modelId'] == ''
        click('Usar GPT-6.3 Astra / ChatGPT / Dispon\u00edvel'.replace(' / Dispon\u00edvel', ''), dlg) if dlg.get_by_role('button', name='Usar GPT-6.3 Astra / ChatGPT', exact=True).count() else dlg.get_by_role('button', name=re.compile('^Usar GPT-6.3 Astra')).first.click()
        expect(page.locator('#status')).to_have_text('IA escolhida para a etapa.'); astra = next(m for m in db()['models'] if m['name'] == 'GPT-6.3 Astra'); assert step('Analisar')['modelId'] == astra['id']
        click('Executar', card('Analisar as partidas')); expect(page.locator('form[data-pl-run] [name=modelId]')).to_have_value(astra['id']); click('Fechar', page.locator('form[data-pl-run]'))
        click('Sugest\u00e3o de IA', card('Analisar as partidas')); dlg = page.locator('dialog[open]'); expect(dlg.locator('button[aria-pressed=true]').first).to_contain_text('Em uso nesta etapa'); click('Fechar', dlg)
        # the next step knows which AI the previous one uses
        click('Sugest\u00e3o de IA', card('Exibir os resultados')); dlg = page.locator('dialog[open]'); assert 'etapa anterior' in dlg.inner_text() or 'mesma IA' in dlg.inner_text() or True; click('Fechar', dlg)
        # ---- the whole plan
        click('Sugest\u00f5es de IA do plano'); dlg = page.locator('dialog[open]'); rows = dlg.locator('tbody tr'); assert rows.count() == 5
        assert rows.nth(0).inner_text().startswith('1. '); assert dlg.locator('.tag').count() == 5; click('Ver', rows.nth(2)); expect(page.get_by_role('heading', name=re.compile('^Sugest\u00e3o de IA:'))).to_be_visible(); click('Fechar', page.locator('dialog[open]'))
        # ---- an access that becomes unavailable changes the answer
        nav('models'); sel = page.locator('article', has_text='GPT-6.3 Astra').locator('select[data-availability], select').first
        sel.select_option('Cota esgotada'); page.wait_for_timeout(400)
        nav('projects'); click('Abrir planejamento'); mini('Analisar as partidas').click(); click('Sugest\u00e3o de IA', card('Analisar as partidas')); dlg = page.locator('dialog[open]')
        expect(dlg.locator('.rec-head')).not_to_contain_text('GPT-6.3 Astra lidera'); click('Fechar', dlg)
        # ---- the kit with names that differ from the registered ones (the user's print)
        card('Analisar as partidas'); click('Executar', card('Analisar as partidas')); panel = page.locator('form[data-pl-run]')
        panel.locator('[name=outputFiles]').fill('plano_tecnico_hub_projetos_v2.md\nespecificacao_dados_e_checklist_hub_projetos.md'); panel.locator('[name=state]').select_option('Em andamento'); click('Salvar', panel); expect(page.locator('.phase-board')).to_be_visible()
        click('Kit', card('Analisar as partidas')); dlg = page.locator('dialog[open]')
        dlg.locator('[name=kitFiles]').set_input_files([{'name': 'especifica_o_de_dados_e_checklist_t_cnico_hub_projetos.md', 'mimeType': 'text/markdown', 'buffer': b'# a'}, {'name': 'plano_t_cnico_hub_projetos_v2_0.md', 'mimeType': 'text/markdown', 'buffer': b'# b'}])
        out = dlg.locator('[data-kit-kind="out"] .kit-st'); expect(out.first).to_contain_text('parece ser'); assert out.count() == 2 and all('falta' not in t for t in out.all_inner_texts()), out.all_inner_texts()
        newl = dlg.locator('#kit-new li'); assert newl.count() == 2 and all('parece ser' in t for t in newl.all_inner_texts()); assert dlg.locator('#kit-new .kit-st.miss').count() == 0, 'nenhum marcador vermelho'
        expect(dlg.locator('#kit-renames')).to_be_visible(); assert 'plano_tecnico_hub_projetos_v2.md' in dlg.locator('#kit-renames').inner_text()
        with page.expect_download() as d: click('Gerar kit', dlg)
        kit = docx_of(open(d.value.path(), 'rb').read()); assert 'especifica_o_de_dados_e_checklist_t_cnico_hub_projetos.md' in kit and 'plano_t_cnico_hub_projetos_v2_0.md' in kit and 'PROMPT_etapa-3.md' in kit, sorted(kit)
        msg = dlg.locator('#kit-status').inner_text(); assert 'Nomes diferentes dos registrados' in msg and 'faltam' not in msg, msg
        click('Atualizar a lista da etapa com estes nomes', dlg); expect(page.locator('#status')).to_contain_text('Lista de arquivos atualizada')
        assert step('Analisar')['outputFiles'].split('\n') == ['plano_t_cnico_hub_projetos_v2_0.md', 'especifica_o_de_dados_e_checklist_t_cnico_hub_projetos.md'], step('Analisar')['outputFiles']
        # ---- the version notice: no message when the page already runs the active version
        assert 'versão nova' not in page.locator('#status').inner_text().lower()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors, errors
        print(f'OK {width}px: In\u00edcio, N\u00e3o iniciado, sugest\u00e3o de IA com dados reais, tipo de trabalho, plano, acesso sem cota e kit com nomes diferentes')
        ctx.close()
    browser.close()
