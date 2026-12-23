"""Browser acceptance for personal accesses and local persistence."""
import os, sys
from playwright.sync_api import sync_playwright, expect

with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    for width in (1200,390,320):
        context=browser.new_context(viewport={'width':width,'height':840})
        page=context.new_page(); errors=[]; page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(sys.argv[1]); page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
        def nav(key):page.locator(f'#nav [data-page={key}]').click()
        def click(label,scope=page):scope.get_by_role('button',name=label,exact=True).click()
        def state():return page.evaluate("import('./js/storage.js').then(m=>m.load())")
        nav('models'); expect(page.get_by_text('Nenhum acesso pessoal cadastrado.')).to_be_visible()
        shortcut=page.locator('.page-head').get_by_role('button',name='Escolher no Catálogo geral')
        expect(shortcut).to_be_visible();shortcut.click(); card=page.locator('[data-catalog]').first
        variant=card.locator('h2').inner_text();click('Cadastrar acesso',card)
        form=page.locator('[data-form=model]'); expect(form.locator('[name=name]')).to_have_value(variant)
        assert not state()['models']
        def fill(name,value):form.locator(f'[name={name}]').fill(value)
        def select(name,value):form.locator(f'[name={name}]').select_option(value)
        fill('platform','Ambiente de teste');fill('plan','Plano A');fill('tools','Leitura de arquivos');select('availability','Disponível');assert not form.locator('[name=accessLabel]').evaluate('(el)=>el.required');fill('accessLabel','Trabalho')
        click('Cadastrar acesso',form);expect(form).to_have_count(0)
        expect(shortcut).to_be_visible();shortcut.click();click('Cadastrar outro acesso',card)
        fill('platform','Ambiente de teste');fill('plan','Plano B');fill('tools','Pesquisa');select('availability','Cota esgotada')
        expect(form.locator('[name=accessLabel]')).to_have_attribute('required','')
        click('Cadastrar acesso',form);assert len(state()['models'])==1
        fill('accessLabel','  TRABALHO  ');click('Cadastrar acesso',form)
        expect(page.locator('#status')).to_contain_text('apelido já é usado');assert len(state()['models'])==1
        fill('accessLabel','Pessoal');click('Cadastrar acesso',form);expect(form).to_have_count(0)
        click('Novo acesso');fill('platform','Ambiente automático');click('Cadastrar acesso',form)
        expect(page.locator('#status')).to_contain_text('Informe o modelo');select('accessMode','Automático');click('Cadastrar acesso',form);expect(form).to_have_count(0)
        expect(page.get_by_role('heading',name='Variante não informada')).to_be_visible()
        models=state()['models'];assert len(models)==3 and models[0]['name']==variant==models[1]['name']
        assert models[0]['plan']=='Plano A' and models[1]['plan']=='Plano B' and models[0]['tools']!=models[1]['tools']
        assert models[0]['availability']!=models[1]['availability'] and models[1]['accessLabel']=='Pessoal' and models[2]['name']=='' and models[2]['accessMode']=='Automático'
        context.set_offline(True);page.reload();nav('models');expect(page.get_by_role('heading',name='Variante não informada')).to_be_visible()
        assert state()['models']==models and not errors,errors
        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
        print('OK',width,'px: catálogo separado, dois acessos, Automático sem variante e persistência offline')
        context.close()
    browser.close()
