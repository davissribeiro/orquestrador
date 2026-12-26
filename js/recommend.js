// AI suggestion for one plan step (v1.0). Pure functions: no DOM, no network.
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
  const text = fold([step?.title, step?.description, step?.deliverable, step?.inputs].filter(Boolean).join(' '));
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
  if (COMPLEXITY[step?.complexity]) return {level: step.complexity, chosen: true, why: 'escolhida por voc\u00ea'};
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
const accessText = m => [m.name || 'Variante n\u00e3o informada', m.platform, m.plan, m.accessLabel, toolName(m.tool)].filter(Boolean).join(' / ');
const NEEDS = [['arquivos', /\b(arquivo|arquivos|docx|xlsx|pdf|planilha|documento|upload|anexo)\w*/, /arquiv|file|document|upload|anex|leitur/i], ['pesquisa na web', /\b(pesquis\w*|web|internet|fontes oficiais|referencias externas)\b/, /web|busca|pesquis|search|navega|browse|internet/i]];
export function needsOf(step) {
  const text = fold([step?.title, step?.description, step?.deliverable, step?.inputs, step?.inputFiles, step?.outputFiles].filter(Boolean).join(' '));
  return NEEDS.filter(([, re]) => re.test(text)).map(([name, , have]) => ({name, have}));
}
export function candidatesOf(models, ev, step) {
  const known = new Set((ev?.capabilities || []).map(c => variantKey(c.variant))), needs = needsOf(step), price = new Map((ev?.capabilities || []).filter(c => Number.isFinite(c.outputPriceUsd)).map(c => [variantKey(c.variant), c.outputPriceUsd]));
  const groups = new Map(), excluded = [], noVariant = [];
  for (const m of models || []) {
    const state = AVAIL[m.availability] || 'unknown', label = accessText(m);
    if (!String(m.name || '').trim()) { noVariant.push({label, reason: 'Variante n\u00e3o informada (modo Autom\u00e1tico): n\u00e3o d\u00e1 para avaliar.'}); continue; }
    if (state === 'out' || state === 'none') { excluded.push({label, variant: m.name, reason: state === 'out' ? 'Cota esgotada.' : 'Sem acesso.'}); continue; }
    const warnings = [];
    if (state === 'low') warnings.push('Cota baixa.');
    if (state === 'unknown') warnings.push('Disponibilidade desconhecida.');
    if (String(m.tools || '').trim()) for (const n of needs) if (!n.have.test(m.tools)) warnings.push(`As ferramentas cadastradas n\u00e3o citam ${n.name}; confira.`);
    const key = variantKey(m.name), g = groups.get(key) || {key, variant: m.name, inCatalog: known.has(key), price: price.has(key) ? price.get(key) : null, accesses: []};
    const prof = (ev?.tools || []).find(t => t.id === m.tool);
    if (prof) {
      if (/encerr/i.test(prof.status || '')) warnings.push(prof.status);
      if (prof.profile && prof.modelsInCatalog?.length && !prof.modelsPartial && !prof.modelsInCatalog.some(n => variantKey(n) === key)) warnings.push(`A lista de modelos pesquisada para ${prof.name} n\u00e3o inclui ${m.name}; a lista pode estar incompleta. Confira se ela est\u00e1 dispon\u00edvel no seu plano.`);
    }
    g.accesses.push({id: m.id, label, state, warnings, tool: m.tool || ''}); groups.set(key, g);
  }
  const candidates = [...groups.values()].map(g => ({...g, accesses: g.accesses.sort((a, b) => AVAIL_RANK[a.state] - AVAIL_RANK[b.state])}));
  return {candidates, excluded, noVariant};
}

// ---------- evidence ----------
const NOT_QUALITY = /(^|-)(cost|time|speed|latency|cache|first-answer|output-speed)(-|$)|custo/;
const NOT_QUALITY_UNIT = /usd|min\/|^s$|tok\/s|ms\//i;
export const isRankable = (b, m) => !!b && m.independence === 'Terceiro independente' && !NOT_QUALITY.test(b.id) && !NOT_QUALITY_UNIT.test(m.unit || '');
export function benchmarksFor(ev, category) {
  const ids = new Set(); for (const t of ev?.taskTypes || []) if (t.category === category) for (const i of t.benchmarkIds || []) ids.add(i);
  return [...ids];
}
export function buildCells(ev, candidates, categories) {
  const byId = new Map((ev?.benchmarks || []).map(b => [b.id, b])), src = new Map((ev?.sources || []).map(s => [s.id, s]));
  const keys = new Set(candidates.map(c => c.key)), toolsOf = new Map(candidates.map(c => [c.key, new Set(c.accesses.map(a => a.tool).filter(Boolean))]));
  const cells = [], skipped = [], seen = new Set();
  for (const cat of categories) for (const id of benchmarksFor(ev, cat)) {
    if (seen.has(id)) continue; seen.add(id);
    const b = byId.get(id); if (!b) continue;
    const all = (ev.measurements || []).filter(m => m.benchmarkId === id && keys.has(variantKey(m.variant)) && isRankable(b, m));
    if (!all.length) continue;
    // A measurement made inside a tool counts only for an access that declares that same tool. Nothing is assumed.
    const ms = all.filter(m => !m.tool || toolsOf.get(variantKey(m.variant)).has(m.tool)), dropped = all.filter(m => m.tool && !toolsOf.get(variantKey(m.variant)).has(m.tool));
    const by = new Map(); for (const m of ms) { const r = String(m.reasoning || 'n\u00e3o informado').toLowerCase(); (by.get(r) || by.set(r, []).get(r)).push(m); }
    let made = false;
    for (const [reasoning, list] of by) {
      const one = new Map(); for (const m of list) { const k = variantKey(m.variant); if (!one.has(k) || m.score > one.get(k).score) one.set(k, m); }
      if (one.size < 2) continue;
      made = true;
      const ranked = [...one.values()].sort((a, c) => c.score - a.score).map(m => ({key: variantKey(m.variant), variant: m.variant, score: m.score, unit: m.unit, date: m.date, url: m.sourceUrl, tool: m.tool || ''}));
      cells.push({benchmarkId: id, name: b.name, version: b.version, source: src.get(b.sourceId)?.name || b.sourceId, category: cat, reasoning, partialEffort: reasoning === 'n\u00e3o informado', ranked, family: b.family || b.id,
        conflictNote: b.conflictNote || '', measuresTool: !!ranked.some(r => r.tool), agentDependent: !ranked.some(r => r.tool) && /agente|ambiente/i.test(src.get(b.sourceId)?.comparability || '')});
    }
    if (!made) {
      const list = [...new Set(all.map(m => `${m.variant}${m.tool ? ' (' + toolName(m.tool) + ')' : ''}`))];
      const needsTool = dropped.length > 0 && new Set(all.map(m => variantKey(m.variant))).size >= 2;
      skipped.push({benchmarkId: id, name: b.name, version: b.version, needsTool, variants: [...new Set(all.map(m => m.variant))],
        reason: needsTool ? `Este benchmark mede a IA dentro de uma ferramenta. Entre as suas IAs foram medidas: ${list.slice(0, 6).join('; ')}${list.length > 6 ? '\u2026' : ''}. Informe em Meus modelos a ferramenta com que voc\u00ea usa cada uma para compar\u00e1-las.`
          : by.size > 1 || ms.length > 1 ? 'Os esfor\u00e7os de racioc\u00ednio medidos s\u00e3o diferentes entre as suas IAs; n\u00e3o d\u00e1 para comparar.' : 'S\u00f3 uma das suas IAs foi medida neste benchmark.'});
    }
  }
  return {cells, skipped};
}

const SMALL_GAP = 0.02;
export function recommend({step, project, models, ev, previous = null, category = ''}) {
  const detected = detectCategories(step, project);
  const chosen = CATEGORY_NAMES.includes(category) ? category : (CATEGORY_NAMES.includes(step?.taskCategory) ? step.taskCategory : '');
  const categories = chosen ? [{name: chosen, why: 'escolhido por voc\u00ea'}] : detected;
  const {candidates, excluded, noVariant} = candidatesOf(models, ev, step);
  const base = {complexity: detectComplexity(step), categories, detected, chosen: !!chosen, excluded, noVariant, candidates, cells: [], skipped: [], notes: [], warnings: [], leader: null, alternatives: [], unmeasured: []};
  if (!candidates.length) return {...base, status: 'sem-candidatos', headline: 'Nenhuma IA eleg\u00edvel. Cadastre acessos dispon\u00edveis, com a variante, em Meus modelos.'};
  const inCat = candidates.filter(c => c.inCatalog), outCat = candidates.filter(c => !c.inCatalog);
  if (outCat.length) base.notes.push(`Fora do cat\u00e1logo, sem como avaliar: ${outCat.map(c => c.variant).join(', ')}.`);
  if (candidates.length === 1) return {...base, status: 'unica-opcao', leader: {...candidates[0], wins: 0, cells: 0}, headline: `\u00danica op\u00e7\u00e3o eleg\u00edvel: ${candidates[0].variant}. N\u00e3o \u00e9 uma compara\u00e7\u00e3o: \u00e9 a \u00fanica IA dispon\u00edvel com variante cadastrada.`};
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
  const measured = new Set(cells.flatMap(c => c.ranked.map(r => r.key)));
  out.unmeasured = inCat.filter(c => !measured.has(c.key)).map(c => c.variant);
  if (!cells.length) return {...out, status: 'sem-evidencia', headline: 'Sem evid\u00eancia suficiente para este tipo de trabalho: nenhum benchmark mediu, com o mesmo esfor\u00e7o, pelo menos duas das suas IAs. Isso n\u00e3o significa que alguma seja ruim.'};
  const stat = new Map(inCat.filter(c => measured.has(c.key)).map(c => [c.key, {...c, wins: 0, cells: 0, rankSum: 0, bestGap: null}]));
  for (const cell of cells) cell.ranked.forEach((r, i) => {
    const s = stat.get(r.key); s.cells++; s.rankSum += i + 1;
    if (i === 0) { s.wins++; const gap = (r.score - cell.ranked[1].score) / Math.max(Math.abs(r.score), 1); s.bestGap = s.bestGap === null ? gap : Math.min(s.bestGap, gap); }
  });
  const order = [...stat.values()].sort((a, b) => b.wins / b.cells - a.wins / a.cells || b.wins - a.wins || a.rankSum / a.cells - b.rankSum / b.cells || a.variant.localeCompare(b.variant, 'pt-BR'));
  const bench = new Set(cells.map(c => c.family || c.benchmarkId)).size, top = order[0];
  const topWins = cells.filter(c => c.ranked[0].key === top.key), smallGaps = topWins.length > 0 && topWins.every(c => (c.ranked[0].score - c.ranked[1].score) / Math.max(Math.abs(c.ranked[0].score), 1) < SMALL_GAP);
  const tie = order.length > 1 && order[1].wins === top.wins && order[1].rankSum / order[1].cells === top.rankSum / top.cells;
  let status;
  if (bench === 1) status = 'limitada';
  else if (top.wins === cells.length && !tie) status = 'forte';
  else if (top.wins > cells.length / 2 && !tie) status = 'moderada';
  else status = 'divergente';
  if (status === 'forte' && smallGaps) status = 'moderada';
  if (smallGaps && status !== 'divergente') out.notes.push('As diferen\u00e7as para o segundo colocado s\u00e3o pequenas (menos de 2%). N\u00e3o h\u00e1 margem de erro publicada, ent\u00e3o trate como pr\u00f3ximo de empate.');
  if (cells.every(c => c.partialEffort)) out.notes.push('As fontes n\u00e3o informam o esfor\u00e7o de racioc\u00ednio dessas medi\u00e7\u00f5es. A compara\u00e7\u00e3o \u00e9 entre as notas publicadas, sem poder confirmar que o esfor\u00e7o foi igual.');
  const names = [...new Set(topWins.map(c => `${c.name}${c.version && !/^n\u00e3o/.test(c.version) && !c.name.includes(c.version) ? ' ' + c.version : ''}`))];
  const headlines = {
    forte: `${top.variant} lidera em todos os ${cells.length} resultados comparados (${bench} benchmarks).`,
    moderada: top.wins === cells.length ? `${top.variant} lidera em todos os ${cells.length} resultados comparados (${bench} benchmarks), mas a evid\u00eancia n\u00e3o \u00e9 forte: veja as observa\u00e7\u00f5es.` : `${top.variant} lidera em ${top.wins} de ${cells.length} resultados comparados (${bench} benchmarks). H\u00e1 diverg\u00eancia: veja a an\u00e1lise.`,
    limitada: `${top.variant} aparece \u00e0 frente em ${names[0] || 'um benchmark'}. Evid\u00eancia limitada${cells.some(c => c.category === categories[0].name) || chosen ? ': \u00e9 um benchmark s\u00f3' : ', indireta ou com poucos benchmarks'}.`,
    divergente: `Os benchmarks divergem: n\u00e3o h\u00e1 uma IA clara. ${order.slice(0, 3).map(o => `${o.variant} (${o.wins} de ${cells.length})`).join(', ')}.`,
  };
  // Evidence that comes only from a neighbouring type of work is indirect: it is shown, but never stronger than "limitada" or "moderada".
  const direct = cells.some(c => c.category === categories[0].name) || !!chosen;
  if (!direct && !usedGeneral) {
    const none = benchmarksFor(ev, categories[0].name).length === 0;
    out.notes.unshift(none ? `Nenhum benchmark p\u00fablico mede \u201c${categories[0].name}\u201d no cat\u00e1logo. A evid\u00eancia abaixo \u00e9 de \u201c${cells[0].category}\u201d e \u00e9 indireta.` : `Para \u201c${categories[0].name}\u201d n\u00e3o h\u00e1 benchmark com duas das suas IAs. A evid\u00eancia abaixo \u00e9 de \u201c${cells[0].category}\u201d e \u00e9 indireta.`);
    out.indirect = true;
    if (status === 'forte') status = 'moderada'; else if (status === 'moderada') status = 'limitada';
  }
  // The general fallback measures general ability, not this kind of work. It is never a suggestion: the answer stays "sem evid\u00eancia suficiente"
  // and the general result is shown apart, as a reference.
  if (usedGeneral) {
    out.indirect = true; out.status = 'sem-evidencia'; out.leader = null; out.alternatives = [];
    out.reference = {status, leader: status === 'divergente' ? null : top, alternatives: order.slice(0, 4), cells: cells.length, wins: top.wins};
    out.headline = `Sem evid\u00eancia suficiente para este tipo de trabalho: nenhum benchmark mede \u201c${categories[0].name}\u201d com duas das suas IAs. Isso n\u00e3o significa que alguma seja ruim.${status === 'divergente' ? '' : ` Como refer\u00eancia geral, que n\u00e3o mede este tipo de tarefa, ${top.variant} est\u00e1 \u00e0 frente em ${top.wins} de ${cells.length} resultados de benchmarks gerais.`}`;
    return out;
  }
  out.status = status; out.headline = headlines[status] || headlines.limitada;
  out.leader = status === 'divergente' ? null : top; out.alternatives = order.filter(o => o.key !== top.key || status === 'divergente').slice(0, 4);
  out.complexity = detectComplexity(step);
  if (out.leader) {
    const fit = chooseFit({cells, candidates: inCat.filter(c => measured.has(c.key)), strongest: out.leader, level: out.complexity.level});
    if (fit) {
      out.fit = fit; out.strongest = out.leader;
      const ratio = fit.pick.price !== null && out.leader.price !== null && fit.pick.price > 0 ? out.leader.price / fit.pick.price : null;
      const lvl = COMPLEXITY[out.complexity.level].toLowerCase();
      out.evidenceHeadline = out.headline;
      if (!fit.sameAsStrongest) {
        out.headline = `Sugest\u00e3o: ${fit.pick.variant}, suficiente para uma etapa ${lvl}. A mais forte \u00e9 ${out.leader.variant}${ratio && ratio >= 1.5 ? ` e custa cerca de ${ratio.toFixed(ratio < 10 ? 1 : 0).replace('.', ',')}x mais por token de sa\u00edda` : ''}: guarde a cota dela para as etapas que pedem mais.`;
        out.leader = fit.pick; out.leaderIsFit = true;
        out.alternatives = out.alternatives.filter(x => x.key !== fit.pick.key && x.key !== out.strongest.key);
      } else out.headline = `${out.headline} Nenhuma IA mais barata chega perto o bastante para uma etapa ${lvl}.`;
      const gap = [fit.tol.points !== null ? `${fit.tol.points} pontos` : '', fit.tol.rating !== null ? `${fit.tol.rating} pontos de Elo` : ''].filter(Boolean).join(' ou ');
      out.notes.push(`Etapa lida como ${lvl} (${out.complexity.why}). Considerei suficiente quem fica a at\u00e9 ${gap} da mais forte, em pelo menos 2 de cada 3 resultados em que aparece. O custo \u00e9 o pre\u00e7o de sa\u00edda por milh\u00e3o de tokens publicado pelo fornecedor, uma aproxima\u00e7\u00e3o de quanta cota cada IA consome.`, ...fit.notes);
      if (out.complexity.level !== 'complex' && candidates.some(c => c.accesses[0]?.state === 'low')) out.notes.push('H\u00e1 acessos com cota baixa; em etapas simples e intermedi\u00e1rias eles ficam por \u00faltimo.');
    }
  }
  if (previous?.modelId) {
    const pm = (models || []).find(m => m.id === previous.modelId);
    if (pm?.name) { const pk = variantKey(pm.name), rank = stat.get(pk);
      if (top && pk === top.key) out.notes.push(`\u00c9 a mesma IA da etapa anterior (${pm.name}): n\u00e3o precisa levar o contexto para outra conversa.`);
      else if (rank) out.notes.push(`A etapa anterior usa ${pm.name}, que aparece com ${rank.wins} vit\u00f3ria(s) em ${rank.cells} resultado(s) aqui. Trocar de IA exige levar o contexto; o kit da etapa faz isso.`); }
  }
  return out;
}

// The suggestion that matches the need: among the AIs close enough to the strongest one for this level of difficulty, the one that costs the least
// quota (published output price per million tokens, a proxy for how much quota each call uses). Complex steps use a very tight margin.
const QUOTA_ORDER = {ok: 0, unknown: 1, low: 2};
export function chooseFit({cells, candidates, strongest, level}) {
  const tol = toleranceFor(cells, level), within = (cell, r) => cell.ranked[0].score - r.score <= (scaleOfCell(cell) === 'rating' ? tol.rating : tol.points) + 1e-9;
  const need = Math.max(1, Math.ceil(cells.length / 2)), rows = [];
  for (const c of candidates) {
    const mine = cells.map(cell => ({cell, r: cell.ranked.find(x => x.key === c.key)})).filter(x => x.r);
    if (!mine.length) continue;
    const ok = mine.filter(x => within(x.cell, x.r)).length;
    const enough = mine.length >= need && ok / mine.length >= 2 / 3;
    const gaps = mine.map(x => (x.cell.ranked[0].score - x.r.score) / (scaleOfCell(x.cell) === 'rating' ? 100 : 1));
    rows.push({...c, enough, appears: mine.length, ok, avgGap: gaps.reduce((a, b) => a + b, 0) / gaps.length, access: c.accesses[0]});
  }
  const pool = rows.filter(r => r.enough);
  if (!pool.length) return null;
  const quota = r => level === 'complex' ? 0 : (QUOTA_ORDER[r.access?.state] ?? 1);
  const cost = r => r.price === null ? Infinity : r.price;
  pool.sort((a, b) => quota(a) - quota(b) || cost(a) - cost(b) || a.avgGap - b.avgGap || a.variant.localeCompare(b.variant, 'pt-BR'));
  const pick = pool[0], notes = [];
  if (pick.price === null && pool.some(r => r.price !== null)) notes.push(`O pre\u00e7o de sa\u00edda de ${pick.variant} n\u00e3o est\u00e1 no cat\u00e1logo; ela foi escolhida por n\u00e3o haver op\u00e7\u00e3o mais barata que sirva.`);
  const nopr = pool.filter(r => r.price === null && r.key !== pick.key).map(r => r.variant);
  if (nopr.length) notes.push(`Sem pre\u00e7o no cat\u00e1logo, n\u00e3o entraram na compara\u00e7\u00e3o de custo: ${nopr.join(', ')}.`);
  return {pick, pool, rows, tol, notes, sameAsStrongest: !!strongest && pick.key === strongest.key};
}

// All steps of a plan, in execution order, for the overview.
export function recommendPlan({plan, project, models, ev, order}) {
  const byId = new Map(plan.steps.map(s => [s.id, s]));
  return (order || plan.steps.map(s => s.id)).map(id => { const s = byId.get(id), prev = s.deps.map(d => byId.get(d)).filter(Boolean).find(d => d.modelId) || null; return {id, step: s, rec: recommend({step: s, project, models, ev, previous: prev})}; });
}
export const STATUS_LABEL = {forte: 'Evid\u00eancia forte', moderada: 'Evid\u00eancia moderada', limitada: 'Evid\u00eancia limitada', divergente: 'Benchmarks divergentes', 'sem-evidencia': 'Sem evid\u00eancia suficiente', 'unica-opcao': '\u00danica op\u00e7\u00e3o eleg\u00edvel', 'sem-candidatos': 'Sem IA eleg\u00edvel'};
