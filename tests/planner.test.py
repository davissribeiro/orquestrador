"""Browser acceptance for the v0.7 planner and data preservation."""
import os, sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200,390,320):
        ctx=browser.new_context(viewport={'width':width,'height':840})
        page=ctx.new_page();errors=[];metrics=[]
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('request',lambda r:metrics.append(r.url) if r.url.endswith('/data/ranking.json') else None)
        page.goto(sys.argv[1]);page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        baseline=len(metrics)  # Ignore only the service worker pre-cache on installation.
        def nav(route):page.locator(f'#nav [data-page="{route}"]').click()
        def click(name,parent=page):parent.get_by_role('button',name=name,exact=True).click()
        def db():
            return page.evaluate('''() => new Promise(resolve=>{const r=indexedDB.open('orquestrador-v01');r.onsuccess=()=>{const d=r.result,t=d.transaction('state'),q=t.objectStore('state').get('main');q.onsuccess=()=>resolve(q.result);t.oncomplete=()=>d.close()}})''')
        click('Novo pedido');page.locator('[name="text"]').fill('Criar uma página para analisar partidas de xadrez em arquivo PGN com Stockfish.')
        click('Continuar');click('Continuar');page.locator('[name="name"]').fill('Xadrez PGN');click('Criar projeto',page.locator('form.panel'))
        page.locator('[data-action="plan-project"]').click()
        cards=page.locator('.step');expect(cards).to_have_count(5)
        for title in ('Importar e interpretar o PGN','Analisar as partidas com Stockfish','Exibir os resultados na interface'):
            expect(page.get_by_role('heading',name=title)).to_be_visible()
        assert len(metrics)==baseline
        expect(page.get_by_text('Modelo recomendado',exact=True)).to_have_count(0)
        pgn=cards.filter(has=page.get_by_role('heading',name='Importar e interpretar o PGN',exact=True))
        expect(pgn.locator('[data-pl-detail]')).to_be_hidden()
        for action in ('Editar etapa','Subir','Descer','Excluir etapa'):
            expect(pgn.get_by_role('button',name=action,exact=True)).to_be_visible()
        click('Visão completa',pgn);expect(pgn.locator('[data-pl-detail]')).to_be_visible()
        for action in ('Editar etapa','Subir','Descer','Excluir etapa'):
            expect(pgn.get_by_role('button',name=action,exact=True)).to_be_visible()
        click('Visão completa em todos');assert cards.locator('[data-pl-detail]:visible').count()==5
        click('Visão simplificada em todos');assert cards.locator('[data-pl-detail]:visible').count()==0
        grid=page.locator('.plan-phase-grid').first
        assert abs(grid.bounding_box()['width']-cards.first.bounding_box()['width'])<3
        click('Visão completa',pgn)
        click('Editar etapa',pgn);form=page.locator('[data-pl-editor]');form.locator('[name=inputs]').fill('Amostra clube.pgn')
        form.locator('[name=notes]').fill('Anotação preservada do clube')
        form.locator('[name=deliverable]').fill('JSON com partidas e lances na ordem original')
        # The last stage depends transitively on PGN: adding it here introduces a cycle.
        form.get_by_label('Validar o fluxo completo',exact=True).check();click('Guardar etapa',form)
        expect(page.locator('[data-pl-error]')).to_contain_text('circular');assert 'Amostra' not in db()['projects'][0]['plan']['steps'][1]['inputs']
        form.get_by_label('Validar o fluxo completo',exact=True).uncheck();click('Guardar etapa',form)
        expect(page.get_by_text('Amostra clube.pgn',exact=True)).to_be_visible()
        click('Adicionar etapa');form.get_by_label('Título').fill('Conferir autorização da amostra');form.locator('[name=description]').fill('Anotar origem');click('Guardar etapa',form)
        item=cards.filter(has_text='Conferir autorização da amostra');expect(item).to_be_visible();click('Visão completa',item);click('Subir',item)
        expect(cards.first.get_by_role('heading')).to_have_text('Conferir autorização da amostra')
        first=grid.locator('.step').nth(0).bounding_box(); second=grid.locator('.step').nth(1).bounding_box()
        if width==1200:
            assert abs(first['width']-second['width'])<3 and abs(first['y']-second['y'])<3
        else:
            assert abs(first['x']-second['x'])<3 and second['y']>first['y']
        pgn.locator('select').select_option('Concluída');expect(page.locator('#status')).to_have_text('Situação atualizada.')
        expect(pgn.locator('select')).to_have_value('Concluída')
        snapshot=db()['projects'][0]['plan'];assert any(s['state']=='Concluída' for s in snapshot['steps'])
        click('Propor replanejamento');expect(page.get_by_role('heading',name='Proposta de replanejamento')).to_be_visible();assert db()['projects'][0]['plan']==snapshot
        left=page.locator('[data-pl-column=current]');right=page.locator('[data-pl-column=draft]')
        opened='[data-pl-compare-phase][open]'
        expect(page.locator(opened)).to_have_count(0)
        expect(right.locator('summary li').first).to_be_visible()
        click('Expandir tudo',left);assert left.locator(opened).count()>1;expect(right.locator(opened)).to_have_count(0)
        click('Recolher tudo',left);expect(left.locator(opened)).to_have_count(0)
        right.locator('[data-pl-compare-phase] summary').first.click();expect(right.locator(opened)).to_have_count(1)
        current=page.locator('[data-pl-current]').filter(has_text='Anotação preservada do clube')
        draft=page.locator('[data-pl-proposed]').first
        expect(current.locator('[data-pl-text=notes]')).to_have_class('plan-removed')
        draft.locator('[data-pl-note-source]').select_option(label='Importar e interpretar o PGN');click('Adicionar anotação à proposta',draft)
        expect(current.locator('[data-pl-text=notes]')).not_to_have_class('plan-removed')
        draft.locator('[data-pl-value=title]').fill('Preparar dados do clube')
        expect(draft.locator('[data-pl-field=title]')).to_have_class('plan-added')
        click('Expandir tudo',right);assert right.locator(opened).count()>1
        click('Recolher tudo',right);expect(right.locator(opened)).to_have_count(0)
        expect(right.locator('summary li').first).to_have_text('Preparar dados do clube')
        right.locator('[data-pl-compare-phase] summary').first.click()
        expect(draft.locator('[data-pl-value=notes]')).to_have_value('Anotação preservada do clube')
        assert db()['projects'][0]['plan']==snapshot
        page.once('dialog',lambda d:d.dismiss());nav('models');expect(draft.locator('[data-pl-value=title]')).to_have_value('Preparar dados do clube')
        page.once('dialog',lambda d:d.dismiss());click('Substituir plano');assert db()['projects'][0]['plan']==snapshot
        page.once('dialog',lambda d:d.accept());click('Descartar proposta');expect(pgn.get_by_text('Amostra clube.pgn',exact=True)).to_be_visible()
        click('Editar etapa',pgn);form.locator('[name=inputs]').fill('Rascunho não salvo')
        page.once('dialog',lambda d:d.dismiss());nav('models');expect(form.locator('[name=inputs]')).to_have_value('Rascunho não salvo')
        page.once('dialog',lambda d:d.accept());click('Cancelar edição');page.reload();nav('projects');click('Abrir planejamento')
        click('Visão completa',pgn);expect(pgn.get_by_text('Amostra clube.pgn',exact=True)).to_be_visible();assert db()['projects'][0]['plan']==snapshot
        click('Propor replanejamento');right.locator('[data-pl-compare-phase] summary').first.click();draft.locator('[data-pl-value=notes]').fill('Anotação preservada do clube');page.once('dialog',lambda d:d.accept());click('Substituir plano')
        expect(cards).to_have_count(5);assert db()['projects'][0]['plan']!=snapshot
        assert any(s.get('notes')=='Anotação preservada do clube' for s in db()['projects'][0]['plan']['steps'])
        assert not errors,errors
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        print(f'OK {width}px: PGN, edição, ciclo, ordem, descarte, substituição confirmada, persistência')
        ctx.close()
    browser.close()
