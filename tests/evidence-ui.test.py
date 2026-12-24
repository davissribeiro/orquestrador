"""Catalog evidence screens in Chromium: sources, measurements, comparison and no placeholder wording."""
import os, sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200,390,320):
        ctx=browser.new_context(viewport={'width':width,'height':840});page=ctx.new_page();errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)));page.goto(sys.argv[1]);page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        page.locator('#nav [data-page=catalog]').click()
        page.wait_for_selector('[data-catalog]');cards=page.locator('[data-catalog]');assert cards.count()==28
        # Compact by default: only name, company, platform, plan and the register button are visible.
        first=cards.first;expect(first.get_by_role('button',name='Cadastrar acesso')).to_be_visible();expect(first.locator('[data-cat-detail]')).to_be_hidden()
        expect(page.get_by_text('Raciocínio documentado').first).to_be_hidden()
        for title in ('Fontes auditadas','Medições registradas','Comparar duas variantes'):expect(page.locator('details.section-card').filter(has_text=title).first).not_to_have_attribute('open','')
        expect(page.get_by_text('A confirmar')).to_have_count(0)
        # Evidence filter: only categories that exist for models, with counts; it never empties the benchmark table.
        labels=page.locator('#catalog-filter option').all_text_contents();assert labels==['Todos (28)','Fonte primária (1)','Não verificado (27)'],labels
        page.locator('#catalog-filter').select_option('FATO-PRIM');assert cards.locator('visible=true').count()==1
        assert page.locator('tr[data-bench]:not([hidden])').count()==201
        page.locator('#catalog-filter').select_option('NÃO-VERIF');assert cards.locator('visible=true').count()==27
        page.locator('#catalog-filter').select_option('')
        # Per-card and global expansion.
        helium=cards.filter(has=page.get_by_role('heading',name='Gemini Helium',exact=True))
        helium.get_by_role('button',name='Ver detalhes').click();expect(helium.get_by_text('minimal, low, medium, high, xhigh')).to_be_visible()
        assert cards.locator('[data-cat-detail]:visible').count()==1
        helium.get_by_role('button',name='Recolher',exact=True).click();expect(helium.locator('[data-cat-detail]')).to_be_hidden()
        page.get_by_role('button',name='Expandir todos').click();assert cards.locator('[data-cat-detail]:visible').count()==28
        silent=cards.filter(has=page.get_by_role('heading',name='Mistral 5 Flash',exact=True))
        expect(silent.get_by_text('Sem medição registrada')).to_be_visible();expect(silent.get_by_text('Sem fonte primária registrada').first).to_be_visible()
        silent.get_by_role('button',name='Recolher',exact=True).click();expect(page.get_by_role('button',name='Expandir todos')).to_be_visible()
        page.get_by_role('button',name='Expandir todos').click();page.get_by_role('button',name='Recolher todos').click();assert cards.locator('[data-cat-detail]:visible').count()==0
        # Sections open on demand.
        src=page.locator('details[data-section=sources]');src.locator('summary').click()
        for name in ('Artificial Analysis','Arena','LiveBench','SWE-bench','HELM'):expect(src.get_by_role('heading',name=name,exact=True)).to_be_visible()
        expect(src.get_by_text('Sem medições de variantes do catálogo')).to_have_count(2)
        expect(src.get_by_text('Nenhuma variante do catálogo com medição registrada')).to_have_count(2)
        assert src.locator('article h3').all_text_contents()[-2:]==['SWE-bench','HELM'],src.locator('article h3').all_text_contents()
        mea=page.locator('details[data-section=measurements]');mea.locator('summary').click()
        rows=page.locator('tr[data-bench]');total=rows.count();assert total==201,total
        page.locator('#bench-filter').select_option('webdev-arena');visible=rows.locator('visible=true').count();assert 0<visible<total
        for link in page.locator('tr[data-bench]:visible a').all()[:5]:assert link.get_attribute('href').startswith('https://')
        page.locator('details[data-section=compare] summary').click()
        page.locator('#cmp-bench').select_option('artificial-analysis-intelligence-index-5-1');page.locator('#cmp-a').select_option('Claude Fable 5.2');page.locator('#cmp-b').select_option('Mistral 5 Flash')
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
