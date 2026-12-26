import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);globalThis.JSZip=require('../vendor/jszip.min.js');
const {makeKit,unpack}=await import('../js/kits.js');
const {planKit,inputStatus,emptyReason,PROMPT_RE}=await import('../js/kit-update.js');
const enc=new TextEncoder(),f=(path,text='x')=>({path,data:enc.encode(text)});
const exp=['partidas.json','log.txt'];
// ---- a previous kit made by the app (step 1) is read back, then updated for step 2
const first=await makeKit([f('PROMPT_etapa-1.md','prompt 1'),f('Etapa 1 - base.txt','base'),f('partidas.json','[1]'),f('escopo.docx','velho')],'embedded');
const back=await unpack(first,'kit.docx');assert.deepEqual(back.map(x=>x.path).sort(),['Etapa 1 - base.txt','PROMPT_etapa-1.md','escopo.docx','partidas.json']);
const r=planKit({expected:['partidas.json','log.txt','escopo.docx'],kitFiles:back,picked:[f('log.txt','novo'),f('escopo.docx','NOVO')],includeUnlisted:false,keepOldPrompts:false});
assert.deepEqual(r.included.sort(),['escopo.docx','log.txt','partidas.json']);assert.deepEqual(r.replaced,['escopo.docx'],'o arquivo novo substitui o do kit');
assert.deepEqual(r.left,['Etapa 1 - base.txt'],'o que n\u00e3o \u00e9 entrada da etapa fica de fora');assert.deepEqual(r.droppedPrompts,['PROMPT_etapa-1.md']);assert.deepEqual(r.missing,[]);
assert.equal(new TextDecoder().decode(r.files.find(x=>x.path==='escopo.docx').data),'NOVO');assert.deepEqual(r.fromKit.sort(),['partidas.json']);assert.deepEqual(r.fromNew.sort(),['escopo.docx','log.txt']);
// the second kit is itself updatable, and keeps its manifest honest
const next=await makeKit([...r.files,f('PROMPT_etapa-2.md','prompt 2')],'embedded');const again=await unpack(next,'k2.docx');assert.equal(again.length,4);
// ZIP kits work the same way
const zipKit=await makeKit([f('PROMPT_etapa-1.md'),f('partidas.json','[1]')],'zip');const zb=await unpack(zipKit,'k.zip');assert.deepEqual(zb.map(x=>x.path).sort(),['PROMPT_etapa-1.md','partidas.json']);
// ---- options
let o=planKit({expected:exp,kitFiles:back,picked:[],includeUnlisted:true,keepOldPrompts:true});assert(o.included.includes('Etapa 1 - base.txt')&&o.included.includes('PROMPT_etapa-1.md')&&!o.droppedPrompts.length);
o=planKit({expected:exp,kitFiles:back,picked:[],includeUnlisted:true,keepOldPrompts:false});assert(o.included.includes('Etapa 1 - base.txt')&&!o.included.includes('PROMPT_etapa-1.md'));
// no expected list: everything given is included, as before
o=planKit({expected:[],kitFiles:[],picked:[f('a.txt'),f('b.txt')]});assert.deepEqual(o.included,['a.txt','b.txt']);
// secrets never enter, from the kit or from the new files, even when everything is requested
o=planKit({expected:[],kitFiles:[f('.env','S=1')],picked:[f('id_rsa'),f('credentials.json'),f('ok.txt')],includeUnlisted:true});assert.deepEqual(o.included,['ok.txt']);assert.deepEqual(o.blocked.sort(),['.env','credentials.json','id_rsa']);
// names compare without case; a duplicate picked twice is reported, not doubled
o=planKit({expected:exp,kitFiles:[f('Partidas.JSON')],picked:[f('partidas.json','novo'),f('PARTIDAS.json','outro')]});assert.deepEqual(o.included,['partidas.json']);assert.deepEqual(o.replaced,['partidas.json']);assert.deepEqual(o.duplicates,['PARTIDAS.json']);
// a file in a folder matches the listed base name
o=planKit({expected:['partidas.json'],kitFiles:[f('saida/partidas.json')],picked:[]});assert.deepEqual(o.included,['saida/partidas.json']);assert.deepEqual(o.missing,[]);
// what is missing is listed
o=planKit({expected:['a.txt','b.txt'],kitFiles:[f('a.txt')],picked:[]});assert.deepEqual(o.missing,['b.txt']);
const st=(exp,o)=>inputStatus(exp,o).map(x=>[x.name,x.state,x.label]);
assert.deepEqual(st(['a.txt','b.txt'],{kitPaths:['pasta/A.TXT']}),[['a.txt','inside','no kit anterior'],['b.txt','missing','falta']]);
// the exact case from the user's test: the step lists the previous kit by name; that name is the attachment itself
assert.deepEqual(st(['escopo.docx','etapa-1-kit.docx'],{kitName:'etapa-1-kit.docx',kitPaths:['escopo.docx']}),[['escopo.docx','inside','no kit anterior'],['etapa-1-kit.docx','kit','kit anexado']]);
assert.deepEqual(st(['etapa-1-kit.docx'],{kitName:'Etapa-1-KIT.docx'}),[['etapa-1-kit.docx','kit','kit anexado']],'sem diferen\u00e7a de mai\u00fascula');
assert.deepEqual(st(['a.txt'],{newNames:['a.txt'],kitPaths:['a.txt']}),[['a.txt','new','anexado']],'um arquivo novo prevalece sobre o do kit');
assert.deepEqual(st(['a.txt'],{}),[['a.txt','missing','falta']]);assert.deepEqual(st(['a.txt']),[['a.txt','missing','falta']],'sem op\u00e7\u00f5es');
// planKit: the previous kit listed as input is not missing, is not copied into the new kit, and is reported
const kit=[f('PROMPT_etapa-1.md'),f('escopo.docx','e'),f('req.json','{"a":1}')];
let pk=planKit({expected:['escopo.docx','req.json','etapa-1-kit.docx'],kitFiles:kit,picked:[f('novo.docx','n')],kitName:'etapa-1-kit.docx',includeUnlisted:true});
assert.deepEqual(pk.missing,[],'o kit anexado n\u00e3o \u00e9 falta');assert(pk.kitListed);assert(!pk.included.includes('etapa-1-kit.docx'),'o kit n\u00e3o \u00e9 copiado para dentro de si');assert.deepEqual(pk.included.sort(),['escopo.docx','novo.docx','req.json']);
pk=planKit({expected:['escopo.docx','etapa-1-kit.docx'],kitFiles:kit,picked:[],kitName:''});assert.deepEqual(pk.missing,['etapa-1-kit.docx'],'sem anexo, o kit listado continua faltando');assert(!pk.kitListed);
pk=planKit({expected:['escopo.docx'],kitFiles:kit,picked:[],kitName:'etapa-1-kit.docx'});assert(!pk.kitListed,'kit anexado que n\u00e3o est\u00e1 na lista n\u00e3o gera o aviso');
assert(PROMPT_RE.test('PROMPT_etapa-12.md')&&!PROMPT_RE.test('PROMPT_etapa-x.md')&&!PROMPT_RE.test('docs/PROMPT_etapa-1.md'),'s\u00f3 prompts de etapa na raiz');
// ---- v1.0: names reported by the AI vs. names of the real files (the user's print) are not an error
{
 const registered=['plano_tecnico_hub_projetos_v2.md','especificacao_dados_e_checklist_hub_projetos.md'];
 const real=[f('especifica_o_de_dados_e_checklist_t_cnico_hub_projetos.md','a'),f('plano_t_cnico_hub_projetos_v2_0.md','b')];
 const r=planKit({expected:registered,kitFiles:[],picked:real});
 assert.deepEqual(r.included.sort(),real.map(x=>x.path).sort());assert.deepEqual(r.missing,[],'os dois est\u00e3o presentes, com outro nome');
 assert.equal(r.renames.length,2);assert.deepEqual(r.renames.map(x=>x.from).sort(),[...registered].sort());assert(r.renames.every(x=>x.kind==='probable'));
 const st=inputStatus(registered,{newNames:real.map(x=>x.path)});assert(st.every(x=>x.state==='new'&&x.kind==='probable'&&/parece ser/.test(x.label)),JSON.stringify(st));
 // exact names: no rename
 const ok=planKit({expected:['a.txt'],picked:[f('a.txt')]});assert.deepEqual(ok.renames,[]);assert.deepEqual(ok.missing,[]);
 // files picked now always enter, even when no list mentions them; the list only filters the previous kit
 const un=planKit({expected:['a.txt'],kitFiles:[f('velho.txt')],picked:[f('novo.txt'),f('a.txt')]});assert.deepEqual(un.included.sort(),['a.txt','novo.txt']);assert.deepEqual(un.left,['velho.txt']);
 // a file of the previous kit with another name for the same registered file counts as listed
 const kk=planKit({expected:['plano_tecnico_v2.md'],kitFiles:[f('plano_t_cnico_v2_0.md'),f('outro.txt')],picked:[]});assert.deepEqual(kk.included,['plano_t_cnico_v2_0.md']);assert.deepEqual(kk.left,['outro.txt']);
 // a new file replaces the same file (equivalent name) of the previous kit; a different version does not
 const rp=planKit({expected:[],kitFiles:[f('plano_v2.md','velho')],picked:[f('plano_v2_0.md','novo')]});assert.deepEqual(rp.included,['plano_v2_0.md']);assert.equal(rp.replaced.length,1);
 const v3=planKit({expected:[],kitFiles:[f('plano_v2.md','velho')],picked:[f('plano_v3.md','novo')]});assert.deepEqual(v3.included.sort(),['plano_v2.md','plano_v3.md']);assert.deepEqual(v3.replaced,[]);
}
// ---- renaming in the plan changes only the exact lines
{
 const {emptyWorkPlan,addStep,updateStep,validPlan}=await import('../js/planner.js');const {renameFiles}=await import('../js/plan-merge.js');
 let p=emptyWorkPlan();const a=addStep(p,{title:'A'});p=a.plan;const b=addStep(p,{title:'B',deps:[a.id]});p=b.plan;
 p=updateStep(p,a.id,{outputFiles:'plano_tecnico_v2.md\nlog.txt',result:'plano_tecnico_v2.md aparece no texto'}).plan;p=updateStep(p,b.id,{inputFiles:'Plano_Tecnico_V2.md\nplano_tecnico_v2.md.bak'}).plan;
 const r=renameFiles(p,[{from:'plano_tecnico_v2.md',to:'plano_t_cnico_v2_0.md'}]);assert(!r.error);assert.equal(r.changed,2);
 const A=r.plan.steps.find(s=>s.id===a.id),B=r.plan.steps.find(s=>s.id===b.id);
 assert.equal(A.outputFiles,'plano_t_cnico_v2_0.md\nlog.txt');assert.equal(A.result,'plano_tecnico_v2.md aparece no texto','o texto livre n\u00e3o muda');
 assert.equal(B.inputFiles,'plano_t_cnico_v2_0.md\nplano_tecnico_v2.md.bak','s\u00f3 a linha igual muda, sem diferen\u00e7a de caixa');assert(validPlan(r.plan));
 assert.equal(renameFiles(p,[{from:'nada.txt',to:'x.txt'}]).changed,0);assert.equal(renameFiles(p,[]).changed,0);
}
// ---- a textual DOCX or a damaged kit is refused with a message the screen can show
const text=await makeKit([f('a.txt','ol\u00e1')],'text');await assert.rejects(()=>unpack(text,'t.docx'),/DOCX sem kit encapsulado/);
const tampered=await JSZip.loadAsync(first);tampered.file('orquestrador_kit/partidas.json','[adulterado]');const bad=await tampered.generateAsync({type:'uint8array'});await assert.rejects(()=>unpack(bad,'x.docx'),/Hash divergente/);
const slip=new JSZip();slip.file('orquestrador_kit/../fora.txt','x');const slipBytes=await slip.generateAsync({type:'uint8array'});await assert.rejects(()=>unpack(slipBytes,'s.docx'),/inseguro|encapsulado/i);
// ---- empty generated files are detected, real ones are not
assert.match(await emptyReason('a.txt',new Uint8Array(0)),/vazio/);assert.match(await emptyReason('x.json',enc.encode('{}')),/sem conte\u00fado/);assert.match(await emptyReason('x.json',enc.encode(' [] ')),/sem conte\u00fado/);
assert.equal(await emptyReason('x.json',enc.encode('{"a":1}')),'');assert.equal(await emptyReason('x.json',enc.encode('n\u00e3o \u00e9 json')),'');assert.match(await emptyReason('n.md',enc.encode('  \n ')),/sem texto/);assert.equal(await emptyReason('n.md',enc.encode('# t\u00edtulo')),'');
const mkDocx=async body=>{const z=new JSZip();z.file('[Content_Types].xml','<Types/>');z.file('word/document.xml',`<w:document><w:body>${body}</w:body></w:document>`);return z.generateAsync({type:'uint8array'})};
assert.match(await emptyReason('e.docx',await mkDocx('<w:sectPr/>')),/sem texto/);assert.equal(await emptyReason('e.docx',await mkDocx('<w:p><w:r><w:t>Oi</w:t></w:r></w:p>')),'');assert.equal(await emptyReason('e.docx',await mkDocx('<w:p><w:r><w:drawing/></w:r></w:p>')),'');
assert.equal(await emptyReason('e.docx',enc.encode('nao \u00e9 zip')),'','docx ileg\u00edvel n\u00e3o gera falso alerta');assert.equal(await emptyReason('foto.png',new Uint8Array([1,2,3])),'');
// the real files from the first user test
const real=await emptyReason('requisitos_e_criterios_aceite.json',enc.encode('{}'));assert.match(real,/sem conte\u00fado/);
console.log('OK: kit anterior + arquivos novos, substitui\u00e7\u00e3o, filtro por etapa, segredos, ZIP e DOCX, kit adulterado e arquivos vazios');
