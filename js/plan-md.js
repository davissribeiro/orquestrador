// Plan <-> Markdown. The export uses fenced blocks for free text, so a result that contains headings or "Situa\u00e7\u00e3o:" lines
// can be imported back without ambiguity. The parser also accepts plain "Campo: texto" lines, so a plan restructured by an AI imports too.
import {schedule, STATES, stateLabel, stateFromText, emptyWorkPlan, validPlan, PLAN_LIMIT} from './planner.js';
import {splitNames, accessLabel} from './prompts.js';
import {CATEGORY_NAMES, COMPLEXITY, SURFACES, surfaceFromText} from './recommend.js';

export const MD_LIMIT = 2 * 1024 * 1024;
const clean = s => String(s ?? '').trim();
const norm = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const TEXT = [['description', 'Objetivo'], ['inputs', 'Entradas'], ['deliverable', 'Entrega verific\u00e1vel'], ['notes', 'Anota\u00e7\u00f5es'], ['result', 'Resumo final'], ['promptCustom', 'Prompt editado']];
const TEXT_ALIAS = new Map([['objetivo', 'description'], ['entradas', 'inputs'], ['entrega verificavel', 'deliverable'], ['anotacoes', 'notes'], ['resumo final', 'result'], ['resultado registrado', 'result'], ['resultado', 'result'], ['prompt editado', 'promptCustom']]);
const META_ALIAS = new Map([['situacao', 'state'], ['depende de', 'deps'], ['ia', 'ai'], ['ia escolhida', 'ai'], ['arquivos de entrada', 'inputFiles'], ['arquivos gerados', 'outputFiles'], ['tipo de trabalho', 'taskCategory'], ['tipo', 'taskCategory'], ['dificuldade', 'complexity'], ['onde roda', 'surface'], ['ancora', 'anchor'], ['gera o plano', 'planStep'], ['ia sugerida', 'plannerAi'], ['ia sugerida pela ia planejadora', 'plannerAi']]);
const LIMITS = {description: 2000, inputs: 2000, deliverable: 2000, notes: 2000, result: 50000, inputFiles: 2000, outputFiles: 2000, aiOther: 200, promptCustom: 60000, plannerAi: 200};
const yes = t => /^\s*(sim|s|yes)\b/i.test(String(t ?? ''));
const categoryFrom = t => { const k = norm(t).replace(/[.;]+$/, ''); return k ? CATEGORY_NAMES.find(n => norm(n) === k) || CATEGORY_NAMES.find(n => norm(n).startsWith(k) || k.startsWith(norm(n))) || '' : ''; };
const complexityFrom = t => { const k = norm(t); return Object.entries(COMPLEXITY).find(([, v]) => k.startsWith(norm(v)))?.[0] || (/compl|dific/.test(k) ? 'complex' : /simpl|leve|facil/.test(k) ? 'simple' : /interm|medi/.test(k) ? 'medium' : ''); };

function fence(text) {
  let n = 3; for (const m of String(text).matchAll(/^\s*(~{3,})/gm)) n = Math.max(n, m[1].length + 1);
  return '~'.repeat(n);
}

export function planMarkdown(project, plan, models = []) {
  const order = schedule(plan.steps).order, byId = new Map(plan.steps.map(s => [s.id, s])), p = project || {};
  const one = s => clean(s).replace(/\s+/g, ' ');
  const head = [`# Plano: ${one(p.name) || 'Projeto'}`, '> Exportado do Orquestrador. Para importar de volta, mantenha os t\u00edtulos "## Etapa N: ..." e os blocos de texto entre cercas (~~~).',
    p.originalRequest && `- Pedido original: ${one(p.originalRequest)}`, p.objective && `- Objetivo do projeto: ${one(p.objective)}`, p.deliverable && `- Entrega esperada: ${one(p.deliverable)}`, p.constraints && `- Restri\u00e7\u00f5es: ${one(p.constraints)}`].filter(Boolean).join('\n\n');
  const steps = order.map((id, i) => {
    const s = byId.get(id), deps = s.deps.map(d => `etapa ${order.indexOf(d) + 1}`).join(', '), ai = accessLabel(models, s);
    const meta = [`## Etapa ${i + 1}: ${one(s.title)}`, `- Situa\u00e7\u00e3o: ${stateLabel(s.state)}`, `- Depende de: ${deps || 'nenhuma etapa'}`, ai && `- IA escolhida: ${one(ai)}`,
      splitNames(s.inputFiles).length && `- Arquivos de entrada: ${splitNames(s.inputFiles).join(', ')}`, splitNames(s.outputFiles).length && `- Arquivos gerados: ${splitNames(s.outputFiles).join(', ')}`,
      s.taskCategory && `- Tipo de trabalho: ${s.taskCategory}`, COMPLEXITY[s.complexity] && `- Dificuldade: ${COMPLEXITY[s.complexity]}`, SURFACES[s.surface] && `- Onde roda: ${SURFACES[s.surface]}`,
      s.anchor === 'sim' && '- \u00c2ncora: sim', s.planStep === 'sim' && '- Gera o plano: sim', clean(s.plannerAi) && `- IA sugerida: ${one(s.plannerAi)}`].filter(Boolean).join('\n');
    const blocks = TEXT.filter(([k]) => clean(s[k])).map(([k, label]) => { const f = fence(s[k]); return `### ${label}\n${f}\n${clean(s[k])}\n${f}`; });
    return [meta, ...blocks].join('\n\n');
  });
  return head + '\n\n' + steps.join('\n\n') + '\n';
}

const FENCE_OPEN = /^\s*(~{3,}|`{3,})\s*[\w-]*\s*$/;
export function parsePlanMarkdown(input) {
  const text = String(input ?? '').replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  if (text.length > MD_LIMIT) return {error: 'O arquivo passa de 2 MB.'};
  const lines = text.split('\n'), warnings = [], steps = [];
  let name = '', cur = null, i = 0;
  const header = /^#{2}\s+Etapa\s+(\d+)\s*[:.\u2013\u2014-]\s*(.+?)\s*$/i;
  const readFence = (start) => {
    const open = lines[start].trim().match(/^(~{3,}|`{3,})/)[1], out = [];
    let j = start + 1;
    while (j < lines.length) { const t = lines[j].trim(); if (t.length >= open.length && t.split('').every(c => c === open[0])) return {text: out.join('\n'), end: j + 1}; out.push(lines[j]); j++; }
    return {text: out.join('\n'), end: j, unterminated: true};
  };
  const isBoundary = line => header.test(line) || /^###\s+\S/.test(line);
  while (i < lines.length) {
    const line = lines[i], h = line.match(header);
    if (h) { cur = {number: Number(h[1]), title: h[2].replace(/[*_`]/g, '').trim(), state: '', deps: null, ai: '', inputFiles: '', outputFiles: '', taskCategory: '', complexity: '', surface: '', anchor: '', planStep: '', plannerAi: ''}; steps.push(cur); i++; continue; }
    const top = line.match(/^#\s+Plano\s*:\s*(.+)$/i); if (!cur && top) { name = top[1].trim(); i++; continue; }
    if (!cur) { i++; continue; }
    const sec = line.match(/^###\s+(.+?)\s*$/);
    if (sec && TEXT_ALIAS.has(norm(sec[1]))) {
      const key = TEXT_ALIAS.get(norm(sec[1])); let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j < lines.length && FENCE_OPEN.test(lines[j])) { const f = readFence(j); if (f.unterminated) warnings.push(`Etapa ${cur.number}: bloco "${sec[1]}" sem fechamento; usei o texto at\u00e9 o fim.`); cur[key] = f.text.trim(); i = f.end; continue; }
      const out = []; j = i + 1;
      while (j < lines.length && !isBoundary(lines[j])) out.push(lines[j++]);
      cur[key] = out.join('\n').trim(); i = j; continue;
    }
    const kv = line.match(/^\s*[-*]?\s*([^:\n]{2,40}):\s*(.*)$/);
    if (kv) {
      const k = norm(kv[1]);
      if (META_ALIAS.has(k)) { cur[META_ALIAS.get(k)] = kv[2].trim(); i++; continue; }
      if (TEXT_ALIAS.has(k)) {
        const key = TEXT_ALIAS.get(k), out = kv[2] ? [kv[2]] : []; let j = i + 1;
        while (j < lines.length && !isBoundary(lines[j])) { const m = lines[j].match(/^\s*[-*]?\s*([^:\n]{2,40}):/); if (m && (META_ALIAS.has(norm(m[1])) || TEXT_ALIAS.has(norm(m[1])))) break; out.push(lines[j]); j++; }
        cur[key] = out.join('\n').trim(); i = j; continue;
      }
    }
    i++;
  }
  if (!steps.length) return {error: 'N\u00e3o encontrei etapas. Cada etapa precisa de um t\u00edtulo no formato "## Etapa 1: T\u00edtulo".'};
  if (steps.length > PLAN_LIMIT) return {error: `O plano tem mais de ${PLAN_LIMIT} etapas.`};
  return {name, steps, warnings};
}

export function planFromMarkdown(text, models = []) {
  const r = parsePlanMarkdown(text); if (r.error) return r;
  const warnings = [...r.warnings], uid = () => globalThis.crypto.randomUUID();
  const byNumber = new Map(); r.steps.forEach((s, i) => { if (byNumber.has(s.number)) warnings.push(`H\u00e1 duas etapas com o n\u00famero ${s.number}; as depend\u00eancias usam a primeira.`); else byNumber.set(s.number, {id: uid(), i}); });
  const steps = r.steps.map((s, i) => {
    const me = byNumber.get(s.number)?.i === i ? byNumber.get(s.number).id : uid();
    let state = 'Pendente';
    if (s.state) { const f = stateFromText(s.state); if (f) state = f; else warnings.push(`Etapa ${s.number}: situa\u00e7\u00e3o "${s.state}" desconhecida; usei N\u00e3o iniciado.`); }
    let deps = [];
    if (s.deps && !/^\s*(nenhuma|nenhum|n\u00e3o|nao|-|\u2014)/i.test(s.deps)) {
      for (const n of (s.deps.match(/\d+/g) || []).map(Number)) { const t = byNumber.get(n); if (!t) warnings.push(`Etapa ${s.number}: depende da etapa ${n}, que n\u00e3o existe; removi a depend\u00eancia.`); else if (t.id !== me) deps.push(t.id); }
    }
    let modelId = '', aiOther = '';
    if (s.ai) { const m = (models || []).find(x => norm(accessLabel([x], {modelId: x.id})) === norm(s.ai)); if (m) modelId = m.id; else aiOther = s.ai; }
    const cut = (k, v) => { const t = String(v ?? ''); if (t.length > LIMITS[k]) { warnings.push(`Etapa ${s.number}: o campo ${k} passou de ${LIMITS[k]} caracteres e foi cortado.`); return t.slice(0, LIMITS[k]); } return t; };
    const step = {id: me, title: s.title.slice(0, 200), description: cut('description', s.description), inputs: cut('inputs', s.inputs), deliverable: cut('deliverable', s.deliverable), notes: cut('notes', s.notes),
      category: 'general', deps: [...new Set(deps)], state, modelId, aiOther: cut('aiOther', aiOther), result: cut('result', s.result), inputFiles: cut('inputFiles', splitNames(s.inputFiles).join('\n')), outputFiles: cut('outputFiles', splitNames(s.outputFiles).join('\n')), promptCustom: cut('promptCustom', s.promptCustom),
      taskCategory: categoryFrom(s.taskCategory), complexity: complexityFrom(s.complexity), surface: surfaceFromText(s.surface), anchor: yes(s.anchor) ? 'sim' : '', planStep: yes(s.planStep) ? 'sim' : '', plannerAi: /^\s*(nenhum|nenhuma|-|\u2014)?\s*$/i.test(s.plannerAi) ? '' : cut('plannerAi', s.plannerAi.trim()), origin: 'imported', edited: true};
    if (s.taskCategory && !step.taskCategory) warnings.push(`Etapa ${s.number}: tipo de trabalho "${s.taskCategory}" n\u00e3o reconhecido; a etapa fica com o tipo autom\u00e1tico.`);
    if (s.surface && !step.surface) warnings.push(`Etapa ${s.number}: "Onde roda: ${s.surface}" n\u00e3o reconhecido.`);
    return step;
  });
  const plan = {...emptyWorkPlan(), origin: 'imported', steps};
  const sc = schedule(steps);
  if (!sc.ok) return {error: 'O plano importado tem um problema nas depend\u00eancias: ' + sc.errors[0]};
  if (!validPlan(plan)) return {error: 'O plano importado n\u00e3o \u00e9 v\u00e1lido.'};
  return {plan, warnings, name: r.name};
}
