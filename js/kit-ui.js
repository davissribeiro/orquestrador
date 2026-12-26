// Kit dialog of a step: the prompt plus the files the step uses. It can start from a previous kit (ZIP or encapsulated DOCX), so the
// next step only needs the new files. DOCX encapsulado is the default format.
import {makeKit, unpack} from './kits.js';
import {effectivePrompt, stepInputFiles, splitNames, stepNumber} from './prompts.js';
import {planKit, inputStatus, emptyReason} from './kit-update.js';
import {sameFile} from './prompts.js';
import {download} from './step-run.js';

const enc = new TextEncoder(), LIMIT = 100 * 1024 * 1024;
const slug = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'etapa';
const TYPE = {zip: 'application/zip', embedded: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', text: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};

export function kitDialogMarkup({esc, plan, step}) {
  const {n} = stepNumber(plan, step.id), inputs = stepInputFiles(plan, step.id), outputs = splitNames(step.outputFiles);
  const li = (name, withState) => `<li data-kit-file="${esc(name)}">${esc(name)}${withState ? ` <span class="kit-st miss" data-state="missing">(falta)</span>` : ''}</li>`;
  return `<h2>Kit da etapa ${n}: ${esc(step.title)}</h2>
    <p>O kit leva o prompt desta etapa e os arquivos que ela usa. Para as etapas seguintes, envie o kit anterior e s\u00f3 os arquivos novos: o aplicativo monta o kit atualizado. Nada \u00e9 enviado a servidores.</p>
    <div class="kit-lists"><section><h3>Arquivos de entrada (${inputs.length})</h3><ul id="kit-inputs">${inputs.map(x => li(x, true)).join('') || '<li class="meta">Nenhum arquivo listado como entrada.</li>'}</ul></section>
      <section><h3>Arquivos gerados nesta etapa (${outputs.length})</h3><ul>${outputs.map(x => li(x, false)).join('') || '<li class="meta">Nenhum arquivo registrado.</li>'}</ul></section></div>
    <div class="form-grid">
      <label class="full">Kit anterior (opcional): ZIP ou DOCX encapsulado<input type="file" name="prevKit" accept=".zip,.docx,application/zip"></label>
      <p class="full meta" id="kit-prev-info" role="status"></p>
      <label class="full">Arquivos novos ou atualizados<input type="file" name="kitFiles" multiple></label>
      <ul class="full kit-new" id="kit-new" aria-label="Arquivos novos escolhidos"></ul>
      <label>Formato<select name="kitMode"><option value="embedded">DOCX encapsulado (padr\u00e3o)</option><option value="zip">ZIP</option><option value="text">DOCX textual</option></select></label>
      <label class="full"><input type="checkbox" name="kitUnlisted"> Incluir tamb\u00e9m arquivos que n\u00e3o est\u00e3o na lista de entrada desta etapa</label>
      <label class="full"><input type="checkbox" name="kitOldPrompts"> Manter os prompts de etapas anteriores que estiverem no kit anterior</label>
    </div>
    <p id="kit-status" role="status"></p>
    <div class="row"><button type="button" class="primary" data-kit="build">Gerar kit</button><button type="button" data-dlg="cancel">Fechar</button></div>`;
}

export function attachKit(dlg, api) {
  const esc = api.esc;
  let kitFiles = [];
  const q = n => dlg.querySelector(`[name=${n}]`), status = msg => { dlg.querySelector('#kit-status').textContent = msg; };
  const pickedNames = () => [...q('kitFiles').files].map(f => f.name);
  let prevName = '';
  function refreshList() {
    const {plan, step} = api.state(), newNames = pickedNames();
    for (const {name, state, label} of inputStatus(stepInputFiles(plan, step.id), {kitName: prevName, kitPaths: kitFiles.map(f => f.path), newNames})) {
      const li = [...dlg.querySelectorAll('#kit-inputs [data-kit-file]')].find(x => x.dataset.kitFile === name); if (!li) continue;
      const tag = li.querySelector('.kit-st'); tag.dataset.state = state; tag.className = 'kit-st ' + (state === 'missing' ? 'miss' : 'ok'); tag.textContent = `(${label})`;
    }
    // Each new file gets its own marker: attached, replaces a file of the previous kit, or not on this step's input list.
    const expected = stepInputFiles(plan, step.id), box = dlg.querySelector('#kit-new');
    box.innerHTML = newNames.map(n => {
      const replaces = kitFiles.some(f => sameFile(f.path, n)), listed = !expected.length || expected.some(x => sameFile(x, n));
      const note = replaces ? 'anexado, substitui o do kit anterior' : listed ? 'anexado' : 'anexado, fora da lista de entrada';
      return `<li data-new-file="${esc(n)}">${esc(n)} <span class="kit-st ${listed || replaces ? 'ok' : 'miss'}">(${note})</span></li>`;
    }).join('');
  }
  dlg.addEventListener('change', async e => {
    if (e.target.name === 'prevKit') {
      const file = e.target.files[0], info = dlg.querySelector('#kit-prev-info');
      if (!file) { kitFiles = []; prevName = ''; info.textContent = ''; refreshList(); return; }
      try {
        if (file.size > LIMIT) throw Error('Entrada acima de 100 MB');
        kitFiles = await unpack(new Uint8Array(await file.arrayBuffer()), file.name); prevName = file.name;
        const prompts = kitFiles.filter(f => /^PROMPT_etapa-\d+\.md$/i.test(f.path)).length;
        info.textContent = `Kit lido: ${kitFiles.length} arquivo(s)${prompts ? `, ${prompts} deles s\u00e3o prompts de etapas anteriores` : ''}. ${kitFiles.map(f => f.path).slice(0, 12).join(', ')}${kitFiles.length > 12 ? '\u2026' : ''}`;
      } catch (err) { kitFiles = []; prevName = ''; e.target.value = ''; info.textContent = 'N\u00e3o foi poss\u00edvel usar este kit: ' + err.message + (/encapsulado/.test(err.message) ? ' Um DOCX textual n\u00e3o pode ser atualizado; use um kit ZIP ou DOCX encapsulado.' : ''); }
      refreshList(); return;
    }
    if (e.target.name === 'kitFiles') refreshList();
  });
  async function build(btn) {
    const {project, plan, step, models} = api.state(), {n} = stepNumber(plan, step.id), mode = q('kitMode').value;
    const pickedList = [...q('kitFiles').files];
    if (!pickedList.length && !kitFiles.length) return status('Escolha um kit anterior ou os arquivos novos.');
    const names = pickedList.map(f => f.name.toLowerCase());
    if (new Set(names).size !== names.length) return status('H\u00e1 dois arquivos novos com o mesmo nome. Renomeie um deles.');
    if (pickedList.reduce((s, f) => s + f.size, 0) + kitFiles.reduce((s, f) => s + f.data.length, 0) > LIMIT) return status('Os arquivos passam de 100 MB.');
    const picked = []; for (const f of pickedList) picked.push({path: f.name, data: new Uint8Array(await f.arrayBuffer())});
    const r = planKit({expected: stepInputFiles(plan, step.id), kitFiles, picked, includeUnlisted: q('kitUnlisted').checked, keepOldPrompts: q('kitOldPrompts').checked, kitName: prevName});
    const promptPath = `PROMPT_etapa-${n}.md`, files = [{path: promptPath, data: enc.encode(effectivePrompt(project, plan, step.id, models))}, ...r.files.filter(f => f.path.toLowerCase() !== promptPath.toLowerCase())];
    const empty = []; for (const f of r.files) { const why = f.data.length > 30 * 1024 * 1024 ? '' : await emptyReason(f.path, f.data); if (why) empty.push(`${f.path} (${why})`); }
    let bytes; try { bytes = await makeKit(files, mode); } catch (err) { return status(err.message); }
    const name = `etapa-${n}-${slug(step.title)}.${mode === 'zip' ? 'zip' : 'docx'}`;
    download(name, bytes, TYPE[mode]);
    const list = a => a.join(', ');
    status([`Kit gerado com o prompt e ${r.included.length} arquivo(s)${kitFiles.length ? ` (${r.fromKit.length} do kit anterior, ${r.fromNew.length} novos)` : ''}.`,
      r.replaced.length && `Substitu\u00eddos pelos novos: ${list(r.replaced)}.`, r.droppedPrompts.length && `Prompts de etapas anteriores removidos: ${list(r.droppedPrompts)}.`,
      r.left.length && `Fora do kit, por n\u00e3o estarem na lista desta etapa: ${list(r.left)}.`, r.blocked.length && `Bloqueados por parecerem segredos: ${list(r.blocked)}.`,
      r.duplicates.length && `Ignorados por repetirem o nome: ${list(r.duplicates)}.`, r.kitListed && `O kit anterior (${prevName}) est\u00e1 na lista de entrada: ele foi lido e seus arquivos entraram no kit novo; o arquivo do kit n\u00e3o \u00e9 copiado para dentro dele.`, r.missing.length && `Arquivos da lista que faltam: ${list(r.missing)}.`,
      empty.length && `Aten\u00e7\u00e3o, parecem vazios: ${list(empty)}.`].filter(Boolean).join(' '));
  }
  dlg.addEventListener('click', async e => { const b = e.target.closest('[data-kit=build]'); if (!b) return; b.disabled = true; try { await build(b); } finally { b.disabled = false; } });
}
