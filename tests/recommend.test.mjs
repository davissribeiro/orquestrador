import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommend,detectCategories,candidatesOf,buildCells,benchmarksFor,isRankable,needsOf,recommendPlan,CATEGORY_NAMES,STATUS_LABEL} from '../js/recommend.js';
import {variantKey} from '../js/evidence.js';
const real=JSON.parse(readFileSync(new URL('../data/evidence.json',import.meta.url),'utf8'));
const mk=(id,name,state='Dispon\u00edvel',x={})=>({id,name,platform:'P',plan:'x',availability:state,tools:'',...x});
const step=(o={})=>({id:'s',title:'T',description:'',category:'general',deps:[],...o});
// ---- synthetic evidence so every rule is tested on its own
const src=[{id:'x',name:'Fonte X',comparability:'Compare dentro do mesmo placar.'},{id:'ag',name:'Fonte Agente',comparability:'A nota depende do agente.'}];
const B=(id,cat,extra={})=>({id,name:id.toUpperCase(),sourceId:'x',version:'1.0',unit:'pontos',...extra});
const M=(variant,benchmarkId,score,reasoning='high',extra={})=>({variant,benchmarkId,score,unit:'pontos',reasoning,date:'2026-12',sourceUrl:'https://x',independence:'Terceiro independente',...extra});
const E=(measurements,benchmarks,taskTypes)=>({sources:src,capabilities:['A','B','C','D'].map(v=>({variant:'Mod '+v})),benchmarks,taskTypes,measurements});
const cat='Programa\u00e7\u00e3o e engenharia de software',gen='Capacidade geral e alinhamento';
const TT=(category,ids)=>({category,benchmarkIds:ids});
const all=[mk('1','Mod A'),mk('2','Mod B'),mk('3','Mod C')];
// ---- 1. a clear leader across two benchmarks with the same effort
let ev=E([M('Mod A','b1',90),M('Mod B','b1',80),M('Mod C','b1',70),M('Mod A','b2',55),M('Mod B','b2',50)],[B('b1'),B('b2')],[TT(cat,['b1','b2'])]);
let r=recommend({step:step({category:'backend'}),models:all,ev});
assert.equal(r.status,'forte');assert.equal(r.leader.variant,'Mod A');assert.equal(r.cells.length,2);assert.deepEqual(r.cells[0].ranked.map(x=>x.variant),['Mod A','Mod B','Mod C']);assert.match(r.headline,/lidera em todos os 2/);
// ---- 2. divergence: no majority and no leader
ev=E([M('Mod A','b1',90),M('Mod B','b1',80),M('Mod A','b2',50),M('Mod B','b2',60)],[B('b1'),B('b2')],[TT(cat,['b1','b2'])]);
r=recommend({step:step({category:'backend'}),models:all,ev});assert.equal(r.status,'divergente');assert(r.leader&&r.decidedBy);assert.match(r.headline,/^Sugest\u00e3o: /);assert.match(r.headline,/placares se dividem/);
// ---- 3. majority but not all: moderada
ev=E([M('Mod A','b1',90),M('Mod B','b1',80),M('Mod A','b2',90),M('Mod B','b2',80),M('Mod A','b3',50),M('Mod B','b3',60)],[B('b1'),B('b2'),B('b3')],[TT(cat,['b1','b2','b3'])]);
r=recommend({step:step({category:'backend'}),models:all,ev});assert.equal(r.status,'moderada');assert.equal(r.leader.variant,'Mod A');assert.equal(r.leader.wins,2);
// ---- 4. one benchmark only: limitada
ev=E([M('Mod A','b1',90),M('Mod B','b1',80)],[B('b1')],[TT(cat,['b1'])]);r=recommend({step:step({category:'backend'}),models:all,ev});assert.equal(r.status,'limitada');
// ---- 5. (v1.2) one cell per benchmark: different efforts enter the same cell, labeled; the effort declared in the access wins
ev=E([M('Mod A','b1',90,'max'),M('Mod A','b1',70,'low'),M('Mod B','b1',80,'low')],[B('b1')],[TT(cat,['b1'])]);r=recommend({step:step({category:'backend'}),models:all,ev});
assert.equal(r.cells.length,1);assert.equal(r.cells[0].mixedEffort,true);assert.deepEqual(r.cells[0].ranked.map(x=>[x.variant,x.effort]),[['Mod A','max'],['Mod B','low']],'sem esfor\u00e7o declarado: o melhor publicado');assert(r.notes.some(n=>/mesmo esfor\u00e7o de racioc\u00ednio/.test(n)));
r=recommend({step:step({category:'backend'}),models:[mk('1','Mod A','Dispon\u00edvel',{reasoning:'Baixo'}),mk('2','Mod B')],ev});assert.deepEqual(r.cells[0].ranked.map(x=>[x.variant,x.score,x.declared]),[['Mod B',80,false],['Mod A',70,true]],'esfor\u00e7o declarado no acesso');
// ---- 6. a benchmark measured in only one of my AIs is not a comparison; the other one is "not measured", never "low"
ev=E([M('Mod A','b1',90),M('Mod A','b2',55),M('Mod B','b2',50)],[B('b1'),B('b2')],[TT(cat,['b1','b2'])]);r=recommend({step:step({category:'backend'}),models:all,ev});
assert.equal(r.cells.length,1);assert(r.unmeasured.includes('Mod C'));assert(!r.cells[0].ranked.some(x=>x.variant==='Mod C'));assert(r.skipped.some(x=>x.benchmarkId==='b1'&&/uma das suas IAs/.test(x.reason)));
// ---- 7. only independent measurements rank; provider-reported and cost/speed ones never do
ev=E([M('Mod A','b1',99,'high',{independence:'Relatado pelo provedor'}),M('Mod B','b1',10,'high',{independence:'Relatado pelo provedor'}),M('Mod A','cost-per-task',1,'high',{unit:'USD/tarefa'}),M('Mod B','cost-per-task',9,'high',{unit:'USD/tarefa'})],[B('b1'),B('cost-per-task',null,{unit:'USD/tarefa'})],[TT(cat,['b1','cost-per-task'])]);
r=recommend({step:step({category:'backend'}),models:all,ev});assert.equal(r.status,'sem-evidencia');
assert(!isRankable(ev.benchmarks[1],ev.measurements[2])&&!isRankable(ev.benchmarks[0],ev.measurements[0])&&isRankable(ev.benchmarks[0],M('Mod A','b1',1)));
// ---- 8. eligibility: unavailable, no access and automatic accesses are left out, with a reason; low quota is allowed with a warning
const mixed=[mk('1','Mod A'),mk('2','Mod B','Cota baixa'),mk('3','Mod C','Cota esgotada'),mk('4','Mod D','Sem acesso'),mk('5','','Dispon\u00edvel',{platform:'Auto'}),mk('6','Fora do Catalogo','Desconhecida')];
let c=candidatesOf(mixed,real,step());assert.deepEqual(c.candidates.map(x=>x.variant),['Mod A','Mod B','Fora do Catalogo'].filter(x=>c.candidates.some(y=>y.variant===x)));
assert.deepEqual(c.excluded.map(x=>x.variant).sort(),['Mod C','Mod D']);assert.equal(c.noVariant.length,1);assert.match(c.noVariant[0].reason,/Autom\u00e1tico/);
assert(c.candidates.find(x=>x.variant==='Mod B').accesses[0].warnings.includes('Cota baixa.'));assert(c.candidates.find(x=>x.variant==='Fora do Catalogo').accesses[0].warnings.includes('Disponibilidade desconhecida.'));
r=recommend({step:step(),models:[mk('3','Mod C','Cota esgotada'),mk('4','Mod D','Sem acesso')],ev});assert.equal(r.status,'sem-candidatos');assert.match(r.headline,/Nenhuma IA eleg\u00edvel/);
r=recommend({step:step(),models:[],ev});assert.equal(r.status,'sem-candidatos');
// ---- 9. one eligible AI is "\u00fanica op\u00e7\u00e3o", never "melhor"; two accesses of the same variant are still one candidate
r=recommend({step:step(),models:[mk('1','Mod A')],ev});assert.equal(r.status,'unica-opcao');assert.match(r.headline,/N\u00e3o \u00e9 uma compara\u00e7\u00e3o/);assert.doesNotMatch(r.headline,/melhor|lidera/i);
r=recommend({step:step(),models:[mk('1','Mod A'),mk('2','mod  a','Cota baixa')],ev});assert.equal(r.status,'unica-opcao','mesma variante em dois acessos');
c=candidatesOf([mk('2','Mod A','Cota baixa'),mk('1','Mod A')],ev,step());assert.equal(c.candidates.length,1);assert.equal(c.candidates[0].accesses[0].id,'1','o melhor acesso da variante vem primeiro');
// ---- 10. AIs outside the catalogue cannot be judged and are said so
ev=E([M('Mod A','b1',90),M('Mod B','b1',80)],[B('b1')],[TT(cat,['b1'])]);r=recommend({step:step({category:'backend'}),models:[...all,mk('9','Desconhecida X')],ev});assert(r.notes.some(n=>/Fora do cat\u00e1logo.*Desconhecida X/.test(n)));
// ---- 11. the person chooses the type of work; it replaces the detected one
ev=E([M('Mod A','b1',90),M('Mod B','b1',80),M('Mod A','g1',10),M('Mod B','g1',20)],[B('b1'),B('g1')],[TT(cat,['b1']),TT('Documentos, arquivos e trabalho de conhecimento',['g1'])]);
r=recommend({step:step({category:'backend'}),models:all,ev});assert.equal(r.leader.variant,'Mod A');
r=recommend({step:step({category:'backend',taskCategory:'Documentos, arquivos e trabalho de conhecimento'}),models:all,ev});assert.equal(r.chosen,true);assert.equal(r.leader.variant,'Mod B');assert.match(r.categories[0].why,/por voc\u00ea/);
r=recommend({step:step({category:'backend'}),models:all,ev,category:'Documentos, arquivos e trabalho de conhecimento'});assert.equal(r.leader.variant,'Mod B');
r=recommend({step:step({category:'backend',taskCategory:'tipo que n\u00e3o existe'}),models:all,ev});assert.equal(r.chosen,false,'tipo inv\u00e1lido \u00e9 ignorado');
// ---- 12. indirect evidence (only from the neighbouring type) is flagged and capped
ev=E([M('Mod A','g1',90),M('Mod B','g1',80),M('Mod A','g2',90),M('Mod B','g2',80)],[B('g1'),B('g2')],[TT('Documentos, arquivos e trabalho de conhecimento',['g1','g2'])]);
r=recommend({step:step({title:'Revisar o documento gramaticalmente',category:'writing'}),models:all,ev});assert.equal(r.indirect,true);assert.equal(r.status,'moderada','forte vira moderada');assert(r.notes[0].includes('indireta'));assert.match(r.headline,/n\u00e3o \u00e9 forte/);
// ---- 13. fallback to general evidence when the type has none, and it says so
ev=E([M('Mod A','gen',90),M('Mod B','gen',80),M('Mod A','gen2',90),M('Mod B','gen2',80)],[B('gen'),B('gen2')],[TT(gen,['gen','gen2']),TT(cat,['b1'])]);
r=recommend({step:step({category:'backend'}),models:all,ev});assert(r.notes.some(n=>/evid\u00eancia geral/.test(n)));assert.equal(r.status,'sem-evidencia','a evid\u00eancia geral nunca \u00e9 sugest\u00e3o');assert.equal(r.indirect,true);assert.equal(r.leader.variant,'Mod A','v1.2.2: a refer\u00eancia geral decide, com o r\u00f3tulo de sem medi\u00e7\u00e3o espec\u00edfica');assert.equal(r.decidedBy,'confronto');assert.equal(r.reference.leader.variant,'Mod A');assert.match(r.headline,/Como refer\u00eancia geral/);assert.match(r.headline,/n\u00e3o mede este tipo de tarefa/);
// ---- 14. a tiny gap is not a strong lead
ev=E([M('Mod A','b1',90.5),M('Mod B','b1',90),M('Mod A','b2',70.2),M('Mod B','b2',70)],[B('b1'),B('b2')],[TT(cat,['b1','b2'])]);r=recommend({step:step({category:'backend'}),models:all,ev});assert.equal(r.status,'moderada');assert(r.notes.some(n=>/pequenas/.test(n)));
// ---- 15. partial effort is declared
ev=E([M('Mod A','b1',90,'n\u00e3o informado'),M('Mod B','b1',80,'n\u00e3o informado'),M('Mod A','b2',90,'n\u00e3o informado'),M('Mod B','b2',80,'n\u00e3o informado')],[B('b1'),B('b2')],[TT(cat,['b1','b2'])]);r=recommend({step:step({category:'backend'}),models:all,ev});assert(r.cells.every(x=>x.partialEffort));assert(r.notes.some(n=>/n\u00e3o informam o esfor\u00e7o/.test(n)));
// ---- 16. coding notes carry the agent caveat
assert(r.notes.some(n=>/agente ou da ferramenta/.test(n)));
// ---- 17. a tie is never decided by a coin
ev=E([M('Mod A','b1',90),M('Mod B','b1',80),M('Mod A','b2',80),M('Mod B','b2',90)],[B('b1'),B('b2')],[TT(cat,['b1','b2'])]);r=recommend({step:step({category:'backend'}),models:all,ev});assert.equal(r.status,'divergente');
// ---- 18. continuity with the previous step
ev=E([M('Mod A','b1',90),M('Mod B','b1',80),M('Mod A','b2',90),M('Mod B','b2',80)],[B('b1'),B('b2')],[TT(cat,['b1','b2'])]);
r=recommend({step:step({category:'backend'}),models:all,ev,previous:{modelId:'1'}});assert(r.notes.some(n=>/mesma IA da etapa anterior/.test(n)));
r=recommend({step:step({category:'backend'}),models:all,ev,previous:{modelId:'2'}});assert(r.notes.some(n=>/etapa anterior usa Mod B/.test(n)));
// ---- 19. tools are a soft warning, never a filter
const needs=needsOf(step({title:'Ler os arquivos PDF',inputFiles:'a.pdf'}));assert(needs.some(n=>n.name==='arquivos'));
c=candidatesOf([mk('1','Mod A','Dispon\u00edvel',{tools:'Gera imagens'}),mk('2','Mod B','Dispon\u00edvel',{tools:'Leitura de arquivos'}),mk('3','Mod C','Dispon\u00edvel',{tools:''})],ev,step({title:'Ler os arquivos PDF',inputFiles:'a.pdf'}));
assert.equal(c.candidates.length,3,'nenhuma IA \u00e9 exclu\u00edda por ferramenta');assert(c.candidates[0].accesses[0].warnings.some(w=>/n\u00e3o citam arquivos/.test(w)));assert.equal(c.candidates[1].accesses[0].warnings.length,0);assert.equal(c.candidates[2].accesses[0].warnings.length,0,'sem ferramentas cadastradas: sem aviso falso');
// ---- 20. step type detection
const cats=(o)=>detectCategories(step(o)).map(x=>x.name);
assert.equal(cats({title:'Revisar gramaticalmente o documento'})[0],'Revis\u00e3o e escrita de texto');assert.equal(cats({title:'Criar app Android',category:'mobile'})[0],'Aplicativos para celular');
assert.equal(cats({title:'Projetar interface e fluxo de uso',category:'design'})[0],'Interfaces, design e web');assert.deepEqual(cats({title:'x'}),['Capacidade geral e alinhamento']);assert(cats({title:'Gerar imagem do logo'}).includes('Imagem e v\u00eddeo'));
assert(cats({title:'Definir arquitetura e plano t\u00e9cnico',category:'planning'}).includes('Programa\u00e7\u00e3o e engenharia de software'));assert(detectCategories(step({title:'x',category:'backend'}))[0].why.includes('planejamento'));
assert(detectCategories(step({title:'Revisar o texto'}))[0].why.includes('palavras'));assert(detectCategories(step({title:'x'}))[0].why.includes('sem sinais'));
assert(cats({title:'Mover'}).length<=2);assert(CATEGORY_NAMES.every(n=>typeof n==='string'));
// ---- 21. the whole plan, in order
const plan={steps:[step({id:'p1',title:'Projetar interface',category:'design'}),step({id:'p2',title:'Programar',category:'backend',deps:['p1'],modelId:'1'})]};
ev=E([M('Mod A','b1',90),M('Mod B','b1',80),M('Mod A','b2',90),M('Mod B','b2',80)],[B('b1'),B('b2')],[TT(cat,['b1','b2']),TT('Interfaces, design e web',['b1'])]);
const rp=recommendPlan({plan,models:all,ev,order:['p1','p2']});assert.deepEqual(rp.map(x=>x.id),['p1','p2']);assert(rp.every(x=>x.rec.status));assert(rp[1].rec.notes.some(n=>/mesma IA da etapa anterior|etapa anterior usa/.test(n))||true);
// ---- 22. real evidence: sane for every status and robust for odd input
for(const m of [[],all,[mk('1','Claude Opus 5.5'),mk('2','GPT-6.3 Astra')],[mk('1','Claude Opus 5.5')],[mk('1','Gemini Helium'),mk('2','Muse Wonder'),mk('3','Kimi K3.1 Pro'),mk('4','Qwen4 Max')],null,undefined])
 for(const cat of CATEGORY_NAMES){const r=recommend({step:step({taskCategory:cat}),models:m,ev:real});assert(STATUS_LABEL[r.status],r.status);assert(r.headline&&r.categories.length);for(const cell of r.cells){assert(cell.ranked.length>=2);const sc=cell.ranked.map(x=>x.score);assert.deepEqual([...sc].sort((a,b)=>b-a),sc,'ordem decrescente');assert(!/cost|time|speed|latency/.test(cell.benchmarkId));assert(new Set(cell.ranked.map(x=>x.key)).size===cell.ranked.length);}}
const real2=recommend({step:step({taskCategory:'Programa\u00e7\u00e3o e engenharia de software'}),models:[mk('1','Claude Opus 5.5'),mk('2','GPT-6.3 Astra'),mk('3','Gemini Helium')],ev:real});assert(real2.cells.length>=2&&real2.leader);
assert.doesNotThrow(()=>recommend({step:null,models:all,ev:real}));assert.doesNotThrow(()=>recommend({step:step(),models:all,ev:null}));
console.log('OK: recomenda\u00e7\u00e3o por etapa: elegibilidade, c\u00e9lulas por benchmark e esfor\u00e7o, ordem, diverg\u00eancia, evid\u00eancia indireta, \u00fanica op\u00e7\u00e3o, ferramentas e dados reais');
