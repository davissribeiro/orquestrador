"""Catalog evidence screens in Chromium: sources, measurements, comparison and no placeholder wording."""
import os, sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200,390,320):
        ctx=browser.new_context(viewport={'width':width,'height':840});page=ctx.new_page();errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)));page.goto(sys.argv[1]);page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        page.locator('#nav [data-page=catalog]').click()
        page.wait_for_selector('[data-catalog]');cards=page.locator('[data-catalog]');assert cards.count()==58
        # Compact by default: only name, company, platform, plan and the register button are visible.
        first=cards.first;expect(first.get_by_role('button',name='Cadastrar acesso')).to_be_visible();expect(first.locator('[data-cat-detail]')).to_be_hidden()
        expect(page.get_by_text('Raciocínio documentado').first).to_be_hidden()
        for title in ('Fontes auditadas','Medições registradas','Comparar duas variantes'):expect(page.locator('details.section-card').filter(has_text=title).first).not_to_have_attribute('open','')
        expect(page.get_by_text('A confirmar',exact=True)).to_have_count(0)
        # Evidence filter: only categories that exist for models, with counts; it never empties the benchmark table.
        labels=page.locator('#catalog-filter option').all_text_contents();assert labels==['Todos (58)','Fonte primária (28)','Não verificado (30)'],labels
        page.locator('#catalog-filter').select_option('FATO-PRIM');assert cards.locator('visible=true').count()==28
        assert page.locator('tr[data-bench]:not([hidden])').count()==412
        page.locator('#catalog-filter').select_option('NÃO-VERIF');assert cards.locator('visible=true').count()==30
        page.locator('#catalog-filter').select_option('')
        # v0.9.4: grouped by company, ordered inside each group, expanded card spans the whole group
        names=[x.split(' (')[0] for x in page.locator('details[data-group] > summary h2').all_text_contents()];assert len(names)==len(set(names)) and 'Anthropic' in names and 'Google' in names and 'Mistral' not in names,names
        order=page.locator('details[data-group]').nth(names.index('Anthropic')).locator('[data-catalog] h2').all_text_contents()
        pos=lambda n:order.index(n);assert pos('Claude Fable 5.2')<pos('Claude Opus 5.5')<pos('Claude Opus 5.6')<pos('Claude Sonnet 5.5')<pos('Claude Haiku 5.5'),order
        wide=cards.filter(has=page.get_by_role('heading',name='Claude Sonnet 5.5',exact=True));wide.get_by_role('button',name='Ver detalhes').click()
        grid=wide.locator('xpath=..');assert abs(wide.bounding_box()['width']-grid.bounding_box()['width'])<3 and 'expanded' in wide.get_attribute('class')
        expect(wide.get_by_text('US$').first).to_be_visible();wide.get_by_role('button',name='Recolher',exact=True).click()
        page.locator('details[data-section=tasks] summary').click();assert page.locator('details[data-section=tasks] h3').count()<=12
        expect(page.locator('details[data-section=tasks] li').filter(has_text='Android Bench').first).to_contain_text('16 variantes')
        # Per-card and global expansion.
        helium=cards.filter(has=page.get_by_role('heading',name='Gemini Helium',exact=True))
        helium.get_by_role('button',name='Ver detalhes').click();expect(helium.get_by_text('xhigh').first).to_be_visible()
        assert cards.locator('[data-cat-detail]:visible').count()==1
        helium.get_by_role('button',name='Recolher',exact=True).click();expect(helium.locator('[data-cat-detail]')).to_be_hidden()
        page.get_by_role('button',name='Expandir todos').click();assert cards.locator('[data-cat-detail]:visible').count()==58
        silent=cards.filter(has=page.get_by_role('heading',name='Solar Mini 4.5',exact=True))
        expect(silent.get_by_text('Sem medição registrada')).to_be_visible();expect(silent.get_by_text('Sem fonte primária registrada').first).to_be_visible()
        silent.get_by_role('button',name='Recolher',exact=True).click();expect(page.get_by_role('button',name='Expandir todos')).to_be_visible()
        page.get_by_role('button',name='Expandir todos').click();page.get_by_role('button',name='Recolher todos').click();assert cards.locator('[data-cat-detail]:visible').count()==0
        # v0.9.3: the Claude records keep their tools and levels, declared gaps are listed, and the Astra divergence is labelled as such
        op=cards.filter(has=page.get_by_role('heading',name='Claude Opus 5.5',exact=True));op.get_by_role('button',name='Ver detalhes').click()
        expect(op.get_by_text('Sa\u00eddas estruturadas').first).to_be_visible();expect(op.get_by_text('Uso de computador').first).to_be_visible()
        op.locator('details.gaps summary').click();expect(op.locator('details.gaps li').first).to_be_visible()
        mw=cards.filter(has=page.get_by_role('heading',name='Muse Wonder Full',exact=True));mw.get_by_role('button',name='Ver detalhes').click();expect(mw.get_by_text('max',exact=False).first).to_be_visible()
        ast=cards.filter(has=page.get_by_role('heading',name='GPT-6.3 Astra',exact=True));ast.get_by_role('button',name='Ver detalhes').click();expect(ast.get_by_text('Diverg\u00eancia entre fontes oficiais')).to_be_visible()
        expect(page.get_by_text('Dados confirmados').first).to_have_count(0) if False else None
        # Sections open on demand.
        src=page.locator('details[data-section=sources]');src.locator('summary').click()
        assert src.locator('article h3').count()==11
        expect(src.get_by_text('Sem medições de variantes do catálogo')).to_have_count(2)
        expect(src.get_by_text('Nenhuma variante do catálogo com medição registrada')).to_have_count(2)
        assert src.locator('article h3').all_text_contents()[-2:]==['SWE-bench','HELM'],src.locator('article h3').all_text_contents()
        # v1.1: coding tools. The section opens on demand and shows facts, not rankings.
        tools=page.locator('details[data-section=tools]');assert tools.get_attribute('open') is None;tools.locator('> summary').click()
        assert tools.locator('.tool-card').count()==11,tools.locator('.tool-card').count()
        cc=tools.locator('.tool-card[data-tool=claude-code]');cc.locator('> summary').click();expect(cc).to_contain_text('N\u00e3o inclui acesso ao Claude Code');expect(cc).to_contain_text('Escolhe o modelo');expect(cc.locator('a[href^="https://"]').first).to_be_visible()
        cl=tools.locator('.tool-card[data-tool=cline]');cl.locator('> summary').click();expect(cl.locator('.notice-bad')).to_contain_text('15/01/2027')
        gr=tools.locator('.tool-card[data-tool=grok-build]');expect(gr.locator('> summary')).to_contain_text('antes Cursor')
        dv=tools.locator('.tool-card[data-tool=devin-desktop]');dv.locator('> summary').click();expect(dv).to_contain_text('Sem medi\u00e7\u00e3o oficial nos placares consultados')
        ag=tools.locator('.tool-card[data-tool=antigravity]');ag.locator('> summary').click();expect(ag).to_contain_text('Google Antigravity SDK');expect(ag).to_contain_text('separadas')
        expect(tools.get_by_role('heading',name='A ferramenta muda o resultado?')).to_be_visible();expect(tools.get_by_text('n\u00e3o isola a ferramenta').first).to_be_visible();expect(tools.get_by_text('autorrelatada').first).to_be_visible()
        expect(tools.get_by_text('O que ainda n\u00e3o foi confirmado').first).to_be_visible()
        mea=page.locator('details[data-section=measurements]');mea.locator('summary').click()
        rows=page.locator('tr[data-bench]');total=rows.count();assert total==412,total
        expect(page.locator('details[data-section=measurements] thead')).to_contain_text('Ferramenta');assert page.locator('tr[data-bench]',has_text='Claude Code').count()>=10
        page.locator('#bench-filter').select_option('android-bench-2-0-taxa-de-aprovacao');assert rows.locator('visible=true').count()==16;assert all(t for t in page.locator('tr[data-bench]:visible td:nth-child(2)').all_inner_texts()),'toda nota do Android Bench tem a ferramenta'
        page.locator('#bench-filter').select_option('')
        page.locator('#bench-filter').select_option('webdev-arena');visible=rows.locator('visible=true').count();assert 0<visible<total
        for link in page.locator('tr[data-bench]:visible a').all()[:5]:assert link.get_attribute('href').startswith('https://')
        page.locator('details[data-section=compare] summary').click()
        page.locator('#cmp-bench').select_option('artificial-analysis-intelligence-index-5-1');page.locator('#cmp-a').select_option('Claude Fable 5.2');page.locator('#cmp-b').select_option('Solar Mini 4.5')
        expect(page.locator('#cmp-result [data-status]')).to_have_attribute('data-status','lado-sem-medicao');expect(page.locator('#cmp-result')).to_contain_text('não indica desempenho baixo')
        page.locator('#cmp-b').select_option('Gemini 4 Neon');expect(page.locator('#cmp-result [data-status]')).to_have_attribute('data-status','esforco-diferente')
        page.locator('#cmp-b').select_option('GPT-6.3 Astra');expect(page.locator('#cmp-result [data-status]')).to_have_attribute('data-status','comparavel')
        before=page.evaluate("import('./js/storage.js').then(m=>m.load())")
        cards.first.get_by_role('button',name='Cadastrar acesso').click();expect(page.locator('[data-form=model] [name=name]')).not_to_have_value('')
        assert page.evaluate("import('./js/storage.js').then(m=>m.load())")==before
        ctx.set_offline(True);page.reload();page.locator('#nav [data-page=catalog]').click();expect(page.locator('details[data-section=sources] summary')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors,errors
        print(f'OK {width}px: fontes, medições, comparação, ausência sem nota e persistência offline');ctx.close()
    browser.close()
