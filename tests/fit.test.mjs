import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommend,detectComplexity,chooseFit,toleranceFor,scaleOfCell,COMPLEXITY,TOLERANCE,candidatesOf} from '../js/recommend.js';
import {emptyWorkPlan,addStep,updateStep,validPlan} from '../js/planner.js';
const real=JSON.parse(readFileSync(new URL('../data/evidence.json',import.meta.url),'utf8'));
const mk=(id,name,state='Dispon\u00edvel')=>({id,name,platform:'P',plan:'x',availability:state,tools:''});
const cat='Programa\u00e7\u00e3o e engenharia de software';
const B=id=>({id,name:id.toUpperCase(),sourceId:'x',version:'1.0',unit:'pontos'});
const M=(variant,benchmarkId,score,reasoning='high')=>({variant,benchmarkId,score,unit:'pontos',reasoning,date:'2026-12',sourceUrl:'https://x',independence:'Terceiro independente'});
const caps=(price)=>Object.entries(price).map(([variant,p])=>({variant,...(p===null?{}:{outputPriceUsd:p})}));
const EV=(ms,price,ids=['b1','b2'])=>({sources:[{id:'x',name:'X',comparability:''}],capabilities:caps(price),benchmarks:ids.map(B),taskTypes:[{category:cat,benchmarkIds:ids}],measurements:ms});
const st=(o={})=>({id:'s',title:'T',description:'',category:'backend',deps:[],...o});
const three=[mk('1','Forte'),mk('2','Medio'),mk('3','Barato')];
const price={Forte:20,Medio:10,Barato:5};
// ---- 1. a light step takes the cheapest AI that is close enough; a hard one takes the strongest
let ev=EV([M('Forte','b1',90),M('Medio','b1',86),M('Barato','b1',82),M('Forte','b2',80),M('Medio','b2',77),M('Barato','b2',73)],price);
let r=recommend({step:st({complexity:'simple'}),models:three,ev});
assert.equal(r.leader.variant,'Barato');assert.equal(r.strongest.variant,'Forte');assert.equal(r.leaderIsFit,true);assert.match(r.headline,/^Sugest\u00e3o: Barato, suficiente para uma etapa simples/);assert.match(r.headline,/custa cerca de 4,0x mais/);assert.match(r.headline,/guarde a cota/);
r=recommend({step:st({complexity:'medium'}),models:three,ev});assert.equal(r.leader.variant,'Medio','intermedi\u00e1ria: o mais barato que chega a 6 pontos');assert(!r.alternatives.some(a=>a.variant==='Medio'||a.variant==='Forte'),'a sugerida e a mais forte n\u00e3o se repetem nas alternativas');
r=recommend({step:st({complexity:'complex'}),models:three,ev});assert.equal(r.leader.variant,'Forte');assert.equal(r.leaderIsFit,undefined);assert.match(r.headline,/Nenhuma outra IA chega perto/);
// ---- 2. the strongest is always shown, even when it is not the suggestion
r=recommend({step:st({complexity:'simple'}),models:three,ev});assert.equal(r.strongest.variant,'Forte');assert(r.notes.some(n=>/at\u00e9 12 pontos da mais forte/.test(n)));assert(r.notes.some(n=>/pre\u00e7o de sa\u00edda por milh\u00e3o de tokens/.test(n)));
// ---- 3. "enough" needs to be true in 2 of every 3 results; one bad result is tolerated, two are not
ev=EV([M('Forte','b1',90),M('Barato','b1',85),M('Forte','b2',90),M('Barato','b2',85),M('Forte','b3',90),M('Barato','b3',60)],{Forte:20,Barato:5},['b1','b2','b3']);
r=recommend({step:st({complexity:'simple'}),models:[mk('1','Forte'),mk('3','Barato')],ev});assert.equal(r.leader.variant,'Barato','2 de 3 resultados dentro de 12 pontos');
ev=EV([M('Forte','b1',90),M('Barato','b1',85),M('Forte','b2',90),M('Barato','b2',60),M('Forte','b3',90),M('Barato','b3',60)],{Forte:20,Barato:5},['b1','b2','b3']);
r=recommend({step:st({complexity:'simple'}),models:[mk('1','Forte'),mk('3','Barato')],ev});assert.equal(r.leader.variant,'Forte','1 de 3 n\u00e3o basta');
// ---- 4. an AI that was measured in too few results cannot be called enough
ev=EV([M('Forte','b1',90),M('Barato','b1',89),M('Forte','b2',90),M('Forte','b3',90),M('Medio','b2',90),M('Medio','b3',89)],{Forte:20,Barato:5,Medio:10},['b1','b2','b3']);
r=recommend({step:st({complexity:'simple'}),models:three,ev});assert.notEqual(r.leader.variant,'Barato','medido em 1 de 3: pouco');
// ---- 5. Elo-like scales use their own margin
ev=EV([M('Forte','b1',1900),M('Medio','b1',1850),M('Barato','b1',1790),M('Forte','b2',1700),M('Medio','b2',1660),M('Barato','b2',1590)],price);
r=recommend({step:st({complexity:'simple'}),models:three,ev});assert.equal(r.leader.variant,'Barato','a 120 de Elo');assert(r.notes.some(n=>/120 pontos de Elo/.test(n)));
r=recommend({step:st({complexity:'medium'}),models:three,ev});assert.equal(r.leader.variant,'Medio','a 60 de Elo');
r=recommend({step:st({complexity:'complex'}),models:three,ev});assert.equal(r.leader.variant,'Forte');
assert.equal(scaleOfCell({ranked:[{score:1900},{score:1500}]}),'rating');assert.equal(scaleOfCell({ranked:[{score:90},{score:50}]}),'points');
assert.deepEqual(toleranceFor([{ranked:[{score:90}]},{ranked:[{score:1900}]}],'simple'),{points:12,rating:120});
// ---- 6. quota: scarce quota is left for what needs it; a hard step ignores it
const low=[mk('1','Forte'),mk('2','Medio','Cota baixa'),mk('3','Barato')];
ev=EV([M('Forte','b1',90),M('Medio','b1',89),M('Barato','b1',88),M('Forte','b2',80),M('Medio','b2',79),M('Barato','b2',78)],{Forte:20,Medio:3,Barato:5});
r=recommend({step:st({complexity:'simple'}),models:low,ev});assert.equal(r.leader.variant,'Barato','o mais barato tem cota baixa; usei o seguinte');assert(r.notes.some(n=>/cota baixa/.test(n)));
const unknown=[mk('1','Forte'),mk('2','Medio','Desconhecida'),mk('3','Barato')];r=recommend({step:st({complexity:'simple'}),models:unknown,ev});assert.equal(r.leader.variant,'Barato','cota desconhecida fica depois de dispon\u00edvel');
r=recommend({step:st({complexity:'complex'}),models:low,ev});assert.notEqual(r.status,'sem-evidencia');
// ---- 7. unknown price: used only when no AI with a known price is enough, and said so
ev=EV([M('Forte','b1',90),M('Barato','b1',89),M('Forte','b2',90),M('Barato','b2',89)],{Forte:20,Barato:null});
r=recommend({step:st({complexity:'simple'}),models:[mk('1','Forte'),mk('3','Barato')],ev});assert.equal(r.leader.variant,'Forte','pre\u00e7o conhecido vence pre\u00e7o desconhecido');assert(r.notes.some(n=>/Sem pre\u00e7o no cat\u00e1logo.*Barato/.test(n)));
ev=EV([M('Forte','b1',90),M('Barato','b1',60),M('Forte','b2',90),M('Barato','b2',60),M('Sem','b1',89),M('Sem','b2',89)],{Forte:20,Barato:5,Sem:null});
r=recommend({step:st({complexity:'simple'}),models:[mk('1','Forte'),mk('2','Sem')],ev});assert.equal(r.leader.variant,'Forte');
// ---- 8. tie on price falls back to the closest to the strongest
ev=EV([M('Forte','b1',90),M('Medio','b1',80),M('Barato','b1',85),M('Forte','b2',90),M('Medio','b2',80),M('Barato','b2',85)],{Forte:20,Medio:5,Barato:5});
r=recommend({step:st({complexity:'simple'}),models:three,ev});assert.equal(r.leader.variant,'Barato','mesmo pre\u00e7o: o mais perto da mais forte');
// ---- 9. divergent evidence and a single AI are never turned into a "fit"
ev=EV([M('Forte','b1',90),M('Medio','b1',80),M('Forte','b2',50),M('Medio','b2',60)],price);
r=recommend({step:st({complexity:'simple'}),models:[mk('1','Forte'),mk('2','Medio')],ev});assert.equal(r.status,'divergente');assert.equal(r.fit,undefined,'diverg\u00eancia n\u00e3o vira "suficiente"');assert.equal(r.decidedBy,'desempate','v1.2.2: sempre h\u00e1 uma sugest\u00e3o, com o motivo');assert(r.leader);
r=recommend({step:st(),models:[mk('1','Forte')],ev});assert.equal(r.status,'unica-opcao');assert.equal(r.fit,undefined);
// ---- 10. complexity reading
const lv=o=>detectComplexity(st(o)).level;
assert.equal(lv({title:'Documentar e preparar a entrega'}),'simple');assert.equal(lv({title:'Preparar o projeto e o ambiente de desenvolvimento'}),'simple');assert.equal(lv({title:'Definir arquitetura e plano t\u00e9cnico'}),'complex');
assert.equal(lv({title:'Implementar a funcionalidade principal'}),'complex');assert.equal(lv({title:'Testar, depurar e validar em ambiente real'}),'complex');assert.equal(lv({title:'Integrar os m\u00f3dulos e validar o fluxo completo'}),'complex');
assert.equal(lv({title:'Projetar interface e fluxo de uso'}),'medium');assert.equal(lv({title:'Implementar telas e navega\u00e7\u00e3o do aplicativo'}),'medium');assert.equal(lv({title:'Definir escopo, requisitos e crit\u00e9rios de aceite'}),'medium');
assert.equal(lv({title:'Revisar a reda\u00e7\u00e3o e documentar'}),'simple');assert.equal(lv({title:'Projetar interface',description:'Definir telas e fluxo',deliverable:'Esbo\u00e7o para revis\u00e3o e documenta\u00e7\u00e3o'}),'medium','a entrega n\u00e3o define a dificuldade');assert.equal(lv({title:'Documentar a arquitetura'}),'complex','palavra dif\u00edcil vence a leve');
assert.equal(detectComplexity(st({title:'Documentar',complexity:'complex'})).level,'complex');assert.equal(detectComplexity(st({title:'Documentar',complexity:'complex'})).chosen,true);assert.match(detectComplexity(st({title:'Documentar'})).why,/palavras que indicam trabalho leve/);
assert.equal(detectComplexity(st({title:'x',complexity:'invalida'})).level,'medium');assert.equal(detectComplexity(null).level,'medium');assert(Object.keys(COMPLEXITY).length===3&&TOLERANCE.points.simple>TOLERANCE.points.medium&&TOLERANCE.points.medium>TOLERANCE.points.complex);
// ---- 11. the choice is stored on the step and a plan with it stays valid
let p=emptyWorkPlan();const a=addStep(p,{title:'A'});p=updateStep(a.plan,a.id,{complexity:'simple',taskCategory:cat}).plan;assert.equal(p.steps[0].complexity,'simple');assert(validPlan(p));
assert.equal(updateStep(p,a.id,{complexity:'qualquer'}).plan.steps[0].complexity,'','valor inv\u00e1lido vira autom\u00e1tico');assert(!validPlan({...p,steps:p.steps.map(s=>({...s,complexity:5}))}));
// ---- 12. real data: prices exist for the usual models and the rule is stable for every kind of step
const price2=new Map(real.capabilities.filter(c=>c.outputPriceUsd!==undefined).map(c=>[c.variant,c.outputPriceUsd]));
for(const [v,x] of [['Gemini Helium',7.5],['Claude Opus 5.5',20],['Claude Sonnet 5.5',10],['Claude Haiku 5.5',0.5],['GPT-6.3 Astra',40],['Muse Ember 1.1',0.35]])assert.equal(price2.get(v),x,v);
assert(!price2.has('Gemini Titanium')&&!price2.has('Amazon Ergo'),'sem pre\u00e7o claro: sem campo');
const mine=[mk('1','Claude Opus 5.5'),mk('2','Claude Sonnet 5.5'),mk('3','Gemini Helium'),mk('4','GPT-6.3 Astra')];
for(const t of ['Documentar e preparar a entrega','Projetar interface e fluxo de uso','Implementar a funcionalidade principal','Definir arquitetura e plano t\u00e9cnico','Testar, depurar e validar em ambiente real']){
  const r=recommend({step:st({title:t}),models:mine,ev:real});assert(r.headline);
  if(r.leaderIsFit){assert.notEqual(r.leader.key,r.strongest.key);assert(r.leader.price===null||r.strongest.price===null||r.leader.price<=r.strongest.price,'a sugest\u00e3o n\u00e3o \u00e9 mais cara que a mais forte');assert.notEqual(r.complexity.level,'complex','etapa complexa n\u00e3o troca de IA');}
}
const ui=recommend({step:st({title:'Projetar interface e fluxo de uso',category:'design'}),models:mine,ev:real});assert.equal(ui.strongest?.variant||ui.leader.variant,'GPT-6.3 Astra');
// v1.2: Helium was "enough" only against Sonnet, in cells where Astra was absent. Head to head with Astra it is not.
assert.notEqual(ui.leader.variant,'Gemini Helium','sem confronto direto suficiente com a mais forte, o Helium n\u00e3o basta');
const hel=ui.fit?.rows.find(r=>r.variant==='Gemini Helium');assert(!hel||!hel.enough);
const hard=recommend({step:st({title:'Implementar a funcionalidade principal',category:'backend'}),models:mine,ev:real});assert.equal(hard.complexity.level,'complex');
console.log('OK: pot\u00eancia \u00d7 necessidade \u00d7 cota: dificuldade, margem por escala, custo, cota baixa, pre\u00e7o desconhecido, empate, diverg\u00eancia e dados reais');
