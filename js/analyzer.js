import { norm, proxy, rank, personalRank, loadMetrics } from './ranking.js';

export { rank, personalRank };

// Sinais em português, sem acentos. Sinais fracos sozinhos não bastam para classificar uma demanda.
export const categories = {
  frontend: ['html', 'css', 'frontend', 'front end', 'javascript', 'typescript', 'interface web', 'site', 'pwa', 'pagina web', 'landing page', 'react'],
  backend: ['backend', 'back end', 'api', 'servidor', 'sql', 'banco de dados', 'python', 'codigo', 'programar', 'programacao', 'script', 'algoritmo', 'repositorio', 'github', 'software', 'sistema'],
  mobile: ['android', 'ios', 'apk', 'kotlin', 'flutter', 'react native', 'mobile', 'celular', 'smartphone', 'play store', 'aplicativo android', 'aplicativo mobile', 'aplicativo', 'app'],
  image: ['imagem', 'foto', 'figurinha', 'sticker', 'remover fundo', 'remover o fundo', 'tirar fundo', 'tirar o fundo', 'fundo transparente', 'remocao de fundo', 'recortar', 'recorte', 'png', 'webp', 'jpg', 'jpeg', 'ilustracao', 'editar imagem', 'processamento de imagem', 'visao computacional', 'ocr', 'logo'],
  video: ['video', 'editar video', 'edicao de video', 'cortar video', 'animacao', 'animada', 'animado', 'gif', 'ffmpeg', 'legenda', 'clipe'],
  integration: ['whatsapp', 'telegram', 'instagram', 'integracao', 'integrar', 'webhook', 'zapier', 'power automate', 'oauth', 'compartilhar com'],
  design: ['design', 'layout', 'identidade visual', 'interface', 'cores', 'ux', 'ui'],
  research: ['pesquisa', 'pesquisar', 'internet', 'fontes', 'noticias', 'benchmark', 'atualizado'],
  data: ['planilha', 'excel', 'dados', 'csv', 'estatistica', 'power bi', 'grafico', 'dashboard'],
  documents: ['documento', 'word', 'pdf', 'slides', 'powerpoint', 'relatorio', 'docx', 'apresentacao'],
  writing: ['escrever', 'redigir', 'revisar texto', 'email', 'texto', 'traduzir', 'resumir', 'artigo'],
  reasoning: ['matematica', 'logica', 'calculo', 'equacao', 'raciocinio'],
  planning: ['planejar', 'planejamento', 'etapas', 'cronograma', 'arquitetura', 'gerenciamento', 'orquestrador', 'roteiro', 'fases'],
  files: ['arquivo', 'zip', 'kit', 'converter', 'extrair', 'pasta'],
  audit: ['auditoria', 'teste', 'bug', 'depurar', 'corrigir', 'revisar codigo', 'debug']
};

export const weakSignals = new Set(['site', 'api', 'codigo', 'sistema', 'software', 'servidor', 'interface', 'ui', 'ux', 'cores', 'aplicativo', 'app', 'logo', 'texto', 'dados', 'kit', 'pasta', 'celular', 'foto', 'react', 'github', 'repositorio']);

export const labels = {
  frontend: 'Frontend', backend: 'Backend e programação', mobile: 'Desenvolvimento mobile', image: 'Processamento de imagens', video: 'Processamento de vídeo', integration: 'Integração com aplicativos',
  design: 'Design e interface', research: 'Pesquisa e verificação', data: 'Análise de dados', documents: 'Documentos', writing: 'Escrita e revisão', reasoning: 'Raciocínio',
  planning: 'Planejamento e arquitetura', files: 'Manipulação de arquivos', audit: 'Auditoria e testes', general: 'Geral / não identificado'
};

const actionVerbs = ['criar', 'gerar', 'remover', 'editar', 'desenvolver', 'construir', 'converter', 'exportar', 'importar', 'analisar', 'integrar', 'publicar', 'testar', 'automatizar', 'montar', 'implementar', 'pesquisar', 'escrever', 'redigir', 'corrigir', 'traduzir', 'organizar', 'planejar', 'extrair', 'comparar', 'instalar', 'configurar', 'adicionar', 'cortar', 'recortar', 'animar', 'compartilhar'];
const devNouns = { aplicativo: 'backend', app: 'backend', sistema: 'backend', software: 'backend', programa: 'backend', plataforma: 'backend', bot: 'backend', jogo: 'backend', ferramenta: 'backend', site: 'frontend' };

const escapeRe = w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Aceita plural simples (imagem/imagens, vídeo/vídeos) sem aproximações adicionais.
const word = (s, w) => new RegExp('(?:^|[^a-z0-9])' + escapeRe(w) + '(?:s|es)?(?:$|[^a-z0-9])').test(s);

export function classify(text) {
  const t = norm(text);
  const found = new Map();
  for (const [id, words] of Object.entries(categories)) {
    const signals = words.filter(w => word(t, w));
    if (signals.length) found.set(id, { id, signals: [...signals] });
  }
  // Intenção de desenvolvimento: verbo de criação perto de um objeto de software.
  const dev = t.match(new RegExp('\\b(desenvolver|desenvolvimento de|criar|construir|programar|implementar|montar|fazer)\\b[^.,;]{0,40}?\\b(' + Object.keys(devNouns).join('|') + ')(?:s|es)?\\b'));
  if (dev) {
    const id = devNouns[dev[2]], signal = 'desenvolvimento de ' + dev[2];
    if (!found.has(id)) found.set(id, { id, signals: [] });
    found.get(id).signals.push(signal);
  }
  const order = Object.keys(categories);
  const hits = [...found.values()].map(h => {
    const strong = h.signals.filter(s => !weakSignals.has(s)).length;
    return { ...h, strong, weight: strong + 0.5 * (h.signals.length - strong) };
  }).sort((a, b) => b.weight - a.weight || order.indexOf(a.id) - order.indexOf(b.id));
  const strongHits = hits.filter(h => h.strong > 0);
  const required = [];
  if (/\b(pesquisa|pesquisar|noticias|internet|atualizado)\b/.test(t)) required.push('Pesquisa web');
  if (/\b(arquivo|arquivos|zip|docx|pdf|xlsx|planilha)\b/.test(t)) required.push('Manipulação de arquivos');
  if (/\b(executar|rodar|testar|calcular|estatistica)\b/.test(t)) required.push('Execução de código');
  const actions = actionVerbs.filter(v => new RegExp('\\b' + v + '\\b').test(t));
  const multiStep = actions.length >= 3 || strongHits.length >= 3 || /\b(etapas|projeto complexo|sistema completo|multiplas etapas|passo a passo)\b/.test(t);
  const complexity = multiStep ? 'Projeto de múltiplas etapas' : strongHits.length > 1 ? 'Intermediária' : 'Pontual ou indeterminada';
  const needsClarification = strongHits.length === 0;
  const clarification = needsClarification ? buildQuestions(t, hits) : { reasons: [], questions: [] };
  return { hits: hits.length ? hits : [{ id: 'general', signals: [], strong: 0, weight: 0 }], strongHits, required, actions, multiStep, complexity, needsClarification, clarification };
}

function buildQuestions(t, hits) {
  const reasons = ['Não há sinais específicos suficientes para identificar o tipo de trabalho.'];
  if (/\bprojeto\b/.test(t)) reasons.push('A palavra "projeto" sozinha não indica área, entregável nem ferramenta.');
  if (hits.length) reasons.push('Só foram encontrados sinais genéricos, que não sustentam uma recomendação.');
  const questions = ['Qual é o objetivo concreto: criar algo novo, corrigir, melhorar, pesquisar ou escrever?', 'Qual é o tipo de entregável: aplicativo, site, documento, planilha, vídeo, análise ou outro?', 'O que já existe hoje e o que precisa mudar?', 'Há restrições de plataforma, prazo, ferramentas ou custo?'];
  if (/\bmelhorar\b/.test(t)) questions.unshift('O que significa "melhorar" aqui: desempenho, aparência, organização, conteúdo ou outro aspecto?');
  return { reasons, questions };
}

// Recomendação automática: cada categoria identificada usa o seu próprio benchmark.
// Não há média entre escalas diferentes; a categoria dominante com evidência decide o modelo principal.
export function recommend(analysis, metrics, models) {
  const blocks = analysis.strongHits.slice(0, 5).map(h => {
    const ranked = rank(metrics, h.id), personal = personalRank(models, metrics, h.id, false), available = personalRank(models, metrics, h.id, true);
    return { id: h.id, label: labels[h.id], weight: h.weight, signals: h.signals, ranked, personal, available, proxy: !!proxy[h.id], hasEvidence: ranked.length > 0, benchmark: ranked[0]?.benchmark || null, topGeneral: ranked[0] || null, bestAvailable: available.find(e => e.metric) || null };
  });
  let primary = null;
  for (const b of blocks) if (b.bestAvailable) { primary = { block: b, entry: b.bestAvailable, fallback: false }; break; }
  if (!primary) {
    const ranked = rank(metrics, 'general'), available = personalRank(models, metrics, 'general', true);
    const entry = available.find(e => e.metric);
    if (entry) primary = { block: { id: 'general', label: labels.general, ranked, personal: personalRank(models, metrics, 'general', false), available, proxy: false, hasEvidence: true, benchmark: ranked[0]?.benchmark || null, topGeneral: ranked[0] || null, bestAvailable: entry }, entry, fallback: true };
  }
  let tiedWith = [], alternatives = [];
  if (primary) {
    const list = primary.block.available.filter(e => e !== primary.entry);
    tiedWith = list.filter(e => e.metric && e.scopePosition === primary.entry.scopePosition);
    alternatives = list.filter(e => !tiedWith.includes(e)).slice(0, 3);
  }
  const skipped = primary ? blocks.slice(0, blocks.indexOf(primary.block)).filter(b => !b.bestAvailable) : blocks.filter(b => !b.bestAvailable);
  return { blocks, primary, tiedWith, alternatives, skipped };
}

const ordinal = n => n + '.';

export function mountAnalyzer(view, data, esc, initial = '', hooks = {}) {
  view.innerHTML = `<div class="page-head"><div><h1>Análise</h1><p>An\u00e1lise local por palavras-chave e benchmarks. Não \u00e9 uma IA semântica. Não envia seu texto a terceiros. Para uma sugestão por etapa, com a sua disponibilidade e o custo de cada IA, crie o projeto e use Sugestão de IA no planejamento.</p></div></div><div class="card analysis-input"><label>Demanda<textarea id="analysis-text" maxlength="100000">${esc(initial)}</textarea></label><div class="row"><button id="analyze-now" class="primary" type="button">Analisar</button></div></div><div id="analysis-result" aria-live="polite"></div>`;
  const q = id => view.querySelector('#' + id);
  let metrics, lastText = '';

  const caveat = '<p>Confiança limitada: benchmark em ambiente de avaliação externo, não comprova desempenho ou ferramentas no seu chat. Empate numérico preservado; diferenças pequenas podem não ser significativas.</p>';
  const evidence = b => `<p>${esc(b.benchmark)}: ${esc(b.score)} ${esc(b.unit)} · ${esc(b.reasoning)} · ${esc(b.date)} · <a href="${esc(b.source)}" target="_blank" rel="noopener noreferrer">Fonte</a></p>`;
  const tieText = (pos, tied, count) => pos == null ? '' : `${pos}º${tied ? ' (empate' + (count > 1 ? ' entre ' + count : '') + ')' : ''}`;

  function rankingMarkup(scope, cat, a) {
    if (scope === 'general') {
      const rows = rank(metrics, cat);
      return caveat + (rows.length ? `<p>Numeração: posição geral entre todos os modelos com benchmark nesta categoria.</p>` + rows.map(b => `<article class="card"><h2>${ordinal(b.position)} ${esc(b.model)}</h2>${b.tied ? `<span class="tag">Empate entre ${b.tieCount}</span>` : ''}${evidence(b)}<p>Motivo: resultado observado na métrica ${b.proxy ? 'indireta' : 'relacionada à categoria'}. Plataforma, assinatura e disponibilidade precisam de confirmação.</p></article>`).join('') : '<p>Sem evidência comparável nesta categoria.</p>');
    }
    const personal = personalRank(data.models, metrics, cat, scope === 'now');
    const intro = scope === 'now' ? '<p>Numeração: posição entre os modelos disponíveis agora. Também são mostradas a posição no catálogo pessoal e a posição geral.</p>' : '<p>Numeração: posição dentro do seu catálogo pessoal. A posição geral considera todos os modelos com benchmark.</p>';
    return caveat + intro + (personal.length ? personal.map(e => {
      const { model: m, metric: b, exact } = e;
      const heading = e.scopePosition != null ? ordinal(e.scopePosition) + ' ' : '';
      const positions = b ? `<p>${scope === 'now' ? `Posição entre disponíveis: ${esc(tieText(e.scopePosition, e.scopePositionTied))} · ` : ''}Posição no meu catálogo: ${esc(tieText(e.catalogPosition, e.catalogPositionTied))} · Posição geral: ${esc(tieText(e.generalPosition, e.generalTied, e.generalTieCount))}</p>` : '';
      return `<article class="card"><h2>${heading}${esc(m.name)}</h2>${e.scopePositionTied ? '<span class="tag">Empate</span>' : ''}<p>${esc(m.platform)} · ${esc(m.plan || 'Plano não informado')} · ${esc(m.availability)}</p>${b ? positions + evidence(b) + `<p>${exact ? 'Nome do modelo coincide' : 'Correspondência aproximada de família; versão não confirmada'}. Confiança baixa na transferência para o chat.</p>` : '<p>Sem benchmark comparável para este modelo. Não classificado.</p>'}<p>Raciocínio configurado: ${esc(m.reasoning || 'Não informado')}</p><p>Ferramentas declaradas: ${esc(m.tools || 'Não informadas')}<br>Limitações declaradas: ${esc(m.constraints || 'Não informadas')}</p>${a.required.length ? '<p>Confirme os recursos exigidos nesta plataforma antes de executar.</p>' : ''}</article>`;
    }).join('') : '<p>Nenhum modelo nesta seleção. Ajuste a disponibilidade em Meus modelos.</p>');
  }

  function detailsMarkup(a, selected, identified) {
    const opt = id => `<option value="${id}" ${id === selected ? 'selected' : ''}>${esc(labels[id])}</option>`;
    const others = Object.keys(labels).filter(id => !identified.includes(id));
    return `<details id="analysis-details" class="card"><summary>Análise detalhada por categoria (opcional)</summary><p>A recomendação automática já considera as categorias identificadas. Use esta seção apenas para comparar uma categoria específica.</p><label>Categoria para comparação<select id="analysis-category">${identified.length ? `<optgroup label="Identificadas na demanda">${identified.map(opt).join('')}</optgroup>` : ''}<optgroup label="Outras categorias">${others.map(opt).join('')}</optgroup></select></label><div class="seg" id="rank-tabs"><button type="button" data-scope="general">Melhores modelos</button><button type="button" data-scope="personal">Meus modelos</button><button type="button" data-scope="now">Disponíveis agora</button></div><div id="rank-results"></div></details>`;
  }

  function wireDetails(a) {
    let scope = 'general';
    const show = () => {
      q('rank-tabs').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.scope === scope)));
      q('rank-results').innerHTML = rankingMarkup(scope, q('analysis-category').value, a);
    };
    q('analysis-category').onchange = show;
    q('rank-tabs').onclick = e => { if (e.target.dataset.scope) { scope = e.target.dataset.scope; show(); } };
    show();
  }

  function clarificationMarkup(a) {
    const c = a.clarification;
    return `<div class="card" id="analysis-clarify"><h2>Preciso de mais informações</h2><p>Sem informações suficientes não é possível recomendar modelos com fundamento.</p><ul>${c.reasons.map(r => `<li>${esc(r)}</li>`).join('')}</ul><p>Responda ao que souber, em texto livre:</p><ul>${c.questions.map(x => `<li>${esc(x)}</li>`).join('')}</ul><label>Informações adicionais<textarea id="analysis-extra" maxlength="20000"></textarea></label><div class="row"><button id="analysis-refine" class="primary" type="button">Reanalisar com as informações</button><button id="analysis-general" type="button">Ver apenas a comparação geral</button></div><p>A comparação geral usa o índice geral de inteligência e não é específica para a sua tarefa.</p></div>`;
  }

  function recommendationMarkup(rec, a) {
    const p = rec.primary;
    if (!p) return `<div class="card" id="analysis-recommendation"><h2>Recomendação automática</h2><p>Nenhum modelo disponível no seu catálogo tem benchmark comparável para as categorias identificadas. Ajuste a disponibilidade em Meus modelos ou use a análise detalhada.</p></div>`;
    const e = p.entry, m = e.model;
    const why = p.fallback ? `Nenhuma categoria identificada tem benchmark comparável entre os seus modelos disponíveis. Foi usado o índice geral (${esc(p.block.benchmark)}) como referência de fallback, que não é específica para a tarefa.` : `Categoria considerada: ${esc(p.block.label)}${p.block.proxy ? ' (métrica indireta)' : ''}, por ser a categoria dominante com evidência comparável entre os seus modelos disponíveis. Benchmark: ${esc(p.block.benchmark)}. Notas de benchmarks diferentes não foram combinadas.`;
    return `<div class="card" id="analysis-recommendation"><h2>Recomendação automática: ${esc(m.name)}</h2><p>${esc(m.platform)} · ${esc(m.plan || 'Plano não informado')} · ${esc(m.availability)}</p>${evidence(e.metric)}<p>Posição entre disponíveis: ${esc(tieText(e.scopePosition, e.scopePositionTied))} · Posição no meu catálogo: ${esc(tieText(e.catalogPosition, e.catalogPositionTied))} · Posição geral: ${esc(tieText(e.generalPosition, e.generalTied, e.generalTieCount))}</p><p>${why}</p>${e.exact ? '' : '<p>Correspondência aproximada de família; versão não confirmada.</p>'}${rec.tiedWith.length ? `<p>Empatado em pontuação com: ${rec.tiedWith.map(x => esc(x.model.name + ' (' + x.model.platform + ')')).join(', ')}. O desempate acima é apenas alfabético.</p>` : ''}${rec.skipped.length ? `<p>Categorias sem evidência comparável entre os modelos disponíveis: ${rec.skipped.map(b => esc(b.label)).join(', ')}.</p>` : ''}${rec.alternatives.length ? `<p>Alternativas disponíveis: ${rec.alternatives.map(x => esc(x.model.name + ' (' + x.model.platform + ', ' + x.model.availability + ')' + (x.metric ? '' : ' sem benchmark'))).join(', ')}.</p>` : ''}${a.required.length ? `<p>Recursos a confirmar nesta plataforma antes de executar: ${esc(a.required.join(', '))}.</p>` : ''}</div>`;
  }

  function byCategoryMarkup(rec) {
    return `<div class="card" id="analysis-by-category"><h2>Por categoria identificada</h2>${rec.blocks.map(b => {
      const g = b.topGeneral, av = b.bestAvailable;
      return `<p><strong>${esc(b.label)}</strong> (${esc(b.signals.join(', '))})<br>${b.hasEvidence ? `Benchmark: ${esc(b.benchmark)}${b.proxy ? ' (métrica indireta)' : ''}. Melhor modelo conhecido: ${esc(g.model)} (${esc(g.score)}). Melhor entre os disponíveis: ${av ? esc(av.model.name) + ' (' + esc(av.metric.score) + ')' : 'nenhum com benchmark comparável'}.` : 'Sem benchmark comparável registrado. Nenhuma pontuação foi inventada.'}</p>`;
    }).join('')}</div>`;
  }

  async function run() {
    const text = q('analysis-text').value.trim(), out = q('analysis-result');
    if (!text) { out.textContent = 'Descreva a demanda.'; return; }
    out.textContent = 'Analisando...';
    try {
      if (!metrics) metrics = await loadMetrics();
      if (!out.isConnected) return;
      lastText = text;
      const a = classify(text);
      if (a.needsClarification) {
        out.innerHTML = clarificationMarkup(a);
        q('analysis-refine').onclick = () => { const extra = q('analysis-extra').value.trim(); if (!extra) { q('analysis-extra').focus(); return; } q('analysis-text').value = text + '\n' + extra; run(); };
        q('analysis-general').onclick = () => { const box = document.createElement('div'); box.innerHTML = detailsMarkup(a, 'general', []); out.append(box); q('analysis-details').open = true; wireDetails(a); q('analysis-general').disabled = true; };
        return;
      }
      const rec = recommend(a, metrics, data.models);
      const identified = a.strongHits.map(h => h.id);
      const selected = rec.primary && !rec.primary.fallback ? rec.primary.block.id : (rec.blocks.find(b => b.hasEvidence)?.id || 'general');
      out.innerHTML = `<div class="card"><h2>Diagnóstico</h2><p>${esc(a.complexity)} · interpretação heurística</p><p>${a.hits.filter(h => h.strong > 0 || h.id === 'general').map(h => esc(labels[h.id]) + (h.signals.length ? ' (' + esc(h.signals.join(', ')) + ')' : '')).join(' · ')}</p><p>Recursos a verificar: ${esc(a.required.join(', ') || 'Nenhum identificado automaticamente')}</p>${a.multiStep ? '<p>Projeto de múltiplas etapas identificado. Use Planejar para dividir em etapas, dependências e modelos por etapa.</p>' : ''}${hooks.onPlan ? '<div class="row"><button id="analysis-plan" type="button" class="primary">Planejar</button></div>' : ''}</div>${recommendationMarkup(rec, a)}${byCategoryMarkup(rec)}${detailsMarkup(a, selected, identified)}`;
      if (q('analysis-plan')) q('analysis-plan').onclick = () => hooks.onPlan(lastText);
      wireDetails(a);
    } catch (e) { out.textContent = 'Não foi possível analisar: ' + e.message; }
  }

  q('analyze-now').onclick = run;
  if (initial) run();
}
