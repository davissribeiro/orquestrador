// Prompt and hand-off text for one plan step. Pure functions: no DOM, no network, no ranking and no model recommendation.
// The person chooses the AI; this module only writes down what that AI needs to know.
import {schedule} from './planner.js';
import {TOOLS} from './tools-list.js';
import {CATEGORY_NAMES, SURFACES, COMPLEXITY} from './recommend.js';

export const MAX_RESULT = 50000;
export const CLOSE_WORD = 'FECHAR ETAPA';
export const FINAL_HEADING = 'ARQUIVOS FINAIS';
export const PLAN_HEADING = 'PLANO DO PROJETO';
export const PROMPT_SOFT_LIMIT = 60000;
const clean = s => String(s ?? '').trim();

export const splitNames = text => [...new Set(String(text ?? '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean))];
export const baseName = p => String(p).replace(/\\/g, '/').split('/').pop().toLowerCase();
export const sameFile = (a, b) => String(a).replace(/\\/g, '/').toLowerCase() === String(b).replace(/\\/g, '/').toLowerCase() || baseName(a) === baseName(b);

export function stepNumber(plan, id) {
  const order = schedule(plan.steps).order;
  return { n: order.indexOf(id) + 1, total: order.length };
}

// Name of the access the person picked for a step, written the way Meus modelos shows it.
export function accessLabel(models, step) {
  const m = (models || []).find(x => x.id === step.modelId);
  if (m) return [m.name || 'Variante n\u00e3o informada', m.platform, m.plan, m.accessLabel, (TOOLS.find(t => t[0] === m.tool) || [])[1]].filter(Boolean).join(' / ');
  if (step.modelId) return 'Acesso removido de Meus modelos';
  return clean(step.aiOther);
}

// Files a step receives: whatever its direct dependencies produced plus what the person adds for this step.
export function stepInputFiles(plan, id) {
  const byId = new Map(plan.steps.map(s => [s.id, s])), s = byId.get(id);
  if (!s) return [];
  const fromDeps = s.deps.flatMap(d => splitNames(byId.get(d)?.outputFiles));
  return [...new Set([...fromDeps, ...splitNames(s.inputFiles)])];
}

export const missingResults = (plan, id) => {
  const byId = new Map(plan.steps.map(s => [s.id, s]));
  return (byId.get(id)?.deps || []).map(d => byId.get(d)).filter(d => d && !clean(d.result));
};

const section = (title, body) => clean(body) ? `## ${title}\n${clean(body)}\n\n` : '';

// v1.2: the step that writes the plan asks, in its closing, for the whole plan in the format the planner imports.
// The AI fills the type of work, difficulty, where each step runs and, as an opinion, which of the person's AIs it would use.
function planSection(plan, s, n, models) {
  const ais = (models || []).filter(m => String(m.name || '').trim() && !['Cota esgotada', 'Sem acesso'].includes(m.availability)).map(m => accessLabel(models, {modelId: m.id}));
  const review = s.origin === 'review' || plan.steps.some(x => x.id !== s.id && (x.state !== 'Pendente' || clean(x.result)));
  return `5. ${PLAN_HEADING}
(${review ? 'as etapas que faltam, decididas nesta conversa, no formato abaixo; a etapa 1 \u00e9 esta etapa, com o mesmo t\u00edtulo. N\u00e3o repita as etapas j\u00e1 feitas nem as em andamento: elas ficam no aplicativo como est\u00e3o. As etapas ainda n\u00e3o iniciadas do plano atual s\u00e3o substitu\u00eddas por estas; repita, com o mesmo t\u00edtulo, as que continuam valendo' : 'o plano completo do projeto, decidido nesta conversa, no formato abaixo; a etapa 1 \u00e9 esta etapa, com o mesmo t\u00edtulo'})
## Etapa 1: ${s.title}
- Objetivo: (uma ou duas frases)
- Entradas: (o que a etapa recebe)
- Entrega verific\u00e1vel: (como saber que terminou)
- Depende de: nenhuma etapa
- Tipo de trabalho: (um da lista)
- Dificuldade: (Simples, Intermedi\u00e1ria ou Complexa)
- Onde roda: (um da lista)
- \u00c2ncora: (sim, se as etapas seguintes precisam das decis\u00f5es dela; sen\u00e3o, n\u00e3o)
- IA sugerida: (uma das IAs da lista, ou "nenhuma")
## Etapa 2: (t\u00edtulo)
- (os mesmos campos; em Depende de, escreva os n\u00fameros, por exemplo: etapa 1, etapa 3)

Regras do ${PLAN_HEADING}: etapas espec\u00edficas deste projeto, com t\u00edtulos curtos e entregas verific\u00e1veis; nada gen\u00e9rico. Cada campo numa linha, come\u00e7ando com "- Nome do campo:". Etapas que podem ser feitas ao mesmo tempo dependem das mesmas etapas anteriores.
Tipo de trabalho, escolha exatamente um: ${CATEGORY_NAMES.join('; ')}.
Onde roda, escolha exatamente um: ${Object.values(SURFACES).join('; ')}. Use "Agente no reposit\u00f3rio" quando a etapa cria ou altera arquivos de c\u00f3digo de um projeto.
IA sugerida, escolha entre: ${ais.length ? ais.join('; ') : 'nenhuma IA cadastrada; escreva "nenhuma"'}. \u00c9 a sua opini\u00e3o; o aplicativo a confere com as medi\u00e7\u00f5es p\u00fablicas. N\u00e3o se indique por padr\u00e3o: para cada etapa, indique a IA mais leve ou com mais cota da lista que fa\u00e7a bem aquele trabalho, e reserve as mais fortes para as etapas realmente complexas.

`;
}
// The plan written in a closing summary, ready for parsePlanMarkdown. Empty when the summary has none.
const PLAN_RE = /^[ \t>*_#`]*(?:\d+[.)]\s*)?[*_]*PLANO\s+DO\s+PROJETO[*_]*\s*:?[ \t]*$/im;
const FINAL_LINE = /^[ \t>*_#`]*ARQUIVOS\s+FINAIS[*_`:]*[ \t]*$/im;
export function extractPlan(text) {
  const all = String(text ?? '').replace(/\r\n?/g, '\n'), m = PLAN_RE.exec(all);
  if (!m) return '';
  let rest = all.slice(m.index + m[0].length);
  const end = FINAL_LINE.exec(rest); if (end) rest = rest.slice(0, end.index);
  rest = rest.replace(/^[ \t>*_]*(?:#{1,4}[ \t]*)?(?:\*\*)?(Etapa\s+\d+\s*[:.\u2013\u2014-])/gim, '## $1').replace(/^(## Etapa[^\n]*?)\*\*\s*$/gm, '$1');
  return /^## Etapa\s+\d+/m.test(rest) ? rest.trim() : '';
}
const withoutPlan = text => { const all = String(text ?? ''), m = PLAN_RE.exec(all); if (!m) return all; const rest = all.slice(m.index), end = FINAL_LINE.exec(rest); return all.slice(0, m.index) + (end ? rest.slice(end.index) : ''); };

export function buildStepPrompt(project, plan, id, models = []) {
  const byId = new Map(plan.steps.map(s => [s.id, s])), s = byId.get(id);
  if (!s) return '';
  const { n, total } = stepNumber(plan, id), order = schedule(plan.steps).order;
  const p = project || {};
  const context = [
    p.name && `Projeto: ${clean(p.name)}`,
    p.originalRequest && `Pedido original: ${clean(p.originalRequest)}`,
    p.objective && `Objetivo do projeto: ${clean(p.objective)}`,
    p.deliverable && `Entrega esperada do projeto: ${clean(p.deliverable)}`,
    p.constraints && `Restri\u00e7\u00f5es: ${clean(p.constraints)}`,
    p.description && clean(p.description) !== clean(p.name) && `Contexto adicional: ${clean(p.description)}`
  ].filter(Boolean).join('\n');
  const files = stepInputFiles(plan, id);
  const inputs = clean(s.inputs) + (files.length ? `${clean(s.inputs) ? '\n\n' : ''}Arquivos anexados nesta conversa: ${files.join(', ')}.` : '');
  const previous = s.deps.slice().sort((a, b) => order.indexOf(a) - order.indexOf(b)).map(d => byId.get(d)).filter(Boolean).map(d => {
    const num = order.indexOf(d.id) + 1, out = splitNames(d.outputFiles);
    return `### Etapa ${num}: ${d.title}\n${clean(d.result) || '(resumo final ainda n\u00e3o registrado; se precisar dele, pe\u00e7a antes de come\u00e7ar)'}${out.length ? `\nArquivos desta etapa: ${out.join(', ')}.` : ''}`;
  }).join('\n\n');
  // v1.2: summaries of anchor steps (scope, architecture) reach every later step that depends on them, even indirectly.
  const ancestors = new Set(), stack = [...s.deps];
  while (stack.length) { const d = stack.pop(); if (ancestors.has(d)) continue; ancestors.add(d); stack.push(...(byId.get(d)?.deps || [])); }
  const anchors = order.filter(d => ancestors.has(d) && !s.deps.includes(d) && byId.get(d)?.anchor === 'sim').map(d => byId.get(d)).map(d => `### Etapa ${order.indexOf(d.id) + 1}: ${d.title}\n${clean(d.result) || '(resumo final ainda n\u00e3o registrado)'}`).join('\n\n');
  // v1.3: a scope or review step sees the whole project so far: every other summary and the steps not started yet.
  let progress = '', pending = '';
  if (s.planStep === 'sim') {
    const shown = new Set([...s.deps, ...ancestors].filter(d => s.deps.includes(d) || byId.get(d)?.anchor === 'sim'));
    progress = order.map(d => byId.get(d)).filter(d => d && d.id !== s.id && !shown.has(d.id) && (clean(d.result) || d.state !== 'Pendente')).map(d => {
      const out = splitNames(d.outputFiles);
      return `### Etapa ${order.indexOf(d.id) + 1}: ${d.title} (${d.state === 'Conclu\u00edda' ? 'conclu\u00edda' : d.state === 'Pendente' ? 'n\u00e3o iniciada' : d.state.toLowerCase()})\n${clean(d.result) || '(sem resumo final registrado)'}${out.length ? `\nArquivos desta etapa: ${out.join(', ')}.` : ''}`;
    }).join('\n\n');
    pending = order.map(d => byId.get(d)).filter(d => d && d.id !== s.id && d.state === 'Pendente' && !clean(d.result)).map(d => `- ${d.title}${clean(d.description) ? ': ' + clean(d.description) : ''}`).join('\n');
  }
  // A removed access has no name to give: the prompt then says nothing about the environment instead of printing a placeholder.
  const model = (models || []).find(x => x.id === s.modelId), label = model ? accessLabel(models, s) : clean(s.aiOther);
  const env = label ? [`Voc\u00ea est\u00e1 sendo usado em: ${label}.`, model && clean(model.tools) && `Ferramentas dispon\u00edveis para mim: ${clean(model.tools)}.`, model && clean(model.constraints) && `Limites que conhe\u00e7o: ${clean(model.constraints)}.`].filter(Boolean).join('\n') : '';
  const work = `## Como trabalhar\n- Esta etapa pode levar v\u00e1rias mensagens: converse comigo at\u00e9 chegarmos ao resultado.\n- Fa\u00e7a somente esta etapa; n\u00e3o antecipe as seguintes.\n- Se faltar informa\u00e7\u00e3o ou arquivo, diga o que falta antes de come\u00e7ar.\n- N\u00e3o encerre a etapa por conta pr\u00f3pria. S\u00f3 fa\u00e7a o fechamento quando eu escrever ${CLOSE_WORD}.\n\n`;
  const close = `## Fechamento da etapa\nQuando eu escrever ${CLOSE_WORD}, responda somente com o texto abaixo, neste formato exato, sem nada antes nem depois. Coloque TODO o texto dentro de um \u00fanico bloco de c\u00f3digo (tr\u00eas crases no in\u00edcio e no fim), para que eu possa copiar sem perder as quebras de linha.\n\nRESUMO FINAL DA ETAPA ${n}: ${s.title}\n\n1. O que foi feito: (resumo objetivo do desenvolvimento da etapa)\n\n2. Decis\u00f5es tomadas: (decis\u00f5es e o motivo de cada uma)\n\n3. Pend\u00eancias: (o que ficou em aberto ou precisa de confirma\u00e7\u00e3o; escreva "Nenhuma" se n\u00e3o houver)\n\n4. Para as pr\u00f3ximas etapas: (o que quem continuar precisa saber)\n\n${s.planStep === 'sim' ? planSection(plan, s, n, models) : ''}${FINAL_HEADING}\nnome_exato.extens\u00e3o\noutro_nome.extens\u00e3o\n\nRegras da se\u00e7\u00e3o ${FINAL_HEADING}: escreva o t\u00edtulo sozinho numa linha; depois, UM arquivo por linha, somente o nome exato com a extens\u00e3o, sem marcadores, sem numera\u00e7\u00e3o e sem descri\u00e7\u00e3o. Liste somente os arquivos finais que voc\u00ea gerou. N\u00e3o liste vers\u00f5es intermedi\u00e1rias nem arquivos que eu enviei. Se n\u00e3o gerou nenhum, escreva apenas: Nenhum arquivo gerado.\n`;
  return `# Etapa ${n} de ${total}: ${s.title}\n\n`
    + section('Contexto do projeto', context)
    + section('O que fazer nesta etapa', s.description)
    + section('Entradas', inputs)
    + section('Decis\u00f5es de base do projeto (etapas \u00e2ncora)', anchors)
    + section('Resumo final das etapas anteriores', previous)
    + section('Outras etapas j\u00e1 feitas ou em andamento', progress)
    + section('Etapas ainda n\u00e3o iniciadas do plano atual (reavalie: podem mudar, sair ou ganhar outras)', pending)
    + section('O que deve ser entregue', s.deliverable)
    + section('Anota\u00e7\u00f5es', s.notes)
    + section('Ambiente', env)
    + work + close;
}

// Short message to send when the person decides the step is done (or when the AI forgot the format).
export const closingRequest = (plan, id) => { const {n} = stepNumber(plan, id), s = plan.steps.find(x => x.id === id); return `${CLOSE_WORD}. Responda agora somente com o RESUMO FINAL DA ETAPA ${n} no formato combinado, tudo dentro de um \u00fanico bloco de c\u00f3digo.${s?.planStep === 'sim' ? ` Inclua a se\u00e7\u00e3o ${PLAN_HEADING} com as etapas no formato combinado.` : ''} Na se\u00e7\u00e3o ${FINAL_HEADING}, um arquivo por linha, somente o nome exato com a extens\u00e3o.`; };
// v1.3: the closing request can be edited by hand, like the prompt.
export const effectiveClose = (plan, id) => { const s = plan.steps.find(x => x.id === id); return s && clean(s.closeCustom) ? s.closeCustom : closingRequest(plan, id); };

// The prompt the person sees and copies: the hand-edited one when there is one, otherwise the generated one.
export const effectivePrompt = (project, plan, id, models = []) => { const s = plan.steps.find(x => x.id === id); return s && clean(s.promptCustom) ? s.promptCustom : buildStepPrompt(project, plan, id, models); };

// Reads the ARQUIVOS FINAIS section of a closing summary and returns the exact file names, in order, without repeats.
// A summary copied from a chat often loses its line breaks, so the section is found anywhere in the text and each name is
// located by its extension. A name is a run of characters (spaces allowed) that ends in ".ext" right before a separator.
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[*_`#>:\s]+/g, ' ').trim();
const HEAD = /(^|[\s*_`#>.:;)\]])ARQUIVOS\s+FINAIS(?=[\s*_`#:]|$)/i;
const NONE = /^[\s*_`#:\-\u2022]*(nenhum|n\u00e3o|nao)\b/i;
const NEXT_SECTION = /\s+(?:\d+[.)]\s+)?(?:Observa\u00e7\u00e3o|Observa\u00e7\u00f5es|Pend\u00eancias|Decis\u00f5es(?: tomadas)?|Para as pr\u00f3ximas etapas|O que foi feito|RESUMO FINAL)\b[^\n]*?:/i;
const EXT = '[A-Za-z0-9]{1,8}';
// A file name inside a stretch of text: starts at a line/bullet/space boundary, may contain single spaces, ends in .ext.
const NAME = new RegExp('(?:^|[\\s\\-*\u2022`(\\[,;])((?:[A-Za-z0-9_\u00c0-\u00ff][\\w\u00c0-\u00ff.()+/\\-]*(?: [\\w\u00c0-\u00ff.()+/\\-]+)*?|[\\w\u00c0-\u00ff.()+/\\-]+)\\.' + EXT + ')(?=$|[\\s:;,)\\]`*\u2014\u2013]|\\s*[-\u2014\u2013]\\s)', 'g');
export function hasFinalFilesSection(text) { return HEAD.test(withoutPlan(String(text ?? ''))); }
export function parseFinalFiles(text) {
  const all = withoutPlan(String(text ?? '').replace(/\r\n?/g, '\n')), m = HEAD.exec(all);
  if (!m) return [];
  let rest = all.slice(m.index + m[0].length).replace(/^[\s*_`#:]+/, '');
  if (NONE.test(rest) && !/^[\s*_`#:\-\u2022]*(n[a\u00e3]o)\s+\w+\.[A-Za-z0-9]{1,8}\b/i.test(rest)) return [];
  const stop = NEXT_SECTION.exec(rest); if (stop) rest = rest.slice(0, stop.index);
  const blank = rest.search(/\n\s*\n(?=\s*\S)/); if (blank > 0 && /\.[A-Za-z0-9]{1,8}\b/.test(rest.slice(0, blank))) rest = rest.slice(0, blank);
  const out = [];
  // Each description may mention extensions ("arquivo em formato .docx") or quoted words: cut a description at its separator first.
  for (const piece of splitItems(rest)) {
    const item = piece.replace(/^[\s\-*\u2022]+/, '').replace(/^\d+[.)]\s*/, '').replace(/[*`]/g, '').trim();
    if (!item) continue;
    // The file name ends at its extension. Look for it before the first ":" or "(" and, among the possible names in that stretch, take the one
    // that starts earliest and is longest, so "Etapa 1 - base.txt" keeps its hyphen while "relatorio.pdf - resumo" stops at the extension.
    const head = item.split(/:\s|\s*\(/)[0].trim();
    // "a.txt b.json c.docx": several extensions in a row mean several files, not one name with spaces.
    const pieces = head.split(new RegExp('(?<=\\.' + EXT + ')\\s+(?=[^\\s]+\\.' + EXT + '(?:\\s|$))'));
    for (const one of pieces) {
      const f = [...(' ' + one).matchAll(NAME)].map(x => x[1].trim());
      const nm = f.length ? f[0] : null;
      if (!nm || /[:*?"<>|\\]/.test(nm) || /^\.+$/.test(nm)) continue;
      if (!out.some(x => x.toLowerCase() === nm.toLowerCase())) out.push(nm);
    }
  }
  return out;
}
// Splits the section into one piece per file. With line breaks it is one line per file; without them, a new item starts where a
// description ends and another file name begins, which the next ".ext:" or ".ext \u2014" marks.
function splitItems(text) {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean);
  if (lines.length > 1) return lines.filter(l => !/^\d+[.)]\s+[A-Z\u00c1\u00c9\u00cd\u00d3\u00da][^.]*:/.test(l) || /\.[A-Za-z0-9]{1,8}\b/.test(l.split(':')[0]));
  const flat = lines[0] || '';
  // Candidate item starts: "name.ext:", "name.ext \u2014" or "name.ext (" preceded by a boundary. The boundary is strong (two spaces, bullet, ")" or
  // ".") or weak (a single space). A weak boundary only counts once the text before it already holds a ":" , i.e. a description is under way;
  // otherwise "log final.txt: x" would be cut into "log" and "final.txt".
  const re = new RegExp('(^|\\s{2,}|\\s(?=[-*\u2022]\\s)|(?<=\\))\\s+|(?<=[.;])\\s+|(?<=[a-z\u00e0-\u00ff0-9])\\s+)(?=[^\\s:()]+(?: [^\\s:()]+){0,6}\\.' + EXT + '\\s*(?::|\\s[\u2014\u2013-]\\s|\\())', 'g');
  const starts = [];
  for (const m of flat.matchAll(re)) {
    const strong = m[1] === '' || /\s{2,}/.test(m[1]) || /^\s+$/.test(m[1]) === false || /[-*\u2022]/.test(flat.slice(m.index + m[0].length, m.index + m[0].length + 2));
    const before = flat.slice(0, m.index);
    const weakOk = /:/.test(before.split(/\s{2,}/).pop());
    if (m.index === 0 || strong || weakOk) starts.push(m.index + m[0].length);
  }
  if (!starts.length) return [flat];
  const cuts = [0, ...starts.filter(i => i > 0)].sort((a, b) => a - b);
  return cuts.map((c, i) => flat.slice(c, cuts[i + 1] ?? flat.length));
}

export function promptWarnings(project, plan, id, models = []) {
  const out = [], miss = missingResults(plan, id), text = buildStepPrompt(project, plan, id, models);
  if (miss.length) out.push(`Falta registrar o resumo final de: ${miss.map(m => m.title).join('; ')}.`);
  if (text.length > PROMPT_SOFT_LIMIT) out.push(`O prompt tem ${text.length.toLocaleString('pt-BR')} caracteres e pode n\u00e3o caber em alguns chats. Resuma os resultados das etapas anteriores.`);
  return out;
}
