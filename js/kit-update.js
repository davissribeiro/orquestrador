// Builds the file list of a step kit, optionally starting from a previous kit (ZIP or encapsulated DOCX).
// Rule: the files of the previous kit and the files picked now go through the same filter. A file enters when the step lists it as an
// input (what earlier steps produced plus what the person added) or when the person ticked "include the others". Secrets never enter.
// A file picked now replaces a file of the same name in the previous kit. Prompts of earlier steps are dropped unless asked to keep.
import {isSecret} from './kits.js';
import {sameFile} from './prompts.js';

export const PROMPT_RE = /^PROMPT_etapa-\d+\.md$/i;
const same = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

export function planKit({expected = [], kitFiles = [], picked = [], includeUnlisted = false, keepOldPrompts = false}) {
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
    if (named.get(key)?.from === 'kit') replaced.push(f.path);
    named.set(key, {file: f, from: 'new'});
  }
  const included = [], left = [], blocked = [];
  for (const {file, from} of named.values()) {
    if (isSecret(file.path)) { blocked.push(file.path); continue; }
    const listed = expected.some(x => sameFile(x, file.path));
    if (!expected.length || listed || includeUnlisted || (PROMPT_RE.test(file.path) && keepOldPrompts)) included.push({file, from}); else left.push(file.path);
  }
  const have = [...named.values()].map(x => x.file.path);
  const missing = expected.filter(x => !have.some(h => sameFile(x, h)));
  return {
    files: included.map(x => x.file), included: included.map(x => x.file.path), fromKit: included.filter(x => x.from === 'kit').map(x => x.file.path), fromNew: included.filter(x => x.from === 'new').map(x => x.file.path),
    replaced, duplicates, droppedPrompts, left, blocked, missing,
  };
}

// For the checklist of expected inputs: which are present among what the person gave (previous kit + new files).
export const inputStatus = (expected, paths) => expected.map(name => ({name, present: paths.some(p => sameFile(name, p))}));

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
