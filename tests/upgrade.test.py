"""Verify v0.10.2 to v0.10.3 on the same origin and reopen offline."""
import http.server
import os
from pathlib import Path
import sys
import threading
from playwright.sync_api import sync_playwright, expect

roots=[str(Path(sys.argv[1]).resolve()),str(Path(sys.argv[2]).resolve())]
class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs): super().__init__(*args,directory=roots[0],**kwargs)
    def log_message(self,*args): pass
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        super().end_headers()
with http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler) as server, sync_playwright() as p:
    threading.Thread(target=server.serve_forever,daemon=True).start()
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    ctx=browser.new_context(); page=ctx.new_page()
    page.goto(f'http://127.0.0.1:{server.server_port}/')
    def nav(route): page.locator(f'#nav [data-page="{route}"]').click()
    nav('home');page.get_by_role('button',name='Novo pedido',exact=True).click()
    page.locator('[name="text"]').fill('Criar um aplicativo Android para editar vídeos e gerar pacotes de figurinhas animadas.')
    for _ in range(2):page.get_by_role('button',name='Continuar',exact=True).click()
    page.locator('[name="name"]').fill('Projeto antigo')
    page.locator('[data-form="project"] button.primary').click()
    expect(page.locator('#status')).to_have_text('Registro salvo.')
    page.locator('[data-action="plan-project"]').click();expect(page.locator('.mini').first).to_be_visible()
    def read():
        return page.evaluate('''() => new Promise(resolve=>{let r=indexedDB.open('orquestrador-v01');r.onsuccess=()=>{let q=r.result.transaction('state').objectStore('state').get('main');q.onsuccess=()=>{resolve(q.result);r.result.close()};};})''')
    nav('models');page.get_by_role('button',name='Novo acesso',exact=True).click()
    f=page.locator('[data-form=model]');f.locator('[name=name]').fill('Variante anterior');f.locator('[name=platform]').fill('Plataforma anterior');f.locator('button.primary').click()
    expect(f).to_have_count(0)
    before=read();assert before['models'] and before['projects'][0]['plan']['steps']
    page.evaluate('navigator.serviceWorker.ready.then(()=>true)')
    roots.pop(0)
    page.evaluate('navigator.serviceWorker.getRegistration().then(r=>r.update()).then(()=>true)')
    page.wait_for_function("caches.keys().then(x=>x.includes('orquestrador-0.10.3')&&!x.includes('orquestrador-0.10.2'))")
    page.reload(); expect(page.locator('aside')).to_contain_text('Versão 0.10.3')
    assert read()==before
    nav('projects');page.locator('[data-action="plan-project"]').click();expect(page.locator('.mini').first).to_be_visible()
    assert read()==before
    ctx.set_offline(True); page.reload();nav('home')
    page.get_by_role('button',name='Novo pedido').click()
    page.locator('[name="text"]').fill('Consolidar esta planilha e devolver um xlsx.')
    page.get_by_role('button',name='Continuar').click()
    expect(page.locator('#intake-hint')).to_contain_text('Demanda pontual')
    assert read()==before
    print('OK: atualização real da v0.10.2, banco e plano intactos, nova entrada funciona offline')
    browser.close()
    server.shutdown()
