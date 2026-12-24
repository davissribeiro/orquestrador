import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {compareVariants,coverage,measurementsFor,variantKey} from '../js/evidence.js';
const root=join(dirname(fileURLToPath(import.meta.url)),'..'), read=f=>JSON.parse(readFileSync(join(root,f),'utf8'));
const ev=read('data/evidence.json'), knowledge=read('data/knowledge.json'), ranking=read('data/ranking.json');
const benchmarkIds=new Set(ev.benchmarks.map(b=>b.id)), sourceIds=new Set(ev.sources.map(s=>s.id)), catalog=new Set(knowledge.models.map(m=>variantKey(m.name)));
// Structure and traceability.
assert.equal(ev.sources.length,9);assert(ev.benchmarks.every(b=>sourceIds.has(b.sourceId)&&b.version));
assert(ev.measurements.every(m=>benchmarkIds.has(m.benchmarkId)&&m.variant&&Number.isFinite(m.score)&&/^(\d{4}-\d{2}(-\d{2})?|sem data exibida)$/.test(m.date)&&/^https:\/\//.test(m.sourceUrl)&&m.reasoning));
assert.equal(new Set(ev.measurements.map(m=>[variantKey(m.variant),m.benchmarkId,m.reasoning.toLowerCase()].join('|'))).size,ev.measurements.length,'medição duplicada');
assert(ev.measurements.every(m=>catalog.has(variantKey(m.variant))),'medição de variante fora do catálogo');
// Existing sourced data are preserved: every legacy metric still has the same score, date and URL.
for(const m of ranking.metrics){const hit=measurementsFor(ev,m.model).find(x=>x.score===m.score&&x.date===m.date&&x.sourceUrl===m.source&&x.reasoning===m.reasoning);assert(hit,m.model+' '+m.benchmark)}
// Capabilities are separate: only the primary-source record carries reasoning, tools and limits.
for(const c of ev.capabilities){if(c.status==='não verificado')assert(!c.reasoning&&!c.tools&&!c.constraints);else assert(c.source&&c.url&&(c.reasoning||c.tools||c.constraints))}
assert.equal(ev.capabilities.filter(c=>c.status==='documentado').length,26);assert.equal(ev.capabilities.find(c=>c.variant==='Gemini Titanium').status,'parcial');
assert(ev.capabilities.every(c=>!/secund[aá]ri|datacamp|openrouter/i.test([c.reasoning,c.tools,c.constraints].join(' '))),'fonte secundária na ficha');
// No inheritance between variants or families.
assert.equal(measurementsFor(ev,'GPT-6.2').length,0);
assert.equal(measurementsFor(ev,'gpt 6.2 sol').length,measurementsFor(ev,'GPT-6.2 Sol').length);assert(measurementsFor(ev,'GPT-6.2 Sol').length>0);
assert.equal(coverage(ev,'Solar Mini 4.5').measured,0);assert(coverage(ev,'Mistral 5 Flash').measured>5);assert(coverage(ev,'GPT-6.3 Astra').measured>0);
// Not measured is never reported as a score, and incomparable effort levels are blocked.
const aa='artificial-analysis-intelligence-index-5-1';
assert(ev.measurements.filter(m=>m.benchmarkId===aa&&m.variant==='Claude Sonnet 5.5').length===1);
let r=compareVariants(ev,'Claude Fable 5.2','Solar Mini 4.5',aa);assert.equal(r.status,'lado-sem-medicao');assert.deepEqual(r.right,[]);assert.match(r.message,/não indica desempenho baixo/);
r=compareVariants(ev,'Beam 1.0','Solar Mini 4.5',aa);assert.equal(r.status,'sem-medicao');
r=compareVariants(ev,'Claude Fable 5.2','GPT-6.3 Astra',aa);assert.equal(r.status,'comparavel');assert.equal(r.pairs[0][0].reasoning,'max');
r=compareVariants(ev,'Claude Fable 5.2','Gemini 4 Neon',aa);assert.equal(r.status,'esforco-diferente');assert(r.left[0].reasoning!==r.right[0].reasoning);
const lb='livebench-2-0-geral';r=compareVariants(ev,'Gemini 4 Neon','GPT-6.3 Astra',lb);assert.equal(r.status,'esforco-nao-informado');
{const w=ev.measurements.filter(m=>m.benchmarkId==='webdev-arena'),a=w.find(m=>m.variant==='Claude Opus 5.5'),b=w.find(m=>m.variant==='Claude Sonnet 5.5');r=compareVariants(ev,a.variant,b.variant,'webdev-arena');assert.equal(r.status,a.reasoning===b.reasoning?'comparavel':'esforco-diferente');}
const pair=ev.measurements.find(m=>m.benchmarkId===aa&&m.reasoning==='xhigh'&&m.variant!=='Claude Fable 5.2');
const same=ev.measurements.find(m=>m.benchmarkId===aa&&m.reasoning===pair.reasoning&&m.variant!==pair.variant);
r=compareVariants(ev,pair.variant,same.variant,aa);assert.equal(r.status,'comparavel');assert.equal(r.pairs.length,1);
assert.equal(compareVariants(ev,'Gemini Helium','gemini-helium',aa).status,'mesma');
// Different benchmark versions are separate benchmarks, never merged.
assert(new Set(ev.benchmarks.map(b=>b.id)).size===ev.benchmarks.length);
console.log(`OK: ${ev.measurements.length} medições, ${ev.benchmarks.length} benchmarks, ${ev.sources.length} fontes; rastreio, variantes exatas e comparabilidade`);
