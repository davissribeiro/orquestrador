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

// The analysis page now lives in js/analysis-ui.js and uses js/recommend.js (the evidence base). Everything above this line (classify, categories, labels and the
// old ranking-based recommend) is kept because the planner's blueprint and the core tests still use it; recommend() and ranking.js are legacy and no screen calls them.
