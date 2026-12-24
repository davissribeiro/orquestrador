"""Applies the 2026-12-24 research to data/evidence.json (built by build_evidence.py) and data/knowledge.json.
Rules: official sources only; newer rows with URL and date replace older ones; snippets without a printed unit keep that wording;
nothing is estimated. Re-running on an already updated base does nothing."""
import json, re, unicodedata
from pathlib import Path
root = Path(__file__).resolve().parent.parent; R = root/'pesquisa'
J = lambda f: json.loads((R/f).read_text(encoding='utf-8'))
ev = json.loads((root/'data/evidence.json').read_text(encoding='utf-8')); kn = json.loads((root/'data/knowledge.json').read_text(encoding='utf-8'))
if ev.get('revision') == 4: raise SystemExit('Base j\u00e1 atualizada (revision 4).')
# The v0.9.2 base already carries the measurements. They stay; the sources below only add to them or replace a row with the same key.
ev['taskTypes'] = []
ev['measurements'] = [m for m in ev['measurements'] if not (m['variant'] == 'Amazon Ergo' and m['benchmarkId'] == 'terminal-bench-2-1-relatado-pelo-provedor')]
kn['models'] = kn['models'][:28]  # first 28 are the original catalog; the 30 new entries are rebuilt from B_modelos_novos.json
AUDIT = '2026-12-24'
strip = lambda s: ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', strip(s).lower()).strip('-')
vkey = lambda s: re.sub(r'[\s_\-]+', '', strip(str(s)).lower())
def norm(s):
    s = re.sub(r'\([^)]*\)', '', s); s = re.sub(r'\bv?\d+(\.\d+)+\b|\bv\d+\b', '', s, flags=re.I)
    return re.sub(r'[^a-z0-9]+', '', strip(s).lower())
import sys
sys.path.insert(0, str(Path(__file__).resolve().parent))
from fichas_lib import render, clean_leaf
PROC = re.compile(r'(?i)snippet|truncad|nesta (consulta|rodada|verifica)|reverific|n\u00e3o p\u00f4de ser|mantido pendente')
MARK = re.compile(r'(?i)secund[a\u00e1]ri|datacamp|openrouter|relato de usu|aipricing|agregador|ai\.vi\.ki|testmuai|typingmind|opper ai|morphllm|litellm')
dropped = 0
def clean(t):
    global dropped
    k, g = clean_leaf(t or '')
    if g and not k: dropped += 1
    return k
def flat(v):
    if v is None: return ''
    if isinstance(v, (str, int, float)): return str(v)
    if isinstance(v, list): return '; '.join(x for x in (flat(i) for i in v) if x)
    return '. '.join(f'{k}: {x}' for k, x in ((k, flat(w)) for k, w in v.items()) if x)
names = [m['name'] for m in kn['models']]; ckey = {vkey(n): n for n in names}
ALIASC = {vkey(x['nomeNaFonte']): x['nomeNoCatalogo'] for x in J('C_equivalencias.json')['equivalenciasDeNome'] if x['mesmoModelo'] == 'sim'}
canon = lambda n: ckey.get(vkey(n)) or ckey.get(vkey(ALIASC.get(vkey(n), ''))) 
# ---- 1. capabilities ----
recs, gaps = {}, {}
LBL = {'nuvensEApis': 'Nuvens e APIs', 'appClaude': 'App Claude', 'superficie': 'Superf\u00edcie', 'planos': 'Planos', 'restricaoGeografica': 'Restri\u00e7\u00e3o geogr\u00e1fica'}
for f in ('A_capacidades_1_v3.json', 'A_capacidades_2_v4.json', 'A_capacidades_3_v4.json', 'A_capacidades_4_v3.json'):
    for r in J(f)['capacidades']:
        rr = dict(r)
        for k in ('raciocinio', 'ferramentas', 'limitacoes'):
            t, g = render(r.get(k) or ''); rr[k] = t; gaps.setdefault(r['variante'], {})[k] = g
        rr['disponibilidade'] = [{**a, 'plano': render(a.get('plano') or '')[0]} for a in (r.get('disponibilidade') or [])]
        recs[r['variante']] = rr
rec3 = J('A_capacidades_3_v3_recuperado.json')
def lim(r): return {k: r[k] for k in ('contextoMaxTokens', 'saidaMaxTokens', 'corteConhecimento', 'modalidadesEntrada', 'modalidadesSaida', 'precosOficiais', 'limitacoes') if r.get(k) is not None}
for r in rec3['registros']:
    src = (r.get('fontes') or [{}])[0]; v = r['variante']; g = {}
    out = {}
    for k, val in (('raciocinio', r.get('raciocinio')), ('ferramentas', r.get('ferramentas')), ('limitacoes', lim(r))): out[k], g[k] = render(val)
    gaps[v] = g
    recs[v] = {'variante': v, 'provedor': r.get('empresa', ''), 'raciocinio': out['raciocinio'], 'ferramentas': out['ferramentas'], 'limitacoes': out['limitacoes'],
      'disponibilidade': [{'plataforma': LBL.get(k, k), 'plano': render(val)[0], 'fonte': '', 'url': ''} for k, val in r.get('disponibilidade', {}).items()],
      'fonte': src.get('titulo', ''), 'url': src.get('url', ''), 'dataDaFonte': rec3['meta'].get('dataConsulta', AUDIT), 'lacunasDeclaradas': r.get('divergenciasOuLacunas') or []}
OFFICIAL = re.compile(r'(anthropic\.com|claude\.com|openai\.com|google|deepmind|aws\.amazon|aboutamazon|grok\.com|x\.ai|kimi\.|moonshot|minimax|z\.ai|mistral\.ai|meta\.ai|github\.(com|blog)|microsoft\.com|alibabacloud|deepseek|huggingface\.co/(?!papers)|developers\.cloudflare|docs\.aws)', re.I)
extras, quarantine = {}, []
for f in ('R4_lacunas_claude.json', 'R4_lacunas_fichas.json'):
    for x in J(f)['lacunas']:
        v = canon(x['variante'])
        divergence = 'conflito' in x['valorEncontrado'].lower() and 'ai.azure.com' in (x['url'] or '')
        if not v or not x['valorEncontrado'] or (not divergence and (MARK.search(x['valorEncontrado'] + x['fonte'] + (x['url'] or '')) or not OFFICIAL.search(x['url'] or ''))): quarantine.append(x); continue
        extras.setdefault(v, []).append({'diverg\u00eancia': divergence, 'campo': x['campo'], 'valor': x['valorEncontrado'], 'fonte': x['fonte'], 'url': x['url'], 'data': x['dataDaFonte'] or AUDIT})
seen = {m['nome']: m for m in J('B_modelos_novos.json')['modelosNovos']}
caps = {}
for c in ev['capabilities']: caps[c['variant']] = c
for n in names:
    r = recs.get(n); c = caps.setdefault(n, {'variant': n, 'provider': '', 'measuredReasoning': []})
    if r:
        c.update(provider=r.get('provedor', c.get('provider', '')), reasoning=clean(r.get('raciocinio')), tools=clean(r.get('ferramentas')), constraints=clean(r.get('limitacoes')),
                 source=r.get('fonte', ''), url=r.get('url', ''), date=r.get('dataDaFonte', ''), availability=[{**a, 'plano': clean(a.get('plano', ''))} for a in (r.get('disponibilidade') or [])])
    filled = sum(bool(c.get(k)) for k in ('reasoning', 'tools', 'constraints'))
    c['status'] = 'documentado' if filled == 3 else 'parcial' if filled else 'n\u00e3o verificado'
    if extras.get(n): c['extras'] = extras[n]
    c.setdefault('notes', '')
    if n in gaps:
        c['gaps'] = {k: v for k, v in gaps[n].items() if v}
    if r and r.get('lacunasDeclaradas'): c['declaredGaps'] = r['lacunasDeclaradas']
# ---- 2. new models (existence confirmed on official pages only) ----
SKIP = re.compile(r'(?i)video|seedance|nvfp4')
added = []
for nm, m in seen.items():
    if SKIP.search(nm) or vkey(nm) in ckey: continue
    kn['models'].append({'id': slug(nm), 'name': nm, 'provider': m['provedor'], 'platform': '', 'plan': '', 'reasoning': '', 'tools': '', 'constraints': '', 'evidence': 'N\u00c3O-VERIF',
        'date': m.get('dataDaFonte', AUDIT), 'source': m['fonteOficial'], 'url': m['url'], 'notes': 'Exist\u00eancia confirmada em p\u00e1gina oficial; a ficha t\u00e9cnica ainda n\u00e3o foi pesquisada.'})
    caps[nm] = {'variant': nm, 'provider': m['provedor'], 'status': 'n\u00e3o verificado', 'reasoning': '', 'tools': '', 'constraints': '', 'measuredReasoning': [], 'source': m['fonteOficial'], 'url': m['url'],
                'date': m.get('dataDaFonte', ''), 'notes': 'Aparece em: ' + ', '.join(m['apareceEm']), 'seenIn': m['apareceEm']}
    ckey[vkey(nm)] = nm; added.append(nm)
for m in kn['models']:
    c = caps[m['name']]
    if m['name'] in recs and c['status'] != 'n\u00e3o verificado':
        m.update(evidence='FATO-PRIM', source=c['source'], url=c['url'], date=c['date'] or m['date'], reasoning=c['reasoning'], tools=c['tools'], constraints=c['constraints'], notes='Ficha de p\u00e1ginas oficiais, pesquisada em 24/12/2026; n\u00e3o implica limites do app.')
    for k in ('platform', 'plan', 'reasoning', 'tools', 'constraints'):
        if re.search(r'confirmar', m.get(k, ''), re.I) or m.get(k, '').startswith('N\u00e3o inferir'): m[k] = '' if k not in ('platform', 'plan') else ''
kn['version'] = '0.3'
# ---- 3. measurements ----
srcmap = {'aa': ('artificialanalysis',), 'arena': ('arena.ai',), 'livebench': ('livebench.ai',), 'androidbench': ('developer.android.com',), 'scale': ('labs.scale.com',)}
SRC = ev['sources']
def addsrc(i, name, url, documents, scoring, comp, evurl):
    if not any(s['id'] == i for s in SRC): SRC.append({'id': i, 'name': name, 'url': url, 'documents': documents, 'scoring': scoring, 'comparability': comp, 'evidenceUrl': evurl, 'auditedAt': AUDIT})
addsrc('provedor', 'Resultados relatados pelos provedores', 'https://dev.meta.ai/models/muse-wonder', 'Notas publicadas pelo pr\u00f3prio provedor em p\u00e1ginas de modelo, an\u00fancios e tabelas de lan\u00e7amento.', 'Cada provedor escolhe benchmarks, configura\u00e7\u00e3o e m\u00e9todo; algumas avalia\u00e7\u00f5es s\u00e3o internas.', 'N\u00e3o compare com medi\u00e7\u00f5es independentes nem entre provedores sem conferir vers\u00e3o e configura\u00e7\u00e3o.', 'https://www.aboutamazon.com/amazon-ergo')
addsrc('androidbench', 'Android Bench', 'https://developer.android.com/bench', 'Tarefas reais de desenvolvimento Android feitas por agentes (cria\u00e7\u00e3o de apps, convers\u00e3o, novos recursos e migra\u00e7\u00f5es). Vers\u00e3o 2.0 de 17/09/2026.', 'Cinco execu\u00e7\u00f5es por tarefa; taxa de aprova\u00e7\u00e3o e taxa de conclus\u00e3o, com lat\u00eancia e custo m\u00e9dios.', 'A nota depende do agente (por exemplo, Codex ou Claude Code), n\u00e3o s\u00f3 do modelo. Vers\u00f5es 1.0 e 2.0 n\u00e3o se comparam.', 'https://developer.android.com/bench/methodology/2')
addsrc('scale', 'Scale Labs (MCP-Atlas)', 'https://labs.scale.com/leaderboard/mcp_atlas', 'Uso de ferramentas via MCP: 1.000 tarefas em 36 servidores MCP reais.', 'Taxa de aprova\u00e7\u00e3o em %, com intervalo de confian\u00e7a.', 'Placar \u00fanico e sem data de atualiza\u00e7\u00e3o exibida; compare apenas dentro dele.', 'https://labs.scale.com/leaderboard/mcp_atlas')
addsrc('outras', 'Outros placares p\u00fablicos', 'https://tbench.ai', 'Placares de benchmarks espec\u00edficos fora das cinco fontes principais.', 'Cada placar define o m\u00e9todo e a escala.', 'Compare apenas dentro do mesmo placar, vers\u00e3o e configura\u00e7\u00e3o.', 'https://tbench.ai')
for s in SRC:
    if s['id'] == 'swebench': s['documents'] += ' \u00daltima submiss\u00e3o exibida: 26/02/2026; nenhuma variante do cat\u00e1logo aparece nas linhas consultadas.'
benchs = {b['id']: b for b in ev['benchmarks']}; bynorm = {norm(b['name']): b for b in benchs.values() if b['sourceId'] != 'provedor'}
ALIASB = {'agentarenaindex': 'agentarena', 'codingindexagent': 'codingindex', 'codearenawebdev': 'webdevarena', 'livebenchoverall': 'livebenchgeral', 'livebenchcostpersuccessfultask': None}
LBL8 = {'overall': 'Geral', 'agentic': 'Agentic', 'design': 'Design', 'coding': 'Coding', 'browseuse': 'Browser Use', 'dataanalysis': 'Data Analysis', 'research': 'Research', 'reasoning': 'Reasoning'}
meas = {}
for m in ev['measurements']: meas[(vkey(m['variant']), m['benchmarkId'], m['reasoning'].lower())] = m
def srcof(url, prov):
    if prov: return 'provedor'
    for k, v in srcmap.items():
        if any(h in url for h in v): return k
    return 'outras'
def getbench(name, url, prov, row, task=''):
    nm = re.sub(r'\s+', ' ', name.replace('\\|', '|')).strip()
    if prov: nm += ' (relatado pelo provedor)'; key = 'prov' + norm(name)
    else:
        key = norm(nm); k2 = key
        if key.startswith('livebench'):
            t = key[len('livebench'):]; t = LBL8.get(t) and 'livebench' + norm(LBL8[t]) or key
            key = t if t != key else key
        key = ALIASB.get(key, key) if ALIASB.get(key, key) is not None else 'livebenchcusto'
    ver = lambda n: (re.search(r'\bv?(\d+(?:\.\d+)+)\b', n) or [None, None])[1]
    b = bynorm.get(key) if not prov else next((x for x in benchs.values() if x['sourceId'] == 'provedor' and norm(x['name']) == norm(nm) and (not ver(x['name']) or not ver(nm) or ver(x['name']) == ver(nm))), None)
    if b: return b
    if name.lower().startswith('livebench 2.0') and 'cost' in name.lower(): nm = 'LiveBench 2.0 \u00b7 Custo por tarefa conclu\u00edda'
    vs = row.get('versao') or ''; mv = re.search(r'v?\d+(\.\d+)+', vs)
    b = {'id': slug(nm), 'name': nm, 'sourceId': srcof(url, prov), 'task': task, 'category': 'provedor' if prov else 'geral', 'unit': row.get('unidade', ''), 'version': mv.group(0) if mv else 'n\u00e3o registrada', 'scale': '', 'url': url, 'group': slug(nm)}
    benchs[b['id']] = b; (bynorm.__setitem__(norm(nm), b) if not prov else None); return b
nrej = {'posicao': 0, 'versao': 0, 'generica': 0, 'outros': 0}
def ingest(row, fallback_url=''):
    v = canon(re.sub(r'\s*\((max|high|low|medium|xhigh)\)\s*$', '', row['variante'], flags=re.I))
    if not v or row.get('nota') in (None, ''): nrej['outros'] += 1; return
    unit = (row.get('unidade') or '').strip(); url = row.get('url') or fallback_url
    prov = (row.get('origem') or '').lower().startswith('relatado'); bn = row['benchmark']
    # On the Amazon table only AutomationBench-AA carries the dagger: the page's own legend says it comes from an independently run public leaderboard.
    # Every other row says 'Sem \u2020 (execu\u00e7\u00e3o pr\u00f3pria da Amazon)', so the character alone is not a signal.
    if prov and 'ergo' in row['variante'].lower() and norm(bn) == 'automationbenchaa': prov = False
    if 'posi\u00e7\u00e3o' in unit: nrej['posicao'] += 1; return
    cfg = (row.get('configuracao') or '') + ' ' + (row.get('notaDeRodape') or '') + ' ' + (row.get('observacao') or '')
    if not prov and re.search(r'anterior', cfg + (row.get('versao') or '')) and '5.1' in cfg + (row.get('versao') or '') or (not prov and norm(bn).startswith('artificialanalysisintelligenceindex') and '5.1' not in (row.get('versao') or '')): nrej['versao'] += 1; return
    if url.rstrip('/') == 'https://arena.ai/leaderboard' and not row.get('_ok'): nrej['generica'] += 1; return
    if 'ergo' in v.lower() and 'browser' in bn.lower() and row['nota'] == 0: nrej['outros'] += 1; return
    b = getbench(bn, url, prov, row)
    rm = re.search(r'\b(minimal|low|medium|high|xhigh|max)\b', ((row.get('esforcoDeRaciocinio') or '') + ' ' + re.sub(r'.*\((.*?)\)\s*$', r'\1', row['variante'] if '(' in row['variante'] else '')).lower())
    rs = rm.group(1) if rm else 'n\u00e3o informado'
    d = row.get('dataDaMedicao') or ''; d = d if re.match(r'^\d{4}-\d{2}(-\d{2})?$', d) else 'sem data exibida'
    meas[(vkey(v), b['id'], rs)] = {'id': '', 'variant': v, 'benchmarkId': b['id'], 'reasoning': rs, 'score': float(row['nota']), 'unit': unit or b.get('unit', ''), 'date': d, 'sourceUrl': url,
        'independence': 'Relatado pelo provedor' if prov else 'Terceiro independente', 'conditions': re.sub(r'\s+', ' ', cfg).strip()[:500]}
# The newer research opened the Amazon table and read 'Terminal-Bench 4.0'; the older reading called the same 46.2 '2.1'. The newer, dated reading wins.
for r in J('D_medicoes_v3.json')['medicoes']:
    if r['variante'] == 'Amazon Ergo' and 'terminal-bench' in r['benchmark'].lower() and '2.1' in (r['benchmark'] + ' ' + str(r.get('versao') or '')): continue
    ingest(r)
for r in J('D_medicoes_v4_correcoes.json')['medicoes']:
    if r['referenciaDaLinha'].startswith('Muse Wonder |') and 'Code Arena' in r['benchmark']: continue
    sub = re.findall(r'([A-Z][A-Za-z&\- ]+?) (\d{4}) #', r.get('configuracao', '')) if 'Data & Analytics' in r['benchmark'] else []
    ingest({**r, '_ok': True})
    for nme, sc in sub: ingest({**r, 'benchmark': 'Code Arena | WebDev \u00b7 ' + nme.strip().replace('Reference-Based Design', 'Reference-Based Design'), 'nota': float(sc), '_ok': True, 'configuracao': 'P\u00e1gina pr\u00f3pria do modelo, subcategoria'})
for r in J('R4_unidades_versoes.json')['medicoes']: ingest({**r, '_ok': True})
nt = J('notas-placares-2026-12-24.json')
for r in nt['medicoes']:
    if r['nota'] is None: continue
    col = {'Pass rate': 'Taxa de aprova\u00e7\u00e3o', 'nota': ''}.get(r['coluna'], r['coluna'])
    ingest({**r, 'benchmark': f"Android Bench 2.0 \u00b7 {col}" if r['benchmark'] == 'Android Bench' else r['benchmark'] + ' ' + r['versao'], 'versao': r['versao'], 'esforcoDeRaciocinio': r['configuracao'], 'origem': 'terceiro independente',
            'observacao': r['observacao'], 'dataDaMedicao': r['dataDaMedicao'] if re.match(r'\d{4}-', r['dataDaMedicao']) else ''})
# LiveBench 2.0 columns for catalog names missing in the base (transcribed independently on 2026-12-24)
LB8 = {'geral': 'Geral', 'agentic': 'Agentic', 'design': 'Design', 'coding': 'Coding', 'browser-use': 'Browser Use', 'data-analysis': 'Data Analysis', 'research': 'Research', 'reasoning': 'Reasoning'}
for f in ('E_conferencia_livebench_v2_1.json', 'E_conferencia_livebench_v2_2.json'):
    for r in J(f)['conferenciaLiveBench']:
        v = canon(r['variante']); b = benchs.get('livebench-2-0-' + slug(LB8[r['coluna']]))
        if v and b and r['valorNaFonte'] is not None and not any(k[0] == vkey(v) and k[1] == b['id'] for k in meas) and not (v == 'Amazon Ergo' and r['coluna'] == 'browser-use'):
            meas[(vkey(v), b['id'], 'n\u00e3o informado')] = {'id': '', 'variant': v, 'benchmarkId': b['id'], 'reasoning': 'n\u00e3o informado', 'score': r['valorNaFonte'], 'unit': 'pontos', 'date': '2026-12-16', 'sourceUrl': 'https://livebench.ai/', 'independence': 'Terceiro independente', 'conditions': 'Transcrito do placar em 24/12/2026 como ' + r['nomeNoPlacar']}
# ---- 4. task types ----
meth = {norm(x['pergunta'].split('(')[0]): x['resposta'] for x in J('F_metodologia.json')['respostas']}
tasks, seenk = [], set()
def addtask(t, bn, ver, what, scale, murl, burl):
    k = (norm(t), norm(bn) + norm(ver or ''))
    if k in seenk or not bn or bn.lower().startswith('sem benchmark'): return
    seenk.add(k); d = meth.get(norm(bn)) or (meth.get('assuitesdolivebench') if norm(bn).startswith('livebench') else '') or what
    b = next((x for x in benchs.values() if norm(x['name']) == norm(bn) and x['sourceId'] != 'provedor'), None)
    tasks.append({'task': t, 'benchmark': bn, 'version': ver or '', 'benchmarkId': b['id'] if b else '', 'whatItMeasures': d, 'scale': scale or '', 'methodologyUrl': murl or '', 'boardUrl': burl or ''})
for x in J('F_benchmarks_por_tarefa_v2.json')['benchmarksPorTipoDeTarefa']: addtask(x['tarefa'], x['benchmark'], x.get('versao'), x['oQueMede'], x['escala'], x['fonteDaMetodologia'] if str(x['fonteDaMetodologia']).startswith('http') else x['url'], x['url'])
for x in J('F_tipos_de_tarefa.json')['benchmarksPorTipoDeTarefa']: addtask(x['tarefa'], x['benchmark'], x.get('versao'), x['oQueMede'], x['escala'], x['fonteDaMetodologia'], x['url'])
for x in J('R4_tipos_de_tarefa.json')['benchmarksPorTipoDeTarefa']: addtask(x['tarefa'], x['benchmark'], x.get('versao'), x['oQueMede'], x['escala'], x['urlMetodologia'], x['urlPlacar'])
for x in J('F_tipos_de_tarefa.json')['benchmarksPorTipoDeTarefa']:
    for s in x['variantesDoCatalogoMedidas'] if isinstance(x['variantesDoCatalogoMedidas'], list) else []:
        m = re.match(r'(.+?) \((\d+\.?\d*)\u00b1', s)
        if m and canon(m.group(1)):
            b = getbench('MCP-Atlas', 'https://labs.scale.com/leaderboard/mcp_atlas', False, {'unidade': '%', 'versao': 'dez/2025'}); b['scale'] = 'Taxa de aprova\u00e7\u00e3o em %'
            meas[(vkey(canon(m.group(1))), b['id'], 'n\u00e3o informado')] = {'id': '', 'variant': canon(m.group(1)), 'benchmarkId': b['id'], 'reasoning': 'n\u00e3o informado', 'score': float(m.group(2)), 'unit': '%', 'date': 'sem data exibida', 'sourceUrl': 'https://labs.scale.com/leaderboard/mcp_atlas', 'independence': 'Terceiro independente', 'conditions': 'Intervalo de confian\u00e7a no placar: ' + s[s.index('\u00b1'):].rstrip(')')}
# ---- 4b. merge duplicates of the same benchmark that arrived under two names or two origins ----
MERGE = {'decision-index': 'artificial-analysis-decision-index',
         'code-quality-rubric-relatado-pelo-provedor': 'fmr-bench-code-quality-relatado-pelo-provedor',
         'ultra-long-horizon-relatado-pelo-provedor': 'fmr-bench-ultra-long-horizon-relatado-pelo-provedor'}
def richer(a, b):
    """Of two rows for the same fact keep the one with a printed unit, a dated source and a specific URL."""
    score = lambda m: (m['unit'] not in ('', 'unidade n\u00e3o impressa'), m['date'] != 'sem data exibida', m['sourceUrl'].rstrip('/').count('/') > 3, len(m.get('conditions', '')))
    return a if score(a) >= score(b) else b
merged = {}
for k, m in list(meas.items()):
    bid = MERGE.get(m['benchmarkId'], m['benchmarkId']); m = {**m, 'benchmarkId': bid}
    key = (vkey(m['variant']), bid, m['reasoning'])
    merged[key] = richer(merged[key], m) if key in merged else m
# A row with an unknown reasoning effort and the same score as a row with a known effort is the same measurement seen without its label.
for k in [k for k in list(merged) if k[2] == 'n\u00e3o informado']:
    vk, bid, _ = k
    if any(o[0] == vk and o[1] == bid and o[2] != 'n\u00e3o informado' and abs(merged[o]['score'] - merged[k]['score']) < 1e-9 for o in merged): del merged[k]
meas = merged
# The Amazon table prints 'Terminal-Bench 4.0'. An older reading filed the same 46.2 under 2.1; keep only the printed version.
for k in [k for k, v in meas.items() if k[1] == 'terminal-bench-2-1-relatado-pelo-provedor' and v['variant'] == 'Amazon Ergo']:
    if any(o[1] == 'terminal-bench-4-0-relatado-pelo-provedor' and meas[o]['variant'] == 'Amazon Ergo' and meas[o]['score'] == meas[k]['score'] for o in meas): del meas[k]
# The Amazon AutomationBench-AA row marked with a dagger is independent; the provider copy of the same number is the same fact, not a second one.
for k in [k for k, m in meas.items() if m['benchmarkId'] == 'automationbench-aa-relatado-pelo-provedor' and m['variant'] == 'Amazon Ergo']:
    if (k[0], 'automationbench-aa', k[2]) in meas: del meas[k]
for old_id in MERGE: benchs.pop(old_id, None)
# ---- 4c. task categories and links from each task type to the benchmark ids that measure it ----
CATS = ['Programa\u00e7\u00e3o e engenharia de software', 'Interfaces, design e web', 'Agentes, ferramentas e automa\u00e7\u00e3o', 'Documentos, arquivos e trabalho de conhecimento', 'Documentos longos e mem\u00f3ria', 'Revis\u00e3o e escrita de texto', 'Racioc\u00ednio, conhecimento e ci\u00eancia', 'Dados e pesquisa', 'Aplicativos para celular', 'Imagem e v\u00eddeo', 'Capacidade geral e alinhamento']
RULES = [(r'celular|android|mobile', 8), (r'memoria|contexto longo|documentos longos|video longo|longo horizonte', 4), (r'revisao|escrita|correcao de texto', 5), (r'imagem|geracao de video|video generation', 9),
         (r'interface|design|webdev|web 3d|frontend', 1), (r'fisica|cientific', 6), (r'codigo|programacao|software|repositor|issues|swe|terminal|cwe', 0),
         (r'mcp|ferrament|agente|automacao|navegador|computador|fluxos|planej|atendimento', 2), (r'documento|arquivo|word|excel|pdf|conhecimento e documentos|juridic|financeir|planilha|trabalho de conhecimento', 3),
         (r'dados|pesquisa', 7), (r'raciocinio|conhecimento|factual|decisao|classificacao', 6), (r'geral|composta|alinhamento|honestidade', 10)]
def finish_tasks(tasks):
    out = []
    for t in tasks:
        if 'sem benchmark' in t['task'].lower() or re.match(r'(?i)(nenhum|sem benchmark|n/a)', t['benchmark']): continue
        text = strip(t['task'] + ' ' + t['benchmark']).lower(); i = next((c for r, c in RULES if re.search(r, text)), 10)
        key = norm(t['benchmark'])
        ids = [b['id'] for b in benchs.values() if len(key) >= 4 and (norm(b['name']) == key or (norm(b['name']).startswith(key) and '\u00b7' in b['name']))]
        out.append({**t, 'category': CATS[i], 'benchmarkIds': sorted(set(ids + ([t['benchmarkId']] if t.get('benchmarkId') else [])))})
    ev['taskCategories'] = CATS
    return out
# ---- 5. finish ----
(R/'quarentena.json').write_text(json.dumps(quarantine, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
ev['measurements'] = []
for i, (k, m) in enumerate(sorted(meas.items(), key=lambda kv: (kv[1]['benchmarkId'], kv[1]['variant'], kv[1]['reasoning'])), 1): m['id'] = f'm{i:04d}'; ev['measurements'].append(m)
_used = {m['benchmarkId'] for m in ev['measurements']}; benchs = {k: v for k, v in benchs.items() if k in _used}
ev['benchmarks'] = sorted(benchs.values(), key=lambda b: b['id']); ev['taskTypes'] = finish_tasks(tasks)
rs = {}
for m in ev['measurements']:
    if m['reasoning'] != 'n\u00e3o informado': rs.setdefault(vkey(m['variant']), set()).add(m['reasoning'])
for n, c in caps.items(): c['measuredReasoning'] = sorted(rs.get(vkey(n), []))
ev['capabilities'] = [caps[n] for n in [m['name'] for m in kn['models']]]
ev['asOf'] = AUDIT; ev['revision'] = 4
(root/'data/evidence.json').write_text(json.dumps(ev, ensure_ascii=False, indent=1) + '\n', encoding='utf-8'); (root/'data/knowledge.json').write_text(json.dumps(kn, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
from collections import Counter
print('medi\u00e7\u00f5es:', len(ev['measurements']), '| benchmarks:', len(ev['benchmarks']), '| fontes:', len(SRC), '| modelos:', len(kn['models']), '(+%d)' % len(added), '| tipos de tarefa:', len(tasks))
print('status:', dict(Counter(c['status'] for c in ev['capabilities'])), '| frases descartadas por fonte secund\u00e1ria:', dropped, '| extras:', sum(len(v) for v in extras.values()), '| quarentena:', len(quarantine), '| rejeitadas:', nrej)
print('modelos novos:', added)
