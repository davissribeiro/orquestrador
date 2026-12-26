"""Adds the coding-tool layer to data/evidence.json from the 2026-12-26 research (pesquisa/ferramentas/*.json) and writes js/tools-list.js.
Rules: only pairs (tool + model) whose model is a variant of the catalog become measurements; tool-only rows, routers (Fusion, Auto) and models outside the
catalog are kept in pesquisa/ferramentas/quarentena_ferramentas.json with the reason. Nothing is estimated. Running it again on an updated base does nothing."""
import json, re, unicodedata
from pathlib import Path
root = Path(__file__).resolve().parent.parent; R = root/'pesquisa/ferramentas'
J = lambda f: json.loads((R/f).read_text(encoding='utf-8'))
ev = json.loads((root/'data/evidence.json').read_text(encoding='utf-8')); kn = json.loads((root/'data/knowledge.json').read_text(encoding='utf-8'))
if ev.get('toolsRevision') == 1: raise SystemExit('Base j\u00e1 atualizada (toolsRevision 1).')
AUDIT = '2026-12-26'
strip = lambda s: ''.join(c for c in unicodedata.normalize('NFD', str(s)) if not unicodedata.combining(c))
vkey = lambda s: re.sub(r'[\s_\-]+', '', strip(s).lower())
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', strip(s).lower()).strip('-')
catalog = {vkey(m['name']): m['name'] for m in kn['models']}

# ---------------- 1. tool profiles ----------------
TOOL_IDS = {'Google Antigravity': 'antigravity', 'Claude Code': 'claude-code', 'OpenAI Codex': 'codex', 'GitHub Copilot': 'github-copilot', 'Grok Build': 'grok-build',
            'Devin Desktop': 'devin-desktop', 'OpenCode': 'opencode', 'Cline': 'cline', 'Kiro': 'kiro', 'Zed': 'zed', 'JetBrains Air': 'jetbrains-air'}
FORMER = {'grok-build': 'Cursor', 'devin-desktop': 'Windsurf'}
ALIAS = {'geminineon': 'gemini4neon', 'geminicarbon': 'gemini4carbon', 'geminihydrogen': 'gemini4hydrogen', 'geminiargon': 'gemini4argon'}
STATUS = {'cline': 'Os planos pagos diretos encerram em 15/01/2027 (integra\u00e7\u00e3o com a Replit); novas assinaturas fecharam em 16/12/2026.',
          'grok-build': 'Antes chamado Cursor.', 'devin-desktop': 'Antes chamado Windsurf.'}
PARTIAL = {'github-copilot'}  # the supported-models table was truncated in the research
GAPS_ALL = J('nao_encontrado.json')['naoEncontrado']
def model_names(raw):
    out = []
    for x in raw:
        base = re.sub(r'\s*\(.*$', '', x).strip()
        if not base or re.match(r'(?i)^(aliases|orchestrator|openrouter|modelos locais|auto\b|copilot fusion|opus \()', base): continue
        base = re.sub(r'^Haiku 4\.5$', 'Claude Haiku 4.5', base)
        out.append(base)
    return out
tools = []
for f in ('ferramentas_codigo_1-v2.json', 'ferramentas_codigo_2-v2.json'):
    for t in J(f)['ferramentas']:
        name = re.sub(r'\s*\(anteriormente [^)]*\)', '', t['nome']).strip(); tid = TOOL_IDS[name]
        names = model_names(t['modelosPermitidos']); matched = sorted({catalog[ALIAS.get(vkey(n), vkey(n))] for n in names if ALIAS.get(vkey(n), vkey(n)) in catalog})
        date = t.get('dataDaFonte') or ''
        gaps = [g['item'].split(': ', 1)[1] if ': ' in g['item'] else g['item'] for g in GAPS_ALL if g['item'].lower().startswith(name.lower().split(' (')[0])]
        tools.append({'id': tid, 'name': name, 'formerName': FORMER.get(tid, ''), 'company': t['empresa'].split(' (')[0].strip(), 'kind': t['tipo'], 'userChoosesModel': t['usuarioEscolheModelo'],
            'modelsListed': t['modelosPermitidos'], 'modelsInCatalog': matched, 'modelsPartial': tid in PARTIAL, 'systems': t['sistemas'], 'localFiles': t['acessaArquivosLocais'], 'internet': t['acessaInternet'],
            'plans': [{'name': p['nome'], 'free': p['gratuito'], 'limit': p['limite'], 'url': p['url']} for p in t['planos']], 'status': STATUS.get(tid, ''),
            'officialUrl': t['urlOficial'], 'pricingUrl': t['urlPrecos'], 'sourceDate': date[:10] if re.match(r'\d{4}-\d{2}-\d{2}', date) else '', 'sourceDateNote': date, 'gaps': gaps, 'profile': True})
# surfaces that have measurements but no profile of their own: they are separate choices, never inheriting the parent's notes
SURFACES = [('antigravity-sdk', 'Google Antigravity SDK', 'antigravity'), ('devin-cli', 'Devin CLI', 'devin-desktop')]
for sid, sname, parent in SURFACES:
    p = next(t for t in tools if t['id'] == parent)
    tools.append({'id': sid, 'name': sname, 'company': p['company'], 'surfaceOf': parent, 'profile': False, 'plans': [], 'gaps': [],
                  'status': 'Superf\u00edcie com medi\u00e7\u00f5es pr\u00f3prias nos placares; as notas dela n\u00e3o valem para ' + p['name'] + ' e vice-versa.'})
tool_by_id = {t['id']: t for t in tools}

# ---------------- 2. measurements ----------------
EFFORT = {'xhigh': 'xhigh', 'high': 'high', 'max': 'max', 'medium': 'medium', 'low': 'low', 'default': 'padr\u00e3o', 'na': 'n\u00e3o informado'}
def tool_of(raw):
    r = raw.strip(); low = r.lower()
    if low.startswith('google antigravity'): return 'antigravity-sdk' if 'sdk' in low else 'antigravity'
    if low.startswith('claude code'): return 'claude-code'
    if low.startswith('github copilot'): return 'github-copilot'
    if low.startswith('openai codex') or low.startswith('codex'): return 'codex'
    if low.startswith('grok build'): return 'grok-build'
    if low.startswith('opencode'): return 'opencode'
    if low.startswith('devin fusion cli'): return 'devin-fusion-cli'
    if low.startswith('devin cli'): return 'devin-cli'
    return None
def fix_model(tid, m):
    m = m.strip()
    if tid == 'claude-code' and re.match(r'^(Opus|Sonnet|Haiku|Fable)\b', m): m = 'Claude ' + m
    return m
BENCH = {'Artificial Analysis Coding Agent Index': dict(id='aa-coding-agent-index-v2-1', source='aa', unit='pontos (0-100)', family='agentes-de-codigo', conflict=''),
         'Android Bench': dict(id='android-bench-2-0-taxa-de-aprovacao', source='androidbench', unit='%', family='', conflict='Mantido pelo Google, que tamb\u00e9m faz o Gemini e o Antigravity.'),
         'FrontierCode Leaderboard': dict(id='frontiercode-leaderboard-2-0', source='frontiercode', unit='pontos (score 0-100)', family='agentes-de-codigo', conflict='Mantido pela Cognition, que tamb\u00e9m faz o Devin.'),
         'Terminal-Bench:4.1': dict(id='terminal-bench-4-1', source='tbench', unit='%', family='agentes-de-codigo', conflict=''),
         'Terminal-Bench:4.0': dict(id='terminal-bench-4-0', source='tbench', unit='%', family='agentes-de-codigo', conflict='')}
MONTH = {m: i for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(), 1)}
meas, quarantine, benchs, seen = [], [], {}, set()
for b in J('benchmarks_ferramentas.json')['benchmarksFerramentas']:
    key = b['benchmark'] + (':' + b['versao'] if b['benchmark'] == 'Terminal-Bench' else '')
    if key not in BENCH:
        if b['ferramentasMedidas']: quarantine.append({'benchmark': b['benchmark'], 'motivo': 'benchmark n\u00e3o previsto'})
        continue
    cfg = BENCH[key]; benchs[cfg['id']] = {'cfg': cfg, 'raw': b}
    for t in b['ferramentasMedidas']:
        s = t['ferramenta']; parts = s.split(' \u2014 ', 1)
        if len(parts) < 2: quarantine.append({'benchmark': key, 'linha': s[:110], 'motivo': 'linha sem o modelo informado (s\u00f3 a ferramenta)'}); continue
        tid = tool_of(parts[0])
        m = re.match(r'^(?P<model>.+?)(?: \((?P<eff>xhigh|high|max|medium|low|default|na)\))?(?: \(rank[^)]*\))?(?: \[(?P<det>.*)\])?\s*$', parts[1])
        model = fix_model(tid, m.group('model') if m else parts[1]); eff = EFFORT.get((m.group('eff') if m else None) or 'na', 'n\u00e3o informado'); det = (m.group('det') if m else '') or ''
        if tid in (None, 'devin-fusion-cli'): quarantine.append({'benchmark': key, 'linha': s[:110], 'motivo': 'ferramenta com v\u00e1rios modelos ou roteador (n\u00e3o \u00e9 um par modelo + ferramenta)'}); continue
        if re.search(r'\+|Fusion|nao exibido|nao apareceu', model, re.I): quarantine.append({'benchmark': key, 'linha': s[:110], 'motivo': 'o modelo n\u00e3o \u00e9 um \u00fanico modelo identificado'}); continue
        if vkey(model) not in catalog: quarantine.append({'benchmark': key, 'linha': s[:110], 'motivo': f'o modelo \u201c{model}\u201d n\u00e3o est\u00e1 no cat\u00e1logo'}); continue
        variant = catalog[vkey(model)]
        dm = re.search(r'([A-Z][a-z]{2}) (\d{1,2}) (20\d{2})', det)
        date = f'{dm.group(3)}-{MONTH[dm.group(1)]:02d}-{int(dm.group(2)):02d}' if dm else 'sem data exibida'
        sig = (variant, cfg['id'], eff, tid)
        if sig in seen: continue
        seen.add(sig)
        meas.append({'variant': variant, 'benchmarkId': cfg['id'], 'reasoning': eff, 'score': float(t['nota']), 'unit': cfg['unit'], 'date': date, 'sourceUrl': b['urlPlacar'],
                     'independence': 'Terceiro independente', 'tool': tid, 'conditions': ('Ferramenta: ' + parts[0].strip() + '. ' + re.sub(r'\s*URL: \S+', '', det)).strip()[:400]})
# ---------------- 3. apply ----------------
android_old = 'android-bench-2-0-taxa-de-aprovacao'
ev['measurements'] = [m for m in ev['measurements'] if m['benchmarkId'] != android_old]   # the three old rows were Codex pairs; they come back below with the tool
for m in meas: m['id'] = ''
ev['measurements'] += meas
srcs = {s['id'] for s in ev['sources']}
def addsrc(i, name, url, doc, scoring, comp, evurl):
    if i not in srcs: ev['sources'].append({'id': i, 'name': name, 'url': url, 'documents': doc, 'scoring': scoring, 'comparability': comp, 'evidenceUrl': evurl, 'auditedAt': AUDIT}); srcs.add(i)
addsrc('frontiercode', 'FrontierCode (Cognition)', 'https://cognition.com/frontiercode', 'Se um mantenedor faria merge do PR: tarefas de engenharia de software avaliadas por rubrica, com o par modelo + ferramenta (harness) em cada linha.', 'Score ponderado da rubrica; solu\u00e7\u00f5es que falham crit\u00e9rios bloqueantes ou usam a internet para achar a solu\u00e7\u00e3o recebem 0.', 'Mede o par modelo + ferramenta no melhor esfor\u00e7o. Mantido pela Cognition, que faz o Devin.', 'https://cognition.com/frontiercode')
addsrc('tbench', 'Terminal-Bench', 'https://www.tbench.ai/', 'Tarefas de uso de terminal por agentes, com modelo, agente e esfor\u00e7o em cada linha.', 'Taxa de resolu\u00e7\u00e3o em %, com intervalo de confian\u00e7a de 95%.', 'A vers\u00e3o 4.1 (09/11/2026) endureceu os verificadores da 4.0: n\u00e3o misture as duas.', 'https://www.tbench.ai/')
bmap = {b['id']: b for b in ev['benchmarks']}
for bid, info in benchs.items():
    cfg, raw = info['cfg'], info['raw']; name = raw['benchmark'] + (' ' + raw['versao'] if raw['versao'] and raw['versao'] not in raw['benchmark'] else '')
    cur = bmap.get(bid)
    if not cur:
        cur = {'id': bid, 'name': name, 'sourceId': cfg['source'], 'task': 'Programa\u00e7\u00e3o com agentes', 'category': 'geral', 'unit': cfg['unit'], 'version': raw['versao'], 'scale': raw['escala'][:200], 'url': raw['urlPlacar'], 'group': bid}
        ev['benchmarks'].append(cur)
    if cfg['family']: cur['family'] = cfg['family']
    if cfg['conflict']: cur['conflictNote'] = cfg['conflict']
    cur['measuresTool'] = True
for b in ev['benchmarks']:
    if b['id'] in ('frontiercode-aa-2-0', 'terminal-bench'): b['family'] = 'agentes-de-codigo'
ev['benchmarks'].sort(key=lambda b: b['id'])
CAT_CODE = 'Programa\u00e7\u00e3o e engenharia de software'
have = {(t['benchmarkId'] if t.get('benchmarkId') else t['benchmark']) for t in ev['taskTypes']}
for bid, info in benchs.items():
    if bid in have or bid == android_old: continue
    raw = info['raw']
    ev['taskTypes'].append({'task': 'Programa\u00e7\u00e3o com agentes', 'benchmark': raw['benchmark'], 'version': raw['versao'], 'benchmarkId': bid, 'whatItMeasures': raw['metodologia'][:420], 'scale': raw['escala'][:160],
                            'methodologyUrl': raw['urlPlacar'], 'boardUrl': raw['urlPlacar'], 'category': CAT_CODE, 'benchmarkIds': [bid]})
for t in ev['taskTypes']:
    if t.get('benchmarkId') == android_old: t['whatItMeasures'] = t['whatItMeasures'] + ' O placar mede pares modelo + agente (Claude Code, Codex, Antigravity, OpenCode).'
effects = []
for x in J('ferramenta_muda_resultado-v2.json')['evidenciasFerramentaMudaResultado']:
    note = strip(x['observacao']).lower(); has = x['notaA'] is not None and x['notaB'] is not None
    selfrep = bool(re.search(r'autorrepor|autorrelat', note))
    # The pair isolates the tool only when both notes exist, the board itself names the tool in each row, the source says nothing against it and no note is self-reported.
    isolates = has and x['placarInformaFerramenta'] == 'sim' and not selfrep and not re.search(r'nao isola|nao informa nivel de esforco|sem controle', note)
    effects.append({'benchmark': x['benchmark'], 'version': x['versao'], 'model': x['modelo'], 'toolA': x['ferramentaA'], 'scoreA': x['notaA'], 'toolB': x['ferramentaB'], 'scoreB': x['notaB'],
                    'boardUrl': x['urlPlacar'], 'isolatesTool': isolates, 'selfReported': selfrep, 'note': x['observacao']})
ev['tools'] = tools; ev['toolEffects'] = effects; ev['toolsRevision'] = 1; ev['toolsAsOf'] = AUDIT
ev['measurements'].sort(key=lambda m: (m['benchmarkId'], m['variant'], m['reasoning'], m.get('tool', '')))
for i, m in enumerate(ev['measurements'], 1): m['id'] = f'm{i:04d}'
used = {m['benchmarkId'] for m in ev['measurements']}; ev['benchmarks'] = [b for b in ev['benchmarks'] if b['id'] in used]
(root/'data/evidence.json').write_text(json.dumps(ev, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
(R/'quarentena_ferramentas.json').write_text(json.dumps(quarantine, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
sel = [t for t in tools]
(root/'js/tools-list.js').write_text('// Generated by tests/build_tools.py from data/evidence.json. The list used by the access form (Meus modelos); it is kept in a module so the form works before any data is fetched.\nexport const TOOLS = ' + json.dumps([[t['id'], t['name']] for t in sel], ensure_ascii=False) + ';\n', encoding='utf-8')
from collections import Counter
print('ferramentas:', len(tools), '| medi\u00e7\u00f5es novas:', len(meas), '| total de medi\u00e7\u00f5es:', len(ev['measurements']), '| quarentena:', len(quarantine))
print('por benchmark:', dict(Counter(m['benchmarkId'] for m in meas)))
print('por ferramenta:', dict(Counter(m['tool'] for m in meas)))
print('motivos da quarentena:', dict(Counter(q['motivo'].split('\u201c')[0] for q in quarantine)))
