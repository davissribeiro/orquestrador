import assert from 'node:assert/strict';
import {buildWorkPlan,updateStep,validPlan,addStep,emptyWorkPlan,schedule,phaseMoveInfo,moveToPreviousPhase,moveToNextPhase,phaseState,hasProgress} from '../js/planner.js';
import {mergeProgress,progressLoss,normTitle} from '../js/plan-merge.js';
const mk=(titles,deps={})=>{let p=emptyWorkPlan();const ids={};for(const t of titles){const r=addStep(p,{title:t});p=r.plan;ids[t]=r.id}for(const [t,d] of Object.entries(deps))p=updateStep(p,ids[t],{deps:d.map(x=>ids[x])}).plan;return {p,ids}};
// ---- phase state: Bloqueada wins, all done = Concluida, all pending = Pendente, any mix = Em andamento
const st=(...a)=>a.map(state=>({state}));
assert.equal(phaseState(st('Conclu\u00edda','Em andamento')),'Em andamento');
assert.equal(phaseState(st('Conclu\u00edda','Pendente')),'Em andamento');
assert.equal(phaseState(st('Conclu\u00edda','Conclu\u00edda')),'Conclu\u00edda');
assert.equal(phaseState(st('Pendente','Pendente')),'Pendente');
assert.equal(phaseState(st('Bloqueada','Conclu\u00edda')),'Bloqueada');
assert.equal(phaseState(st('Em andamento')),'Em andamento');
// ---- progress detection
assert(!hasProgress({state:'Pendente',result:'',outputFiles:'',inputFiles:'',modelId:'',aiOther:''}));
for(const patch of [{result:'x'},{outputFiles:'a.txt'},{modelId:'m'},{aiOther:'Gemini'},{state:'Em andamento'},{state:'Conclu\u00edda'},{state:'Bloqueada'},{promptCustom:'p'},{inputFiles:'b'}])assert(hasProgress({state:'Pendente',...patch}),JSON.stringify(patch));
// ---- phase moves: A(1) -> B(2) -> C(3), plus D(2) depending on A
let {p,ids}=mk(['A','B','C','D'],{B:['A'],C:['B'],D:['A']});
let sc=schedule(p.steps);assert.deepEqual([sc.phase[ids.A],sc.phase[ids.B],sc.phase[ids.C],sc.phase[ids.D]],[1,2,3,2]);
let info=phaseMoveInfo(p,ids.A);assert(!info.prev.ok&&/primeira fase/.test(info.prev.reason));assert(!info.next.ok&&/outra etapa/.test(info.next.reason),'A est\u00e1 sozinha na fase 1');
info=phaseMoveInfo(p,ids.B);assert(info.prev.ok&&info.prev.deps.length===0&&info.prev.removed[0]===ids.A);assert(info.next.ok&&info.next.options.join()===ids.D);
// previous phase: C leaves B and inherits B's dependency (A)
let r=moveToPreviousPhase(p,ids.C);assert(!r.error);let c=r.plan.steps.find(s=>s.id===ids.C);assert.deepEqual(c.deps,[ids.A]);assert.equal(schedule(r.plan.steps).phase[ids.C],2);assert(validPlan(r.plan));
// previous phase from phase 2 to 1 drops the dependency
r=moveToPreviousPhase(p,ids.B);assert.deepEqual(r.plan.steps.find(s=>s.id===ids.B).deps,[]);assert.equal(schedule(r.plan.steps).phase[ids.B],1);
// next phase: B depends on its sibling D
r=moveToNextPhase(p,ids.B,ids.D);assert(!r.error);assert.deepEqual(r.plan.steps.find(s=>s.id===ids.B).deps.sort(),[ids.A,ids.D].sort());assert.equal(schedule(r.plan.steps).phase[ids.B],3);assert.equal(schedule(r.plan.steps).phase[ids.C],4,'quem dependia de B desce junto');
assert(moveToNextPhase(p,ids.B,ids.C).error&&/Escolha uma etapa desta fase/.test(moveToNextPhase(p,ids.B,ids.C).error),'\u00e2ncora de outra fase \u00e9 recusada');
assert(moveToPreviousPhase(p,ids.A).error&&moveToNextPhase(p,ids.A,ids.B).error);
// data of the step survives the move
let q=updateStep(p,ids.C,{result:'RES',outputFiles:'c.txt',modelId:'m1',state:'Conclu\u00edda'}).plan;q=moveToPreviousPhase(q,ids.C).plan;const cc=q.steps.find(s=>s.id===ids.C);assert(cc.result==='RES'&&cc.outputFiles==='c.txt'&&cc.modelId==='m1'&&cc.state==='Conclu\u00edda','mover n\u00e3o apaga dados');
// a diamond: moving the join step back inherits both parents
({p,ids}=mk(['A','B','C','J'],{B:['A'],C:['A'],J:['B','C']}));info=phaseMoveInfo(p,ids.J);assert.deepEqual(info.prev.deps,[ids.A]);
// a broken plan reports a reason instead of crashing
const broken={...p,steps:p.steps.map(s=>s.id===ids.B?{...s,deps:[ids.J]}:s)};assert(!phaseMoveInfo(broken,ids.A).prev.ok);
// ---- merge: a filled step survives a replan
const cur=buildWorkPlan('Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish e mostrar os resultados.').plan;
const fill=cur.steps.find(s=>/PGN/.test(s.title));let filled=updateStep(cur,fill.id,{result:'3 partidas lidas',outputFiles:'partidas.json',state:'Conclu\u00edda',modelId:'m1'}).plan;
const fresh=buildWorkPlan('Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish e mostrar os resultados.').plan;
let m=mergeProgress(filled,fresh);let kept=m.plan.steps.find(s=>s.id===fill.id);
assert(kept&&kept.result==='3 partidas lidas'&&kept.outputFiles==='partidas.json'&&kept.state==='Conclu\u00edda'&&kept.modelId==='m1','dados mantidos');
assert.equal(m.plan.steps.length,fresh.steps.length,'substitui o gerado igual, n\u00e3o duplica');assert(m.notices.get(fill.id).kind==='kept'&&/preenchida/.test(m.notices.get(fill.id).text)&&m.keptIds.has(fill.id));
assert(validPlan(m.plan)&&schedule(m.plan.steps).ok);
const stockM=m.plan.steps.find(s=>/Stockfish/.test(s.title));assert(stockM.deps.includes(fill.id),'a etapa seguinte aponta para a etapa mantida, n\u00e3o para a gerada');assert(!stockM.deps.some(d=>!m.plan.steps.some(s=>s.id===d)));
// a filled step that the proposal does not have is added, with a notice
const other=buildWorkPlan('Preciso consolidar uma planilha e devolver um arquivo xlsx com os totais.');const otherPlan=other.ok?other.plan:fresh;
let extra=updateStep(filled,fill.id,{title:'Etapa que n\u00e3o existe na proposta'}).plan;m=mergeProgress(extra,otherPlan);const ex=m.plan.steps.find(s=>s.id===fill.id);
assert(ex&&ex.result==='3 partidas lidas'&&m.notices.get(fill.id).extra,'etapa extra mantida');assert(validPlan(m.plan));assert.equal(m.plan.steps.length,otherPlan.steps.length+1);
// nothing filled -> proposal untouched
const pend=buildWorkPlan('Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish e mostrar os resultados.').plan;m=mergeProgress(pend,fresh);assert.equal(m.notices.size,0);assert.equal(m.plan.steps.length,fresh.steps.length);
// titles compare without accents and case
assert.equal(normTitle('  Importar   e Interpretar o PGN '),'importar e interpretar o pgn');assert.equal(normTitle('Execu\u00e7\u00e3o  FINAL'),'execucao final');
// import with data of its own: the file wins and says so
const imp=structuredClone(fresh);const impPgn=imp.steps.find(s=>/PGN/.test(s.title));impPgn.result='RESUMO DO ARQUIVO';m=mergeProgress(filled,imp,{preferProposalData:true});
const rep=m.plan.steps.find(s=>s.id===fill.id);assert.equal(rep.result,'RESUMO DO ARQUIVO');assert.equal(m.notices.get(fill.id).kind,'replaced');assert(!m.keptIds.has(fill.id));
// ---- loss accounting used by the confirmation
assert.deepEqual(progressLoss(filled,m.plan),{removed:[],changed:[fill.title]});
const without={...fresh};assert.deepEqual(progressLoss(filled,without),{removed:[fill.title],changed:[]});
const keptOnly=mergeProgress(filled,fresh).plan;assert.deepEqual(progressLoss(filled,keptOnly),{removed:[],changed:[]});
console.log('OK: fases, mover entre fases, situa\u00e7\u00e3o da fase, etapas preenchidas na replaneja\u00e7\u00e3o e c\u00e1lculo de perdas');
