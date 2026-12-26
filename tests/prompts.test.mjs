import assert from 'node:assert/strict';
import {buildWorkPlan,updateStep,validPlan,addStep,emptyWorkPlan} from '../js/planner.js';
import {buildStepPrompt,stepInputFiles,missingResults,promptWarnings,accessLabel,splitNames,sameFile,MAX_RESULT} from '../js/prompts.js';
import {planMarkdown} from '../js/plan-md.js';
const project={name:'Xadrez PGN',originalRequest:'Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish.',objective:'Analisar partidas',deliverable:'P\u00e1gina com resultados',constraints:'Sem enviar dados a servidores',description:'Contexto extra'};
const models=[{id:'m1',name:'Claude Opus 5.5',platform:'Microsoft Copilot',plan:'Pro',accessLabel:'Trabalho',tools:'Leitura de arquivos',constraints:'Cota baixa'}];
let plan=buildWorkPlan('Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish e mostrar os resultados.').plan;
const [scope,pgn,stock,results,check]=plan.steps;
// 1. the prompt of a step carries project context, the step's own fields and nothing about ranking
let t=buildStepPrompt(project,plan,stock.id,models);
assert.match(t,/^# Etapa 3 de 5: Analisar as partidas com Stockfish/);
for(const x of ['Projeto: Xadrez PGN','Pedido original: Criar um aplicativo','Objetivo do projeto: Analisar partidas','Entrega esperada do projeto: P\u00e1gina com resultados','Restri\u00e7\u00f5es: Sem enviar dados','O que fazer nesta etapa','Entradas','O que deve ser entregue','Como trabalhar'])assert(t.includes(x),x);
assert.doesNotMatch(t,/recomend|ranking|melhor IA|benchmark/i);
// 2. results of direct dependencies only; a missing result is flagged
assert(t.includes('### Etapa 2: Importar e interpretar o PGN')&&t.includes('resumo final ainda n\u00e3o registrado'));
assert.equal(missingResults(plan,stock.id).length,1);assert.match(promptWarnings(project,plan,stock.id,models)[0],/Importar e interpretar o PGN/);
plan=updateStep(plan,pgn.id,{result:'Foram lidas 3 partidas v\u00e1lidas.',outputFiles:'partidas.json\nlog.txt'}).plan;
plan=updateStep(plan,results.id,{result:'RESULTADO-DE-OUTRA-ETAPA',outputFiles:'tela.png'}).plan;
plan=updateStep(plan,scope.id,{result:'ESCOPO-NAO-DIRETO'}).plan;
t=buildStepPrompt(project,plan,stock.id,models);
assert(t.includes('Foram lidas 3 partidas v\u00e1lidas.')&&t.includes('Arquivos desta etapa: partidas.json, log.txt.'));
assert(!t.includes('RESULTADO-DE-OUTRA-ETAPA')&&!t.includes('tela.png'),'resultado de etapa n\u00e3o dependente vazou');
// v1.2: the scope is an anchor step: its summary reaches every later step, in its own section
assert.equal(scope.anchor,'sim');assert(t.includes('Decis\u00f5es de base do projeto (etapas \u00e2ncora)')&&t.includes('ESCOPO-NAO-DIRETO'),'escopo \u00e2ncora chega \u00e0s etapas seguintes');
const noAnchor=updateStep(plan,scope.id,{anchor:''}).plan;assert(!buildStepPrompt(project,noAnchor,stock.id,models).includes('ESCOPO-NAO-DIRETO'),'sem \u00e2ncora, s\u00f3 depend\u00eancias diretas');
assert.equal(missingResults(plan,stock.id).length,0);assert.deepEqual(promptWarnings(project,plan,stock.id,models),[]);
// 3. input files = outputs of dependencies + files added to this step, without duplicates
plan=updateStep(plan,stock.id,{inputFiles:'stockfish.exe, partidas.json'}).plan;
assert.deepEqual(stepInputFiles(plan,stock.id),['partidas.json','log.txt','stockfish.exe']);
assert(buildStepPrompt(project,plan,stock.id,models).includes('Arquivos anexados nesta conversa: partidas.json, log.txt, stockfish.exe.'));
// 4. environment only appears when the person chose an access, and uses what they typed in Meus modelos
assert(!buildStepPrompt(project,plan,stock.id,models).includes('## Ambiente'));
plan=updateStep(plan,stock.id,{modelId:'m1'}).plan;
t=buildStepPrompt(project,plan,stock.id,models);
assert(t.includes('Voc\u00ea est\u00e1 sendo usado em: Claude Opus 5.5 / Microsoft Copilot / Pro / Trabalho.')&&t.includes('Ferramentas dispon\u00edveis para mim: Leitura de arquivos.')&&t.includes('Limites que conhe\u00e7o: Cota baixa.'));
assert.equal(accessLabel(models,{modelId:'gone'}),'Acesso removido de Meus modelos');{const gone=updateStep(plan,stock.id,{modelId:'gone'}).plan;assert(!buildStepPrompt(project,gone,stock.id,models).includes('Acesso removido')&&!buildStepPrompt(project,gone,stock.id,models).includes('## Ambiente'),'acesso removido virou ambiente');const other=updateStep(plan,stock.id,{modelId:'',aiOther:'Gemini no app'}).plan;assert(buildStepPrompt(project,other,stock.id,models).includes('Voc\u00ea est\u00e1 sendo usado em: Gemini no app.'))}assert.equal(accessLabel(models,{modelId:'',aiOther:' Gemini no app '}),'Gemini no app');
// 5. empty sections are omitted, the first step has no previous-results section
const first=buildStepPrompt({name:'X'},plan,scope.id,[]);assert(!first.includes('Resultado das etapas anteriores')&&!first.includes('## Anota\u00e7\u00f5es')&&!first.includes('Pedido original'));
// 6. a very long result is capped by the planner and the prompt warns about size
let big=updateStep(plan,pgn.id,{result:'x'.repeat(MAX_RESULT+500)}).plan;assert.equal(big.steps.find(s=>s.id===pgn.id).result.length,MAX_RESULT);
let two=updateStep(big,results.id,{result:'z'.repeat(MAX_RESULT)}).plan;const joined=addStep(two,{title:'Juntar tudo',deps:[pgn.id,results.id]});
const longPrompt=buildStepPrompt(project,joined.plan,joined.id,models);assert(longPrompt.length>100000,String(longPrompt.length));
assert(promptWarnings(project,joined.plan,joined.id,models).some(w=>/caracteres e pode n\u00e3o caber/.test(w)),'aviso de tamanho ausente');
assert.deepEqual(promptWarnings(project,plan,stock.id,models),[],'aviso indevido em prompt curto');
// 7. saved plans stay valid with the new fields; unknown types are rejected
assert(validPlan(plan));assert(!validPlan({...plan,steps:plan.steps.map((s,i)=>i?s:{...s,result:42})}));
// 8. a plan saved before v0.10 (no new fields) still builds a prompt
const legacy=structuredClone(plan);for(const s of legacy.steps)for(const k of ['aiOther','result','inputFiles','outputFiles'])delete s[k];
assert(validPlan(legacy));assert(buildStepPrompt(project,legacy,stock.id,models).includes('resumo final ainda n\u00e3o registrado'));
// 9. markdown export: every step, in order, with results; nothing about recommendations
const md=planMarkdown(project,plan,models);
assert(md.startsWith('# Plano: Xadrez PGN')&&md.indexOf('## Etapa 1:')<md.indexOf('## Etapa 5:')&&md.includes('IA escolhida: Claude Opus 5.5')&&md.includes('Foram lidas 3 partidas v\u00e1lidas.')&&md.includes('Depende de: etapa 2'));
assert.doesNotMatch(md,/recomend|ranking/i);
// 10. file names
assert.deepEqual(splitNames('a.txt, b.txt\n a.txt;c'),['a.txt','b.txt','c']);assert(sameFile('Dados/Partidas.JSON','partidas.json')&&!sameFile('a.json','b.json'));
// 11. an empty plan yields empty text and a manual step works
assert.equal(buildStepPrompt(project,emptyWorkPlan(),'x',[]),'');
const manual=addStep(emptyWorkPlan(),{title:'Revisar o texto',description:'Revisar gramaticalmente',deliverable:'Texto corrigido'});assert(buildStepPrompt({name:'Doc'},manual.plan,manual.id,[]).startsWith('# Etapa 1 de 1: Revisar o texto'));
console.log('OK: prompt por etapa, depend\u00eancias diretas, arquivos, ambiente, legado, exporta\u00e7\u00e3o e limites');
