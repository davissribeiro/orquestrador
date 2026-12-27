// v1.3: the first plan is only the scope step; "Reavaliação do plano" inserts a review step at the current point; the plan of a
// scope or review summary keeps what was done and replaces only what was not started; editable closing request.
import assert from 'node:assert/strict';
import {scopePlan, addReview, SCOPE_TITLE, updateStep, validPlan, schedule, textHash} from '../js/planner.js';
import {buildStepPrompt, closingRequest, effectiveClose, extractPlan, PLAN_HEADING} from '../js/prompts.js';
import {planFromMarkdown} from '../js/plan-md.js';
import {applyScopePlan} from '../js/plan-merge.js';
import {detectComplexity} from '../js/recommend.js';
let ok = 0; const t = (name, fn) => { fn(); ok++; console.log('ok', name); };
const done = (plan, id, result) => updateStep(plan, id, {state: 'Conclu\u00edda', result}).plan;
const md = steps => steps.map((x, i) => `## Etapa ${i + 1}: ${x[0]}\n- Objetivo: ${x[0]}\n- Depende de: ${x[1] || 'nenhuma etapa'}\n- Dificuldade: Intermedi\u00e1ria`).join('\n\n');

t('primeiro plano tem só a etapa de escopo, fixa', () => {
  const p = scopePlan('Budgex');
  assert.equal(p.steps.length, 1); assert.equal(p.steps[0].title, SCOPE_TITLE);
  assert.equal(SCOPE_TITLE, 'Definir escopo, requisitos, crit\u00e9rios de aceite e etapas');
  assert.equal(p.steps[0].planStep, 'sim'); assert.equal(p.steps[0].anchor, 'sim'); assert.ok(validPlan(p));
});
t('etapa de planejamento é sempre complexa, mesmo com dificuldade vinda do plano', () => {
  assert.equal(detectComplexity({planStep: 'sim', complexity: 'medium', title: 'x'}).level, 'complex');
});
t('plano do resumo da etapa 1: etapa 1 é a própria, sem dependência vira depois dela', () => {
  let p = scopePlan('x'); const sid = p.steps[0].id;
  p = done(p, sid, 'resumo');
  const r = planFromMarkdown(md([[SCOPE_TITLE], ['Base de esp\u00e9cies', 'etapa 1'], ['App Android', 'etapa 2'], ['Testes']]), []);
  assert.ok(!r.error, r.error);
  const m = applyScopePlan(p, sid, r.plan);
  assert.ok(!m.error, m.error); assert.equal(m.plan.steps.length, 4);
  const by = Object.fromEntries(m.plan.steps.map(x => [x.title, x]));
  assert.equal(by[SCOPE_TITLE].result, 'resumo'); assert.equal(by[SCOPE_TITLE].complexity || '', '');
  assert.deepEqual(by['Base de esp\u00e9cies'].deps, [sid]); assert.deepEqual(by['Testes'].deps, [sid]);
  assert.deepEqual(by['App Android'].deps, [by['Base de esp\u00e9cies'].id]);
  assert.ok(validPlan(m.plan));
});
let P, ids;
t('reavaliação entra depois do que foi feito e antes das não iniciadas', () => {
  let p = scopePlan('x'); const sid = p.steps[0].id; p = done(p, sid, 'escopo');
  const r = planFromMarkdown(md([[SCOPE_TITLE], ['A', 'etapa 1'], ['B', 'etapa 2'], ['C', 'etapa 3']]), []);
  p = applyScopePlan(p, sid, r.plan).plan;
  const id = n => p.steps.find(x => x.title === n).id;
  p = done(p, id('A'), 'feito A');
  const rv = addReview(p); assert.ok(!rv.error, rv.error); assert.ok(rv.id && !rv.existing);
  const q = rv.plan, by = Object.fromEntries(q.steps.map(x => [x.title, x])), R = q.steps.find(x => x.id === rv.id);
  assert.equal(R.planStep, 'sim'); assert.match(R.title, /^Reavaliar escopo/);
  assert.deepEqual(R.deps, [by.A.id]);
  assert.ok(by.B.deps.includes(R.id)); assert.ok(by.C.deps.includes(R.id));
  const sc = schedule(q.steps); assert.ok(sc.order.indexOf(R.id) < sc.order.indexOf(by.B.id));
  assert.equal(addReview(q).id, R.id, 'reavaliação em aberto não é duplicada'); assert.ok(addReview(q).existing);
  P = q; ids = {R: R.id, A: by.A.id, B: by.B.id, C: by.C.id, S: sid};
});
t('prompt da reavaliação traz o que foi feito e as não iniciadas; pede só as etapas que faltam', () => {
  const pr = buildStepPrompt({name: 'Budgex'}, P, ids.R, []);
  assert.match(pr, /feito A/); assert.match(pr, /escopo/);
  assert.match(pr, /Etapas ainda n\u00e3o iniciadas do plano atual[\s\S]*- B/);
  assert.match(pr, new RegExp(PLAN_HEADING)); assert.match(pr, /N\u00e3o repita as etapas j\u00e1 feitas/);
  assert.match(pr, /N\u00e3o se indique por padr\u00e3o/);
});
t('plano do resumo da reavaliação: mantém o feito, troca as não iniciadas, aproveita título igual', () => {
  let q = updateStep(P, ids.B, {modelId: 'm1', notes: 'nota B'}).plan;
  q = done(q, ids.R, 'reavaliado');
  const r = planFromMarkdown(md([['Reavaliar escopo, requisitos, crit\u00e9rios de aceite e etapas'], ['B', 'etapa 1'], ['D', 'etapa 2'], ['A']]), []);
  const m = applyScopePlan(q, ids.R, r.plan); assert.ok(!m.error, m.error);
  const titles = m.plan.steps.map(x => x.title);
  assert.ok(titles.includes(SCOPE_TITLE) && titles.includes('A') && titles.includes('B') && titles.includes('D'));
  assert.ok(!titles.includes('C')); assert.deepEqual(m.dropped.sort(), ['B', 'C']);
  assert.equal(titles.filter(x => x === 'A').length, 1, 'etapa feita repetida pela IA não duplica');
  const B = m.plan.steps.find(x => x.title === 'B'); assert.equal(B.modelId, 'm1'); assert.equal(B.notes, 'nota B'); assert.deepEqual(B.deps, [ids.R]);
  assert.equal(m.plan.steps.find(x => x.title === 'A').result, 'feito A');
  assert.ok(validPlan(m.plan));
});
t('pedido de fechamento: pede o plano na etapa de escopo e pode ser editado', () => {
  const p = scopePlan('x'), id = p.steps[0].id;
  assert.match(closingRequest(p, id), /PLANO DO PROJETO/);
  const q = updateStep(p, id, {closeCustom: 'FECHAR ETAPA agora'}).plan;
  assert.equal(effectiveClose(q, id), 'FECHAR ETAPA agora'); assert.equal(effectiveClose(p, id), closingRequest(p, id));
  assert.ok(validPlan(q));
});
t('hash do plano aplicado é estável', () => { assert.equal(textHash('abc'), textHash('abc')); assert.notEqual(textHash('abc'), textHash('abd')); });
console.log(`v13: ${ok} grupos OK`);
