// Builds the file list of a step kit, optionally starting from a previous kit (ZIP or encapsulated DOCX).
// Rule: the files of the previous kit and the files picked now go through the same filter. A file enters when the step lists it as an
// input (what earlier steps produced plus what the person added) or when the person ticked "include the others". Secrets never enter.
// A file picked now replaces a file of the same name in the previous kit. Prompts of earlier steps are dropped unless asked to keep.
import {isSecret} from './kits.js';
import {matchFiles, score, baseOf} from './file-match.js';

export const PROMPT_RE = /^PROMPT_etapa-\d+\.md$/i;
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

export function planKit({expected = [], kitFiles = [], picked = [], includeUnlisted = false, keepOldPrompts = false, kitName = ''}) {
  const named = new Map(); // lowercase path -> {file, from}
  const replaced = [], duplicates = [], droppedPrompts = [];
  for (const f of kitFiles) {
    if (PROMPT_RE.test(f.path) && !keepOldPrompts) { droppedPrompts.push(f.path); continue; }
    named.set(f.path.toLowerCase(), {file: f, from: 'kit'});
  }
  const pickedSeen = new Set();
  for (const f of picked) {
    const key = f.path.toLowerCase();
    if (pickedSeen.has(key)) { duplicates.push(f.path); continue; }
    pickedSeen.add(key);
    // A new file replaces a file of the previous kit with the same name, or with a name that is clearly the same file.
    const twin = [...named.entries()].find(([, v]) => v.from === 'kit' && ['exact', 'equivalent'].includes(score(v.file.path, f.path).kind));
    if (twin) { replaced.push(twin[1].file.path.toLowerCase() === f.path.toLowerCase() ? f.path : `${twin[1].file.path} \u2192 ${f.path}`); named.delete(twin[0]); }
    named.set(key, {file: f, from: 'new'});
  }
  // Names reported by the AI against the names of the files that were really attached (new files first, then the previous kit).
  const actual = [...named.values()].map(v => v.file.path), found = matchFiles(expected, actual);
  const matchOf = new Map(found.map(m => [m.actual, m]));
  const included = [], left = [], blocked = [];
  for (const {file, from} of named.values()) {
    if (isSecret(file.path)) { blocked.push(file.path); continue; }
    const listed = !!matchOf.get(file.path)?.kind;
    // Files the person chose now always enter: they were picked on purpose. The list only filters the files that come from the previous kit.
    if (from === 'new' || !expected.length || listed || includeUnlisted || (PROMPT_RE.test(file.path) && keepOldPrompts)) included.push({file, from}); else left.push(file.path);
  }
  const used = new Set(found.filter(m => m.kind).map(m => m.expected));
  // The previous kit is read, not copied: when the step lists it as an input it is satisfied by the attachment itself and is never missing.
  const missing = expected.filter(x => !used.has(x) && !(kitName && score(x, kitName).kind));
  const kitListed = !!kitName && expected.some(x => score(x, kitName).kind);
  // Registered names that differ from the attached file: the screen offers to update the list instead of calling it an error.
  const renames = found.filter(m => m.kind === 'equivalent' || m.kind === 'probable').filter(m => baseOf(m.expected) !== baseOf(m.actual)).map(m => ({from: m.expected, to: m.actual, kind: m.kind}));
  return {
    files: included.map(x => x.file), included: included.map(x => x.file.path), fromKit: included.filter(x => x.from === 'kit').map(x => x.file.path), fromNew: included.filter(x => x.from === 'new').map(x => x.file.path),
    replaced, duplicates, droppedPrompts, left, blocked, missing, kitListed, matches: found, renames,
  };
}

// Where each expected input comes from. Order matters: the attached previous kit itself, then new files, then files inside the previous kit.
export const INPUT_STATE = {kit: 'kit anexado', new: 'anexado', inside: 'no kit anterior', missing: 'falta'};
export function inputStatus(expected, {kitName = '', kitPaths = [], newNames = []} = {}) {
  const actual = [...newNames, ...kitPaths], found = matchFiles(expected, actual), byExpected = new Map(found.filter(m => m.kind).map(m => [m.expected, m]));
  return expected.map(name => {
    if (kitName && score(name, kitName).kind) return {name, state: 'kit', label: INPUT_STATE.kit, present: true, kind: 'exact', actual: kitName};
    const m = byExpected.get(name);
    if (!m) return {name, state: 'missing', label: INPUT_STATE.missing, present: false, kind: null, actual: ''};
    const state = newNames.includes(m.actual) ? 'new' : 'inside', base = INPUT_STATE[state];
    const label = m.kind === 'exact' ? base : m.kind === 'equivalent' ? `${base}, mesmo nome sem acentos` : `${base}, parece ser ${m.actual}`;
    return {name, state, label, present: true, kind: m.kind, actual: m.actual};
  });
}

// A generated file that is empty is a likely sign that the AI only described it. Warn, never block.
const dec = new TextDecoder('utf-8');
export async function emptyReason(name, data) {
  if (!data || data.length === 0) return 'arquivo vazio (0 bytes)';
  const ext = (String(name).match(/\.([A-Za-z0-9]+)$/) || [])[1]?.toLowerCase();
  if (ext === 'json') {
    try { const v = JSON.parse(dec.decode(data).replace(/^\uFEFF/, '')); if (v === null || (typeof v === 'object' && !Object.keys(v).length) || v === '') return 'JSON sem conte\u00fado'; }
    catch { return ''; }
    return '';
  }
  if (['txt', 'md', 'csv', 'html', 'htm', 'xml', 'js', 'css', 'py'].includes(ext)) { try { return dec.decode(data).trim() ? '' : 'arquivo sem texto'; } catch { return ''; } }
  if (['docx', 'xlsx', 'pptx'].includes(ext) && globalThis.JSZip) {
    try {
      const z = await globalThis.JSZip.loadAsync(data);
      if (ext === 'docx') { const x = await z.file('word/document.xml')?.async('text'); if (x != null && !/<w:t[ >]/.test(x) && !/<w:drawing|<w:pict|<w:object/.test(x)) return 'documento sem texto'; }
      if (ext === 'xlsx') { const sheets = Object.keys(z.files).filter(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)); let any = false; for (const n of sheets) if (/<c[ >]/.test(await z.file(n).async('text'))) any = true; if (sheets.length && !any) return 'planilha sem c\u00e9lulas preenchidas'; }
    } catch { return ''; }
  }
  return '';
}
