// AI suggestion for one plan step (v1.0, revised in v1.2). Pure functions: no DOM, no network.
// v1.2: "enough" is judged only head to head with the strongest AI; one cell per benchmark (each AI at the effort declared in its
// access, or at its best published effort, said on screen); the step type is read only from its own title and objective; the choice among
// AIs that are enough follows where the step runs, the quota of each access, continuity, your experience and, last, the price.
// Rules (docs/DECISOES.md):
//  1. Eligibility comes first: only the person's own accesses, with a known variant and an availability that allows use.
//  2. The step gets a type of work (from its text, or chosen by the person). The type points to the benchmarks that measure it.
//  3. Scores are never mixed. Two variants are compared only inside one benchmark, one version, one reasoning effort ("cell").
//  4. A cell needs at least two of the person's variants measured in it. Only independent measurements rank; costs and speeds never rank.
//  5. No single number: the answer shows how many benchmarks agree. Without a valid cell the answer is "sem evidência suficiente".
//  6. Not measured is not bad: it is listed apart. A single eligible AI is "única opção elegível", not "melhor".
import {variantKey} from './evidence.js';
import {TOOLS} from './tools-list.js';
export const toolName = id => (TOOLS.find(t => t[0] === id) || [])[1] || '';

const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const GENERAL = 'Capacidade geral e alinhamento';
const C = {
  code: 'Programa\u00e7\u00e3o e engenharia de software', ui: 'Interfaces, design e web', agents: 'Agentes, ferramentas e automa\u00e7\u00e3o', docs: 'Documentos, arquivos e trabalho de conhecimento',
  long: 'Documentos longos e mem\u00f3ria', write: 'Revis\u00e3o e escrita de texto', reason: 'Racioc\u00ednio, conhecimento e ci\u00eancia', data: 'Dados e pesquisa', mobile: 'Aplicativos para celular', media: 'Imagem e v\u00eddeo', general: GENERAL,
};
export const CATEGORY_NAMES = Object.values(C);
// Planner step categories (js/analyzer.js labels) -> types of work.
const FROM_STEP = {frontend: [C.ui], design: [C.ui], backend: [C.code], mobile: [C.mobile, C.code], image: [C.media], video: [C.media], integration: [C.agents], research: [C.data], data: [C.data], documents: [C.docs], writing: [C.write],
  reasoning: [C.reason], planning: [C.docs, C.reason], files: [C.docs], audit: [C.code]};
// Words in the step text that point to a type of work. Each hit counts; the best two types are kept.
const WORDS = [
  [C.mobile, /\b(android|ios|apk|celular|mobile|aplicativo movel|play store)\b/],
  [C.long, /\b(documentos? longos?|capitulos?|livro|muitas paginas|\d{2,} paginas|base grande|contexto longo|memoria)\b/],
  [C.write, /\b(revis(ar|ao)|gramatica\w*|ortograf\w*|redigir|reescrever|escrever|redacao|texto|artigo|traduz\w*|copy)\b/],
  [C.media, /\b(imagem|imagens|video|videos|logo|icone|ilustracao|foto)\b/],
  [C.ui, /\b(interface|tela|telas|layout|ux|ui|design|frontend|front-end|pagina|site|visual|usabilidade|responsiv\w*)\b/],
  [C.code, /\b(codigo|programa\w*|implementa\w*|desenvolv\w*|api|banco de dados|backend|back-end|arquitetura|tecnico|tecnologi\w*|stack|teste|testes|bug|refator\w*|script|build|publica\w*|deploy)\b/],
  [C.agents, /\b(mcp|automa\w*|integra\w*|agente|ferramentas?|navegador|fluxo de trabalho|workflow|conector\w*)\b/],
  [C.data, /\b(pesquisa\w*|levantar|fontes|referencias|dados|analise de dados|planilha|metricas|estatistic\w*)\b/],
  [C.docs, /\b(documento|docx|word|excel|xlsx|pdf|relatorio|requisitos|escopo|criterios|especifica\w*|planejamento|checklist|plano)\b/],
  [C.reason, /\b(raciocin\w*|logica|calculo|decisao|analise|avaliar|justificar|prova|matematica)\b/],
];
export function detectCategories(step, project) {
  const text = fold([step?.title, step?.description].filter(Boolean).join(' '));
  const score = new Map(), why = new Map();
  const add = (cat, n, reason) => { score.set(cat, (score.get(cat) || 0) + n); if (!why.has(cat)) why.set(cat, reason); };
  for (const cat of FROM_STEP[step?.category] || []) add(cat, 2, 'tipo da etapa no planejamento');
  for (const [cat, re] of WORDS) { const m = text.match(new RegExp(re.source, 'g')); if (m) { const words = [...new Set(m)]; add(cat, 1 + Math.min(3, words.length), `palavras do t\u00edtulo e do objetivo: ${words.slice(0, 3).join(', ')}`); } }
  const ranked = [...score].sort((a, b) => b[1] - a[1]);
  return (ranked.length ? ranked.slice(0, 2) : [[C.general, 0]]).map(([name]) => ({name, why: why.get(name) || 'sem sinais claros no texto; usando a capacidade geral'}));
}

// ---------- complexity of the step ----------
// "Power should match need": a heavy AI is not spent on a light step. The need is a rough reading of the step text, never a measurement.
// The person can set it by hand on the step; the screen says how it was read.
export const COMPLEXITY = {simple: 'Simples', medium: 'Intermedi\u00e1ria', complex: 'Complexa'};
const SIMPLE_RE = /\b(documentar|documentacao|readme|preparar a entrega|publicar|formatar|organizar|listar|resumir|resumo|revisar|ortograf\w*|gramatic\w*|traduz\w*|renomear|checklist|configurar|preparar o projeto|ambiente de desenvolvimento|instalar|copiar|converter|pesquisar requisitos|levantar)\b/g;
const COMPLEX_RE = /\b(arquitetura|arquitetar|funcionalidade principal|integrar|integracao|depurar|depuracao|algoritmo|seguranca|vulnerabilidade\w*|refator\w*|otimiz\w*|desempenho|concorrenc\w*|criptograf\w*|motor|modelagem de dados|validar o fluxo completo)\b/g;
export function detectComplexity(step) {
  // v1.2.2: the step that writes the plan decides the quality of every other step; it gets the strongest AI.
  // v1.3: this wins over a difficulty filled by the plan itself (the Budgex test showed the scope step read as intermediate).
  if (step?.planStep === 'sim') return {level: 'complex', chosen: false, why: 'etapa que gera o plano do projeto: a qualidade de todas as outras depende dela'};
  if (COMPLEXITY[step?.complexity]) return {level: step.complexity, chosen: true, why: 'definida na etapa (por voc\u00ea ou pelo plano)'};
  // Only the title and the objective: a deliverable such as "draft for review" says nothing about how hard the step is.
  const text = fold([step?.title, step?.description].filter(Boolean).join(' '));
  const cx = [...new Set(text.match(COMPLEX_RE) || [])], sm = [...new Set(text.match(SIMPLE_RE) || [])];
  if (cx.length) return {level: 'complex', chosen: false, why: `palavras que indicam trabalho dif\u00edcil: ${cx.slice(0, 3).join(', ')}`};
  if (sm.length) return {level: 'simple', chosen: false, why: `palavras que indicam trabalho leve: ${sm.slice(0, 3).join(', ')}`};
  return {level: 'medium', chosen: false, why: 'sem sinais claros; assumi intermedi\u00e1ria'};
}
// How close to the cell leader still counts as "enough", by the scale of the benchmark. Points are 0-100 scores; ratings are Elo-like.
export const TOLERANCE = {points: {simple: 12, medium: 6, complex: 1.5}, rating: {simple: 120, medium: 60, complex: 15}};
export const scaleOfCell = cell => Math.max(...cell.ranked.map(r => Math.abs(Number(r.score)) || 0)) >= 500 ? 'rating' : 'points';
export const toleranceFor = (cells, level) => { const kinds = new Set(cells.map(scaleOfCell)); return {points: kinds.has('points') ? TOLERANCE.points[level] : null, rating: kinds.has('rating') ? TOLERANCE.rating[level] : null}; };

// ---------- accesses ----------
const AVAIL = {'Dispon\u00edvel': 'ok', 'Cota baixa': 'low', 'Desconhecida': 'unknown', 'Cota esgotada': 'out', 'Sem acesso': 'none'};
const AVAIL_RANK = {ok: 0, low: 1, unknown: 2, out: 3, none: 4};
// Quota of an access, as the person sees it (v1.2). No number is invented: it is only an order.
export const QUOTAS = ['Folgada', 'Normal', 'Escassa'];
// Where a step runs (v1.2). Only "repo" filters: a step that works inside a repository needs an access with a code tool.
export const SURFACES = {chat: 'Chat', repo: 'Agente no reposit\u00f3rio', web: 'Pesquisa na web', files: 'Arquivos ou documentos longos'};
export const surfaceFromText = t => { const k = fold(t).replace(/\s+/g, ' ').trim(); if (!k) return ''; if (SURFACES[k]) return k; const hit = Object.entries(SURFACES).find(([, v]) => fold(v) === k); if (hit) return hit[0];
  if (/reposit|agente|codigo/.test(k)) return 'repo'; if (/web|pesquis|internet/.test(k)) return 'web'; if (/arquiv|document|longo/.test(k)) return 'files'; if (/chat|conversa/.test(k)) return 'chat'; return ''; };
// Reasoning effort written in the access, read as the effort names the sources use. Free text stays free: unknown text means "not declared".
const EFFORTS = [['xhigh', /\b(xhigh|x-high|extra high|muito alto|extra alto)\b/], ['max', /\b(max|maximo|maxima)\b/], ['high', /\b(high|alto|alta)\b/], ['medium', /\b(medium|medio|media)\b/], ['low', /\b(low|baixo|baixa)\b/], ['minimal', /\b(minimal|minimo|minima)\b/]];
export const effortOf = text => { const t = fold(text); for (const [e, re] of EFFORTS) if (re.test(t)) return e; return ''; };
const accessText = m => [m.name || 'Variante n\u00e3o informada', m.platform, m.plan, m.accessLabel, toolName(m.tool)].filter(Boolean).join(' / ');
const NEEDS = [['arquivos', /\b(arquivo|arquivos|docx|xlsx|pdf|planilha|documento|upload|anexo)\w*/, /arquiv|file|document|upload|anex|leitur/i], ['pesquisa na web', /\b(pesquis\w*|web|internet|fontes oficiais|referencias externas)\b/, /web|busca|pesquis|search|navega|browse|internet/i]];
export function needsOf(step) {
  const text = fold([step?.title, step?.description, step?.deliverable, step?.inputs, step?.inputFiles, step?.outputFiles].filter(Boolean).join(' '));
  return NEEDS.filter(([, re]) => re.test(text)).map(([name, , have]) => ({name, have}));
}
export function candidatesOf(models, ev, step) {
  const known = new Set((ev?.capabilities || []).map(c => variantKey(c.variant))), needs = needsOf(step), price = new Map((ev?.capabilities || []).filter(c => Number.isFinite(c.outputPriceUsd)).map(c => [variantKey(c.variant), c.outputPriceUsd]));
  const groups = new Map(), excluded = [], noVariant = [], notes = [];
  const repo = step?.surface === 'repo', anyTool = (models || []).some(m => String(m.name || '').trim() && m.tool && !['out', 'none'].includes(AVAIL[m.availability]));
  if (repo && !anyTool) notes.push('Esta etapa roda num reposit\u00f3rio, mas nenhum acesso dispon\u00edvel informa uma ferramenta de c\u00f3digo. Informe em Meus modelos a ferramenta de cada acesso (Claude Code, Codex e outras).');
  for (const m of models || []) {
    const state = AVAIL[m.availability] || 'unknown', label = accessText(m);
    if (!String(m.name || '').trim()) { noVariant.push({label, reason: 'Variante n\u00e3o informada (modo Autom\u00e1tico): n\u00e3o d\u00e1 para avaliar.'}); continue; }
    if (state === 'out' || state === 'none') { excluded.push({label, variant: m.name, reason: state === 'out' ? 'Cota esgotada.' : 'Sem acesso.'}); continue; }
    if (repo && anyTool && !m.tool) { excluded.push({label, variant: m.name, reason: 'A etapa roda no reposit\u00f3rio e este acesso n\u00e3o informa ferramenta de c\u00f3digo.'}); continue; }
    const warnings = [];
    if (state === 'low') warnings.push('Cota baixa.');
    if (state === 'unknown') warnings.push('Disponibilidade desconhecida.');
    if (m.quota === 'Escassa') warnings.push('Cota escassa: guardada para etapas complexas.');
    if (String(m.tools || '').trim()) for (const n of needs) if (!n.have.test(m.tools)) warnings.push(`As ferramentas cadastradas n\u00e3o citam ${n.name}; confira.`);
    const key = variantKey(m.name), g = groups.get(key) || {key, variant: m.name, inCatalog: known.has(key), price: price.has(key) ? price.get(key) : null, accesses: [], efforts: new Set()};
    const prof = (ev?.tools || []).find(t => t.id === m.tool);
    if (prof) {
      if (/encerr/i.test(prof.status || '')) warnings.push(prof.status);
      if (prof.profile && prof.modelsInCatalog?.length && !prof.modelsPartial && !prof.modelsInCatalog.some(n => variantKey(n) === key)) warnings.push(`A lista de modelos pesquisada para ${prof.name} n\u00e3o inclui ${m.name}; a lista pode estar incompleta. Confira se ela est\u00e1 dispon\u00edvel no seu plano.`);
    }
    const effort = effortOf(m.reasoning); if (effort) g.efforts.add(effort);
    g.accesses.push({id: m.id, label, state, warnings, tool: m.tool || '', quota: QUOTAS.includes(m.quota) ? m.quota : '', effort}); groups.set(key, g);
  }
  // Quota pressure of an access: availability first (available 0, unknown 1, low 2), then the quota the person declared (Folgada a bit less, Escassa much more).
  const pressure = a => ({ok: 0, unknown: 1, low: 2}[a.state] ?? 1) + ({Folgada: -0.5, Normal: 0, Escassa: 2}[a.quota] ?? 0);
  const candidates = [...groups.values()].map(g => { const accesses = g.accesses.sort((a, b) => pressure(a) - pressure(b) || AVAIL_RANK[a.state] - AVAIL_RANK[b.state]); return {...g, efforts: [...g.efforts], accesses, pressure: pressure(accesses[0])}; });
  return {candidates, excluded, noVariant, notes};
}

// ---------- evidence ----------
const NOT_QUALITY = /(^|-)(cost|time|speed|latency|cache|first-answer|output-speed)(-|$)|custo/;
const NOT_QUALITY_UNIT = /usd|min\/|^s$|tok\/s|ms\//i;
export const isRankable = (b, m) => !!b && m.independence === 'Terceiro independente' && !NOT_QUALITY.test(b.id) && !NOT_QUALITY_UNIT.test(m.unit || '');
export function benchmarksFor(ev, category) {
  const ids = new Set(); for (const t of ev?.taskTypes || []) if (t.category === category) for (const i of t.benchmarkIds || []) ids.add(i);
  return [...ids];
}
const effortLabel = r => String(r || 'n\u00e3o informado').toLowerCase();
// v1.2: one cell per benchmark and version. Each AI enters with the effort declared in its access when the source measured it;
// otherwise with its best published effort, and the row says which effort that was. The source publishes all of them in one table.
export function buildCells(ev, candidates, categories) {
  const byId = new Map((ev?.benchmarks || []).map(b => [b.id, b])), src = new Map((ev?.sources || []).map(s => [s.id, s]));
  const keys = new Set(candidates.map(c => c.key)), toolsOf = new Map(candidates.map(c => [c.key, new Set(c.accesses.map(a => a.tool).filter(Boolean))])), effortsOf = new Map(candidates.map(c => [c.key, new Set(c.efforts || [])]));
  const cells = [], skipped = [], seen = new Set();
  for (const cat of categories) for (const id of benchmarksFor(ev, cat)) {
    if (seen.has(id)) continue; seen.add(id);
    const b = byId.get(id); if (!b) continue;
    const all = (ev.measurements || []).filter(m => m.benchmarkId === id && keys.has(variantKey(m.variant)) && isRankable(b, m));
    if (!all.length) continue;
    // A measurement made inside a tool counts only for an access that declares that same tool. Nothing is assumed.
    const ms = all.filter(m => !m.tool || toolsOf.get(variantKey(m.variant)).has(m.tool)), dropped = all.filter(m => m.tool && !toolsOf.get(variantKey(m.variant)).has(m.tool));
    const per = new Map(); for (const m of ms) { const k = variantKey(m.variant); (per.get(k) || per.set(k, []).get(k)).push(m); }
    const pick = new Map();
    for (const [k, list] of per) {
      const declared = effortsOf.get(k), match = list.filter(m => declared.has(effortLabel(m.reasoning)));
      const pool = match.length ? match : list, best = pool.reduce((a, c) => c.score > a.score ? c : a);
      pick.set(k, {m: best, declared: match.length > 0});
    }
    if (pick.size < 2) {
      const list = [...new Set(all.map(m => `${m.variant}${m.tool ? ' (' + toolName(m.tool) + ')' : ''}`))];
      const needsTool = dropped.length > 0 && new Set(all.map(m => variantKey(m.variant))).size >= 2;
      skipped.push({benchmarkId: id, name: b.name, version: b.version, needsTool, variants: [...new Set(all.map(m => m.variant))],
        reason: needsTool ? `Este benchmark mede a IA dentro de uma ferramenta. Entre as suas IAs foram medidas: ${list.slice(0, 6).join('; ')}${list.length > 6 ? '\u2026' : ''}. Informe em Meus modelos a ferramenta com que voc\u00ea usa cada uma para compar\u00e1-las.` : 'S\u00f3 uma das suas IAs foi medida neste benchmark.'});
      continue;
    }
    const ranked = [...pick.values()].sort((a, c) => c.m.score - a.m.score).map(({m, declared}) => ({key: variantKey(m.variant), variant: m.variant, score: m.score, unit: m.unit, date: m.date, url: m.sourceUrl, tool: m.tool || '', effort: effortLabel(m.reasoning), declared}));
    const efforts = [...new Set(ranked.map(r => r.effort))];
    cells.push({benchmarkId: id, name: b.name, version: b.version, source: src.get(b.sourceId)?.name || b.sourceId, category: cat, reasoning: efforts.join(', '), mixedEffort: efforts.length > 1, partialEffort: efforts.every(e => e === 'n\u00e3o informado'), ranked, family: b.family || b.id,
      conflictNote: b.conflictNote || '', measuresTool: !!ranked.some(r => r.tool), agentDependent: !ranked.some(r => r.tool) && /agente|ambiente/i.test(src.get(b.sourceId)?.comparability || '')});
  }
  return {cells, skipped};
}

const SMALL_GAP = 0.02;
const norm = s => fold(s).replace(/\s+/g, ' ').trim();
export function recommend({step, project, models, ev, previous = null, category = '', experiences = []}) {
  const detected = detectCategories(step, project);
  const chosen = CATEGORY_NAMES.includes(category) ? category : (CATEGORY_NAMES.includes(step?.taskCategory) ? step.taskCategory : '');
  const categories = chosen ? [{name: chosen, why: category ? 'escolhido por voc\u00ea' : 'definido na etapa (por voc\u00ea ou pelo plano)'}] : detected;
  const {candidates, excluded, noVariant, notes: accNotes} = candidatesOf(models, ev, step);
  const base = {complexity: detectComplexity(step), categories, detected, chosen: !!chosen, excluded, noVariant, candidates, cells: [], skipped: [], notes: [...accNotes], warnings: [], leader: null, alternatives: [], unmeasured: [], surface: step?.surface || ''};
  const finish = out => decide({...out, plannerOpinion: plannerOpinion(step, out)}, {previous, models, experiences});
  if (!candidates.length) return finish({...base, status: 'sem-candidatos', headline: step?.surface === 'repo' && accNotes.length ? 'Nenhuma IA eleg\u00edvel para trabalhar no reposit\u00f3rio. Informe a ferramenta de c\u00f3digo dos seus acessos em Meus modelos.' : 'Nenhuma IA eleg\u00edvel. Cadastre acessos dispon\u00edveis, com a variante, em Meus modelos.'});
  const inCat = candidates.filter(c => c.inCatalog), outCat = candidates.filter(c => !c.inCatalog);
  if (outCat.length) base.notes.push(`Fora do cat\u00e1logo, sem como avaliar: ${outCat.map(c => c.variant).join(', ')}.`);
  if (candidates.length === 1) return finish({...base, status: 'unica-opcao', leader: {...candidates[0], wins: 0, cells: 0}, headline: `\u00danica op\u00e7\u00e3o eleg\u00edvel: ${candidates[0].variant}. N\u00e3o \u00e9 uma compara\u00e7\u00e3o: \u00e9 a \u00fanica IA dispon\u00edvel com variante cadastrada.`});
  let built = buildCells(ev, inCat, categories.map(c => c.name)), usedGeneral = false;
  if (!built.cells.length && !categories.some(c => c.name === GENERAL)) { const g = buildCells(ev, inCat, [GENERAL]); if (g.cells.length) { built = {cells: g.cells, skipped: [...built.skipped, ...g.skipped]}; usedGeneral = true; } }
  const {cells, skipped} = built;
  const out = {...base, cells, skipped};
  if (usedGeneral) out.notes.push('N\u00e3o h\u00e1 benchmark espec\u00edfico deste tipo de trabalho com duas das suas IAs. Usei a evid\u00eancia geral, que n\u00e3o mede este tipo de tarefa.');
  const toolCells = cells.filter(c => c.measuresTool);
  if (new Set(cells.map(c => c.benchmarkId)).size > new Set(cells.map(c => c.family || c.benchmarkId)).size) out.notes.push('Alguns benchmarks compartilham tarefas (o AA Coding Agent Index inclui o FrontierCode-AA e o Terminal-Bench). Contei cada fam\u00edlia como uma fonte s\u00f3 para o n\u00edvel de evid\u00eancia.');
  if (toolCells.length) out.notes.push('Estas notas s\u00e3o da IA dentro da ferramenta que voc\u00ea informou no acesso (por exemplo, Claude Code ou Codex), n\u00e3o do modelo sozinho.');
  const needTool = skipped.filter(x => x.needsTool);
  if (needTool.length) out.notes.push(`H\u00e1 placares de agentes de c\u00f3digo com as suas IAs (${needTool.map(x => x.name).slice(0, 3).join(', ')}), mas voc\u00ea n\u00e3o informou a ferramenta de cada acesso. Informe em Meus modelos para us\u00e1-los.`);
  if (!toolCells.length && (categories.some(c => [C.code, C.mobile].includes(c.name)) || cells.some(c => c.agentDependent))) out.notes.push('As notas de programa\u00e7\u00e3o costumam depender do agente ou da ferramenta (o app, o Codex, o Claude Code) e n\u00e3o s\u00f3 do modelo. O aplicativo n\u00e3o sabe qual voc\u00ea vai usar.');
  if (cells.some(c => c.mixedEffort)) out.notes.push('Nem todas as IAs foram medidas com o mesmo esfor\u00e7o de racioc\u00ednio. Cada uma entra com o esfor\u00e7o informado no seu acesso, quando a fonte o mediu, ou com o melhor esfor\u00e7o publicado; a tabela mostra qual. Informe o modo de racioc\u00ednio em Meus modelos para comparar o que voc\u00ea usa.');
  const measured = new Set(cells.flatMap(c => c.ranked.map(r => r.key)));
  out.unmeasured = inCat.filter(c => !measured.has(c.key)).map(c => c.variant);
  if (!cells.length) return finish({...out, status: 'sem-evidencia', headline: 'Sem evid\u00eancia suficiente para este tipo de trabalho: nenhum benchmark mediu pelo menos duas das suas IAs. Isso n\u00e3o significa que alguma seja ruim.'});
  const stat = new Map(inCat.filter(c => measured.has(c.key)).map(c => [c.key, {...c, wins: 0, cells: 0, rankSum: 0}]));
  for (const cell of cells) cell.ranked.forEach((r, i) => { const s = stat.get(r.key); s.cells++; s.rankSum += i + 1; if (i === 0) s.wins++; });
  // v1.2: more wins first. A rate alone put an AI that won 1 of 1 ahead of one that won 3 of 5.
  const ranked0 = [...stat.values()].sort((a, b) => b.wins - a.wins || b.wins / b.cells - a.wins / a.cells || a.rankSum / a.cells - b.rankSum / b.cells || a.variant.localeCompare(b.variant, 'pt-BR'));
  // v1.2.2: head to head first. Each benchmark measures a different set of AIs, so an AI can beat every other one directly and still
  // win fewer than half of all results. That AI is the leader (Condorcet winner); a split only exists when nobody beats everybody.
  const h2h = (a, b) => { const both = cells.filter(c => c.ranked.some(r => r.key === a.key) && c.ranked.some(r => r.key === b.key)); const w = both.filter(c => c.ranked.findIndex(r => r.key === a.key) < c.ranked.findIndex(r => r.key === b.key)).length; return both.length ? Math.sign(w * 2 - both.length) : 0; };
  const winner = ranked0.find(a => ranked0.every(b => b.key === a.key || h2h(a, b) > 0));
  const order = winner ? [winner, ...ranked0.filter(o => o.key !== winner.key)] : ranked0;
  const bench = new Set(cells.map(c => c.family || c.benchmarkId)).size, top = order[0];
  const topWins = cells.filter(c => c.ranked[0].key === top.key), smallGaps = topWins.length > 0 && topWins.every(c => (c.ranked[0].score - c.ranked[1].score) / Math.max(Math.abs(c.ranked[0].score), 1) < SMALL_GAP);
  const tie = !winner && order.length > 1 && order[1].wins === top.wins && order[1].rankSum / order[1].cells === top.rankSum / top.cells;
  const beaten = order.slice(1).filter(o => h2h(top, o) > 0);
  let status;
  if (bench === 1) status = 'limitada';
  else if (top.wins === cells.length && !tie) status = 'forte';
  else if ((winner || top.wins > cells.length / 2) && !tie) status = 'moderada';
  else status = 'divergente';
  if (status === 'forte' && smallGaps) status = 'moderada';
  if (smallGaps && status !== 'divergente') out.notes.push('As diferen\u00e7as para o segundo colocado s\u00e3o pequenas (menos de 2%). N\u00e3o h\u00e1 margem de erro publicada, ent\u00e3o trate como pr\u00f3ximo de empate.');
  if (cells.every(c => c.partialEffort)) out.notes.push('As fontes n\u00e3o informam o esfor\u00e7o de racioc\u00ednio dessas medi\u00e7\u00f5es. A compara\u00e7\u00e3o \u00e9 entre as notas publicadas, sem poder confirmar que o esfor\u00e7o foi igual.');
  const names = [...new Set(topWins.map(c => `${c.name}${c.version && !/^n\u00e3o/.test(c.version) && !c.name.includes(c.version) ? ' ' + c.version : ''}`))];
  const headlines = {
    forte: `${top.variant} lidera em todos os ${cells.length} resultados comparados (${bench} benchmarks).`,
    moderada: top.wins === cells.length ? `${top.variant} lidera em todos os ${cells.length} resultados comparados (${bench} benchmarks), mas a evid\u00eancia n\u00e3o \u00e9 forte: veja as observa\u00e7\u00f5es.` : `${top.variant} lidera em ${top.wins} de ${cells.length} resultados comparados (${bench} benchmarks)${beaten.length === order.length - 1 ? ' e vence cada uma das outras nos confrontos diretos' : '. H\u00e1 diverg\u00eancia: veja a an\u00e1lise'}.`,
    limitada: `${top.variant} aparece \u00e0 frente em ${names[0] || 'um benchmark'}. Evid\u00eancia limitada${cells.some(c => c.category === categories[0].name) || chosen ? ': \u00e9 um benchmark s\u00f3' : ', indireta ou com poucos benchmarks'}.`,
    divergente: `Os benchmarks divergem: n\u00e3o h\u00e1 uma IA clara. ${order.slice(0, 3).map(o => `${o.variant} (${o.wins} de ${cells.length})`).join(', ')}.`,
  };
  const direct = cells.some(c => c.category === categories[0].name) || !!chosen;
  if (!direct && !usedGeneral) {
    const none = benchmarksFor(ev, categories[0].name).length === 0;
    out.notes.unshift(none ? `Nenhum benchmark p\u00fablico mede \u201c${categories[0].name}\u201d no cat\u00e1logo. A evid\u00eancia abaixo \u00e9 de \u201c${cells[0].category}\u201d e \u00e9 indireta.` : `Para \u201c${categories[0].name}\u201d n\u00e3o h\u00e1 benchmark com duas das suas IAs. A evid\u00eancia abaixo \u00e9 de \u201c${cells[0].category}\u201d e \u00e9 indireta.`);
    out.indirect = true;
    if (status === 'forte') status = 'moderada'; else if (status === 'moderada') status = 'limitada';
  }
  if (usedGeneral) {
    out.indirect = true; out.status = 'sem-evidencia'; out.leader = null; out.alternatives = [];
    out.reference = {status, leader: status === 'divergente' ? null : top, alternatives: order.slice(0, 4), cells: cells.length, wins: top.wins}; out.contenders = order;
    out.headline = `Sem evid\u00eancia suficiente para este tipo de trabalho: nenhum benchmark mede \u201c${categories[0].name}\u201d com duas das suas IAs. Isso n\u00e3o significa que alguma seja ruim.${status === 'divergente' ? '' : ` Como refer\u00eancia geral, que n\u00e3o mede este tipo de tarefa, ${top.variant} est\u00e1 \u00e0 frente em ${top.wins} de ${cells.length} resultados de benchmarks gerais.`}`;
    return finish(out);
  }
  out.status = status; out.headline = headlines[status] || headlines.limitada; out.contenders = order;
  out.leader = status === 'divergente' ? null : top; out.alternatives = order.filter(o => o.key !== top.key || status === 'divergente').slice(0, 4);
  if (out.leader) {
    // v1.3: continuity only weighs while the previous step (a direct dependency) has no final summary yet: its context lives only in
    // that conversation. Once the summary is saved, the prompt and the kit carry it and any AI can continue.
    const prevKey = prevKeyOf(previous, models);
    const fit = chooseFit({cells, candidates: inCat.filter(c => measured.has(c.key)), strongest: out.leader, level: out.complexity.level, previousKey: prevKey, experiences});
    if (fit) {
      out.fit = fit; out.strongest = out.leader;
      const lvl = COMPLEXITY[out.complexity.level].toLowerCase();
      out.evidenceHeadline = out.headline;
      if (!fit.sameAsStrongest) {
        const ratio = fit.pick.price !== null && out.leader.price !== null && fit.pick.price > 0 ? out.leader.price / fit.pick.price : null;
        out.headline = `Sugest\u00e3o: ${fit.pick.variant}, suficiente para uma etapa ${lvl} (${fit.reason}). A mais forte \u00e9 ${out.leader.variant}${ratio && ratio >= 1.5 ? ` e custa cerca de ${ratio.toFixed(ratio < 10 ? 1 : 0).replace('.', ',')}x mais por token de sa\u00edda` : ''}: guarde a cota dela para as etapas que pedem mais.`;
        out.leader = fit.pick; out.leaderIsFit = true;
        out.alternatives = out.alternatives.filter(x => x.key !== fit.pick.key && x.key !== out.strongest.key);
      } else out.headline = fit.pool.length > 1 ? `${out.headline} Outras chegam perto para uma etapa ${lvl}, mas ela continua a sugest\u00e3o: ${fit.reason}.` : `${out.headline} Nenhuma outra IA chega perto o bastante, em confronto direto, para uma etapa ${lvl}.`;
      const gap = [fit.tol.points !== null ? `${fit.tol.points} pontos` : '', fit.tol.rating !== null ? `${fit.tol.rating} pontos de Elo` : ''].filter(Boolean).join(' ou ');
      out.notes.push(`Etapa lida como ${lvl} (${out.complexity.why}). Considerei suficiente quem fica a at\u00e9 ${gap} da mais forte em pelo menos 2 de cada 3 confrontos diretos com ela (no m\u00ednimo 2). Entre as suficientes, a ordem \u00e9: cota do acesso, continuidade com a etapa anterior, a sua experi\u00eancia e, por \u00faltimo, o pre\u00e7o de sa\u00edda por milh\u00e3o de tokens.`, ...fit.notes);
      if (out.complexity.level !== 'complex' && candidates.some(c => c.pressure >= 1.5)) out.notes.push('H\u00e1 acessos com cota baixa ou escassa; em etapas simples e intermedi\u00e1rias eles ficam por \u00faltimo.');
    }
  }
  if (previous?.modelId) {
    const pm = (models || []).find(m => m.id === previous.modelId);
    if (pm?.name) { const pk = variantKey(pm.name), rank = stat.get(pk);
      if (String(previous.result || '').trim()) out.notes.push(`A etapa anterior (${pm.name}) j\u00e1 tem resumo final: ele vai no prompt, ent\u00e3o a continuidade n\u00e3o pesa na escolha.`);
      else if (out.leader && pk === out.leader.key) out.notes.push(`\u00c9 a mesma IA da etapa anterior (${pm.name}): n\u00e3o precisa levar o contexto para outra conversa.`);
      else if (rank) out.notes.push(`A etapa anterior usa ${pm.name}, que aparece com ${rank.wins} vit\u00f3ria(s) em ${rank.cells} resultado(s) aqui. Trocar de IA exige levar o contexto; o kit da etapa faz isso.`); }
  }
  return finish(out);
}

export function prevKeyOf(previous, models) {
  if (!previous?.modelId || String(previous.result || '').trim()) return '';
  const pm = (models || []).find(m => m.id === previous.modelId); return pm?.name ? variantKey(pm.name) : '';
}

// v1.2.2: the app always names one AI when there is more than one to choose from. When the benchmarks do not point to a clear leader
// (split results, or no benchmark for this kind of work), the suggestion comes, in this order, from: the AI the planning AI named for
// the step; the AI that beats each of the others head to head; your quota, continuity and experience; the order of your own list.
// The evidence label stays as it is and the screen says where the suggestion came from.
function decide(out, {previous, models, experiences}) {
  if (out.leader || (out.candidates || []).length < 2) return out;
  const all = out.candidates, byKey = new Map(all.map(c => [c.key, c])), order = (models || []).map(m => variantKey(m.name || ''));
  const cells = out.cells || [], contenders = (out.contenders || []).filter(c => byKey.has(c.key));
  const prevKey = prevKeyOf(previous, models), complex = out.complexity?.level === 'complex';
  const beats = (a, b) => { const both = cells.filter(c => c.ranked.some(r => r.key === a.key) && c.ranked.some(r => r.key === b.key)); const w = both.filter(c => c.ranked.findIndex(r => r.key === a.key) < c.ranked.findIndex(r => r.key === b.key)).length; return both.length ? Math.sign(w * 2 - both.length) : 0; };
  const copeland = c => contenders.reduce((n, o) => n + (o.key !== c.key && beats(c, o) > 0 ? 1 : 0), 0);
  const pool = contenders.length >= 2 ? contenders : all;
  const tie = (a, b) => (complex ? 0 : (a.pressure ?? 1) - (b.pressure ?? 1)) || (prevKey ? (a.key === prevKey ? -1 : b.key === prevKey ? 1 : 0) : 0) || experienceScore(experiences, b.variant) - experienceScore(experiences, a.variant) || (b.wins || 0) - (a.wins || 0) || order.indexOf(a.key) - order.indexOf(b.key);
  let pick, by, why;
  const op = out.plannerOpinion;
  if (op?.key && byKey.has(op.key)) {
    pick = pool.find(c => c.key === op.key) || byKey.get(op.key); by = 'plano';
    why = contenders.length && !contenders.some(c => c.key === op.key) ? 'indicada no plano; os placares n\u00e3o a mediram aqui' : contenders.length && copeland(pick) < Math.max(...contenders.map(copeland)) ? (out.status === 'sem-evidencia' ? 'indicada no plano; sem medi\u00e7\u00e3o desta etapa, e na refer\u00eancia geral ela n\u00e3o fica \u00e0 frente das outras' : 'indicada no plano; nos placares ela n\u00e3o fica \u00e0 frente das outras, confira') : 'indicada no plano';
  } else if (contenders.length >= 2) {
    const best = Math.max(...contenders.map(copeland)), top = contenders.filter(c => copeland(c) === best).sort(tie);
    pick = top[0]; by = top.length === 1 && best > 0 ? 'confronto' : 'desempate';
    why = by === 'confronto' ? `vence ${best === contenders.length - 1 ? 'cada uma das outras' : `${best} das outras ${contenders.length - 1}`} nos confrontos diretos` : tieWhy(top, prevKey, experiences, complex);
  } else {
    const sorted = [...all].sort(tie); pick = sorted[0]; by = 'desempate'; why = tieWhy(sorted, prevKey, experiences, complex);
  }
  const evid = out.status === 'divergente' ? `Os placares se dividem: ${contenders.slice(0, 3).map(o => `${o.variant} \u00e0 frente em ${o.wins} de ${o.cells}`).join(', ')}.` : out.headline;
  return {...out, leader: pick, decidedBy: by, decidedWhy: why, evidenceHeadline: evid, headline: `Sugest\u00e3o: ${pick.variant} (${why}). ${evid}`, alternatives: pool.filter(c => c.key !== pick.key).slice(0, 4)};
}
function tieWhy(sorted, prevKey, experiences, complex) {
  const [a, b] = sorted; if (!b) return 'a \u00fanica com medi\u00e7\u00e3o';
  if (!complex && (a.pressure ?? 1) < (b.pressure ?? 1)) return 'empate nos placares; tem a cota mais folgada';
  if (prevKey && a.key === prevKey) return 'empate nos placares; mesma IA da etapa anterior, que ainda n\u00e3o tem resumo';
  const ea = experienceScore(experiences, a.variant); if (ea > experienceScore(experiences, b.variant)) return `empate nos placares; voc\u00ea registrou ${ea} entrega(s) com ela`;
  if ((a.wins || 0) > (b.wins || 0)) return 'empate nos confrontos diretos; lidera mais resultados';
  return 'empate em tudo; a primeira na ordem de Meus modelos';
}

// Successful deliveries the person registered with this variant (Meus modelos > Experiências). It only orders AIs that are already enough.
export function experienceScore(experiences, variant) {
  const k = norm(variant);
  return (experiences || []).filter(e => e?.delivery === 'Sim' && norm(String(e.model || '').split(' / ')[0]) === k).length;
}

// The suggestion that matches the need: among the AIs close enough to the strongest one, head to head, for this level of difficulty.
// Order among them (v1.2): quota pressure of the best access (skipped for complex steps), continuity with the previous step,
// the person's own successful deliveries, then the published output price, then the gap.
const MIN_H2H = 2;
export function chooseFit({cells, candidates, strongest, level, previousKey = '', experiences = []}) {
  const tol = toleranceFor(cells, level), margin = cell => scaleOfCell(cell) === 'rating' ? tol.rating : tol.points;
  const rows = [];
  for (const c of candidates) {
    if (c.key === strongest.key) { rows.push({...c, enough: true, h2h: null, ok: null, avgGap: 0, access: c.accesses[0]}); continue; }
    const both = cells.filter(cell => cell.ranked.some(r => r.key === strongest.key) && cell.ranked.some(r => r.key === c.key));
    if (!both.length) { rows.push({...c, enough: false, h2h: 0, ok: 0, avgGap: Infinity, access: c.accesses[0]}); continue; }
    const gaps = both.map(cell => ({cell, gap: cell.ranked.find(r => r.key === strongest.key).score - cell.ranked.find(r => r.key === c.key).score}));
    const ok = gaps.filter(g => g.gap <= margin(g.cell) + 1e-9).length;
    // The bar is never higher than the evidence for the strongest itself: if it appears in one result only, one head-to-head result is enough.
    const need = Math.min(MIN_H2H, cells.filter(cell => cell.ranked.some(r => r.key === strongest.key)).length);
    rows.push({...c, enough: both.length >= need && ok / both.length >= 2 / 3, h2h: both.length, ok, avgGap: gaps.reduce((a, g) => a + g.gap / (scaleOfCell(g.cell) === 'rating' ? 100 : 1), 0) / gaps.length, access: c.accesses[0]});
  }
  const pool = rows.filter(r => r.enough);
  if (!pool.length) return null;
  const quota = r => level === 'complex' ? 0 : r.pressure ?? 1;
  const cont = r => previousKey && r.key === previousKey ? 0 : 1;
  const exp = r => experienceScore(experiences, r.variant);
  const cost = r => r.price === null ? Infinity : r.price;
  pool.sort((a, b) => quota(a) - quota(b) || cont(a) - cont(b) || exp(b) - exp(a) || cost(a) - cost(b) || a.avgGap - b.avgGap || a.variant.localeCompare(b.variant, 'pt-BR'));
  const pick = pool[0], notes = [];
  // Why this one: compared with the AI that would win on price alone.
  const cheapest = [...pool].sort((a, b) => cost(a) - cost(b) || a.avgGap - b.avgGap || a.variant.localeCompare(b.variant, 'pt-BR'))[0];
  let reason = pool.length === 1 ? '\u00e9 a \u00fanica que chega perto da mais forte' : 'a de menor custo entre as suficientes';
  if (cheapest.key !== pick.key) {
    if (quota(pick) < quota(cheapest)) reason = 'tem a cota mais folgada entre as suficientes';
    else if (cont(pick) < cont(cheapest)) reason = 'mesma IA da etapa anterior, que ainda n\u00e3o tem resumo: o contexto est\u00e1 s\u00f3 naquela conversa';
    else if (exp(pick) > exp(cheapest)) reason = `voc\u00ea registrou ${exp(pick)} entrega(s) com ela`;
  }
  const thin = rows.filter(r => !r.enough && r.h2h === 1 && r.ok === 1).map(r => r.variant);
  if (thin.length) notes.push(`Com s\u00f3 um confronto direto com a mais forte, n\u00e3o d\u00e1 para dizer que basta: ${thin.join(', ')}.`);
  const never = rows.filter(r => r.h2h === 0).map(r => r.variant);
  if (never.length) notes.push(`Nunca foram medidas junto com a mais forte nestes benchmarks: ${never.join(', ')}.`);
  if (pick.price === null && pool.some(r => r.price !== null) && reason.includes('custo')) notes.push(`O pre\u00e7o de sa\u00edda de ${pick.variant} n\u00e3o est\u00e1 no cat\u00e1logo.`);
  const nopr = pool.filter(r => r.price === null && r.key !== pick.key).map(r => r.variant);
  if (nopr.length) notes.push(`Sem pre\u00e7o no cat\u00e1logo, n\u00e3o entraram na compara\u00e7\u00e3o de custo: ${nopr.join(', ')}.`);
  return {pick, pool, rows, tol, notes, reason, sameAsStrongest: pick.key === strongest.key};
}

// What the planning AI suggested for this step, checked against the evidence. It is an opinion, shown apart; it never ranks.
export function plannerOpinion(step, rec) {
  const text = String(step?.plannerAi || '').trim();
  if (!text) return null;
  const words = x => ` ${fold(x).replace(/[^a-z0-9.]+/g, ' ').trim()} `, t = words(text);
  const match = (rec.candidates || []).filter(c => t.includes(words(c.variant))).sort((a, b) => b.variant.length - a.variant.length)[0];
  if (!match) return {text, verdict: 'n\u00e3o est\u00e1 entre as suas IAs dispon\u00edveis com variante cadastrada'};
  const leader = rec.leader?.key, strongest = rec.strongest?.key || leader, fitRow = rec.fit?.rows?.find(r => r.key === match.key);
  let verdict;
  if (match.key === leader) verdict = 'coincide com a sugest\u00e3o da evid\u00eancia';
  else if (match.key === strongest) verdict = '\u00e9 a mais forte nesta etapa; a evid\u00eancia sugere poupar a cota dela';
  else if (fitRow?.enough) verdict = 'a evid\u00eancia tamb\u00e9m a considera suficiente';
  else if (fitRow && fitRow.h2h >= MIN_H2H) verdict = 'a evid\u00eancia a coloca abaixo da mais forte nesta etapa; confira antes de usar';
  else if ((rec.unmeasured || []).includes(match.variant) || (fitRow && fitRow.h2h < MIN_H2H)) verdict = 'a evid\u00eancia n\u00e3o confirma nem contradiz (poucas medi\u00e7\u00f5es)';
  else verdict = 'sem compara\u00e7\u00e3o suficiente nesta etapa';
  return {text, key: match.key, variant: match.variant, verdict, access: match.accesses[0]};
}

// All steps of a plan, in execution order, for the overview. A scarce access suggested in many steps gets a warning.
export function recommendPlan({plan, project, models, ev, order, experiences = []}) {
  const byId = new Map(plan.steps.map(s => [s.id, s]));
  const rows = (order || plan.steps.map(s => s.id)).map(id => { const s = byId.get(id), prev = s.deps.map(d => byId.get(d)).filter(Boolean).find(d => d.modelId) || null; return {id, step: s, rec: recommend({step: s, project, models, ev, previous: prev, experiences})}; });
  return rows;
}
export function scarceUse(rows) {
  const count = new Map();
  for (const {rec} of rows) { const a = rec.leader?.accesses?.[0]; if (a?.quota === 'Escassa') count.set(a.label, (count.get(a.label) || 0) + 1); }
  return [...count].filter(([, n]) => n > 3).map(([label, n]) => `${label} tem cota escassa e foi sugerida em ${n} etapas.`);
}
export const STATUS_LABEL = {forte: 'Evid\u00eancia forte', moderada: 'Evid\u00eancia moderada', limitada: 'Evid\u00eancia limitada', divergente: 'Placares divididos', 'sem-evidencia': 'Sem medi\u00e7\u00e3o espec\u00edfica', 'unica-opcao': '\u00danica op\u00e7\u00e3o eleg\u00edvel', 'sem-candidatos': 'Sem IA eleg\u00edvel'};
