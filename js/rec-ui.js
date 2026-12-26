// Screens of the AI suggestion (v1.0): the one-line summary on a step card, the analysis dialog and the plan overview.
import {CATEGORY_NAMES, STATUS_LABEL} from './recommend.js';

const pct = (a, b) => b ? `${a} de ${b}` : '';
export const recLine = (rec, esc) => {
  if (!rec) return '';
  const who = rec.leader ? ` \u00b7 ${esc(rec.leader.variant)}` : '';
  return `<span class="tag rec-${esc(rec.status)}">${esc(STATUS_LABEL[rec.status] || rec.status)}</span>${who}`;
};

const accessButtons = (c, stepId, current, esc) => c.accesses.slice(0, 3).map(a =>
  `<button type="button" data-pl-action="use-ai" data-id="${esc(stepId)}" data-access="${esc(a.id)}" ${current === a.id ? 'aria-pressed="true"' : ''}>${current === a.id ? 'Em uso nesta etapa: ' : 'Usar '}${esc(a.label)}</button>${a.warnings.length ? `<span class="meta"> ${esc(a.warnings.join(' '))}</span>` : ''}`).join('<br>');

function candidate(c, stepId, current, esc, extra = '') {
  return `<li><strong>${esc(c.variant)}</strong>${extra}<div class="rec-access">${accessButtons(c, stepId, current, esc)}</div></li>`;
}

function cellsTable(cells, esc) {
  return `<div class="table-wrap"><table><thead><tr><th>Benchmark</th><th>Esfor\u00e7o</th><th>Ordem e notas</th><th>Fonte</th></tr></thead><tbody>${cells.map(c => `<tr><td>${esc(c.name)}${c.version && !/^n\u00e3o/.test(c.version) && !c.name.includes(c.version) ? ' ' + esc(c.version) : ''}<br><span class="meta">${esc(c.category)}</span></td><td>${c.partialEffort ? 'n\u00e3o informado pela fonte' : esc(c.reasoning)}</td><td>${c.ranked.map((r, i) => `${i + 1}. ${esc(r.variant)} <strong>${esc(r.score)}</strong>${r.unit && !/n\u00e3o impressa/.test(r.unit) ? ' ' + esc(r.unit) : ''}`).join('<br>')}${c.agentDependent ? '<br><span class="meta">depende do agente usado</span>' : ''}</td><td>${esc(c.source)}${c.ranked[0].date && c.ranked[0].date !== 'sem data exibida' ? '<br><span class="meta">' + esc(c.ranked[0].date) + '</span>' : ''}<br><a href="${esc(c.ranked[0].url)}" target="_blank" rel="noopener noreferrer">fonte</a></td></tr>`).join('')}</tbody></table></div>`;
}

export function recBody({esc, rec, step, models}) {
  const sel = `<label class="rec-type">Tipo de trabalho<select name="rec-cat"><option value="">Autom\u00e1tico (${esc(rec.detected.map(d => d.name).join(' e '))})</option>${CATEGORY_NAMES.map(n => `<option value="${esc(n)}" ${rec.chosen && rec.categories[0].name === n ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const why = rec.chosen ? 'Escolhido por voc\u00ea.' : `Detectado por: ${esc(rec.categories.map(c => `${c.name} (${c.why})`).join('; '))}.`;
  const cur = step?.modelId || '';
  const lead = rec.leader && rec.status !== 'unica-opcao' ? `<section><h3>${rec.status === 'forte' || rec.status === 'moderada' ? 'Sugest\u00e3o' : 'Op\u00e7\u00e3o \u00e0 frente'}</h3><ul class="rec-list">${candidate(rec.leader, step.id, cur, esc, ` <span class="meta">\u00e0 frente em ${pct(rec.leader.wins, rec.leader.cells)} resultados</span>`)}</ul></section>` : '';
  const only = rec.status === 'unica-opcao' ? `<section><h3>\u00danica op\u00e7\u00e3o eleg\u00edvel</h3><ul class="rec-list">${candidate(rec.leader, step.id, cur, esc)}</ul></section>` : '';
  const alt = rec.alternatives.length ? `<section><h3>${rec.status === 'divergente' ? 'Candidatas' : 'Alternativas'}</h3><ul class="rec-list">${rec.alternatives.map(a => candidate(a, step.id, cur, esc, ` <span class="meta">\u00e0 frente em ${pct(a.wins, a.cells)} resultados em que aparece</span>`)).join('')}</ul></section>` : '';
  const ref = rec.reference ? `<section><h3>Refer\u00eancia geral (n\u00e3o mede este tipo de trabalho)</h3><ul class="rec-list">${rec.reference.leader ? candidate(rec.reference.leader, step.id, cur, esc, ` <span class="meta">\u00e0 frente em ${pct(rec.reference.leader.wins, rec.reference.leader.cells)} resultados gerais</span>`) : ''}${rec.reference.alternatives.filter(a => !rec.reference.leader || a.key !== rec.reference.leader.key).slice(0, 3).map(a => candidate(a, step.id, cur, esc, ` <span class="meta">${pct(a.wins, a.cells)} resultados gerais</span>`)).join('')}</ul></section>` : '';
  const unm = rec.unmeasured.length ? `<p><strong>Sem medi\u00e7\u00e3o para este tipo de trabalho:</strong> ${esc(rec.unmeasured.join(', '))}. Falta de medi\u00e7\u00e3o n\u00e3o significa desempenho ruim.</p>` : '';
  const ex = [...rec.excluded.map(e => `${e.label}: ${e.reason}`), ...rec.noVariant.map(e => `${e.label}: ${e.reason}`)];
  const exl = ex.length ? `<details><summary>IAs fora da an\u00e1lise (${ex.length})</summary><ul>${ex.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : '';
  const how = rec.cells.length ? `<details><summary>De onde vem (${rec.cells.length} resultado${rec.cells.length > 1 ? 's' : ''})</summary><p class="meta">Cada linha compara s\u00f3 notas do mesmo benchmark, da mesma vers\u00e3o e do mesmo esfor\u00e7o de racioc\u00ednio. Notas de benchmarks diferentes nunca s\u00e3o somadas.</p>${cellsTable(rec.cells, esc)}</details>` : '';
  const sk = rec.skipped.length ? `<details><summary>N\u00e3o comparados (${rec.skipped.length})</summary><ul>${rec.skipped.map(x => `<li>${esc(x.name)}: ${esc(x.reason)}</li>`).join('')}</ul></details>` : '';
  const notes = rec.notes.length ? `<ul class="rec-notes">${rec.notes.map(n => `<li>${esc(n)}</li>`).join('')}</ul>` : '';
  return `<p class="meta">${why}</p>${sel}
    <p class="rec-head rec-${esc(rec.status)}"><span class="tag">${esc(STATUS_LABEL[rec.status])}</span> ${esc(rec.headline)}</p>${notes}${lead}${only}${alt}${ref}${unm}${how}${sk}${exl}
    <p class="meta">A sugest\u00e3o usa s\u00f3 medi\u00e7\u00f5es independentes e as IAs que voc\u00ea cadastrou. Ela n\u00e3o executa nada e n\u00e3o muda sua escolha: voc\u00ea decide.</p>`;
}

export function recDialogMarkup({esc, rec, step, models}) {
  const keep = step.taskCategory ? `<button type="button" data-pl-action="rec-auto" data-id="${esc(step.id)}">Voltar ao tipo autom\u00e1tico</button>` : '';
  return `<h2>Sugest\u00e3o de IA: ${esc(step.title)}</h2><div id="rec-body">${recBody({esc, rec, step, models})}</div>
    <div class="row"><button type="button" data-pl-action="rec-keep" data-id="${esc(step.id)}" hidden>Guardar este tipo de trabalho na etapa</button>${keep}<button type="button" data-dlg="cancel">Fechar</button></div>`;
}

export function planRecMarkup({esc, rows, models}) {
  const body = rows.map(({id, step, rec}, i) => `<tr><td>${i + 1}. ${esc(step.title)}</td><td>${esc(rec.categories.map(c => c.name).join(' e '))}</td><td><span class="tag rec-${esc(rec.status)}">${esc(STATUS_LABEL[rec.status])}</span></td><td>${rec.leader ? esc(rec.leader.variant) : rec.status === 'divergente' && rec.alternatives.length ? 'Disputam: ' + esc(rec.alternatives.slice(0, 2).map(x => x.variant).join(', ')) : '\u2014'}</td><td><button type="button" data-pl-action="rec-open" data-id="${esc(id)}">Ver</button></td></tr>`).join('');
  return `<h2>Sugest\u00f5es de IA do plano</h2><p>Uma linha por etapa, na ordem de execu\u00e7\u00e3o. Cada sugest\u00e3o usa s\u00f3 as IAs de Meus modelos que est\u00e3o dispon\u00edveis e s\u00f3 benchmarks comparados com o mesmo esfor\u00e7o.</p>
    ${models.length ? '' : '<p class="notice-bad">Voc\u00ea ainda n\u00e3o cadastrou nenhuma IA em Meus modelos.</p>'}
    <div class="table-wrap"><table><thead><tr><th>Etapa</th><th>Tipo de trabalho</th><th>Evid\u00eancia</th><th>IA \u00e0 frente</th><th></th></tr></thead><tbody>${body}</tbody></table></div>
    <div class="row"><button type="button" data-dlg="cancel">Fechar</button></div>`;
}
