// Screens of the AI suggestion (v1.0): the one-line summary on a step card, the analysis dialog and the plan overview.
import {CATEGORY_NAMES, STATUS_LABEL, COMPLEXITY, toolName} from './recommend.js';

const pct = (a, b) => b ? `${a} de ${b}` : '';
export const recLine = (rec, esc) => {
  if (!rec) return '';
  const who = rec.leader ? ` \u00b7 ${esc(rec.leader.variant)}${rec.leaderIsFit ? ' (suficiente)' : ''}` : '';
  return `<span class="tag rec-${esc(rec.status)}">${esc(STATUS_LABEL[rec.status] || rec.status)}</span>${who}`;
};

const accessButtons = (c, stepId, current, esc, actions = true) => !actions ? c.accesses.slice(0, 3).map(a => `<span class="meta">${esc(a.label)}${a.warnings.length ? ' \u00b7 ' + esc(a.warnings.join(' ')) : ''}</span>`).join('<br>') : c.accesses.slice(0, 3).map(a =>
  `<button type="button" data-pl-action="use-ai" data-id="${esc(stepId)}" data-access="${esc(a.id)}" ${current === a.id ? 'aria-pressed="true"' : ''}>${current === a.id ? 'Em uso nesta etapa: ' : 'Usar '}${esc(a.label)}</button>${a.warnings.length ? `<span class="meta"> ${esc(a.warnings.join(' '))}</span>` : ''}`).join('<br>');

let ACTIONS = true;
function candidate(c, stepId, current, esc, extra = '') {
  return `<li><strong>${esc(c.variant)}</strong>${extra}<div class="rec-access">${accessButtons(c, stepId, current, esc, ACTIONS)}</div></li>`;
}

function cellsTable(cells, esc) {
  return `<div class="table-wrap"><table><thead><tr><th>Benchmark</th><th>Esfor\u00e7o</th><th>Ordem e notas</th><th>Fonte</th></tr></thead><tbody>${cells.map(c => `<tr><td>${esc(c.name)}${c.version && !/^n\u00e3o/.test(c.version) && !c.name.includes(c.version) ? ' ' + esc(c.version) : ''}<br><span class="meta">${esc(c.category)}</span></td><td>${c.partialEffort ? 'n\u00e3o informado pela fonte' : c.mixedEffort ? 'por IA (ao lado da nota)' : esc(c.reasoning)}</td><td>${c.ranked.map((r, i) => `${i + 1}. ${esc(r.variant)}${r.tool ? ' <span class="meta">(' + esc(toolName(r.tool)) + ')</span>' : ''} <strong>${esc(r.score)}</strong>${r.unit && !/n\u00e3o impressa/.test(r.unit) ? ' ' + esc(r.unit) : ''}${c.mixedEffort ? ` <span class="meta">(${esc(r.effort)}${r.declared ? ', o do seu acesso' : ''})</span>` : ''}`).join('<br>')}${c.agentDependent ? '<br><span class="meta">depende do agente usado</span>' : ''}${c.conflictNote ? '<br><span class="meta">' + esc(c.conflictNote) + '</span>' : ''}</td><td>${esc(c.source)}${c.ranked[0].date && c.ranked[0].date !== 'sem data exibida' ? '<br><span class="meta">' + esc(c.ranked[0].date) + '</span>' : ''}<br><a href="${esc(c.ranked[0].url)}" target="_blank" rel="noopener noreferrer">fonte</a></td></tr>`).join('')}</tbody></table></div>`;
}

// v1.2: what the planning AI suggested, shown apart from the evidence and checked against it.
export const opinion = (rec, esc) => rec?.plannerOpinion ? `<p class="rec-opinion"><strong>Opini\u00e3o da IA planejadora:</strong> ${esc(rec.plannerOpinion.text)} <span class="meta">(${esc(rec.plannerOpinion.verdict)})</span></p>` : '';
const SURF = {repo: 'roda no reposit\u00f3rio: s\u00f3 entram acessos com ferramenta de c\u00f3digo'};

export function recBody({esc, rec, step, models, actions = true}) {
  ACTIONS = actions;
  const sel = `<label class="rec-type">Tipo de trabalho<select name="rec-cat"><option value="">Autom\u00e1tico (${esc(rec.detected.map(d => d.name).join(' e '))})</option>${CATEGORY_NAMES.map(n => `<option value="${esc(n)}" ${rec.chosen && rec.categories[0].name === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const cx = `<label class="rec-type">Dificuldade da etapa<select name="rec-cx"><option value="">Autom\u00e1tica (${esc(COMPLEXITY[rec.complexity.level].toLowerCase())}: ${esc(rec.complexity.why)})</option>${Object.entries(COMPLEXITY).map(([k, v]) => `<option value="${k}" ${step?.complexity === k || (rec.complexity.chosen && rec.complexity.level === k) ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
  const why = (rec.chosen ? `Tipo de trabalho ${esc(rec.categories[0].why)}.` : `Detectado por: ${esc(rec.categories.map(c => `${c.name} (${c.why})`).join('; '))}.`) + (SURF[rec.surface] ? ` Etapa ${esc(SURF[rec.surface])}.` : '');
  const cur = step?.modelId || '';
  const strong = rec.leaderIsFit && rec.strongest ? `<section><h3>Mais forte entre as suas IAs</h3><ul class="rec-list">${candidate(rec.strongest, step.id, cur, esc, ` <span class="meta">${rec.strongest.price !== null ? 'sa\u00edda US$ ' + esc(String(rec.strongest.price).replace('.', ',')) + ' por milh\u00e3o de tokens' : 'pre\u00e7o n\u00e3o dispon\u00edvel no cat\u00e1logo'}; \u00e0 frente em ${pct(rec.strongest.wins, rec.strongest.cells)} resultados</span>`)}</ul></section>` : '';
  const lead = rec.leader && rec.status !== 'unica-opcao' ? `<section><h3>${rec.leaderIsFit ? 'Sugest\u00e3o (suficiente para a etapa)' : rec.status === 'forte' || rec.status === 'moderada' || rec.decidedBy ? 'Sugest\u00e3o' : 'Op\u00e7\u00e3o \u00e0 frente'}</h3><ul class="rec-list">${candidate(rec.leader, step.id, cur, esc, ` ${rec.leaderIsFit ? `<span class="meta">${rec.leader.price !== null ? 'sa\u00edda US$ ' + esc(String(rec.leader.price).replace('.', ',')) + ' por milh\u00e3o de tokens' : 'pre\u00e7o n\u00e3o dispon\u00edvel no cat\u00e1logo'}</span>` : `<span class="meta">\u00e0 frente em ${pct(rec.leader.wins, rec.leader.cells)} resultados</span>`}`)}</ul></section>${strong}` : '';
  const only = rec.status === 'unica-opcao' ? `<section><h3>\u00danica op\u00e7\u00e3o eleg\u00edvel</h3><ul class="rec-list">${candidate(rec.leader, step.id, cur, esc)}</ul></section>` : '';
  const alt = rec.alternatives.length ? `<section><h3>${rec.status === 'divergente' && !rec.decidedBy ? 'Candidatas' : 'Alternativas'}</h3><ul class="rec-list">${rec.alternatives.map(a => candidate(a, step.id, cur, esc, ` <span class="meta">\u00e0 frente em ${pct(a.wins, a.cells)} resultados em que aparece</span>`)).join('')}</ul></section>` : '';
  const ref = rec.reference ? `<section><h3>Refer\u00eancia geral (n\u00e3o mede este tipo de trabalho)</h3><ul class="rec-list">${rec.reference.leader ? candidate(rec.reference.leader, step.id, cur, esc, ` <span class="meta">\u00e0 frente em ${pct(rec.reference.leader.wins, rec.reference.leader.cells)} resultados gerais</span>`) : ''}${rec.reference.alternatives.filter(a => !rec.reference.leader || a.key !== rec.reference.leader.key).slice(0, 3).map(a => candidate(a, step.id, cur, esc, ` <span class="meta">${pct(a.wins, a.cells)} resultados gerais</span>`)).join('')}</ul></section>` : '';
  const unm = rec.unmeasured.length ? `<p><strong>Sem medi\u00e7\u00e3o para este tipo de trabalho:</strong> ${esc(rec.unmeasured.slice(0, 8).join(', '))}${rec.unmeasured.length > 8 ? ` e mais ${rec.unmeasured.length - 8}` : ''}. Falta de medi\u00e7\u00e3o n\u00e3o significa desempenho ruim.</p>` : '';
  const ex = [...rec.excluded.map(e => `${e.label}: ${e.reason}`), ...rec.noVariant.map(e => `${e.label}: ${e.reason}`)];
  const exl = ex.length ? `<details><summary>IAs fora da an\u00e1lise (${ex.length})</summary><ul>${ex.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : '';
  const how = rec.cells.length ? `<details><summary>De onde vem (${rec.cells.length} resultado${rec.cells.length > 1 ? 's' : ''})</summary><p class="meta">Cada linha compara s\u00f3 notas do mesmo benchmark, da mesma vers\u00e3o e do mesmo esfor\u00e7o de racioc\u00ednio. Notas de benchmarks diferentes nunca s\u00e3o somadas.</p>${cellsTable(rec.cells, esc)}</details>` : '';
  const sk = rec.skipped.length ? `<details><summary>N\u00e3o comparados (${rec.skipped.length})</summary><ul>${rec.skipped.map(x => `<li>${esc(x.name)}: ${esc(x.reason)}</li>`).join('')}</ul></details>` : '';
  const notes = rec.notes.length ? `<ul class="rec-notes">${rec.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  return `<p class="meta">${why}</p>${sel}${cx}
    <p class="rec-head rec-${esc(rec.status)}"><span class="tag">${esc(STATUS_LABEL[rec.status])}</span> ${esc(rec.headline)}</p>${opinion(rec, esc)}${notes}${lead}${only}${alt}${ref}${unm}${how}${sk}${exl}
    <p class="meta">A sugest\u00e3o usa s\u00f3 medi\u00e7\u00f5es independentes e as IAs que voc\u00ea cadastrou. Ela n\u00e3o executa nada e n\u00e3o muda sua escolha: voc\u00ea decide.</p>`;
}

export function recDialogMarkup({esc, rec, step, models, from = 'card'}) {
  const keep = step.taskCategory || step.complexity ? `<button type="button" data-pl-action="rec-auto" data-id="${esc(step.id)}">Voltar ao autom\u00e1tico</button>` : '';
  const back = from === 'plan' ? `<p><button type="button" data-pl-action="rec-back">\u2190 Voltar \u00e0s sugest\u00f5es do plano</button></p>` : '';
  return `${back}<h2>Sugest\u00e3o de IA: ${esc(step.title)}</h2><div id="rec-body">${recBody({esc, rec, step, models})}</div>
    <div class="row"><button type="button" data-pl-action="rec-keep" data-id="${esc(step.id)}" hidden>Guardar estas escolhas na etapa</button>${keep}<button type="button" data-dlg="cancel">Fechar</button></div>`;
}

// v1.2.2: steps that the bulk action would fill: no AI yet, or an AI whose access ran out. Finished steps are never touched.
export function bulkTargets(rows, models) {
  const off = new Set((models || []).filter(m => ['Cota esgotada', 'Sem acesso'].includes(m.availability)).map(m => m.id)), ids = new Set((models || []).map(m => m.id));
  return rows.filter(({step, rec}) => step.state !== 'Conclu\u00edda' && rec.leader?.accesses?.[0] && (!step.modelId && !String(step.aiOther || '').trim() || off.has(step.modelId) || (step.modelId && !ids.has(step.modelId))) && step.modelId !== rec.leader.accesses[0].id)
    .map(({id, step, rec}) => ({id, title: step.title, access: rec.leader.accesses[0], replacing: !!step.modelId}));
}
const usedAi = (models, s) => { const m = (models || []).find(x => x.id === s.modelId); return m ? (m.name || '') : String(s.aiOther || '').trim(); };
export function planRecMarkup({esc, rows, models, warnings = []}) {
  const targets = bulkTargets(rows, models), outCat = [...new Set(rows.flatMap(({rec}) => (rec.candidates || []).filter(c => !c.inCatalog).map(c => c.variant)))];
  const body = rows.map(({id, step, rec}, i) => `<tr><td>${i + 1}. ${esc(step.title)}</td><td>${esc(rec.categories.map(c => c.name).join(' e '))}<br><span class="meta">dificuldade: ${esc(COMPLEXITY[rec.complexity.level].toLowerCase())}</span></td><td><span class="tag rec-${esc(rec.status)}">${esc(STATUS_LABEL[rec.status])}</span></td><td>${step.state === 'Conclu\u00edda' ? `Conclu\u00edda${usedAi(models, step) ? ' com ' + esc(usedAi(models, step)) : ''}<br><span class="meta">sem sugest\u00e3o: a etapa j\u00e1 foi feita</span>` : rec.leader ? esc(rec.leader.variant) + (rec.leaderIsFit && rec.strongest ? '<br><span class="meta">mais forte: ' + esc(rec.strongest.variant) + '</span>' : '') : '\u2014'}${rec.decidedWhy ? `<br><span class="meta">${esc(rec.decidedWhy)}</span>` : ''}${rec.plannerOpinion && step.state !== 'Conclu\u00edda' && rec.decidedBy !== 'plano' ? `<br><span class="meta">plano sugeriu: ${esc(rec.plannerOpinion.variant || rec.plannerOpinion.text)} (${esc(rec.plannerOpinion.verdict)})</span>` : ''}</td><td><button type="button" data-pl-action="rec-open" data-id="${esc(id)}">Ver</button></td></tr>`).join('');
  return `<h2>Sugest\u00f5es de IA do plano</h2><p>Uma linha por etapa, na ordem de execu\u00e7\u00e3o. Cada sugest\u00e3o usa s\u00f3 as IAs de Meus modelos que est\u00e3o dispon\u00edveis. A mais forte vem dos benchmarks; entre as que chegam perto dela em confronto direto, decidem a cota, a continuidade, a sua experi\u00eancia e o pre\u00e7o.</p>
    ${models.length ? '' : '<p class="notice-bad">Voc\u00ea ainda n\u00e3o cadastrou nenhuma IA em Meus modelos.</p>'}${warnings.map(w => `<p class="notice-bad">${esc(w)}</p>`).join('')}
    ${outCat.length ? `<p class="notice-bad">Fora do cat\u00e1logo, o aplicativo n\u00e3o consegue medir: ${esc(outCat.join(', '))}. Elas s\u00f3 s\u00e3o sugeridas quando o plano as indica ou quando os placares n\u00e3o decidem. Confira em Meus modelos se a variante est\u00e1 escrita como no Cat\u00e1logo geral.</p>` : ''}
    <div class="table-wrap"><table><thead><tr><th>Etapa</th><th>Tipo de trabalho</th><th>Evid\u00eancia</th><th>IA sugerida</th><th></th></tr></thead><tbody>${body}</tbody></table></div>
    <div class="row">${targets.length ? `<button type="button" class="primary" data-pl-action="rec-apply-all">Usar as sugest\u00f5es em ${targets.length} etapa(s)</button>` : ''}<button type="button" data-dlg="cancel">Fechar</button></div>
    ${targets.length ? `<p class="meta">Preenche a IA das etapas que ainda n\u00e3o t\u00eam uma${targets.some(t => t.replacing) ? ' e troca a das etapas cuja IA ficou sem cota ou sem acesso' : ''}. Etapas conclu\u00eddas e escolhas suas com cota n\u00e3o mudam.</p>` : '<p class="meta">Todas as etapas abertas j\u00e1 t\u00eam uma IA dispon\u00edvel.</p>'}`;
}

// Block shown on the run screen: repeats the suggestion for this step. It never chooses for the person.
export function runRecMarkup({esc, rec, step, selected}) {
  if (!rec) return '';
  const lead = rec.leader, head = `<strong>Sugest\u00e3o de IA para esta etapa</strong> <span class="tag rec-${esc(rec.status)}">${esc(STATUS_LABEL[rec.status] || rec.status)}</span>`;
  if (!lead) return `<div class="run-rec">${head}<p>${esc(rec.headline)}</p>${opinion(rec, esc)}<button type="button" data-pl-action="rec-run">Ver an\u00e1lise</button></div>`;
  const a = lead.accesses?.[0], on = a && selected === a.id;
  return `<div class="run-rec">${head}<p>${esc(rec.headline)}</p>${opinion(rec, esc)}${a ? `<div class="row"><button type="button" data-pl-action="run-use-ai" data-access="${esc(a.id)}" ${on ? 'aria-pressed="true"' : ''}>${on ? 'Selecionada: ' : 'Usar '}${esc(a.label)}</button><button type="button" data-pl-action="rec-run">Ver an\u00e1lise</button></div>` : ''}${a?.warnings?.length ? `<p class="meta">${esc(a.warnings.join(' '))}</p>` : ''}<p class="meta">\u00c9 uma sugest\u00e3o: nada \u00e9 escolhido por voc\u00ea. Escolha a IA abaixo.</p></div>`;
}
