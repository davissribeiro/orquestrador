import assert from 'node:assert/strict';
import {buildWorkPlan,emptyWorkPlan,addStep,updateStep,schedule,validPlan,moveStep} from '../js/planner.js';
const r=buildWorkPlan('Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish e mostrar os resultados.');
assert(r.ok&&validPlan(r.plan));
const [scope,pgn,stockfish,results,check]=r.plan.steps;
assert.match(pgn.title,/PGN/);assert.match(stockfish.title,/Stockfish/);assert.match(results.title,/interface/);
assert.deepEqual([pgn.deps,stockfish.deps,results.deps,check.deps],[[scope.id],[pgn.id],[stockfish.id],[results.id]]);
assert(r.plan.steps.every(s=>s.description&&s.inputs&&s.deliverable&&!s.modelId));
assert.equal(r.plan.snapshot,null);
assert.match(updateStep(r.plan,pgn.id,{deps:[results.id]}).error,/circular/);
let a=addStep(emptyWorkPlan(),{title:'A'}),b=addStep(a.plan,{title:'B'});
assert.deepEqual(schedule(b.plan.steps).phases,[[a.id,b.id]]);
assert.deepEqual(moveStep(b.plan,b.id,'up').plan.steps.map(s=>s.id),[b.id,a.id]);
const legacy=structuredClone(r.plan);for(const s of legacy.steps){delete s.inputs;delete s.deliverable;}
legacy.steps[0].modelId='legacy-id';assert(validPlan(legacy));
assert.equal(updateStep(legacy,scope.id,{inputs:'Documento A'}).plan.steps[0].modelId,'legacy-id');
assert(validPlan(buildWorkPlan('Desenvolver um app Android para editar vídeos e gerar figurinhas para WhatsApp.').plan));
assert.equal(buildWorkPlan('Preciso melhorar meu projeto.').ok,false);
console.log('OK: PGN, Stockfish, interface, fases, ciclos, plano genérico, legado e escopo insuficiente');
