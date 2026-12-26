import { QUOTAS } from './recommend.js';
import { TOOLS } from './tools-list.js';
import {kinds} from './intake.js';
// Marcação das páginas Início, Projetos, Modelos, Experiências e Configurações (v0.5.1).
// Funções puras: recebem os dados e o estado de interface e devolvem HTML. Nenhuma regra de negócio aqui.
// Formulários só existem no HTML quando o usuário abre o painel correspondente (state.creating ou state.editing).

export const availability = ['Disponível', 'Cota baixa', 'Cota esgotada', 'Sem acesso', 'Desconhecida'];
export const states = ['Planejado', 'Em andamento', 'Concluído', 'Pausado'];
export const availTone = { 'Disponível': 'ok', 'Cota baixa': 'warn', 'Cota esgotada': 'bad', 'Sem acesso': 'bad', 'Desconhecida': '' };
export const accessModes = ['Não informado', 'Modelo selecionado', 'Automático'];
export const accessTitle = m => m.name || 'Variante não informada';
export const toolName = id => (TOOLS.find(t => t[0] === id) || [])[1] || '';
export const accessSummary = m => [accessTitle(m), m.platform, m.plan, m.accessMode, m.reasoning, m.accessLabel, toolName(m.tool)].filter(Boolean).join(' / ');
const chooseCatalog = '<button type="button" data-nav="catalog">Escolher no Catálogo geral</button>';
const NOW = ['Disponível', 'Cota baixa'];

export function helpers(esc) {
  const options = (a, v) => a.map(x => `<option ${x === v ? 'selected' : ''}>${esc(x)}</option>`).join('');
  return {
    esc, options,
    input: (n, l, v = '', required = false, list = '') => `<label>${l}<input name="${n}" value="${esc(v)}" ${required ? 'required' : ''} ${list ? `list="${list}"` : ''} maxlength="300" autocomplete="off"></label>`,
    area: (n, l, v = '', required = false, cls = '') => `<label class="${cls}">${l}<textarea name="${n}" ${required ? 'required' : ''} maxlength="100000">${esc(v)}</textarea></label>`,
    select: (n, l, a, v) => `<label>${l}<select name="${n}">${options(a, v)}</select></label>`,
    button: (action, id, label, cls = '') => `<button type="button" ${cls ? `class="${cls}"` : ''} data-action="${action}" data-id="${esc(id)}">${label}</button>`
  };
}

export const head = (title, sub, actions = '') => `<div class="page-head"><div><h1>${title}</h1>${sub ? `<p>${sub}</p>` : ''}</div>${actions ? `<div class="row">${actions}</div>` : ''}</div>`;
const empty = (msg, cta = '') => `<div class="card empty"><p>${msg}</p>${cta}</div>`;
const planProgress = p => {
  if (!p.plan) return '';
  const total = p.plan.steps.length, done = p.plan.steps.filter(s => s.state === 'Concluída').length;
  return `<p class="meta">Planejamento: ${done} de ${total} etapas concluídas</p><progress max="${total}" value="${done}" aria-label="Progresso do planejamento"></progress>`;
};

function panelShell(title, formType, body, submitLabel, extra = '', h) {
  return `<form class="card panel" data-form="${formType}" aria-label="${h.esc(title)}"><div class="panel-head"><h2>${h.esc(title)}</h2></div>${body}<div class="row"><button class="primary">${submitLabel}</button>${extra}<button type="button" data-action="cancel" data-id="">Cancelar</button></div></form>`;
}

/* ---------- Início e Demandas ---------- */
function demandPanel(d,s,h){
  const {esc,button,area}=h;
  if(s.creating!=='demand')return '';
  const previous=d.demands.find(x=>x.id===s.editing);
  const text=s.draft?.text ?? previous?.text ?? '';
  const title=previous?'Reavaliar demanda':'Novo pedido';
  if(!s.draft?.suggestion)return panelShell(title,'demand',(previous?'<p class="full">Mude ou complemente sua ideia para reavaliar.</p>':'')+area('text','Descreva o que você quer fazer',text,true,'full'),'Continuar','',h);
  const {suggestion,kind:choice}=s.draft;
  const pending=(choice==='auto'?suggestion.kind:choice)==='clarify';
  return panelShell(title,'demand',`<div class="full"><span class="label-text">Descreva o que você quer fazer</span><div class="readonly-box" data-readonly-text role="textbox" aria-readonly="true" aria-label="Pedido descrito, somente leitura. Use Voltar para alterar">${esc(text)}</div></div><section aria-label="Classificação do pedido"><p id="intake-hint"><strong>Sugestão: ${esc(kinds[suggestion.kind])}</strong>. ${esc(suggestion.message)}</p><label>Tipo de pedido<select name="kind">${Object.entries(kinds).map(([k,v])=>`<option value="${k}" ${choice===k?'selected':''}>${v}</option>`).join('')}</select></label><p class="meta" id="intake-pending" role="status" ${pending?'':'hidden'}>Ao continuar, o pedido será salvo em Demandas como pendente de esclarecimento.</p></section>`,
    'Continuar',button('intake-back','','Voltar'),h);
}
function demandCards(items,h){
  const {esc,button}=h;
  if(!items.length)return empty('Nenhuma demanda registrada.');
  return `<div class="cards">${[...items].reverse().map(x=>{
    const text=x.text.trim();
    const title=text.length>80?text.slice(0,77).trimEnd()+'…':text;
    return `<article class="card"><span class="tag">${esc(kinds[x.kind]||'Demanda registrada')}</span><h2>${esc(title)}</h2>${title!==text?`<details><summary>Ver pedido completo</summary><p class="text">${esc(x.text)}</p></details>`:''}<div class="row">${button('edit-demand',x.id,'Reavaliar')}${x.kind==='clarify'?'':button('analyze-saved',x.id,'Análise')}${button('delete-demand',x.id,'Excluir','danger')}</div></article>`;
  }).join('')}</div>`;
}
export function homeView(d,s,h){
  const {esc,button}=h;
  const recent=[...d.projects].reverse().slice(0,4);
  return head('O que vamos fazer hoje?','Descreva seu pedido e escolha como cadastrar.',h.button('open','demand','Novo pedido','primary'))+demandPanel(d,s,h)
    + '<div class="section-title"><h2>Demandas registradas</h2></div>'+demandCards(d.demands,h)
    + (recent.length ? `<div class="section-title"><h2>Projetos recentes</h2><button type="button" data-nav="projects">Ver todos</button></div><div class="cards">${recent.map(p => `<article class="card"><span class="tag">${esc(p.state)}</span><h2>${esc(p.name)}</h2>${planProgress(p)}<div class="row">${button('plan-project', p.id, p.plan ? 'Abrir planejamento' : 'Planejar', 'primary')}</div></article>`).join('')}</div>` : '');
}

/* ---------- Projetos ---------- */
export function projectsView(d, s, h) {
  const { esc, input, area, select, button } = h;
  const editingP = d.projects.find(x => x.id === s.editing);
  const filter = s.projectFilter || '';
  const list = d.projects.filter(p => !filter || p.state === filter);
  const count = st => d.projects.filter(p => !st || p.state === st).length;
  let panel = '';
  if (editingP || s.creating === 'project') {
    const x = editingP || s.prefill || {};
    panel = panelShell(x.id ? 'Editar projeto' : 'Novo projeto', 'project', `<div class="form-grid">${input('name', 'Título', x.name, true)}${select('state', 'Situação', states, x.state || 'Planejado')}${x.originalRequest?`<label class="full">Pedido original<textarea readonly>${esc(x.originalRequest)}</textarea></label>`:''}${input('objective', 'Objetivos', x.objective)}${input('deliverable', 'Entrega esperada', x.deliverable)}${area('description', 'Contexto adicional (se necessário)', x.description, false, 'full')}${area('constraints', 'Restrições', x.constraints, false, 'full')}</div>`, x.id ? 'Salvar alterações' : 'Criar projeto', s.prefill?.returnTo ? button('change-kind','','Voltar e mudar tipo') : '', h);
  }
  const chips = d.projects.length ? `<div class="seg" role="group" aria-label="Filtrar por situação">${['', ...states].map(st => `<button type="button" data-action="filter-projects" data-id="${esc(st)}" aria-pressed="${filter === st}">${st || 'Todos'}<span class="count">${count(st)}</span></button>`).join('')}</div>` : '';
  return head('Projetos', 'Organize trabalhos sem depender de um chat. Planeje, analise e acompanhe cada projeto.')
    + panel + chips
    + (list.length ? `<div class="cards" style="margin-top:16px">${list.map(x => `<article class="card"><div class="row"><span class="tag">${esc(x.state)}</span></div><h2>${esc(x.name)}</h2><p class="clamp">${esc(x.objective || (x.description && !x.description.startsWith(x.name) ? x.description : ''))}</p>${x.deliverable?`<p class="meta">Entrega: ${esc(x.deliverable)}</p>`:''}${planProgress(x)}<div class="row">${button('plan-project', x.id, x.plan ? 'Abrir planejamento' : 'Planejar', 'primary')}${button('edit', x.id, 'Editar')}${button('delete-project', x.id, 'Excluir', 'danger')}</div></article>`).join('')}</div>`
      : d.projects.length ? empty('Nenhum projeto com esta situação.') : empty('Você ainda não tem projetos. Para criar um, use Novo pedido no Início.'));
}

/* ---------- Meus modelos e experiências ---------- */
const uniq = (arr, k) => [...new Set(arr.map(x => (x[k] || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt-BR'));

export function modelsView(d, s, h) {
  const { esc, input, area, select, button, options } = h;
  const tab = s.modelsTab === 'experiences' ? 'experiences' : 'models';
  const tabs = `<div class="seg" role="group" aria-label="Seção">${button('tab', 'models', `Acessos<span class="count">${d.models.length}</span>`, tab === 'models' ? 'on' : '')}${button('tab', 'experiences', `Experiências<span class="count">${d.experiences.length}</span>`, tab === 'experiences' ? 'on' : '')}</div>`;
  const lists = `<datalist id="dl-platform">${uniq(d.models, 'platform').map(v => `<option value="${esc(v)}">`).join('')}</datalist><datalist id="dl-plan">${uniq(d.models, 'plan').map(v => `<option value="${esc(v)}">`).join('')}</datalist><datalist id="dl-reasoning">${uniq(d.models, 'reasoning').map(v => `<option value="${esc(v)}">`).join('')}</datalist>`;

  if (tab === 'experiences') {
    const panel = s.creating === 'experience'
      ? panelShell('Nova experiência', 'experience', `<div class="form-grid"><label>Acesso utilizado<select name="model" required><option value="">Selecione</option>${d.models.map(m => `<option value="${esc(m.id)}">${esc(accessSummary(m))}</option>`).join('')}</select></label>${input('task', 'Tarefa', '', true)}${select('delivery', 'Entrega efetiva', ['Sim', 'Parcial', 'Não', 'Não avaliada'], 'Não avaliada')}${select('friction', 'Fricção', ['Baixa', 'Média', 'Alta', 'Não avaliada'], 'Não avaliada')}${area('notes', 'Observações', '', false, 'full')}</div>`, 'Registrar experiência', '', h)
      : '';
    return head('Meus modelos', 'Registre como cada modelo se saiu em tarefas reais. Entregas efetivas ajudam a desempatar modelos sem benchmark.', button('open', 'experience', 'Nova experiência', 'primary'))
      + tabs + `<div style="margin-top:16px">` + panel
      + (d.experiences.length ? `<div class="cards">${d.experiences.map(e => `<article class="card"><h2>${esc(e.task)}</h2><p>${esc(e.model)}</p><p class="meta">Entrega: ${esc(e.delivery)} · Fricção: ${esc(e.friction)}</p>${e.notes ? `<p class="text">${esc(e.notes)}</p>` : ''}<div class="row">${button('delete-experience', e.id, 'Excluir', 'danger')}</div></article>`).join('')}</div>` : empty(d.models.length ? 'Nenhuma experiência registrada.' : 'Cadastre ao menos um modelo antes de registrar experiências.', d.models.length ? button('open', 'experience', 'Registrar a primeira experiência') : button('tab', 'models', 'Ir para modelos')))
      + `</div>`;
  }

  const editingM = d.models.find(x => x.id === s.editing);
  let panel = '';
  if (editingM || s.creating === 'model') {
    const x = editingM || s.prefill || {};
    panel = panelShell(editingM ? 'Editar acesso' : 'Novo acesso', 'model', `<div class="form-grid">${select('accessMode', 'Modo de seleção', accessModes, x.accessMode || (s.prefill?.name ? 'Modelo selecionado' : 'Não informado'))}${input('name', 'Modelo / variante exata', x.name)}${input('platform', 'Plataforma', x.platform, true, 'dl-platform')}${input('accessLabel', 'Apelido do acesso', x.accessLabel)}${input('plan', 'Plano ou assinatura', x.plan, false, 'dl-plan')}<label>Ferramenta de código (opcional)<select name="tool"><option value="">Nenhuma ou outra</option>${TOOLS.map(([id, nm]) => `<option value="${esc(id)}" ${x.tool === id ? 'selected' : ''}>${esc(nm)}</option>`).join('')}</select></label>${input('reasoning', 'Modo de raciocínio', x.reasoning, false, 'dl-reasoning')}${select('availability', 'Disponibilidade', availability, x.availability || 'Desconhecida')}<label>Cota deste acesso (para poupar)<select name="quota"><option value="">Não informada</option>${QUOTAS.map(q => `<option ${x.quota === q ? 'selected' : ''}>${esc(q)}</option>`).join('')}</select></label></div><p class="meta">Cota: Folgada, Normal ou Escassa, como você percebe o limite da sua assinatura. A sugestão guarda os acessos de cota escassa para as etapas complexas.</p><p class="meta">Modo de raciocínio: escreva o esforço que você usa (por exemplo, alto, máximo ou xhigh). A sugestão compara as notas medidas nesse esforço quando a fonte as publica.</p><p class="meta" id="access-label-hint" aria-live="polite">O apelido é obrigatório a partir do segundo acesso à mesma variante.</p><p class="meta">No modo Automático, deixe a variante vazia se a plataforma não informar qual modelo usa.</p>${area('tools', 'Ferramentas disponíveis', x.tools)}${area('constraints', 'Limitações', x.constraints)}`, editingM ? 'Salvar alterações' : 'Cadastrar acesso', '', h);
  }
  const now = d.models.filter(m => NOW.includes(m.availability)).length;
  return head('Meus modelos', `${d.models.length} acesso(s) pessoal(is), ${now} disponível(is) agora. Cadastre como você usa cada modelo, sem alterar o Catálogo geral.`, chooseCatalog + button('open', 'model', 'Novo acesso', 'primary'))
    + tabs + `<div style="margin-top:16px">` + lists + panel
    + (d.models.length ? `<div class="cards">${d.models.map(m => `<article class="card"><div class="row"><span class="tag ${availTone[m.availability] || ''}">${esc(m.availability)}</span></div><h2>${esc(accessTitle(m))}</h2>${m.accessLabel ? `<p><strong>${esc(m.accessLabel)}</strong></p>` : ''}<p class="meta">${esc(m.platform)} · ${esc(m.plan || 'Plano não informado')} · ${esc(m.accessMode || 'Modo não informado')} · ${esc(m.reasoning || 'Raciocínio não informado')}${m.tool ? ' · ' + esc(toolName(m.tool)) : ''}${m.quota ? ' · cota ' + esc(m.quota.toLowerCase()) : ''}</p><label>Disponibilidade<select data-availability="${esc(m.id)}">${options(availability, m.availability)}</select></label>${m.tools || m.constraints ? `<dl class="facts">${m.tools ? `<dt>Ferramentas</dt><dd>${esc(m.tools)}</dd>` : ''}${m.constraints ? `<dt>Limitações</dt><dd>${esc(m.constraints)}</dd>` : ''}</dl>` : ''}<div class="row">${button('edit', m.id, 'Editar')}${button('delete-model', m.id, 'Excluir', 'danger')}</div></article>`).join('')}</div>` : empty('Nenhum acesso pessoal cadastrado.'))
    + `</div>`;
}

/* ---------- Configurações ---------- */
export function settingsView(h,data) {
  const hasRecords=['demands','projects','models','experiences'].some(key=>data[key].length);
  return head('Configurações', 'Backup dos dados locais, instalação e atualização do aplicativo.')
    + `<div class="cards wide">`
    + `<div class="card"><h2>C\u00f3pias autom\u00e1ticas</h2><p>O aplicativo guarda neste navegador as \u00faltimas oito c\u00f3pias dos seus cadastros, feitas antes de apagar, importar ou trocar um plano e quando voc\u00ea abre o app. Se algo sumir, restaure aqui. Elas ficam s\u00f3 neste navegador: para guardar fora dele, use Exportar JSON.</p><div id="snapshots">Carregando...</div></div>`
    + `<div class="card"><h2>Backup e privacidade</h2><p>Os dados ficam somente neste navegador. Exporte um backup antes de limpar dados do site ou trocar de dispositivo. Não há sincronização nem envio a APIs.</p><div class="row"><button type="button" class="primary" data-action="export">Exportar JSON</button></div><label>Importar backup (substitui os dados atuais)<input type="file" id="backup" accept=".json,application/json"></label><div class="row"><button type="button" data-action="import">Importar arquivo</button></div><details id="paste" style="margin-top:12px"><summary>Colar o conteúdo do backup</summary><label>Conteúdo do backup<textarea id="backup-text"></textarea></label><button type="button" data-action="import-text">Importar texto</button></details></div>`
    + `<div class="card"><h2>Limpar cadastros</h2><p>Apaga as demandas, os projetos e seus planos, os acessos pessoais e as experiências deste navegador. O catálogo geral, os benchmarks e o tema são preservados.</p><p>Feche outras abas abertas do Orquestrador e use “Exportar JSON” acima se quiser poder restaurar os dados.</p><div class="row"><button type="button" class="danger" data-action="clear-registrations" ${hasRecords?'':'disabled'}>Limpar cadastros</button></div>${hasRecords?'':'<p>Não há cadastros para limpar.</p>'}</div>`
    + `<div class="card"><h2>Instalação e uso offline</h2><p>No Edge, Brave ou Chrome, use a opção de instalar aplicativo no menu do navegador. Depois do primeiro carregamento, o app abre sem internet.</p><h3>Atualização</h3><p>Ao abrir, o app busca a versão mais recente quando houver internet. Se a versão exibida na lateral estiver antiga, verifique a atualização e recarregue a página.</p><div class="row"><button type="button" data-action="check-update">Verificar atualização</button><button type="button" data-action="reload">Recarregar página</button></div></div>`
    + `</div>`;
}
