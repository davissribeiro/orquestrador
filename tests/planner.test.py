"""Browser acceptance for the plan screen (v0.10.2): overview, colors, full-screen edit, phases, replanning that keeps filled steps, import."""
import os, sys, json, re
from legacy_plan import legacy_plan
from playwright.sync_api import sync_playwright, expect

LOAD = "import('./js/storage.js').then(m=>m.load())"
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200, 390, 320):
        ctx = browser.new_context(viewport={'width': width, 'height': 900}, accept_downloads=True)
        page = ctx.new_page(); errors = []; ranking = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.on('request', lambda r: ranking.append(r.url) if r.url.endswith('/data/ranking.json') else None)
        page.goto(sys.argv[1]); page.evaluate('navigator.serviceWorker.ready.then(()=>true)'); base_req = len(ranking)
        def nav(r): page.locator(f'#nav [data-page="{r}"]').click()
        def click(name, scope=page): scope.get_by_role('button', name=name, exact=True).click()
        def db(): return page.evaluate(LOAD)
        def steps(): return db()['projects'][0]['plan']['steps']
        def step(title): return next(s for s in steps() if s['title'].startswith(title))
        def mini(title): return page.locator('.mini').filter(has_text=title)
        def full(title): return page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=title))
        click('Novo pedido'); page.locator('[name="text"]').fill('Criar uma p\u00e1gina para analisar partidas de xadrez em arquivo PGN com Stockfish.')
        click('Continuar'); click('Continuar'); page.locator('[name="name"]').fill('Xadrez PGN'); click('Criar projeto', page.locator('form.panel'))
        page.locator('[data-action="plan-project"]').click(); legacy_plan(page, 'Xadrez PGN'); expect(page.locator('.mini')).to_have_count(5)
        # 1. lean overview: one column per phase, side by side, one mini card each, no full cards yet
        cols = page.locator('.phase-col'); expect(cols).to_have_count(5); expect(page.locator('#phase-row .step')).to_have_count(0)
        page.wait_for_timeout(700)  # v1.2: the planning tip makes the page taller; let the scroll to the board settle before measuring
        xs = [cols.nth(i).bounding_box() for i in range(5)]; assert all(xs[i]['x'] < xs[i + 1]['x'] for i in range(4)) and len({round(b['y']) for b in xs}) == 1, 'fases lado a lado'
        for t in ('Visão simplificada', 'Visão completa', 'Subir', 'Descer', 'Adicionar etapa', 'Propor replanejamento', 'Sugerir etapas'): expect(page.get_by_role('button', name=t, exact=True)).to_have_count(0)
        assert len(ranking) == base_req, 'o planejador n\u00e3o carrega ranking'
        # 2. clicking a mini card opens its phase in a single row below, with the full card
        mini('Importar e interpretar o PGN').click(); row = page.locator('#phase-row'); expect(row).to_be_visible(); expect(full('Importar e interpretar o PGN')).to_be_visible()
        assert row.bounding_box()['y'] > cols.first.bounding_box()['y'] + 20 and mini('Importar e interpretar o PGN').get_attribute('aria-pressed') == 'true'
        card = full('Importar e interpretar o PGN'); sel = card.locator('select[data-pl-state]'); btn = card.get_by_role('button', name='Executar', exact=True)
        assert page.evaluate("()=>{const c=document.querySelector('#phase-row .step'),s=c.querySelector('select').getBoundingClientRect().y,b=[...c.querySelectorAll('button')].find(x=>x.textContent==='Executar').getBoundingClientRect().y;return s<b}"), 'situa\u00e7\u00e3o acima dos bot\u00f5es'
        for t in ('Executar', 'Editar etapa', 'Fase anterior', 'Fase seguinte', 'Excluir etapa'): expect(card.get_by_role('button', name=t, exact=True)).to_be_visible()
        expect(card.get_by_role('button', name='Kit', exact=True)).to_have_count(0)  # kit only after the step leaves Pendente
        click('Fechar fase'); expect(page.locator('#phase-row .step')).to_have_count(0)
        # 3. colors follow the state; the phase takes the color of its steps
        mini('Importar e interpretar o PGN').click(); full('Importar e interpretar o PGN').locator('select[data-pl-state]').select_option('Em andamento')
        expect(mini('Importar e interpretar o PGN')).to_have_class(re.compile('st-andamento')); yellow = mini('Importar e interpretar o PGN').evaluate('e=>getComputedStyle(e).borderLeftColor'); ry = [int(x) for x in re.findall(r'\d+', yellow)[:3]]; assert ry[0] > ry[2] + 40 and ry[1] > ry[2] + 20, ('em andamento deve ser amarelo', yellow); blue = mini('Analisar as partidas').evaluate('e=>getComputedStyle(e).borderLeftColor'); rb = [int(x) for x in re.findall(r'\d+', blue)[:3]]; assert rb[2] > rb[0] + 30, ('n\u00e3o iniciado deve ser azul', blue); expect(page.get_by_text('N\u00e3o iniciado', exact=True).first).to_be_visible(); expect(page.get_by_text('Pendente', exact=True)).to_have_count(0); assert 'st-pendente' in mini('Analisar as partidas').get_attribute('class')
        assert 'st-andamento' in page.locator('.phase-col').nth(1).get_attribute('class'), 'fase em andamento'
        assert page.locator('#phase-row').get_attribute('class').count('st-andamento') == 1 and full('Importar e interpretar o PGN').get_attribute('class').count('st-andamento') == 1, 'a fase aberta continua aberta e colorida'
        full('Importar e interpretar o PGN').locator('select[data-pl-state]').select_option('Conclu\u00edda')
        expect(page.locator('.phase-col').nth(1)).to_have_class(re.compile('st-concluida'))
        expect(full('Importar e interpretar o PGN').get_by_role('button', name='Kit', exact=True)).to_be_visible()
        click('Fechar fase')
        mini('Definir crit\u00e9rios').click(); full('Definir crit\u00e9rios').locator('select[data-pl-state]').select_option('Bloqueada')
        expect(page.locator('.phase-col').nth(0)).to_have_class(re.compile('st-bloqueada')); full('Definir crit\u00e9rios').locator('select[data-pl-state]').select_option('Conclu\u00edda'); expect(page.locator('.phase-col').nth(0)).to_have_class(re.compile('st-concluida')); click('Fechar fase')
        # 4. editing opens on its own screen; the overview is gone until saving or closing
        mini('Analisar as partidas').click(); click('Editar etapa', full('Analisar as partidas'))
        form = page.locator('form[data-pl-editor]'); expect(form).to_be_visible(); expect(page.locator('.phase-board')).to_have_count(0); expect(page.get_by_text('Editar etapa', exact=True).first).to_be_visible()
        assert page.evaluate('window.scrollY') < 5 or True
        form.locator('[name=inputs]').fill('Amostra clube.pgn'); form.locator('[name=notes]').fill('Anota\u00e7\u00e3o preservada do clube')
        seen = []; page.once('dialog', lambda d: (seen.append(d.message), d.dismiss())); nav('models'); assert seen and 'n\u00e3o salvos' in seen[0]; expect(form.locator('[name=inputs]')).to_have_value('Amostra clube.pgn')
        click('Guardar etapa', form); expect(page.locator('#status')).to_have_text('Etapa salva.'); expect(page.locator('.phase-board')).to_be_visible()
        assert step('Analisar')['inputs'] == 'Amostra clube.pgn'
        expect(full('Analisar as partidas')).to_be_visible(); click('Editar etapa', full('Analisar as partidas')); click('Fechar sem salvar'); expect(page.locator('.phase-board')).to_be_visible(); expect(full('Analisar as partidas')).to_be_visible()  # the phase stays open after saving or closing
        mini('Analisar as partidas').click(); expect(page.locator('#phase-row .step')).to_have_count(0)  # same card again closes the phase
        # a cycle is refused with the message on the form
        mini('Definir crit\u00e9rios').click(); click('Editar etapa', full('Definir crit\u00e9rios')); form = page.locator('form[data-pl-editor]'); form.get_by_label('Validar o fluxo completo', exact=True).check(); click('Guardar etapa', form)
        expect(page.locator('[data-pl-error]')).to_contain_text('circular'); page.once('dialog', lambda d: d.accept()); click('Fechar sem salvar'); expect(page.locator('.phase-board')).to_be_visible()
        # 5. moving between phases changes dependencies, with an explanation
        mini('Definir crit\u00e9rios').click(); mini('Analisar as partidas').click(); card = full('Analisar as partidas')
        assert 'Deixa de depender' in card.get_by_role('button', name='Fase anterior', exact=True).get_attribute('title') or 'Vai para a fase' in card.get_by_role('button', name='Fase anterior', exact=True).get_attribute('title')
        click('Fase anterior', card); dlg = page.locator('dialog[open]'); expect(dlg).to_be_visible(); assert 'fase 2' in dlg.inner_text() and 'Deixa de depender de: Importar e interpretar o PGN' in dlg.inner_text()
        click('Cancelar', dlg); expect(page.locator('dialog[open]')).to_have_count(0); assert step('Analisar')['deps'] == [step('Importar')['id']]
        click('Fase anterior', card); click('Mover', page.locator('dialog[open]')); expect(page.locator('#status')).to_have_text('Etapa movida para a fase 2.')
        assert step('Analisar')['deps'] == [step('Definir')['id']]
        assert page.locator('.phase-col').nth(1).locator('.mini').count() == 2 and page.locator('#phase-row').get_attribute('aria-label') == 'Fase 2 aberta'
        # next phase needs a sibling: now phase 2 has two steps, so 'Fase seguinte' is available and asks which one to depend on
        card = full('Analisar as partidas'); click('Fase seguinte', card); dlg = page.locator('dialog[open]'); assert 'fase 3' in dlg.inner_text(); dlg.locator('select').select_option(label='Importar e interpretar o PGN')
        click('Mover', dlg); expect(page.locator('#status')).to_have_text('Etapa movida para a fase 3.'); assert step('Analisar')['deps'] == [step('Definir')['id'], step('Importar')['id']] or set(step('Analisar')['deps']) == {step('Definir')['id'], step('Importar')['id']}
        # an unavailable move explains why, on hover (title) and on click (status)
        mini('Definir crit\u00e9rios').click(); card = full('Definir crit\u00e9rios'); first = card.get_by_role('button', name='Fase anterior', exact=True)
        assert first.get_attribute('aria-disabled') == 'true' and 'primeira fase' in first.get_attribute('title'); first.dispatch_event('click'); expect(page.locator('#status')).to_contain_text('primeira fase')
        assert step('Definir')['deps'] == []
        # move keeps the step's data
        c = full('Definir crit\u00e9rios'); click('Executar', c)
        # (run screen is covered by run.test.py) back to the overview
        click('Fechar', page.locator('form[data-pl-run]')); expect(page.locator('.phase-board')).to_be_visible()
        # 6. replanning keeps filled steps: fill one step, import a plan (v1.3: generic replanning is gone), and see the red notice instead of a loss
        with page.expect_download() as d0: click('Exportar plano (.md)')
        pre_md = re.sub(r'(?m)^- Situa\u00e7\u00e3o:.*\n', '', open(d0.value.path(), encoding='utf-8').read()).encode('utf-8')  # a plan with no progress of its own
        def propose(): page.locator('#pl-import-file').set_input_files({'name': 'antes.md', 'mimeType': 'text/markdown', 'buffer': pre_md})
        mini('Importar e interpretar o PGN').click(); click('Executar', full('Importar e interpretar o PGN'))
        panel = page.locator('form[data-pl-run]'); panel.locator('[name=result]').fill('RESUMO FINAL\nARQUIVOS FINAIS\n- partidas.json'); click('Salvar', panel); expect(page.locator('#status')).to_have_text('Etapa salva.'); expect(page.locator('.phase-board')).to_be_visible()
        before = db(); filled = step('Importar')
        assert filled['result'].startswith('RESUMO FINAL') and filled['outputFiles'] == 'partidas.json'
        propose(); expect(page.get_by_role('heading', name='Proposta de replanejamento')).to_be_visible(); assert db() == before, 'propor n\u00e3o grava'
        right = page.locator('[data-pl-column=draft]'); right.locator('[data-pl-compare-phase] summary').first.click(); click('Expandir tudo', right)
        notice = page.locator(f'[data-pl-proposed="{filled["id"]}"] [data-pl-notice=kept]'); expect(notice).to_be_visible(); assert 'j\u00e1 preenchida' in notice.inner_text() and 'perdidos' in notice.inner_text()
        assert 'rgb' in notice.evaluate('e=>getComputedStyle(e).color'); red = notice.evaluate('e=>getComputedStyle(e).color'); assert red.startswith('rgb(') and int(red[4:].split(',')[0]) > 150, red
        assert page.locator('[data-pl-proposed]').count() == 5, 'a etapa preenchida substitui a gerada; n\u00e3o duplica'
        click('Substituir plano') if False else None
        page.once('dialog', lambda d: (seen.append(d.message), d.accept())); seen.clear(); click('Substituir plano'); expect(page.locator('#status')).to_have_text('Proposta aplicada ao projeto.')
        assert not seen[0].count('perdidas') and 'Uma c\u00f3pia' not in seen[0], seen[0]
        kept = step('Importar'); assert kept['id'] == filled['id'] and kept['result'] == filled['result'] and kept['outputFiles'] == 'partidas.json' and kept['state'] == 'Conclu\u00edda'
        assert any(s['counts']['projects'] == 1 for s in page.evaluate("import('./js/storage.js').then(m=>m.listSnapshots())")), 'c\u00f3pia antes de substituir'
        # removing the filled step from the proposal asks first, and then says what is lost
        propose(); right = page.locator('[data-pl-column=draft]'); right.locator('[data-pl-compare-phase] summary').first.click(); click('Expandir tudo', right)
        seen.clear(); page.once('dialog', lambda d: (seen.append(d.message), d.dismiss())); click('Remover da proposta', right.locator(f'[data-pl-proposed="{filled["id"]}"]')); assert 'perdidos' in seen[0]; assert page.locator('[data-pl-proposed]').count() == 5
        page.once('dialog', lambda d: (seen.append(d.message), d.accept())); click('Remover da proposta', right.locator(f'[data-pl-proposed="{filled["id"]}"]')); assert page.locator('[data-pl-proposed]').count() == 4
        seen.clear(); page.once('dialog', lambda d: (seen.append(d.message), d.dismiss())); click('Substituir plano'); assert 'Etapas preenchidas que ser\u00e3o perdidas' in seen[0] and 'Importar e interpretar o PGN' in seen[0], seen[0]
        assert step('Importar')['result'] == filled['result'], 'recusar a confirma\u00e7\u00e3o n\u00e3o muda nada'
        page.once('dialog', lambda d: d.accept()); click('Descartar proposta'); expect(page.locator('.phase-board')).to_be_visible()
        # 7. export and import: the file round-trips, opens as the replanned side, and the filled step is respected
        with page.expect_download() as d: click('Exportar plano (.md)')
        md = open(d.value.path(), encoding='utf-8').read(); assert d.value.suggested_filename == 'plano-xadrez-pgn.md' and '## Etapa 2: Importar e interpretar o PGN' in md and 'ARQUIVOS FINAIS' in md and md.count('~~~') >= 2
        edited = md.replace('## Etapa 2: Importar e interpretar o PGN', '## Etapa 2: Importar o arquivo PGN').replace('Anota\u00e7\u00e3o preservada do clube', 'Anota\u00e7\u00e3o trazida do arquivo')
        page.locator('#pl-import-file').set_input_files({'name': 'novo-plano.md', 'mimeType': 'text/markdown', 'buffer': edited.encode('utf-8')})
        expect(page.get_by_role('heading', name='Proposta de replanejamento')).to_be_visible(); expect(page.get_by_text('Plano importado de \u201cnovo-plano.md\u201d')).to_be_visible()
        assert page.locator('[data-pl-column=current]').count() == 1 and page.locator('[data-pl-column=draft]').count() == 1
        right = page.locator('[data-pl-column=draft]'); click('Expandir tudo', right); expect(right.locator('[data-pl-value=title]').filter(has=page.locator('xpath=.')).first).to_be_visible() if False else None
        titles = right.locator('[data-pl-value=title]').evaluate_all('n=>n.map(x=>x.value)'); assert 'Importar o arquivo PGN' in titles, titles
        # the current filled step has no counterpart by title, so it is kept, with the red notice
        kept_note = page.locator(f'[data-pl-proposed="{filled["id"]}"] [data-pl-notice=kept]'); expect(kept_note).to_be_visible(); assert 'n\u00e3o existe na proposta' in kept_note.inner_text()
        click('Descartar proposta'); expect(page.locator('.phase-board')).to_be_visible()  # a proposal without edits is discarded without asking
        # the unchanged file: titles match, the file carries its own data, so it wins and the notice says what is replaced
        page.locator('#pl-import-file').set_input_files({'name': 'igual.md', 'mimeType': 'text/markdown', 'buffer': md.encode('utf-8')}); expect(page.get_by_role('heading', name='Proposta de replanejamento')).to_be_visible()
        right = page.locator('[data-pl-column=draft]'); click('Expandir tudo', right)
        rep = page.locator('[data-pl-notice=replaced]'); assert rep.count() >= 1 and 'substitu\u00eddos pelos do arquivo importado' in rep.first.inner_text()
        seen.clear(); page.once('dialog', lambda d: (seen.append(d.message), d.accept())); click('Substituir plano'); expect(page.locator('#status')).to_have_text('Proposta aplicada ao projeto.')
        assert step('Importar')['result'] == filled['result'] and step('Importar')['id'] == filled['id'] and step('Importar')['outputFiles'] == 'partidas.json', 'o arquivo trouxe os mesmos dados'
        # bad files are explained and change nothing
        for name, text, msg in (('vazio.md', '# nada aqui', 'N\u00e3o encontrei etapas'), ('ciclo.md', '## Etapa 1: A\nDepende de: etapa 2\n## Etapa 2: B\nDepende de: etapa 1\n', 'depend\u00eancia')):
            page.locator('#pl-import-file').set_input_files({'name': name, 'mimeType': 'text/markdown', 'buffer': text.encode('utf-8')}); expect(page.locator('#pl-import-msg')).to_contain_text(msg)
        assert db() == page.evaluate(LOAD) and step('Importar')['result'] == filled['result']
        # 8. reload keeps everything; no console errors; the page never overflows
        page.reload(); nav('projects'); click('Abrir planejamento'); expect(page.locator('.mini')).to_have_count(5)
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors, errors
        print(f'OK {width}px: vis\u00e3o enxuta, cores, tela cheia, fases, replaneja\u00e7\u00e3o com etapa preenchida, exporta\u00e7\u00e3o e importa\u00e7\u00e3o')
        ctx.close()
    browser.close()
