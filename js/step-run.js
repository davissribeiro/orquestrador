// Run screen of one plan step (full screen). Pick the AI, copy the prompt (hidden until asked for, editable only on request), have the
// conversation in the AI, then paste the final summary the AI writes when asked to close the step. The list of final files is read
// from that summary. The app never runs the step.
import {STATES, stateLabel} from './planner.js';
import {buildStepPrompt, effectivePrompt, promptWarnings, closingRequest, effectiveClose, stepNumber, parseFinalFiles, hasFinalFilesSection, splitNames, MAX_RESULT, CLOSE_WORD, FINAL_HEADING, PLAN_HEADING, extractPlan} from './prompts.js';

export function download(name, bytes, type) {
  const url = URL.createObjectURL(new Blob([bytes], {type})), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

const hint = (result, files, touched) => {
  if (!String(result).trim()) return '';
  if (!hasFinalFilesSection(result)) return `O resumo n\u00e3o tem a se\u00e7\u00e3o ${FINAL_HEADING}. Pe\u00e7a o fechamento de novo ou preencha a lista de arquivos \u00e0 m\u00e3o.`;
  const found = parseFinalFiles(result);
  if (!found.length) return 'O resumo informa que nenhum arquivo foi gerado.';
  const same = found.join('\n') === splitNames(files).join('\n');
  return `${found.length} arquivo(s) lido(s) do resumo.` + (touched && !same ? ' A lista abaixo foi editada \u00e0 m\u00e3o; use \u201cPreencher a partir do resumo\u201d para refaz\u00ea-la.' : '');
};

const planHint = (result, on) => {
  if (!on || !String(result).trim()) return '';
  const p = extractPlan(result), n = (p.match(/^## Etapa\s+\d+/gm) || []).length;
  return n ? `O resumo traz o ${PLAN_HEADING} com ${n} etapa(s). Ao salvar, o planejamento abre o plano para voc\u00ea conferir e aplicar.` : `O resumo n\u00e3o traz a se\u00e7\u00e3o ${PLAN_HEADING} com etapas. Pe\u00e7a o fechamento de novo.`;
};

export function runMarkup({esc, project, plan, step, models}) {
  const {n, total} = stepNumber(plan, step.id), prompt = effectivePrompt(project, plan, step.id, models), closeText = effectiveClose(plan, step.id), closeCustom = !!String(step.closeCustom || '').trim(), warns = promptWarnings(project, plan, step.id, models), custom = !!String(step.promptCustom || '').trim();
  const opt = m => `<option value="${esc(m.id)}" ${m.id === step.modelId ? 'selected' : ''}>${esc([m.name || 'Variante n\u00e3o informada', m.platform, m.plan, m.accessLabel].filter(Boolean).join(' / '))} (${esc(m.availability || 'Desconhecida')})</option>`;
  const gone = step.modelId && !models.some(m => m.id === step.modelId) ? `<option value="${esc(step.modelId)}" selected>Acesso removido de Meus modelos</option>` : '';
  return `<form class="card run-panel" data-pl-run data-pl-dirty="false" data-step-id="${esc(step.id)}" aria-label="Executar etapa ${n}">
    <h2>Etapa ${n} de ${total}: ${esc(step.title)}</h2>
    <p>Escolha a IA, copie o prompt e cole na IA. A etapa pode levar v\u00e1rias mensagens. Quando terminar, escreva <strong>${CLOSE_WORD}</strong> (ou use o pedido de fechamento abaixo) e cole aqui o resumo final que a IA devolver. O aplicativo n\u00e3o executa a etapa.</p>
    <div data-run-rec></div>
    <div class="form-grid">
      <label>IA desta etapa (de Meus modelos)<select name="modelId"><option value="">N\u00e3o escolhida</option>${gone}${models.map(opt).join('')}</select></label>
      <label>Outra IA (quando n\u00e3o estiver em Meus modelos)<input name="aiOther" maxlength="200" value="${esc(step.aiOther || '')}"></label>
      ${step.planStep === 'sim' ? '<p class="full meta">Esta etapa sempre pede o plano do projeto no fechamento: a IA devolve as etapas com tipo de trabalho, dificuldade, onde roda e a IA que ela sugere. Ao salvar o resumo, o planejamento abre o plano para voc\u00ea conferir e aplicar.</p>' : ''}
      <label class="full">Arquivos que voc\u00ea vai anexar nesta etapa, al\u00e9m dos gerados pelas etapas anteriores (um por linha)<textarea name="inputFiles" maxlength="2000" rows="2">${esc(step.inputFiles || '')}</textarea></label>
    </div>
    <h3>Prompt</h3>
    <div id="run-warnings" role="status">${warns.map(w => `<p class="tag warn">${esc(w)}</p>`).join('')}</div>
    <div class="row"><button type="button" class="primary" data-run-action="copy">Copiar prompt</button></div>
    <details class="run-prompt" data-run-prompt${custom ? ' open' : ''}><summary>Ver ou editar o prompt <span class="meta" id="run-count">(${prompt.length.toLocaleString('pt-BR')} caracteres)</span></summary>
      <p class="tag warn" id="run-custom-note" ${custom ? '' : 'hidden'}>Prompt editado \u00e0 m\u00e3o: ele n\u00e3o acompanha mais as mudan\u00e7as de IA e de arquivos.</p>
      <label>Prompt<textarea name="prompt" readonly rows="14">${esc(prompt)}</textarea></label>
      <div class="row"><button type="button" data-run-action="edit-prompt" aria-pressed="false">Editar prompt</button><button type="button" data-run-action="restore-prompt" ${custom ? '' : 'hidden'}>Restaurar prompt autom\u00e1tico</button></div>
    </details>
    <h3>Fechamento</h3>
    <div class="row"><button type="button" data-run-action="copy-close">Copiar pedido de fechamento</button></div>
    <details class="run-prompt" data-run-close${closeCustom ? ' open' : ''}><summary>Ver ou editar o pedido de fechamento</summary>
      <p class="tag warn" id="run-close-note" ${closeCustom ? '' : 'hidden'}>Pedido editado \u00e0 m\u00e3o.</p>
      <label>Pedido de fechamento<textarea name="closeText" readonly rows="4">${esc(closeText)}</textarea></label>
      <div class="row"><button type="button" data-run-action="edit-close" aria-pressed="false">Editar pedido</button><button type="button" data-run-action="restore-close" ${closeCustom ? '' : 'hidden'}>Restaurar pedido autom\u00e1tico</button></div>
    </details>
    <h3>Resumo final da etapa</h3>
    <label>Cole aqui o resumo final que a IA escreveu quando voc\u00ea pediu o fechamento<textarea name="result" maxlength="${MAX_RESULT}" rows="8">${esc(step.result || '')}</textarea></label>
    <label>Arquivos finais gerados nesta etapa (um por linha, com a extens\u00e3o)<textarea name="outputFiles" maxlength="2000" rows="3">${esc(step.outputFiles || '')}</textarea></label>
    <p id="run-files-hint" role="status" class="meta">${esc(hint(step.result || '', step.outputFiles || '', false))}</p>
    <p id="run-plan-hint" role="status" class="meta">${esc(planHint(step.result || '', step.planStep === 'sim'))}</p>
    <div class="row"><button type="button" data-run-action="files-from-summary">Preencher a partir do resumo</button></div>
    <label class="run-state">Situa\u00e7\u00e3o da etapa<select name="state">${STATES.map(v => `<option value="${esc(v)}" ${v === step.state ? 'selected' : ''}>${esc(stateLabel(v))}</option>`).join('')}</select></label>
    <div class="row"><button type="button" class="primary" data-run-action="save">Salvar</button><button type="button" data-pl-action="run-close">Fechar</button></div>
  </form>`;
}

const val = (form, name) => form.elements[name]?.value ?? '';
export const readRun = form => ({state: val(form, 'state'), modelId: val(form, 'modelId'), aiOther: val(form, 'aiOther').trim(), inputFiles: val(form, 'inputFiles'), result: val(form, 'result'), outputFiles: val(form, 'outputFiles')});

export function attachRun(root, api) {
  let custom = null, editing = false, touched = false, inited = null, closeCustom = null, closeEditing = false, planOn = false;
  const form = () => root.querySelector('[data-pl-run]');
  const init = f => {
    if (f === inited) return; inited = f;
    const {plan} = api.state(), s = plan.steps.find(x => x.id === f.dataset.stepId) || {};
    custom = String(s.promptCustom || '').trim() ? s.promptCustom : null; editing = false;
    closeCustom = String(s.closeCustom || '').trim() ? s.closeCustom : null; closeEditing = false; planOn = s.planStep === 'sim';
    touched = !!String(s.outputFiles || '').trim() && splitNames(s.outputFiles).join('\n') !== parseFinalFiles(s.result).join('\n');
  };
  const current = () => {
    const f = form(); if (!f) return null; init(f);
    const {project, plan, models} = api.state(), id = f.dataset.stepId, vals = readRun(f);
    const patched = {...plan, steps: plan.steps.map(s => s.id === id ? {...s, modelId: vals.modelId, aiOther: vals.aiOther, inputFiles: vals.inputFiles, promptCustom: ''} : s)};
    return {f, id, vals, project, plan: patched, models, auto: buildStepPrompt(project, patched, id, models)};
  };
  const dirty = f => { f.dataset.plDirty = 'true'; };
  const count = (f, text) => { const e = f.querySelector('#run-count'); if (e) e.textContent = `(${text.length.toLocaleString('pt-BR')} caracteres)`; };
  const noteCustom = f => { f.querySelector('#run-custom-note').hidden = custom === null; f.querySelector('[data-run-action=restore-prompt]').hidden = custom === null; };
  function refresh() {
    const c = current(); if (!c) return;
    if (custom === null) { c.f.elements.prompt.value = c.auto; count(c.f, c.auto); } else count(c.f, c.f.elements.prompt.value);
    c.f.querySelector('#run-warnings').innerHTML = promptWarnings(c.project, c.plan, c.id, c.models).map(w => `<p class="tag warn">${api.esc(w)}</p>`).join('');
    noteCustom(c.f);
  }
  function syncFiles(f, force) {
    const r = f.elements.result.value;
    if (force || !touched) f.elements.outputFiles.value = parseFinalFiles(r).join('\n');
    f.querySelector('#run-files-hint').textContent = hint(r, f.elements.outputFiles.value, touched);
    const ph = f.querySelector('#run-plan-hint'); if (ph) ph.textContent = planHint(r, planOn);
  }
  function endEdit(f, auto) {
    if (!editing) return;
    editing = false; f.elements.prompt.readOnly = true;
    const b = f.querySelector('[data-run-action=edit-prompt]'); b.textContent = 'Editar prompt'; b.setAttribute('aria-pressed', 'false');
    custom = f.elements.prompt.value === auto ? null : f.elements.prompt.value; noteCustom(f);
  }
  root.addEventListener('input', e => {
    const f = e.target.closest('[data-pl-run]'); if (!f) return; init(f);
    const n = e.target.name;
    if (n === 'prompt') { if (editing) { custom = e.target.value; dirty(f); count(f, custom); noteCustom(f); } return; }
    if (n === 'closeText') { if (closeEditing) { closeCustom = e.target.value; dirty(f); } return; }
    dirty(f);
    if (['modelId', 'aiOther', 'inputFiles'].includes(n)) refresh();
    if (n === 'result') { syncFiles(f, false); autoState(f, 'result'); }
    if (n === 'outputFiles') { touched = true; syncFiles(f, false); }
  });
  root.addEventListener('change', e => { const f = e.target.closest('[data-pl-run]'); if (!f) return; if (e.target.name === 'modelId') { dirty(f); refresh(); }
    if (e.target.name === 'state') { dirty(f); f.dataset.stateTouched = 'true'; } });
  // v1.3: the state follows what the person does, unless they picked it themselves: copying the prompt starts the step,
  // pasting a closing summary finishes it. Nothing is saved until Salvar.
  function autoState(f, why) {
    const sel = f.elements.state; if (!sel || f.dataset.stateTouched === 'true') return;
    if (why === 'copy' && sel.value === 'Pendente') { sel.value = 'Em andamento'; return ' Situa\u00e7\u00e3o: Em andamento (salve para guardar).'; }
    if (why === 'result' && ['Pendente', 'Em andamento'].includes(sel.value) && /RESUMO\s+FINAL\s+DA\s+ETAPA/i.test(f.elements.result.value)) { sel.value = 'Conclu\u00edda'; api.say('Resumo final colado: situa\u00e7\u00e3o marcada como Conclu\u00edda. Troque se a etapa ainda n\u00e3o terminou.'); }
    return '';
  }
  function endCloseEdit(f, auto) {
    if (!closeEditing) return;
    closeEditing = false; f.elements.closeText.readOnly = true;
    const b = f.querySelector('[data-run-action=edit-close]'); b.textContent = 'Editar pedido'; b.setAttribute('aria-pressed', 'false');
    closeCustom = f.elements.closeText.value.trim() && f.elements.closeText.value !== auto ? f.elements.closeText.value : null;
    if (closeCustom === null) f.elements.closeText.value = auto;
    f.querySelector('#run-close-note').hidden = closeCustom === null; f.querySelector('[data-run-action=restore-close]').hidden = closeCustom === null;
  }
  async function copy(f, text, ok) {
    try { await navigator.clipboard.writeText(text); api.say(ok); }
    catch { const t = f.elements.prompt; const keep = t.value; t.value = text; t.select(); const done = document.execCommand?.('copy'); t.value = keep; api.say(done ? ok : 'N\u00e3o consegui copiar. Abra o prompt e use Ctrl+C.'); }
  }
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-run-action]'); if (!b) return;
    const c = current(); if (!c) return;
    const a = b.dataset.runAction, f = c.f;
    const autoClose = closingRequest(c.plan, c.id);
    if (a === 'copy') { const extra = autoState(f, 'copy') || ''; return copy(f, f.elements.prompt.value, 'Prompt copiado.' + extra); }
    if (a === 'copy-close') { endCloseEdit(f, autoClose); return copy(f, f.elements.closeText.value, 'Pedido de fechamento copiado.'); }
    if (a === 'edit-close') {
      if (closeEditing) { endCloseEdit(f, autoClose); return; }
      closeEditing = true; f.elements.closeText.readOnly = false; f.querySelector('[data-run-close]').open = true;
      b.textContent = 'Concluir edi\u00e7\u00e3o'; b.setAttribute('aria-pressed', 'true'); f.elements.closeText.focus(); return;
    }
    if (a === 'restore-close') { closeCustom = null; closeEditing = false; const t = f.elements.closeText; t.readOnly = true; t.value = autoClose; const eb = f.querySelector('[data-run-action=edit-close]'); eb.textContent = 'Editar pedido'; eb.setAttribute('aria-pressed', 'false'); f.querySelector('#run-close-note').hidden = true; b.hidden = true; dirty(f); api.say('Pedido de fechamento autom\u00e1tico restaurado.'); return; }
    if (a === 'edit-prompt') {
      if (editing) { endEdit(f, c.auto); return; }
      editing = true; f.elements.prompt.readOnly = false; f.querySelector('[data-run-prompt]').open = true;
      b.textContent = 'Concluir edi\u00e7\u00e3o'; b.setAttribute('aria-pressed', 'true'); f.elements.prompt.focus(); return;
    }
    if (a === 'restore-prompt') { custom = null; editing = false; f.elements.prompt.readOnly = true; const eb = f.querySelector('[data-run-action=edit-prompt]'); eb.textContent = 'Editar prompt'; eb.setAttribute('aria-pressed', 'false'); dirty(f); refresh(); api.say('Prompt autom\u00e1tico restaurado.'); return; }
    if (a === 'files-from-summary') { touched = false; syncFiles(f, true); dirty(f); return; }
    if (a === 'save') {
      endEdit(f, c.auto); endCloseEdit(f, autoClose);
      // v1.3: saving something with the state still "Não iniciado" is almost always a slip.
      if (c.vals.state === 'Pendente' && f.dataset.plDirty === 'true' && !confirm('A situa\u00e7\u00e3o da etapa continua como N\u00e3o iniciado. Salvar assim mesmo?\n\nCancelar volta para voc\u00ea escolher a situa\u00e7\u00e3o.')) { f.elements.state.focus(); return; }
      const patch = {...c.vals, promptCustom: custom === null ? '' : custom, closeCustom: closeCustom === null ? '' : closeCustom};
      await api.save(c.id, patch, 'Etapa salva.');
    }
  });
}
