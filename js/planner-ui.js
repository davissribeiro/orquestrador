// Planning UI (v0.10.2). Overview: phases side by side with one mini card per step, colored by state. Clicking a mini card opens
// its phase in one row below, with full cards. Run, edit and kit open on their own (full screen or dialog); the plan is only
// visible again after saving or closing. Replanning keeps every step that already has progress. No ranking, no recommendation.
import {stateLabel, addStep, addReview, textHash, emptyWorkPlan, removeStep, schedule, STATES, updateStep, validPlan, phaseMoveInfo, moveToPreviousPhase, moveToNextPhase, phaseState, hasProgress, planCategories} from './planner.js';
import {runMarkup, attachRun, download} from './step-run.js';
import {kitDialogMarkup, attachKit} from './kit-ui.js';
import {accessLabel, splitNames, extractPlan} from './prompts.js';
import {getEvidence, cachedEvidence} from './evidence.js';
import {recommend, recommendPlan, scarceUse, CATEGORY_NAMES, COMPLEXITY, SURFACES} from './recommend.js';
import {recLine, recDialogMarkup, recBody, planRecMarkup, runRecMarkup, bulkTargets} from './rec-ui.js';
import {planMarkdown, planFromMarkdown} from './plan-md.js';
import {mergeProgress, applyScopePlan, progressLoss, describeProgress, renameFiles} from './plan-merge.js';

const CLS = {'Pendente': 'st-pendente', 'Em andamento': 'st-andamento', 'Conclu\u00edda': 'st-concluida', 'Bloqueada': 'st-bloqueada'};
const slug = s => String(s || 'projeto').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'projeto';

export function mountPlanner(view, ctx){
  const {data,esc,projectId,projectText,setStatus}=ctx;
  const project=data.projects.find(p=>p.id===projectId);
  const base=project?.plan;
  const plan=base||emptyWorkPlan();
  const sc=schedule(plan.steps), byId=new Map(plan.steps.map(s=>[s.id,s]));
  const last=view.firstElementChild, same=last?.dataset.plProject===projectId;
  let editor=null, proposal=null, notices=new Map(), importInfo=null, saving=false, editedProposal=false;
  let runId=same&&byId.has(last.dataset.plRunId)?last.dataset.plRunId:null;
  let phaseOpen=same&&Number(last.dataset.plPhaseOpen)>0&&sc.phases[Number(last.dataset.plPhaseOpen)-1]?Number(last.dataset.plPhaseOpen):null;
  let focusId=same&&byId.has(last.dataset.plFocusId)?last.dataset.plFocusId:null;
  // v1.2: a step whose closing summary brought a new plan opens the comparison once, right after it is saved.
  const pendingPlan=same&&byId.has(last.dataset.plPendingPlan)?last.dataset.plPendingPlan:null;
  const fields=[['title','T\u00edtulo'],['description','Objetivo'],['inputs','Entradas'],['deliverable','Entrega verific\u00e1vel'],['notes','Anota\u00e7\u00f5es']];
  const normalize=value=>String(value??'').trim().replace(/\s+/g,' ');
  const knownTexts=steps=>Object.fromEntries(fields.map(([key])=>[key,new Set(steps.flatMap(step=>{
    const value=step[key]??'';
    return (key==='notes'?[value,...value.split(/\n\s*\n/)]:[value]).map(normalize).filter(Boolean);
  }))]));
  const currentTexts=knownTexts(plan.steps);
  const button=(action,text,id='',disabled=false)=>`<button type="button" data-pl-action="${action}" data-id="${esc(id)}" ${disabled?'disabled':''}>${text}</button>`;
  const select=(state)=>STATES.map(v=>`<option value="${esc(v)}" ${v===state?'selected':''}>${esc(stateLabel(v))}</option>`).join('');
  const area=(name,label,value)=>`<label>${label}<textarea name="${name}" maxlength="2000">${esc(value??'')}</textarea></label>`;
  const done=plan.steps.filter(s=>s.state==='Conclu\u00edda').length;

  /* ---------- overview ---------- */
  const mini=(id)=>{
    const s=byId.get(id), open=phaseOpen===sc.phase[id]&&focusId===id;
    return `<button type="button" class="mini ${CLS[s.state]}" data-pl-action="open-phase" data-id="${esc(id)}" aria-controls="phase-row" aria-pressed="${open}" title="${esc(s.title)} \u00b7 ${esc(stateLabel(s.state))}"><span>${esc(s.title)}</span><span class="sr-only"> \u2014 situa\u00e7\u00e3o: ${esc(stateLabel(s.state))}</span></button>`;
  };
  const board=()=>`<div class="phase-board" style="--cols:${sc.phases.length}">${sc.phases.map((group,i)=>{
    const st=phaseState(group.map(id=>byId.get(id)));
    return `<section class="phase-col ${CLS[st]}" aria-label="Fase ${i+1}, situa\u00e7\u00e3o: ${esc(stateLabel(st))}"><h2>Fase ${i+1}${group.length>1?' <span class="meta">em paralelo</span>':''}</h2><div class="phase-minis">${group.map(mini).join('')}</div></section>`;
  }).join('')}</div>`;
  const legend=()=>`<ul class="st-legend" aria-label="Cores das situa\u00e7\u00f5es">${STATES.map(s=>`<li class="${CLS[s]}"><span class="swatch" aria-hidden="true"></span>${esc(stateLabel(s))}</li>`).join('')}</ul>`;
  const fullCard=(id)=>{
    const s=byId.get(id), depNames=s.deps.map(d=>byId.get(d)?.title).filter(Boolean), mv=phaseMoveInfo(plan,id);
    const waiting=s.deps.some(d=>byId.get(d)?.state!=='Conclu\u00edda');
    const nm=x=>byId.get(x)?.title||'';
    const prevTip=mv.prev.ok?`Vai para a fase ${mv.phase-1}. Deixa de depender de: ${mv.prev.removed.map(nm).join('; ')||'nenhuma'}. Passa a depender de: ${mv.prev.added.map(nm).join('; ')||'nenhuma etapa'}.`:mv.prev.reason;
    const nextTip=mv.next.ok?`Vai para a fase ${mv.phase+1}, passando a depender de uma etapa desta fase (voc\u00ea escolhe qual).`:mv.next.reason;
    const nav=(kind,label,info,tip)=>`<button type="button" data-pl-action="phase-${kind}" data-id="${esc(id)}" class="${info.ok?'':'is-disabled'}" aria-disabled="${!info.ok}" title="${esc(tip)}">${label}</button>`;
    return `<article class="card step ${CLS[s.state]}${focusId===id?' focus':''}" data-step="${esc(id)}"><h3>${esc(s.title)}</h3>
      <p class="plan-dep-summary"><strong>Depende de:</strong> ${esc(depNames.join('; ')||'Nenhuma etapa')}</p>
      <label>Situa\u00e7\u00e3o<select data-pl-state="${esc(id)}">${select(s.state)}</select></label>
      <p class="rec-line" data-rec-line="${esc(id)}"></p>
      <div class="row">${button('run','Executar',id)}${button('rec','Sugest\u00e3o de IA',id)}${button('edit','Editar etapa',id)}${s.state!=='Pendente'?button('kit','Kit',id):''}${nav('prev','Fase anterior',mv.prev,prevTip)}${nav('next','Fase seguinte',mv.next,nextTip)}${button('delete','Excluir etapa',id)}</div>
      ${waiting&&s.state!=='Conclu\u00edda'?'<p class="tag">Aguarda depend\u00eancias</p>':''}
      <dl class="plan-fields">${fields.slice(1).map(([key,label])=>key==='notes'&&!s.notes?'':`<dt>${label}</dt><dd>${esc(s[key]||'A definir')}</dd>`).join('')}${SURFACES[s.surface]?`<dt>Onde roda</dt><dd>${esc(SURFACES[s.surface])}${s.anchor==='sim'?' \u00b7 \u00e2ncora':''}</dd>`:s.anchor==='sim'?'<dt>\u00c2ncora</dt><dd>O resumo desta etapa vai para todas as seguintes.</dd>':''}${s.plannerAi?`<dt>IA sugerida pelo plano</dt><dd>${esc(s.plannerAi)}</dd>`:''}${accessLabel(data.models,s)?`<dt>IA escolhida</dt><dd>${esc(accessLabel(data.models,s))}</dd>`:''}${s.result?`<dt>Resumo final</dt><dd>${esc(s.result.length>400?s.result.slice(0,400)+'\u2026':s.result)}</dd>`:''}${splitNames(s.outputFiles).length?`<dt>Arquivos finais</dt><dd>${esc(splitNames(s.outputFiles).join(', '))}</dd>`:''}</dl></article>`;
  };
  const phaseRow=()=>{
    if(!phaseOpen)return '<div id="phase-row" hidden></div>';
    const group=sc.phases[phaseOpen-1];
    return `<section id="phase-row" class="phase-open ${CLS[phaseState(group.map(id=>byId.get(id)))]}" aria-label="Fase ${phaseOpen} aberta"><div class="row phase-open-head"><h2>Fase ${phaseOpen}</h2>${button('close-phase','Fechar fase')}</div><div class="cards plan-phase-grid">${group.map(fullCard).join('')}</div></section>`;
  };
  // v1.2: while the planning step is not done, the overview says how to get a plan specific to this project.
  const unappliedPlan=()=>plan.steps.find(x=>x.planStep==='sim'&&extractPlan(x.result)&&textHash(extractPlan(x.result))!==x.planApplied);
  const planTip=()=>{const p=plan.steps.find(x=>x.planStep==='sim'&&!String(x.result||'').trim()), u=unappliedPlan();
    return (p?`<p class="rec-opinion"><strong>Pr\u00f3ximo passo:</strong> execute a etapa \u201c${esc(p.title)}\u201d com a sua IA mais forte. No fechamento, ela devolve as etapas do projeto; ao salvar o resumo, o aplicativo abre o plano para voc\u00ea conferir e aplicar.</p>`:'')
      +(u?`<p class="notice-bad">O resumo da etapa \u201c${esc(u.title)}\u201d traz um plano que ainda n\u00e3o foi aplicado. ${button('open-summary-plan','Abrir o plano do resumo',u.id)}</p>`:'');};
  const overview=()=>`<div class="card"><h2>Etapas do projeto</h2><p>As etapas s\u00e3o edit\u00e1veis. O aplicativo sugere uma IA por etapa; quem escolhe \u00e9 voc\u00ea.</p>${planTip()}${plan.steps.length?`<p>${done} de ${plan.steps.length} etapas conclu\u00eddas</p><progress max="${plan.steps.length}" value="${done}" aria-label="Progresso das etapas"></progress>${legend()}<p class="meta">Clique em uma etapa para abrir a fase. A cor da fase mostra o andamento das etapas dela.</p>`:'<p>Sem etapas. Use Reavalia\u00e7\u00e3o do plano para criar a etapa de escopo, ou importe um plano.</p>'}<div class="row">${button('review','Reavalia\u00e7\u00e3o do plano')}${plan.steps.length?button('rec-plan','Sugest\u00f5es de IA do plano'):''}${plan.steps.length?button('export','Exportar plano (.md)'):''}${button('import','Importar plano (.md)')}<input type="file" id="pl-import-file" accept=".md,text/markdown,text/plain" hidden></div><p id="pl-import-msg" role="status"></p></div>${plan.steps.length?board()+phaseRow():''}`;

  /* ---------- editor ---------- */
  function editorMarkup(){
    const s=byId.get(editor)||{};
    return `<form class="card" data-pl-editor data-pl-dirty="false" aria-label="${s.id?'Editar etapa':'Adicionar etapa'}"><h2>${s.id?'Editar etapa':'Adicionar etapa'}</h2>
      <label>T\u00edtulo<input name="title" maxlength="200" value="${esc(s.title??'')}" required></label>${area('description','Objetivo',s.description)}${area('inputs','Entradas',s.inputs)}${area('deliverable','Entrega verific\u00e1vel',s.deliverable)}
      <div class="form-grid"><label>Tipo de trabalho<select name="taskCategory"><option value="">Autom\u00e1tico</option>${CATEGORY_NAMES.map(n=>`<option ${s.taskCategory===n?'selected':''}>${esc(n)}</option>`).join('')}</select></label><label>Dificuldade<select name="complexity"><option value="">Autom\u00e1tica</option>${Object.entries(COMPLEXITY).map(([k,v])=>`<option value="${k}" ${s.complexity===k?'selected':''}>${esc(v)}</option>`).join('')}</select></label><label>Onde roda<select name="surface"><option value="">N\u00e3o informado</option>${Object.entries(SURFACES).map(([k,v])=>`<option value="${k}" ${s.surface===k?'selected':''}>${esc(v)}</option>`).join('')}</select></label><label>IA sugerida pelo plano (opini\u00e3o)<input name="plannerAi" maxlength="200" value="${esc(s.plannerAi||'')}"></label></div>
      <label class="plan-dep"><input type="checkbox" name="anchor" value="sim" ${s.anchor==='sim'?'checked':''}> Etapa \u00e2ncora: o resumo dela vai para todas as etapas seguintes</label>
      <fieldset><legend>Depend\u00eancias diretas</legend>${plan.steps.filter(x=>x.id!==s.id).map(x=>`<label class="plan-dep"><input type="checkbox" name="deps" value="${esc(x.id)}" ${s.deps?.includes(x.id)?'checked':''}> ${esc(x.title)}</label>`).join('')||'<p>Nenhuma outra etapa dispon\u00edvel.</p>'}</fieldset>${area('notes','Anota\u00e7\u00f5es',s.notes)}
      <p data-pl-error role="alert"></p><div class="row"><button type="submit" class="primary">Guardar etapa</button>${button('cancel-edit','Cancelar edi\u00e7\u00e3o')}</div></form>`;
  }

  /* ---------- proposal (replanning or import), side by side ---------- */
  function proposalMarkup(){
    const draftGraph=schedule(proposal.steps);
    const draftSteps=new Map(proposal.steps.map(x=>[x.id,x]));
    const sourceNotes=plan.steps.filter(x=>normalize(x.notes));
    const oldCard=id=>{
      const step=byId.get(id);
      return `<article class="card plan-compare-step ${CLS[step.state]}" data-pl-current="${esc(id)}"><p class="meta">Fase ${sc.phase[id]} \u00b7 ${esc(stateLabel(step.state))}</p><dl class="plan-fields">
        ${fields.map(([key,label])=>`<dt>${label}</dt><dd data-pl-text="${key}">${esc(step[key]||'A definir')}<small data-pl-mark hidden>N\u00e3o est\u00e1 na proposta</small></dd>`).join('')}
        <dt>Depende de</dt><dd>${esc(step.deps.map(d=>byId.get(d)?.title).filter(Boolean).join('; ')||'Nenhuma etapa')}</dd></dl></article>`;
    };
    const newCard=id=>{
      const step=draftSteps.get(id), note=notices.get(id);
      return `<article class="card plan-compare-step ${CLS[step.state]}" data-pl-proposed="${esc(id)}"><h4 data-pl-draft-heading>${esc(step.title)}</h4><p class="meta" data-pl-phase></p>
        ${note?`<p class="${note.kind==='done'?'meta':'notice-bad'}" role="note" data-pl-notice="${esc(note.kind)}">${esc(note.text)}</p>${note.kind==='kept'?button('drop-kept','Remover da proposta',id):''}`:''}
        ${fields.map(([key,label])=>`<label data-pl-field="${key}">${label} ${key==='title'?`<input data-pl-value="${key}" maxlength="200" value="${esc(step[key]??'')}" required>`:`<textarea data-pl-value="${key}" maxlength="2000">${esc(step[key]??'')}</textarea>`}<small data-pl-mark hidden>Novo na proposta</small></label>`).join('')}
        ${sourceNotes.length?`<div class="plan-note-copy"><label>Trazer anota\u00e7\u00e3o do plano atual<select data-pl-note-source><option value="">Selecione a etapa de origem</option>${sourceNotes.map(x=>`<option value="${esc(x.id)}">${esc(x.title)}</option>`).join('')}</select></label>${button('copy-note','Adicionar anota\u00e7\u00e3o \u00e0 proposta',id,true)}</div>`:''}
        <label>Situa\u00e7\u00e3o<select data-pl-value="state">${select(step.state)}</select></label>
        <details><summary>Depend\u00eancias diretas</summary>${proposal.steps.filter(x=>x.id!==id).map(x=>`<label class="plan-dep"><input type="checkbox" data-pl-dependency value="${esc(x.id)}" ${step.deps.includes(x.id)?'checked':''}> <span data-pl-dep-title>${esc(x.title)}</span></label>`).join('')||'<p>Nenhuma outra etapa dispon\u00edvel.</p>'}</details></article>`;
    };
    const phase=(n,titles,cards,st)=>`<details class="plan-compare-phase ${st?CLS[st]:''}" data-pl-compare-phase="${n}"><summary><strong>Fase ${n}</strong><ul>${titles.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></summary><div data-pl-phase-body>${cards}</div></details>`;
    const column=(key,label,groups,title,card,stateOf)=>`<section aria-label="${label}" data-pl-column="${key}"><div class="row plan-compare-head"><h3>${label}</h3>${button('compare-toggle','Expandir tudo','',!groups.length)}</div><div data-pl-phase-list>${groups.map((ids,i)=>phase(i+1,ids.map(title),ids.map(card).join(''),stateOf(ids))).join('')||'<p>N\u00e3o h\u00e1 etapas salvas.</p>'}</div></section>`;
    const warns=importInfo?.warnings?.length?`<div class="notice-bad" role="alert"><strong>Avisos da importa\u00e7\u00e3o</strong><ul>${importInfo.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul></div>`:'';
    if(importInfo?.fromSummary){
      const dropped=importInfo.dropped?.length?`<p class="meta">Etapas n\u00e3o iniciadas do plano anterior que saem: ${esc(importInfo.dropped.join('; '))}.</p>`:'';
      return `<section class="card" data-pl-preview data-pl-single data-pl-dirty="${editedProposal}" aria-label="Plano proposto"><h2>Plano proposto</h2><p>Plano lido do resumo final da etapa \u201c${esc(importInfo.file)}\u201d. Confira, ajuste se quiser e use Aplicar plano. As etapas j\u00e1 feitas ficam como est\u00e3o; as n\u00e3o iniciadas s\u00e3o substitu\u00eddas por estas.</p>${warns}${dropped}
      <div class="plan-compare plan-single">${column('draft','Etapas do plano',draftGraph.phases,id=>draftSteps.get(id).title,newCard,ids=>phaseState(ids.map(i=>draftSteps.get(i))))}</div>
      <p data-pl-preview-error role="alert"></p><div class="row">${button('apply','Aplicar plano')}${button('cancel-proposal','Agora n\u00e3o')}</div></section>`;
    }
    const what=importInfo?`Plano importado de \u201c${esc(importInfo.file)}\u201d. Ele aparece como o plano replanejado.`:'Edite a proposta sem alterar o plano salvo.';
    return `<section class="card" data-pl-preview data-pl-dirty="${editedProposal}" aria-label="Proposta de replanejamento"><h2>Proposta de replanejamento</h2><p>${what} A compara\u00e7\u00e3o \u00e9 por campo de texto: vermelho suave indica conte\u00fado que n\u00e3o est\u00e1 na proposta; verde suave, conte\u00fado novo ou alterado. Etapas j\u00e1 preenchidas n\u00e3o s\u00e3o perdidas: elas ficam na proposta, com um aviso em vermelho.</p>${warns}
      <div class="plan-compare">${column('current','Plano atual',sc.phases,id=>byId.get(id).title,oldCard,ids=>phaseState(ids.map(i=>byId.get(i))))}${column('draft','Plano replanejado',draftGraph.phases,id=>draftSteps.get(id).title,newCard,ids=>phaseState(ids.map(i=>draftSteps.get(i))))}</div>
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
      phase.className='plan-compare-phase '+CLS[phaseState(ids.map(id=>steps.get(id)))];
      const titles=phase.querySelector('ul'), body=phase.querySelector('[data-pl-phase-body]');
      const labels=ids.map(id=>steps.get(id).title.trim()||'Etapa sem t\u00edtulo');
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
      row.className='card plan-compare-step '+CLS[step.state];
      row.querySelector('[data-pl-draft-heading]').textContent=step.title.trim()||'Etapa sem t\u00edtulo';
      row.querySelector('[data-pl-phase]').textContent=graph.ok?'Fase '+graph.phase[step.id]:'Fase a definir';
      for(const field of row.querySelectorAll('[data-pl-field]')){
        const key=field.dataset.plField,value=normalize(step[key]),added=!box.hasAttribute('data-pl-single')&&!!value&&!currentTexts[key].has(value);
        field.classList.toggle('plan-added',added);field.querySelector('[data-pl-mark]').hidden=!added;
      }
      for(const dep of row.querySelectorAll('[data-pl-dependency]'))dep.nextElementSibling.textContent=draftById.get(dep.value).title.trim()||'Etapa sem t\u00edtulo';
    }
    const errors=graph.ok?(proposal.steps.some(x=>!x.title.trim())?'Informe o t\u00edtulo de todas as etapas.':''):graph.errors[0];
    box.querySelector('[data-pl-preview-error]').textContent=errors;
    box.querySelector('[data-pl-action=apply]').disabled=!!errors;
  }
  function markProposalEdited(){
    editedProposal=true;root.querySelector('[data-pl-preview]').dataset.plDirty='true';updateComparison();
  }

  /* ---------- screens ---------- */
  const root=document.createElement('div');
  root.dataset.plProject=projectId;view.replaceChildren(root);
  const head=(title,sub,btn)=>`<div class="page-head"><div><h1>${esc(title)}</h1><p>${esc(sub)}</p></div><div class="row">${btn||''}</div></div>`;
  function redraw(){
    root.dataset.plRunId=runId||'';root.dataset.plPhaseOpen=phaseOpen||'';root.dataset.plFocusId=focusId||'';
    if(!project){root.innerHTML=head('Planejamento','Projeto n\u00e3o encontrado',button('back','Voltar para Projetos'));return}
    if(editor){root.innerHTML=head(editor==='new'?'Adicionar etapa':'Editar etapa',project.name,button('cancel-edit','Fechar sem salvar'))+editorMarkup();return}
    if(runId&&byId.has(runId)){root.innerHTML=head('Executar etapa',project.name,button('run-close','Fechar'))+runMarkup({esc,project,plan,step:byId.get(runId),models:data.models});withEvidence(()=>fillRunRec());return}
    if(proposal){root.innerHTML=head('Planejamento',project.name,'')+proposalMarkup();updateComparison();return}
    root.innerHTML=head('Planejamento',project.name,button('back','Voltar para Projetos'))+overview();
    withEvidence(fillRecLines);
  }
  /* ---------- AI suggestions ---------- */
  const prevOf=id=>byId.get(id).deps.map(d=>byId.get(d)).filter(Boolean).find(d=>d.modelId)||null;
  const recFor=(id,category='')=>recommend({step:byId.get(id),project,models:data.models,ev:cachedEvidence(),previous:prevOf(id),category,experiences:data.experiences});
  function fillRecLines(){
    const ev=cachedEvidence();if(!ev)return;
    for(const el of root.querySelectorAll('[data-rec-line]')){const id=el.dataset.recLine;if(byId.has(id))el.innerHTML=recLine(recFor(id),esc)}
  }
  function fillRunRec(){
    const box=root.querySelector('[data-run-rec]');if(!box||!runId||!byId.has(runId))return;
    const form=root.querySelector('[data-pl-run]'),sel=form?.elements.modelId?.value||byId.get(runId).modelId;
    box.innerHTML=runRecMarkup({esc,rec:recFor(runId),step:byId.get(runId),selected:sel});
  }
  let evLoading=null;
  function withEvidence(fn){if(cachedEvidence())return fn(cachedEvidence());if(!evLoading)evLoading=getEvidence().catch(()=>null);return evLoading.then(ev=>ev?fn(ev):setStatus('Base de evid\u00eancias indispon\u00edvel. Abra o Cat\u00e1logo geral uma vez com internet.'))}
  const hasDraft=()=>!!root.querySelector('[data-pl-editor][data-pl-dirty="true"],[data-pl-run][data-pl-dirty="true"]');
  const discardEditor=()=>!hasDraft()||confirm('Descartar os dados n\u00e3o salvos da etapa?');
  function apply(r,msg,opts){
    if(r.error){const error=root.querySelector('[data-pl-error]');if(error)error.textContent=r.error;else setStatus(r.error);return;}
    saving=true;
    return Promise.resolve(ctx.savePlan(projectId,r.plan,msg,opts)).finally(()=>{saving=false});
  }
  function openSummaryPlan(id){
    const src=byId.get(id), r=planFromMarkdown(extractPlan(src?.result),data.models);
    if(r.error){setStatus('O plano do resumo n\u00e3o p\u00f4de ser lido: '+r.error);return false}
    const m=applyScopePlan(plan,id,r.plan);
    if(m.error){setStatus(m.error);return false}
    proposal=m.plan;notices=m.notices;importInfo={file:src.title,fromSummary:true,stepId:id,dropped:m.dropped,warnings:r.warnings};editedProposal=false;return true;
  }
  if(pendingPlan&&!runId){
    openSummaryPlan(pendingPlan);
  }
  redraw();
  const focusEditor=()=>{root.querySelector('[data-pl-editor] [name=title]')?.focus();};

  /* ---------- dialogs: moving between phases and the kit ---------- */
  function openDialog(html,onReady){
    const dlg=document.createElement('dialog');dlg.className='pl-dialog';dlg.innerHTML=html;root.append(dlg);
    dlg.addEventListener('close',()=>dlg.remove());dlg.addEventListener('click',e=>{if(e.target.closest('[data-dlg=cancel]'))dlg.close()});
    dlg.showModal();onReady?.(dlg);return dlg;
  }
  function moveDialog(kind,id){
    const s=byId.get(id), mv=phaseMoveInfo(plan,id), info=kind==='prev'?mv.prev:mv.next, nm=x=>esc(byId.get(x)?.title||'');
    const body=kind==='prev'
      ?`<p>A etapa <strong>${esc(s.title)}</strong> vai para a <strong>fase ${mv.phase-1}</strong>.</p><p>Deixa de depender de: ${info.removed.map(nm).join('; ')||'nenhuma etapa'}.</p><p>Passa a depender de: ${info.added.map(nm).join('; ')||'nenhuma etapa'}.</p>`
      :`<p>A etapa <strong>${esc(s.title)}</strong> vai para a <strong>fase ${mv.phase+1}</strong>. As etapas que dependem dela descem junto.</p><label>Ela passa a depender de<select name="anchor">${info.options.map(o=>`<option value="${esc(o)}">${nm(o)}</option>`).join('')}</select></label>`;
    openDialog(`<h2>${kind==='prev'?'Fase anterior':'Fase seguinte'}</h2>${body}<div class="row"><button type="button" class="primary" data-dlg="ok">Mover</button><button type="button" data-dlg="cancel">Cancelar</button></div>`,dlg=>{
      dlg.querySelector('[data-dlg=ok]').addEventListener('click',()=>{
        const r=kind==='prev'?moveToPreviousPhase(plan,id):moveToNextPhase(plan,id,dlg.querySelector('[name=anchor]').value);
        dlg.close();if(r.error){setStatus(r.error);return}
        phaseOpen=schedule(r.plan.steps).phase[id];focusId=id;root.dataset.plPhaseOpen=phaseOpen;root.dataset.plFocusId=id;
        apply(r,`Etapa movida para a fase ${phaseOpen}.`);
      });
      dlg.querySelector('select,button').focus();
    });
  }
  function kitDialog(id){
    openDialog(kitDialogMarkup({esc,project,plan,step:byId.get(id),models:data.models}),dlg=>attachKit(dlg,{esc,say:setStatus,state:()=>({project,plan,step:byId.get(id),models:data.models}),close:()=>dlg.close(),rename:async renames=>{const r=renameFiles(plan,renames);if(r.error){setStatus(r.error);return}dlg.close();phaseOpen=sc.phase[id];focusId=id;await apply(r,`Lista de arquivos atualizada em ${r.changed} etapa(s).`)}}));
  }

  function recDialog(id,from='card'){
    withEvidence(()=>{
      const step=()=>byId.get(id);
      openDialog(recDialogMarkup({esc,rec:recFor(id),step:step(),models:data.models,from}),dlg=>{
        const catSel=()=>dlg.querySelector('[name=rec-cat]'),cxSel=()=>dlg.querySelector('[name=rec-cx]'),keep=dlg.querySelector('[data-pl-action=rec-keep]');
        const redrawBody=()=>{const cat=catSel().value,cx=cxSel().value;const st={...step(),complexity:cx};const rec=recommend({step:st,project,models:data.models,ev:cachedEvidence(),previous:prevOf(id),category:cat,experiences:data.experiences});
          const f=dlg.querySelector('#rec-body');f.innerHTML=recBody({esc,rec,step:st,models:data.models});dlg.dataset.cat=cat;dlg.dataset.cx=cx;
          keep.hidden=(cat===(step().taskCategory||''))&&(cx===(step().complexity||''))};
        dlg.addEventListener('change',e=>{if(e.target.name==='rec-cat'||e.target.name==='rec-cx'){const n=e.target.name;redrawBody();dlg.querySelector(`[name=${n}]`).focus()}});
        dlg.addEventListener('click',e=>{
          const b=e.target.closest('[data-pl-action]');if(!b)return;e.stopPropagation();
          const a=b.dataset.plAction;
          if(a==='rec-back'){dlg.close();planRecDialog();return}
          if(a==='use-ai'){
            dlg.close();
            if(from==='run'||runId===id){const f=root.querySelector('[data-pl-run] [name=modelId]');if(f){f.value=b.dataset.access;f.dispatchEvent(new Event('change',{bubbles:true}));fillRunRec();setStatus('IA escolhida nesta tela. Use Salvar para guardar.');return}}
            phaseOpen=sc.phase[id];focusId=id;apply(updateStep(plan,id,{modelId:b.dataset.access,aiOther:''}),'IA escolhida para a etapa.');return}
          if(a==='rec-keep'){dlg.close();phaseOpen=sc.phase[id];focusId=id;apply(updateStep(plan,id,{taskCategory:dlg.dataset.cat??step().taskCategory??'',complexity:dlg.dataset.cx??step().complexity??''}),'Escolhas guardadas na etapa.');return}
          if(a==='rec-auto'){dlg.close();phaseOpen=sc.phase[id];focusId=id;apply(updateStep(plan,id,{taskCategory:'',complexity:''}),'Tipo de trabalho e dificuldade autom\u00e1ticos.');return}
        });
      });
    });
  }
  function planRecDialog(){
    withEvidence(ev=>{
      const rows=recommendPlan({plan,project,models:data.models,ev,order:sc.order,experiences:data.experiences});
      openDialog(planRecMarkup({esc,rows,models:data.models,warnings:scarceUse(rows)}),dlg=>dlg.addEventListener('click',e=>{
        if(e.target.closest('[data-pl-action=rec-apply-all]')){const t=bulkTargets(rows,data.models);if(!t.length)return;
          if(!confirm(`Usar a IA sugerida em ${t.length} etapa(s)?\n\n${t.map(x=>`${x.title}: ${x.access.label}${x.replacing?' (troca a IA sem cota)':''}`).join('\n')}`))return;
          let p2=plan;for(const x of t){const r=updateStep(p2,x.id,{modelId:x.access.id,aiOther:''});if(r.error){setStatus(r.error);return}p2=r.plan}
          dlg.close();apply({plan:p2},`IA sugerida aplicada em ${t.length} etapa(s).`);return}
        const b=e.target.closest('[data-pl-action=rec-open]');if(!b)return;dlg.close();phaseOpen=sc.phase[b.dataset.id];focusId=b.dataset.id;redraw();recDialog(b.dataset.id,'plan')}));
    });
  }

  /* ---------- events ---------- */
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
    const data2=new FormData(f), patch=Object.fromEntries(data2);patch.deps=data2.getAll('deps');patch.anchor=data2.get('anchor')?'sim':'';
    const current=byId.get(editor);if(current&&!planCategories.includes(current.category))patch.category='general';
    apply(current?updateStep(plan,current.id,patch):addStep(plan,patch),'Etapa salva.');
  });
  attachRun(root,{esc,say:setStatus,state:()=>({project,plan,models:data.models}),save:(id,patch,msg,opts={})=>{runId=null;root.dataset.plRunId='';
    const before=byId.get(id), isPlan=before?.planStep==='sim', now=isPlan?extractPlan(patch.result):'';
    // v1.3: a scope or review step always opens its plan after saving, until that plan is applied.
    if(now&&textHash(now)!==before.planApplied)root.dataset.plPendingPlan=id;
    if(isPlan&&String(patch.result||'').trim()&&!now)msg='Etapa salva. O resumo n\u00e3o traz a se\u00e7\u00e3o PLANO DO PROJETO com etapas: pe\u00e7a o fechamento de novo.';
    return Promise.resolve(apply(updateStep(plan,id,patch),msg)).finally(()=>{if(root.isConnected)delete root.dataset.plPendingPlan;});}});
  root.addEventListener('toggle',e=>{if(e.target.matches('[data-pl-compare-phase]'))refreshComparisonToggle(e.target.closest('[data-pl-column]'));},true);
  root.addEventListener('change',async e=>{
    const t=e.target;if(saving)return;
    if(t.name==='modelId'&&t.closest('[data-pl-run]')){fillRunRec();return}
    if(t.id==='pl-import-file'){
      const file=t.files[0];t.value='';if(!file)return;
      if(!discardEditor())return;
      const msg=root.querySelector('#pl-import-msg');
      if(file.size>2*1024*1024){msg.textContent='O arquivo passa de 2 MB.';return}
      let text;try{text=await file.text()}catch{msg.textContent='N\u00e3o consegui ler o arquivo.';return}
      const r=planFromMarkdown(text,data.models);
      if(r.error){msg.textContent=r.error;setStatus(r.error);return}
      const m=base?.steps?.length?mergeProgress(plan,r.plan,{preferProposalData:true}):{plan:r.plan,notices:new Map()};
      proposal=m.plan;notices=m.notices;importInfo={file:file.name,warnings:r.warnings};editedProposal=false;editor=null;runId=null;redraw();
      root.querySelector('[data-pl-compare-phase] summary')?.focus();return;
    }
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
    apply(updateStep(plan,id,{state:t.value, category:planCategories.includes(current.category)?current.category:'general'}),'Situa\u00e7\u00e3o atualizada.');
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('[data-pl-action]');if(!b||saving)return;
    const {plAction:a,id}=b.dataset;
    if(b.getAttribute('aria-disabled')==='true'){setStatus(b.title);return}
    if(a==='back'){ctx.back();return;}
    if(!project)return;
    if(a==='export'){download('plano-'+slug(project.name)+'.md',new TextEncoder().encode(planMarkdown(project,plan,data.models)),'text/markdown');setStatus('Plano exportado.');return;}
    if(a==='import'){root.querySelector('#pl-import-file')?.click();return;}
    if(a==='open-phase'){const ph=sc.phase[id];if(phaseOpen===ph&&focusId===id){phaseOpen=null;focusId=null}else{phaseOpen=ph;focusId=id}redraw();if(phaseOpen){const r=root.querySelector('#phase-row');r?.scrollIntoView({block:'nearest'});root.querySelector(`[data-step="${CSS.escape(focusId)}"] select`)?.focus({preventScroll:true})}return;}
    if(a==='close-phase'){phaseOpen=null;focusId=null;redraw();return;}
    if(a==='phase-prev'||a==='phase-next'){moveDialog(a==='phase-prev'?'prev':'next',id);return;}
    if(a==='kit'){kitDialog(id);return;}
    if(a==='rec'){recDialog(id);return;}
    if(a==='rec-run'){recDialog(runId,'run');return;}
    if(a==='run-use-ai'){const f=root.querySelector('[data-pl-run] [name=modelId]');if(f){f.value=b.dataset.access;f.dispatchEvent(new Event('change',{bubbles:true}));fillRunRec()}return;}
    if(a==='rec-plan'){planRecDialog();return;}
    if(a==='compare-toggle'){
      const column=b.closest('[data-pl-column]'), phases=comparisonPhases(column), open=!phases.every(p=>p.open);
      for(const phase of phases)phase.open=open;
      refreshComparisonToggle(column);return;
    }
    if(a==='copy-note'&&proposal){
      const row=b.closest('[data-pl-proposed]'),source=byId.get(row.querySelector('[data-pl-note-source]').value);
      const next=proposal.steps.find(x=>x.id===id),note=source?.notes?.trim();if(!next||!note)return;
      if((next.notes||'').split(/\n\s*\n/).map(normalize).includes(normalize(note))||normalize(next.notes)===normalize(note)){setStatus('Essa anota\u00e7\u00e3o j\u00e1 est\u00e1 na etapa proposta.');return;}
      const text=[next.notes?.trim(),note].filter(Boolean).join('\n\n');
      if(text.length>2000){setStatus('A anota\u00e7\u00e3o n\u00e3o cabe no limite de 2.000 caracteres. Copie apenas o trecho necess\u00e1rio.');return;}
      next.notes=text;row.querySelector('[data-pl-value=notes]').value=text;markProposalEdited();setStatus('Anota\u00e7\u00e3o adicionada \u00e0 proposta, sem alterar o plano salvo.');return;
    }
    if(a==='drop-kept'&&proposal){
      const s=proposal.steps.find(x=>x.id===id);if(!s)return;
      if(!confirm(`Remover \u201c${s.title}\u201d da proposta?\n\nOs dados dela (${describeProgress(s)}) ser\u00e3o perdidos se voc\u00ea substituir o plano.`))return;
      proposal={...proposal,steps:proposal.steps.filter(x=>x.id!==id).map(x=>({...x,deps:x.deps.filter(d=>d!==id)}))};notices.delete(id);editedProposal=true;redraw();root.querySelector('[data-pl-preview]').dataset.plDirty='true';return;
    }
    if(!discardEditor())return;
    if(a==='run'){proposal=null;editor=null;runId=id;redraw();window.scrollTo(0,0);root.querySelector('[data-pl-run] select')?.focus({preventScroll:true});return;}
    if(a==='run-close'){runId=null;redraw();return;}
    if(a==='edit'){proposal=null;runId=null;editor=id;redraw();window.scrollTo(0,0);focusEditor();return;}
    if(a==='cancel-edit'){editor=null;redraw();return;}
    if(a==='review'){
      const r=addReview(plan);
      if(r.error){setStatus(r.error);return}
      editor=null;proposal=null;runId=r.id;
      if(r.existing){redraw();window.scrollTo(0,0);setStatus('A etapa de escopo ainda n\u00e3o tem resumo: ela \u00e9 a reavalia\u00e7\u00e3o em aberto.');return}
      const pend=plan.steps.filter(x=>x.state==='Pendente'&&!String(x.result||'').trim()).length;
      if(plan.steps.length&&!confirm(`Criar uma etapa de reavalia\u00e7\u00e3o agora?\n\nEla entra depois do que j\u00e1 foi feito e antes das ${pend} etapa(s) n\u00e3o iniciada(s). No fechamento, a IA devolve as etapas que faltam e voc\u00ea confere antes de aplicar.`)){runId=null;return}
      root.dataset.plRunId=r.id;
      return apply(r,'Etapa de reavalia\u00e7\u00e3o criada.');
    }
    if(a==='open-summary-plan'){if(openSummaryPlan(id)){editor=null;runId=null;redraw();window.scrollTo(0,0)}return;}
    if(a==='cancel-proposal'){if(editedProposal&&!confirm('Descartar as edi\u00e7\u00f5es desta proposta? O plano salvo ser\u00e1 mantido.'))return;proposal=null;notices=new Map();importInfo=null;editedProposal=false;redraw();return;}
    if(a==='apply'&&proposal){
      const candidate={...proposal,updatedAt:new Date().toISOString(),steps:proposal.steps.map(s=>({...s,title:s.title.trim()}))};
      if(!validPlan(candidate)){updateComparison();return;}
      const loss=base?progressLoss(plan,candidate):{removed:[],changed:[]};
      const lines=[loss.removed.length&&`Etapas preenchidas que ser\u00e3o perdidas: ${loss.removed.join('; ')}.`,loss.changed.length&&`Etapas preenchidas cujos dados mudam: ${loss.changed.join('; ')}.`].filter(Boolean);
      if(importInfo?.fromSummary){const src=candidate.steps.find(x=>x.id===importInfo.stepId);if(src)src.planApplied=textHash(extractPlan(src.result));}
      if(base&&!confirm((importInfo?.fromSummary?'Aplicar este plano ao projeto?':'Substituir o plano salvo pela proposta editada?')+(lines.length?`\n\n${lines.join('\n')}\nUma c\u00f3pia do estado atual fica guardada em Configura\u00e7\u00f5es > C\u00f3pias autom\u00e1ticas.`:'')))return;
      return apply({plan:candidate},'Proposta aplicada ao projeto.',{snapshot:!!base});
    }
    if(a==='delete'){
      const s=byId.get(id);
      if(!confirm(hasProgress(s)&&s.state!=='Pendente'||String(s.result||'').trim()?`Excluir esta etapa? O resumo, os arquivos e a IA registrados nela ser\u00e3o perdidos. Suas depend\u00eancias ser\u00e3o herdadas pelas etapas que dependiam dela.`:'Excluir esta etapa? Suas depend\u00eancias ser\u00e3o herdadas pelas etapas que dependiam dela.'))return;
      if(focusId===id){focusId=null}
      return apply(removeStep(plan,id),'Etapa exclu\u00edda.',{snapshot:hasProgress(s)});
    }
  });
}
