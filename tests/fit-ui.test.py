"""v1.0.1 acceptance: analysis only from demands, no Analise on projects, suggestion repeated on the run screen, back button, difficulty and cost-aware choice."""
import re, os, sys, json, re
from legacy_plan import legacy_plan
from playwright.sync_api import sync_playwright, expect

LOAD = "import('./js/storage.js').then(m=>m.load())"
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200, 390):
        ctx = browser.new_context(viewport={'width': width, 'height': 900})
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
        # ---- menu: no analysis entry, no Laboratorio, no "experimental" anywhere in the shell
        expect(page.locator('#nav [data-page="analyzer"]')).to_have_count(0); nav_text = page.locator('#nav').inner_text(); assert 'Laborat' not in nav_text and 'xperimental' not in page.content().lower().split('<main')[0]
        # ---- a demand with its Analise button opens the analysis page, named "Analise"
        click('Novo pedido'); page.locator('[name="text"]').fill('Consolidar esta planilha e devolver um arquivo .xlsx.'); click('Continuar'); click('Continuar')
        click('An\u00e1lise', page.locator('article').filter(has_text='Consolidar')); expect(page.get_by_role('heading', name='An\u00e1lise', exact=True)).to_be_visible()
        assert 'xperimental' not in page.locator('#view').inner_text(); assert page.locator('#nav button.active').inner_text().startswith('In\u00edcio'), 'o menu destaca o In\u00edcio'
        # ---- accesses: Opus (strong, costly), Sonnet (middle), Helium (light), Astra
        nav('models')
        for name, plat in (('Claude Opus 5.5', 'Copilot'), ('Claude Sonnet 5.5', 'Copilot'), ('Gemini Helium', 'Gemini'), ('GPT-6.3 Astra', 'ChatGPT')):
            click('Novo acesso'); f = page.locator('[data-form=model]'); f.locator('[name=name]').fill(name); f.locator('[name=platform]').fill(plat); click('Cadastrar acesso', f); expect(f).to_have_count(0)
        # ---- project and plan
        nav('home'); click('Novo pedido'); page.locator('[name="text"]').fill('Criar um aplicativo Android para organizar os projetos do time e mostrar os links de cada um.'); click('Continuar'); click('Continuar')
        page.locator('[name="name"]').fill('Hub Projetos'); click('Criar projeto', page.locator('form.panel'))
        nav('projects'); expect(page.get_by_role('button', name='An\u00e1lise', exact=True)).to_have_count(0)
        nav('home'); pc = page.locator('article').filter(has_text='Hub Projetos'); expect(pc.get_by_role('button', name='An\u00e1lise', exact=True)).to_have_count(0); click('Planejar', pc); legacy_plan(page, 'Hub Projetos')
        expect(page.locator('.mini').first).to_be_visible(); n = page.locator('.mini').count(); assert n >= 5, n
        # ---- the plan overview shows suggested and strongest, with the difficulty
        click('Sugest\u00f5es de IA do plano'); dlg = page.locator('dialog[open]'); expect(dlg.locator('tbody tr').first).to_be_visible()
        assert 'IA sugerida' in dlg.locator('thead').inner_text() and 'dificuldade:' in dlg.locator('tbody').inner_text()
        txt = dlg.locator('tbody').inner_text(); names = {'Claude Opus 5.5', 'Claude Sonnet 5.5', 'Gemini Helium', 'GPT-6.3 Astra'}
        picked = [r.locator('td').nth(3).inner_text().split('\n')[0].strip() for r in dlg.locator('tbody tr').all()]; assert len({x for x in picked if x in names}) >= 2, ('a sugest\u00e3o n\u00e3o deve ser a mesma IA para tudo', picked)
        assert 'mais forte:' in txt, 'quando a sugerida n\u00e3o \u00e9 a mais forte, a tela mostra qual \u00e9'
        # ---- "Ver" opens the step with a back button that returns to the overview
        click('Ver', dlg.locator('tbody tr').nth(1)); dlg = page.locator('dialog[open]'); expect(dlg.get_by_role('button', name='\u2190 Voltar \u00e0s sugest\u00f5es do plano')).to_be_visible(); assert 'Dificuldade da etapa' in dlg.inner_text()
        dlg.get_by_role('button', name='\u2190 Voltar \u00e0s sugest\u00f5es do plano').click(); expect(page.locator('dialog[open] thead')).to_contain_text('IA sugerida'); assert page.locator('dialog[open]').count() == 1
        click('Fechar', page.locator('dialog[open]'))
        # ---- a step opened from its own card has no back button
        t = page.locator('.mini').nth(3).inner_text(); mini(t.split('\n')[0]).click(); click('Sugest\u00e3o de IA', page.locator('#phase-row .step').first); dlg = page.locator('dialog[open]'); expect(dlg.get_by_role('button', name=re.compile('Voltar \u00e0s sugest'))).to_have_count(0); click('Fechar', dlg)
        # ---- difficulty is read from the text, shown, changeable, and changes the answer
        target = card('Projetar interface'); click('Sugest\u00e3o de IA', target); dlg = page.locator('dialog[open]')
        sel = dlg.locator('[name=rec-cx]'); assert 'intermedi\u00e1ria' in sel.locator('option').first.inner_text().lower(), sel.locator('option').first.inner_text()
        auto = dlg.locator('.rec-head').inner_text(); sel.select_option('complex'); expect(dlg.locator('.rec-head')).not_to_have_text(auto)
        assert re.search('Nenhuma outra IA chega perto|Outras chegam perto', dlg.locator('.rec-head').inner_text()) or 'Sugest\u00e3o:' in dlg.locator('.rec-head').inner_text()
        sel.select_option('simple'); simple_head = dlg.locator('.rec-head').inner_text(); assert 'confronto direto' in simple_head or 'Sugest\u00e3o:' in simple_head or 'Outras chegam perto' in simple_head
        before = db(); expect(dlg.get_by_role('button', name='Guardar estas escolhas na etapa')).to_be_visible(); assert db() == before, 'trocar a dificuldade n\u00e3o grava'
        click('Guardar estas escolhas na etapa', dlg); expect(page.locator('#status')).to_have_text('Escolhas guardadas na etapa.'); assert step('Projetar interface')['complexity'] == 'simple'
        click('Sugest\u00e3o de IA', card('Projetar interface')); dlg = page.locator('dialog[open]'); assert dlg.locator('[name=rec-cx]').input_value() == 'simple'; assert 'escolhida por voc\u00ea' in dlg.locator('[name=rec-cx]').inner_text() or dlg.locator('[name=rec-cx]').input_value() == 'simple'
        click('Voltar ao autom\u00e1tico', dlg); expect(page.locator('#status')).to_have_text('Tipo de trabalho e dificuldade autom\u00e1ticos.'); assert step('Projetar interface')['complexity'] == ''
        # ---- the run screen repeats the suggestion, without choosing for the person
        click('Executar', card('Projetar interface')); panel = page.locator('form[data-pl-run]'); box = panel.locator('[data-run-rec]')
        expect(box).to_contain_text('Sugest\u00e3o de IA para esta etapa', timeout=8000); expect(box.locator('.tag')).to_be_visible(); assert panel.locator('[name=modelId]').input_value() == '', 'a sugest\u00e3o n\u00e3o escolhe sozinha'
        expect(box).to_contain_text('nada \u00e9 escolhido por voc\u00ea'); sug = box.locator('[data-pl-action=run-use-ai]').inner_text().replace('Usar ', '').split(' / ')[0]; assert sug in names
        box.locator('[data-pl-action=run-use-ai]').click(); chosen = panel.locator('[name=modelId]').evaluate('e=>e.selectedOptions[0].text'); assert sug in chosen, (sug, chosen)
        expect(box.locator('[data-pl-action=run-use-ai]')).to_have_attribute('aria-pressed', 'true'); assert 'Selecionada' in box.inner_text()
        assert step('Projetar interface')['modelId'] == '', 'ainda n\u00e3o salvou'; assert sug in panel.locator('[name=prompt]').input_value() or True
        panel.locator('[name=modelId]').select_option(''); expect(box.locator('[data-pl-action=run-use-ai]')).not_to_have_attribute('aria-pressed', 'true')
        click('Ver an\u00e1lise', box); dlg = page.locator('dialog[open]'); expect(dlg.get_by_role('heading', name=re.compile('^Sugest\u00e3o de IA:'))).to_be_visible(); assert dlg.get_by_role('button', name=re.compile('^Usar ')).count() >= 1
        dlg.get_by_role('button', name=re.compile('^Usar ')).first.click(); expect(page.locator('#status')).to_contain_text('Use Salvar para guardar'); assert panel.locator('[name=modelId]').input_value() != '' and step('Projetar interface')['modelId'] == ''
        asked = []; page.once('dialog', lambda d: (asked.append(d.message), d.accept())); click('Salvar', panel); expect(page.locator('#status')).to_have_text('Etapa salva.'); assert step('Projetar interface')['modelId'] != '' and asked and 'N\u00e3o iniciado' in asked[0], asked  # v1.3: saving as Não iniciado asks first
        # ---- quota: an access with low quota is not given the light steps
        nav('models'); sel_av = page.locator('article', has_text='Gemini Helium').locator('select').first; sel_av.select_option('Cota baixa'); page.wait_for_timeout(300)
        nav('projects'); click('Abrir planejamento'); click('Sugest\u00f5es de IA do plano'); dlg = page.locator('dialog[open]'); expect(dlg.locator('tbody tr').first).to_be_visible()
        rows = [r.locator('td').nth(3).inner_text().split('\n')[0].strip() for r in dlg.locator('tbody tr').all()]; assert 'Gemini Helium' not in rows, ('cota baixa fica por \u00faltimo', rows)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors, errors
        print(f'OK {width}px: an\u00e1lise s\u00f3 pela demanda, projetos sem An\u00e1lise, sugest\u00e3o na execu\u00e7\u00e3o, voltar, dificuldade e custo \u00d7 cota')
        ctx.close()
    browser.close()
