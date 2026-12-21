"""Testes de navegador (Playwright + Chromium). Uso:
  python tests/browser.test.py populate <url> <perfil>   # opcional: popula dados no app anterior (v0.4)
  python tests/browser.test.py verify   <url> <perfil>   # verifica a v0.5 sobre os mesmos dados
Defina CHROMIUM_PATH se o Playwright não localizar o navegador."""
import sys, os, glob, json, re
from playwright.sync_api import sync_playwright

mode, url, profile = sys.argv[1], sys.argv[2], sys.argv[3]
exe = os.environ.get('CHROMIUM_PATH') or (glob.glob('/opt/pw-browsers/chromium-*/chrome-linux64/chrome') or [None])[0]
results, failed = [], 0
STICKERS = 'Quero desenvolver um aplicativo Android para criar figurinhas de WhatsApp, remover fundos de imagens, editar vídeos e gerar pacotes de figurinhas animadas.'

def check(name, cond, extra=''):
    global failed
    if not cond: failed += 1
    results.append(('OK   ' if cond else 'FALHA ') + name + ((' -> ' + str(extra)) if (extra and not cond) else ''))

with sync_playwright() as p:
    ctx = p.chromium.launch_persistent_context(profile, executable_path=exe, headless=True, accept_downloads=True, viewport={'width': 1200, 'height': 900})
    page = ctx.pages[0] if ctx.pages else ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('dialog', lambda d: d.accept() if d.type in ('confirm',) else d.accept('Plataforma Teste'))
    page.goto(url); page.wait_for_selector('#nav button')
    nav = lambda name: page.click(f'#nav button:has-text("{name}")')

    if mode == 'populate':
        page.fill('textarea[name=text]', 'Escrever um relatório em Word sobre energia solar'); page.click('button:has-text("Registrar demanda")'); page.wait_for_timeout(300)
        nav('Projetos'); page.fill('input[name=name]', 'App de figurinhas'); page.fill('textarea[name=description]', STICKERS); page.click('button:has-text("Criar projeto")'); page.wait_for_timeout(300)
        page.fill('input[name=name]', 'Projeto vago'); page.fill('textarea[name=description]', 'Preciso melhorar meu projeto'); page.click('button:has-text("Criar projeto")'); page.wait_for_timeout(300)
        nav('Meus modelos'); page.fill('input[name=name]', 'Modelo Local'); page.fill('input[name=platform]', 'Plataforma X'); page.click('button:has-text("Cadastrar modelo")'); page.wait_for_timeout(300)
        n = page.evaluate("""() => new Promise(r => { const q = indexedDB.open('orquestrador-v01'); q.onsuccess = () => { const g = q.result.transaction('state').objectStore('state').get('main'); g.onsuccess = () => { const d = g.result; q.result.close(); r({demands: d.demands.length, projects: d.projects.length, models: d.models.length, plan: d.projects.some(x => x.plan)}) } } })""")
        check('v0.4: dados criados', n == {'demands': 1, 'projects': 2, 'models': 5, 'plan': False}, n)
    else:
        # Atualização de PWA: o service worker 0.4 serve a página até o 0.5 assumir; o teste força update() e recarrega.
        page.evaluate("navigator.serviceWorker.getRegistration().then(r => r.update())"); page.wait_for_timeout(2500); page.reload(); page.wait_for_selector('#nav button')
        check('versão 0.5 exibida', 'Versão 0.5' in page.inner_text('aside'))
        db = lambda: page.evaluate("""() => new Promise(r => { const q = indexedDB.open('orquestrador-v01'); q.onsuccess = () => { const g = q.result.transaction('state').objectStore('state').get('main'); g.onsuccess = () => { const d = g.result; q.result.close(); r(d) } } })""")
        d0 = db()
        check('dados da v0.4 preservados no IndexedDB', len(d0['demands']) == 1 and len(d0['projects']) == 2 and len(d0['models']) == 5 and d0['schema'] == 1, [len(d0['demands']), len(d0['projects']), len(d0['models'])])
        # --- demandas registradas: Analisar e Planejar ---
        txt = page.inner_text('#view')
        check('demanda registrada tem Analisar e Planejar', page.locator('article button:has-text("Analisar")').count() >= 1 and page.locator('article button:has-text("Planejar")').count() >= 1)
        # --- projetos: botões ---
        nav('Projetos')
        cards = page.locator('article.card')
        check('projetos têm botões Analisar e Planejar', page.locator('article button:has-text("Analisar")').count() == 2 and page.locator('article button:has-text("Planejar")').count() == 2)
        # Analisar do projeto sem nova digitação
        page.locator('article:has-text("App de figurinhas") button:has-text("Analisar")').click()
        page.wait_for_selector('#analysis-recommendation')
        body = page.inner_text('#analysis-result')
        check('classificação da demanda das figurinhas', all(k in body for k in ['Desenvolvimento mobile', 'Processamento de imagens', 'Processamento de vídeo', 'Integração com aplicativos']) and 'Projeto de múltiplas etapas' in body and 'Geral / não identificado' not in body.split('Por categoria')[0], body[:500])
        check('recomendação automática sem escolher categoria', 'Recomendação automática' in body and 'Por categoria identificada' in body)
        check('seletor de categoria só na análise detalhada', page.locator('#analysis-details #analysis-category').count() == 1 and page.locator('#analysis-result > #analysis-category').count() == 0)
        check('botão Planejar na análise', page.locator('#analysis-plan').count() == 1)
        # abas numeradas - categoria geral
        page.click('#analysis-details summary'); page.select_option('#analysis-category', 'general')
        heads = lambda: [h.strip() for h in page.locator('#rank-results article h2').all_inner_texts()]
        page.click('#rank-tabs button[data-scope=general]'); g = heads()
        check('Melhores modelos: empate em 4º, Opus antes de Helium', g[3:6] == ['4. Claude Opus 5.5', '4. Gemini 4 Carbon', '4. Gemini Helium'] and g[6].startswith('7.'), g)
        page.click('#rank-tabs button[data-scope=personal]'); pr = heads()
        check('Meus modelos numerados; Opus antes de Helium; empate preservado; sem benchmark ao final e sem número', pr == ['1. Claude Opus', '1. Gemini Helium', '3. GPT-6.2', '4. Claude Sonnet', 'Modelo Local'], pr)
        t = page.inner_text('#rank-results'); check('Meus modelos mostra posição no catálogo e posição geral', 'Posição no meu catálogo: 1º (empate' in t and 'Posição geral: 4º (empate entre 3)' in t, t[:600])
        page.click('#rank-tabs button[data-scope=now]'); nw = heads()
        check('Disponíveis agora (filtro preservado): somente disponíveis, numerados', nw == ['1. Gemini Helium', '2. GPT-6.2'], nw)
        t = page.inner_text('#rank-results'); check('Disponíveis mostra as três posições', 'Posição entre disponíveis: 1º' in t and 'Posição no meu catálogo: 1º' in t and 'Posição geral: 4º' in t, t[:500])
        # categoria individual opcional
        page.select_option('#analysis-category', 'frontend'); page.click('#rank-tabs button[data-scope=general]'); f = heads()
        check('comparação individual por categoria continua disponível', f[0].startswith('1. GPT-6.3 Astra') and len(f) == 8, f)
        # --- demanda ambígua ---
        nav('Analisar'); page.fill('#analysis-text', 'Preciso melhorar meu projeto'); page.click('#analyze-now'); page.wait_for_selector('#analysis-clarify')
        check('demanda ambígua pede esclarecimentos, sem recomendação', page.locator('#analysis-recommendation').count() == 0 and 'Preciso de mais informações' in page.inner_text('#analysis-result'))
        page.fill('#analysis-extra', 'É um site em HTML e CSS; preciso corrigir o layout no celular.'); page.click('#analysis-refine'); page.wait_for_selector('#analysis-recommendation')
        check('reanálise com informações adicionais gera recomendação', 'Frontend' in page.inner_text('#analysis-result'))
        # --- projeto vago no planejador ---
        nav('Projetos'); page.locator('article:has-text("Projeto vago") button:has-text("Planejar")').click(); page.wait_for_selector('#planner-clarify')
        check('planejador pede esclarecimentos para projeto vago', page.locator('.step').count() == 0)
        page.fill('[data-extra]', 'Quero criar um site em HTML e CSS com banco de dados para controlar o estoque.'); page.click('[data-pl=clarify]'); page.wait_for_selector('.step')
        check('após complemento, planejamento é criado e salvo no projeto', page.locator('.step').count() >= 6 and any(x.get('plan') for x in db()['projects'] if x['name'] == 'Projeto vago'))
        nav('Projetos')
        # --- planejar app figurinhas ---
        page.locator('article:has-text("App de figurinhas") button:has-text("Planejar")').click(); page.wait_for_selector('.step')
        n = page.locator('.step').count(); body = page.inner_text('#view')
        check('plano gerado automaticamente com fases, dependências e paralelismo', n >= 9 and 'Fase 1' in body and 'Atividades que podem ocorrer em paralelo' in body and 'Depende de:' in body and 'Pode ocorrer em paralelo com:' in body, n)
        check('cada etapa tem modelo, justificativa e alternativas', page.locator('.rec').count() == n and body.count('Modelo recomendado') == n and 'Alternativas conforme disponibilidade e cota' in body)
        check('etapa sem benchmark não inventa nota', 'Não há benchmark comparável registrado' in body)
        saved = [x for x in db()['projects'] if x['name'] == 'App de figurinhas'][0]['plan']
        check('plano salvo dentro do projeto no IndexedDB', len(saved['steps']) == n and saved['snapshot'] is not None)
        # edição manual
        first_card = page.locator('.step').first
        page.locator('.step').nth(2).locator('[data-pl=edit]').click(); page.wait_for_selector('[data-editor]')
        page.fill('[data-editor] [data-f=title]', 'Etapa editada pelo usuário'); page.fill('[data-editor] [data-f=notes]', 'nota de teste'); page.select_option('[data-editor] [data-f=modelId]', label='GPT-6.2 / Microsoft Copilot / Disponível'); page.click('[data-pl=save-edit]'); page.wait_for_timeout(400)
        check('edição manual salva (título, nota, modelo escolhido)', 'Etapa editada pelo usuário' in page.inner_text('#view') and 'escolha manual' in page.inner_text('#view'))
        # ciclo rejeitado: a primeira etapa não pode depender da etapa editada (que depende dela, direta ou indiretamente)
        page.locator('.step').first.locator('[data-pl=edit]').click()
        page.locator('[data-editor]').last.locator('label:has-text("Etapa editada pelo usuário") input').check()
        page.locator('[data-editor]').last.locator('[data-pl=save-edit]').click(); page.wait_for_timeout(300)
        check('dependência circular é rejeitada', 'circular' in page.inner_text('#status'), page.inner_text('#status'))
        page.reload(); page.wait_for_selector('#nav button'); nav('Projetos'); page.locator('article:has-text("App de figurinhas") button:has-text("Planejar")').click(); page.wait_for_selector('.step')
        # estado e adicionar etapa
        page.locator('.step').first.locator('select[data-pl-state]').select_option('Em andamento'); page.wait_for_timeout(300)
        check('situação da etapa atualizada', page.locator('.step').first.locator('.tag', has_text='Em andamento').count() == 1)
        page.click('[data-pl=add]'); page.wait_for_selector('[data-editor]'); page.fill('[data-editor] [data-f=title]', 'Etapa manual extra'); page.click('[data-pl=save-edit]'); page.wait_for_timeout(300)
        check('etapa manual adicionada', page.locator('.step', has_text='Etapa manual extra').count() == 1 and page.locator('.step').count() == n + 1)
        page.locator('.step:has-text("Etapa manual extra") [data-pl=delete]').click(); page.wait_for_timeout(300)
        check('etapa excluída', page.locator('.step').count() == n)
        # reordenar
        grp = page.locator('section:has(h2:text-is("Fase 5"))')
        before = grp.locator('.step h2').all_inner_texts()
        grp.locator('.step').nth(1).locator('[data-pl=up]').click(); page.wait_for_timeout(300)
        after = page.locator('section:has(h2:text-is("Fase 5"))').locator('.step h2').all_inner_texts()
        strip = lambda l: [re.sub(r'^\d+\. ', '', x) for x in l]
        check('reordenação na mesma fase', strip(after)[0] == strip(before)[1] and strip(after)[1] == strip(before)[0], (before, after))
        # persistência após recarga
        page.reload(); page.wait_for_selector('#nav button'); nav('Projetos'); page.locator('article:has-text("App de figurinhas") button:has-text("Planejar")').click(); page.wait_for_selector('.step')
        check('planejamento persiste após recarregar', page.locator('.step h2', has_text='Etapa editada pelo usuário').count() == 1)
        # editar projeto preserva plano
        nav('Projetos'); page.locator('article:has-text("App de figurinhas") button:has-text("Editar")').click(); page.fill('input[name=name]', 'App de figurinhas v2'); page.click('button:has-text("Salvar alterações")'); page.wait_for_timeout(300)
        check('editar projeto não apaga o planejamento', any(x.get('plan') for x in db()['projects'] if x['name'] == 'App de figurinhas v2'))
        # replanejamento por indisponibilidade
        nav('Meus modelos'); sel = page.locator('select[data-availability]'); 
        card = page.locator('article:has-text("Gemini Helium")'); card.locator('select[data-availability]').select_option('Cota esgotada'); page.wait_for_timeout(300)
        nav('Projetos'); page.locator('article:has-text("App de figurinhas v2") button:has-text("Planejar")').click(); page.wait_for_selector('#planner-banner')
        b = page.inner_text('#planner-banner'); check('aviso de mudança de disponibilidade com motivo', 'Cota esgotada' in b and 'Aplicar replanejamento' in b, b[:300])
        page.click('#planner-banner [data-pl=replan]'); page.wait_for_timeout(400)
        check('replanejamento aplicado e registrado', page.locator('#planner-banner').count() == 0 and 'Último replanejamento' in page.inner_text('#planner-summary'))
        body = page.inner_text('#view'); check('modelo indisponível não é mais recomendado', not re.search(r'Modelo recomendado\s*\n\s*Gemini Helium', body))
        # simulação
        page.locator('details summary:has-text("Simular")').click(); page.locator('[data-pl-off]').first.check(); page.wait_for_timeout(300)
        check('simulação de indisponibilidade salva', any(x['plan']['overrides']['unavailable'] for x in db()['projects'] if x['name'] == 'App de figurinhas v2'))
        # restaurar disponibilidade
        nav('Meus modelos'); page.locator('article:has-text("Gemini Helium")').locator('select[data-availability]').select_option('Disponível'); page.wait_for_timeout(300)
        # Analisar a partir do planejador
        nav('Projetos'); page.locator('article:has-text("App de figurinhas v2") button:has-text("Planejar")').click(); page.wait_for_selector('.step')
        page.click('[data-pl=analyze]'); page.wait_for_selector('#analysis-recommendation'); check('Analisar a partir do planejador reaproveita o texto do projeto', 'Desenvolvimento mobile' in page.inner_text('#analysis-result'))
        # Planejar a partir de demanda registrada
        nav('Início'); page.locator('article:has-text("relatório em Word") button:has-text("Planejar")').click(); page.wait_for_selector('.step')
        check('Planejar demanda registrada cria projeto com planejamento', len(db()['demands']) == 0 and any(x.get('plan') and 'energia solar' in x['description'] for x in db()['projects']))
        # backup com plano: exportar e reimportar
        nav('Configurações')
        with page.expect_download() as dl: page.click('button:has-text("Exportar JSON")')
        path = dl.value.path(); text = open(path, encoding='utf-8').read(); bk = json.loads(text)
        check('backup inclui planejamentos', sum(1 for x in bk['projects'] if x.get('plan')) >= 3)
        page.fill('#backup-text', text); page.click('button:has-text("Importar texto")'); page.wait_for_timeout(500)
        check('backup com planos importa sem erro', 'inválido' not in page.inner_text('#status'))
        bad = json.loads(text); bad['projects'][0]['plan'] = {'schema': 1, 'steps': [{'id': 'a', 'title': 'x', 'category': 'general', 'state': 'Pendente', 'deps': ['zzz']}]}
        page.fill('#backup-text', json.dumps(bad)); page.click('button:has-text("Importar texto")'); page.wait_for_timeout(300)
        check('backup com plano inválido é rejeitado', 'inválido' in page.inner_text('#status'))
        old = json.loads(text)
        for x in old['projects']: x.pop('plan', None)
        page.fill('#backup-text', json.dumps(old)); page.click('button:has-text("Importar texto")'); page.wait_for_timeout(500)
        check('backup no formato v0.4 (sem plano) continua importável', 'inválido' not in page.inner_text('#status') and all(not x.get('plan') for x in db()['projects']))
        # ferramentas (regressão): carregar o kit v0.4 original e gerar ZIP
        kit = os.environ.get('KIT_V04')
        nav('Ferramentas')
        if kit and os.path.exists(kit):
            page.set_input_files('#kit-files', kit); page.wait_for_function("document.querySelector('#kit-status').textContent.includes('arquivos carregados')", timeout=15000)
            check('Ferramentas: kit DOCX v0.4 extraído com hashes conferidos (28 arquivos)', '28 arquivos carregados' in page.inner_text('#kit-status'), page.inner_text('#kit-status'))
            page.select_option('#kit-mode', 'zip')
            with page.expect_download() as dl2: page.click('#kit-download')
            check('Ferramentas: ZIP gerado', os.path.getsize(dl2.value.path()) > 1000)
        # tema, offline e PWA
        page.click('#theme'); page.wait_for_timeout(200); check('alternar tema', page.evaluate("document.documentElement.dataset.theme") in ('dark', 'light'))
        page.evaluate("navigator.serviceWorker.ready.then(()=>1)"); page.wait_for_timeout(800)
        keys = page.evaluate("caches.keys()"); check('cache do service worker 0.5', keys == ['orquestrador-0.5'], keys)
        files = page.evaluate("caches.open('orquestrador-0.5').then(c=>c.keys()).then(k=>k.map(r=>new URL(r.url).pathname))")
        check('cache inclui novos módulos', all(f in files for f in ['/js/planner.js', '/js/planner-ui.js', '/js/ranking.js']), files)
        ctx.set_offline(True); page.reload(); page.wait_for_selector('#nav button'); nav('Projetos'); page.locator('article:has-text("App de figurinhas v2") button:has-text("Planejar")').click() if False else None
        check('funciona offline após cache', page.locator('#nav button').count() == 7)
        page.locator('article button:has-text("Planejar")').first.click(); page.wait_for_selector('.step', timeout=5000); check('planejador funciona offline', page.locator('.step').count() > 0)
        ctx.set_offline(False)
        # responsivo
        page.set_viewport_size({'width': 360, 'height': 800}); page.wait_for_timeout(200)
        sw = page.evaluate("document.documentElement.scrollWidth"); check('sem rolagem horizontal em 360 px', sw <= 361, sw)
        check('sem erros de console/JS', not errors, errors[:5])
    ctx.close()
print('\n'.join(results)); print(f'\n{len(results)-failed}/{len(results)} verificações aprovadas')
sys.exit(1 if failed else 0)
