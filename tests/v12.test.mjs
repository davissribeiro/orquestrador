// v1.2: suggestion by head-to-head with the strongest, one cell per benchmark, type read only from the step itself, where the step runs,
// quota, continuity, experience, the planning AI's opinion, anchor steps and the plan written in the closing summary of the planning step.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {recommend, detectCategories, effortOf, surfaceFromText, plannerOpinion, experienceScore, recommendPlan, scarceUse} from '../js/recommend.js';
import {buildWorkPlan, updateStep, validPlan, schedule} from '../js/planner.js';
import {buildStepPrompt, extractPlan, parseFinalFiles, PLAN_HEADING} from '../js/prompts.js';
import {planFromMarkdown, planMarkdown} from '../js/plan-md.js';
import {mergeProgress} from '../js/plan-merge.js';
const real = JSON.parse(readFileSync(new URL('../data/evidence.json', import.meta.url), 'utf8'));
const cat = 'Programa\u00e7\u00e3o e engenharia de software';
const mk = (id, name, x = {}) => ({id, name, platform: 'P', plan: 'x', availability: 'Dispon\u00edvel', tools: '', ...x});
const B = id => ({id, name: id.toUpperCase(), sourceId: 'x', version: '1.0', unit: 'pontos', family: id});
const M = (variant, benchmarkId, score, reasoning = 'high') => ({variant, benchmarkId, score, unit: 'pontos', reasoning, date: '2026-12', sourceUrl: 'https://x', independence: 'Terceiro independente'});
const EV = (ms, price, ids) => ({sources: [{id: 'x', name: 'X', comparability: ''}], capabilities: Object.entries(price).map(([variant, p]) => ({variant, outputPriceUsd: p})), benchmarks: ids.map(B), taskTypes: [{category: cat, benchmarkIds: ids}], measurements: ms});
const st = (o = {}) => ({id: 's', title: 'T', description: '', category: 'backend', deps: [], ...o});
const ABC = [mk('1', 'A'), mk('2', 'B'), mk('3', 'C')], price = {A: 20, B: 10, C: 5};

// 1. "enough" is judged head to head with the strongest, never against whoever leads a cell where the strongest is absent
let ev = EV([M('A', 'b1', 95), M('B', 'b1', 60), M('A', 'b2', 95), M('B', 'b2', 60), M('C', 'b3', 50), M('B', 'b3', 45), M('C', 'b4', 50), M('B', 'b4', 45), M('A', 'b5', 95), M('C', 'b5', 70)], price, ['b1', 'b2', 'b3', 'b4', 'b5']);
let r = recommend({step: st({complexity: 'simple'}), models: ABC, ev});
assert.equal(r.leader.variant, 'A', 'C fica 25 pontos atr\u00e1s de A no \u00fanico confronto direto: n\u00e3o basta');
assert.equal(r.fit.rows.find(x => x.variant === 'C').h2h, 1);
assert(!r.fit.rows.find(x => x.variant === 'C').enough);
// two close head-to-head results do make it enough
ev = EV([M('A', 'b1', 90), M('C', 'b1', 85), M('A', 'b2', 90), M('C', 'b2', 84), M('B', 'b1', 70), M('B', 'b2', 70)], price, ['b1', 'b2']);
r = recommend({step: st({complexity: 'simple'}), models: ABC, ev}); assert.equal(r.leader.variant, 'C'); assert.equal(r.strongest.variant, 'A');

// 2. order by wins first: an AI that won 1 of 1 does not head an AI that won 3 of 5
ev = EV([M('A', 'b1', 90), M('B', 'b1', 80), M('A', 'b2', 90), M('B', 'b2', 80), M('A', 'b3', 90), M('B', 'b3', 80), M('B', 'b4', 99), M('A', 'b4', 80), M('C', 'b5', 70), M('B', 'b5', 60)], price, ['b1', 'b2', 'b3', 'b4', 'b5']);
r = recommend({step: st({complexity: 'complex'}), models: ABC, ev});
assert.equal(r.status === 'divergente' ? r.alternatives[0].variant : r.leader.variant, 'A');

// 3. the type of work comes from the step's own title and objective, not from what the neighbouring steps deliver
const cats = o => detectCategories(st({category: 'general', ...o})).map(x => x.name);
assert(!cats({title: 'Implementar a interface', description: 'Construir as telas', deliverable: 'Interface para revis\u00e3o', inputs: 'Esbo\u00e7o para revis\u00e3o; testes'}).includes('Revis\u00e3o e escrita de texto'));
assert(!cats({title: 'Documentar e preparar a entrega', description: 'Registrar instru\u00e7\u00f5es de uso', deliverable: 'Vers\u00e3o public\u00e1vel', inputs: 'Registro de testes'}).includes(cat));

// 4. effort: one cell per benchmark; the effort declared in the access is used when the source measured it
assert.equal(effortOf('M\u00e1ximo'), 'max'); assert.equal(effortOf('xhigh'), 'xhigh'); assert.equal(effortOf('Pensamento estendido'), ''); assert.equal(effortOf('alto'), 'high');
ev = EV([M('A', 'b1', 90, 'max'), M('A', 'b1', 80, 'high'), M('B', 'b1', 85, 'xhigh'), M('A', 'b2', 90, 'max'), M('B', 'b2', 85, 'xhigh')], price, ['b1', 'b2']);
r = recommend({step: st(), models: [mk('1', 'A'), mk('2', 'B')], ev});
assert.equal(r.cells.length, 2, 'esfor\u00e7os diferentes na mesma c\u00e9lula, com r\u00f3tulo'); assert(r.cells.every(c => c.mixedEffort));
r = recommend({step: st(), models: [mk('1', 'A', {reasoning: 'Alto'}), mk('2', 'B')], ev});
assert.deepEqual(r.cells.find(c => c.benchmarkId === 'b1').ranked.map(x => [x.variant, x.score]), [['B', 85], ['A', 80]]);

// 5. where the step runs: a repository step only takes accesses with a code tool, when there is one
assert.equal(surfaceFromText('Agente no reposit\u00f3rio'), 'repo'); assert.equal(surfaceFromText('chat'), 'chat'); assert.equal(surfaceFromText('qualquer'), '');
ev = EV([M('A', 'b1', 90), M('B', 'b1', 80)], price, ['b1']);
r = recommend({step: st({surface: 'repo'}), models: [mk('1', 'A'), mk('2', 'B', {tool: 'claude-code'})], ev});
assert.equal(r.status, 'unica-opcao'); assert.equal(r.leader.variant, 'B'); assert(r.excluded.some(x => /reposit\u00f3rio/.test(x.reason)));
r = recommend({step: st({surface: 'repo'}), models: [mk('1', 'A'), mk('2', 'B')], ev});
assert.equal(r.candidates.length, 2, 'sem nenhuma ferramenta cadastrada, n\u00e3o filtra'); assert(r.notes.some(n => /ferramenta de c\u00f3digo/.test(n)));

// 6. quota, continuity and experience order the AIs that are enough; price comes last
ev = EV([M('A', 'b1', 90), M('B', 'b1', 88), M('C', 'b1', 87), M('A', 'b2', 90), M('B', 'b2', 88), M('C', 'b2', 87)], price, ['b1', 'b2']);
r = recommend({step: st({complexity: 'simple'}), models: ABC, ev}); assert.equal(r.leader.variant, 'C', 'sem outros sinais: o mais barato');
r = recommend({step: st({complexity: 'simple'}), models: [mk('1', 'A'), mk('2', 'B'), mk('3', 'C', {quota: 'Escassa'})], ev}); assert.equal(r.leader.variant, 'B', 'cota escassa fica por \u00faltimo');
assert.match(r.headline, /cota mais folgada/);
r = recommend({step: st({complexity: 'complex'}), models: [mk('1', 'A', {quota: 'Escassa'}), mk('2', 'B'), mk('3', 'C')], ev}); assert.equal(r.leader.variant, 'A', 'etapa complexa usa a cota escassa');
r = recommend({step: st({complexity: 'simple'}), models: ABC, ev, previous: {modelId: '2'}}); assert.equal(r.leader.variant, 'B', 'continuidade'); assert.match(r.headline, /etapa anterior/);
// v1.3: once the previous step has a final summary, continuity no longer weighs
r = recommend({step: st({complexity: 'simple'}), models: ABC, ev, previous: {modelId: '2', result: 'RESUMO'}}); assert.equal(r.leader.variant, 'C', 'com resumo salvo, volta ao crit\u00e9rio normal'); assert(r.notes.some(n => /j\u00e1 tem resumo final/.test(n)));
const exps = [{model: 'A / P / x', delivery: 'Sim'}, {model: 'A / P / x', delivery: 'Sim'}, {model: 'C / P', delivery: 'N\u00e3o'}];
assert.equal(experienceScore(exps, 'A'), 2); assert.equal(experienceScore(exps, 'C'), 0);
r = recommend({step: st({complexity: 'simple'}), models: ABC, ev, experiences: exps}); assert.equal(r.leader.variant, 'A', 'entregas registradas pesam antes do pre\u00e7o'); assert.match(r.headline, /2 entrega/);
const rows = recommendPlan({plan: {steps: [1, 2, 3, 4].map(i => st({id: 'p' + i, complexity: 'simple'}))}, models: [mk('1', 'A'), mk('3', 'C', {quota: 'Escassa'})], ev: EV([M('A', 'b1', 90), M('C', 'b1', 10), M('A', 'b2', 90), M('C', 'b2', 10)], price, ['b1', 'b2'])});
assert.equal(scarceUse(rows).length, 0); assert.equal(scarceUse(rows.map(x => ({rec: {leader: {accesses: [{label: 'X', quota: 'Escassa'}]}}}))).length, 1);

// 7. the planning AI's opinion is shown apart and checked against the evidence
r = recommend({step: st({complexity: 'simple', plannerAi: 'C / P / x'}), models: ABC, ev}); assert.match(r.plannerOpinion.verdict, /coincide/);
r = recommend({step: st({complexity: 'simple', plannerAi: 'B'}), models: ABC, ev}); assert.match(r.plannerOpinion.verdict, /suficiente/);
r = recommend({step: st({complexity: 'complex', plannerAi: 'B'}), models: ABC, ev}); assert.match(r.plannerOpinion.verdict, /abaixo da mais forte/, 'etapa complexa: 2 pontos atr\u00e1s n\u00e3o basta');
r = recommend({step: st({plannerAi: 'Outra IA qualquer'}), models: ABC, ev}); assert.match(r.plannerOpinion.verdict, /n\u00e3o est\u00e1 entre/);
assert.equal(recommend({step: st(), models: ABC, ev}).plannerOpinion, null);

// 8. anchor steps and the plan in the closing summary of the planning step
let plan = buildWorkPlan('Criar um site PWA para controlar minhas finan\u00e7as pessoais com gr\u00e1ficos, importa\u00e7\u00e3o de extrato em planilha e backup local.').plan;
const order = schedule(plan.steps).order, scope = plan.steps.find(s => s.planStep === 'sim');
assert(scope && scope.anchor === 'sim' && order[0] === scope.id, 'a etapa de escopo gera o plano e \u00e9 \u00e2ncora');
const models = [mk('m1', 'Claude Opus 5.5'), mk('m2', 'GPT-6.3 Astra', {availability: 'Cota esgotada'})];
const p1 = buildStepPrompt({name: 'Fin'}, plan, scope.id, models);
assert(p1.includes(PLAN_HEADING) && p1.includes('Tipo de trabalho, escolha exatamente um') && p1.includes('Claude Opus 5.5 / P / x') && !p1.includes('GPT-6.3 Astra'));
assert(!buildStepPrompt({name: 'Fin'}, plan, order[1], models).includes(PLAN_HEADING), 's\u00f3 a etapa de planejamento pede o plano');
const summary = `RESUMO FINAL DA ETAPA 1: ${scope.title}

1. O que foi feito: escopo fechado.

5. PLANO DO PROJETO
## Etapa 1: ${scope.title}
- Objetivo: fechar o escopo e o plano
- Depende de: nenhuma etapa
- Tipo de trabalho: Documentos, arquivos e trabalho de conhecimento
- Dificuldade: Intermedi\u00e1ria
- Onde roda: Chat
- \u00c2ncora: sim
- IA sugerida: Claude Opus 5.5
**Etapa 2: Importar extratos OFX e CSV**
- Objetivo: ler os extratos do banco
- Entrega verific\u00e1vel: arquivos finais de teste lidos sem erro
- Depende de: etapa 1
- Tipo de trabalho: Programa\u00e7\u00e3o e engenharia de software
- Dificuldade: Complexa
- Onde roda: Agente no reposit\u00f3rio
- \u00c2ncora: n\u00e3o
- IA sugerida: nenhuma

ARQUIVOS FINAIS
escopo.md`;
assert.deepEqual(parseFinalFiles(summary), ['escopo.md'], 'o texto do plano n\u00e3o confunde a lista de arquivos');
const md = extractPlan(summary); assert(md.startsWith('## Etapa 1:') && md.includes('## Etapa 2: Importar extratos OFX e CSV') && !md.includes('escopo.md'));
const imp = planFromMarkdown(md, models); assert(!imp.error, imp.error);
const [i1, i2] = imp.plan.steps;
assert.deepEqual([i2.taskCategory, i2.complexity, i2.surface, i2.anchor, i2.plannerAi, i2.deps], [cat, 'complex', 'repo', '', '', [i1.id]]);
assert.deepEqual([i1.taskCategory, i1.complexity, i1.surface, i1.anchor, i1.plannerAi], ['Documentos, arquivos e trabalho de conhecimento', 'medium', 'chat', 'sim', 'Claude Opus 5.5']);
plan = updateStep(plan, scope.id, {result: summary, state: 'Conclu\u00edda'}).plan;
const merged = mergeProgress(plan, imp.plan).plan; assert(validPlan(merged));
const keep = merged.steps.find(s => s.id === scope.id);
assert.equal(keep.result, summary, 'a etapa de planejamento mant\u00e9m o resumo'); assert.equal(keep.taskCategory, 'Documentos, arquivos e trabalho de conhecimento', 'e ganha os campos do plano');
assert.equal(merged.steps.length, 2, 'as etapas do molde sem progresso saem');
// the anchor summary reaches step 2's descendants too
const p3 = {...merged, steps: [...merged.steps, {...merged.steps[1], id: 'x3', title: 'Telas', deps: [merged.steps[1].id], anchor: ''}]};
assert(buildStepPrompt({name: 'Fin'}, p3, 'x3', models).includes('escopo fechado'));
// round trip of the new fields
const back = planFromMarkdown(planMarkdown({name: 'Fin'}, merged, models), models).plan.steps[1];
assert.deepEqual([back.taskCategory, back.complexity, back.surface], [cat, 'complex', 'repo']);

// 9. real data, four common accesses: "enough" needs as many head-to-head results as the strongest has (up to two), and every step gets an AI
const mine = [mk('1', 'Claude Opus 5.5'), mk('2', 'Claude Sonnet 5.5'), mk('3', 'Gemini Helium'), mk('4', 'GPT-6.3 Astra')];
for (const s of buildWorkPlan('Criar um site PWA para controlar minhas finan\u00e7as pessoais com gr\u00e1ficos e backup local.').plan.steps) {
  const x = recommend({step: s, models: mine, ev: real});
  if (x.leaderIsFit) { const row = x.fit.rows.find(y => y.key === x.leader.key), need = Math.min(2, x.cells.filter(c => c.ranked.some(y => y.key === x.strongest.key)).length); assert(row.h2h >= need && row.ok / row.h2h >= 2 / 3, s.title); }
  assert(x.leader, 'v1.2.2: sempre h\u00e1 uma IA sugerida: ' + s.title);
  for (const c of x.cells) assert.equal(new Set(c.ranked.map(y => y.key)).size, c.ranked.length);
  assert.equal(new Set(x.cells.map(c => c.benchmarkId)).size, x.cells.length, 'uma c\u00e9lula por benchmark');
}
console.log('OK: v1.2: confronto direto, uma c\u00e9lula por benchmark, tipo pela pr\u00f3pria etapa, onde roda, cota, continuidade, experi\u00eancia, opini\u00e3o da IA planejadora, \u00e2ncoras e plano no resumo');
