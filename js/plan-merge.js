// Replanning without losing work. A step that already has progress (a final summary, files, a chosen AI, a state other than Pendente)
// is never dropped silently: it is carried into the proposal with its data, and the screen shows a red notice on it.
import {hasProgress, schedule, updateStep, stateLabel} from './planner.js';

export const normTitle = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const PLAN_FIELDS = ['taskCategory', 'complexity', 'surface', 'anchor', 'planStep', 'plannerAi'];
const splitCount = t => String(t || '').split(/[\n,;]+/).map(x => x.trim()).filter(Boolean).length;

export function describeProgress(s) {
  const out = [`situa\u00e7\u00e3o ${stateLabel(s.state)}`];
  if (String(s.result || '').trim()) out.push(`resumo final (${String(s.result).trim().length.toLocaleString('pt-BR')} caracteres)`);
  if (splitCount(s.outputFiles)) out.push(`${splitCount(s.outputFiles)} arquivo(s) gerado(s)`);
  if (s.modelId || String(s.aiOther || '').trim()) out.push('IA escolhida');
  if (String(s.promptCustom || '').trim()) out.push('prompt editado');
  return out.join(', ');
}

// current: the saved plan. proposal: a generated or imported plan. opts.preferProposalData: for imports, the file's own data wins
// when it has progress too (the red notice then says what was replaced).
export function mergeProgress(current, proposal, opts = {}) {
  const filled = (current?.steps || []).filter(hasProgress);
  const steps = proposal.steps.map(s => ({...s})), notices = new Map(), keptIds = new Set(), idMap = new Map(), matched = new Set();
  const unmatched = [];
  for (const f of filled) {
    const gi = steps.findIndex((g, i) => !matched.has(i) && normTitle(g.title) === normTitle(f.title));
    if (gi < 0) { unmatched.push(f); continue; }
    matched.add(gi);
    const g = steps[gi];
    if (opts.preferProposalData && hasProgress(g)) {
      steps[gi] = {...g, id: f.id}; idMap.set(g.id, f.id);
      notices.set(f.id, {kind: 'replaced', text: `Os dados atuais desta etapa (${describeProgress(f)}) ser\u00e3o substitu\u00eddos pelos do arquivo importado.`});
    } else {
      // v1.2: the step keeps its progress, and takes from the proposal the plan fields it does not have yet (type, difficulty, where it runs...).
      const fill = Object.fromEntries(PLAN_FIELDS.filter(k => !String(f[k] ?? '').trim() && String(g[k] ?? '').trim()).map(k => [k, g[k]]));
      steps[gi] = {...f, ...fill, deps: g.deps}; idMap.set(g.id, f.id); keptIds.add(f.id);
      notices.set(f.id, {kind: 'kept', text: `Etapa j\u00e1 preenchida: mantida com os dados atuais (${describeProgress(f)}). Se voc\u00ea remov\u00ea-la da proposta, esses dados ser\u00e3o perdidos.`});
    }
  }
  for (const f of unmatched) {
    steps.push({...f, deps: []}); keptIds.add(f.id);
    notices.set(f.id, {kind: 'kept', text: `Etapa j\u00e1 preenchida que n\u00e3o existe na proposta: mantida com os dados atuais (${describeProgress(f)}). Revise as depend\u00eancias dela; se voc\u00ea remov\u00ea-la, esses dados ser\u00e3o perdidos.`, extra: true});
  }
  const finalIds = new Set(steps.map(s => s.id)), byTitle = new Map(steps.map(s => [normTitle(s.title), s.id]));
  const oldById = new Map((current?.steps || []).map(s => [s.id, s]));
  const fixed = steps.map(s => {
    const isExtra = unmatched.some(u => u.id === s.id);
    let deps = isExtra ? (oldById.get(s.id).deps || []).map(d => finalIds.has(d) ? d : byTitle.get(normTitle(oldById.get(d)?.title))).filter(Boolean)
      : s.deps.map(d => idMap.get(d) || d);
    deps = [...new Set(deps.filter(d => d !== s.id && finalIds.has(d)))];
    return {...s, deps};
  });
  let result = {...proposal, steps: fixed};
  if (!schedule(fixed).ok) result = {...proposal, steps: fixed.map(s => unmatched.some(u => u.id === s.id) ? {...s, deps: []} : s)};
  return {plan: result, notices, keptIds};
}

// What a candidate plan would do to the saved plan's progress: steps removed and steps whose recorded data changes.
export function progressLoss(current, candidate) {
  const now = new Map((candidate?.steps || []).map(s => [s.id, s])), removed = [], changed = [];
  for (const s of (current?.steps || []).filter(hasProgress)) {
    const n = now.get(s.id);
    if (!n) { removed.push(s.title); continue; }
    if (['result', 'outputFiles', 'inputFiles', 'modelId', 'aiOther', 'state', 'promptCustom'].some(k => String(n[k] ?? '') !== String(s[k] ?? '')) || ['taskCategory', 'complexity'].some(k => String(s[k] ?? '') && String(n[k] ?? '') !== String(s[k]))) changed.push(s.title);
  }
  return {removed, changed};
}

// Renames file names listed in the plan (generated files and files added by hand) after the person confirms that the real files have other names.
// Only exact lines are replaced, so no other text changes. Returns the new plan and how many steps changed, or an error.
export function renameFiles(plan, renames) {
  const map = new Map((renames || []).map(r => [String(r.from).toLowerCase(), r.to]));
  let cur = plan, changed = 0;
  for (const s of plan.steps) {
    const patch = {};
    for (const key of ['outputFiles', 'inputFiles']) {
      const lines = String(s[key] || '').split('\n'); let hit = false;
      const out = lines.map(l => { const to = map.get(l.trim().toLowerCase()); if (to !== undefined && l.trim() !== to) { hit = true; return to; } return l; });
      if (hit) patch[key] = [...new Set(out)].join('\n');
    }
    if (Object.keys(patch).length) { const r = updateStep(cur, s.id, patch); if (r.error) return r; cur = r.plan; changed++; }
  }
  return {plan: cur, changed};
}
