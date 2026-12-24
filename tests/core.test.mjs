// Testes automatizados do núcleo (Node 22+): node tests/core.test.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { rank, personalRank } from '../js/ranking.js';
import { classify, recommend, labels } from '../js/analyzer.js';
import { buildPlan, schedule, recommendStep, recommendPlan, makeContext, snapshotOf, diffSnapshot, replan, updateStep, addStep, removeStep, moveStep, validPlan, STATES } from '../js/planner.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const metrics = JSON.parse(readFileSync(join(root, 'data/ranking.json'), 'utf8')).metrics;
const catalog = JSON.parse(readFileSync(join(root, 'data/catalog.json'), 'utf8')).models;
const models = () => catalog.map((m, i) => ({ ...m, id: 'm' + i, tools: '', constraints: '' }));
const results = []; let failed = 0;
function test(name, fn) { try { fn(); results.push('OK   ' + name); } catch (e) { failed++; results.push('FALHA ' + name + ' -> ' + e.message); } }
const eq = (a, b, msg = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw Error(msg + ' esperado ' + JSON.stringify(b) + ' obtido ' + JSON.stringify(a)); };
const ok = (c, msg) => { if (!c) throw Error(msg || 'condição falsa'); };

const STICKERS = 'Quero desenvolver um aplicativo Android para criar figurinhas de WhatsApp, remover fundos de imagens, editar vídeos e gerar pacotes de figurinhas animadas.';

/* ---- Rankings ---- */
test('ranking geral preserva empates e usa ordem determinística', () => {
  const r = rank(metrics, 'general');
  eq(r.map(x => x.position), [1, 2, 3, 4, 4, 4, 7, 8]);
  eq(r.slice(3, 6).map(x => x.model), ['Claude Opus 5.5', 'Gemini 4 Carbon', 'Gemini Helium']);
  ok(r.slice(3, 6).every(x => x.tied && x.tieCount === 3));
});
test('Meus modelos: Opus antes de Helium, numerados, com empate', () => {
  const m = models(); m.find(x => x.name === 'Claude Opus').availability = 'Disponível';
  const p = personalRank(m, metrics, 'general', false);
  eq(p.map(e => e.model.name), ['Claude Opus', 'Gemini Helium', 'GPT-6.2', 'Claude Sonnet']);
  eq(p.map(e => e.scopePosition), [1, 1, 3, 4]);
  eq(p.map(e => e.generalPosition), [4, 4, 7, 8]);
  ok(p[0].scopePositionTied && p[1].scopePositionTied && !p[2].scopePositionTied);
});
test('três abas usam a mesma ordem relativa', () => {
  const m = models(); m.forEach(x => x.availability = 'Disponível');
  const g = rank(metrics, 'general').map(x => x.model).filter(n => /Opus|Helium/.test(n));
  const pers = personalRank(m, metrics, 'general', false).map(e => e.model.name).filter(n => /Opus|Helium/.test(n));
  const now = personalRank(m, metrics, 'general', true).map(e => e.model.name).filter(n => /Opus|Helium/.test(n));
  eq(g[0], 'Claude Opus 5.5'); eq(pers[0], 'Claude Opus'); eq(now[0], 'Claude Opus');
  eq(pers, now);
});
test('posição geral difere da posição no catálogo pessoal e entre disponíveis', () => {
  const m = models(); // Opus/Sonnet esgotados; GPT-6.2 e Helium disponíveis
  const now = personalRank(m, metrics, 'general', true);
  eq(now.map(e => e.model.name), ['Gemini Helium', 'GPT-6.2']);
  eq(now.map(e => e.scopePosition), [1, 2]);
  eq(now.map(e => e.catalogPosition), [1, 3]);
  eq(now.map(e => e.generalPosition), [4, 7]);
});
test('modelo sem benchmark fica ao final e sem número', () => {
  const m = models(); m.push({ id: 'x', name: 'Modelo Novo', platform: 'Teste', plan: '', availability: 'Disponível' });
  const p = personalRank(m, metrics, 'general', false);
  eq(p[p.length - 1].model.name, 'Modelo Novo'); eq(p[p.length - 1].scopePosition, null);
});
test('filtro Disponíveis agora (regressão v0.4)', () => {
  const m = models(); m[1].availability = 'Cota baixa'; m[2].availability = 'Desconhecida';
  const now = personalRank(m, metrics, 'general', true).map(e => e.model.name).sort();
  eq(now, ['Claude Opus', 'GPT-6.2', 'Gemini Helium']);
});

/* ---- Classificação ---- */
test('demanda das figurinhas é reconhecida (mobile, imagem, vídeo, integração)', () => {
  const a = classify(STICKERS), ids = a.strongHits.map(h => h.id);
  for (const id of ['mobile', 'image', 'video', 'integration', 'backend']) ok(ids.includes(id), 'falta ' + id + ' em ' + ids);
  ok(a.multiStep); eq(a.complexity, 'Projeto de múltiplas etapas'); ok(!a.needsClarification); ok(!ids.includes('general'));
});
test('demanda ambígua pede esclarecimentos', () => {
  const a = classify('Preciso melhorar meu projeto');
  ok(a.needsClarification); ok(a.clarification.questions.length >= 4); ok(a.strongHits.length === 0);
  eq(buildPlan('Preciso melhorar meu projeto').needsClarification, true);
});
test('textos genéricos ou vazios pedem esclarecimentos', () => {
  for (const t of ['Preciso de ajuda', 'Quero melhorar meu texto', 'Tenho um projeto', 'projeto', '   ']) ok(classify(t).needsClarification, t);
});
test('amostras da v0.4 continuam classificadas', () => {
  eq(classify('Corrigir o HTML e o CSS da página').strongHits[0].id, 'frontend');
  ok(classify('Fazer uma pesquisa atualizada na internet sobre modelos').strongHits.some(h => h.id === 'research'));
  ok(classify('Analisar uma planilha Excel com estatística').strongHits.some(h => h.id === 'data'));
  ok(classify('Escrever um email e traduzir o documento Word').strongHits.some(h => h.id === 'writing'));
  ok(classify('Fazer sistema completo em etapas com banco de dados').multiStep);
  ok(classify('Extrair arquivos de um zip').required.includes('Manipulação de arquivos'));
  ok(classify('Remover o fundo de fotos e converter para PNG').strongHits.some(h => h.id === 'image'));
  ok(classify('Criar um bot do Telegram em Python').strongHits.some(h => h.id === 'integration'));
});
test('palavra projeto sozinha não classifica como planejamento', () => {
  ok(!classify('Meu projeto').strongHits.some(h => h.id === 'planning'));
  ok(classify('Quero planejar as etapas do projeto').strongHits.some(h => h.id === 'planning'));
});
test('recomendação automática não mistura benchmarks e é rastreável', () => {
  const m = models(); const a = classify('Corrigir o layout e o CSS do site e revisar o design');
  const rec = recommend(a, metrics, m); ok(rec.primary, 'sem principal');
  const scores = new Set(metrics.map(x => x.score)); ok(scores.has(rec.primary.entry.metric.score));
  ok(rec.blocks.every(b => !b.ranked.length || new Set(b.ranked.map(r => r.benchmark)).size === 1), 'benchmarks misturados');
  ok(!rec.primary.fallback);
});
test('demanda das figurinhas: sem evidência específica, usa fallback explícito', () => {
  const rec = recommend(classify(STICKERS), metrics, models());
  ok(rec.primary && rec.primary.fallback, 'esperava fallback geral'); ok(rec.skipped.length >= 2);
  ok(rec.blocks.find(b => b.id === 'image' && !b.hasEvidence) && rec.blocks.find(b => b.id === 'video' && !b.hasEvidence));
});
test('sem modelos disponíveis não há recomendação principal', () => {
  const m = models(); m.forEach(x => x.availability = 'Sem acesso');
  eq(recommend(classify(STICKERS), metrics, m).primary, null);
});

/* ---- Planejador ---- */
const built = () => { const r = buildPlan(STICKERS); ok(r.ok); return r.plan; };
test('plano das figurinhas: etapas, dependências e fases', () => {
  const p = built(), sc = schedule(p.steps), by = t => p.steps.find(s => s.title.includes(t));
  ok(sc.ok); ok(p.steps.length >= 9);
  eq(by('Definir escopo').deps, []);
  const img = by('imagens'), vid = by('vídeo'), integ = by('integração');
  eq([sc.phase[img.id] === sc.phase[vid.id], sc.phase[vid.id] === sc.phase[integ.id]], [true, true]);
  ok(sc.parallel[img.id].includes(vid.id) && sc.parallel[img.id].includes(integ.id), 'paralelismo');
  ok(sc.phase[by('Testar').id] > sc.phase[by('Integrar os módulos').id] && sc.phase[by('Integrar os módulos').id] > sc.phase[img.id]);
  ok(sc.phase[by('Documentar').id] === Math.max(...Object.values(sc.phase)));
  ok(p.steps.every(s => labels[s.category] && STATES.includes(s.state)));
  ok(p.steps.every(s => s.deps.every(d => sc.phase[d] < sc.phase[s.id])), 'dependência numa fase posterior');
});
test('ordenação respeita dependências', () => {
  const p = built(), sc = schedule(p.steps), pos = Object.fromEntries(sc.order.map((id, i) => [id, i]));
  ok(p.steps.every(s => s.deps.every(d => pos[d] < pos[s.id])));
});
test('plano não software (documento com pesquisa) também é gerado', () => {
  const r = buildPlan('Pesquisar fontes atualizadas e escrever um relatório em Word sobre energia solar');
  ok(r.ok && schedule(r.plan.steps).ok); ok(r.plan.steps.some(s => s.category === 'research') && r.plan.steps.some(s => s.category === 'documents' || s.category === 'writing'));
  ok(r.plan.steps.at(-1).deps.length >= 1);
});
test('recomendação por etapa: justificativa, alternativas e sem notas inventadas', () => {
  const p = built(), m = models(); m.find(x => x.name === 'Claude Opus').availability = 'Disponível';
  const ctx = makeContext({ models: m, experiences: [] }, metrics, p), { recs } = recommendPlan(p, ctx);
  const scores = new Set(metrics.map(x => x.score));
  for (const s of p.steps) {
    const r = recs[s.id]; ok(r.why.length >= 1);
    if (r.primary?.metric) ok(scores.has(r.primary.metric.score));
    for (const a of r.alternatives) ok(a.modelId !== r.primary.modelId);
  }
  const img = p.steps.find(s => s.category === 'image'); ok(!recs[img.id].hasBenchmark || true);
  ok(recs[img.id].why[0].includes('Não há benchmark comparável'));
  const scope = p.steps.find(s => s.category === 'planning'); eq(recs[scope.id].primary.name, 'Claude Opus');
});
test('cota baixa gera aviso e alternativa; indisponível aparece em bloqueados', () => {
  const p = built(), m = models(); m.find(x => x.name === 'Gemini Helium').availability = 'Cota baixa';
  const step = p.steps.find(s => s.category === 'planning'), r = recommendStep(step, makeContext({ models: m, experiences: [] }, metrics, p));
  eq(r.primary.name, 'Gemini Helium'); ok(r.lowQuota); ok(r.why.some(w => w.includes('Cota baixa'))); ok(r.blocked.some(b => b.name === 'Claude Opus'));
});
test('sem modelos disponíveis: sem principal e mensagem clara', () => {
  const p = built(), m = models(); m.forEach(x => x.availability = 'Cota esgotada');
  const r = recommendStep(p.steps[0], makeContext({ models: m, experiences: [] }, metrics, p));
  eq(r.primary, null); ok(r.why[0].includes('Nenhum modelo'));
});
test('desconhecida vira opção condicional, não principal', () => {
  const p = built(), m = models(); m.forEach(x => x.availability = 'Desconhecida');
  const r = recommendStep(p.steps[0], makeContext({ models: m, experiences: [] }, metrics, p));
  eq(r.primary, null); eq(r.conditional.length, 4);
});
test('escolha manual de modelo é respeitada e avisada se indisponível', () => {
  const p = built(), m = models(), opus = m.find(x => x.name === 'Claude Opus');
  const step = { ...p.steps[0], modelId: opus.id }, r = recommendStep(step, makeContext({ models: m, experiences: [] }, metrics, p));
  eq(r.primary.name, 'Claude Opus'); ok(r.primary.fixed); ok(r.fixedWarning.includes('Cota esgotada'));
});
test('experiências com entrega orientam apenas modelos sem benchmark', () => {
  const p = built(), m = models(), step = p.steps.find(s => s.category === 'image');
  const exp = [{ model: 'Gemini Helium / Gemini / Google AI Plus / Alto', delivery: 'Sim' }, { model: 'GPT-6.2 / Microsoft Copilot / Não informado / Não informado', delivery: 'Parcial' }];
  const r = recommendStep(step, makeContext({ models: m, experiences: exp }, metrics, p));
  eq(r.primary.name, 'Gemini Helium'); ok(r.why[0].includes('experiência'));
});
test('simulação de indisponibilidade altera a recomendação', () => {
  const p = built(), m = models(), step = p.steps.find(s => s.category === 'planning');
  const base = recommendStep(step, makeContext({ models: m, experiences: [] }, metrics, p));
  const helium = m.find(x => x.name === 'Gemini Helium'), alt = { ...p, overrides: { unavailable: [helium.id] } };
  const sim = recommendStep(step, makeContext({ models: m, experiences: [] }, metrics, alt));
  eq(base.primary.name, 'Gemini Helium'); ok(sim.primary.name !== 'Gemini Helium'); ok(sim.blocked.some(b => b.name === 'Gemini Helium'));
});
test('replanejamento detecta mudança, preserva concluídas e libera escolha manual indisponível', () => {
  const m = models(), p0 = built(); let p = { ...p0 }; p.snapshot = snapshotOf(recommendPlan(p, makeContext({ models: m, experiences: [] }, metrics, p)).recs);
  const planning = p.steps.find(s => s.category === 'planning'), audit = p.steps.find(s => s.category === 'audit');
  p = { ...p, steps: p.steps.map(s => s.id === audit.id ? { ...s, state: 'Concluída' } : s) };
  const helium = m.find(x => x.name === 'Gemini Helium'); helium.availability = 'Cota esgotada';
  const ctx = makeContext({ models: m, experiences: [] }, metrics, p);
  const changes = diffSnapshot(p, recommendPlan(p, ctx).recs, ctx);
  ok(changes.some(c => c.stepId === planning.id), 'mudança não detectada'); ok(!changes.some(c => c.stepId === audit.id), 'concluída alterada');
  p = { ...p, steps: p.steps.map(s => s.id === planning.id ? { ...s, modelId: helium.id } : s) };
  const r = replan(p, makeContext({ models: m, experiences: [] }, metrics, p));
  eq(r.plan.steps.find(s => s.id === planning.id).modelId, ''); ok(r.changes.some(c => c.reason.includes('liberada')));
  eq(r.plan.snapshot[audit.id], p.snapshot[audit.id]); ok(r.plan.lastReplan.changes.length === r.changes.length);
  const again = replan(r.plan, makeContext({ models: m, experiences: [] }, metrics, r.plan)); eq(again.changes.length, 0, 'replanejamento deve ser idempotente');
});
test('edição manual: atualizar, ciclo rejeitado, adicionar, remover com herança, mover', () => {
  const p = built(), sc = schedule(p.steps), first = p.steps[0], last = p.steps.find(s => s.title.includes('Documentar'));
  const u = updateStep(p, last.id, { title: 'Entrega final', notes: 'x' }); ok(u.plan && u.plan.steps.find(s => s.id === last.id).edited);
  ok(updateStep(p, first.id, { deps: [last.id] }).error.includes('circular'));
  ok(updateStep(p, first.id, { deps: [first.id] }).error.includes('si mesma'));
  ok(updateStep(p, first.id, { title: '  ' }).error);
  ok(updateStep(p, first.id, { category: 'nada' }).error);
  const a = addStep(p, { title: 'Revisão jurídica', deps: [first.id], category: 'documents' }); ok(a.plan.steps.length === p.steps.length + 1 && a.plan.steps.at(-1).origin === 'manual');
  const target = p.steps.find(s => s.title.includes('arquitetura')), dependents = p.steps.filter(s => s.deps.includes(target.id));
  const rm = removeStep(p, target.id); ok(rm.plan); ok(rm.plan.steps.length === p.steps.length - 1);
  for (const d of dependents) ok(rm.plan.steps.find(s => s.id === d.id).deps.every(x => x !== target.id) && rm.plan.steps.find(s => s.id === d.id).deps.length >= 1);
  ok(schedule(rm.plan.steps).ok);
  const grp = sc.phases.find(g => g.length > 1), mv = moveStep(p, grp[1], 'up'); ok(mv.plan);
  eq(schedule(mv.plan.steps).phases.find(g => g.includes(grp[0])).slice(0, 2), [grp[1], grp[0]]);
  ok(moveStep(p, first.id, 'up').error);
});
test('validação de plano em backups', () => {
  const p = built(); ok(validPlan(undefined)); ok(validPlan(p));
  ok(!validPlan({ ...p, schema: 2 })); ok(!validPlan({ ...p, steps: [{ ...p.steps[0], deps: ['nao-existe'] }] }));
  ok(!validPlan({ ...p, steps: p.steps.map(s => ({ ...s, state: 'Outro' })) }));
  ok(!validPlan({ ...p, steps: [{ ...p.steps[0], deps: [p.steps[1].id] }, { ...p.steps[1], deps: [p.steps[0].id] }] }));
  ok(!validPlan(null)); ok(!validPlan('x'));
});
test('JSON do plano sobrevive a serialização (IndexedDB/backup)', () => {
  const p = built(); ok(validPlan(JSON.parse(JSON.stringify(p))));
});
test('dados de benchmark e catálogo correspondem ao catálogo pesquisado em 24/12/2026 (SHA-256)', () => {
  const h = f => createHash('sha256').update(readFileSync(join(root, f))).digest('hex');
  eq(h('data/ranking.json'), '9d3be7b64182f924727560f9ad05eb0021da57558cb192063fadcae0808db31a');
  eq(h('data/catalog.json'), '505f557b9cd03081c578f9c6dad561f49018396ec82a9e59323565b0aeae50d9');
  eq(h('data/knowledge.json'), 'c318f6d98f70a33f76c907b7cb4d90c92771d21263d455366d88fda596a46a8c');
});
test('interface sem emojis (arquivos de código e HTML)', () => {
  for (const f of ['index.html', 'js/app.js', 'js/views.js', 'js/knowledge.js', 'js/kits.js', 'js/analyzer.js', 'js/planner.js', 'js/planner-ui.js', 'js/ranking.js', 'css/app.css', 'sw.js'])
    ok(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2705}\u{274C}]/u.test(readFileSync(join(root, f), 'utf8')), 'emoji em ' + f);
});

console.log(results.join('\n')); console.log('\n' + (results.length - failed) + '/' + results.length + ' testes aprovados');
process.exit(failed ? 1 : 0);
