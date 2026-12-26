// Prompt and hand-off text for one plan step. Pure functions: no DOM, no network, no ranking and no model recommendation.
// The person chooses the AI; this module only writes down what that AI needs to know.
import {schedule} from './planner.js';

export const MAX_RESULT = 50000;
export const CLOSE_WORD = 'FECHAR ETAPA';
export const FINAL_HEADING = 'ARQUIVOS FINAIS';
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
  if (m) return [m.name || 'Variante n\u00e3o informada', m.platform, m.plan, m.accessLabel].filter(Boolean).join(' / ');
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
  // A removed access has no name to give: the prompt then says nothing about the environment instead of printing a placeholder.
  const model = (models || []).find(x => x.id === s.modelId), label = model ? accessLabel(models, s) : clean(s.aiOther);
  const env = label ? [`Voc\u00ea est\u00e1 sendo usado em: ${label}.`, model && clean(model.tools) && `Ferramentas dispon\u00edveis para mim: ${clean(model.tools)}.`, model && clean(model.constraints) && `Limites que conhe\u00e7o: ${clean(model.constraints)}.`].filter(Boolean).join('\n') : '';
  const work = `## Como trabalhar\n- Esta etapa pode levar v\u00e1rias mensagens: converse comigo at\u00e9 chegarmos ao resultado.\n- Fa\u00e7a somente esta etapa; n\u00e3o antecipe as seguintes.\n- Se faltar informa\u00e7\u00e3o ou arquivo, diga o que falta antes de come\u00e7ar.\n- N\u00e3o encerre a etapa por conta pr\u00f3pria. S\u00f3 fa\u00e7a o fechamento quando eu escrever ${CLOSE_WORD}.\n\n`;
  const close = `## Fechamento da etapa\nQuando eu escrever ${CLOSE_WORD}, responda somente com o texto abaixo, neste formato exato, sem nada antes nem depois:\n\nRESUMO FINAL DA ETAPA ${n}: ${s.title}\n1. O que foi feito: (resumo objetivo do desenvolvimento da etapa)\n2. Decis\u00f5es tomadas: (decis\u00f5es e o motivo de cada uma)\n3. Pend\u00eancias: (o que ficou em aberto ou precisa de confirma\u00e7\u00e3o; escreva "Nenhuma" se n\u00e3o houver)\n4. Para as pr\u00f3ximas etapas: (o que quem continuar precisa saber)\n${FINAL_HEADING}\n- nome_exato.extens\u00e3o: o que \u00e9 (uma linha por arquivo)\n\nEm ${FINAL_HEADING}, liste somente os arquivos finais que voc\u00ea gerou, com o nome exato e a extens\u00e3o. N\u00e3o liste vers\u00f5es intermedi\u00e1rias nem arquivos que eu enviei. Se n\u00e3o gerou nenhum, escreva: Nenhum arquivo gerado.\n`;
  return `# Etapa ${n} de ${total}: ${s.title}\n\n`
    + section('Contexto do projeto', context)
    + section('O que fazer nesta etapa', s.description)
    + section('Entradas', inputs)
    + section('Resumo final das etapas anteriores', previous)
    + section('O que deve ser entregue', s.deliverable)
    + section('Anota\u00e7\u00f5es', s.notes)
    + section('Ambiente', env)
    + work + close;
}

// Short message to send when the person decides the step is done (or when the AI forgot the format).
export const closingRequest = (plan, id) => { const {n} = stepNumber(plan, id); return `${CLOSE_WORD}. Responda agora somente com o RESUMO FINAL DA ETAPA ${n} no formato combinado, incluindo a se\u00e7\u00e3o ${FINAL_HEADING} com o nome exato e a extens\u00e3o de cada arquivo final.`; };

// The prompt the person sees and copies: the hand-edited one when there is one, otherwise the generated one.
export const effectivePrompt = (project, plan, id, models = []) => { const s = plan.steps.find(x => x.id === id); return s && clean(s.promptCustom) ? s.promptCustom : buildStepPrompt(project, plan, id, models); };

// Reads the ARQUIVOS FINAIS section of a closing summary and returns the exact file names, in order, without repeats.
const FILE = /^(.*?\.[A-Za-z0-9]{1,8})(?=$|\s+[\u2014\u2013-]\s|\s*[:(]|\s{2,})/;
const fold = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[*_`#>:\s]+/g, ' ').trim();
export function hasFinalFilesSection(text) { return String(text ?? '').split(/\r?\n/).some(l => fold(l) === 'arquivos finais'); }
export function parseFinalFiles(text) {
  const lines = String(text ?? '').split(/\r?\n/), out = [];
  const at = lines.findIndex(l => fold(l) === 'arquivos finais');
  if (at < 0) return out;
  for (let i = at + 1; i < lines.length; i++) {
    const raw = lines[i].trim();
    if (!raw) { if (out.length) break; continue; }
    if (/^(nenhum|n\u00e3o|nao)\b/i.test(raw.replace(/^[-*\u2022\d.)\s]+/, ''))) break;
    if (/^[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00c2\u00ca\u00d4\u00c3\u00d5 ]{6,}:?$/.test(raw)) break;
    const item = raw.replace(/^[-*\u2022]\s*/, '').replace(/^\d+[.)]\s*/, '').replace(/[*`]/g, '').trim();
    const m = item.match(FILE);
    if (!m) { if (out.length) break; continue; }
    const name = m[1].trim();
    if (/[:*?"<>|\\]/.test(name)) { if (out.length) break; continue; }
    if (!out.some(x => x.toLowerCase() === name.toLowerCase())) out.push(name);
  }
  return out;
}

export function promptWarnings(project, plan, id, models = []) {
  const out = [], miss = missingResults(plan, id), text = buildStepPrompt(project, plan, id, models);
  if (miss.length) out.push(`Falta registrar o resumo final de: ${miss.map(m => m.title).join('; ')}.`);
  if (text.length > PROMPT_SOFT_LIMIT) out.push(`O prompt tem ${text.length.toLocaleString('pt-BR')} caracteres e pode n\u00e3o caber em alguns chats. Resuma os resultados das etapas anteriores.`);
  return out;
}
