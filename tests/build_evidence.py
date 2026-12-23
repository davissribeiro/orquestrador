"""Builds data/evidence.json from the audited v0.8.1 data files plus the 2026-12-23 source audit.
No score is invented: every measurement keeps the value, date, reasoning label and URL of its origin."""
import json, re, sys
from pathlib import Path
root = Path(__file__).resolve().parent.parent
k = json.loads((root/'data/knowledge.json').read_text()); r = json.loads((root/'data/ranking.json').read_text())
AUDIT = '2026-12-23'
slug = lambda s: re.sub(r'[^a-z0-9]+', '-', s.lower()).strip('-')
sources = [
 {"id":"aa","name":"Artificial Analysis","url":"https://artificialanalysis.ai/",
  "documents":"Índice composto de nove avaliações em quatro categorias de 25% (trabalho de conhecimento, programação, ciência e geral) e avaliações publicadas separadamente.",
  "scoring":"Avaliação independente feita pela própria fonte; cada linha informa o esforço de raciocínio.",
  "comparability":"Só compare notas da mesma versão do índice. A v5.1 não é comparável com a v5.0.2. O índice cobre uma parte dos modelos publicados.",
  "evidenceUrl":"https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index?view=methodology"},
 {"id":"arena","name":"Arena","url":"https://arena.ai/",
  "documents":"Placares por área, como WebDev, Agent Arena, Work Index e Coding Index.",
  "scoring":"Rating estilo Elo a partir de votos humanos; a nota é relativa ao placar e ao conjunto de modelos.",
  "comparability":"Compare apenas dentro do mesmo placar e do mesmo esforço de raciocínio. Ratings de placares diferentes não se misturam.",
  "evidenceUrl":"https://arena.ai/leaderboard/code/webdev"},
 {"id":"livebench","name":"LiveBench","url":"https://livebench.ai/",
  "documents":"LiveBench 2.0 mede modelos como agentes em tarefas com resultado verificável, em categorias como agentic, design, coding, browser use, data analysis, research e reasoning.",
  "scoring":"Graders objetivos avaliam o que o modelo entrega; a placa mostra nota geral, nota por categoria e custo por tarefa concluída.",
  "comparability":"A versão 1 está congelada e a 2.0 é outra medição: não compare entre elas. Esforço de raciocínio só aparece em parte das linhas.",
  "evidenceUrl":"https://github.com/LiveBench/LiveBench"},
 {"id":"swebench","name":"SWE-bench","url":"https://www.swebench.com/",
  "documents":"Tarefas reais de issues do GitHub; o resultado é a porcentagem resolvida, com variantes Full, Lite, Verified, Multilingual, Multimodal e Bash Only.",
  "scoring":"Os testes do projeto passam ou não; não há crédito parcial.",
  "comparability":"A nota depende do agente e do ambiente, não só do modelo. Compare dentro da mesma variante e do mesmo ambiente.",
  "evidenceUrl":"https://www.swebench.com/"},
 {"id":"helm","name":"HELM","url":"https://crfm.stanford.edu/helm/",
  "documents":"Framework de avaliação com vários cenários e métricas, como precisão, robustez, viés, toxicidade e eficiência.",
  "scoring":"Cada placar define seus cenários e métricas; o resultado é uma tabela, não uma nota única.",
  "comparability":"O projeto entrou em modo de manutenção em 1º de junho de 2026. Não compare placares de cenários diferentes.",
  "evidenceUrl":"https://crfm-helm.readthedocs.io/en/latest/"}]
for s in sources: s["auditedAt"] = AUDIT
host = lambda u: 'aa' if 'artificialanalysis.ai' in u else 'arena' if 'arena.ai' in u else None
DEF = {"WebDev Arena":("arena","Criar interfaces web a partir de um pedido","rating"),
 "Reference-Based Design":("arena","Reproduzir um design de referência","rating"),
 "Agent Arena":("arena","Executar tarefas como agente","rating"),
 "Work Index":("arena","Trabalho de conhecimento e documentos","rating"),
 "Coding Index":("arena","Programação em tarefas reais","rating"),
 "FrontierCode-AA 2.0":("aa","Alterações de código em repositórios abertos","%"),
 "AA-Omniscience v1.1":("aa","Conhecimento factual e alucinação","net score"),
 "HLE-Diamond":("aa","Raciocínio e conhecimento de nível avançado","%"),
 "AA-Briefcase v1.1":("aa","Tarefas de trabalho de conhecimento com arquivos","rating"),
 "Artificial Analysis Intelligence Index 5.1":("aa","Capacidade geral composta","pontos")}
def parse(name):
    m = re.search(r'\b(?:v)?(\d+(?:\.\d+)+)\b', name)
    return (m.group(1) if m else None)
benchmarks, measurements, seen = {}, [], set()
def bench(name, src, task, unit, category, version=None, url='', scale=''):
    bid = slug(name)
    benchmarks.setdefault(bid, {"id":bid,"name":name,"sourceId":src,"task":task,"category":category,"unit":unit,
        "version":version or parse(name) or "não registrada","scale":scale,"url":url,"group":bid})
    return bid
def add(variant, bid, reasoning, score, unit, date, url, independence, conditions=''):
    key = (variant, bid, reasoning, url)
    if key in seen: return
    seen.add(key)
    measurements.append({"id":f"m{len(measurements)+1:04d}","variant":variant,"benchmarkId":bid,"reasoning":reasoning or "não informado",
        "score":score,"unit":unit,"date":date,"sourceUrl":url,"independence":independence,"conditions":conditions})
for m in r['metrics']:
    src, task, unit = DEF[m['benchmark']]; bid = bench(m['benchmark'], src, task, m['unit'], m['category'], url=m['source'])
    add(m['model'], bid, m['reasoning'], m['score'], m['unit'], m['date'], m['source'], 'Terceiro independente')
for b in k['benchmarks']:
    name = f"{b['benchmark']} {b['version']}"; bid = bench(name, 'aa', DEF[name][1], b['unit'], 'general', b['version'], b['url'])
    add(b['model'], bid, b['reasoning'], b['score'], b['unit'], b['date'], b['url'], 'Terceiro independente')
LB_URL = 'https://livebench.ai/'; LB_DATE = '2026-12-16'
LB_COLS = [("Geral","general","Capacidade agentic geral"),("Agentic","planning","Tarefas longas com ferramentas"),("Design","design","Criação de design e interfaces"),
 ("Coding","backend","Programação"),("Browser Use","browser","Uso de navegador"),("Data Analysis","data","Análise de dados"),("Research","research","Pesquisa"),("Reasoning","reasoning","Raciocínio")]
LB = {"Gemini 4 Neon":(None,85.7,82.6,81.7,79.0,95.6,85.3,94.5,89.6),"Claude Fable 5.2":("xhigh",85.1,82.9,86.5,79.2,86.9,81.5,94.5,88.8),
 "GPT-6.3 Astra":(None,85.0,74.4,84.8,88.6,96.6,82.9,86.8,90.1),"Claude Opus 5.5":(None,82.3,72.8,84.5,79.3,88.4,80.3,88.9,92.2),
 "Gemini 4 Carbon":(None,82.2,71.8,80.8,83.3,80.0,86.5,92.5,90.6),"Gemini Helium":(None,80.9,72.0,76.0,73.8,96.1,81.9,91.4,90.2),
 "GPT-6.2 Sol":(None,80.0,63.6,83.8,77.8,88.2,81.1,90.1,90.6),"GPT-6.1 Terra":(None,76.9,55.3,81.0,77.7,93.1,82.3,79.1,88.7),
 "Gemini 4 Hydrogen":(None,75.4,61.8,77.8,68.6,77.1,83.2,86.8,88.6),"Claude Sonnet 5.5":(None,75.4,62.5,81.3,68.7,89.3,59.5,88.0,91.6),
 "DeepSeek V4.1 Flash 1214":(None,70.2,45.8,77.3,67.3,70.8,79.4,82.4,91.1),"Qwen4 Max":(None,69.3,46.6,79.4,47.1,80.7,83.4,84.7,92.2),
 "Claude Haiku 5.5":(None,67.5,47.9,79.7,68.8,69.5,53.1,84.3,82.4),"Muse Ember 1.1":(None,66.3,40.1,70.7,56.8,63.7,80.0,90.9,90.6),
 "Kimi K3.1 Pro":(None,66.3,38.7,76.3,51.0,75.9,79.1,82.1,91.1),"GLM-5.4":(None,66.1,41.3,75.8,60.4,64.5,72.2,86.0,85.2),
 "Grok 4.7":(None,64.2,45.3,75.4,50.3,49.3,76.9,89.5,82.7),"GPT-6 Luna":(None,58.3,24.7,76.1,58.1,70.3,73.4,48.5,81.8),
 "MiniMax-M4":(None,69.9,50.9,78.0,60.2,68.5,78.8,86.8,85.8)}
catalog = {m['name'] for m in k['models']}; assert set(LB) <= catalog, set(LB)-catalog
for variant, vals in LB.items():
    for (label, cat, task), val in zip(LB_COLS, vals[1:]):
        bid = bench(f"LiveBench 2.0 · {label}", 'livebench', task, 'pontos', cat, '2.0', LB_URL, '0 a 100')
        add(variant, bid, vals[0], val, 'pontos', LB_DATE, LB_URL, 'Terceiro independente', 'Agente em sandbox, com graders objetivos')
# Distinguish capabilities already documented by a primary source from labels that were never verified.
by_variant = {}
for m in measurements: by_variant.setdefault(m['variant'], set()).add(m['reasoning'])
capabilities = []
for m in k['models']:
    primary = m['evidence'] == 'FATO-PRIM'
    measured = sorted(x for x in by_variant.get(m['name'], set()) if x != 'não informado')
    capabilities.append({"variant":m['name'],"provider":m['provider'],"status":"documentado" if primary else "não verificado",
        "reasoning":m['reasoning'] if primary else "", "tools":m['tools'] if primary else "", "constraints":m['constraints'] if primary else "",
        "measuredReasoning":measured, "source":m['source'] if primary else "", "url":m['url'] if primary else "", "date":m['date'] if primary else "",
        "notes":m['notes'] if primary else "Capacidades, ferramentas e limites ainda não têm fonte primária registrada nesta base."})
ev = {"schema":1,"asOf":AUDIT,"sources":sources,"benchmarks":sorted(benchmarks.values(),key=lambda b:b['id']),"measurements":measurements,"capabilities":capabilities}
(root/'data/evidence.json').write_text(json.dumps(ev,ensure_ascii=False,indent=1)+'\n')
print(len(sources),'fontes;',len(benchmarks),'benchmarks;',len(measurements),'medições;',len(capabilities),'variantes')
