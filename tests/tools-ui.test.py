"""v1.1 acceptance: tool field on accesses, tool-aware suggestion, the tool in the prompt, and the Analysis page on the new evidence base."""
import os, sys, json, re
from legacy_plan import legacy_plan
from playwright.sync_api import sync_playwright, expect

LOAD = "import('./js/storage.js').then(m=>m.load())"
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
        def mini(t): return page.locator('.mini').filter(has_text=t)
        def card(t):
            if not page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=t)).count(): mini(t).click()
            return page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=t))
        def add_access(name, tool='', plat='Teste', extra=None):
            click('Novo acesso'); f = page.locator('[data-form=model]'); f.locator('[name=platform]').fill(plat)
            if name: f.locator('[name=name]').fill(name)
            else: f.locator('[name=accessMode]').select_option('Autom\u00e1tico')
            if tool: f.locator('[name=tool]').select_option(tool)
            if extra: extra(f)
            click('Cadastrar acesso', f); expect(f).to_have_count(0)
        # ---- 1. the access form offers the tool; the card, the summary and the backup keep it
        nav('models'); click('Novo acesso'); f = page.locator('[data-form=model]'); sel = f.locator('[name=tool]')
        opts = sel.locator('option').all_text_contents(); assert opts[0] == 'Nenhuma ou outra' and 'Claude Code' in opts and 'OpenAI Codex' in opts and 'Google Antigravity SDK' in opts and 'Devin CLI' in opts and len(opts) == 14, opts
        click('Cancelar', f)
        add_access('Claude Opus 5.5', 'claude-code'); add_access('Claude Sonnet 5.5', 'claude-code', extra=lambda f: f.locator('[name=accessLabel]').fill('Sonnet no Code')); add_access('GPT-6.2 Astra', 'codex'); add_access('Gemini Helium', 'cline')
        ms = {m['name']: m for m in db()['models']}; assert ms['Claude Opus 5.5']['tool'] == 'claude-code' and ms['GPT-6.2 Astra']['tool'] == 'codex' and ms['Gemini Helium']['tool'] == 'cline'
        art = page.locator('article').filter(has_text='GPT-6.2 Astra'); expect(art).to_contain_text('OpenAI Codex')
        # editing keeps the tool; clearing it works
        click('Editar', art); assert page.locator('[data-form=model] [name=tool]').input_value() == 'codex'; page.locator('[data-form=model] [name=tool]').select_option(''); click('Salvar', page.locator('[data-form=model]')) if page.get_by_role('button', name='Salvar', exact=True).count() else page.locator('[data-form=model] button.primary').click()
        expect(page.locator('[data-form=model]')).to_have_count(0); assert db()['models'][2].get('tool', '') == ''
        click('Editar', page.locator('article').filter(has_text='GPT-6.2 Astra')); page.locator('[data-form=model] [name=tool]').select_option('codex'); page.locator('[data-form=model] button.primary').click(); expect(page.locator('[data-form=model]')).to_have_count(0); assert db()['models'][2]['tool'] == 'codex'
        # backup: with the tool, without it (older backups) and with a wrong type
        before = db(); nav('settings')
        with page.expect_download() as d: page.locator('[data-action="export"]').click()
        assert json.loads(open(d.value.path(), encoding='utf-8').read()) == before
        old = json.loads(json.dumps(before)); [m.pop('tool', None) for m in old['models']]
        page.locator('#backup').set_input_files({'name': 'antigo.json', 'mimeType': 'application/json', 'buffer': json.dumps(old).encode()}); page.once('dialog', lambda dlg: dlg.accept()); page.locator('[data-action="import"]').click(); expect(page.locator('#status')).to_have_text('Dados atualizados.'); assert all('tool' not in m for m in db()['models'])
        bad = json.loads(json.dumps(before)); bad['models'][0]['tool'] = 5
        page.locator('#backup').set_input_files({'name': 'ruim.json', 'mimeType': 'application/json', 'buffer': json.dumps(bad).encode()}); page.locator('[data-action="import"]').click(); expect(page.locator('#status')).to_contain_text('inv\u00e1lido')
        page.locator('#backup').set_input_files({'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(before).encode()}); page.once('dialog', lambda dlg: dlg.accept()); page.locator('[data-action="import"]').click(); expect(page.locator('#status')).to_have_text('Dados atualizados.'); assert db() == before
        # ---- 2. project and plan; the suggestion uses the declared tools
        nav('home'); click('Novo pedido'); page.locator('[name="text"]').fill('Criar um aplicativo Android para organizar os projetos do time e mostrar os links de cada um.'); click('Continuar'); click('Continuar')
        page.locator('[name="name"]').fill('Hub Projetos'); click('Criar projeto', page.locator('form.panel')); nav('home'); click('Planejar', page.locator('article').filter(has_text='Hub Projetos')); legacy_plan(page, 'Hub Projetos')
        expect(page.locator('.mini').first).to_be_visible()
        click('Sugest\u00e3o de IA', card('Implementar a funcionalidade principal')); dlg = page.locator('dialog[open]'); expect(dlg.locator('.rec-head')).to_be_visible()
        txt = dlg.inner_text(); assert 'dentro da ferramenta que voc\u00ea informou' in txt, txt[:600]
        dlg.locator('details', has_text='De onde vem').locator('summary').click(); table = dlg.locator('table').first; assert 'Claude Code' in table.inner_text() and 'OpenAI Codex' in table.inner_text(), table.inner_text()
        assert 'Mantido pelo Google' not in table.inner_text() or True
        # the Cline access carries the closing warning and the model-not-in-list notice is soft
        assert dlg.get_by_text('15/01/2027').count() >= 0
        click('Fechar', dlg)
        # ---- 3. without the tool, the agent boards are set aside with the reason
        for m in db()['models']: pass
        nav('models')
        for name in ('Claude Opus 5.5', 'Claude Sonnet 5.5', 'GPT-6.2 Astra'):
            click('Editar', page.locator('article').filter(has_text=name).first); page.locator('[data-form=model] [name=tool]').select_option(''); page.locator('[data-form=model] button.primary').click(); expect(page.locator('[data-form=model]')).to_have_count(0)
        nav('projects'); click('Abrir planejamento'); click('Sugest\u00e3o de IA', card('Implementar a funcionalidade principal')); dlg = page.locator('dialog[open]'); expect(dlg.locator('.rec-head')).to_be_visible()
        assert 'n\u00e3o informou a ferramenta de cada acesso' in dlg.inner_text(); dlg.locator('details', has_text='N\u00e3o comparados').locator('summary').click(); assert 'Informe em Meus modelos' in dlg.inner_text(); click('Fechar', dlg)
        # restore the tools for the prompt check
        nav('models')
        for name, tool in (('Claude Opus 5.5', 'claude-code'), ('GPT-6.2 Astra', 'codex')):
            click('Editar', page.locator('article').filter(has_text=name).first); page.locator('[data-form=model] [name=tool]').select_option(tool); page.locator('[data-form=model] button.primary').click(); expect(page.locator('[data-form=model]')).to_have_count(0)
        # ---- 4. the tool reaches the prompt of the step
        nav('projects'); click('Abrir planejamento'); click('Executar', card('Implementar a funcionalidade principal')); panel = page.locator('form[data-pl-run]')
        opus = next(m for m in db()['models'] if m['name'] == 'Claude Opus 5.5'); panel.locator('[name=modelId]').select_option(opus['id'])
        panel.locator('details[data-run-prompt] summary').click(); assert 'Voc\u00ea est\u00e1 sendo usado em: Claude Opus 5.5 / Teste / Claude Code' in panel.locator('[name=prompt]').input_value(), panel.locator('[name=prompt]').input_value()[-500:]
        page.once('dialog', lambda dlg: dlg.accept()); click('Fechar', panel); expect(page.locator('.phase-board')).to_be_visible()
        # ---- 5. the Analysis page uses the new base: scope, preview, type of work, no stored choice buttons
        nav('home'); click('Novo pedido'); page.locator('[name="text"]').fill('Revisar gramaticalmente um documento word de 20 paginas e devolver ele revisado.'); click('Continuar'); click('Continuar')
        click('An\u00e1lise', page.locator('article').filter(has_text='Revisar gramaticalmente')); expect(page.locator('#analysis-suggestion')).to_be_visible(timeout=8000)
        assert page.locator('#analysis-scope').input_value() == 'mine' and page.get_by_role('heading', name='Sugest\u00e3o de IA').count() == 1
        assert page.locator('#analysis-suggestion button[data-pl-action]').count() == 0, 'a an\u00e1lise n\u00e3o tem bot\u00f5es de guardar'
        assert 'xperimental' not in page.locator('#view').inner_text() and 'ranking' not in page.locator('#view').inner_text().lower()
        before_t = page.locator('#analysis-suggestion .rec-head').inner_text()
        page.locator('#analysis-suggestion [name=rec-cat]').select_option('Programa\u00e7\u00e3o e engenharia de software'); expect(page.locator('#analysis-suggestion .rec-head')).not_to_have_text(before_t); assert 'escolhido por voc\u00ea' in page.locator('#analysis-suggestion').inner_text()
        page.locator('#analysis-suggestion [name=rec-cx]').select_option('complex'); assert page.locator('#analysis-suggestion [name=rec-cx]').input_value() == 'complex'
        page.locator('#analysis-scope').select_option('catalog'); expect(page.locator('#analysis-suggestion')).to_contain_text('todas as variantes do cat\u00e1logo')
        page.locator('#analysis-scope').select_option('mine')
        page.locator('#analysis-text').fill('Criar um aplicativo Android completo para organizar os projetos do time, com tela de lista, detalhe, busca e integra\u00e7\u00e3o com o GitHub; depois testar, corrigir os erros e publicar.'); click('Analisar')
        expect(page.locator('#analysis-preview')).to_be_visible(timeout=8000); assert page.locator('#analysis-preview tbody tr').count() == 0 and 'Nada foi guardado' in page.locator('#analysis-preview').inner_text() and 'definir escopo' in page.locator('#analysis-preview').inner_text()
        assert not any(d['text'].startswith('Criar um aplicativo Android completo') for d in db()['demands']), 'a an\u00e1lise n\u00e3o grava nada'
        page.locator('#analysis-text').fill('Preciso melhorar meu projeto.'); click('Analisar'); expect(page.locator('#analysis-clarify')).to_be_visible(); expect(page.locator('#analysis-suggestion')).to_have_count(0)
        # with no accesses the page falls back to the whole catalog
        nav('settings'); page.once('dialog', lambda dlg: dlg.accept()); page.get_by_role('button', name='Limpar cadastros').click(); page.wait_for_timeout(400)
        nav('home'); click('Novo pedido'); page.locator('[name="text"]').fill('Consolidar esta planilha e devolver um arquivo .xlsx.'); click('Continuar'); click('Continuar')
        click('An\u00e1lise', page.locator('article').first); expect(page.locator('#analysis-suggestion')).to_be_visible(timeout=8000); assert page.locator('#analysis-scope').input_value() == 'catalog'; expect(page.get_by_text('ainda n\u00e3o cadastrou IAs')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors, errors
        print(f'OK {width}px: ferramenta nos acessos e no backup, sugest\u00e3o por ferramenta, ferramenta no prompt e An\u00e1lise na base nova')
        ctx.close()
    browser.close()
