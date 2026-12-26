import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommend,candidatesOf,buildCells,toolName} from '../js/recommend.js';
import {TOOLS} from '../js/tools-list.js';
import {accessLabel} from '../js/prompts.js';
const real=JSON.parse(readFileSync(new URL('../data/evidence.json',import.meta.url),'utf8'));
const mk=(id,name,tool='',state='Dispon\u00edvel')=>({id,name,platform:'P',plan:'x',availability:state,tools:'',tool});
const cat='Programa\u00e7\u00e3o e engenharia de software';
const B=(id,x={})=>({id,name:id.toUpperCase(),sourceId:'x',version:'1.0',unit:'%',measuresTool:true,...x});
const M=(variant,benchmarkId,score,tool,reasoning='max')=>({variant,benchmarkId,score,unit:'%',reasoning,date:'2026-12',sourceUrl:'https://x',independence:'Terceiro independente',tool});
const EV=(ms,benchmarks,extra={})=>({sources:[{id:'x',name:'X',comparability:''}],capabilities:['A','B','C'].map(v=>({variant:v})),tools:[],benchmarks,taskTypes:[{category:cat,benchmarkIds:benchmarks.map(b=>b.id)}],measurements:ms,...extra});
const st=(o={})=>({id:'s',title:'Implementar a funcionalidade principal',description:'',category:'backend',deps:[],...o});
// ---- the list used by the form matches the data
assert.deepEqual(TOOLS.map(t=>t[0]).sort(),real.tools.map(t=>t.id).sort(),'lista do formul\u00e1rio = ferramentas dos dados');assert.equal(toolName('claude-code'),'Claude Code');assert.equal(toolName('nada'),'');assert.equal(toolName(''),'');
// ---- 1. a tool measurement counts only for an access that declares that tool
let ev=EV([M('A','b1',60,'claude-code'),M('B','b1',50,'codex'),M('C','b1',40,'claude-code')],[B('b1')]);
let r=recommend({step:st(),models:[mk('1','A','claude-code'),mk('2','B','codex')],ev});
assert.equal(r.cells.length,1);assert.deepEqual(r.cells[0].ranked.map(x=>[x.variant,x.tool]),[['A','claude-code'],['B','codex']]);assert.equal(r.cells[0].measuresTool,true);assert(r.notes.some(n=>/dentro da ferramenta que voc\u00ea informou/.test(n)));assert.equal(r.leader.variant,'A');
// the other direction: B declared with the wrong tool is not measured
r=recommend({step:st(),models:[mk('1','A','claude-code'),mk('2','B','claude-code')],ev});assert.equal(r.cells.length,0,'B n\u00e3o foi medida no Claude Code');assert.equal(r.status,'sem-evidencia');
// ---- 2. no tool declared: the benchmark is set aside, with a reason that tells the person what to do
r=recommend({step:st(),models:[mk('1','A'),mk('2','B')],ev});assert.equal(r.cells.length,0);assert.equal(r.skipped.length,1);assert.equal(r.skipped[0].needsTool,true);assert.match(r.skipped[0].reason,/mede a IA dentro de uma ferramenta/);assert.match(r.skipped[0].reason,/A \(Claude Code\)/);assert.match(r.skipped[0].reason,/Informe em Meus modelos/);
assert(r.notes.some(n=>/n\u00e3o informou a ferramenta de cada acesso/.test(n)));
// ---- 3. one access with two tools: the better measurement is used and says which tool
ev=EV([M('A','b1',60,'claude-code'),M('A','b1',70,'codex'),M('B','b1',65,'codex')],[B('b1')]);
const multi=[{...mk('1','A','claude-code')},{...mk('3','A','codex')},mk('2','B','codex')];r=recommend({step:st(),models:multi,ev});assert.deepEqual(r.cells[0].ranked.map(x=>[x.variant,x.tool,x.score]),[['A','codex',70],['B','codex',65]]);
// ---- 4. a measurement with no tool (a plain model benchmark) is unaffected
ev=EV([M('A','b1',60,undefined),M('B','b1',50,undefined)],[B('b1',{measuresTool:false})]);r=recommend({step:st(),models:[mk('1','A'),mk('2','B')],ev});assert.equal(r.cells.length,1);assert.equal(r.cells[0].measuresTool,false);assert(!r.notes.some(n=>/dentro da ferramenta/.test(n)));
// ---- 5. families count once: three benchmarks of one family are limited evidence, not strong
const fam=(ids)=>ids.map(i=>B(i,{family:'agentes-de-codigo'}));
ev=EV([M('A','b1',60,'claude-code'),M('B','b1',50,'codex'),M('A','b2',60,'claude-code'),M('B','b2',50,'codex'),M('A','b3',60,'claude-code'),M('B','b3',50,'codex')],fam(['b1','b2','b3']));
r=recommend({step:st(),models:[mk('1','A','claude-code'),mk('2','B','codex')],ev});assert.equal(r.cells.length,3);assert.equal(r.status,'limitada','tr\u00eas benchmarks da mesma fam\u00edlia valem como um');assert(r.notes.some(n=>/compartilham tarefas/.test(n)),'a nota explica');
ev=EV([M('A','b1',60,'claude-code'),M('B','b1',50,'codex'),M('A','b2',60,'claude-code'),M('B','b2',50,'codex'),M('A','b3',60,'claude-code'),M('B','b3',50,'codex')],[B('b1',{family:'f1'}),B('b2',{family:'f2'}),B('b3')]);
r=recommend({step:st({complexity:'complex'}),models:[mk('1','A','claude-code'),mk('2','B','codex')],ev});assert.equal(r.status,'forte','tr\u00eas fam\u00edlias distintas: evid\u00eancia forte');assert(!r.notes.some(n=>/compartilham tarefas/.test(n)));
// ---- 6. tool profile warnings (soft): a model missing from the tool's list, a tool that is closing, a partial list stays quiet
const tools=[{id:'kiro',name:'Kiro',profile:true,modelsInCatalog:['Claude Fable 5.2'],modelsPartial:false,status:''},{id:'cline',name:'Cline',profile:true,modelsInCatalog:[],modelsPartial:false,status:'Os planos pagos diretos encerram em 15/01/2027.'},
  {id:'github-copilot',name:'GitHub Copilot',profile:true,modelsInCatalog:['Claude Fable 5.2'],modelsPartial:true,status:''},{id:'codex',name:'OpenAI Codex',profile:true,modelsInCatalog:[],modelsPartial:false,status:''}];
const evT=EV([],[B('b1')],{tools});
const warn=(name,tool)=>candidatesOf([mk('1',name,tool)],evT,st()).candidates[0].accesses[0].warnings;
assert(warn('A','kiro').some(w=>/lista de modelos pesquisada para Kiro n\u00e3o inclui A/.test(w)),'modelo fora da lista');assert.deepEqual(warn('Claude Fable 5.2','kiro'),[],'modelo da lista n\u00e3o avisa');
assert(warn('A','cline').some(w=>/15\/01\/2027/.test(w)),'ferramenta encerrando');assert.deepEqual(warn('A','github-copilot'),[],'lista parcial n\u00e3o avisa');assert.deepEqual(warn('A','codex'),[],'sem lista confirmada n\u00e3o avisa');assert.deepEqual(warn('A',''),[],'sem ferramenta n\u00e3o avisa');assert.deepEqual(warn('A','ferramenta-desconhecida'),[]);
// a warning never removes the candidate
assert.equal(candidatesOf([mk('1','A','kiro')],evT,st()).candidates.length,1);
// ---- 7. labels carry the tool
assert.match(candidatesOf([mk('1','A','claude-code')],evT,st()).candidates[0].accesses[0].label,/ \/ Claude Code$/);assert.equal(accessLabel([mk('1','A','codex')],{modelId:'1'}),'A / P / x / OpenAI Codex');assert.equal(accessLabel([mk('1','A','')],{modelId:'1'}),'A / P / x');
// ---- 8. real data: Claude Code + Codex + Antigravity compare inside the coding agents' boards, and the same accesses without tools do not
const mine=[mk('1','Claude Opus 5.5','claude-code'),mk('2','GPT-6.2 Astra','codex'),mk('3','Gemini 4 Neon','antigravity'),mk('4','Claude Sonnet 5.5','claude-code')];
const withTools=recommend({step:st({title:'Implementar a funcionalidade principal'}),models:mine,ev:real});
assert(withTools.cells.length>=1&&withTools.cells.every(c=>c.ranked.every(x=>x.tool)||!c.measuresTool),'as c\u00e9lulas de ferramenta trazem a ferramenta');assert(withTools.cells.some(c=>c.measuresTool),'h\u00e1 c\u00e9lula de ferramenta com os dados reais');
for(const c of withTools.cells.filter(c=>c.measuresTool)){const sc=c.ranked.map(x=>x.score);assert.deepEqual([...sc].sort((a,b)=>b-a),sc);assert(c.ranked.length>=2);assert(new Set(c.ranked.map(x=>x.key)).size===c.ranked.length);}
const without=recommend({step:st({title:'Implementar a funcionalidade principal'}),models:mine.map(m=>({...m,tool:''})),ev:real});
assert(!without.cells.some(c=>c.measuresTool),'sem ferramenta declarada n\u00e3o h\u00e1 c\u00e9lula de ferramenta');assert(without.skipped.some(x=>x.needsTool),'os placares de agentes ficam de lado, com motivo');
// the Android Bench, mobile step, with the tools declared
const mob=recommend({step:{id:'s',title:'Criar app Android',description:'',category:'mobile',deps:[]},models:[mk('1','Claude Opus 5.5','claude-code'),mk('2','GPT-6.2 Sol','codex'),mk('3','Claude Sonnet 5.5','claude-code')],ev:real});
const android=mob.cells.find(c=>c.benchmarkId==='android-bench-2-0-taxa-de-aprovacao');assert(android,'Android Bench com as ferramentas informadas');assert(android.ranked.every(x=>x.tool));assert(android.conflictNote.includes('Google'),'o aviso do mantenedor chega \u00e0 c\u00e9lula');
// the same variants in the wrong tool are not compared
const wrong=recommend({step:{id:'s',title:'Criar app Android',description:'',category:'mobile',deps:[]},models:[mk('1','Claude Opus 5.5','codex'),mk('2','GPT-6.2 Sol','claude-code')],ev:real});assert(!wrong.cells.some(c=>c.benchmarkId==='android-bench-2-0-taxa-de-aprovacao'));
// ---- 9. robustness
assert.doesNotThrow(()=>recommend({step:st(),models:[mk('1','A','claude-code')],ev:{...real,tools:undefined}}));assert.doesNotThrow(()=>candidatesOf([{id:'x',name:'A',tool:5,availability:'Dispon\u00edvel'}],real,st()));
console.log('OK: ferramentas: nota s\u00f3 para a ferramenta informada, motivo quando falta, fam\u00edlias, avisos da ficha, r\u00f3tulos e dados reais');
