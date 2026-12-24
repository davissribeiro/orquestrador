"""Per-field cleaning of capability records. Works leaf by leaf so that one bad sentence never removes a sibling field.
A leaf is kept when it states a fact. Gaps ('not found', 'not shown in the snippet') are kept as explicit gaps in a separate list,
secondary-source claims are dropped, and research-process wording is trimmed off the end of mixed sentences."""
import re
SEC = re.compile(r'(?i)secund[a\u00e1]ri|datacamp|openrouter|relato de usu|aipricing|agregador|ai\.vi\.ki|testmuai|typingmind|opper ai|morphllm|litellm|university-365|manageengine|respan|sharkly|gradually')
GAP = re.compile(r'(?i)^(n\u00e3o (encontrad|exibid|dispon|publicad|confirmad|localizad|aparece(?:u|ram))|sem informa|lista completa .* n\u00e3o exibida|limite .* n\u00e3o encontrado)')
TAIL = re.compile(r'(?i)\s*[;,.]?\s*(?:linha espec\u00edfica[^;]*?|[^;]*?n\u00e3o (?:foi )?exibid[oa][^;]*?|[^;]*?n\u00e3o (?:foi )?encontrad[oa][^;]*?|[^;]*?nos? snippets?[^;]*?)(?:\(consultar [^)]*\))?\s*\.?$')
PROC = re.compile(r'(?i)snippet|truncad|nesta (?:consulta|rodada|verifica)|reverific|n\u00e3o p\u00f4de ser|mantido pendente|n\u00e3o exibid|n\u00e3o aparece(?:u|ram)|n\u00e3o localizad|n\u00e3o encontrad')
def leaves(v, path=()):
    if isinstance(v, dict):
        for k, w in v.items(): yield from leaves(w, path + (k,))
    elif isinstance(v, list):
        for i, w in enumerate(v): yield from leaves(w, path + (i,))
    elif v is not None and v != '': yield path, v if isinstance(v, str) else str(v)
def split_sentences(t):
    """Split on '.' or ';' followed by a capital letter or digit, but never inside parentheses."""
    out, depth, start = [], 0, 0
    for i, ch in enumerate(t):
        if ch == '(': depth += 1
        elif ch == ')': depth = max(0, depth - 1)
        elif ch in '.;' and depth == 0:
            rest = t[i + 1:]
            m = re.match(r'\s+(?=[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00c2\u00ca\u00d4\u00c3\u00d5(\d])', rest)
            if m:
                out.append(t[start:i + 1].strip()); start = i + 1 + m.end()
    out.append(t[start:].strip())
    return [x for x in out if x]
class _Split:
    def split(self, t): return split_sentences(t)
SPLIT = _Split()
CARRY = re.compile(r'(?i)\(?(conforme|registrad[oa] na|mantid[oa] da|herdad[oa] d[ae]) v[12]\b[^)]*|n\u00e3o reexibid[oa][^).;]*|n\u00e3o confirmad[oa] (?:especificamente )?(?:para|nos|nesta)[^).;]*')
# Process clauses that can be trimmed off a sentence without touching the fact it states.
PCLAUSE = re.compile(r"(?i)\s*[(,;]\s*(?:[^()]*?\b(?:snippets?|trechos?\s+(?:retornad|oficiais retornad)|n\u00e3o (?:foi |p\u00f4de ser )?(?:visível|exibid|reexibid|confirmad|encontrad|aparece(?:u|ram))|nesta (?:consulta|rodada|verifica\u00e7\u00e3o|revis\u00e3o)|v1|v2|A3_base_restante|mantid[oa]s? (?:por consist|pendente)|truncad)\b[^()]*?)\)")
PTAIL = re.compile(r"(?i)\s*[;:,]\s*[^;()]*?\b(?:n\u00e3o (?:foi |p\u00f4de ser )?(?:vis\u00edvel|exibid|reexibid|aparece(?:u|ram)|encontrad)|truncad)[^;()]*(?:\([^)]*\))?[^;()]*?\.?\s*$")
def _trim(t):
    """Remove process clauses (parenthesis or trailing clause) from a sentence that otherwise states a fact."""
    prev = None
    while prev != t:
        prev = t
        t = PCLAUSE.sub('', t)
        t = PTAIL.sub('', t)
    return t.strip().rstrip(';,: ').strip()
INHERIT = re.compile(r'(?i)\b(?:v1|v2|a3_base_restante)\b')
LABEL_ONLY = re.compile(r"(?i)^(?:corte de conhecimento|limite(?:s)? de (?:tamanho|upload)|saida m[a\u00e1]xima|tamanho de (?:arquivo|upload)|janela de contexto|pre[c\u00e7]os?|rate limits?)(?:,? (?:e|ou) [a-z\u00e0-\u00ff /\-]{3,50})*$")
def _empty(t):
    """True only for the two shapes seen in the research files: 'X: listado na v2' (a pointer to an earlier version, no value) and a bare
    list of field names such as 'Corte de conhecimento e limite de tamanho de arquivo/anexo'. A free sentence is never judged empty,
    because the Portuguese verbs it may use cannot be enumerated."""
    core = re.sub(r'\s+', ' ', t).strip().rstrip('.').strip()
    if re.search(r'(?i):\s*(listad[oa]|registrad[oa]|citad[oa]|mencionad[oa]) (na|no|em) v[12]\s*$', core): return True
    return bool(LABEL_ONLY.match(core)) and not re.search(r'\d|:', core)
def _one(t):
    """One sentence -> (kept, gap). Mixed sentences keep the fact and drop only the process clause."""
    if SEC.search(t): return '', ''
    if GAP.search(t) and not re.search(r'\d', t.split(':')[0] if ':' in t else ''): 
        return '', t
    if not PROC.search(t):
        return ('', t) if _empty(t) else (t, '')
    trimmed = _trim(t)
    if trimmed and _empty(trimmed): return '', t
    if trimmed and not PROC.search(trimmed) and len(trimmed) > 12:
        # a bare "X: v1/v2..." that lost everything after the colon is a gap, not a fact
        if re.search(r'[:\u2014\-]\s*$', trimmed): return '', t
        # the clause that was cut says the value came from an earlier version and was not seen again: keep the value, say so
        if INHERIT.search(t) and re.search(r'\d', trimmed) and 'n\u00e3o reconfirmado' not in trimmed:
            return trimmed.rstrip('. ') + ' (n\u00e3o reconfirmado nesta rodada).', t
        return trimmed, t
    m = re.match(r'^(?P<fact>[^()]{8,}?)\s*\((?P<why>[^)]*(?:v1|v2|reexib|reconfirm|snippet|consulta)[^)]*)\)\s*\.?$', t)
    if m and re.search(r'\d', m.group('fact')): return m.group('fact').strip() + ' (n\u00e3o reconfirmado nesta rodada)', t
    return '', t
def clean_leaf(text):
    """Splits a leaf into sentences and cleans each, so one process note never removes its neighbours. Returns (kept_text, gap_text)."""
    t = re.sub(r'\s+', ' ', text).strip()
    if not t: return '', ''
    kept, gaps = [], []
    for sent in SPLIT.split(t):
        k, g = _one(sent.strip())
        if k: kept.append(k.rstrip('. ;,:'))
        if g: gaps.append(g)
    return ('. '.join(kept) + ('.' if kept else '')), ' | '.join(gaps)
LABELS = {
 'tipo': 'Tipo', 'valoresThinkingTypeAceitos': 'Valores de thinking aceitos', 'betweenTools': 'Entre ferramentas', 'desativacao': 'Desativar o racioc\u00ednio',
 'parametroEffort': 'Par\u00e2metro de esfor\u00e7o', 'niveisEffortAceitos': 'N\u00edveis de esfor\u00e7o', 'effortPadrao': 'Esfor\u00e7o padr\u00e3o', 'effortPadraoApi': 'Esfor\u00e7o padr\u00e3o na API',
 'notaEffortApps': 'Nota sobre os apps', 'displayPadrao': 'Exibi\u00e7\u00e3o padr\u00e3o', 'thinkingPreservado': 'Racioc\u00ednio preservado', 'budgetTokens': 'Or\u00e7amento de tokens',
 'fastMode': 'Modo r\u00e1pido', 'niveisConfirmadosOficialmente': 'N\u00edveis confirmados', 'demaisNiveis': 'Demais n\u00edveis',
 'matrizFerramentas': '', 'web_search': 'Busca na web', 'web_fetch': 'Leitura de p\u00e1ginas', 'code_execution': 'Execu\u00e7\u00e3o de c\u00f3digo', 'computer_use': 'Uso de computador',
 'browser_use': 'Uso de navegador', 'mcp': 'Conector MCP', 'tool_search': 'Busca de ferramentas', 'structured_outputs': 'Sa\u00eddas estruturadas', 'outrosRecursos': 'Outros recursos',
 'usoForcadoDeFerramenta': 'Uso for\u00e7ado de ferramenta', 'apiPublica': 'API p\u00fablica', 'museCode': 'Muse Code',
 'contextoMaxTokens': 'Contexto m\u00e1ximo', 'api': 'API', 'planosPagosClaude': 'Planos pagos do Claude', 'saidaMaxTokens': 'Sa\u00edda m\u00e1xima', 'padrao': 'Padr\u00e3o',
 'batchApiBeta': 'Batch API (beta)', 'headerBatchBeta': 'Header do beta', 'corteConhecimento': 'Corte de conhecimento', 'confiavel': 'Confi\u00e1vel', 'treinamento': 'Treinamento',
 'precosOficiais': 'Pre\u00e7os', 'entrada': 'Entrada', 'saida': 'Sa\u00edda', 'cacheRead': 'Leitura de cache', 'cacheWrite5m': 'Escrita de cache (5 min)', 'cacheWrite1h': 'Escrita de cache (1 h)',
 'ate100kTokensEntrada': 'At\u00e9 100 mil tokens de entrada', 'acima100kTokensEntrada': 'Acima de 100 mil tokens de entrada', 'batchApiDesconto': 'Desconto Batch API', 'fastModeEntrada': 'Modo r\u00e1pido, entrada',
 'fastModeSaida': 'Modo r\u00e1pido, sa\u00edda', 'notaFastMode': 'Nota do modo r\u00e1pido', 'minTokensCacheavel': 'M\u00ednimo de tokens em cache', 'moeda': 'Moeda', 'modos': 'Modos', 'apiPayAsYouGo': 'API paga por uso',
 'assinaturaMuseCode': 'Assinatura do Muse Code', 'modalidadesEntrada': 'Entradas', 'modalidadesSaida': 'Sa\u00eddas', 'limitacoes': ''}
def _label(path):
    out = [LABELS.get(x, x) for x in path if not isinstance(x, int)]
    return ' / '.join(x for x in out if x)
PRICE_KEYS = {'entrada', 'saida', 'cacheRead', 'cacheWrite5m', 'cacheWrite1h', 'fastModeEntrada', 'fastModeSaida'}
def _format_number(path, text):
    """Prices and token limits arrive as bare numbers ('2.0', '128000'); write them the way a person reads them."""
    names = [p for p in path if not isinstance(p, int)]
    if not names or not re.fullmatch(r'\d+(\.\d+)?', text.strip()): return text
    if names[0] == 'precosOficiais' and names[-1] in PRICE_KEYS:
        return 'US$ ' + f'{float(text):.2f}'.replace('.', ',') + ' por 1 milh\u00e3o de tokens'
    if names[0] in ('contextoMaxTokens', 'saidaMaxTokens') or names[-1] in ('api', 'padrao', 'batchApiBeta'):
        n = int(float(text)); return f'{n:,}'.replace(',', '.') + ' tokens' if n >= 1000 else text
    return text
def render(value):
    """Flatten a nested value into readable text. Items of the same list are joined with commas, other leaves become 'label: value'.
    Process notes are dropped; the dropped gap text is returned separately."""
    groups, order, gaps = {}, [], []
    for path, text in leaves(value):
        text = _format_number(path, text)
        k, g = clean_leaf(text)
        lab = _label(path)
        if k:
            if lab not in groups: groups[lab] = []; order.append(lab)
            groups[lab].append(k.rstrip('. ;,:'))
        if g: gaps.append((lab + ': ' if lab else '') + g)
    parts = []
    for lab in order:
        items = groups[lab]
        joined = ', '.join(items) if len(items) > 1 and all(len(i) < 40 for i in items) else '; '.join(items)
        parts.append((lab + ': ' if lab else '') + joined)
    return '. '.join(x.rstrip('. ;,:') for x in parts) + ('.' if parts else ''), gaps
