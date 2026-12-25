"""Acceptance for v0.10: choose the AI, prompt per step, register results, hand-off kit, export and data safety."""
import os, sys, json, zipfile
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200, 390, 320):
        ctx = browser.new_context(viewport={'width': width, 'height': 900}, accept_downloads=True)
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=sys.argv[1].rstrip('/'))
        page = ctx.new_page(); errors = []
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto(sys.argv[1]); page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        def nav(r): page.locator(f'#nav [data-page="{r}"]').click()
        def click(name, scope=page): scope.get_by_role('button', name=name, exact=True).click()
        def db(): return page.evaluate("import('./js/storage.js').then(m=>m.load())")
        def card(title): return page.locator('.step').filter(has=page.get_by_role('heading', name=title, exact=True))
        panel = page.locator('form[data-pl-run]')
        # project and plan (xadrez)
        click('Novo pedido'); page.locator('[name="text"]').fill('Criar uma p\u00e1gina para analisar partidas de xadrez em arquivo PGN com Stockfish.')
        click('Continuar'); click('Continuar'); page.locator('[name="name"]').fill('Xadrez PGN'); click('Criar projeto', page.locator('form.panel'))
        # one personal access
        nav('models'); click('Novo acesso'); f = page.locator('[data-form=model]')
        f.locator('[name=name]').fill('Claude Opus 5.5'); f.locator('[name=platform]').fill('Microsoft Copilot'); f.locator('[name=tools]').fill('Leitura de arquivos'); click('Cadastrar acesso', f)
        expect(f).to_have_count(0)
        nav('projects'); page.locator('[data-action="plan-project"]').click(); expect(page.locator('.step')).to_have_count(5)
        # 1. step 2 (PGN): choose the AI, register result and generated files
        click('Executar', card('Importar e interpretar o PGN'))
        expect(panel).to_be_visible(); assert 'Etapa 2 de 5' in panel.locator('h2').inner_text()
        panel.locator('[name=modelId]').select_option(label='Claude Opus 5.5 / Microsoft Copilot (Desconhecida)')
        panel.locator('[name=result]').fill('Foram lidas 3 partidas v\u00e1lidas.'); panel.locator('[name=outputFiles]').fill('partidas.json')
        click('Salvar', panel); expect(page.locator('#status')).to_have_text('Resultado salvo.')
        s2 = next(s for s in db()['projects'][0]['plan']['steps'] if s['title'].startswith('Importar'))
        assert s2['result'] == 'Foram lidas 3 partidas v\u00e1lidas.' and s2['outputFiles'] == 'partidas.json' and s2['modelId']
        expect(panel).to_be_visible()  # the panel stays open after saving
        # 2. step 4 (UI) in another branch: its result must not leak into the Stockfish prompt; "Salvar e concluir" closes the step
        click('Fechar', panel); click('Executar', card('Exibir os resultados na interface'))
        panel.locator('[name=result]').fill('RESULTADO-DE-OUTRA-ETAPA'); panel.locator('[name=outputFiles]').fill('tela.png')
        click('Salvar e marcar como conclu\u00edda', panel); expect(page.locator('#status')).to_have_text('Resultado salvo e etapa conclu\u00edda.')
        assert card('Exibir os resultados na interface').locator('select').input_value() == 'Conclu\u00edda'
        # 3. step 3 (Stockfish): prompt carries the PGN result and nothing from the UI step
        click('Fechar', panel); click('Executar', card('Analisar as partidas com Stockfish'))
        prompt = lambda: panel.locator('[name=prompt]').input_value()
        t = prompt()
        assert t.startswith('# Etapa 3 de 5: Analisar as partidas com Stockfish') and 'Foram lidas 3 partidas v\u00e1lidas.' in t and 'Arquivos desta etapa: partidas.json.' in t, t[:300]
        assert 'RESULTADO-DE-OUTRA-ETAPA' not in t and 'tela.png' not in t and 'Pedido original: Criar uma p\u00e1gina' in t
        expect(panel.locator('#run-warnings .tag')).to_have_count(0)
        # live prompt: the AI and the extra file appear without saving
        panel.locator('[name=modelId]').select_option(label='Claude Opus 5.5 / Microsoft Copilot (Desconhecida)')
        panel.locator('[name=inputFiles]').fill('stockfish.exe')
        t = prompt(); assert 'Voc\u00ea est\u00e1 sendo usado em: Claude Opus 5.5 / Microsoft Copilot.' in t and 'Ferramentas dispon\u00edveis para mim: Leitura de arquivos.' in t and 'partidas.json, stockfish.exe' in t, t[-600:]
        # 4. copy: the clipboard receives exactly what is in the box
        click('Copiar prompt', panel); expect(page.locator('#status')).to_have_text('Prompt copiado.')
        assert page.evaluate('navigator.clipboard.readText()') == prompt()
        # 5. kit: only the files listed for this step enter; unrelated and secret files do not
        panel.locator('[name=kitFiles]').set_input_files([
            {'name': 'partidas.json', 'mimeType': 'application/json', 'buffer': b'[{"id":1}]'},
            {'name': 'stockfish.exe', 'mimeType': 'application/octet-stream', 'buffer': bytes([0, 1, 2, 3])},
            {'name': 'tela.png', 'mimeType': 'image/png', 'buffer': b'PNG-DE-OUTRA-ETAPA'},
            {'name': '.env', 'mimeType': 'text/plain', 'buffer': b'SEGREDO=1'}])
        with page.expect_download() as d: click('Montar kit', panel)
        assert d.value.suggested_filename == 'etapa-3-analisar-as-partidas-com-stockfish.zip', d.value.suggested_filename
        z = zipfile.ZipFile(d.value.path()); names = sorted(z.namelist())
        assert names == ['PROMPT_etapa-3.md', 'partidas.json', 'stockfish.exe'], names
        assert z.read('PROMPT_etapa-3.md').decode('utf-8') == prompt() and z.read('stockfish.exe') == bytes([0, 1, 2, 3])
        msg = page.locator('#run-kit-status').inner_text(); assert 'tela.png' in msg and '.env' in msg and 'N\u00e3o' not in msg.split('Fora do kit')[0], msg
        # the opt-in checkbox brings the unlisted file back, never the secret one
        panel.locator('[name=kitUnlisted]').check()
        with page.expect_download() as d: click('Montar kit', panel)
        assert sorted(zipfile.ZipFile(d.value.path()).namelist()) == ['PROMPT_etapa-3.md', 'partidas.json', 'stockfish.exe', 'tela.png']
        panel.locator('[name=kitUnlisted]').uncheck()
        # DOCX with embedded files carries the manifest
        panel.locator('[name=kitMode]').select_option('embedded')
        with page.expect_download() as d: click('Montar kit', panel)
        assert d.value.suggested_filename.endswith('.docx'); zn = zipfile.ZipFile(d.value.path()).namelist()
        assert 'orquestrador_kit/partidas.json' in zn and 'orquestrador_kit/kit-manifest.json' in zn and not any('tela.png' in n or '.env' in n for n in zn)
        # no file chosen
        panel.locator('[name=kitFiles]').set_input_files([]); click('Montar kit', panel); expect(page.locator('#run-kit-status')).to_have_text('Escolha os arquivos do kit.')
        # 6. unsaved changes are protected
        panel.locator('[name=result]').fill('rascunho nao salvo')
        seen = []; page.once('dialog', lambda dlg: (seen.append(dlg.message), dlg.dismiss())); click('Fechar', panel)
        assert seen and 'n\u00e3o salvos' in seen[0]; expect(panel).to_be_visible(); expect(panel.locator('[name=result]')).to_have_value('rascunho nao salvo')
        seen.clear(); page.once('dialog', lambda dlg: (seen.append(dlg.message), dlg.dismiss())); nav('models'); assert seen and 'n\u00e3o salvos' in seen[0]; expect(panel).to_be_visible()
        page.once('dialog', lambda dlg: dlg.accept()); click('Fechar', panel); expect(panel).to_have_count(0)
        assert next(s for s in db()['projects'][0]['plan']['steps'] if s['title'].startswith('Analisar')).get('result') in ('', None)
        # 7. export of the plan
        with page.expect_download() as d: click('Exportar plano (.md)')
        md = open(d.value.path(), encoding='utf-8').read()
        assert d.value.suggested_filename == 'plano-xadrez-pgn.md' and md.startswith('# Plano: Xadrez PGN') and 'Foram lidas 3 partidas v\u00e1lidas.' in md and 'IA escolhida: Claude Opus 5.5 / Microsoft Copilot' in md
        assert md.index('## Etapa 1:') < md.index('## Etapa 5:') and 'recomend' not in md.lower()
        # 8. backup round trip keeps results, files and AI choices
        before = db(); nav('settings')
        with page.expect_download() as d: page.locator('[data-action="export"]').click()
        assert json.loads(open(d.value.path(), encoding='utf-8').read()) == before
        page.locator('#backup').set_input_files({'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(before).encode()})
        page.once('dialog', lambda dlg: dlg.accept()); page.locator('[data-action="import"]').click(); expect(page.locator('#status')).to_have_text('Dados atualizados.'); assert db() == before
        # 9. reload keeps everything; removing the access is reported, never silently dropped
        page.reload(); nav('projects'); page.get_by_role('button', name='Abrir planejamento').click()
        click('Executar', card('Importar e interpretar o PGN')); expect(panel.locator('[name=result]')).to_have_value('Foram lidas 3 partidas v\u00e1lidas.'); click('Fechar', panel)
        nav('models'); page.once('dialog', lambda dlg: dlg.accept()); page.locator('[data-action="delete-model"]').first.click(); expect(page.get_by_text('Nenhum acesso pessoal cadastrado.')).to_be_visible()
        nav('projects'); page.get_by_role('button', name='Abrir planejamento').click(); click('Executar', card('Importar e interpretar o PGN'))
        assert 'Acesso removido de Meus modelos' in panel.locator('[name=modelId]').inner_text()
        assert 'Acesso removido' not in prompt() and '## Ambiente' not in prompt() and 'Foram lidas' not in prompt()  # step 2 has no dependencies and no environment
        click('Fechar', panel); click('Executar', card('Analisar as partidas com Stockfish')); assert 'Foram lidas 3 partidas v\u00e1lidas.' in prompt()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors, errors
        print(f'OK {width}px: IA por etapa, prompt com depend\u00eancias diretas, c\u00f3pia, kit s\u00f3 com arquivos da etapa, DOCX, rascunho protegido, exporta\u00e7\u00e3o e backup')
        ctx.close()
    browser.close()
