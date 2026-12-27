"""v1.3: the first plan is only the scope step (no generic plan), its closing always asks for the plan, saving opens it in one column, Reavaliação do plano, editable closing request, state confirmation.
v1.2 acceptance: the planning step asks for the plan in its closing; saving the summary opens the comparison; applying it keeps the
planning step and brings type, difficulty, where it runs and the planning AI's opinion; quota field on the access; anchor in the prompt."""
import os, sys, json, re
from playwright.sync_api import sync_playwright, expect

LOAD = "import('./js/storage.js').then(m=>m.load())"
SEED = {'schema': 1, 'theme': 'light', 'demands': [], 'experiences': [],
        'models': [{'id': 'm1', 'name': 'Claude Opus 5.5', 'platform': 'Copilot', 'plan': 'Pro', 'reasoning': '', 'availability': 'Dispon\u00edvel', 'tools': '', 'constraints': '', 'accessMode': 'Modelo selecionado'},
                   {'id': 'm2', 'name': 'GPT-6.3 Astra', 'platform': 'ChatGPT', 'plan': 'Plus', 'reasoning': '', 'availability': 'Dispon\u00edvel', 'tools': '', 'constraints': '', 'accessMode': 'Modelo selecionado', 'tool': 'codex'}],
        'projects': [{'id': 'p1', 'name': 'Financas', 'description': 'Criar um site PWA para controlar minhas finan\u00e7as pessoais com gr\u00e1ficos, importa\u00e7\u00e3o de extrato em planilha e backup local.', 'state': 'Planejado',
                      'originalRequest': 'Criar um site PWA para controlar minhas finan\u00e7as pessoais com gr\u00e1ficos, importa\u00e7\u00e3o de extrato em planilha e backup local.'}]}

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200, 390):
        ctx = browser.new_context(viewport={'width': width, 'height': 900}); page = ctx.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e))); dialogs = []; page.on('dialog', lambda d: (dialogs.append(d.message), d.accept()))
        page.goto(sys.argv[1]); page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        page.evaluate("d=>import('./js/storage.js').then(m=>m.save(d))", SEED); page.reload()
        def nav(r): page.locator(f'#nav [data-page="{r}"]').click()
        def click(name, scope=page): scope.get_by_role('button', name=name, exact=True).click()
        def db(): return page.evaluate(LOAD)
        def steps(): return db()['projects'][0]['plan']['steps']
        def card(t):
            c = page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=t))
            if not c.count(): page.locator('.mini').filter(has_text=t).click()
            return page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=t))
        # ---- quota on the access
        nav('models'); page.locator('article', has_text='Claude Opus 5.5').get_by_role('button', name='Editar', exact=True).click()
        page.locator('[name=quota]').select_option('Escassa'); page.locator('form.panel').get_by_role('button', name='Salvar altera\u00e7\u00f5es').click()
        expect(page.locator('article', has_text='Claude Opus 5.5')).to_contain_text('cota escassa'); assert db()['models'][0]['quota'] == 'Escassa'
        # ---- plan: the scope step is the planning step and an anchor; the overview says how to get a specific plan
        nav('projects'); click('Planejar'); expect(page.locator('.mini')).to_have_count(1)
        assert len(steps()) == 1; first = steps()[0]; assert first['planStep'] == 'sim' and first['anchor'] == 'sim', first
        assert first['title'] == 'Definir escopo, requisitos, crit\u00e9rios de aceite e etapas', first['title']
        expect(page.locator('.rec-opinion').first).to_contain_text('Pr\u00f3ximo passo')
        expect(page.get_by_role('button', name='Adicionar etapa', exact=True)).to_have_count(0); expect(page.get_by_role('button', name='Reavalia\u00e7\u00e3o do plano', exact=True)).to_have_count(1)
        click('Executar', card(first['title']))
        form = page.locator('form[data-pl-run]'); expect(form.locator('[name=planStep]')).to_have_count(0); expect(form).to_contain_text('sempre pede o plano do projeto')
        expect(form.get_by_role('button', name='Salvar e comparar com o plano do resumo')).to_have_count(0)
        # the closing request sits right above the final summary, with its own box
        order = page.evaluate("[...document.querySelectorAll('form[data-pl-run] [data-run-action=copy-close], form[data-pl-run] [name=result]')].map(e=>e.name||e.dataset.runAction)"); assert order == ['copy-close', 'result'], order
        assert 'PLANO DO PROJETO' in form.locator('[name=closeText]').input_value()
        prompt = form.locator('[name=prompt]').input_value(); assert 'PLANO DO PROJETO' in prompt and 'Claude Opus 5.5 / Copilot / Pro' in prompt and 'Onde roda, escolha exatamente um' in prompt
        summary = f"""RESUMO FINAL DA ETAPA 1: {first['title']}

1. O que foi feito: ESCOPO-FECHADO, com importa\u00e7\u00e3o OFX.

5. PLANO DO PROJETO
## Etapa 1: {first['title']}
- Objetivo: fechar o escopo
- Depende de: nenhuma etapa
- Tipo de trabalho: Documentos, arquivos e trabalho de conhecimento
- Dificuldade: Intermedi\u00e1ria
- Onde roda: Chat
- \u00c2ncora: sim
- IA sugerida: Claude Opus 5.5
## Etapa 2: Ler extratos OFX
- Objetivo: ler os extratos
- Depende de: etapa 1
- Tipo de trabalho: Programa\u00e7\u00e3o e engenharia de software
- Dificuldade: Complexa
- Onde roda: Agente no reposit\u00f3rio
- \u00c2ncora: n\u00e3o
- IA sugerida: GPT-6.3 Astra
## Etapa 3: Gr\u00e1ficos do painel
- Objetivo: telas com gr\u00e1ficos
- Depende de: etapa 2
- Tipo de trabalho: Interfaces, design e web
- Dificuldade: Simples
- Onde roda: Agente no reposit\u00f3rio
- \u00c2ncora: n\u00e3o
- IA sugerida: Claude Opus 5.5

ARQUIVOS FINAIS
escopo.md"""
        form.locator('[name=result]').fill(summary)
        expect(form.locator('#run-plan-hint')).to_contain_text('3 etapa(s)'); assert form.locator('[name=outputFiles]').input_value() == 'escopo.md'
        assert form.locator('[name=state]').input_value() == 'Conclu\u00edda', 'resumo colado marca a etapa como conclu\u00edda'
        click('Salvar', form)
        preview = page.locator('[data-pl-preview]'); expect(preview).to_be_visible(); expect(preview).to_contain_text('Plano lido do resumo final da etapa')
        expect(preview.locator('[data-pl-column=current]')).to_have_count(0); expect(preview.locator('[data-pl-column]')).to_have_count(1)
        assert len(steps()) == 1, 'a etapa foi salva, o plano ainda n\u00e3o'
        assert steps()[0]['result'].startswith('RESUMO FINAL') and steps()[0]['state'] == 'Conclu\u00edda'
        # "Agora não" keeps the plan waiting: the overview offers it again
        click('Agora n\u00e3o', preview); expect(page.get_by_role('button', name='Abrir o plano do resumo')).to_be_visible(); click('Abrir o plano do resumo')
        preview = page.locator('[data-pl-preview]')
        click('Aplicar plano', preview); expect(page.locator('#status')).to_have_text('Proposta aplicada ao projeto.')
        s = steps(); assert [x['title'] for x in s] == [first['title'], 'Ler extratos OFX', 'Gr\u00e1ficos do painel'], [x['title'] for x in s]
        assert s[0]['result'].startswith('RESUMO FINAL') and s[0]['planApplied']
        expect(page.get_by_role('button', name='Abrir o plano do resumo')).to_have_count(0)
        assert (s[1]['complexity'], s[1]['surface'], s[1]['plannerAi']) == ('complex', 'repo', 'GPT-6.3 Astra')
        # ---- saving again without a new plan does not reopen the comparison
        click('Executar', card(first['title'])); click('Salvar', page.locator('form[data-pl-run]'))
        expect(page.locator('#status')).to_have_text('Etapa salva.'); expect(page.locator('[data-pl-preview]')).to_have_count(0)
        # ---- suggestion of a repository step: only the access with a code tool; the planning AI's opinion is shown apart
        click('Sugest\u00e3o de IA', card('Ler extratos OFX'))
        dlg = page.locator('dialog[open]'); expect(dlg).to_contain_text('roda no reposit\u00f3rio'); expect(dlg.locator('.rec-opinion')).to_contain_text('Opini\u00e3o da IA planejadora: GPT-6.3 Astra')
        expect(dlg.get_by_text('IAs fora da an\u00e1lise (1)')).to_be_visible(); click('Fechar', dlg)
        # ---- the anchor summary reaches a step that does not depend on it directly
        click('Executar', card('Gr\u00e1ficos do painel'))
        pr = page.locator('form[data-pl-run] [name=prompt]').input_value(); assert 'etapas \u00e2ncora' in pr and 'ESCOPO-FECHADO' in pr
        click('Fechar', page.locator('.page-head'))
        # ---- edit form carries the new fields
        click('Editar etapa', card('Gr\u00e1ficos do painel'))
        ed = page.locator('form[data-pl-editor]'); assert ed.locator('[name=surface]').input_value() == 'repo'; ed.locator('[name=anchor]').check(); ed.locator('[name=surface]').select_option('chat'); click('Guardar etapa', ed)
        expect(page.locator('#status')).to_have_text('Etapa salva.'); g = [x for x in steps() if x['title'].startswith('Gr\u00e1ficos')][0]; assert (g['anchor'], g['surface'], g['plannerAi']) == ('sim', 'chat', 'Claude Opus 5.5'), g
        # ---- v1.2.2: every step gets an AI, and one click fills the steps without one
        click('Sugest\u00f5es de IA do plano'); dlg = page.locator('dialog[open]'); expect(dlg.locator('tbody tr')).to_have_count(3)
        assert all(r.locator('td').nth(3).inner_text().strip() not in ('', '\u2014') for r in dlg.locator('tbody tr').all()), 'toda etapa tem uma IA sugerida'
        dlg.get_by_role('button', name=re.compile('^Usar as sugest\u00f5es em')).click(); expect(page.locator('#status')).to_contain_text('IA sugerida aplicada em')
        assert all(x['modelId'] for x in steps() if x['state'] != 'Conclu\u00edda'), [x['modelId'] for x in steps()]
        click('Sugest\u00f5es de IA do plano'); dlg = page.locator('dialog[open]'); expect(dlg.get_by_role('button', name=re.compile('^Usar as sugest'))).to_have_count(0)
        expect(dlg.locator('tbody tr').first).to_contain_text('a etapa j\u00e1 foi feita'); click('Fechar', dlg)
        # ---- v1.3: editable closing request, saved with the step; saving as "Não iniciado" asks first
        click('Executar', card('Ler extratos OFX')); form = page.locator('form[data-pl-run]')
        form.locator('[data-run-close] summary').click(); click('Editar pedido', form); form.locator('[name=closeText]').fill('FECHAR ETAPA, com a lista de arquivos.'); click('Concluir edi\u00e7\u00e3o', form)
        expect(form.locator('#run-close-note')).to_be_visible(); n0 = len(dialogs); click('Salvar', form)
        expect(page.locator('#status')).to_have_text('Etapa salva.'); assert any('N\u00e3o iniciado' in d for d in dialogs[n0:]), dialogs[n0:]
        assert [x for x in steps() if x['title'] == 'Ler extratos OFX'][0]['closeCustom'] == 'FECHAR ETAPA, com a lista de arquivos.'
        click('Executar', card('Ler extratos OFX')); form = page.locator('form[data-pl-run]'); assert form.locator('[name=closeText]').input_value() == 'FECHAR ETAPA, com a lista de arquivos.'
        click('Restaurar pedido autom\u00e1tico', form); assert 'RESUMO FINAL DA ETAPA 2' in form.locator('[name=closeText]').input_value()
        # copying the prompt starts the step (still only on screen until Salvar)
        click('Copiar prompt', form); assert form.locator('[name=state]').input_value() == 'Em andamento'
        click('Fechar', page.locator('.page-head'))
        # ---- v1.3: Reavaliação do plano: new step after what was done, before what was not started, with everything done so far
        n0 = len(dialogs); click('Reavalia\u00e7\u00e3o do plano'); form = page.locator('form[data-pl-run]'); expect(form).to_be_visible()
        assert any('reavalia\u00e7\u00e3o' in d for d in dialogs[n0:]), dialogs[n0:]
        rv = [x for x in steps() if x['title'].startswith('Reavaliar escopo')]; assert len(rv) == 1 and rv[0]['planStep'] == 'sim', [x['title'] for x in steps()]
        rid = rv[0]['id']; assert all(rid in x['deps'] for x in steps() if x['state'] == 'Pendente' and x['id'] != rid)
        pr = form.locator('[name=prompt]').input_value(); assert 'ESCOPO-FECHADO' in pr and 'Etapas ainda n\u00e3o iniciadas do plano atual' in pr and 'Gr\u00e1ficos do painel' in pr and 'N\u00e3o repita as etapas j\u00e1 feitas' in pr, pr[-1500:]
        form.locator('[name=result]').fill(f"""RESUMO FINAL DA ETAPA 2: {rv[0]['title']}

1. O que foi feito: reavaliado.

5. PLANO DO PROJETO
## Etapa 1: {rv[0]['title']}
- Objetivo: reavaliar
- Depende de: nenhuma etapa
## Etapa 2: Ler extratos OFX
- Objetivo: ler os extratos
- Depende de: etapa 1
## Etapa 3: Exportar CSV
- Objetivo: exportar
- Depende de: etapa 2

ARQUIVOS FINAIS
Nenhum arquivo gerado.""")
        click('Salvar', form); preview = page.locator('[data-pl-preview]'); expect(preview).to_contain_text('Etapas n\u00e3o iniciadas do plano anterior que saem')
        expect(preview).to_contain_text('Gr\u00e1ficos do painel'); click('Aplicar plano', preview); expect(page.locator('#status')).to_have_text('Proposta aplicada ao projeto.')
        s = steps(); assert [x['title'] for x in s] == [first['title'], rv[0]['title'], 'Ler extratos OFX', 'Exportar CSV'], [x['title'] for x in s]
        assert s[2]['modelId'] and s[2]['deps'] == [rid] and s[0]['result'].startswith('RESUMO FINAL'), s[2]
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors, errors
        print(f'OK {width}px: plano no resumo da etapa de escopo, compara\u00e7\u00e3o, aplicar, cota no acesso, onde roda, opini\u00e3o da IA planejadora e \u00e2ncora')
        ctx.close()
    browser.close()
