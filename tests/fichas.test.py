"""Unit tests for the per-field cleaner. These guard the v0.9.2 regression: a process note must never remove a neighbouring fact."""
import json, re, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from fichas_lib import render, clean_leaf, leaves
root = Path(__file__).resolve().parent.parent
def eq(a, b, m): assert a == b, f'{m}: {a!r} != {b!r}'
def has(t, s, m): assert s in t, f'{m}: faltou {s!r} em {t[:160]!r}'
def no(t, s, m): assert s not in t, f'{m}: sobrou {s!r}'
# 1. a mixed sentence keeps the fact and drops only the process clause
k, g = clean_leaf('Fam\u00edlia existe na API (web_search_20250305; filtragem din\u00e2mica em Claude 4.6+); linha espec\u00edfica por modelo n\u00e3o exibida no snippet (consultar Models API).')
has(k, 'web_search_20250305', 'fato mantido'); has(k, 'Claude 4.6+', 'par\u00eantese com dado mantido'); no(k, 'snippet', 'processo removido'); assert g
# 2. a sentence with a value inherited from an earlier version keeps the value and says so
k, g = clean_leaf('Corte de conhecimento: mar\u00e7o de 2026 (conforme v1/v2; trecho n\u00e3o reexibido nesta consulta).')
has(k, 'mar\u00e7o de 2026', 'valor herdado mantido'); has(k, 'n\u00e3o reconfirmado', 'sinalizado')
# 3. a pure gap is dropped and reported
k, g = clean_leaf('Limite de tamanho de upload de arquivo/PDF n\u00e3o encontrado nos snippets desta verifica\u00e7\u00e3o.'); eq(k, '', 'lacuna pura'); assert g
# 4. a label with no value is a gap
k, g = clean_leaf('URL context: listado na v2.'); eq(k, '', 'r\u00f3tulo sem valor'); assert g
k, g = clean_leaf('Corte de conhecimento e limite de tamanho de arquivo/anexo.'); eq(k, '', 'r\u00f3tulo sem valor 2')
# 5. secondary-source sentences are dropped, official ones around them are kept
k, g = clean_leaf('Janela de contexto: 1M tokens. Fonte secund\u00e1ria (DataCamp) aponta fraqueza em racioc\u00ednio espacial. Sa\u00edda: texto.')
has(k, 'Janela de contexto', 'oficial antes'); has(k, 'Sa\u00edda: texto', 'oficial depois'); no(k, 'DataCamp', 'secund\u00e1ria fora')
# 6. a number inside a sentence with process wording is not lost
k, g = clean_leaf('Pre\u00e7o confirmado na tabela oficial: sa\u00edda no pico US$ 1,20 por 1M tokens; os valores literais de cache n\u00e3o apareceram no snippet.')
has(k, 'US$ 1,20', 'n\u00famero preservado'); no(k, 'snippet', 'processo fora')
# 7. nested records: one empty leaf does not erase its siblings
t, g = render({'niveisEffortAceitos': ['low', 'medium', 'high', 'xhigh', 'max'], 'effortPadraoApi': 'high', 'notaEffortApps': "v1 indicou padr\u00e3o 'medium'; este snippet confirmou apenas 'high'."})
has(t, 'N\u00edveis de esfor\u00e7o: low, medium, high, xhigh, max', 'lista agrupada'); has(t, 'Esfor\u00e7o padr\u00e3o na API: high', 'irm\u00e3o mantido'); assert len(g) == 1
# 8. the recovered Lot 3 record no longer loses its main fields (regression for v0.9.2)
d = json.loads((root / 'pesquisa/A_capacidades_3_v3_recuperado.json').read_text(encoding='utf-8'))['registros']
by = {r['variante']: r for r in d}
raw = lambda v: len(json.dumps(v, ensure_ascii=False))
for name, field, minimum in (('Claude Opus 5.5', 'ferramentas', .55), ('Claude Sonnet 5.5', 'raciocinio', .6), ('Claude Haiku 5.5', 'ferramentas', .55)):
    t, g = render(by[name][field]); assert len(t) >= minimum * raw(by[name][field]) * .6, f'{name}/{field}: s\u00f3 {len(t)} de {raw(by[name][field])}'
t, g = render(by['Muse Wonder Full']['raciocinio']); has(t, 'max', 'Muse Wonder Full mant\u00e9m o n\u00edvel max')
t, g = render(by['Claude Opus 5.5']['ferramentas']); has(t, 'Sa\u00eddas estruturadas', 'structured outputs'); has(t, 'Uso de computador', 'computer use')
# 9. over all lots: no capability field ends up empty while its raw value carries a number or a list of items
lots = ['A_capacidades_1_v3.json', 'A_capacidades_2_v4.json', 'A_capacidades_3_v4.json', 'A_capacidades_4_v3.json']
lost = []
for f in lots:
    for r in json.loads((root / 'pesquisa' / f).read_text(encoding='utf-8'))['capacidades']:
        for k in ('raciocinio', 'ferramentas', 'limitacoes'):
            raw_t = r.get(k) or ''
            t, g = render(raw_t)
            if raw_t and not t and re.search(r'\d|suportad|dispon', raw_t, re.I) and not re.search(r'^(n\u00e3o encontrad|n\u00e3o dispon)', raw_t.strip(), re.I): lost.append((r['variante'], k, raw_t[:80]))
assert not lost, lost
# 10. no stray punctuation is left at the end of a rendered item (regression seen in the v0.9.3 screenshot)
out, _ = render({'outrosRecursos': ['Per-message effort (beta);', 'Mid-conversation system messages;', 'Compact on demand (beta);']})
assert ';.' not in out and ',.' not in out and ':.' not in out, out
out, _ = render({'nuvensEApis': 'Claude API; Amazon Bedrock (bedrock-runtime e bedrock-mantle);'}); assert ';.' not in out, out
print('OK fichas: 9 grupos de testes do limpador')
