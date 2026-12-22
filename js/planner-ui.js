// Interface do planejador (v0.5). Eventos por atributos data-pl, sem <form>, para não
// acionar o tratamento de formulários do app.js.
import { labels, classify } from './analyzer.js';
import { loadMetrics } from './ranking.js';
import { STATES, planCategories, schedule, makeContext, recommendPlan, snapshotOf, diffSnapshot, buildPlan, updateStep, addStep, removeStep, moveStep, replan } from './planner.js';

const ui = { editing: null, project: null };

export function mountPlanner(view, ctx) {
  const { data, esc, projectId } = ctx;
  if (ui.project !== projectId) { ui.project = projectId; ui.editing = null; }
  view.innerHTML = '<div id="planner-root"><p>Carregando planejamento...</p></div>';
  const root = view.querySelector('#planner-root');
  const project = data.projects.find(p => p.id === projectId);
  const projectText = p => [p.name, p.description].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join('\n');
  const back = '<button type="button" data-pl="back">Voltar aos projetos</button>';
  if (!project) { root.innerHTML = '<h1>Planejamento</h1><p>Projeto não encontrado.</p>' + back; root.onclick = e => { if (e.target.dataset.pl === 'back') ctx.back(); }; return; }
  loadMetrics().then(metrics => { if (root.isConnected) draw(metrics); }).catch(e => { if (root.isConnected) root.innerHTML = '<p>Não foi possível carregar a base de evidências: ' + esc(e.message) + '</p>' + back; });

  function draw(metrics) {
    const plan = project.plan;
    if (!plan) return drawGate(metrics);
    const sc = schedule(plan.steps), mctx = makeContext(data, metrics, plan), { recs, usage, warnings } = recommendPlan(plan, mctx);
    const changes = diffSnapshot(plan, recs, mctx);
    const number = Object.fromEntries(sc.order.map((id, i) => [id, i + 1]));
    const title = id => 'Etapa ' + number[id] + ' (' + esc(plan.steps.find(s => s.id === id).title) + ')';
    const when = iso => iso ? new Date(iso).toLocaleString('pt-BR') : '';
    const stepCard = id => {
      const s = plan.steps.find(x => x.id === id), r = recs[id];
      const deps = s.deps.length ? 'Depende de: ' + s.deps.map(title).join('; ') : 'Pode começar imediatamente';
      const par = sc.parallel[id].length ? '<p>Pode ocorrer em paralelo com: ' + sc.parallel[id].map(x => 'Etapa ' + number[x]).join(', ') + '</p>' : '';
      return `<article class="card step" data-step="${esc(id)}"><div class="row"><span class="tag">Etapa ${number[id]}</span><span class="tag">${esc(labels[s.category] || s.category)}</span><span class="tag">${esc(s.state)}</span>${s.origin === 'manual' ? '<span class="tag">Manual</span>' : s.edited ? '<span class="tag">Editada</span>' : ''}</div><h2>${number[id]}. ${esc(s.title)}</h2><p class="text">${esc(s.description)}</p><p>${deps}</p>${par}${ui.editing === id ? editor(s) : ''}${recMarkup(r)}${s.notes && ui.editing !== id ? `<p class="text">Notas: ${esc(s.notes)}</p>` : ''}<label>Situação<select data-pl-state="${esc(id)}">${STATES.map(x => `<option ${x === s.state ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label><div class="row"><button type="button" data-pl="edit" data-id="${esc(id)}">Editar</button><button type="button" data-pl="up" data-id="${esc(id)}">Subir</button><button type="button" data-pl="down" data-id="${esc(id)}">Descer</button><button type="button" data-pl="delete" data-id="${esc(id)}">Excluir</button></div></article>`;
    };
    const editor = s => `<div class="card" data-editor="${esc(s.id)}"><h3>Editar etapa</h3><label>Título<input data-f="title" maxlength="200" value="${esc(s.title)}"></label><label>Descrição<textarea data-f="description" maxlength="2000">${esc(s.description)}</textarea></label><label>Categoria para recomendação<select data-f="category">${planCategories.map(c => `<option value="${c}" ${c === s.category ? 'selected' : ''}>${esc(labels[c])}</option>`).join('')}</select></label><fieldset><legend>Depende de</legend>${plan.steps.filter(x => x.id !== s.id).map(x => `<label><input type="checkbox" data-dep="${esc(x.id)}" ${s.deps.includes(x.id) ? 'checked' : ''}> Etapa ${number[x.id]}: ${esc(x.title)}</label>`).join('') || '<p>Não há outras etapas.</p>'}</fieldset><label>Modelo (Automático usa a recomendação)<select data-f="modelId"><option value="">Automático</option>${data.models.map(m => `<option value="${esc(m.id)}" ${m.id === s.modelId ? 'selected' : ''}>${esc(m.name + ' / ' + m.platform + ' / ' + m.availability)}</option>`).join('')}</select></label><label>Notas<textarea data-f="notes" maxlength="2000">${esc(s.notes || '')}</textarea></label><div class="row"><button type="button" class="primary" data-pl="save-edit" data-id="${esc(s.id)}">Salvar etapa</button><button type="button" data-pl="cancel">Cancelar</button></div></div>`;
    const metricLine = m => m ? `${esc(m.benchmark)}: ${esc(m.score)} ${esc(m.unit)}${m.proxy ? ' (métrica indireta)' : ''} · posição geral ${esc(m.position)}º${m.tied ? ' (empate)' : ''} · ${esc(m.date)} · <a href="${esc(m.source)}" target="_blank" rel="noopener noreferrer">Fonte</a>` : 'sem benchmark comparável';
    function recMarkup(r) {
      const p = r.primary;
      let h = '<div class="rec"><h3>Modelo recomendado</h3>';
      h += p ? `<p><strong>${esc(p.name)}</strong> · ${esc(p.platform)} · ${esc(p.plan || 'Plano não informado')} · <span class="tag ${p.availability === 'Disponível' ? 'ok' : p.availability === 'Cota baixa' ? 'warn' : 'bad'}">${esc(p.availability)}</span>${p.fixed ? ' · escolha manual' : ''}</p>${p.metric ? '<p class="meta">' + metricLine(p.metric) + '</p>' : ''}` : '<p>Nenhum modelo disponível agora.</p>';
      if (r.fixedWarning) h += `<p role="alert">${esc(r.fixedWarning)}</p>`;
      if (r.why.length) h += `<p class="meta">${esc(r.why[0])}</p>`;
      let more = '';
      if (r.why.length > 1) more += '<ul>' + r.why.slice(1).map(w => `<li>${esc(w)}</li>`).join('') + '</ul>';
      if (r.alternatives.length) more += '<p>Alternativas conforme disponibilidade e cota:</p><ul>' + r.alternatives.map(a => `<li>${esc(a.name)} · ${esc(a.platform)} · ${esc(a.availability)} · ${a.metric ? metricLine(a.metric) : 'sem benchmark comparável'}</li>`).join('') + '</ul>';
      if (r.conditional.length) more += '<p>A confirmar (disponibilidade desconhecida): ' + r.conditional.map(a => esc(a.name + ' (' + a.platform + ')')).join(', ') + '.</p>';
      if (r.blocked.length) more += '<p>Indisponíveis agora: ' + r.blocked.map(a => esc(a.name + ' (' + a.platform + '): ' + a.availability)).join('; ') + '.</p>';
      if (more) h += `<details><summary>Justificativa completa e alternativas</summary>${more}</details>`;
      return h + '</div>';
    }
    const phaseCards = sc.phases.map((group, i) => `<section class="phase"><h2>Fase ${i + 1}</h2><p>${group.length > 1 ? 'Atividades que podem ocorrer em paralelo (' + group.length + ').' : 'Atividade sequencial.'}</p><div class="cards">${group.map(stepCard).join('')}</div></section>`).join('');
    const banner = changes.length ? `<div class="card" role="alert" id="planner-banner"><h2>A disponibilidade mudou desde o último salvamento</h2><ul>${changes.map(c => `<li>${esc(c.title)}: ${esc(c.from || 'sem modelo')} para ${esc(c.to || 'sem modelo')}. ${esc(c.reason)}</li>`).join('')}</ul><button type="button" class="primary" data-pl="replan">Aplicar replanejamento</button></div>` : '';
    const last = plan.lastReplan ? `<p>Último replanejamento: ${esc(when(plan.lastReplan.at))} · ${plan.lastReplan.changes.length} alteração(ões).</p>${plan.lastReplan.changes.length ? '<ul>' + plan.lastReplan.changes.map(c => `<li>${esc(c.title)}: ${esc(c.from || 'sem modelo')} para ${esc(c.to || 'sem modelo')}. ${esc(c.reason)}</li>`).join('') + '</ul>' : ''}` : '';
    const errors = sc.ok ? '' : `<div class="card" role="alert"><p>${esc(sc.errors[0])}</p></div>`;
    const doneCount = plan.steps.filter(s => s.state === 'Concluída').length;
    root.innerHTML = `<div class="page-head"><div><h1>Planejamento: ${esc(project.name)}</h1><p>Etapas, dependências e modelos sugeridos. Tudo é calculado neste dispositivo, apenas com benchmarks registrados, sua disponibilidade e suas experiências.</p></div><div class="row"><button type="button" data-pl="back">Voltar aos projetos</button><button type="button" data-pl="analyze">Analisar</button><button type="button" data-pl="replan" class="primary">Replanejar</button><button type="button" data-pl="add">Adicionar etapa</button><button type="button" data-pl="regen" class="danger">Gerar novamente</button></div></div>${banner}${errors}<div class="card" id="planner-summary"><h2>Resumo</h2><progress max="${plan.steps.length}" value="${doneCount}" aria-label="Progresso do planejamento"></progress><p>${doneCount} de ${plan.steps.length} etapas concluídas · ${plan.steps.length} etapas em ${sc.phases.length} fases · criado em ${esc(when(plan.createdAt))} · atualizado em ${esc(when(plan.updatedAt))}</p><p>Categorias identificadas: ${esc((plan.basis?.categories || []).map(c => labels[c] || c).join(', ') || 'Não registradas')} · ${esc(plan.basis?.complexity || '')}</p>${usage.length ? '<p>Modelos recomendados: ' + usage.map(u => esc(u.name + ' (' + u.platform + ', ' + u.availability + '): ' + u.count + ' etapa(s)')).join('; ') + '.</p>' : '<p>Nenhum modelo disponível foi recomendado.</p>'}${warnings.map(w => `<p role="alert">${esc(w)}</p>`).join('')}${last}</div><details class="card"><summary>Simular indisponibilidade de modelos</summary><p>Marque modelos que não poderá usar. As recomendações são recalculadas sem alterar a disponibilidade cadastrada.</p>${data.models.map(m => `<label><input type="checkbox" data-pl-off="${esc(m.id)}" ${mctx.unavailable.has(m.id) ? 'checked' : ''}> ${esc(m.name + ' / ' + m.platform + ' (' + m.availability + ')')}</label>`).join('') || '<p>Nenhum modelo cadastrado.</p>'}</details>${phaseCards}`;
  }

  function drawGate(metrics) {
    const a = classify(projectText(project));
    if (!a.needsClarification) {
      root.innerHTML = `<h1>Planejamento: ${esc(project.name)}</h1><p>Este projeto ainda não tem planejamento.</p><div class="row">${back}<button type="button" class="primary" data-pl="generate">Gerar planejamento</button></div>`;
      return;
    }
    root.innerHTML = `<h1>Planejamento: ${esc(project.name)}</h1><div class="card" id="planner-clarify"><h2>Preciso de mais informações</h2><p>Sem informações suficientes não é possível dividir o projeto em etapas nem recomendar modelos com fundamento.</p><ul>${a.clarification.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p>Responda ao que souber:</p><ul>${a.clarification.questions.map(x => `<li>${esc(x)}</li>`).join('')}</ul><label>Informações adicionais (serão salvas no contexto do projeto)<textarea data-extra maxlength="20000"></textarea></label><div class="row">${back}<button type="button" class="primary" data-pl="clarify">Salvar e planejar</button></div></div>`;
  }

  root.onclick = async e => {
    const b = e.target.closest('[data-pl]');
    if (!b) return;
    const a = b.dataset.pl, id = b.dataset.id, plan = project.plan;
    const redraw = () => loadMetrics().then(draw);
    const apply = (r, msg) => { if (r.error) { ctx.setStatus(r.error); return; } return ctx.savePlan(projectId, r.plan, msg); };
    if (a === 'back') return ctx.back();
    if (a === 'analyze') return ctx.analyze(projectText(project));
    if (a === 'generate') return ctx.generate(projectId);
    if (a === 'clarify') { const extra = root.querySelector('[data-extra]').value.trim(); if (!extra) { root.querySelector('[data-extra]').focus(); return; } return ctx.complement(projectId, extra); }
    if (!plan) return;
    const metrics = await loadMetrics();
    if (a === 'edit') { ui.editing = id; await redraw(); root.querySelector('[data-editor]')?.scrollIntoView(); return; }
    if (a === 'cancel') { ui.editing = null; await redraw(); return; }
    if (a === 'save-edit') {
      const box = root.querySelector('[data-editor="' + id + '"]'), f = n => box.querySelector('[data-f=' + n + ']').value;
      const deps = [...box.querySelectorAll('[data-dep]')].filter(c => c.checked).map(c => c.dataset.dep);
      const r = updateStep(plan, id, { title: f('title'), description: f('description'), category: f('category'), modelId: f('modelId'), notes: f('notes'), deps });
      if (!r.error) ui.editing = null;
      return apply(r, 'Etapa salva.');
    }
    if (a === 'add') { const r = addStep(plan, { title: 'Nova etapa' }); if (!r.error) ui.editing = r.id; return apply(r, 'Etapa adicionada. Edite os detalhes.'); }
    if (a === 'delete') { if (!confirm('Excluir esta etapa? As etapas que dependiam dela herdam as suas dependências.')) return; if (ui.editing === id) ui.editing = null; return apply(removeStep(plan, id), 'Etapa excluída.'); }
    if (a === 'up' || a === 'down') return apply(moveStep(plan, id, a), 'Ordem atualizada.');
    if (a === 'replan') { const r = replan(plan, makeContext(data, metrics, plan)); return ctx.savePlan(projectId, r.plan, r.changes.length ? 'Replanejamento aplicado: ' + r.changes.length + ' alteração(ões).' : 'Replanejamento aplicado: nenhuma alteração necessária.'); }
    if (a === 'regen') {
      if (!confirm('Substituir o planejamento atual por um novo? Edições manuais e anotações serão perdidas.')) return;
      const r = buildPlan(projectText(project));
      if (!r.ok) { ctx.setStatus('Faltam informações para planejar. Complemente o contexto do projeto.'); return; }
      r.plan.overrides = plan.overrides || { unavailable: [] };
      r.plan.snapshot = snapshotOf(recommendPlan(r.plan, makeContext(data, metrics, r.plan)).recs);
      return ctx.savePlan(projectId, r.plan, 'Planejamento gerado novamente.');
    }
  };

  root.onchange = async e => {
    const plan = project.plan, t = e.target;
    if (!plan) return;
    if (t.dataset.plState) {
      const r = updateStep(plan, t.dataset.plState, { state: t.value });
      if (r.error) { ctx.setStatus(r.error); return; }
      return ctx.savePlan(projectId, r.plan, 'Situação atualizada.');
    }
    if (t.dataset.plOff) {
      const set = new Set(plan.overrides?.unavailable || []);
      t.checked ? set.add(t.dataset.plOff) : set.delete(t.dataset.plOff);
      return ctx.savePlan(projectId, { ...plan, overrides: { unavailable: [...set] }, updatedAt: new Date().toISOString() }, 'Simulação atualizada.');
    }
  };
}
