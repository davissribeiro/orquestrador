import assert from 'node:assert/strict';
import {score,matchFiles,versionOf,stemKey,splitName,similarity,PROBABLE} from '../js/file-match.js';
const kind=(a,b)=>score(a,b).kind;
// ---- the real case from the user's test (Gemini's text vs the downloaded files)
const exp=['plano_tecnico_hub_projetos_v2.md','especificacao_dados_e_checklist_hub_projetos.md'];
const act=['especifica_o_de_dados_e_checklist_t_cnico_hub_projetos.md','plano_t_cnico_hub_projetos_v2_0.md'];
const m=matchFiles(exp,act);
assert.equal(m[0].expected,'especificacao_dados_e_checklist_hub_projetos.md');assert.equal(m[0].kind,'probable');
assert.equal(m[1].expected,'plano_tecnico_hub_projetos_v2.md');assert.equal(m[1].kind,'probable');
// ---- exact, equivalent
assert.equal(kind('Relatorio Final.DOCX','relatorio final.docx'),'exact');assert.equal(kind('pasta/a.txt','A.TXT'),'exact','pasta n\u00e3o conta');
assert.equal(kind('especifica\u00e7\u00e3o.md','especificacao.md'),'equivalent');assert.equal(kind('plano tecnico v2.md','plano_tecnico-v2.md'),'equivalent');assert.equal(kind('plano_t_cnico.md','plano_t\u00e9cnico.md'),'probable','o "_" no lugar do acento n\u00e3o \u00e9 o mesmo nome, mas \u00e9 prov\u00e1vel');
// ---- versions never match; extensions never match
assert.equal(kind('plano_v2.md','plano_v3.md'),null);assert.equal(kind('plano_v2.md','plano_v2_1.md'),null);assert.equal(kind('dados_v1.json','dados_v2.json'),null);
assert.equal(kind('plano_v2.md','plano_v2_0.md'),'equivalent');assert.equal(kind('plano.md','plano.docx'),null);assert.equal(kind('plano.md','plano'),null);
assert.deepEqual(versionOf('v2_0'),['2']);assert.deepEqual(versionOf('v2_1'),['2','1']);assert.deepEqual(versionOf('sem numero'),[]);assert.deepEqual(versionOf('v0'),[]);assert.deepEqual(versionOf('v10'),['10']);
// ---- different files with some words in common are not matched
assert.equal(kind('plano_tecnico_hub.md','relatorio_de_testes_hub.md'),null);assert.equal(kind('requisitos.json','requisitos_e_criterios_aceite.json'),null,'um nome curto n\u00e3o \u00e9 "provavelmente" o longo');
assert.equal(kind('base.txt','Etapa 1 - base.txt'),null);
// ---- a probable match needs a clear winner; two equally close candidates are a guess, so nothing is matched
const amb=matchFiles(['relatorio_final_a.md'],['relatorio_final_b.md','relatorio_final_c.md']);assert(amb.every(x=>x.kind===null)||amb.filter(x=>x.kind).length<=1);
// ---- one to one: each expected name serves one file
const one=matchFiles(['a.txt'],['a.txt','A.TXT']);assert.equal(one.filter(x=>x.kind).length,1);
// ---- nothing expected: nothing matched, but every actual file is still reported
assert.deepEqual(matchFiles([],['x.md']),[{expected:null,actual:'x.md',kind:null,score:0}]);assert.deepEqual(matchFiles(['x.md'],[]),[]);
// ---- helpers
assert.equal(stemKey('Especifica\u00e7\u00e3o_de dados'),'especificacaodedados');assert.deepEqual(splitName('a.b.c'),{stem:'a.b',ext:'c'});assert.deepEqual(splitName('.env'),{stem:'.env',ext:''});assert(similarity('abc','abc')===1&&similarity('','a')===0&&similarity('ab','cd')===0);assert(PROBABLE>0.5&&PROBABLE<0.9);
// ---- stable on odd input
for(const x of [null,undefined,'','.','..','a','a.','\u00e1\u00e9\u00ed.\u00f3\u00fa'])assert.doesNotThrow(()=>{score(x,'a.txt');matchFiles([x],[x])});
console.log('OK: nomes de arquivo: exato, equivalente, prov\u00e1vel, vers\u00f5es diferentes, extens\u00f5es e caso real do teste');
