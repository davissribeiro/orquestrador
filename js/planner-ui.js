// Planning UI: does not load metrics, rank models or modify legacy model fields.
import {addStep, buildWorkPlan, emptyWorkPlan, moveStep, planCategories, removeStep, schedule, STATES, updateStep, validPlan} from './planner.js';
import {runMarkup, attachRun, download} from './step-run.js';
import {accessLabel, planMarkdown, splitNames} from './prompts.js';

export function mountPlanner(view, ctx){
  const {data,esc,projectId,projectText,setStatus}=ctx;
  const project=data.projects.find(p=>p.id===projectId);
  const base=project?.plan;
  const plan=base||emptyWorkPlan();
  const sc=schedule(plan.steps), byId=new Map(plan.steps.map(s=>[s.id,s]));
  let editor=null, proposal=null, saving=false, editedProposal=false;
  let runId=ctxLast()&&byId.has(ctxLast())?ctxLast():null;
  function ctxLast(){const last=view.firstElementChild;return last?.dataset.plProject===projectId?(last.dataset.plRun||null):null}
  const lastView=view.firstElementChild;
  const expanded=new Set(lastView?.dataset.plProject===projectId
    ? [...lastView.querySelectorAll('[data-step] [data-pl-action=toggle][aria-expanded=true]')].map(b=>b.dataset.id).filter(id=>byId.has(id)) : []);
  const fields=[['title','Título'],['description','Objetivo'],['inputs','Entradas'],['deliverable','Entrega verificável'],['notes','Anotações']];
  const normalize=value=>String(value??'').trim().replace(/\s+/g,' ');
  const knownTexts=steps=>Object.fromEntries(fields.map(([key])=>[key,new Set(steps.flatMap(step=>{
    const value=step[key]??'';
    return (key==='notes'?[value,...value.split(/\n\s*\n/)]:[value]).map(normalize).filter(Boolean);
  }))]));
  const currentTexts=knownTexts(plan.steps);
  const button=(action,text,id='',disabled=false)=>`<button type="button" data-pl-action="${action}" data-id="${esc(id)}" ${disabled?'disabled':''}>${text}</button>`;
  const select=(state)=>STATES.map(v=>`<option ${v===state?'selected':''}>${esc(v)}</option>`).join('');
  const area=(name,label,value)=>`<label>${label}<textarea name="${name}" maxlength="2000">${esc(value??'')}</textarea></label>`;
  const done=plan.steps.filter(s=>s.state==='Concluída').length;
  const allExpanded=()=>plan.steps.length>0&&plan.steps.every(step=>expanded.has(step.id));
  function card(id,i,group){
    const s=byId.get(id), depNames=s.deps.map(d=>byId.get(d)?.title).filter(Boolean), open=expanded.has(id);
    const waiting=s.deps.some(d=>byId.get(d)?.state!=='Concluída');
    return `<article class="card step" data-step="${esc(id)}"><h3>${esc(s.title)}</h3>
      <p class="plan-dep-summary"><strong>Depende de:</strong> ${esc(depNames.join('; ')||'Nenhuma etapa')}</p>
      <label>Situação<select data-pl-state="${esc(id)}">${select(s.state)}</select></label>
      <div class="row"><button type="button" data-pl-action="toggle" data-id="${esc(id)}" aria-controls="step-details-${i}-${sc.phase[id]}" aria-expanded="${open}">${open?'Visão simplificada':'Visão completa'}</button>${button('run','Executar',id)}${button('edit','Editar etapa',id)}${button('up','Subir',id,i===0)}${button('down','Descer',id,i===group.length-1)}${button('delete','Excluir etapa',id)}</div>
      <div id="step-details-${i}-${sc.phase[id]}" data-pl-detail ${open?'':'hidden'}>
      ${waiting&&s.state!=='Concluída'?'<p class="tag">Aguarda dependências</p>':''}<dl class="plan-fields">${fields.slice(1).map(([key,label])=>key==='notes'&&!s.notes?'':`<dt>${label}</dt><dd>${esc(s[key]||'A definir')}</dd>`).join('')}${accessLabel(data.models,s)?`<dt>IA escolhida</dt><dd>${esc(accessLabel(data.models,s))}</dd>`:''}${s.result?`<dt>Resultado registrado</dt><dd>${esc(s.result.length>240?s.result.slice(0,240)+'\u2026':s.result)}</dd>`:''}${splitNames(s.outputFiles).length?`<dt>Arquivos gerados</dt><dd>${esc(splitNames(s.outputFiles).join(', '))}</dd>`:''}</dl>
      </div></article>`;
  }
  function toggleCard(b,on){
    if(on)expanded.add(b.dataset.id);else expanded.delete(b.dataset.id);
    b.setAttribute('aria-expanded',String(on));b.textContent=on?'Visão simplificada':'Visão completa';
    b.closest('[data-step]').querySelector('[data-pl-detail]').hidden=!on;
  }
  function refreshToggle(){
    const b=root.querySelector('[data-pl-action=toggle-all]');if(!b)return;
    const on=allExpanded();b.setAttribute('aria-expanded',String(on));b.textContent=on?'Visão simplificada em todos':'Visão completa em todos';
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
    const draftGraph=schedule(proposal.steps);
    const draftSteps=new Map(proposal.steps.map(x=>[x.id,x]));
    const sourceNotes=plan.steps.filter(x=>normalize(x.notes));
    const oldCard=id=>{
      const step=byId.get(id);
      return `<article class="card plan-compare-step" data-pl-current="${esc(id)}"><p class="meta">Fase ${sc.phase[id]} · ${esc(step.state)}</p><dl class="plan-fields">
        ${fields.map(([key,label])=>`<dt>${label}</dt><dd data-pl-text="${key}">${esc(step[key]||'A definir')}<small data-pl-mark hidden>Não está na proposta</small></dd>`).join('')}
        <dt>Depende de</dt><dd>${esc(step.deps.map(d=>byId.get(d)?.title).filter(Boolean).join('; ')||'Nenhuma etapa')}</dd></dl></article>`;
    };
    const newCard=id=>{
      const step=draftSteps.get(id);
      return `<article class="card plan-compare-step" data-pl-proposed="${esc(id)}"><h4 data-pl-draft-heading>${esc(step.title)}</h4><p class="meta" data-pl-phase></p>
        ${fields.map(([key,label])=>`<label data-pl-field="${key}">${label} ${key==='title'?`<input data-pl-value="${key}" maxlength="200" value="${esc(step[key]??'')}" required>`:`<textarea data-pl-value="${key}" maxlength="2000">${esc(step[key]??'')}</textarea>`}<small data-pl-mark hidden>Novo na proposta</small></label>`).join('')}
        ${sourceNotes.length?`<div class="plan-note-copy"><label>Trazer anotação do plano atual<select data-pl-note-source><option value="">Selecione a etapa de origem</option>${sourceNotes.map(x=>`<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</select></label>${button('copy-note','Adicionar anotação à proposta',id,true)}</div>`:''}
        <label>Situação<select data-pl-value="state">${select(step.state)}</select></label>
        <details><summary>Dependências diretas</summary>${proposal.steps.filter(x=>x.id!==id).map(x=>`<label class="plan-dep"><input type="checkbox" data-pl-dependency value="${esc(x.id)}" ${step.deps.includes(x.id)?'checked':''}> <span data-pl-dep-title>${esc(x.title)}</span></label>`).join('')||'<p>Nenhuma outra etapa disponível.</p>'}</details></article>`;
    };
    const phase=(n,titles,cards)=>`<details class="plan-compare-phase" data-pl-compare-phase="${n}"><summary><strong>Fase ${n}</strong><ul>${titles.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></summary><div data-pl-phase-body>${cards}</div></details>`;
    const column=(key,label,groups,title,card)=>`<section aria-label="${label}" data-pl-column="${key}"><div class="row plan-compare-head"><h3>${label}</h3>${button('compare-toggle','Expandir tudo','',!groups.length)}</div><div data-pl-phase-list>${groups.map((ids,i)=>phase(i+1,ids.map(title),ids.map(card).join(''))).join('')||'<p>Não há etapas salvas.</p>'}</div></section>`;
    return `<section class="card" data-pl-preview data-pl-dirty="${editedProposal}" aria-label="Proposta de replanejamento"><h2>Proposta de replanejamento</h2><p>Edite a proposta sem alterar o plano salvo. A comparação é por campo de texto: vermelho suave indica conteúdo que não está na proposta; verde suave, conteúdo novo ou alterado.</p>
      ${base?`<p>Ao substituir, as ${plan.steps.length} etapas atuais, incluindo ${done} concluída(s), darão lugar à proposta. Leve as anotações e ajuste a situação na coluna da direita se quiser preservá-las.</p>`:''}
      <div class="plan-compare">${column('current','Plano atual',sc.phases,id=>byId.get(id).title,oldCard)}${column('draft','Plano replanejado',draftGraph.phases,id=>draftSteps.get(id).title,newCard)}</div>
      <p data-pl-preview-error role="alert"></p><div class="row">${button('apply',base?'Substituir plano':'Salvar proposta')}${button('cancel-proposal','Descartar proposta')}</div></section>`;
  }
  const comparisonPhases=column=>[...column.querySelectorAll('[data-pl-compare-phase]')];
  function refreshComparisonToggle(column){
    const phases=comparisonPhases(column), b=column.querySelector('[data-pl-action=compare-toggle]');
    b.textContent=phases.length&&phases.every(p=>p.open)?'Recolher tudo':'Expandir tudo';
  }
  function syncDraftPhases(box,graph,steps){
    const column=box.querySelector('[data-pl-column=draft]'), list=column.querySelector('[data-pl-phase-list]');
    const existing=comparisonPhases(column), rows=new Map([...list.querySelectorAll('[data-pl-proposed]')].map(row=>[row.dataset.plProposed,row]));
    const groups=graph.ok?graph.phases:existing.map(p=>[...p.querySelectorAll('[data-pl-proposed]')].map(r=>r.dataset.plProposed));
    const active=document.activeElement, activeRow=active?.closest('[data-pl-proposed]');
    for(const [i,ids] of groups.entries()){
      let phase=existing[i];
      if(!phase){
        phase=document.createElement('details');phase.className='plan-compare-phase';phase.dataset.plComparePhase=i+1;
        phase.innerHTML=`<summary><strong>Fase ${i+1}</strong><ul></ul></summary><div data-pl-phase-body></div>`;list.append(phase);
      }
      const titles=phase.querySelector('ul'), body=phase.querySelector('[data-pl-phase-body]');
      const labels=ids.map(id=>steps.get(id).title.trim()||'Etapa sem título');
      if(titles.children.length!==labels.length||labels.some((v,n)=>titles.children[n].textContent!==v))titles.replaceChildren(...labels.map(text=>{const li=document.createElement('li');li.textContent=text;return li;}));
      for(const [index,id] of ids.entries()){
        const row=rows.get(id);if(body.children[index]!==row){if(row===activeRow)phase.open=true;body.insertBefore(row,body.children[index]||null);}
      }
    }
    for(const phase of existing.slice(groups.length))phase.remove();
    if(activeRow&&active.isConnected&&document.activeElement!==active)active.focus();
    refreshComparisonToggle(column);
  }
  function updateComparison(){
    const box=root.querySelector('[data-pl-preview]');if(!box)return;
    const proposalTexts=knownTexts(proposal.steps);
    for(const row of box.querySelectorAll('[data-pl-current]')){
      const step=byId.get(row.dataset.plCurrent);
      for(const cell of row.querySelectorAll('[data-pl-text]')){
        const key=cell.dataset.plText, value=normalize(step[key]);
        const removed=!!value&&!proposalTexts[key].has(value);
        cell.classList.toggle('plan-removed',removed);cell.querySelector('[data-pl-mark]').hidden=!removed;
      }
    }
    const graph=schedule(proposal.steps), draftById=new Map(proposal.steps.map(x=>[x.id,x]));
    syncDraftPhases(box,graph,draftById);
    for(const row of box.querySelectorAll('[data-pl-proposed]')){
      const step=draftById.get(row.dataset.plProposed);
      row.querySelector('[data-pl-draft-heading]').textContent=step.title.trim()||'Etapa sem título';
      row.querySelector('[data-pl-phase]').textContent=graph.ok?'Fase '+graph.phase[step.id]:'Fase a definir';
      for(const field of row.querySelectorAll('[data-pl-field]')){
        const key=field.dataset.plField,value=normalize(step[key]),added=!!value&&!currentTexts[key].has(value);
        field.classList.toggle('plan-added',added);field.querySelector('[data-pl-mark]').hidden=!added;
      }
      for(const box of row.querySelectorAll('[data-pl-dependency]'))box.nextElementSibling.textContent=draftById.get(box.value).title.trim()||'Etapa sem título';
    }
    const errors=graph.ok?(proposal.steps.some(x=>!x.title.trim())?'Informe o título de todas as etapas.':''):graph.errors[0];
    box.querySelector('[data-pl-preview-error]').textContent=errors;
    box.querySelector('[data-pl-action=apply]').disabled=!!errors;
  }
  function markProposalEdited(){
    editedProposal=true;root.querySelector('[data-pl-preview]').dataset.plDirty='true';updateComparison();
  }
  const root=document.createElement('div');
  root.dataset.plProject=projectId;view.replaceChildren(root);
  const runPanel=()=>runId&&byId.has(runId)&&!proposal?runMarkup({esc,project,plan,step:byId.get(runId),models:data.models}):'';
  function redraw(){
    root.innerHTML=`<div class="page-head"><div><h1>Planejamento</h1><p>${esc(project?.name||'Projeto não encontrado')}</p></div><div class="row">${button('back','Voltar para Projetos')}</div></div>`;
    if(!project)return;
    root.innerHTML+=`<div class="card"><h2>Etapas do projeto</h2><p>As sugestões são locais e editáveis. Você escolhe a IA de cada etapa; o aplicativo não indica nenhuma.</p>${plan.steps.length?`<p>${done} de ${plan.steps.length} etapas concluídas</p><progress max="${plan.steps.length}" value="${done}" aria-label="Progresso das etapas"></progress><p class="meta">Etapas da mesma fase podem avançar em paralelo. Subir e Descer mudam a ordem dentro da fase; para mudar de fase, ajuste as dependências.</p>`:'<p>Sem etapas. Adicione uma manualmente ou gere uma proposta; se faltar contexto, complete a ficha em Projetos.</p>'}<div class="row">${plan.steps.length&&!proposal?`<button type="button" data-pl-action="toggle-all" aria-expanded="${allExpanded()}" aria-controls="planner-phases">${allExpanded()?'Visão simplificada em todos':'Visão completa em todos'}</button>`:''}${button('add','Adicionar etapa','',!!proposal)}${plan.steps.length?button('export','Exportar plano (.md)','',false):''}${button('propose',base?'Propor replanejamento':'Sugerir etapas','',!!proposal)}</div></div>`;
    root.dataset.plRun=runId||'';
    root.innerHTML+=(editorMarkup()+runPanel()+proposalMarkup()+(proposal?'':`<div id="planner-phases">${sc.phases.map((group,i)=>`<section class="phase" aria-label="Fase ${i+1}"><h2>Fase ${i+1}${group.length>1?' · em paralelo':''}</h2><div class="cards plan-phase-grid">${group.map(card).join('')}</div></section>`).join('')}</div>`));
    updateComparison();
  }
  const hasDraft=()=>!!root.querySelector('[data-pl-editor][data-pl-dirty="true"],[data-pl-run][data-pl-dirty="true"]');
  const discardEditor=()=>!hasDraft()||confirm('Descartar os dados não salvos da etapa?');
  function apply(r,msg,opts){
    if(r.error){const error=view.querySelector('[data-pl-error]');if(error)error.textContent=r.error;else setStatus(r.error);return;}
    saving=true;
    return Promise.resolve(ctx.savePlan(projectId,r.plan,msg,opts)).finally(()=>{saving=false});
  }
  redraw();
  const focusEditor=()=>{const f=root.querySelector('[data-pl-editor]');f?.querySelector('[name=title]')?.focus();};
    function updateProposalInput(target){
    const id=target.closest('[data-pl-proposed]')?.dataset.plProposed;
    const step=proposal?.steps.find(x=>x.id===id);
    const key=target.dataset.plValue;
    if(!step||(!fields.some(([k])=>k===key)&&key!=='state'))return;
    if(step[key]===target.value)return;
    step[key]=target.value;markProposalEdited();
  }
  root.addEventListener('input',e=>{const form=e.target.closest('[data-pl-editor]');if(form)form.dataset.plDirty='true';updateProposalInput(e.target);});
  root.addEventListener('submit',e=>{
    const f=e.target;if(!f.matches('[data-pl-editor]'))return;e.preventDefault();e.stopPropagation();if(saving)return;
    const fields=new FormData(f), patch=Object.fromEntries(fields);patch.deps=fields.getAll('deps');
    const current=byId.get(editor);if(current&&!planCategories.includes(current.category))patch.category='general';
    apply(current?updateStep(plan,current.id,patch):addStep(plan,patch),'Etapa salva.');
  });
  attachRun(root,{esc,say:setStatus,state:()=>({project,plan,models:data.models}),save:(id,patch,msg)=>apply(updateStep(plan,id,patch),msg)});
  root.addEventListener('toggle',e=>{if(e.target.matches('[data-pl-compare-phase]'))refreshComparisonToggle(e.target.closest('[data-pl-column]'));},true);
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-pl-action]');if(!b||saving)return;
    const {plAction:a,id}=b.dataset;
    if(a==='back'){ctx.back();return;}
    if(!project)return;
    if(a==='toggle'){toggleCard(b,b.getAttribute('aria-expanded')!=='true');refreshToggle();return;}
    if(a==='export'){const slug=String(project.name||'projeto').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'projeto';download('plano-'+slug+'.md',new TextEncoder().encode(planMarkdown(project,plan,data.models)),'text/markdown');setStatus('Plano exportado.');return;}
    if(a==='toggle-all'){
      const on=!allExpanded();for(const item of root.querySelectorAll('[data-pl-action=toggle]'))toggleCard(item,on);
      refreshToggle();return;
    }
    if(a==='compare-toggle'){
      const column=b.closest('[data-pl-column]'), phases=comparisonPhases(column), open=!phases.every(p=>p.open);
      for(const phase of phases)phase.open=open;
      refreshComparisonToggle(column);return;
    }
    if(a==='copy-note'&&proposal){
      const row=b.closest('[data-pl-proposed]'),source=byId.get(row.querySelector('[data-pl-note-source]').value);
      const next=proposal.steps.find(x=>x.id===id),note=source?.notes?.trim();if(!next||!note)return;
      if((next.notes||'').split(/\n\s*\n/).map(normalize).includes(normalize(note))||normalize(next.notes)===normalize(note)){setStatus('Essa anotação já está na etapa proposta.');return;}
      const text=[next.notes?.trim(),note].filter(Boolean).join('\n\n');
      if(text.length>2000){setStatus('A anotação não cabe no limite de 2.000 caracteres. Copie apenas o trecho necessário.');return;}
      next.notes=text;row.querySelector('[data-pl-value=notes]').value=text;markProposalEdited();setStatus('Anotação adicionada à proposta, sem alterar o plano salvo.');return;
    }
    if(!discardEditor())return;
    if(a==='run'){proposal=null;editor=null;runId=id;redraw();root.querySelector('[data-pl-run]')?.scrollIntoView({block:'start'});root.querySelector('[data-pl-run] select')?.focus({preventScroll:true});return;}
    if(a==='run-close'){runId=null;redraw();return;}
    if(a==='add'||a==='edit'){proposal=null;runId=null;editor=a==='add'?'new':id;redraw();focusEditor();return;}
    if(a==='cancel-edit'){editor=null;redraw();root.querySelector('[data-pl-action=add]')?.focus();return;}
    if(a==='propose'){
      runId=null;
      const r=buildWorkPlan(projectText(project));
      if(!r.ok){setStatus('Faltam informações para sugerir etapas. Complete o objetivo e a entrega na ficha do projeto ou adicione etapas manualmente.');return;}
      editor=null;proposal=r.plan;editedProposal=false;redraw();root.querySelector('[data-pl-compare-phase] summary')?.focus();return;
    }
    if(a==='cancel-proposal'){if(editedProposal&&!confirm('Descartar as edições desta proposta? O plano salvo será mantido.'))return;proposal=null;editedProposal=false;redraw();root.querySelector('[data-pl-action=propose]')?.focus();return;}
    if(a==='apply'&&proposal){
      const candidate={...proposal,updatedAt:new Date().toISOString(),steps:proposal.steps.map(s=>({...s,title:s.title.trim()}))};
      if(!validPlan(candidate)){updateComparison();return;}
      const withResults=plan.steps.filter(x=>x.result||x.modelId||x.aiOther).length;
      if(base&&!confirm('Substituir o plano salvo pela proposta editada? Só serão mantidos os dados que estão na proposta.'+(withResults?` Os resultados e as IAs escolhidas em ${withResults} etapa(s) do plano atual serão perdidos.`:'')))return;
      return apply({plan:candidate},'Proposta aplicada ao projeto.',{snapshot:!!base});
    }
    if(a==='delete'){
      if(!confirm('Excluir esta etapa? Suas dependências serão herdadas pelas etapas que dependiam dela.'))return;
      return apply(removeStep(plan,id),'Etapa excluída.');
    }
    if(a==='up'||a==='down')return apply(moveStep(plan,id,a),'Ordem das etapas atualizada.');
  });
  root.addEventListener('change',e=>{
    const t=e.target;if(saving)return;
    if(proposal){
      const row=t.closest('[data-pl-proposed]');if(!row)return;
      if(t.matches('[data-pl-note-source]')){row.querySelector('[data-pl-action=copy-note]').disabled=!t.value;return;}
      if(t.matches('[data-pl-dependency]')){
        const s=proposal.steps.find(x=>x.id===row.dataset.plProposed);
        s.deps=[...row.querySelectorAll('[data-pl-dependency]:checked')].map(x=>x.value);markProposalEdited();return;
      }
      updateProposalInput(t);return;
    }
    const id=t.dataset.plState;if(!id)return;
    const old=byId.get(id)?.state;
    if(!discardEditor()){t.value=old;return;}
    const current=byId.get(id);
    apply(updateStep(plan,id,{state:t.value, category:planCategories.includes(current.category)?current.category:'general'}),'Situação atualizada.');
  });
}
