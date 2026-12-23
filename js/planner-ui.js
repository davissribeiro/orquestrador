// Planning UI: does not load metrics, rank models or modify legacy model fields.
import {addStep, buildWorkPlan, emptyWorkPlan, moveStep, planCategories, removeStep, schedule, STATES, updateStep} from './planner.js';

export function mountPlanner(view, ctx){
  const {data,esc,projectId,projectText,setStatus}=ctx;
  const project=data.projects.find(p=>p.id===projectId);
  const base=project?.plan;
  const plan=base||emptyWorkPlan();
  const sc=schedule(plan.steps), byId=new Map(plan.steps.map(s=>[s.id,s]));
  let editor=null, proposal=null, saving=false;
  const button=(action,text,id='',disabled=false)=>`<button type="button" data-pl-action="${action}" data-id="${esc(id)}" ${disabled?'disabled':''}>${text}</button>`;
  const select=(state)=>STATES.map(v=>`<option ${v===state?'selected':''}>${esc(v)}</option>`).join('');
  const area=(name,label,value)=>`<label>${label}<textarea name="${name}" maxlength="2000">${esc(value??'')}</textarea></label>`;
  const done=plan.steps.filter(s=>s.state==='Concluída').length;
  function card(id,i,group){
    const s=byId.get(id), depNames=s.deps.map(d=>byId.get(d)?.title).filter(Boolean);
    const waiting=s.deps.some(d=>byId.get(d)?.state!=='Concluída');
    return `<article class="card step" data-step="${esc(id)}"><span class="tag">${esc(s.state)}</span>${waiting&&s.state!=='Concluída'?'<span class="tag">Aguarda dependências</span>':''}<h3>${esc(s.title)}</h3>
      <dl class="plan-fields"><dt>Objetivo</dt><dd>${esc(s.description||'A definir')}</dd><dt>Entradas</dt><dd>${esc(s.inputs||'A definir')}</dd><dt>Entrega verificável</dt><dd>${esc(s.deliverable||'A definir')}</dd><dt>Depende de</dt><dd>${esc(depNames.join('; ')||'Nenhuma etapa')}</dd>${s.notes?`<dt>Anotações</dt><dd>${esc(s.notes)}</dd>`:''}</dl>
      <label>Situação<select data-pl-state="${esc(id)}">${select(s.state)}</select></label><div class="row">${button('edit','Editar etapa',id)}${button('up','Subir',id,i===0)}${button('down','Descer',id,i===group.length-1)}${button('delete','Excluir etapa',id)}</div></article>`;
  }
  function editorMarkup(){
    if(!editor)return '';
    const s=byId.get(editor)||{};
    return `<form class="card" data-pl-editor data-pl-dirty="false" aria-label="${s.id?'Editar etapa':'Adicionar etapa'}"><h2>${s.id?'Editar etapa':'Adicionar etapa'}</h2>
      <label>Título<input name="title" maxlength="200" value="${esc(s.title??'')}" required></label>${area('description','Objetivo',s.description)}${area('inputs','Entradas',s.inputs)}${area('deliverable','Entrega verificável',s.deliverable)}
      <fieldset><legend>Dependências diretas</legend>${plan.steps.filter(x=>x.id!==s.id).map(x=>`<label class="plan-dep"><input type="checkbox" name="deps" value="${esc(x.id)}" ${s.deps?.includes(x.id)?'checked':''}> ${esc(x.title)}</label>`).join('')||'<p>Nenhuma outra etapa disponível.</p>'}</fieldset>${area('notes','Anotações',s.notes)}
      <p data-pl-error role="alert"></p><div class="row"><button type="submit" class="primary">Guardar etapa</button>${button('cancel-edit','Cancelar edição')}</div></form>`;
  }
  function proposalMarkup(){
    if(!proposal)return '';
    const phases=schedule(proposal.steps).phases, steps=new Map(proposal.steps.map(s=>[s.id,s]));
    return `<section class="card" data-pl-preview aria-label="Proposta de replanejamento"><h2>Proposta de replanejamento</h2><p>Prévia. O planejamento salvo ainda não foi alterado.</p>
      ${base?`<p>Se aplicar, as ${plan.steps.length} etapas atuais, incluindo ${done} concluída(s), serão substituídas. Edições e anotações dessas etapas não são transferidas.</p><details><summary>Ver etapas do plano atual</summary><ol>${sc.order.map(id=>`<li>${esc(byId.get(id).title)}</li>`).join('')}</ol></details>`:''}
      <ol>${phases.map(group=>`<li><strong>Fase</strong><ul>${group.map(id=>{const s=steps.get(id);return `<li><strong>${esc(s.title)}</strong><p>${esc(s.description)}</p><p><strong>Entradas:</strong> ${esc(s.inputs)}<br><strong>Entrega:</strong> ${esc(s.deliverable)}<br><strong>Depende de:</strong> ${esc(s.deps.map(d=>steps.get(d).title).join('; ')||'Nenhuma etapa')}</p></li>`}).join('')}</ul></li>`).join('')}</ol>
      <div class="row">${button('apply',base?'Substituir plano':'Salvar proposta')}${button('cancel-proposal','Descartar proposta')}</div></section>`;
  }
  const root=document.createElement('div');
  view.replaceChildren(root);
  function redraw(){
    root.innerHTML=`<div class="page-head"><div><h1>Planejamento</h1><p>${esc(project?.name||'Projeto não encontrado')}</p></div><div class="row">${button('back','Voltar para Projetos')}</div></div>`;
    if(!project)return;
    root.innerHTML+=`<div class="card"><h2>Etapas do projeto</h2><p>As sugestões são locais e editáveis. Nenhuma IA é indicada neste planejamento.</p>${plan.steps.length?`<p>${done} de ${plan.steps.length} etapas concluídas</p><progress max="${plan.steps.length}" value="${done}" aria-label="Progresso das etapas"></progress><p class="meta">Etapas da mesma fase podem avançar em paralelo. Subir e Descer mudam a ordem dentro da fase; para mudar de fase, ajuste as dependências.</p>`:'<p>Sem etapas. Adicione uma manualmente ou gere uma proposta; se faltar contexto, complete a ficha em Projetos.</p>'}<div class="row">${button('add','Adicionar etapa')}${button('propose',base?'Propor replanejamento':'Sugerir etapas')}</div></div>`;
    root.innerHTML+=(editorMarkup()+proposalMarkup()+sc.phases.map((group,i)=>`<section class="phase" aria-label="Fase ${i+1}"><h2>Fase ${i+1}${group.length>1?' · em paralelo':''}</h2><div class="cards">${group.map(card).join('')}</div></section>`).join(''));
  }
  const hasDraft=()=>!!view.querySelector('[data-pl-dirty="true"]');
  const discardEditor=()=>!hasDraft()||confirm('Descartar os dados não salvos da etapa?');
  function apply(r,msg){
    if(r.error){const error=view.querySelector('[data-pl-error]');if(error)error.textContent=r.error;else setStatus(r.error);return;}
    saving=true;
    return Promise.resolve(ctx.savePlan(projectId,r.plan,msg)).finally(()=>{saving=false});
  }
  redraw();
  const focusEditor=()=>{const f=root.querySelector('[data-pl-editor]');f?.querySelector('[name=title]')?.focus();};
  root.addEventListener('input',e=>{const form=e.target.closest('[data-pl-editor]');if(form)form.dataset.plDirty='true';});
  root.addEventListener('submit',e=>{
    const f=e.target;if(!f.matches('[data-pl-editor]'))return;e.preventDefault();e.stopPropagation();if(saving)return;
    const fields=new FormData(f), patch=Object.fromEntries(fields);patch.deps=fields.getAll('deps');
    const current=byId.get(editor);if(current&&!planCategories.includes(current.category))patch.category='general';
    apply(current?updateStep(plan,current.id,patch):addStep(plan,patch),'Etapa salva.');
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-pl-action]');if(!b||saving)return;
    const {plAction:a,id}=b.dataset;
    if(a==='back'){ctx.back();return;}
    if(!project||!discardEditor())return;
    if(a==='add'||a==='edit'){proposal=null;editor=a==='add'?'new':id;redraw();focusEditor();return;}
    if(a==='cancel-edit'){editor=null;redraw();root.querySelector('[data-pl-action=add]')?.focus();return;}
    if(a==='propose'){
      const r=buildWorkPlan(projectText(project));
      if(!r.ok){setStatus('Faltam informações para sugerir etapas. Complete o objetivo e a entrega na ficha do projeto ou adicione etapas manualmente.');return;}
      editor=null;proposal=r.plan;redraw();root.querySelector('[data-pl-preview] button')?.focus();return;
    }
    if(a==='cancel-proposal'){proposal=null;redraw();root.querySelector('[data-pl-action=propose]')?.focus();return;}
    if(a==='apply'&&proposal){
      if(base&&!confirm('Substituir o plano salvo? O progresso, as anotações e as edições das etapas atuais não serão transferidos.'))return;
      return apply({plan:proposal},'Proposta aplicada ao projeto.');
    }
    if(a==='delete'){
      if(!confirm('Excluir esta etapa? Suas dependências serão herdadas pelas etapas que dependiam dela.'))return;
      return apply(removeStep(plan,id),'Etapa excluída.');
    }
    if(a==='up'||a==='down')return apply(moveStep(plan,id,a),'Ordem das etapas atualizada.');
  });
  root.addEventListener('change',e=>{
    const t=e.target,id=t.dataset.plState;if(!id||saving)return;
    const old=byId.get(id)?.state;
    if(!discardEditor()){t.value=old;return;}
    const current=byId.get(id);
    apply(updateStep(plan,id,{state:t.value, category:planCategories.includes(current.category)?current.category:'general'}),'Situação atualizada.');
  });
}
