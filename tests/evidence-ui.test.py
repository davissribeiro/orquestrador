"""Catalog evidence screens in Chromium: sources, measurements, comparison and no placeholder wording."""
import os, sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200,390,320):
        ctx=browser.new_context(viewport={'width':width,'height':840});page=ctx.new_page();errors=[]
        page.on('pageerror',lambda e:errors.append(str(e)));page.goto(sys.argv[1]);page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        page.locator('#nav [data-page=catalog]').click();expect(page.get_by_role('heading',name='Fontes auditadas')).to_be_visible()
        expect(page.get_by_text('A confirmar')).to_have_count(0)
        sources=page.locator('h3').filter(has_text='Artificial Analysis|Arena|LiveBench|SWE-bench|HELM')
        for name in ('Artificial Analysis','Arena','LiveBench','SWE-bench','HELM'):expect(page.get_by_role('heading',name=name,exact=True)).to_be_visible()
        expect(page.get_by_text('Nenhuma variante do catálogo com medição registrada')).to_have_count(2)
        helium=page.locator('[data-catalog]').filter(has=page.get_by_role('heading',name='Gemini Helium',exact=True))
        expect(helium.get_by_text('minimal, low, medium, high, xhigh')).to_be_visible()
        silent=page.locator('[data-catalog]').filter(has=page.get_by_role('heading',name='Mistral 5 Flash',exact=True))
        expect(silent.get_by_text('Sem medição registrada')).to_be_visible();expect(silent.get_by_text('Sem fonte primária registrada').first).to_be_visible()
        rows=page.locator('tr[data-bench]');total=rows.count();assert total==201,total
        page.locator('#bench-filter').select_option('webdev-arena');visible=rows.locator('visible=true').count();assert 0<visible<total
        for link in page.locator('tr[data-bench]:visible a').all()[:5]:assert link.get_attribute('href').startswith('https://')
        page.locator('#cmp-bench').select_option('artificial-analysis-intelligence-index-5-1');page.locator('#cmp-a').select_option('Claude Fable 5.2');page.locator('#cmp-b').select_option('Mistral 5 Flash')
        expect(page.locator('#cmp-result [data-status]')).to_have_attribute('data-status','lado-sem-medicao');expect(page.locator('#cmp-result')).to_contain_text('não indica desempenho baixo')
        page.locator('#cmp-b').select_option('Gemini 4 Neon');expect(page.locator('#cmp-result [data-status]')).to_have_attribute('data-status','esforco-diferente')
        page.locator('#cmp-b').select_option('GPT-6.3 Astra');expect(page.locator('#cmp-result [data-status]')).to_have_attribute('data-status','comparavel')
        before=page.evaluate("import('./js/storage.js').then(m=>m.load())")
        page.locator('[data-catalog]').first.get_by_role('button',name='Cadastrar acesso').click();expect(page.locator('[data-form=model] [name=name]')).not_to_have_value('')
        assert page.evaluate("import('./js/storage.js').then(m=>m.load())")==before
        ctx.set_offline(True);page.reload();page.locator('#nav [data-page=catalog]').click();expect(page.get_by_role('heading',name='Fontes auditadas')).to_be_visible()
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth') and not errors,errors
        print(f'OK {width}px: fontes, medições, comparação, ausência sem nota e persistência offline');ctx.close()
    browser.close()
