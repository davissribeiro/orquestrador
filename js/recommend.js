// AI suggestion for one plan step (v1.0). Pure functions: no DOM, no network.
// Rules (docs/DECISOES.md):
//  1. Eligibility comes first: only the person's own accesses, with a known variant and an availability that allows use.
//  2. The step gets a type of work (from its text, or chosen by the person). The type points to the benchmarks that measure it.
//  3. Scores are never mixed. Two variants are compared only inside one benchmark, one version, one reasoning effort ("cell").
//  4. A cell needs at least two of the person's variants measured in it. Only independent measurements rank; costs and speeds never rank.
//  5. No single number: the answer shows how many benchmarks agree. Without a valid cell the answer is "sem evidência suficiente".
//  6. Not measured is not bad: it is listed apart. A single eligible AI is "única opção elegível", not "melhor".
import {variantKey} from './evidence.js';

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

// ---------- accesses ----------
const AVAIL = {'Dispon\u00edvel': 'ok', 'Cota baixa': 'low', 'Desconhecida': 'unknown', 'Cota esgotada': 'out', 'Sem acesso': 'none'};
const AVAIL_RANK = {ok: 0, low: 1, unknown: 2, out: 3, none: 4};
const accessText = m => [m.name || 'Variante n\u00e3o informada', m.platform, m.plan, m.accessLabel].filter(Boolean).join(' / ');
const NEEDS = [['arquivos', /\b(arquivo|arquivos|docx|xlsx|pdf|planilha|documento|upload|anexo)\w*/, /arquiv|file|document|upload|anex|leitur/i], ['pesquisa na web', /\b(pesquis\w*|web|internet|fontes oficiais|referencias externas)\b/, /web|busca|pesquis|search|navega|browse|internet/i]];
export function needsOf(step) {
  const text = fold([step?.title, step?.description, step?.deliverable, step?.inputs, step?.inputFiles, step?.outputFiles].filter(Boolean).join(' '));
  return NEEDS.filter(([, re]) => re.test(text)).map(([name, , have]) => ({name, have}));
}
export function candidatesOf(models, ev, step) {
  const known = new Set((ev?.capabilities || []).map(c => variantKey(c.variant))), needs = needsOf(step);
  const groups = new Map(), excluded = [], noVariant = [];
  for (const m of models || []) {
    const state = AVAIL[m.availability] || 'unknown', label = accessText(m);
    if (!String(m.name || '').trim()) { noVariant.push({label, reason: 'Variante n\u00e3o informada (modo Autom\u00e1tico): n\u00e3o d\u00e1 para avaliar.'}); continue; }
    if (state === 'out' || state === 'none') { excluded.push({label, variant: m.name, reason: state === 'out' ? 'Cota esgotada.' : 'Sem acesso.'}); continue; }
    const warnings = [];
    if (state === 'low') warnings.push('Cota baixa.');
    if (state === 'unknown') warnings.push('Disponibilidade desconhecida.');
    if (String(m.tools || '').trim()) for (const n of needs) if (!n.have.test(m.tools)) warnings.push(`As ferramentas cadastradas n\u00e3o citam ${n.name}; confira.`);
    const key = variantKey(m.name), g = groups.get(key) || {key, variant: m.name, inCatalog: known.has(key), accesses: []};
    g.accesses.push({id: m.id, label, state, warnings}); groups.set(key, g);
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
  const keys = new Set(candidates.map(c => c.key)), cells = [], skipped = [], seen = new Set();
  for (const cat of categories) for (const id of benchmarksFor(ev, cat)) {
    if (seen.has(id)) continue; seen.add(id);
    const b = byId.get(id); if (!b) continue;
    const ms = (ev.measurements || []).filter(m => m.benchmarkId === id && keys.has(variantKey(m.variant)) && isRankable(b, m));
    if (!ms.length) continue;
    const by = new Map(); for (const m of ms) { const r = String(m.reasoning || 'n\u00e3o informado').toLowerCase(); (by.get(r) || by.set(r, []).get(r)).push(m); }
    let made = false;
    for (const [reasoning, list] of by) {
      const one = new Map(); for (const m of list) { const k = variantKey(m.variant); if (!one.has(k) || m.score > one.get(k).score) one.set(k, m); }
      if (one.size < 2) continue;
      made = true;
      const ranked = [...one.values()].sort((a, c) => c.score - a.score).map(m => ({key: variantKey(m.variant), variant: m.variant, score: m.score, unit: m.unit, date: m.date, url: m.sourceUrl}));
      cells.push({benchmarkId: id, name: b.name, version: b.version, source: src.get(b.sourceId)?.name || b.sourceId, category: cat, reasoning, partialEffort: reasoning === 'n\u00e3o informado', ranked,
        agentDependent: /agente|ambiente/i.test(src.get(b.sourceId)?.comparability || '')});
    }
    if (!made) skipped.push({benchmarkId: id, name: b.name, version: b.version, reason: by.size > 1 || ms.length > 1 ? 'Os esfor\u00e7os de racioc\u00ednio medidos s\u00e3o diferentes entre as suas IAs; n\u00e3o d\u00e1 para comparar.' : 'S\u00f3 uma das suas IAs foi medida neste benchmark.', variants: [...new Set(ms.map(m => m.variant))]});
  }
  return {cells, skipped};
}

const SMALL_GAP = 0.02;
export function recommend({step, project, models, ev, previous = null, category = ''}) {
  const detected = detectCategories(step, project);
  const chosen = CATEGORY_NAMES.includes(category) ? category : (CATEGORY_NAMES.includes(step?.taskCategory) ? step.taskCategory : '');
  const categories = chosen ? [{name: chosen, why: 'escolhido por voc\u00ea'}] : detected;
  const {candidates, excluded, noVariant} = candidatesOf(models, ev, step);
  const base = {categories, detected, chosen: !!chosen, excluded, noVariant, candidates, cells: [], skipped: [], notes: [], warnings: [], leader: null, alternatives: [], unmeasured: []};
  if (!candidates.length) return {...base, status: 'sem-candidatos', headline: 'Nenhuma IA eleg\u00edvel. Cadastre acessos dispon\u00edveis, com a variante, em Meus modelos.'};
  const inCat = candidates.filter(c => c.inCatalog), outCat = candidates.filter(c => !c.inCatalog);
  if (outCat.length) base.notes.push(`Fora do cat\u00e1logo, sem como avaliar: ${outCat.map(c => c.variant).join(', ')}.`);
  if (candidates.length === 1) return {...base, status: 'unica-opcao', leader: {...candidates[0], wins: 0, cells: 0}, headline: `\u00danica op\u00e7\u00e3o eleg\u00edvel: ${candidates[0].variant}. N\u00e3o \u00e9 uma compara\u00e7\u00e3o: \u00e9 a \u00fanica IA dispon\u00edvel com variante cadastrada.`};
  let built = buildCells(ev, inCat, categories.map(c => c.name)), usedGeneral = false;
  if (!built.cells.length && !categories.some(c => c.name === GENERAL)) { const g = buildCells(ev, inCat, [GENERAL]); if (g.cells.length) { built = {cells: g.cells, skipped: [...built.skipped, ...g.skipped]}; usedGeneral = true; } }
  const {cells, skipped} = built;
  const out = {...base, cells, skipped};
  if (usedGeneral) out.notes.push('N\u00e3o h\u00e1 benchmark espec\u00edfico deste tipo de trabalho com duas das suas IAs. Usei a evid\u00eancia geral, que n\u00e3o mede este tipo de tarefa.');
  if (categories.some(c => [C.code, C.mobile].includes(c.name)) || cells.some(c => c.agentDependent)) out.notes.push('As notas de programa\u00e7\u00e3o costumam depender do agente ou da ferramenta (o app, o Codex, o Claude Code) e n\u00e3o s\u00f3 do modelo. O aplicativo n\u00e3o sabe qual voc\u00ea vai usar.');
  const measured = new Set(cells.flatMap(c => c.ranked.map(r => r.key)));
  out.unmeasured = inCat.filter(c => !measured.has(c.key)).map(c => c.variant);
  if (!cells.length) return {...out, status: 'sem-evidencia', headline: 'Sem evid\u00eancia suficiente para este tipo de trabalho: nenhum benchmark mediu, com o mesmo esfor\u00e7o, pelo menos duas das suas IAs. Isso n\u00e3o significa que alguma seja ruim.'};
  const stat = new Map(inCat.filter(c => measured.has(c.key)).map(c => [c.key, {...c, wins: 0, cells: 0, rankSum: 0, bestGap: null}]));
  for (const cell of cells) cell.ranked.forEach((r, i) => {
    const s = stat.get(r.key); s.cells++; s.rankSum += i + 1;
    if (i === 0) { s.wins++; const gap = (r.score - cell.ranked[1].score) / Math.max(Math.abs(r.score), 1); s.bestGap = s.bestGap === null ? gap : Math.min(s.bestGap, gap); }
  });
  const order = [...stat.values()].sort((a, b) => b.wins / b.cells - a.wins / a.cells || b.wins - a.wins || a.rankSum / a.cells - b.rankSum / b.cells || a.variant.localeCompare(b.variant, 'pt-BR'));
  const bench = new Set(cells.map(c => c.benchmarkId)).size, top = order[0];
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
  if (previous?.modelId) {
    const pm = (models || []).find(m => m.id === previous.modelId);
    if (pm?.name) { const pk = variantKey(pm.name), rank = stat.get(pk);
      if (top && pk === top.key) out.notes.push(`\u00c9 a mesma IA da etapa anterior (${pm.name}): n\u00e3o precisa levar o contexto para outra conversa.`);
      else if (rank) out.notes.push(`A etapa anterior usa ${pm.name}, que aparece com ${rank.wins} vit\u00f3ria(s) em ${rank.cells} resultado(s) aqui. Trocar de IA exige levar o contexto; o kit da etapa faz isso.`); }
  }
  return out;
}

// All steps of a plan, in execution order, for the overview.
export function recommendPlan({plan, project, models, ev, order}) {
  const byId = new Map(plan.steps.map(s => [s.id, s]));
  return (order || plan.steps.map(s => s.id)).map(id => { const s = byId.get(id), prev = s.deps.map(d => byId.get(d)).filter(Boolean).find(d => d.modelId) || null; return {id, step: s, rec: recommend({step: s, project, models, ev, previous: prev})}; });
}
export const STATUS_LABEL = {forte: 'Evid\u00eancia forte', moderada: 'Evid\u00eancia moderada', limitada: 'Evid\u00eancia limitada', divergente: 'Benchmarks divergentes', 'sem-evidencia': 'Sem evid\u00eancia suficiente', 'unica-opcao': '\u00danica op\u00e7\u00e3o eleg\u00edvel', 'sem-candidatos': 'Sem IA eleg\u00edvel'};
