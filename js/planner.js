// Motor do planejador de projetos (v0.5). Funções puras, sem DOM.
// Divide a demanda em etapas, calcula dependências, fases (paralelismo) e recomenda
// modelos por etapa com base apenas em benchmarks registrados, disponibilidade e
// experiências do usuário. Nenhuma pontuação ou capacidade é inventada.

import { classify, labels } from './analyzer.js';
import { rank, personalRank, byName, AVAILABLE } from './ranking.js';

export const STATES = ['Pendente', 'Em andamento', 'Concluída', 'Bloqueada'];
// The stored value stays 'Pendente' so saved plans and backups keep working; the screen and the exported file say 'Não iniciado'.
export const STATE_LABEL = {'Pendente': 'Não iniciado'};
export const stateLabel = s => STATE_LABEL[s] || s;
export const stateFromText = t => { const k = String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim(); if (k === 'nao iniciado' || k === 'nao iniciada') return 'Pendente'; return STATES.find(x => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() === k) || ''; };
export const PLAN_LIMIT = 200;
// v1.2: where a step runs (see SURFACES in recommend.js), steps whose summary every later step needs (anchor) and the step that writes the plan.
export const SURFACE_KEYS = ['chat', 'repo', 'web', 'files'];
export const planCategories = Object.keys(labels);
const uid = () => globalThis.crypto.randomUUID();
const nowIso = () => new Date().toISOString();

/* ---------- Geração automática de etapas ---------- */

function blueprint(a) {
  const S = new Set(a.strongHits.map(h => h.id));
  const sw = ['mobile', 'backend', 'frontend', 'integration'].some(k => S.has(k));
  const code = S.has('mobile') ? 'mobile' : S.has('backend') || !S.has('frontend') ? 'backend' : 'frontend';
  const features = ['image', 'video', 'integration'].filter(k => S.has(k)).concat(S.has('data') && sw ? ['data'] : []);
  const B = [];
  const add = (k, t, d, c, after = []) => B.push({ k, t, d, c, after });

  add('scope', 'Definir escopo, requisitos e critérios de aceite', 'Transformar a demanda em objetivos verificáveis, entradas, saídas e restrições, e registrar o que fica fora do escopo.', 'planning');
  if (S.has('research') || S.has('integration')) add('research', 'Pesquisar requisitos e referências externas', 'Levantar, em fontes oficiais, limites, formatos e regras dos serviços, aplicativos ou dados envolvidos antes de decidir a solução.', 'research', ['scope']);

  if (sw) {
    if (S.has('design') || S.has('mobile') || S.has('frontend')) add('design', 'Projetar interface e fluxo de uso', 'Definir telas, navegação e fluxo principal do usuário, com atenção à identidade visual existente.', 'design', ['scope']);
    add('arch', 'Definir arquitetura e plano técnico', 'Escolher tecnologias, dividir o sistema em módulos e registrar decisões e riscos técnicos.', 'planning', ['scope', 'research']);
    add('setup', 'Preparar o projeto e o ambiente de desenvolvimento', 'Criar a estrutura do projeto, configurar build, repositório e rotinas de teste.', code, ['arch']);
    if (S.has('image')) add('feat-image', 'Implementar o processamento de imagens', 'Construir o tratamento de imagens pedido (por exemplo recorte, remoção de fundo e conversão), com entradas e saídas definidas no escopo.', 'image', ['setup']);
    if (S.has('video')) add('feat-video', 'Implementar a edição e o processamento de vídeo', 'Construir as operações de vídeo pedidas (por exemplo corte, conversão e animação), respeitando limites de tamanho e formato do destino.', 'video', ['setup']);
    if (S.has('integration')) add('feat-integration', 'Implementar a integração com aplicativos externos', 'Construir o envio ou o compartilhamento para os aplicativos de destino conforme as regras levantadas na pesquisa.', 'integration', ['setup', 'research']);
    if (S.has('data') && sw) add('feat-data', 'Implementar o tratamento e o armazenamento de dados', 'Definir e implementar a estrutura de dados e as operações de leitura e gravação.', 'data', ['setup']);
    if (!features.length) add('feat-core', 'Implementar a funcionalidade principal', 'Construir o núcleo funcional descrito no escopo.', code, ['setup']);
    if (S.has('mobile') || S.has('frontend') || S.has('design')) add('feat-ui', S.has('mobile') ? 'Implementar telas e navegação do aplicativo' : 'Implementar a interface', 'Construir as telas e a navegação definidas no projeto de interface e ligá-las às funcionalidades.', S.has('mobile') ? 'mobile' : 'frontend', ['design', 'setup']);
    const feats = B.filter(b => b.k.startsWith('feat-')).map(b => b.k);
    if (feats.length >= 2) add('integrate', 'Integrar os módulos e validar o fluxo completo', 'Conectar as funcionalidades entre si e verificar o fluxo de ponta a ponta.', code, feats);
    add('test', 'Testar, depurar e validar em ambiente real', 'Executar testes das funcionalidades e dos casos de borda e corrigir falhas encontradas.', 'audit', feats.length >= 2 ? ['integrate'] : feats);
    add('release', 'Documentar e preparar a entrega', 'Registrar instruções de uso, limitações conhecidas e o pacote final de entrega.', 'documents', ['test']);
  } else {
    if (S.has('data')) {
      add('data-prep', 'Reunir e tratar os dados', 'Coletar as fontes, limpar e padronizar os dados antes da análise.', 'data', ['scope', 'research']);
      add('data-analysis', 'Analisar os dados e extrair resultados', 'Executar as análises pedidas e registrar métodos e premissas.', 'data', ['data-prep']);
    }
    if (S.has('files')) {
      add('files-inspect', 'Inspecionar os arquivos de entrada', 'Conferir formatos, tamanhos, nomes e possíveis dados sensíveis.', 'files', ['scope']);
      add('files-transform', 'Converter, extrair ou reorganizar os arquivos', 'Aplicar as transformações pedidas preservando os originais.', 'files', ['files-inspect']);
    }
    if (S.has('reasoning')) add('reasoning-solve', 'Resolver o problema lógico ou matemático', 'Desenvolver a solução com verificação independente dos resultados.', 'reasoning', ['scope']);
    if (S.has('documents') || S.has('writing')) {
      add('outline', 'Estruturar o conteúdo', 'Definir tópicos, ordem e público do material.', S.has('writing') ? 'writing' : 'documents', ['scope', 'research']);
      add('draft', 'Redigir a primeira versão', 'Produzir o texto completo a partir da estrutura aprovada.', S.has('writing') ? 'writing' : 'documents', ['outline']);
      if (S.has('documents')) add('format', 'Formatar o documento', 'Aplicar a formatação final e gerar o arquivo no formato pedido.', 'documents', ['draft']);
    }
    if (S.has('design')) add('design-concept', 'Criar e refinar o design', 'Produzir propostas visuais e ajustá-las ao objetivo.', 'design', ['scope']);
    if (S.has('planning') && B.length === 1) add('plan-detail', 'Detalhar etapas, prazos e responsáveis', 'Quebrar o objetivo em etapas com ordem e dependências.', 'planning', ['scope']);
    if (S.has('audit')) add('audit', 'Auditar e corrigir', 'Verificar o material existente, listar problemas e aplicar correções.', 'audit', ['scope']);
    const used = new Set(B.flatMap(b => b.after));
    const leaves = B.filter(b => b.k !== 'scope' && !used.has(b.k)).map(b => b.k);
    const closing = S.has('writing') ? 'writing' : S.has('documents') ? 'documents' : 'general';
    add('wrap', 'Revisar e consolidar a entrega', 'Revisar o conjunto, conferir os critérios de aceite e preparar a entrega final.', closing, leaves.length ? leaves : ['scope']);
  }
  return B;
}

export function schedule(steps) {
  const ids = new Set(steps.map(s => s.id)), errors = [];
  for (const s of steps) for (const d of s.deps || []) {
    if (d === s.id) errors.push('A etapa "' + s.title + '" não pode depender de si mesma.');
    else if (!ids.has(d)) errors.push('A etapa "' + s.title + '" depende de uma etapa inexistente.');
  }
  const indeg = new Map(steps.map(s => [s.id, 0])), next = new Map(steps.map(s => [s.id, []]));
  if (!errors.length) for (const s of steps) for (const d of new Set(s.deps || [])) { indeg.set(s.id, indeg.get(s.id) + 1); next.get(d).push(s.id); }
  const phase = new Map(), queue = steps.filter(s => !indeg.get(s.id)).map(s => s.id);
  queue.forEach(id => phase.set(id, 1));
  let done = 0;
  while (queue.length && !errors.length) {
    const id = queue.shift(); done++;
    for (const n of next.get(id)) {
      phase.set(n, Math.max(phase.get(n) || 1, phase.get(id) + 1));
      indeg.set(n, indeg.get(n) - 1);
      if (!indeg.get(n)) queue.push(n);
    }
  }
  if (!errors.length && done < steps.length) errors.push('Há dependência circular entre as etapas.');
  if (errors.length) steps.forEach((s, i) => phase.set(s.id, i + 1));
  const index = new Map(steps.map((s, i) => [s.id, i]));
  const order = [...steps].sort((a, b) => phase.get(a.id) - phase.get(b.id) || index.get(a.id) - index.get(b.id)).map(s => s.id);
  const phases = [];
  for (const id of order) (phases[phase.get(id) - 1] ||= []).push(id);
  const parallel = {};
  for (const group of phases) for (const id of group || []) parallel[id] = group.filter(x => x !== id);
  return { ok: !errors.length, errors, order, phase: Object.fromEntries(phase), phases: phases.filter(Boolean), parallel };
}

export function buildPlan(text, analysis = classify(text), customBlueprint = null) {
  if (analysis.needsClarification) return { ok: false, needsClarification: true, analysis };
  const B = customBlueprint || blueprint(analysis), idOf = new Map(B.map(b => [b.k, uid()]));
  const steps = B.map(b => {
    let deps = b.after.filter(k => idOf.has(k)).map(k => idOf.get(k));
    if (!deps.length && b.k !== 'scope') deps = [idOf.get('scope')];
    return { id: idOf.get(b.k), title: b.t, description: b.d, category: b.c, deps, state: 'Pendente', notes: '', modelId: '', origin: 'auto', edited: false };
  });
  const t = nowIso();
  const plan = { schema: 1, createdAt: t, updatedAt: t, origin: 'auto', basis: { text: String(text).slice(0, 4000), categories: analysis.strongHits.map(h => h.id), complexity: analysis.complexity }, steps, overrides: { unavailable: [] }, snapshot: null, lastReplan: null };
  return { ok: true, plan, analysis, schedule: schedule(steps) };
}

/* ---------- Propostas da v0.7: somente trabalho, sem ranking ---------- */
const outputs={
  scope:'Escopo aprovado com requisitos e critérios de aceite listados.',
  research:'Referências e restrições registradas com suas fontes.',
  design:'Esboço das telas e do fluxo principal para revisão.',
  arch:'Plano técnico com componentes, interfaces e decisões registradas.',
  setup:'Ambiente pronto, com instruções para repetir a configuração.',
  'feat-image':'Rotina de imagem demonstrada com um arquivo de teste.',
  'feat-video':'Rotina de vídeo demonstrada com um clipe de teste.',
  'feat-integration':'Integração demonstrada em um cenário de teste controlado.',
  'feat-data':'Processamento demonstrado com uma amostra de dados.',
  'feat-core':'Funcionalidade principal demonstrada com exemplos representativos.',
  'feat-ui':'Interface navegável que cobre o fluxo aprovado.',
  integrate:'Versão integrada que executa o fluxo do início ao fim.',
  test:'Registro de testes com resultado e correções pendentes.',
  release:'Versão publicável com instruções de uso e instalação, quando aplicáveis.',
  'data-prep':'Base preparada e registro das inconsistências encontradas.',
  'data-analysis':'Resultados e método que permitem repetir a análise.',
  'files-inspect':'Inventário dos arquivos com formatos e problemas identificados.',
  'files-transform':'Arquivos de saída conferidos contra o formato esperado.',
  'reasoning-solve':'Solução registrada com verificações e casos de teste.',
  outline:'Sumário comentado com conteúdo previsto para cada seção.',
  draft:'Rascunho completo para revisão.',
  format:'Documento formatado no formato combinado.',
  'design-concept':'Proposta visual revisável, com decisões anotadas.',
  'plan-detail':'Plano com etapas, responsáveis e dependências registrados.',
  audit:'Lista de problemas e registro das correções verificadas.',
  wrap:'Entrega final com critérios de aceite conferidos.'
};
export function buildWorkPlan(text){
  const normalized=String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const pgn=/\bpgn\b/.test(normalized), engine=/\bstockfish\b/.test(normalized);
  const analysis=classify(text);
  let B;
  if(pgn&&engine){
    const step=(k,t,d,c,after,inputs,deliverable)=>({k,t,d,c,after,inputs,deliverable});
    B=[step('scope','Definir critérios da análise de xadrez','Delimitar o fluxo do arquivo até os resultados e definir como verificar a primeira versão.','planning',[],'Pedido do projeto e amostra de PGN, se disponível.',outputs.scope),
      step('pgn','Importar e interpretar o PGN','Extrair partidas e lances em ordem e tratar entradas inválidas.','files',['scope'],'Arquivo PGN de exemplo e critérios da análise.','Lista de partidas e lances validada com um PGN válido e um inválido.'),
      step('stockfish','Analisar as partidas com Stockfish','Enviar as posições extraídas ao motor e associar o resultado a cada lance.','integration',['pgn'],'Posições e lances obtidos do PGN; Stockfish no ambiente do projeto.','Avaliações ou linhas do motor associadas aos lances de uma partida de teste.'),
      step('results','Exibir os resultados na interface','Apresentar partidas, lances e avaliações e permitir navegar pelos resultados.','frontend',['stockfish'],'Partidas e avaliações vinculadas aos lances.','Tela que abre a partida de teste e exibe a avaliação do lance selecionado.'),
      step('test','Validar o fluxo completo','Conferir a sequência importação, análise e exibição com casos representativos.','planning',['results'],'Página funcional, partida de teste e critérios de aceite.',outputs.test)];
  }else if(analysis.needsClarification){return {ok:false,needsClarification:true,analysis};}
  else B=blueprint(analysis);
  const r=buildPlan(text,{...analysis,needsClarification:false},B);
  const byId=new Map(r.plan.steps.map((s,i)=>[s.id,B[i]]));
  const deliver=b=>b.deliverable||outputs[b.k]||'Resultado registrado e conferido contra o objetivo da etapa.';
  const FLAGS={scope:{anchor:'sim',planStep:'sim'},arch:{anchor:'sim'}};
  r.plan.steps=r.plan.steps.map((s,i)=>({...s,...(FLAGS[B[i].k]||{}),inputs:B[i].inputs || (s.deps.length?s.deps.map(id=>deliver(byId.get(id))).join(' ').slice(0,2000):'Pedido original, objetivos, restrições e materiais de referência disponíveis.'),deliverable:deliver(B[i])}));
  return r;
}
// v1.3: the first plan has one fixed step. The specific steps come from the AI at the end of it, never from a generic template.
export const SCOPE_TITLE='Definir escopo, requisitos, crit\u00e9rios de aceite e etapas';
const scopeStep=(over={})=>({id:uid(),title:SCOPE_TITLE,description:'Conversar com a IA at\u00e9 fechar o escopo, os requisitos, os crit\u00e9rios de aceite e as etapas do projeto.',category:'planning',deps:[],state:'Pendente',notes:'',modelId:'',origin:'auto',edited:false,anchor:'sim',planStep:'sim',inputs:'Pedido original, objetivos, restri\u00e7\u00f5es e materiais de refer\u00eancia dispon\u00edveis.',deliverable:'Escopo, requisitos e crit\u00e9rios de aceite aprovados e o plano de etapas do projeto.',...over});
export function scopePlan(text=''){
  const t=nowIso();
  return {schema:1,createdAt:t,updatedAt:t,origin:'auto',basis:{text:String(text).slice(0,4000)},steps:[scopeStep()],overrides:{unavailable:[]},snapshot:null,lastReplan:null};
}
// v1.3: "Reavalia\u00e7\u00e3o do plano" inserts a new scope step at the current point: after everything already started, before every step not started.
// Returns {plan, id}; when a planning step is still waiting for its summary, returns {id} of that one instead of creating another.
export function addReview(plan){
  const open=plan.steps.find(s=>s.planStep==='sim'&&!String(s.result||'').trim());
  if(open)return {id:open.id,existing:true};
  if(!plan.steps.length){const st=scopeStep();const out=commitSteps(plan,[st]);return out.error?out:{...out,id:st.id};}
  const byId=new Map(plan.steps.map(s=>[s.id,s])), started=plan.steps.filter(s=>s.state!=='Pendente'||String(s.result||'').trim());
  const startedIds=new Set(started.map(s=>s.id));
  // leaves of what was started: started steps that no other started step depends on
  const deps=started.filter(s=>!started.some(o=>o.deps.includes(s.id))).map(s=>s.id);
  const ancestors=new Set(),stack=[...deps];
  while(stack.length){const d=stack.pop();if(ancestors.has(d))continue;ancestors.add(d);stack.push(...(byId.get(d)?.deps||[]));}
  const n=plan.steps.filter(s=>s.planStep==='sim').length;
  const st=scopeStep({title:'Reavaliar escopo, requisitos, crit\u00e9rios de aceite e etapas'+(n>1?` (${n})`:''),description:'Com base no que j\u00e1 foi feito, reavaliar com a IA o escopo, os requisitos, os crit\u00e9rios de aceite e as etapas que faltam.',inputs:'Resumos finais e arquivos das etapas j\u00e1 feitas, e as etapas ainda n\u00e3o iniciadas do plano atual.',deliverable:'Escopo, requisitos e crit\u00e9rios de aceite revisados e o plano das etapas que faltam.',deps,origin:'review'});
  const steps=plan.steps.map(s=>s.state==='Pendente'&&!startedIds.has(s.id)&&!ancestors.has(s.id)?{...s,deps:[...new Set([...s.deps,st.id])]}:s);
  const out=commitSteps(plan,[...steps,st]);
  return out.error?out:{...out,id:st.id};
}
// Small stable hash of a text (marks which plan from a summary was already applied).
export const textHash=t=>{let h=5381;for(const c of String(t??''))h=((h*33)^c.codePointAt(0))>>>0;return h.toString(36);};
export function emptyWorkPlan(){
  const t=nowIso();return {schema:1,createdAt:t,updatedAt:t,origin:'manual',steps:[],overrides:{unavailable:[]},snapshot:null,lastReplan:null};
}

/* ---------- Edição manual ---------- */

function sanitize(step) {
  const title = String(step.title ?? '').trim();
  if (!title) return { error: 'Informe o título da etapa.' };
  if (title.length > 200) return { error: 'Título acima de 200 caracteres.' };
  const description = String(step.description ?? '').slice(0, 2000), notes = String(step.notes ?? '').slice(0, 2000);
  if (!planCategories.includes(step.category)) return { error: 'Categoria inválida.' };
  if (!STATES.includes(step.state)) return { error: 'Situação inválida.' };
  return { step: { ...step, title, description, notes, inputs: String(step.inputs ?? '').slice(0,2000), deliverable: String(step.deliverable ?? '').slice(0,2000), deps: [...new Set(step.deps || [])], modelId: String(step.modelId || ''), aiOther: String(step.aiOther ?? '').slice(0,200), result: String(step.result ?? '').slice(0,50000), inputFiles: String(step.inputFiles ?? '').slice(0,2000), outputFiles: String(step.outputFiles ?? '').slice(0,2000), promptCustom: String(step.promptCustom ?? '').slice(0,60000), taskCategory: String(step.taskCategory ?? '').slice(0,120), complexity: ['simple','medium','complex'].includes(step.complexity) ? step.complexity : '', surface: SURFACE_KEYS.includes(step.surface) ? step.surface : '', anchor: step.anchor === 'sim' ? 'sim' : '', planStep: step.planStep === 'sim' ? 'sim' : '', plannerAi: String(step.plannerAi ?? '').slice(0,200), closeCustom: String(step.closeCustom ?? '').slice(0,5000), planApplied: String(step.planApplied ?? '').slice(0,40) } };
}

function commitSteps(plan, steps) {
  if (steps.length > PLAN_LIMIT) return { error: 'Limite de ' + PLAN_LIMIT + ' etapas.' };
  const sc = schedule(steps);
  if (!sc.ok) return { error: sc.errors[0] };
  return { plan: { ...plan, steps, updatedAt: nowIso() } };
}

export function updateStep(plan, id, patch) {
  const cur = plan.steps.find(s => s.id === id);
  if (!cur) return { error: 'Etapa não encontrada.' };
  const r = sanitize({ ...cur, ...patch, edited: true });
  if (r.error) return r;
  return commitSteps(plan, plan.steps.map(s => s.id === id ? r.step : s));
}

export function addStep(plan, fields = {}) {
  const r = sanitize({ id: uid(), title: 'Nova etapa', description: '', category: 'general', deps: [], state: 'Pendente', notes: '', modelId: '', ...fields, origin: 'manual', edited: true });
  if (r.error) return r;
  const out = commitSteps(plan, [...plan.steps, r.step]);
  return out.error ? out : { ...out, id: r.step.id };
}

// Ao remover uma etapa, quem dependia dela herda as dependências dela, preservando a ordem.
export function removeStep(plan, id) {
  const gone = plan.steps.find(s => s.id === id);
  if (!gone) return { error: 'Etapa não encontrada.' };
  const steps = plan.steps.filter(s => s.id !== id).map(s => s.deps.includes(id) ? { ...s, deps: [...new Set([...s.deps.filter(d => d !== id), ...gone.deps])], edited: true } : s);
  const out = commitSteps(plan, steps);
  if (out.error) return out;
  const clear = plan.snapshot && plan.snapshot[id] !== undefined ? Object.fromEntries(Object.entries(plan.snapshot).filter(([k]) => k !== id)) : plan.snapshot;
  return { plan: { ...out.plan, snapshot: clear } };
}

// Troca a ordem de exibição com a etapa vizinha da mesma fase.
export function moveStep(plan, id, direction) {
  const sc = schedule(plan.steps), group = sc.phases[sc.phase[id] - 1] || [];
  const pos = group.indexOf(id), other = group[pos + (direction === 'up' ? -1 : 1)];
  if (!other) return { error: 'Não há outra etapa na mesma fase para trocar a ordem.' };
  const steps = [...plan.steps], i = steps.findIndex(s => s.id === id), j = steps.findIndex(s => s.id === other);
  [steps[i], steps[j]] = [steps[j], steps[i]];
  return commitSteps(plan, steps);
}

// ---------- v0.10.2: fases, situação da fase e etapas preenchidas ----------
// Uma fase é calculada a partir das dependências. Mover uma etapa entre fases significa mudar as dependências dela.
export const hasProgress = s => !!(String(s.result || '').trim() || String(s.outputFiles || '').trim() || String(s.inputFiles || '').trim() || s.modelId || String(s.aiOther || '').trim() || String(s.promptCustom || '').trim() || ['Em andamento', 'Concluída', 'Bloqueada'].includes(s.state));
// Bloqueada vence; tudo concluído = Concluída; tudo pendente = Pendente; qualquer mistura = Em andamento.
export function phaseState(steps) {
  const st = steps.map(s => s.state);
  if (st.includes('Bloqueada')) return 'Bloqueada';
  if (st.length && st.every(x => x === 'Concluída')) return 'Concluída';
  if (st.every(x => x === 'Pendente')) return 'Pendente';
  return 'Em andamento';
}
export function phaseMoveInfo(plan, id) {
  const sc = schedule(plan.steps), byId = new Map(plan.steps.map(s => [s.id, s])), s = byId.get(id);
  const none = reason => ({ ok: false, reason });
  if (!s || !sc.ok) return { prev: none('O plano tem um erro de dependência. Corrija em Editar etapa.'), next: none('O plano tem um erro de dependência. Corrija em Editar etapa.') };
  const p = sc.phase[id];
  let prev;
  if (p <= 1) prev = none('Já está na primeira fase.');
  else {
    const gone = s.deps.filter(d => sc.phase[d] === p - 1), inherited = gone.flatMap(d => byId.get(d).deps);
    const deps = [...new Set([...s.deps.filter(d => !gone.includes(d)), ...inherited])];
    prev = { ok: true, removed: gone, added: deps.filter(d => !s.deps.includes(d)), deps };
  }
  const siblings = (sc.phases[p - 1] || []).filter(x => x !== id);
  const next = siblings.length ? { ok: true, options: siblings } : none('Não há outra etapa nesta fase para ela passar a depender. Adicione uma etapa nesta fase ou ajuste as dependências em Editar etapa.');
  return { prev, next, phase: p };
}
export function moveToPreviousPhase(plan, id) {
  const info = phaseMoveInfo(plan, id).prev;
  return info.ok ? updateStep(plan, id, { deps: info.deps }) : { error: info.reason };
}
export function moveToNextPhase(plan, id, anchor) {
  const info = phaseMoveInfo(plan, id).next;
  if (!info.ok) return { error: info.reason };
  if (!info.options.includes(anchor)) return { error: 'Escolha uma etapa desta fase.' };
  const cur = plan.steps.find(s => s.id === id);
  return updateStep(plan, id, { deps: [...new Set([...cur.deps, anchor])] });
}

/* ---------- Recomendação de modelos por etapa ---------- */

export function experienceCount(experiences, model) {
  const prefix = model.name + ' / ' + model.platform + ' / ';
  return (experiences || []).filter(e => e.delivery === 'Sim' && String(e.model).startsWith(prefix)).length;
}

export function recommendStep(step, ctx) {
  const category = labels[step.category] ? step.category : 'general';
  const off = ctx.unavailable || new Set();
  const entries = personalRank(ctx.models, ctx.metrics, category, false);
  const exp = m => experienceCount(ctx.experiences, m);
  const status = e => off.has(e.model.id) ? 'Indisponível (simulação)' : e.model.availability;
  const cand = e => ({ modelId: e.model.id, name: e.model.name, platform: e.model.platform, plan: e.model.plan || '', availability: status(e), exact: e.exact, catalogPosition: e.catalogPosition, experiences: exp(e.model), metric: e.metric ? { benchmark: e.metric.benchmark, score: e.metric.score, unit: e.metric.unit, date: e.metric.date, source: e.metric.source, position: e.generalPosition, tied: e.generalTied, proxy: e.metric.proxy } : null });
  const usable = e => !off.has(e.model.id) && AVAILABLE.includes(e.model.availability);
  const withMetric = entries.filter(e => usable(e) && e.metric);
  const without = entries.filter(e => usable(e) && !e.metric).sort((a, b) => exp(b.model) - exp(a.model) || byName(a.model.name, b.model.name) || byName(a.model.platform, b.model.platform));
  const eligible = [...withMetric, ...without];
  const conditional = entries.filter(e => !off.has(e.model.id) && e.model.availability === 'Desconhecida').map(cand);
  const blocked = entries.filter(e => !usable(e) && !(e.model.availability === 'Desconhecida' && !off.has(e.model.id))).map(cand);
  const topKnown = rank(ctx.metrics, category)[0] || null;
  let primary = null, fixedWarning = '';
  const fixed = step.modelId ? entries.find(e => e.model.id === step.modelId) : null;
  if (fixed) {
    primary = { ...cand(fixed), fixed: true };
    if (!usable(fixed)) fixedWarning = 'O modelo escolhido por você está com a situação "' + status(fixed) + '". Veja as alternativas ou use Replanejar.';
  } else if (eligible.length) primary = { ...cand(eligible[0]), fixed: false };
  const alternatives = eligible.filter(e => e.model.id !== primary?.modelId).slice(0, 3).map(cand);
  const tiePeers = !primary || primary.fixed || !primary.metric ? [] : eligible.filter(e => e.model.id !== primary.modelId && e.metric && e.metric.score === primary.metric.score).map(e => e.model.name + ' (' + e.model.platform + ')');
  const lowQuota = !!primary && primary.availability === 'Cota baixa';
  const fullQuotaAlt = lowQuota ? alternatives.find(a => a.availability === 'Disponível') || null : null;
  const why = [];
  const label = labels[category] + (rank(ctx.metrics, category)[0]?.proxy ? ' (métrica indireta)' : '');
  if (!primary) why.push('Nenhum modelo do seu catálogo está disponível agora para esta etapa. Ajuste a disponibilidade em Meus modelos, aguarde a renovação da cota ou consulte as opções condicionais abaixo.');
  else if (primary.fixed) why.push('Modelo escolhido manualmente por você para esta etapa.');
  else if (primary.metric) why.push('Melhor posição entre os seus modelos disponíveis na categoria ' + label + ': ' + primary.metric.benchmark + ' ' + primary.metric.score + ' ' + primary.metric.unit + ', posição geral ' + primary.metric.position + 'º' + (primary.metric.tied ? ' (empate)' : '') + '.');
  else why.push('Não há benchmark comparável registrado para a categoria ' + labels[category] + '. Nenhuma pontuação foi inventada; a sugestão considera disponibilidade' + (primary.experiences ? ' e ' + primary.experiences + ' experiência(s) sua(s) com entrega efetiva' : '') + '. Confirme com um teste curto.');
  if (primary && !primary.fixed && primary.metric && !primary.exact) why.push('Correspondência aproximada de família; versão não confirmada.');
  if (tiePeers.length) why.push('Empatado em pontuação com ' + tiePeers.join(', ') + '; o desempate é apenas alfabético.');
  if (lowQuota) why.push('Cota baixa neste modelo' + (fullQuotaAlt ? '; alternativa com cota folgada: ' + fullQuotaAlt.name + ' (' + fullQuotaAlt.platform + ').' : '; não há alternativa com cota folgada.'));
  if (primary && !primary.fixed && primary.metric && topKnown && topKnown.model !== primary.metric.model) why.push('Referência: a maior pontuação nesta métrica é de ' + topKnown.model + ' (' + topKnown.score + '), fora dos seus modelos disponíveis.');
  return { category, primary, alternatives, conditional, blocked, topKnown, hasBenchmark: entries.some(e => e.metric), fixedWarning, lowQuota, why };
}

export function makeContext(data, metrics, plan) {
  return { models: data.models, experiences: data.experiences, metrics, unavailable: new Set(plan?.overrides?.unavailable || []) };
}

export function recommendPlan(plan, ctx) {
  const recs = {}, usage = new Map(), warnings = [];
  for (const s of plan.steps) {
    const r = recs[s.id] = recommendStep(s, ctx);
    if (r.primary) {
      const u = usage.get(r.primary.modelId) || { modelId: r.primary.modelId, name: r.primary.name, platform: r.primary.platform, availability: r.primary.availability, count: 0 };
      u.count++; usage.set(r.primary.modelId, u);
    }
  }
  for (const u of usage.values()) if (u.availability === 'Cota baixa' && u.count > 1) warnings.push(u.name + ' (' + u.platform + ') está com cota baixa e foi recomendado em ' + u.count + ' etapas. Considere as alternativas indicadas para poupar a cota.');
  return { recs, usage: [...usage.values()].sort((a, b) => b.count - a.count || byName(a.name, b.name)), warnings };
}

export const snapshotOf = recs => Object.fromEntries(Object.entries(recs).map(([id, r]) => [id, r.primary ? r.primary.modelId : null]));

// Diferenças entre o último salvamento e a situação atual; etapas concluídas não mudam.
export function diffSnapshot(plan, recs, ctx) {
  if (!plan.snapshot) return [];
  const nameOf = id => { const m = ctx.models.find(x => x.id === id); return m ? m.name + ' (' + m.platform + ')' : null; };
  const out = [];
  for (const s of plan.steps) {
    if (s.state === 'Concluída' || !(s.id in plan.snapshot)) continue;
    const before = plan.snapshot[s.id], after = recs[s.id].primary ? recs[s.id].primary.modelId : null;
    if (before === after) continue;
    const m = before ? ctx.models.find(x => x.id === before) : null;
    let reason = 'A classificação ou a disponibilidade dos modelos mudou.';
    if (before && !m) reason = 'O modelo anterior foi removido do catálogo pessoal.';
    else if (before && (ctx.unavailable.has(before) || !AVAILABLE.includes(m.availability))) reason = 'O modelo anterior está com a situação "' + (ctx.unavailable.has(before) ? 'Indisponível (simulação)' : m.availability) + '".';
    out.push({ stepId: s.id, title: s.title, from: before ? nameOf(before) || 'Modelo removido' : null, to: after ? nameOf(after) : null, reason });
  }
  return out;
}

// Replanejamento: atualiza as recomendações e o ponto de comparação. Escolhas manuais
// que apontam para um modelo indisponível são liberadas e isso é registrado.
export function replan(plan, ctx) {
  const released = [];
  const steps = plan.steps.map(s => {
    if (!s.modelId || s.state === 'Concluída') return s;
    const m = ctx.models.find(x => x.id === s.modelId);
    if (m && !ctx.unavailable.has(m.id) && !['Cota esgotada', 'Sem acesso'].includes(m.availability)) return s;
    released.push({ stepId: s.id, title: s.title, from: m ? m.name + ' (' + m.platform + ')' : 'Modelo removido', to: null, reason: 'Escolha manual liberada porque o modelo está indisponível.' });
    return { ...s, modelId: '', edited: true };
  });
  const draft = { ...plan, steps };
  const changes = [...released, ...diffSnapshot(draft, recommendPlan(draft, ctx).recs, ctx).filter(c => !released.some(r => r.stepId === c.stepId))];
  const recs = recommendPlan(draft, ctx).recs;
  for (const c of changes) c.to = recs[c.stepId].primary ? recs[c.stepId].primary.name + ' (' + recs[c.stepId].primary.platform + ')' : null;
  const snapshot = plan.snapshot ? { ...snapshotOf(recs), ...Object.fromEntries(draft.steps.filter(s => s.state === 'Concluída' && s.id in plan.snapshot).map(s => [s.id, plan.snapshot[s.id]])) } : snapshotOf(recs);
  return { plan: { ...draft, snapshot, updatedAt: nowIso(), lastReplan: { at: nowIso(), changes } }, changes };
}

/* ---------- Validação para backups ---------- */

export function validPlan(p) {
  if (p === undefined) return true;
  if (!p || typeof p !== 'object' || p.schema !== 1 || !Array.isArray(p.steps) || p.steps.length > PLAN_LIMIT) return false;
  const ids = new Set(p.steps.map(s => s?.id));
  if (ids.size !== p.steps.length) return false;
  const ok = p.steps.every(s => s && typeof s.id === 'string' && typeof s.title === 'string' && s.title && typeof s.category === 'string' && STATES.includes(s.state) && Array.isArray(s.deps) && s.deps.every(d => typeof d === 'string' && ids.has(d) && d !== s.id) && ['description', 'notes', 'modelId', 'inputs', 'deliverable', 'aiOther', 'result', 'inputFiles', 'outputFiles', 'promptCustom', 'taskCategory', 'complexity', 'surface', 'anchor', 'planStep', 'plannerAi', 'closeCustom', 'planApplied'].every(f => s[f] === undefined || typeof s[f] === 'string'));
  if (!ok) return false;
  if (p.overrides !== undefined && !(p.overrides && Array.isArray(p.overrides.unavailable) && p.overrides.unavailable.every(x => typeof x === 'string'))) return false;
  if (p.snapshot !== undefined && p.snapshot !== null && (typeof p.snapshot !== 'object' || Array.isArray(p.snapshot))) return false;
  return schedule(p.steps).ok;
}
