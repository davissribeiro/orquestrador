// Ranking local por categoria (v0.5).
// Regras: um benchmark por categoria, sem média entre escalas incompatíveis,
// empates preservados (posição de competição: 1, 2, 4, 4, 4, 7) e desempate
// determinístico por nome para que as três abas mostrem a mesma ordem.

export const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Categorias sem benchmark próprio usam uma métrica indireta, sempre sinalizada na interface.
export const proxy = { writing: 'documents', files: 'planning', mobile: 'backend', integration: 'backend' };

export const AVAILABLE = ['Disponível', 'Cota baixa'];

let metricsCache;
export async function loadMetrics() {
  if (!metricsCache) {
    const r = await fetch('./data/ranking.json');
    if (!r.ok) throw Error('Base indisponível');
    metricsCache = (await r.json()).metrics;
  }
  return metricsCache;
}

export const byName = (a, b) => String(a || '').localeCompare(String(b || ''), 'pt-BR', { sensitivity: 'base', numeric: true });

export function rank(metrics, category) {
  const key = proxy[category] || category;
  const rows = metrics
    .filter(m => m.category === key && m.evidence === 'BENCH-IND' && Number.isFinite(m.score))
    .sort((a, b) => b.score - a.score || byName(a.model, b.model));
  let position = 0;
  return rows.map((m, i) => {
    if (i === 0 || m.score !== rows[i - 1].score) position = i + 1;
    const tieCount = rows.filter(x => x.score === m.score).length;
    return { ...m, position, tied: tieCount > 1, tieCount, proxy: key !== category };
  });
}

// Correspondência por nome; família aproximada só quando há um único candidato.
export function matchMetric(model, ranked) {
  const name = norm(model.name);
  const exact = ranked.find(b => norm(b.model) === name);
  if (exact) return { metric: exact, exact: true };
  const alt = ranked.filter(b => norm(b.model).startsWith(name + ' '));
  return { metric: alt.length === 1 ? alt[0] : null, exact: false };
}

function numbered(list, score, key) {
  let position = 0, lastScore;
  const out = list.map((e, i) => {
    const s = score(e);
    if (s === null) return { ...e, [key]: null, [key + 'Tied']: false };
    if (i === 0 || s !== lastScore) position = i + 1;
    lastScore = s;
    return { ...e, [key]: position };
  });
  return out.map(e => e[key] === null ? e : { ...e, [key + 'Tied']: out.filter(x => x[key] !== null && score(x) === score(e)).length > 1 });
}

// Modelos pessoais ordenados por score (maior primeiro), empate por nome e plataforma;
// modelos sem benchmark comparável ficam ao final, sem número.
export function personalRank(models, metrics, category, now = false) {
  const ranked = rank(metrics, category), key = proxy[category] || category;
  const base = models.map(model => {
    const { metric, exact } = matchMetric(model, ranked);
    return { model, metric, exact, category: key, generalPosition: metric ? metric.position : null, generalTied: metric ? metric.tied : false, generalTieCount: metric ? metric.tieCount : 0 };
  }).sort((a, b) =>
    (a.metric ? 0 : 1) - (b.metric ? 0 : 1) ||
    (b.metric?.score ?? 0) - (a.metric?.score ?? 0) ||
    byName(a.model.name, b.model.name) || byName(a.model.platform, b.model.platform) || byName(a.model.plan, b.model.plan) || byName(a.model.id, b.model.id));
  const score = e => e.metric ? e.metric.score : null;
  const catalog = numbered(base, score, 'catalogPosition');
  const visible = now ? catalog.filter(e => AVAILABLE.includes(e.model.availability)) : catalog;
  return numbered(visible, score, 'scopePosition');
}
