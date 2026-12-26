"""v0.10.1 data safety: a stale or old-version window must never overwrite newer data, and every destructive change keeps a copy."""
import os, sys, json
from playwright.sync_api import sync_playwright, expect

URL = sys.argv[1]
T1 = 'Consolidar esta planilha e devolver um arquivo .xlsx.'
T2 = 'Revisar gramaticalmente um documento word de 20 paginas e devolver ele revisado.'
PRJ = 'Criar um aplicativo para organizar os projetos do time e mostrar os links de cada um.'
LOAD = "import('./js/storage.js').then(m=>m.load())"
SNAPS = "import('./js/storage.js').then(m=>m.listSnapshots())"

def nav(pg, r): pg.locator(f'#nav [data-page="{r}"]').click()
def add_demand(pg, text):
    nav(pg, 'home'); pg.get_by_role('button', name='Novo pedido', exact=True).click(); pg.locator('[name=text]').fill(text)
    for _ in range(2): pg.get_by_role('button', name='Continuar', exact=True).click()
    expect(pg.locator('#status')).to_have_text('Demanda cadastrada.')
def add_project(pg, name):
    nav(pg, 'home'); pg.get_by_role('button', name='Novo pedido', exact=True).click(); pg.locator('[name=text]').fill(PRJ)
    for _ in range(2): pg.get_by_role('button', name='Continuar', exact=True).click()
    pg.locator('[name=name]').fill(name); pg.locator('form.panel').get_by_role('button', name='Criar projeto', exact=True).click()
    expect(pg.locator('#status')).to_have_text('Registro salvo.')
projects = lambda pg: [x['name'] for x in (pg.evaluate(LOAD) or {}).get('projects', [])]
demands = lambda pg: [x['text'] for x in (pg.evaluate(LOAD) or {}).get('demands', [])]
def page(ctx):
    pg = ctx.new_page(); pg.on('pageerror', lambda e: ERR.append(str(e))); pg.goto(URL); pg.wait_for_selector('#nav button'); return pg
ERR = []

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH'))
    # ---- A. a second window shows what the first saved, without a reload, and keeps working
    ctx = b.new_context(); old = page(ctx); new = page(ctx)
    nav(old, 'settings'); add_project(new, 'Hub Projetos')
    nav(old, 'projects'); expect(old.get_by_role('heading', name='Hub Projetos')).to_be_visible()
    old.locator('#theme').click(); old.wait_for_timeout(400); assert projects(new) == ['Hub Projetos'] and not old.locator('#stale-bar').count()
    ctx.close()
    # ---- B. a window that cannot refresh (tools page) is stopped instead of overwriting
    ctx = b.new_context(); old = page(ctx); new = page(ctx)
    nav(old, 'tools'); add_project(new, 'Hub Projetos'); theme_before = (new.evaluate(LOAD))['theme']
    old.locator('#theme').click(); expect(old.locator('#stale-bar')).to_be_visible()
    assert projects(new) == ['Hub Projetos'] and new.evaluate(LOAD)['theme'] == theme_before, 'a janela antiga sobrescreveu'
    assert 'Nada foi gravado' in old.locator('#stale-bar').inner_text()
    with old.expect_download() as d: old.get_by_role('button', name='Baixar o que est\u00e1 nesta janela').click()
    mine = json.loads(open(d.value.path(), encoding='utf-8').read()); assert mine['projects'] == [], 'o download deve trazer o que a janela tinha'
    old.get_by_role('button', name='Recarregar com os dados salvos').click(); old.wait_for_selector('#nav button')
    nav(old, 'projects'); expect(old.get_by_role('heading', name='Hub Projetos')).to_be_visible()
    old.locator('#theme').click(); old.wait_for_timeout(400); assert not old.locator('#stale-bar').count() and projects(new) == ['Hub Projetos']
    ctx.close()
    # ---- C. an old-version window (no revision check) overwrote the storage: the new window must notice
    ctx = b.new_context(); w = page(ctx); other = page(ctx)
    add_demand(w, T1)
    other.evaluate("""() => new Promise(res => { const r = indexedDB.open('orquestrador-v01'); r.onsuccess = () => { const t = r.result.transaction('state','readwrite'), s = t.objectStore('state'); const g = s.get('main'); g.onsuccess = () => { const d = g.result; d.demands = []; d.projects = [{id:'xadrez',name:'Projeto antigo',description:'x',state:'Planejado'}]; s.put(d,'main'); }; t.oncomplete = () => { r.result.close(); res(); }; }; })""")
    nav(w, 'tools'); w.locator('#theme').click(); expect(w.locator('#stale-bar')).to_be_visible()
    assert projects(other) == ['Projeto antigo'] and demands(other) == [], 'a janela nova sobrescreveu o que o c\u00f3digo antigo gravou'
    ctx.close()
    # ---- D. a half-typed form blocks the automatic refresh; the later save is refused, not merged
    ctx = b.new_context(); old = page(ctx); new = page(ctx)
    nav(old, 'home'); old.get_by_role('button', name='Novo pedido', exact=True).click(); old.locator('[name=text]').fill(T1)
    add_project(new, 'Hub Projetos'); old.wait_for_timeout(500); assert old.locator('[name=text]').input_value() == T1, 'a janela apagou o que o usu\u00e1rio digitava'
    for _ in range(2): old.get_by_role('button', name='Continuar', exact=True).click()
    expect(old.locator('#stale-bar')).to_be_visible(); assert projects(new) == ['Hub Projetos'] and demands(new) == []
    ctx.close()
    # ---- E. copies: deleting, clearing and importing keep what was there, and restoring is reversible
    ctx = b.new_context(); w = page(ctx); w.on('dialog', lambda d: d.accept())
    add_demand(w, T1); add_demand(w, T2); add_project(w, 'Hub Projetos')
    nav(w, 'demands'); w.locator('article', has_text='Revisar gramaticalmente').locator('[data-action=delete-demand]').click(); w.wait_for_timeout(400)
    assert len(demands(w)) == 1
    snaps = w.evaluate(SNAPS); assert snaps and snaps[0]['reason'] == 'before-change' and snaps[0]['counts'] == {'demands': 2, 'projects': 1, 'models': snaps[0]['counts']['models'], 'experiences': 0}, snaps
    nav(w, 'settings'); expect(w.locator('.snap-list li').first).to_contain_text('2 demanda(s), 1 projeto(s)')
    w.locator('.snap-list li').first.get_by_role('button', name='Restaurar').click(); expect(w.locator('#status')).to_have_text('C\u00f3pia restaurada.')
    assert len(demands(w)) == 2 and projects(w) == ['Hub Projetos']
    assert any(s['counts']['demands'] == 1 for s in w.evaluate(SNAPS)), 'restaurar deve guardar o estado anterior'
    w.get_by_role('button', name='Limpar cadastros').click(); w.wait_for_timeout(400); assert demands(w) == [] and projects(w) == []
    nav(w, 'settings'); w.locator('.snap-list li').first.get_by_role('button', name='Restaurar').click(); expect(w.locator('#status')).to_have_text('C\u00f3pia restaurada.')
    assert len(demands(w)) == 2 and projects(w) == ['Hub Projetos']
    with w.expect_download() as d: w.locator('.snap-list li').first.get_by_role('button', name='Baixar JSON').click()
    assert 'demands' in json.loads(open(d.value.path(), encoding='utf-8').read())
    # import replaces everything but keeps a copy
    keep = w.evaluate(LOAD); empty = {**keep, 'demands': [], 'projects': []}
    w.locator('#backup').set_input_files({'name': 'b.json', 'mimeType': 'application/json', 'buffer': json.dumps(empty).encode()}); w.locator('[data-action=import]').click()
    expect(w.locator('#status')).to_have_text('Dados atualizados.'); assert demands(w) == []
    assert w.evaluate(SNAPS)[0]['counts']['projects'] == 1
    # the rolling list never grows past eight
    for i in range(10): add_demand(w, T1); nav(w, 'demands'); w.locator('[data-action=delete-demand]').first.click(); w.wait_for_timeout(250)
    assert len(w.evaluate(SNAPS)) <= 8, len(w.evaluate(SNAPS))
    ctx.close()
    # ---- F. a copy is made when the app opens, and data saved by an older version (no revision) still works
    ctx = b.new_context(); w = page(ctx); add_demand(w, T1); w.reload(); w.wait_for_selector('#nav button'); w.wait_for_timeout(500)
    sn = w.evaluate(SNAPS); assert sn and sn[0]['reason'] == 'on-open' and sn[0]['counts']['demands'] == 1, sn
    w.evaluate("""() => new Promise(res => { const r = indexedDB.open('orquestrador-v01'); r.onsuccess = () => { const t = r.result.transaction('state','readwrite'); t.objectStore('state').delete('rev'); t.oncomplete = () => { r.result.close(); res(); }; }; })""")
    w.reload(); w.wait_for_selector('#nav button'); add_demand(w, T2); assert len(demands(w)) == 2 and not w.locator('#stale-bar').count()
    ctx.close(); b.close()
assert not ERR, ERR
print('OK: janela desatualizada n\u00e3o sobrescreve, c\u00f3digo antigo \u00e9 detectado, rascunho protegido, c\u00f3pias antes de apagar, restaurar revers\u00edvel, limite de 8 e dados sem revis\u00e3o')
