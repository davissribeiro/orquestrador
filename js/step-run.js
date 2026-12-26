// Run screen of one plan step (full screen). Pick the AI, copy the prompt (hidden until asked for, editable only on request), have the
// conversation in the AI, then paste the final summary the AI writes when asked to close the step. The list of final files is read
// from that summary. The app never runs the step.
import {STATES, stateLabel} from './planner.js';
import {buildStepPrompt, effectivePrompt, promptWarnings, closingRequest, stepNumber, parseFinalFiles, hasFinalFilesSection, splitNames, MAX_RESULT, CLOSE_WORD, FINAL_HEADING, PLAN_HEADING, extractPlan} from './prompts.js';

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
  return n ? `O resumo traz o ${PLAN_HEADING} com ${n} etapa(s). Ao salvar, o planejamento abre a compara\u00e7\u00e3o com o plano atual.` : `O resumo n\u00e3o traz a se\u00e7\u00e3o ${PLAN_HEADING} com etapas. Pe\u00e7a o fechamento de novo se quiser o plano.`;
};

export function runMarkup({esc, project, plan, step, models}) {
  const {n, total} = stepNumber(plan, step.id), prompt = effectivePrompt(project, plan, step.id, models), warns = promptWarnings(project, plan, step.id, models), custom = !!String(step.promptCustom || '').trim();
  const opt = m => `<option value="${esc(m.id)}" ${m.id === step.modelId ? 'selected' : ''}>${esc([m.name || 'Variante n\u00e3o informada', m.platform, m.plan, m.accessLabel].filter(Boolean).join(' / '))} (${esc(m.availability || 'Desconhecida')})</option>`;
  const gone = step.modelId && !models.some(m => m.id === step.modelId) ? `<option value="${esc(step.modelId)}" selected>Acesso removido de Meus modelos</option>` : '';
  return `<form class="card run-panel" data-pl-run data-pl-dirty="false" data-step-id="${esc(step.id)}" aria-label="Executar etapa ${n}">
    <h2>Etapa ${n} de ${total}: ${esc(step.title)}</h2>
    <p>Escolha a IA, copie o prompt e cole na IA. A etapa pode levar v\u00e1rias mensagens. Quando terminar, escreva <strong>${CLOSE_WORD}</strong> (ou use o pedido de fechamento abaixo) e cole aqui o resumo final que a IA devolver. O aplicativo n\u00e3o executa a etapa.</p>
    <div data-run-rec></div>
    <div class="form-grid">
      <label>IA desta etapa (de Meus modelos)<select name="modelId"><option value="">N\u00e3o escolhida</option>${gone}${models.map(opt).join('')}</select></label>
      <label>Outra IA (quando n\u00e3o estiver em Meus modelos)<input name="aiOther" maxlength="200" value="${esc(step.aiOther || '')}"></label>
      <label class="full plan-dep"><input type="checkbox" name="planStep" value="sim" ${step.planStep === 'sim' ? 'checked' : ''}> Pedir o plano do projeto no fechamento desta etapa (a IA devolve as etapas com tipo de trabalho, dificuldade, onde roda e a IA que ela sugere; ao salvar o resumo, o planejamento abre a compara\u00e7\u00e3o)</label>
      <label class="full">Arquivos que voc\u00ea vai anexar nesta etapa, al\u00e9m dos gerados pelas etapas anteriores (um por linha)<textarea name="inputFiles" maxlength="2000" rows="2">${esc(step.inputFiles || '')}</textarea></label>
    </div>
    <h3>Prompt</h3>
    <div id="run-warnings" role="status">${warns.map(w => `<p class="tag warn">${esc(w)}</p>`).join('')}</div>
    <div class="row"><button type="button" class="primary" data-run-action="copy">Copiar prompt</button><button type="button" data-run-action="copy-close">Copiar pedido de fechamento</button></div>
    <details class="run-prompt" data-run-prompt${custom ? ' open' : ''}><summary>Ver ou editar o prompt <span class="meta" id="run-count">(${prompt.length.toLocaleString('pt-BR')} caracteres)</span></summary>
      <p class="tag warn" id="run-custom-note" ${custom ? '' : 'hidden'}>Prompt editado \u00e0 m\u00e3o: ele n\u00e3o acompanha mais as mudan\u00e7as de IA e de arquivos.</p>
      <label>Prompt<textarea name="prompt" readonly rows="14">${esc(prompt)}</textarea></label>
      <div class="row"><button type="button" data-run-action="edit-prompt" aria-pressed="false">Editar prompt</button><button type="button" data-run-action="restore-prompt" ${custom ? '' : 'hidden'}>Restaurar prompt autom\u00e1tico</button></div>
    </details>
    <h3>Resumo final da etapa</h3>
    <label>Cole aqui o resumo final que a IA escreveu quando voc\u00ea pediu o fechamento<textarea name="result" maxlength="${MAX_RESULT}" rows="8">${esc(step.result || '')}</textarea></label>
    <label>Arquivos finais gerados nesta etapa (um por linha, com a extens\u00e3o)<textarea name="outputFiles" maxlength="2000" rows="3">${esc(step.outputFiles || '')}</textarea></label>
    <p id="run-files-hint" role="status" class="meta">${esc(hint(step.result || '', step.outputFiles || '', false))}</p>
    <p id="run-plan-hint" role="status" class="meta">${esc(planHint(step.result || '', step.planStep === 'sim'))}</p>
    <div class="row"><button type="button" data-run-action="files-from-summary">Preencher a partir do resumo</button><button type="button" data-run-action="compare-plan" ${step.planStep === 'sim' ? '' : 'hidden'}>Salvar e comparar com o plano do resumo</button></div>
    <label class="run-state">Situa\u00e7\u00e3o da etapa<select name="state">${STATES.map(v => `<option value="${esc(v)}" ${v === step.state ? 'selected' : ''}>${esc(stateLabel(v))}</option>`).join('')}</select></label>
    <div class="row"><button type="button" class="primary" data-run-action="save">Salvar</button><button type="button" data-pl-action="run-close">Fechar</button></div>
  </form>`;
}

const val = (form, name) => form.elements[name]?.value ?? '';
export const readRun = form => ({state: val(form, 'state'), modelId: val(form, 'modelId'), aiOther: val(form, 'aiOther').trim(), inputFiles: val(form, 'inputFiles'), result: val(form, 'result'), outputFiles: val(form, 'outputFiles'), planStep: form.elements.planStep?.checked ? 'sim' : ''});

export function attachRun(root, api) {
  let custom = null, editing = false, touched = false, inited = null;
  const form = () => root.querySelector('[data-pl-run]');
  const init = f => {
    if (f === inited) return; inited = f;
    const {plan} = api.state(), s = plan.steps.find(x => x.id === f.dataset.stepId) || {};
    custom = String(s.promptCustom || '').trim() ? s.promptCustom : null; editing = false;
    touched = !!String(s.outputFiles || '').trim() && splitNames(s.outputFiles).join('\n') !== parseFinalFiles(s.result).join('\n');
  };
  const current = () => {
    const f = form(); if (!f) return null; init(f);
    const {project, plan, models} = api.state(), id = f.dataset.stepId, vals = readRun(f);
    const patched = {...plan, steps: plan.steps.map(s => s.id === id ? {...s, modelId: vals.modelId, aiOther: vals.aiOther, inputFiles: vals.inputFiles, planStep: vals.planStep, promptCustom: ''} : s)};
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
    const ph = f.querySelector('#run-plan-hint'); if (ph) ph.textContent = planHint(r, !!f.elements.planStep?.checked);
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
    dirty(f);
    if (['modelId', 'aiOther', 'inputFiles'].includes(n)) refresh();
    if (n === 'result') syncFiles(f, false);
    if (n === 'outputFiles') { touched = true; syncFiles(f, false); }
  });
  root.addEventListener('change', e => { const f = e.target.closest('[data-pl-run]'); if (!f) return; if (e.target.name === 'modelId') { dirty(f); refresh(); }
    if (e.target.name === 'planStep') { dirty(f); refresh(); syncFiles(f, false); const b = f.querySelector('[data-run-action=compare-plan]'); if (b) b.hidden = !e.target.checked; } });
  async function copy(f, text, ok) {
    try { await navigator.clipboard.writeText(text); api.say(ok); }
    catch { const t = f.elements.prompt; const keep = t.value; t.value = text; t.select(); const done = document.execCommand?.('copy'); t.value = keep; api.say(done ? ok : 'N\u00e3o consegui copiar. Abra o prompt e use Ctrl+C.'); }
  }
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-run-action]'); if (!b) return;
    const c = current(); if (!c) return;
    const a = b.dataset.runAction, f = c.f;
    if (a === 'copy') return copy(f, f.elements.prompt.value, 'Prompt copiado.');
    if (a === 'copy-close') return copy(f, closingRequest(c.plan, c.id), 'Pedido de fechamento copiado.');
    if (a === 'edit-prompt') {
      if (editing) { endEdit(f, c.auto); return; }
      editing = true; f.elements.prompt.readOnly = false; f.querySelector('[data-run-prompt]').open = true;
      b.textContent = 'Concluir edi\u00e7\u00e3o'; b.setAttribute('aria-pressed', 'true'); f.elements.prompt.focus(); return;
    }
    if (a === 'restore-prompt') { custom = null; editing = false; f.elements.prompt.readOnly = true; const eb = f.querySelector('[data-run-action=edit-prompt]'); eb.textContent = 'Editar prompt'; eb.setAttribute('aria-pressed', 'false'); dirty(f); refresh(); api.say('Prompt autom\u00e1tico restaurado.'); return; }
    if (a === 'files-from-summary') { touched = false; syncFiles(f, true); dirty(f); return; }
    if (a === 'save' || a === 'compare-plan') {
      endEdit(f, c.auto);
      const patch = {...c.vals, promptCustom: custom === null ? '' : custom};
      await api.save(c.id, patch, 'Etapa salva.', {comparePlan: a === 'compare-plan'});
    }
  });
}
