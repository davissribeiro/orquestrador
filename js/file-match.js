// Matching of file names. An AI reports names in its text ("plano_tecnico_hub_projetos_v2.md"), but the file that is downloaded often has another
// name: accents turn into "_" ("t_cnico"), a "_0" appears ("v2_0"), words are added or dropped. A mismatch is not an error: this module says how
// sure it is, and the screen shows the answer instead of "missing". Rules, in order:
//   exact       the same name (any case, with or without folder)
//   equivalent  the same name once accents, case and separators (_ - space .) are ignored
//   probable    clearly the same file with small differences: same extension, same version numbers, similar letters, a unique best match
// Different version numbers never match ("plano_v2.md" is not "plano_v3.md"), and different extensions never match.
const fold = s => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const baseOf = p => String(p ?? '').replace(/\\/g, '/').split('/').pop();
export function splitName(name) {
  const b = baseOf(name), i = b.lastIndexOf('.');
  return i > 0 && i < b.length - 1 ? {stem: b.slice(0, i), ext: fold(b.slice(i + 1))} : {stem: b, ext: ''};
}
// Letters and digits only, lowercase, accents removed. A character that a download turned into "_" simply disappears from both sides.
// A trailing "_0" group is a version that adds nothing ("v2_0" is "v2").
const trimZero = stem => String(stem).replace(/([_\-.\s]+0+)+$/, '');
export const stemKey = stem => fold(trimZero(stem)).replace(/[^a-z0-9]+/g, '');
// Version signature: the digit groups of the stem, with trailing zero groups dropped ("v2_0" and "v2" are the same version; "v2_1" is not).
export function versionOf(stem) {
  const g = fold(stem).match(/\d+/g) || [];
  const out = g.map(x => String(Number(x)));
  while (out.length > 1 && out[out.length - 1] === '0') out.pop();
  if (out.length === 1 && out[0] === '0') return [];
  return out;
}
const bigrams = s => { const m = new Map(); for (let i = 0; i < s.length - 1; i++) { const g = s.slice(i, i + 2); m.set(g, (m.get(g) || 0) + 1); } return m; };
export function similarity(a, b) {
  if (!a || !b) return 0; if (a === b) return 1;
  const A = bigrams(a), B = bigrams(b); let hit = 0, total = 0;
  for (const [, n] of A) total += n; for (const [, n] of B) total += n;
  for (const [g, n] of A) hit += Math.min(n, B.get(g) || 0);
  return total ? (2 * hit) / total : 0;
}
// The word-level view: how many of the shorter name's words appear (as prefixes) in the other name. Catches "especifica_o_de_dados" vs "especificacao_dados".
const words = stem => fold(stem).split(/[^a-z0-9]+/).filter(w => w.length > 1);
function wordShare(a, b) {
  const A = words(a), B = words(b); if (!A.length || !B.length) return 0;
  const [s, l] = A.length <= B.length ? [A, B] : [B, A];
  const ok = s.filter(w => l.some(x => x === w || (w.length >= 4 && x.length >= 4 && (x.startsWith(w.slice(0, 4)) || w.startsWith(x.slice(0, 4)))))).length;
  return ok / s.length;
}
export const PROBABLE = 0.74;
export function score(expected, actual) {
  const e = splitName(expected), a = splitName(actual);
  if (e.ext !== a.ext) return {kind: null, score: 0};
  if (baseOf(expected).toLowerCase() === baseOf(actual).toLowerCase()) return {kind: 'exact', score: 1};
  const ek = stemKey(e.stem), ak = stemKey(a.stem);
  if (ek && ek === ak) return {kind: 'equivalent', score: 0.99};
  const ve = versionOf(e.stem), va = versionOf(a.stem);
  if (ve.join('.') !== va.join('.')) return {kind: null, score: 0};
  const s = Math.max(similarity(ek, ak), 0.5 * similarity(ek, ak) + 0.5 * wordShare(e.stem, a.stem) * Math.min(1, similarity(ek, ak) + 0.25));
  return {kind: s >= PROBABLE ? 'probable' : null, score: s};
}
// Pairs expected names with actual files, one to one, best score first. Returns one entry per actual file.
export function matchFiles(expected, actual) {
  const pairs = [];
  expected.forEach((e, i) => actual.forEach((a, j) => { const r = score(e, a); if (r.kind) pairs.push({i, j, ...r}); }));
  pairs.sort((x, y) => y.score - x.score || x.i - y.i || x.j - y.j);
  const usedE = new Set(), usedA = new Set(), out = new Map();
  for (const p of pairs) {
    if (usedE.has(p.i) || usedA.has(p.j)) continue;
    // A probable match must stand clearly above any other candidate for the same file, otherwise it is a guess.
    if (p.kind === 'probable') {
      const rivals = pairs.filter(q => q.j === p.j && q.i !== p.i && !usedE.has(q.i) && q.kind === 'probable');
      if (rivals.length && rivals[0].score > p.score - 0.05) continue;
    }
    usedE.add(p.i); usedA.add(p.j); out.set(p.j, {expected: expected[p.i], actual: actual[p.j], kind: p.kind, score: p.score});
  }
  return actual.map((a, j) => out.get(j) || {expected: null, actual: a, kind: null, score: 0});
}
export const KIND_LABEL = {exact: 'mesmo nome', equivalent: 'mesmo nome sem acentos ou separadores', probable: 'parece ser'};
