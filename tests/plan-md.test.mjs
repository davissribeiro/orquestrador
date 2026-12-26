import assert from 'node:assert/strict';
import {buildWorkPlan,updateStep,validPlan,addStep,emptyWorkPlan,schedule} from '../js/planner.js';
import {planMarkdown,parsePlanMarkdown,planFromMarkdown} from '../js/plan-md.js';
import {parseFinalFiles,hasFinalFilesSection,buildStepPrompt,closingRequest,effectivePrompt,promptWarnings,CLOSE_WORD} from '../js/prompts.js';
const project={name:'Hub Projetos',originalRequest:'Quero um hub.\nCom v\u00e1rias linhas.',objective:'Organizar',deliverable:'App',constraints:'Sem custo'};
const models=[{id:'m1',name:'Gemini Helium',platform:'Gemini',plan:'Google Plus',accessLabel:''}];
let plan=buildWorkPlan('Criar um aplicativo para analisar partidas de xadrez em PGN com Stockfish e mostrar os resultados.').plan;
const [s1,s2,s3,s4,s5]=plan.steps;
const nasty='Linha 1\n## Etapa 9: Falsa\nSitua\u00e7\u00e3o: Bloqueada\n### Objetivo\n~~~\ncerca dentro\n~~~\n\nFim';
plan=updateStep(plan,s2.id,{result:nasty,outputFiles:'partidas.json\nlog final.txt',inputFiles:'base.pgn',modelId:'m1',state:'Conclu\u00edda',notes:'Nota\ncom quebra',description:'Objetivo A\nlinha B'}).plan;
plan=updateStep(plan,s3.id,{aiOther:'Claude no app',state:'Em andamento'}).plan;
// ---- round trip keeps every field, including free text that looks like markdown
const md=planMarkdown(project,plan,models);
assert(md.startsWith('# Plano: Hub Projetos')&&md.includes('## Etapa 2: Importar e interpretar o PGN')&&md.indexOf('## Etapa 1:')<md.indexOf('## Etapa 5:'));
const back=planFromMarkdown(md,models);assert(!back.error,back.error);assert.equal(back.name,'Hub Projetos');assert.equal(back.plan.steps.length,5);assert(validPlan(back.plan));
const b2=back.plan.steps[1];assert.equal(b2.title,'Importar e interpretar o PGN');assert.equal(b2.result,nasty);assert.equal(b2.description,'Objetivo A\nlinha B');assert.equal(b2.notes,'Nota\ncom quebra');
assert.equal(b2.state,'Conclu\u00edda');assert.equal(b2.modelId,'m1');assert.equal(b2.outputFiles,'partidas.json\nlog final.txt');assert.equal(b2.inputFiles,'base.pgn');
const b3=back.plan.steps[2];assert.equal(b3.aiOther,'Claude no app');assert.equal(b3.modelId,'');assert.equal(b3.state,'Em andamento');
// dependencies come back by position
const order=schedule(plan.steps).order;const want=plan.steps.map(s=>s.deps.map(d=>order.indexOf(d)));const sb=schedule(back.plan.steps);const got=sb.order.map(id=>back.plan.steps.find(s=>s.id===id).deps.map(d=>sb.order.indexOf(d)));
assert.deepEqual(got,order.map(id=>plan.steps.find(s=>s.id===id).deps.map(d=>order.indexOf(d))));
assert.equal(back.warnings.length,0,back.warnings.join('|'));
// a text block that contains a fence of the same length gets a longer fence
assert(md.includes('~~~~\n'+nasty.replace(/\n$/,'')));
// ---- leniency: a plan written by hand or by an AI, with plain "Campo: texto" lines
const hand=`# Plano: Teste\n\n## Etapa 1: Levantar requisitos\nSitua\u00e7\u00e3o: conclu\u00edda\nDepende de: nenhuma etapa\nObjetivo: Entender o pedido\nEntrega verific\u00e1vel: Lista de requisitos\nResultado registrado:\n\nResumo longo\ncom duas linhas\n\n## Etapa 2: Construir\nSitua\u00e7\u00e3o: andando\nDepende de: etapa 1, etapa 7\nIA escolhida: Algum Modelo\n### Objetivo\nConstruir o app\n### Anota\u00e7\u00f5es\nSem pressa\n`;
let h=planFromMarkdown(hand,models);assert(!h.error,h.error);assert.equal(h.plan.steps[0].state,'Conclu\u00edda');assert.equal(h.plan.steps[0].result,'Resumo longo\ncom duas linhas');assert.equal(h.plan.steps[0].description,'Entender o pedido');
assert.equal(h.plan.steps[1].state,'Pendente');assert.equal(h.plan.steps[1].description,'Construir o app');assert.equal(h.plan.steps[1].notes,'Sem pressa');assert.equal(h.plan.steps[1].aiOther,'Algum Modelo');
assert.equal(h.plan.steps[1].deps.length,1);assert(h.warnings.some(w=>/etapa 7/.test(w)&&/n\u00e3o existe/.test(w)),h.warnings.join('|'));assert(h.warnings.some(w=>/andando/.test(w)));
// ---- errors are explained, never thrown
assert.match(planFromMarkdown('# s\u00f3 um t\u00edtulo').error,/N\u00e3o encontrei etapas/);
assert.match(planFromMarkdown('x'.repeat(2*1024*1024+5)).error,/2 MB/);
assert.match(planFromMarkdown('## Etapa 1: A\nDepende de: etapa 2\n## Etapa 2: B\nDepende de: etapa 1\n').error,/depend\u00eancia/i);
assert.equal(planFromMarkdown('## Etapa 1: A\nDepende de: etapa 1\n').plan.steps[0].deps.length,0,'depender de si mesma \u00e9 ignorado');
const many=Array.from({length:201},(_,i)=>`## Etapa ${i+1}: E${i}\n`).join('');assert.match(planFromMarkdown(many).error,/mais de 200/);
const unterminated='## Etapa 1: A\n### Resumo final\n~~~\ntexto sem fim\n';const u=planFromMarkdown(unterminated);assert(!u.error&&u.plan.steps[0].result==='texto sem fim'&&u.warnings.some(w=>/sem fechamento/.test(w)));
const long=planFromMarkdown('## Etapa 1: A\n### Objetivo\n~~~\n'+'x'.repeat(2500)+'\n~~~\n');assert.equal(long.plan.steps[0].description.length,2000);assert(long.warnings.some(w=>/cortado/.test(w)));
assert.equal(planFromMarkdown('\uFEFF## Etapa 1: T\u00edtulo com : dois pontos\n').plan.steps[0].title,'T\u00edtulo com : dois pontos');
// ---- closing protocol in the prompt
plan=updateStep(plan,s4.id,{promptCustom:''}).plan;
const t=buildStepPrompt(project,plan,s3.id,models);
for(const x of ['## Como trabalhar','v\u00e1rias mensagens',`N\u00e3o encerre a etapa por conta pr\u00f3pria. S\u00f3 fa\u00e7a o fechamento quando eu escrever ${CLOSE_WORD}.`,'## Fechamento da etapa','RESUMO FINAL DA ETAPA 3: Analisar as partidas com Stockfish','ARQUIVOS FINAIS','nome exato','N\u00e3o liste vers\u00f5es intermedi\u00e1rias','Nenhum arquivo gerado'])assert(t.includes(x),x);
assert(t.includes('## Resumo final das etapas anteriores')&&t.includes('Linha 1'),'resumo da etapa anterior entra no prompt');assert(!t.includes('## Resultado das etapas anteriores'));
assert.match(closingRequest(plan,s3.id),/^FECHAR ETAPA\. .*ETAPA 3.*ARQUIVOS FINAIS/);
// the prompt the person sees is the hand-edited one when it exists
assert.equal(effectivePrompt(project,plan,s3.id,models),t);
const edited=updateStep(plan,s3.id,{promptCustom:'MEU PROMPT'}).plan;assert.equal(effectivePrompt(project,edited,s3.id,models),'MEU PROMPT');assert(validPlan(edited));
assert(!validPlan({...edited,steps:edited.steps.map((s,i)=>i?s:{...s,promptCustom:7})}));
// ---- final files: exact names, with extension, no intermediate noise
const sum=`RESUMO FINAL DA ETAPA 1: Escopo\n1. O que foi feito: x\n2. Decis\u00f5es: y\n3. Pend\u00eancias: Nenhuma\n4. Para as pr\u00f3ximas: z\n\nARQUIVOS FINAIS\n- escopo_aprovado_hub_projetos.docx: documento final\n- requisitos_e_criterios_aceite.json \u2014 lista\n- **Etapa 1 - base.txt** - arquivo de apoio\n* \`dados v2.final.xlsx\` (planilha)\n3. relatorio.pdf\n- escopo_aprovado_hub_projetos.docx: repetido\n\nObserva\u00e7\u00e3o: n\u00e3o h\u00e1 mais nada.\n`;
assert(hasFinalFilesSection(sum));assert.deepEqual(parseFinalFiles(sum),['escopo_aprovado_hub_projetos.docx','requisitos_e_criterios_aceite.json','Etapa 1 - base.txt','dados v2.final.xlsx','relatorio.pdf']);
for(const v of ['**ARQUIVOS FINAIS**','## Arquivos finais','Arquivos Finais:','ARQUIVOS FINAIS:'])assert.deepEqual(parseFinalFiles(`texto\n${v}\n- a.txt\n- b.json: x\n`),['a.txt','b.json'],v);
assert.deepEqual(parseFinalFiles('ARQUIVOS FINAIS\nNenhum arquivo gerado.\n'),[]);assert.deepEqual(parseFinalFiles('ARQUIVOS FINAIS\n- Nenhum arquivo gerado\n'),[]);
assert.deepEqual(parseFinalFiles('sem a se\u00e7\u00e3o'),[]);assert(!hasFinalFilesSection('sem a se\u00e7\u00e3o'));assert.deepEqual(parseFinalFiles(''),[]);assert.deepEqual(parseFinalFiles(null),[]);
assert.deepEqual(parseFinalFiles('ARQUIVOS FINAIS\r\n- a.txt\r\n- b.txt\r\n'),['a.txt','b.txt'],'CRLF');
assert.deepEqual(parseFinalFiles('ARQUIVOS FINAIS\n- pasta/sub/arquivo.csv: dados\n- sem extensao: nada\n'),['pasta/sub/arquivo.csv'],'sem extens\u00e3o n\u00e3o \u00e9 arquivo');
assert.deepEqual(parseFinalFiles('ARQUIVOS FINAIS\n\n- a.txt\n- b.txt\n\n4. Outro assunto: c.txt'),['a.txt','b.txt'],'para na primeira linha em branco depois dos arquivos');
// ---- v0.10.3: a summary copied from a chat often loses its line breaks (real case from the user's test)
const flat="RESUMO FINAL DA ETAPA 2: Projetar interface e fluxo de usoO que foi feito: Estrutura\u00e7\u00e3o do esbo\u00e7o.Decis\u00f5es tomadas: Tema escuro.Pend\u00eancias: Conte\u00fado real. Para as pr\u00f3ximas etapas: Manter acesso direto. Os arquivos gerados nesta rodada s\u00e3o apenas artefatos de simula\u00e7\u00e3o. ARQUIVOS FINAIS esboco_telas_hub_projetos.docx: esbo\u00e7o das telas (arquivo de teste contendo apenas a palavra \"interface\")   fluxo_uso_hub_projetos.docx: fluxo principal de uso (arquivo de teste contendo apenas a palavra \"fluxo\")   especificacao_visual_hub_projetos.docx: especifica\u00e7\u00e3o visual (arquivo de teste em formato .docx em branco, sem par\u00e1grafos)";
assert(hasFinalFilesSection(flat));assert.deepEqual(parseFinalFiles(flat),['esboco_telas_hub_projetos.docx','fluxo_uso_hub_projetos.docx','especificacao_visual_hub_projetos.docx'],'texto sem quebras do teste do usu\u00e1rio');
const variants=[
 ['uma linha, h\u00edfen','x ARQUIVOS FINAIS - a.txt: um - b.json: dois'],
 ['uma linha, espa\u00e7os','ARQUIVOS FINAIS a.txt  b.json  c.docx'],
 ['uma linha, nome com espa\u00e7o','ARQUIVOS FINAIS log final.txt: registro   dados v2.xlsx: planilha'],
 ['negrito colado','**ARQUIVOS FINAIS**- a.txt\n- b.json'],
 ['com observa\u00e7\u00e3o depois','ARQUIVOS FINAIS a.txt: x b.json: y Observa\u00e7\u00e3o: n\u00e3o inclua c.md'],
 ['entre se\u00e7\u00f5es sem quebras','2. Decis\u00f5es: x. ARQUIVOS FINAIS a.txt: x b.json: y Pend\u00eancias: z.pdf'],
];
const expect=[['a.txt','b.json'],['a.txt','b.json','c.docx'],['log final.txt','dados v2.xlsx'],['a.txt','b.json'],['a.txt','b.json'],['a.txt','b.json']];
variants.forEach(([name,t],i)=>assert.deepEqual(parseFinalFiles(t),expect[i],name));
assert.deepEqual(parseFinalFiles('ARQUIVOS FINAIS Nenhum arquivo gerado.'),[],'nenhum, em uma linha');assert.deepEqual(parseFinalFiles('x ARQUIVOS FINAIS: Nenhum arquivo gerado. Observa\u00e7\u00e3o: v1.txt foi descartado'),[]);
assert.deepEqual(parseFinalFiles('Os ARQUIVOS FINAIS do projeto s\u00e3o importantes. Nada mais.'),[],'a frase solta n\u00e3o inventa arquivo');
assert(!hasFinalFilesSection('arquivos finais'.slice(0,8)),'precisa das duas palavras');
// ---- warnings
plan=updateStep(plan,s2.id,{result:''}).plan;assert.match(promptWarnings(project,plan,s3.id,models)[0],/Falta registrar o resumo final de: Importar e interpretar o PGN/);
console.log('OK: exporta\u00e7\u00e3o e importa\u00e7\u00e3o em Markdown, protocolo de fechamento no prompt, prompt editado e leitura dos arquivos finais');
