// Prompt and hand-off text for one plan step. Pure functions: no DOM, no network, no ranking and no model recommendation.
// The person chooses the AI; this module only writes down what that AI needs to know.
import {schedule} from './planner.js';

export const MAX_RESULT = 50000;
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
    return `### Etapa ${num}: ${d.title}\n${clean(d.result) || '(resultado ainda n\u00e3o registrado; se precisar dele, pe\u00e7a antes de come\u00e7ar)'}${out.length ? `\nArquivos desta etapa: ${out.join(', ')}.` : ''}`;
  }).join('\n\n');
  // A removed access has no name to give: the prompt then says nothing about the environment instead of printing a placeholder.
  const model = (models || []).find(x => x.id === s.modelId), label = model ? accessLabel(models, s) : clean(s.aiOther);
  const env = label ? [`Voc\u00ea est\u00e1 sendo usado em: ${label}.`, model && clean(model.tools) && `Ferramentas dispon\u00edveis para mim: ${clean(model.tools)}.`, model && clean(model.constraints) && `Limites que conhe\u00e7o: ${clean(model.constraints)}.`].filter(Boolean).join('\n') : '';
  return `# Etapa ${n} de ${total}: ${s.title}\n\n`
    + section('Contexto do projeto', context)
    + section('O que fazer nesta etapa', s.description)
    + section('Entradas', inputs)
    + section('Resultado das etapas anteriores', previous)
    + section('O que deve ser entregue', s.deliverable)
    + section('Anota\u00e7\u00f5es', s.notes)
    + section('Ambiente', env)
    + '## Como responder\n- Fa\u00e7a somente esta etapa; n\u00e3o antecipe as seguintes.\n- Se faltar informa\u00e7\u00e3o ou arquivo, diga o que falta antes de come\u00e7ar.\n- Ao final, resuma em poucas linhas o que foi entregue e o que ficou pendente, para eu registrar o resultado.\n';
}

export function promptWarnings(project, plan, id, models = []) {
  const out = [], miss = missingResults(plan, id), text = buildStepPrompt(project, plan, id, models);
  if (miss.length) out.push(`Falta registrar o resultado de: ${miss.map(m => m.title).join('; ')}.`);
  if (text.length > PROMPT_SOFT_LIMIT) out.push(`O prompt tem ${text.length.toLocaleString('pt-BR')} caracteres e pode n\u00e3o caber em alguns chats. Resuma os resultados das etapas anteriores.`);
  return out;
}

export function planMarkdown(project, plan, models = []) {
  const order = schedule(plan.steps).order, byId = new Map(plan.steps.map(s => [s.id, s])), p = project || {};
  const head = [`# Plano: ${clean(p.name) || 'Projeto'}`, p.originalRequest && `Pedido original: ${clean(p.originalRequest)}`, p.objective && `Objetivo: ${clean(p.objective)}`, p.deliverable && `Entrega esperada: ${clean(p.deliverable)}`, p.constraints && `Restri\u00e7\u00f5es: ${clean(p.constraints)}`].filter(Boolean).join('\n\n');
  const steps = order.map((id, i) => {
    const s = byId.get(id), deps = s.deps.map(d => `etapa ${order.indexOf(d) + 1}`).join(', '), ai = accessLabel(models, s);
    const lines = [`## Etapa ${i + 1}: ${s.title}`, `Situa\u00e7\u00e3o: ${s.state}`, `Depende de: ${deps || 'nenhuma etapa'}`, ai && `IA escolhida: ${ai}`,
      clean(s.description) && `Objetivo: ${clean(s.description)}`, clean(s.inputs) && `Entradas: ${clean(s.inputs)}`, clean(s.deliverable) && `Entrega verific\u00e1vel: ${clean(s.deliverable)}`,
      splitNames(s.inputFiles).length && `Arquivos de entrada: ${splitNames(s.inputFiles).join(', ')}`, splitNames(s.outputFiles).length && `Arquivos gerados: ${splitNames(s.outputFiles).join(', ')}`,
      clean(s.notes) && `Anota\u00e7\u00f5es: ${clean(s.notes)}`, clean(s.result) && `Resultado registrado:\n\n${clean(s.result)}`].filter(Boolean);
    return lines.join('\n\n');
  });
  return head + '\n\n' + steps.join('\n\n') + '\n';
}
