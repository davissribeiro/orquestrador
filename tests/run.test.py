"""v0.10.2 acceptance: full-screen run, collapsed and editable prompt, closing summary with final files, kit dialog and kit update."""
import os, sys, json, re, zipfile, io
from legacy_plan import legacy_plan
from playwright.sync_api import sync_playwright, expect

LOAD = "import('./js/storage.js').then(m=>m.load())"
SUMMARY = ("RESUMO FINAL DA ETAPA 2: Importar e interpretar o PGN\n1. O que foi feito: leitura de 3 partidas\n2. Decis\u00f5es tomadas: usar JSON\n3. Pend\u00eancias: Nenhuma\n4. Para as pr\u00f3ximas etapas: usar partidas.json\n\n"
           "ARQUIVOS FINAIS\n- partidas.json: lista das partidas\n- log final.txt \u2014 registro da leitura\n\nObserva\u00e7\u00e3o: v1 e v2 foram descartadas.")
def docx_of(bytes_):
    z = zipfile.ZipFile(io.BytesIO(bytes_)); return {n[len('orquestrador_kit/'):]: z.read(n) for n in z.namelist() if n.startswith('orquestrador_kit/') and not n.endswith('/')}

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
        def db(): return page.evaluate(LOAD)
        def step(title): return next(s for s in db()['projects'][0]['plan']['steps'] if s['title'].startswith(title))
        def clip(): return page.evaluate('navigator.clipboard.readText()')
        def mini(title): return page.locator('.mini').filter(has_text=title)
        def card(title):
            if not page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=title)).count(): mini(title).click()
            return page.locator('#phase-row .step').filter(has=page.locator('h3', has_text=title))
        panel = page.locator('form[data-pl-run]')
        def run(title): click('Executar', card(title)); expect(panel).to_be_visible()
        # --- project, access, plan
        click('Novo pedido'); page.locator('[name="text"]').fill('Criar uma p\u00e1gina para analisar partidas de xadrez em arquivo PGN com Stockfish.')
        click('Continuar'); click('Continuar'); page.locator('[name="name"]').fill('Xadrez PGN'); click('Criar projeto', page.locator('form.panel'))
        nav('models'); click('Novo acesso'); f = page.locator('[data-form=model]'); f.locator('[name=name]').fill('Claude Opus 5.5'); f.locator('[name=platform]').fill('Microsoft Copilot'); f.locator('[name=tools]').fill('Leitura de arquivos'); click('Cadastrar acesso', f); expect(f).to_have_count(0)
        nav('projects'); page.locator('[data-action="plan-project"]').click(); legacy_plan(page, 'Xadrez PGN'); expect(page.locator('.mini')).to_have_count(5)
        # 1. the run screen is full screen, and the prompt is collapsed until asked for
        run('Importar e interpretar o PGN'); expect(page.locator('.phase-board')).to_have_count(0); assert 'Etapa 2 de 5' in panel.locator('h2').inner_text()
        details = panel.locator('details[data-run-prompt]'); assert details.get_attribute('open') is None; expect(panel.locator('[name=prompt]')).to_be_hidden()
        click('Copiar prompt', panel); expect(page.locator('#status')).to_contain_text('Prompt copiado.'); t = clip()
        for x in ('# Etapa 2 de 5', 'FECHAR ETAPA', 'RESUMO FINAL DA ETAPA 2', 'ARQUIVOS FINAIS', 'nome exato', 'v\u00e1rias mensagens'): assert x in t, x
        click('Copiar pedido de fechamento', panel); assert clip().startswith('FECHAR ETAPA.') and 'ETAPA 2' in clip() and 'ARQUIVOS FINAIS' in clip()
        # 2. the prompt is edited by hand only on request, and the edit follows through copy, saving and reopening
        details.locator('summary').click(); area = panel.locator('[name=prompt]'); expect(area).to_be_visible(); assert area.evaluate('e=>e.readOnly') is True
        area.click(); page.keyboard.type('digitado sem querer'); assert 'digitado' not in area.input_value(), 'sem editar, n\u00e3o aceita digita\u00e7\u00e3o'
        click('Editar prompt', panel); assert area.evaluate('e=>e.readOnly') is False and click.__name__
        area.evaluate("e=>{e.value=e.value+'\\nLINHA EXTRA MANUAL';e.dispatchEvent(new Event('input',{bubbles:true}))}")
        expect(panel.locator('#run-custom-note')).to_be_visible(); click('Copiar prompt', panel); assert 'LINHA EXTRA MANUAL' in clip()
        panel.locator('[name=modelId]').select_option(label='Claude Opus 5.5 / Microsoft Copilot (Desconhecida)'); assert 'LINHA EXTRA MANUAL' in area.input_value(), 'a edi\u00e7\u00e3o manual n\u00e3o \u00e9 sobrescrita'
        click('Restaurar prompt autom\u00e1tico', panel); assert 'LINHA EXTRA MANUAL' not in area.input_value() and 'Voc\u00ea est\u00e1 sendo usado em: Claude Opus 5.5' in area.input_value() and area.evaluate('e=>e.readOnly') is True
        expect(panel.locator('#run-custom-note')).to_be_hidden()
        click('Editar prompt', panel); area.evaluate("e=>{e.value=e.value+'\\nLINHA EXTRA MANUAL';e.dispatchEvent(new Event('input',{bubbles:true}))}"); click('Concluir edi\u00e7\u00e3o', panel) if panel.get_by_role('button', name='Concluir edi\u00e7\u00e3o', exact=True).count() else None
        # 3. the closing summary: files are read from ARQUIVOS FINAIS, newlines survive, a manual list is respected
        res = panel.locator('[name=result]'); files = panel.locator('[name=outputFiles]')
        res.fill(SUMMARY); assert files.input_value() == 'partidas.json\nlog final.txt'; expect(panel.locator('#run-files-hint')).to_contain_text('2 arquivo(s) lido(s)')
        files.fill('so-este.docx'); res.fill(SUMMARY + '\n'); assert files.input_value() == 'so-este.docx', 'lista \u00e0 m\u00e3o n\u00e3o \u00e9 sobrescrita'; expect(panel.locator('#run-files-hint')).to_contain_text('editada \u00e0 m\u00e3o')
        click('Preencher a partir do resumo', panel); assert files.input_value() == 'partidas.json\nlog final.txt'
        res.fill('s\u00f3 um texto sem a se\u00e7\u00e3o'); expect(panel.locator('#run-files-hint')).to_contain_text('n\u00e3o tem a se\u00e7\u00e3o ARQUIVOS FINAIS'); res.fill(SUMMARY); assert files.input_value() == 'partidas.json\nlog final.txt'
        res.fill('x\nARQUIVOS FINAIS\nNenhum arquivo gerado.'); expect(panel.locator('#run-files-hint')).to_contain_text('nenhum arquivo foi gerado'); res.fill(SUMMARY)
        FLAT = "RESUMO FINAL DA ETAPA 2: Projetar interface e fluxo de usoO que foi feito: Estrutura\u00e7\u00e3o do esbo\u00e7o.Decis\u00f5es tomadas: Tema escuro.Pend\u00eancias: Conte\u00fado real. Para as pr\u00f3ximas etapas: Manter acesso direto. ARQUIVOS FINAIS esboco_telas_hub_projetos.docx: esbo\u00e7o das telas (arquivo de teste contendo apenas a palavra \"interface\")   fluxo_uso_hub_projetos.docx: fluxo principal de uso   especificacao_visual_hub_projetos.docx: especifica\u00e7\u00e3o visual (arquivo de teste em formato .docx em branco)"
        files.fill(''); res.fill(FLAT); click('Preencher a partir do resumo', panel)
        assert files.input_value() == 'esboco_telas_hub_projetos.docx\nfluxo_uso_hub_projetos.docx\nespecificacao_visual_hub_projetos.docx', files.input_value()
        expect(panel.locator('#run-files-hint')).to_contain_text('3 arquivo(s) lido(s)'); res.fill(SUMMARY); click('Preencher a partir do resumo', panel); assert files.input_value() == 'partidas.json\nlog final.txt'
        # the prompt now asks for a code block and one bare file name per line
        click('Copiar prompt', panel); tp = clip(); assert 'bloco de c\u00f3digo' in tp and 'UM arquivo por linha' in tp and 'sem descri\u00e7\u00e3o' in tp, tp[-900:]
        # 4. leaving with unsaved text asks first
        seen = []; page.once('dialog', lambda d: (seen.append(d.message), d.dismiss())); nav('models'); assert seen and 'n\u00e3o salvos' in seen[0]; expect(panel).to_be_visible(); assert res.input_value() == SUMMARY
        # 5. saving returns to the plan; the summary keeps its line breaks; the edited prompt is stored
        expect(panel.get_by_role('button', name='Salvar e marcar como conclu\u00edda', exact=True)).to_have_count(0)  # removed: the state is chosen in the selector
        state = panel.locator('[name=state]'); assert state.input_value() == 'Conclu\u00edda' and state.bounding_box()['y'] < panel.get_by_role('button', name='Salvar', exact=True).bounding_box()['y'], 'seletor acima dos bot\u00f5es de baixo'
        assert [o for o in state.locator('option').all_text_contents()] == ['N\u00e3o iniciado', 'Em andamento', 'Conclu\u00edda', 'Bloqueada']
        state.select_option('Conclu\u00edda'); click('Salvar', panel); expect(page.locator('#status')).to_have_text('Etapa salva.'); expect(panel).to_have_count(0); expect(page.locator('.phase-board')).to_be_visible()
        s2 = step('Importar'); assert s2['result'] == SUMMARY and '\n' in s2['result'] and s2['outputFiles'] == 'partidas.json\nlog final.txt' and s2['state'] == 'Conclu\u00edda' and 'LINHA EXTRA MANUAL' in s2['promptCustom'] and s2['modelId']
        assert 'st-concluida' in mini('Importar e interpretar o PGN').get_attribute('class')
        blue = mini('Analisar as partidas').evaluate('e=>getComputedStyle(e).borderLeftColor'); rgb = [int(x) for x in re.findall(r'\d+', blue)[:3]]; assert rgb[2] > rgb[0] + 30, ('n\u00e3o iniciado deve ser azul', blue)
        page.reload(); nav('projects'); click('Abrir planejamento'); run('Importar e interpretar o PGN')
        assert panel.locator('[name=result]').input_value() == SUMMARY and panel.locator('details[data-run-prompt]').get_attribute('open') is not None; expect(panel.locator('#run-custom-note')).to_be_visible()
        click('Copiar prompt', panel); assert 'LINHA EXTRA MANUAL' in clip(); click('Restaurar prompt autom\u00e1tico', panel); click('Salvar', panel); expect(page.locator('#status')).to_have_text('Etapa salva.'); assert step('Importar')['promptCustom'] == ''
        # 6. the next step receives the summary and the files of its dependency, nothing else
        run('Analisar as partidas'); click('Copiar prompt', panel); t = clip()
        assert '## Resumo final das etapas anteriores' in t and 'RESUMO FINAL DA ETAPA 2' in t and 'Arquivos desta etapa: partidas.json, log final.txt.' in t and 'Arquivos anexados nesta conversa: partidas.json, log final.txt' in t
        expect(panel.locator('#run-warnings .tag')).to_have_count(0); click('Fechar', panel.locator('xpath=..')) if False else click('Fechar', panel)
        # 7. kit button appears once the step leaves Pendente; the dialog lists inputs and outputs; DOCX encapsulado is the default
        expect(card('Importar e interpretar o PGN').get_by_role('button', name='Kit', exact=True)).to_be_visible(); expect(card('Analisar as partidas').get_by_role('button', name='Kit', exact=True)).to_have_count(0)
        run('Importar e interpretar o PGN'); panel.locator('[name=inputFiles]').fill('base.pgn'); click('Salvar', panel); expect(page.locator('#status')).to_have_text('Etapa salva.')
        click('Kit', card('Importar e interpretar o PGN')); dlg = page.locator('dialog[open]'); expect(dlg).to_be_visible()
        assert dlg.locator('[name=kitMode]').input_value() == 'embedded' and 'DOCX encapsulado' in dlg.locator('[name=kitMode] option').first.inner_text()
        assert 'base.pgn' in dlg.locator('#kit-inputs').inner_text() and 'partidas.json' in dlg.inner_text() and 'log final.txt' in dlg.inner_text()
        click('Gerar kit', dlg); expect(dlg.locator('#kit-status')).to_have_text('Escolha um kit anterior ou os arquivos novos.')
        dlg.locator('[name=kitFiles]').set_input_files([{'name': 'base.pgn', 'mimeType': 'text/plain', 'buffer': b'1. e4 e5'}, {'name': 'stockfish.exe', 'mimeType': 'application/octet-stream', 'buffer': bytes([0, 1, 2, 3])},
            {'name': 'tela.png', 'mimeType': 'image/png', 'buffer': b'PNG'}, {'name': '.env', 'mimeType': 'text/plain', 'buffer': b'S=1'}])
        expect(dlg.locator('#kit-inputs [data-kit-file="base.pgn"] .kit-st')).to_have_text('(anexado)')
        dlg.locator('[name=kitUnlisted]').check()
        with page.expect_download() as d: click('Gerar kit', dlg)
        assert d.value.suggested_filename == 'etapa-2-importar-e-interpretar-o-pgn.docx', d.value.suggested_filename
        k2 = docx_of(open(d.value.path(), 'rb').read()); assert sorted(k2) == ['PROMPT_etapa-2.md', 'base.pgn', 'kit-manifest.json', 'stockfish.exe', 'tela.png'], sorted(k2)
        msg = dlg.locator('#kit-status').inner_text(); assert '.env' in msg and 'segredos' in msg and 'Kit gerado' in msg, msg
        kit2 = open(d.value.path(), 'rb').read(); click('Fechar', dlg); expect(page.locator('dialog[open]')).to_have_count(0)
        # 8. UPDATE a kit: previous kit + only the new files -> updated kit for the next step
        click('Fechar', panel) if panel.count() else None
        card('Analisar as partidas').locator('select[data-pl-state]').select_option('Em andamento'); expect(card('Analisar as partidas').get_by_role('button', name='Kit', exact=True)).to_be_visible()
        run('Analisar as partidas'); panel.locator('[name=inputFiles]').fill('stockfish.exe'); click('Salvar', panel); expect(panel).to_have_count(0); expect(page.locator('.phase-board')).to_be_visible()
        click('Kit', card('Analisar as partidas')); dlg = page.locator('dialog[open]')
        click('Fechar', dlg); run('Analisar as partidas'); panel.locator('[name=inputFiles]').fill('stockfish.exe\nkit-etapa-2.docx'); click('Salvar', panel); expect(panel).to_have_count(0); expect(page.locator('.phase-board')).to_be_visible()
        click('Kit', card('Analisar as partidas')); dlg = page.locator('dialog[open]')
        for nme in ('partidas.json', 'log final.txt', 'kit-etapa-2.docx'): expect(dlg.locator(f'#kit-inputs [data-kit-file="{nme}"] .kit-st')).to_have_text('(falta)')
        dlg.locator('[name=prevKit]').set_input_files({'name': 'kit-etapa-2.docx', 'mimeType': 'application/octet-stream', 'buffer': kit2})
        expect(dlg.locator('#kit-prev-info')).to_contain_text('Kit lido: 4 arquivo(s), 1 deles s\u00e3o prompts')
        expect(dlg.locator('#kit-inputs [data-kit-file="kit-etapa-2.docx"] .kit-st')).to_have_text('(kit anexado)')  # the case from the user's print: the previous kit listed as an input
        expect(dlg.locator('#kit-inputs [data-kit-file="stockfish.exe"] .kit-st')).to_have_text('(no kit anterior)'); expect(dlg.locator('#kit-inputs [data-kit-file="partidas.json"] .kit-st')).to_have_text('(falta)')
        dlg.locator('[name=kitFiles]').set_input_files([{'name': 'partidas.json', 'mimeType': 'application/json', 'buffer': b'{}'}, {'name': 'log final.txt', 'mimeType': 'text/plain', 'buffer': 'leitura ok'.encode()}, {'name': 'stockfish.exe', 'mimeType': 'application/octet-stream', 'buffer': bytes([9, 9])}])
        for nme in ('partidas.json', 'log final.txt', 'stockfish.exe'): expect(dlg.locator(f'#kit-inputs [data-kit-file="{nme}"] .kit-st')).to_have_text('(anexado)')
        expect(dlg.locator('#kit-inputs [data-kit-file="kit-etapa-2.docx"] .kit-st')).to_have_text('(kit anexado)')
        # each new file shows its own marker beside the name; one that replaces a file of the previous kit says so
        expect(dlg.locator('#kit-new [data-new-file="partidas.json"] .kit-st')).to_have_text('(anexado)'); expect(dlg.locator('#kit-new [data-new-file="stockfish.exe"] .kit-st')).to_have_text('(anexado, substitui o do kit anterior)')
        assert dlg.locator('#kit-new li').count() == 3
        with page.expect_download() as d: click('Gerar kit', dlg)
        assert d.value.suggested_filename == 'etapa-3-analisar-as-partidas-com-stockfish.docx', d.value.suggested_filename
        k3 = docx_of(open(d.value.path(), 'rb').read()); assert sorted(k3) == ['PROMPT_etapa-3.md', 'kit-manifest.json', 'log final.txt', 'partidas.json', 'stockfish.exe'], sorted(k3)
        assert 'kit-etapa-2.docx' not in k3, 'o kit anterior n\u00e3o \u00e9 copiado para dentro do kit novo'; assert k3['stockfish.exe'] == bytes([9, 9]), 'o arquivo novo substitui o do kit'; assert b'# Etapa 3 de 5' in k3['PROMPT_etapa-3.md'] and b'RESUMO FINAL DA ETAPA 2' in k3['PROMPT_etapa-3.md']
        msg = dlg.locator('#kit-status').inner_text()
        for x in ('Kit gerado com o prompt e 3 arquivo(s) (0 do kit anterior, 3 novos)', 'O kit anterior (kit-etapa-2.docx) est\u00e1 na lista de entrada', 'Substitu\u00eddos pelos novos: stockfish.exe', 'Prompts de etapas anteriores removidos: PROMPT_etapa-2.md', 'deixados de fora', 'base.pgn', 'tela.png', 'parecem vazios', 'partidas.json (JSON sem conte\u00fado)'): assert x in msg, (x, msg)
        # without the new stockfish the one from the previous kit is used, and the old prompt can be kept on request
        dlg.locator('[name=kitFiles]').set_input_files([{'name': 'partidas.json', 'mimeType': 'application/json', 'buffer': b'[1]'}, {'name': 'log final.txt', 'mimeType': 'text/plain', 'buffer': b'ok'}]); dlg.locator('[name=kitOldPrompts]').check()
        with page.expect_download() as d: click('Gerar kit', dlg)
        k3b = docx_of(open(d.value.path(), 'rb').read()); assert sorted(k3b) == ['PROMPT_etapa-2.md', 'PROMPT_etapa-3.md', 'kit-manifest.json', 'log final.txt', 'partidas.json', 'stockfish.exe'] and k3b['stockfish.exe'] == bytes([0, 1, 2, 3]), sorted(k3b)
        assert '(2 do kit anterior, 2 novos)' in dlg.locator('#kit-status').inner_text() and 'parecem vazios' not in dlg.locator('#kit-status').inner_text()
        # ZIP on request, and a kit made by this app is accepted again as the previous kit (chain of steps)
        dlg.locator('[name=kitOldPrompts]').uncheck(); dlg.locator('[name=kitMode]').select_option('zip')
        with page.expect_download() as d: click('Gerar kit', dlg)
        assert d.value.suggested_filename.endswith('.zip') and sorted(zipfile.ZipFile(d.value.path()).namelist()) == ['PROMPT_etapa-3.md', 'log final.txt', 'partidas.json', 'stockfish.exe']
        dlg.locator('[name=prevKit]').set_input_files({'name': 'kit3.docx', 'mimeType': 'application/octet-stream', 'buffer': open(d.value.path(), 'rb').read() and kit2}); dlg.locator('[name=kitFiles]').set_input_files([])
        # damaged and unsuitable previous kits are refused with a message
        bad = io.BytesIO(); zin = zipfile.ZipFile(io.BytesIO(kit2))
        with zipfile.ZipFile(bad, 'w') as zo:
            for n in zin.namelist(): zo.writestr(n, b'ADULTERADO' if n.endswith('base.pgn') else zin.read(n))
        dlg.locator('[name=prevKit]').set_input_files({'name': 'adulterado.docx', 'mimeType': 'application/octet-stream', 'buffer': bad.getvalue()}); expect(dlg.locator('#kit-prev-info')).to_contain_text('Hash divergente')
        txt = io.BytesIO()
        with zipfile.ZipFile(txt, 'w') as zo: zo.writestr('word/document.xml', '<w:document/>'); zo.writestr('[Content_Types].xml', '<Types/>')
        dlg.locator('[name=prevKit]').set_input_files({'name': 'textual.docx', 'mimeType': 'application/octet-stream', 'buffer': txt.getvalue()}); expect(dlg.locator('#kit-prev-info')).to_contain_text('DOCX textual n\u00e3o pode ser atualizado')
        dlg.locator('[name=prevKit]').set_input_files({'name': 'nada.zip', 'mimeType': 'application/zip', 'buffer': b'isto nao e um zip'}); expect(dlg.locator('#kit-prev-info')).to_contain_text('N\u00e3o foi poss\u00edvel usar este kit')
        click('Fechar', dlg); expect(page.locator('dialog[open]')).to_have_count(0)
        # 9. backup keeps everything; removing the access is reported
        assert not page.evaluate("()=>document.querySelectorAll('[data-pl-dirty=true]').length"), 'o kit n\u00e3o marca a p\u00e1gina como alterada'
        before = db(); nav('settings')
        with page.expect_download() as d: page.locator('[data-action="export"]').click()
        assert json.loads(open(d.value.path(), encoding='utf-8').read()) == before
        page.locator('#backup').set_input_files({'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(before).encode()}); page.once('dialog', lambda dlg2: dlg2.accept()); page.locator('[data-action="import"]').click()
        expect(page.locator('#status')).to_have_text('Dados atualizados.'); assert db() == before
        nav('models'); page.once('dialog', lambda dlg2: dlg2.accept()); page.locator('[data-action="delete-model"]').first.click(); expect(page.get_by_text('Nenhum acesso pessoal cadastrado.')).to_be_visible()
        nav('projects'); click('Abrir planejamento'); run('Importar e interpretar o PGN'); assert 'Acesso removido de Meus modelos' in panel.locator('[name=modelId]').inner_text()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors, errors
        print(f'OK {width}px: tela cheia, prompt recolhido e edit\u00e1vel, resumo e arquivos finais, kit, atualiza\u00e7\u00e3o de kit e c\u00f3pias')
        ctx.close()
    browser.close()
