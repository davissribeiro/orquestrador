// Analysis page of a demand (v1.1). Same evidence base and same rules as the per-step suggestion (js/recommend.js):
// the text is read locally (keywords), then the AI suggestion is computed for it. A project of several steps also gets a per-step preview.
// Nothing here is stored and nothing is sent anywhere. The old ranking.js engine is no longer used by this page.
import {classify, labels} from './analyzer.js';
import {buildWorkPlan, schedule} from './planner.js';
import {getEvidence} from './evidence.js';
import {recommend, recommendPlan, CATEGORY_NAMES, COMPLEXITY, STATUS_LABEL} from './recommend.js';
import {recBody} from './rec-ui.js';

const catalogModels = ev => (ev?.capabilities || []).map((c, i) => ({id: 'cat' + i, name: c.variant, platform: 'Cat\u00e1logo', plan: '', availability: 'Dispon\u00edvel', tools: '', tool: ''}));
export const pseudoStep = (text, a, over = {}) => ({id: 'demanda', title: text.split(/\n/)[0].trim().slice(0, 140) || 'Demanda', description: text.slice(0, 1500), category: a.strongHits[0]?.id || 'general', deps: [], complexity: over.complexity || '', taskCategory: over.category || ''});

export function clarificationMarkup(a, esc) {
  const c = a.clarification;
  return `<div class="card" id="analysis-clarify"><h2>Preciso de mais informa\u00e7\u00f5es</h2><p>Sem informa\u00e7\u00f5es suficientes n\u00e3o \u00e9 poss\u00edvel sugerir uma IA com fundamento.</p><ul>${c.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p>Responda ao que souber, em texto livre:</p><ul>${c.questions.map(x => `<li>${esc(x)}</li>`).join('')}</ul><label>Informa\u00e7\u00f5es adicionais<textarea id="analysis-extra" maxlength="50000"></textarea></label><div class="row"><button type="button" id="analysis-refine" class="primary">Reavaliar com as informa\u00e7\u00f5es</button></div></div>`;
}

export function previewTable(rows, esc) {
  return `<div class="table-wrap"><table><thead><tr><th>Etapa</th><th>Tipo de trabalho</th><th>Evid\u00eancia</th><th>IA sugerida</th></tr></thead><tbody>${rows.map(({step, rec}, i) => `<tr><td>${i + 1}. ${esc(step.title)}</td><td>${esc(rec.categories.map(c => c.name).join(' e '))}<br><span class="meta">dificuldade: ${esc(COMPLEXITY[rec.complexity.level].toLowerCase())}</span></td><td><span class="tag rec-${esc(rec.status)}">${esc(STATUS_LABEL[rec.status])}</span></td><td>${rec.leader ? esc(rec.leader.variant) + (rec.leaderIsFit && rec.strongest ? '<br><span class="meta">mais forte: ' + esc(rec.strongest.variant) + '</span>' : '') : rec.status === 'divergente' && rec.alternatives.length ? 'Disputam: ' + esc(rec.alternatives.slice(0, 2).map(x => x.variant).join(', ')) : '\u2014'}</td></tr>`).join('')}</tbody></table></div>`;
}

export function mountAnalysis(view, data, esc, initial = '') {
  const mine = (data.models || []).filter(m => String(m.name || '').trim()), hasMine = mine.length > 0;
  view.innerHTML = `<div class="page-head"><div><h1>An\u00e1lise</h1><p>Leitura local do pedido por palavras-chave e sugest\u00e3o de IA com a mesma base de evid\u00eancias do planejamento. N\u00e3o \u00e9 uma IA sem\u00e2ntica e n\u00e3o envia seu texto a terceiros. Para guardar o plano e usar as sugest\u00f5es por etapa, crie o projeto em Novo pedido.</p></div></div>
    <div class="card analysis-input"><label>Demanda<textarea id="analysis-text" maxlength="100000">${esc(initial)}</textarea></label>
      <div class="form-grid"><label>Comparar entre<select id="analysis-scope"><option value="mine" ${hasMine ? 'selected' : ''}>Minhas IAs (Meus modelos)</option><option value="catalog" ${hasMine ? '' : 'selected'}>Todo o cat\u00e1logo, sem filtrar pelas minhas IAs</option></select></label></div>
      ${hasMine ? '' : '<p class="meta">Voc\u00ea ainda n\u00e3o cadastrou IAs em Meus modelos: a an\u00e1lise usa o cat\u00e1logo inteiro.</p>'}
      <div class="row"><button type="button" id="analyze-now" class="primary">Analisar</button></div></div><div id="analysis-result" aria-live="polite"></div>`;
  const q = id => view.querySelector('#' + id);
  let ev = null, last = null, over = {category: '', complexity: ''};

  const models = () => q('analysis-scope').value === 'catalog' ? catalogModels(ev) : data.models;
  function suggestionMarkup() {
    const {text, a} = last, step = pseudoStep(text, a, over), scope = q('analysis-scope').value;
    const rec = recommend({step, project: null, models: models(), ev, category: over.category, experiences: data.experiences});
    const note = scope === 'catalog' ? '<p class="meta">Comparando todas as variantes do cat\u00e1logo, como se todas estivessem dispon\u00edveis. Isso mostra o que existe, n\u00e3o o que voc\u00ea tem.</p>' : '';
    let out = `<div class="card" id="analysis-suggestion"><h2>Sugest\u00e3o de IA</h2>${note}${recBody({esc, rec, step: {...step, complexity: over.complexity, taskCategory: over.category}, models: models(), actions: false})}</div>`;
    if (a.multiStep) {
      const r = buildWorkPlan(text);
      if (r.ok) {
        const order = schedule(r.plan.steps).order, rows = recommendPlan({plan: r.plan, project: null, models: models(), ev, order, experiences: data.experiences});
        out += `<div class="card" id="analysis-preview"><h2>Pr\u00e9via por etapa</h2><p>Como o pedido \u00e9 um projeto de v\u00e1rias etapas, a sugest\u00e1o certa \u00e9 por etapa. Esta \u00e9 uma pr\u00e9via do plano que seria criado; nada foi guardado.</p>${previewTable(rows, esc)}</div>`;
      }
    }
    return out;
  }
  function diagnosisMarkup(a) {
    return `<div class="card"><h2>Diagn\u00f3stico</h2><p>${esc(a.complexity)} \u00b7 interpreta\u00e7\u00e3o heur\u00edstica</p><p>${a.hits.filter(h => h.strong > 0 || h.id === 'general').map(h => esc(labels[h.id]) + (h.signals.length ? ' (' + esc(h.signals.join(', ')) + ')' : '')).join(' \u00b7 ')}</p><p>Recursos a verificar: ${esc(a.required.join(', ') || 'nenhum identificado')}</p></div>`;
  }
  async function run() {
    const text = q('analysis-text').value.trim(), out = q('analysis-result');
    if (!text) { out.textContent = 'Descreva a demanda.'; return; }
    out.textContent = 'Analisando...';
    try {
      if (!ev) ev = await getEvidence();
      if (!out.isConnected) return;
      const a = classify(text); over = {category: '', complexity: ''}; last = {text, a};
      if (a.needsClarification) {
        out.innerHTML = clarificationMarkup(a, esc);
        q('analysis-refine').onclick = () => { const extra = q('analysis-extra').value.trim(); if (!extra) { q('analysis-extra').focus(); return; } q('analysis-text').value = text + '\n' + extra; run(); };
        return;
      }
      out.innerHTML = diagnosisMarkup(a) + '<div id="analysis-body"></div>';
      q('analysis-body').innerHTML = suggestionMarkup();
    } catch (e) { out.textContent = 'N\u00e3o foi poss\u00edvel analisar: ' + e.message + '. Abra o Cat\u00e1logo geral uma vez com internet para carregar a base de evid\u00eancias.'; }
  }
  const redraw = focus => { if (!last || last.a.needsClarification) return; const body = q('analysis-body'); if (!body) return; body.innerHTML = suggestionMarkup(); if (focus) body.querySelector(`[name=${focus}]`)?.focus(); };
  view.addEventListener('change', e => {
    const n = e.target.name || e.target.id;
    if (n === 'rec-cat') { over.category = e.target.value; redraw('rec-cat'); }
    else if (n === 'rec-cx') { over.complexity = e.target.value; redraw('rec-cx'); }
    else if (n === 'analysis-scope') redraw('');
  });
  q('analyze-now').onclick = run;
  if (initial) run();
}
