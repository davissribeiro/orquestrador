// Run panel of one plan step: pick the AI, copy the prompt, register the result and build a hand-off kit.
// The app never runs the step. The person pastes the prompt into the AI and brings the result back.
import {buildStepPrompt, promptWarnings, stepInputFiles, splitNames, sameFile, accessLabel, stepNumber, MAX_RESULT} from './prompts.js';
import {makeKit, isSecret} from './kits.js';

const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'etapa';
const enc = new TextEncoder();
const LIMIT = 100 * 1024 * 1024;

export function download(name, bytes, type) {
  const url = URL.createObjectURL(new Blob([bytes], {type})), a = document.createElement('a');
  a.href = url; a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function runMarkup({esc, project, plan, step, models}) {
  const {n, total} = stepNumber(plan, step.id), prompt = buildStepPrompt(project, plan, step.id, models), warns = promptWarnings(project, plan, step.id, models);
  const opt = m => `<option value="${esc(m.id)}" ${m.id === step.modelId ? 'selected' : ''}>${esc([m.name || 'Variante n\u00e3o informada', m.platform, m.plan, m.accessLabel].filter(Boolean).join(' / '))} (${esc(m.availability || 'Desconhecida')})</option>`;
  const gone = step.modelId && !models.some(m => m.id === step.modelId) ? `<option value="${esc(step.modelId)}" selected>Acesso removido de Meus modelos</option>` : '';
  return `<form class="card run-panel" data-pl-run data-pl-dirty="false" data-step-id="${esc(step.id)}" aria-label="Executar etapa ${n}">
    <h2>Etapa ${n} de ${total}: ${esc(step.title)}</h2>
    <p>Escolha a IA, copie o prompt, cole na IA e traga o resultado de volta. O aplicativo n\u00e3o executa a etapa.</p>
    <div class="form-grid">
      <label>IA desta etapa (de Meus modelos)<select name="modelId"><option value="">N\u00e3o escolhida</option>${gone}${models.map(opt).join('')}</select></label>
      <label>Outra IA (quando n\u00e3o estiver em Meus modelos)<input name="aiOther" maxlength="200" value="${esc(step.aiOther || '')}"></label>
      <label class="full">Arquivos que voc\u00ea vai anexar nesta etapa, al\u00e9m dos gerados pelas etapas anteriores (um por linha)<textarea name="inputFiles" maxlength="2000" rows="2">${esc(step.inputFiles || '')}</textarea></label>
    </div>
    <h3>Prompt</h3>
    <div id="run-warnings" role="status">${warns.map(w => `<p class="tag warn">${esc(w)}</p>`).join('')}</div>
    <label>Prompt pronto para copiar<textarea name="prompt" readonly rows="14">${esc(prompt)}</textarea></label>
    <p class="meta" id="run-count">${prompt.length.toLocaleString('pt-BR')} caracteres</p>
    <div class="row"><button type="button" class="primary" data-run-action="copy">Copiar prompt</button></div>
    <h3>Resultado</h3>
    <label>Resultado da IA (cole aqui o que ela devolveu)<textarea name="result" maxlength="${MAX_RESULT}" rows="8">${esc(step.result || '')}</textarea></label>
    <label>Arquivos gerados nesta etapa (um por linha)<textarea name="outputFiles" maxlength="2000" rows="2">${esc(step.outputFiles || '')}</textarea></label>
    <div class="row"><button type="button" class="primary" data-run-action="save">Salvar</button><button type="button" data-run-action="save-done">Salvar e marcar como conclu\u00edda</button><button type="button" data-pl-action="run-close">Fechar</button></div>
    <h3>Kit para levar a outra IA</h3>
    <p>Escolha os arquivos no seu computador. Entram no kit o prompt e s\u00f3 os arquivos listados como entrada desta etapa.</p>
    <div class="form-grid">
      <label>Arquivos<input type="file" name="kitFiles" multiple></label>
      <label>Formato<select name="kitMode"><option value="zip">ZIP</option><option value="embedded">DOCX encapsulado</option><option value="text">DOCX textual</option></select></label>
      <label class="full"><input type="checkbox" name="kitUnlisted"> Incluir tamb\u00e9m arquivos que n\u00e3o est\u00e3o na lista desta etapa</label>
    </div>
    <div class="row"><button type="button" data-run-action="kit">Montar kit</button></div>
    <p id="run-kit-status" role="status"></p>
  </form>`;
}

const val = (form, name) => form.elements[name]?.value ?? '';
export const readRun = form => ({modelId: val(form, 'modelId'), aiOther: val(form, 'aiOther').trim(), inputFiles: val(form, 'inputFiles'), result: val(form, 'result'), outputFiles: val(form, 'outputFiles')});

export function attachRun(root, api) {
  const form = () => root.querySelector('[data-pl-run]');
  const current = () => {
    const f = form(); if (!f) return null;
    const {project, plan, models} = api.state(), id = f.dataset.stepId, vals = readRun(f);
    const patched = {...plan, steps: plan.steps.map(s => s.id === id ? {...s, modelId: vals.modelId, aiOther: vals.aiOther, inputFiles: vals.inputFiles} : s)};
    return {f, id, vals, project, plan: patched, models, prompt: buildStepPrompt(project, patched, id, models)};
  };
  const status = msg => { const e = root.querySelector('#run-kit-status'); if (e) e.textContent = msg; api.say(msg); };
  const refresh = () => {
    const c = current(); if (!c) return;
    c.f.elements.prompt.value = c.prompt;
    root.querySelector('#run-count').textContent = c.prompt.length.toLocaleString('pt-BR') + ' caracteres';
    root.querySelector('#run-warnings').innerHTML = promptWarnings(c.project, c.plan, c.id, c.models).map(w => `<p class="tag warn">${api.esc(w)}</p>`).join('');
  };
  root.addEventListener('input', e => {
    const f = e.target.closest('[data-pl-run]'); if (!f) return;
    if (e.target.name !== 'kitFiles' && e.target.name !== 'kitMode' && e.target.name !== 'kitUnlisted') f.dataset.plDirty = 'true';
    if (['modelId', 'aiOther', 'inputFiles'].includes(e.target.name)) refresh();
  });
  root.addEventListener('change', e => { if (e.target.closest('[data-pl-run]') && ['modelId'].includes(e.target.name)) { e.target.closest('[data-pl-run]').dataset.plDirty = 'true'; refresh(); } });
  async function buildKit(c) {
    const picked = [...c.f.elements.kitFiles.files];
    if (!picked.length) return status('Escolha os arquivos do kit.');
    const expected = stepInputFiles(c.plan, c.id), unlisted = c.f.elements.kitUnlisted.checked;
    const chosen = [], left = [], blocked = [];
    for (const file of picked) {
      if (isSecret(file.name)) { blocked.push(file.name); continue; }
      if (!expected.length || unlisted || expected.some(x => sameFile(x, file.name))) chosen.push(file); else left.push(file.name);
    }
    const missing = expected.filter(x => !picked.some(f => sameFile(x, f.name)));
    const names = chosen.map(f => f.name.toLowerCase());
    if (new Set(names).size !== names.length) return status('H\u00e1 dois arquivos com o mesmo nome. Renomeie um deles.');
    if (chosen.reduce((s, f) => s + f.size, 0) > LIMIT) return status('Os arquivos passam de 100 MB.');
    const {n} = stepNumber(c.plan, c.id), mode = c.f.elements.kitMode.value;
    const files = [{path: `PROMPT_etapa-${n}.md`, data: enc.encode(c.prompt)}];
    for (const f of chosen) files.push({path: f.name, data: new Uint8Array(await f.arrayBuffer())});
    let bytes; try { bytes = await makeKit(files, mode); } catch (err) { return status(err.message); }
    const title = c.plan.steps.find(s => s.id === c.id).title, name = `etapa-${n}-${slug(title)}.${mode === 'zip' ? 'zip' : 'docx'}`;
    download(name, bytes, mode === 'zip' ? 'application/zip' : 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    status([`Kit gerado com o prompt e ${chosen.length} arquivo(s).`, left.length && `Fora do kit, por n\u00e3o estarem na lista desta etapa: ${left.join(', ')}.`, blocked.length && `Bloqueados por parecerem segredos: ${blocked.join(', ')}.`, missing.length && `Arquivos da lista que voc\u00ea n\u00e3o escolheu: ${missing.join(', ')}.`].filter(Boolean).join(' '));
  }
  root.addEventListener('click', async e => {
    const b = e.target.closest('[data-run-action]'); if (!b) return;
    const c = current(); if (!c) return;
    const a = b.dataset.runAction;
    if (a === 'copy') {
      try { await navigator.clipboard.writeText(c.prompt); status('Prompt copiado.'); }
      catch { const t = c.f.elements.prompt; t.select(); status(document.execCommand?.('copy') ? 'Prompt copiado.' : 'N\u00e3o consegui copiar. O texto est\u00e1 selecionado; use Ctrl+C.'); }
      return;
    }
    if (a === 'save' || a === 'save-done') {
      const patch = {...c.vals}; if (a === 'save-done') patch.state = 'Conclu\u00edda';
      await api.save(c.id, patch, a === 'save-done' ? 'Resultado salvo e etapa conclu\u00edda.' : 'Resultado salvo.');
      return;
    }
    if (a === 'kit') { b.disabled = true; try { await buildKit(c); } finally { b.disabled = false; } }
  });
}
