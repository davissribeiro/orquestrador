import {mountAnalyzer} from './analyzer.js';
import {mountPlanner} from './planner-ui.js';
import {buildWorkPlan,validPlan} from './planner.js';
import {mountKits} from './kits.js';
import {getKnowledge,catalogMarkup,filterCatalog,toggleCatalog} from './knowledge.js';
import {getEvidence,updateCompare} from './evidence.js';
import {homeView,projectsView,modelsView,settingsView,helpers,availability,states,accessModes,accessSummary} from './views.js';
import {suggestIntake,kinds} from './intake.js';
import {loadWithRev,save,listSnapshots,readSnapshot,ensureSnapshot,StaleError,counts,isEmpty} from './storage.js';

// Must match VERSION in sw.js and the version shown in the sidebar.
const APP_VERSION='1.0';
function workerVersion(){const c=navigator.serviceWorker.controller;if(!c)return Promise.resolve(null);return new Promise(res=>{const ch=new MessageChannel();ch.port1.onmessage=e=>res(e.data&&e.data.version||null);c.postMessage({type:'version'},[ch.port2]);setTimeout(()=>res(null),1500)})}
const $=s=>document.querySelector(s),view=$('#view'),status=$('#status');
const uid=()=>crypto.randomUUID();
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const H=helpers(esc);
const normalizeAccessName = v => (v??'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('pt-BR');
const accessKey=m=>JSON.stringify(['name','platform','plan','accessMode','reasoning','accessLabel','tools','constraints'].map(k=>(m[k]||(k==='accessMode'?accessModes[0]:'')).trim().replace(/\s+/g,' ').toLowerCase()));
const fields=['name','platform','plan','reasoning','availability','tools','constraints'];
const TITLES={home:'Início',analyzer:'Analisar',projects:'Projetos',planner:'Planejamento',models:'Meus modelos',catalog:'Catálogo geral',tools:'Ferramentas',settings:'Configurações'};

let data,page='home',busy=false;
// Estado de interface: formulários só aparecem quando abertos (creating) ou em edição (editing).
let editing=null,creating=null,draft='',prefill=null,modelsTab='models',projectFilter='',focusPanel=false;
let formBaseline='';
let planProject=null,analyzerSeed='',analyzerProject=null,analyzerSeedText='';

const defaults=()=>({schema:1,theme:'light',demands:[],projects:[],models:[],experiences:[]});
const clone=()=>structuredClone(data);
const say=m=>{status.textContent=m};

// What this window believes is stored. A write is refused when the stored data changed since: another window may hold newer work.
let rev=0,lastJson='',locked=false;
const channel='BroadcastChannel'in window?new BroadcastChannel('orquestrador-v01'):null;
async function commit(next,msg,opts={}){
  if(busy||locked)return;busy=true;
  try{
    const r=await save(next,{rev,json:lastJson},{snapshot:!!opts.snapshot});
    rev=r.rev;lastJson=r.json;data=next;channel?.postMessage({rev});
    opts.onSaved?.();applyTheme();if(!opts.noRender)render();say(msg);
  }
  catch(e){if(e instanceof StaleError)showStale();else say('N\u00e3o foi poss\u00edvel salvar: '+e.message)}
  finally{busy=false}
}
function downloadJson(obj,file){const url=URL.createObjectURL(new Blob([JSON.stringify(obj,null,2)],{type:'application/json'})),link=document.createElement('a');link.href=url;link.download=file;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
function showStale(){
  locked=true;if(document.getElementById('stale-bar'))return;
  const bar=document.createElement('div');bar.id='stale-bar';bar.setAttribute('role','alert');
  bar.innerHTML='<strong>Esta janela est\u00e1 desatualizada. Nada foi gravado.</strong><p>Os dados foram alterados em outra janela do aplicativo. Para n\u00e3o apagar o trabalho mais novo, esta janela n\u00e3o pode mais salvar. Se o que voc\u00ea precisa est\u00e1 s\u00f3 aqui, baixe antes de recarregar.</p><div class="row"><button type="button" class="primary" data-stale="reload">Recarregar com os dados salvos</button><button type="button" data-stale="download">Baixar o que est\u00e1 nesta janela</button></div>';
  bar.addEventListener('click',e=>{const a=e.target.closest('[data-stale]')?.dataset.stale;if(a==='reload')location.reload();if(a==='download')downloadJson(data,'orquestrador-janela-desatualizada.json')});
  document.body.append(bar);bar.querySelector('button').focus();
}
// Another window saved: when this one has nothing half-typed, show what was saved instead of waiting for a conflict.
async function refreshFromStorage(){
  if(locked||busy||hasUnsaved()||['planner','analyzer','tools'].includes(page))return;
  try{const r=await loadWithRev();if(!r.data||r.rev===rev)return;data=r.data;rev=r.rev;lastJson=JSON.stringify(r.data);applyTheme();render()}catch{}
}
channel&&(channel.onmessage=()=>{refreshFromStorage()});
function applyTheme(){document.documentElement.dataset.theme=data.theme}

const formValues=form=>Object.fromEntries(new FormData(form));
const panelForm=()=>view.querySelector('form.panel');
function clearForm(){editing=null;creating=null;prefill=null;draft='';formBaseline='';focusPanel=false}
function hasUnsaved(){
  if(page==='planner')return !!view.querySelector('[data-pl-dirty="true"]');
  const form=panelForm();if(!form)return false;
  if(JSON.stringify(formValues(form))!==formBaseline)return true;
  if(form.dataset.form==='project'&&prefill?.returnTo)return true;
  if(form.dataset.form==='demand'&&draft){
    const old=data.demands.find(x=>x.id===editing);
    return !!draft.projectFields||draft.text!==(old?.text??'')||(draft.kind??'auto')!==(old?.kind??'auto');
  }
  return false;
}
function canLeave(){return !busy&&(!hasUnsaved()||confirm('Há dados não salvos. Descartar e sair do cadastro?'))}
window.addEventListener('beforeunload',e=>{if(hasUnsaved()){e.preventDefault();e.returnValue=''}});
function go(p){
  if(p==='demands')p='home';
  page=p;clearForm();planProject=null;analyzerProject=null;analyzerSeed='';say('');
  render();window.scrollTo(0,0);
}

function render(){
  const cur=page==='planner'?'projects':page;
  document.querySelectorAll('#nav button').forEach(b=>{const on=b.dataset.page===cur;b.classList.toggle('active',on);b.setAttribute('aria-current',on?'page':'false')});
  document.title=(TITLES[page]||'')+' · Orquestrador';
  const state={editing,creating,draft,prefill,modelsTab,projectFilter};
  if(page==='catalog'){
    view.innerHTML='<p>Carregando catálogo...</p>';
    Promise.all([getKnowledge(),getEvidence().catch(()=>null)]).then(([k,evidence])=>{if(page==='catalog')view.innerHTML=catalogMarkup(k,esc,new Set(data.models.map(m=>m.name)),evidence)}).catch(e=>{if(page==='catalog')view.textContent=e.message});
    return;
  }
  if(page==='planner'){mountPlanner(view,plannerContext());return}
  if(page==='analyzer'){const seed=analyzerSeed;analyzerSeed='';mountAnalyzer(view,data,esc,seed,analyzerHooks());return}
  if(page==='tools'){mountKits(view);return}
  if(page==='home')view.innerHTML=homeView(data,state,H);
  if(page==='projects')view.innerHTML=projectsView(data,state,H);
  if(page==='models')view.innerHTML=modelsView(data,state,H);
  if(page==='settings'){view.innerHTML=settingsView(H,data);fillSnapshots()}
  syncAccessLabel();
  const form=panelForm();formBaseline=form?JSON.stringify(formValues(form)):'';
  if(focusPanel){focusPanel=false;const panel=view.querySelector('.panel');if(panel){panel.scrollIntoView({block:'nearest'});panel.querySelector('input:not([type=hidden]),textarea,select')?.focus({preventScroll:true})}}
}

const projectText=p=>[p.description,p.objective,p.deliverable,p.originalRequest,p.constraints].filter(Boolean).filter((x,i,a)=>a.indexOf(x)===i).join('\n')||p.name;
function openProjectDraft(text,sourceId,kind='project'){
  const returnTo='home';
  const projectFields=draft?.projectFields||{};
  go('projects');creating='project';prefill={state:'Planejado',...projectFields,originalRequest:text,sourceId,returnTo,kind};focusPanel=true;render();
}
const planFor=buildWorkPlan;
function analyzerHooks(){
  if(!analyzerProject)return {};
  return {onPlan:async text=>{
    if(busy)return;const n=clone();
    if(analyzerProject&&text===analyzerSeedText){
      const p=n.projects.find(x=>x.id===analyzerProject);
      if(p){planProject=p.id;page='planner';if(p.plan){render();return}
        const r=planFor(projectText(p));
        if(r.ok){p.plan=r.plan;await commit(n,'Planejamento criado e salvo no projeto.')}else render();
        return}
    }
    say('Para criar outro projeto, use Novo pedido no Início.');
  }};
}
function plannerContext(){
  return {data,esc,projectId:planProject,projectText,setStatus:say,
    savePlan:(id,plan,msg,opts)=>{const n=clone(),p=n.projects.find(x=>x.id===id);if(!p)return;p.plan=plan;return commit(n,msg,opts)},
    back:()=>{if(canLeave())go('projects')}
  };
}

const when=t=>new Date(t).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'});
const why={'before-change':'antes de uma altera\u00e7\u00e3o','on-open':'ao abrir o app',periodic:'peri\u00f3dica'};
async function fillSnapshots(){
  const box=document.getElementById('snapshots');if(!box)return;
  try{
    const list=await listSnapshots();if(page!=='settings'||!document.getElementById('snapshots'))return;
    box.innerHTML=list.length?`<ul class="snap-list">${list.map(x=>`<li><strong>${esc(when(x.at))}</strong> <span class="meta">(${esc(why[x.reason]||x.reason)})</span><br>${x.counts.demands} demanda(s), ${x.counts.projects} projeto(s), ${x.counts.models} acesso(s), ${x.counts.experiences} experi\u00eancia(s)<div class="row"><button type="button" data-action="snap-restore" data-id="${esc(x.key)}">Restaurar</button><button type="button" data-action="snap-download" data-id="${esc(x.key)}">Baixar JSON</button></div></li>`).join('')}</ul>`:'<p>Ainda n\u00e3o h\u00e1 c\u00f3pias. A primeira \u00e9 criada antes da pr\u00f3xima altera\u00e7\u00e3o.</p>';
  }catch(e){box.textContent='N\u00e3o foi poss\u00edvel ler as c\u00f3pias: '+e.message}
}
function validBackup(d){
  if(!d||d.schema!==1||!['light','dark'].includes(d.theme))return false;
  const rules={demands:['text'],projects:['name','description','state'],models:fields,experiences:['model','task','delivery','friction','notes']};
  return Object.entries(rules).every(([k,keys])=>Array.isArray(d[k])&&d[k].length<=10000&&new Set(d[k].map(x=>x?.id)).size===d[k].length&&d[k].every(x=>x&&typeof x.id==='string'&&keys.every(f=>typeof x[f]==='string')&&(k!=='models'||(availability.includes(x.availability)&&(x.accessMode===undefined||accessModes.includes(x.accessMode))&&(x.accessLabel===undefined||typeof x.accessLabel==='string')) )&&(k!=='demands'||x.kind===undefined||['task','clarify'].includes(x.kind))&&(k!=='projects'||(states.includes(x.state)&&validPlan(x.plan)&&['originalRequest','objective','deliverable','constraints'].every(key=>x[key]===undefined||typeof x[key]==='string')))));
}

/* ---------- Eventos ---------- */
$('#nav').addEventListener('click',e=>{const b=e.target.closest('[data-page]');if(b&&canLeave())go(b.dataset.page)});
$('#theme').onclick=()=>{const n=clone();n.theme=n.theme==='dark'?'light':'dark';commit(n,'Tema atualizado.',{noRender:true})};
status.addEventListener('click',()=>say(''));
// O aviso some sozinho, exceto mensagens que exigem atenção.
let toastTimer;
new MutationObserver(()=>{clearTimeout(toastTimer);const t=status.textContent;if(t&&!/^(Não foi possível|Armazenamento indisponível|Nova versão)/.test(t))toastTimer=setTimeout(()=>{if(status.textContent===t)say('')},7000)}).observe(status,{childList:true,characterData:true,subtree:true});

view.addEventListener('submit',e=>{
  e.preventDefault();if(busy)return;
  const f=Object.fromEntries(new FormData(e.target)),n=clone(),type=e.target.dataset.form;
  if(!["demand","project","model","experience"].includes(type))return;
  for(const k in f)f[k]=f[k].trim();
  if(type==='demand'){
    const source=n.demands.find(d=>d.id===editing);
    if(!draft?.suggestion){
      if(!f.text)return;
      const text=e.target.elements.text.value;
      const suggestion=suggestIntake(text)??{kind:'clarify',message:'Qual é a entrega esperada?'};
      const kind=draft?.kind??'auto'; // reevaluating starts from the new suggestion, not from the old type
      draft={...draft,text,kind,suggestion};render();view.querySelector('[name=kind]')?.focus();return;
    }
    const {text,suggestion}=draft;
    const kind=f.kind==='auto'?suggestion.kind:f.kind;
    if(kind==='project'){
      if(page!=='home'){
        const review={...draft,kind:f.kind},id=source?.id;
        go('home');draft=review;editing=id??null;creating='demand';render();
        say('Confirme o tipo no Início para abrir o cadastro de projeto.');view.querySelector('[name=kind]')?.focus();return;
      }
      openProjectDraft(text,source?.id,f.kind);return;
    }
    if(!['task','clarify'].includes(kind))return;
    const i=n.demands.findIndex(d=>d.id===editing);
    const item={id:source?.id??uid(),text,kind};
    if(i>=0)n.demands[i]=item;else n.demands.push(item);
    return commit(n,kind==='clarify'?'Demanda salva para esclarecer.':'Demanda cadastrada.',{onSaved:()=>{page='home';clearForm();window.scrollTo(0,0)}});
  }
  if(type==='project'||type==='model'){
    if(type==='project'&&!f.name)return;
    if(type==='model'&&(!f.platform||!accessModes.includes(f.accessMode)||!availability.includes(f.availability)))return;
    if(type==='model'&&!f.name&&f.accessMode!=='Automático'){say('Informe o modelo ou selecione Automático se a plataforma não indicar a variante.');e.target.querySelector('[name=name]')?.focus();return;}
    const a=n[type==='project'?'projects':'models'],i=a.findIndex(x=>x.id===editing);
    if(type==='model'){
      const rule=accessLabelRule(f.name,editing);
      if(rule.required&&!f.accessLabel){say('Informe um apelido diferente para este acesso.');e.target.elements.accessLabel.focus();return;}
      if(f.accessLabel&&!rule.unchanged(f.accessLabel)&&rule.peers.some(x=>normalizeAccessName(x.accessLabel)===normalizeAccessName(f.accessLabel))){say('Esse apelido já é usado para esta variante. Escolha outro.');e.target.elements.accessLabel.focus();return;}
    }
    if(type==='model'&&a.some((x,j)=>j!==i&&accessKey(x)===accessKey(f))){say('Este acesso já existe. Atualize a disponibilidade no cartão ou use um apelido para distinguir outra conta.');return}
    if(type==='project'&&i<0&&prefill?.originalRequest)f.originalRequest=prefill.originalRequest;
    if(i>=0)a[i]={...a[i],...f,id:editing};else a.push({...f,id:uid()});
    if(type==='project'&&i<0&&prefill?.sourceId)n.demands=n.demands.filter(d=>d.id!==prefill.sourceId);
    if(type==='project'){
      if(i<0&&!prefill?.returnTo)return;
      return commit(n,'Registro salvo.',{onSaved:clearForm});
    }
    clearForm();
  }
  if(type==='experience'){
    const m=n.models.find(x=>x.id===f.model);if(!m||!f.task)return;
    n.experiences.push({...f,model:accessSummary(m),id:uid()});creating=null;
  }
  commit(n,'Registro salvo.');
});
function accessLabelRule(name,id){
  const variant=normalizeAccessName(name), index=data.models.findIndex(x=>x.id===id), previous=data.models[index];
  const same=!!previous&&normalizeAccessName(previous.name)===variant;
  const peers=variant?data.models.filter(x=>x.id!==id&&normalizeAccessName(x.name)===variant):[];
  // Existing empty nicknames stay valid when editing the same variant.
  const required=peers.length>0&&(!same||(!!normalizeAccessName(previous.accessLabel)&&data.models.slice(0,index).some(x=>normalizeAccessName(x.name)===variant)));
  return {peers,required,unchanged: label=>same&&normalizeAccessName(previous.accessLabel)===normalizeAccessName(label)};
}
function syncAccessLabel(){
  const form=view.querySelector('[data-form=model]');if(!form)return;
  const field=form.elements.accessLabel, hint=form.querySelector('#access-label-hint');
  const {required}=accessLabelRule(form.elements.name.value,editing);
  field.required=required;
  field.setAttribute('aria-describedby',hint.id);
  const text=required?'Você já tem esta variante. Informe um apelido diferente para este acesso.':'O apelido é obrigatório a partir do segundo acesso à mesma variante.';
  if(hint.textContent!==text)hint.textContent=text;
}
view.addEventListener('input',e=>{if(e.target.id==='catalog-search')filterCatalog(view);if(e.target.name==='name'&&e.target.form?.dataset.form==='model')syncAccessLabel();});
view.addEventListener('change',e=>{
  if(e.target.name==='kind'&&draft?.suggestion){
    const kind=e.target.value;
    view.querySelector('#intake-pending').hidden=(kind==='auto'?draft.suggestion.kind:kind)!=='clarify';
    return;
  }
  if(e.target.id==='catalog-filter'||e.target.id==='bench-filter'){filterCatalog(view);return}
  if(e.target.closest('[data-compare]')){updateCompare(view,esc);return}
  const id=e.target.dataset.availability;
  if(id){const n=clone(),m=n.models.find(x=>x.id===id);if(m){m.availability=e.target.value;commit(n,'Disponibilidade atualizada.')}}
});
view.addEventListener('click',e=>{const t=e.target.closest('[data-cat-toggle]');if(t)toggleCatalog(view,t)});
view.addEventListener('click',async e=>{
  const nav=e.target.closest('[data-nav]');if(nav){if(canLeave())go(nav.dataset.nav);return}
  const b=e.target.closest('[data-action]');if(!b||busy)return;
  const a=b.dataset.action,id=b.dataset.id;let n=clone(),snap=false;
  const replacesForm=['open','cancel','tab','filter-projects','edit','edit-demand','analyze-saved','analyze-project','plan-project'];
  if(replacesForm.includes(a)&&!canLeave())return;
  if(a==='open'){if(id==='demand'&&page!=='home')return;creating=id;editing=null;prefill=null;draft='';focusPanel=true;if(id==='experience')modelsTab='experiences';if(id==='model')modelsTab='models';render();return}
  if(a==='intake-back'&&draft?.suggestion){
    draft={...draft,kind:b.closest('form').elements.kind.value,suggestion:null};focusPanel=true;render();return;
  }
  if(a==='change-kind'&&prefill?.returnTo){
    const {originalRequest:text,sourceId,returnTo,kind}=prefill;
    const projectFields=Object.fromEntries(new FormData(b.closest('form')));
    go(returnTo);creating='demand';editing=sourceId||null;draft={text,kind,projectFields,suggestion:suggestIntake(text)??{kind:'clarify',message:'Qual é a entrega esperada?'}};render();
    view.querySelector('[name=kind]')?.focus();return;
  }
  if(a==='cancel'){clearForm();render();return}
  if(a==='tab'){modelsTab=id;creating=null;editing=null;render();return}
  if(a==='filter-projects'){clearForm();projectFilter=id;render();return}
  if(a==='edit'){clearForm();editing=id;focusPanel=true;render();return}
  if(a==='analyze-saved'){
    const text=n.demands.find(d=>d.id===id)?.text||'';clearForm();
    analyzerProject=null;analyzerSeed=text;page='analyzer';render();return;
  }
  if(a==='analyze-project'){const p=n.projects.find(x=>x.id===id);if(!p)return;const text=projectText(p);clearForm();analyzerProject=id;analyzerSeed=text;analyzerSeedText=text;page='analyzer';render();return}
  if(a==='plan-project'){
    const p=n.projects.find(x=>x.id===id);if(!p)return;clearForm();planProject=id;page='planner';
    if(p.plan){render();return}
    const r=planFor(projectText(p));
    if(r.ok){p.plan=r.plan;await commit(n,'Planejamento criado e salvo no projeto.')}else render();
    return;
  }
  if(a==='edit-demand'){creating='demand';editing=id;draft='';focusPanel=true;render();return}
  if(a==='add-catalog'){
    // Abre o cadastro em Meus modelos com o nome preenchido; nada é salvo até o usuário confirmar.
    try{const k=await getKnowledge(),m=k.models.find(x=>x.id===id);if(!m)return;
      page='models';modelsTab='models';creating='model';editing=null;prefill={name:m.name,accessMode:'Modelo selecionado'};focusPanel=true;say('');render();
    }catch(err){say(err.message)}
    return;
  }
  if(a==='check-update'){
    try{const r=await navigator.serviceWorker.getRegistration();if(!r){say('Atualização automática indisponível neste ambiente.');return}await r.update();say('Verificação concluída. Se houver versão nova, ela será instalada e o app avisará para recarregar.')}
    catch(err){say('Não foi possível verificar: '+err.message)}
    return;
  }
  if(a==='reload'){location.reload();return}
  if(a==='snap-download'||a==='snap-restore'){
    const old=await readSnapshot(id);if(!old||!validBackup(old)){say('Esta c\u00f3pia n\u00e3o p\u00f4de ser lida.');return}
    if(a==='snap-download'){downloadJson(old,'orquestrador-copia.json');return}
    const c=counts(old);if(!confirm(`Restaurar esta c\u00f3pia?\n\n${c.demands} demanda(s), ${c.projects} projeto(s), ${c.models} acesso(s), ${c.experiences} experi\u00eancia(s)\n\nO que est\u00e1 salvo agora ser\u00e1 guardado como outra c\u00f3pia, e voc\u00ea poder\u00e1 voltar.`))return;
    await commit(old,'C\u00f3pia restaurada.',{snapshot:true});return;
  }
  if(a==='clear-registrations'){
    const groups=[['demands','Demandas'],['projects','Projetos (com seus planos)'],['models','Modelos pessoais'],['experiences','Experiências']];
    if(!groups.some(([key])=>n[key].length))return;
    const summary=groups.map(([key,label])=>`${label}: ${n[key].length}`).join('\n');
    if(!confirm(`Apagar definitivamente os cadastros deste navegador?\n\n${summary}\n\nPara recuperar os dados, é necessário um backup exportado antes da limpeza. O catálogo geral e o tema não serão alterados.`))return;
    for(const [key] of groups)n[key]=[];
    await commit(n,'Cadastros locais apagados.',{snapshot:true});return;
  }
  if(a.startsWith('delete-')){
    const key={demand:'demands',project:'projects',model:'models',experience:'experiences'}[a.slice(7)];
    if(!key||!canLeave()||!confirm('Excluir este registro?'))return;
    clearForm();
    n[key]=n[key].filter(x=>x.id!==id);if(editing===id)editing=null;snap=true;
  }else if(a==='export'){
    downloadJson(data,'orquestrador-backup.json');return;
  }else if(a==='import'||a==='import-text'){
    const f=$('#backup').files[0];let text;
    try{
      if(a==='import-text'){text=$('#backup-text').value;if(!text.trim())throw Error('Cole o conteúdo do backup.')}
      else{if(!f)throw Error('Selecione um arquivo na pasta Downloads.');if(f.size>50*1024*1024)throw Error('Arquivo excede 50 MB');text=await f.text()}
      if(text.length>50*1024*1024)throw Error('Backup excede o limite');
      n=JSON.parse(text.replace(/^\uFEFF/,''));
      if(!validBackup(n))throw Error('Formato de backup inválido');
      if(!confirm('Substituir todos os registros locais?'))return;
    }catch(err){say(err.message);return}
    snap=true;
  }else return;
  commit(n,'Dados atualizados.',{snapshot:snap});
});

(async()=>{
  try{
    const first=await loadWithRev();data=first.data;rev=first.rev;lastJson=data===undefined?'':JSON.stringify(data);
    if(!data){
      data=defaults();
      const r=await save(data,{rev,json:lastJson});rev=r.rev;lastJson=r.json;
    }else ensureSnapshot(data).catch(()=>{});
    navigator.storage?.persist?.().catch(()=>{});
    applyTheme();render();
    if('serviceWorker'in navigator){
      const had=!!navigator.serviceWorker.controller;
      // The new worker takes over as soon as it installs, while this page still runs the old code. Say so only then, and only if the versions differ.
      navigator.serviceWorker.addEventListener('controllerchange',async()=>{if(!had)return;const v=await workerVersion();if(v&&v!==APP_VERSION)say('Há uma versão nova. Salve o que estiver aberto e recarregue a página.')});
      navigator.serviceWorker.register('./sw.js').then(r=>r.update()).catch(()=>say('Modo offline indisponível neste ambiente.'));
    }
  }catch(e){say('Armazenamento indisponível: '+e.message)}
})();
