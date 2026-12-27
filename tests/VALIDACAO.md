## Validação da v0.8.1
Chromium a 1200, 390 e 320 px: atalho funciona com lista vazia e preenchida; segundo acesso exige apelido, rejeita repetição com outra caixa e espaços, e aceita apelido distinto. Os dados persistem offline. Atualização da v0.8 preservou banco, acessos e plano. Brave e GitHub Pages não testados.

## Validação da v0.8
Chromium a 1200, 390 e 320 px: catálogo separado, dois acessos à mesma variante com planos, ferramentas e disponibilidade diferentes; Automático sem variante; persistência offline. Atualização da v0.7.2 preservou banco, acessos antigos e plano. Brave e GitHub Pages não testados.

## Validação da v0.7.2
Chromium a 1200, 390 e 320 px: ações visíveis nos dois modos, fases fechadas por padrão, expansão individual e por coluna, título e nota preservados ao recolher. Atualização da v0.7.1 preservou banco e plano. Brave e GitHub Pages não testados.

## Validação da v0.7.1
Chromium: 1200, 390 e 320 px; expansão individual e geral, grade adaptável, edição, ciclo, situação, replanejamento sem gravação prematura, cópia de anotações e confirmação. A atualização no mesmo endereço a partir da v0.7 preservou o banco e o plano; entrada funciona offline. GitHub Pages e Brave não testados.

# Validação v0.5.1
Base: kit v0.5 recebido do usuário, com os 33 hashes SHA-256 conferidos antes de qualquer alteração. data/ranking.json, data/catalog.json e data/knowledge.json permanecem idênticos aos da v0.5 (hashes verificados em teste).

Executado e aprovado (Linux, Node 24, Chromium 149 headless via Playwright):
- Sintaxe de todos os módulos JavaScript e do service worker.
- node tests/core.test.mjs: 30 de 30 (regressão do núcleo: ranking, classificação, planejador, hashes dos dados e ausência de emojis, agora incluindo views.js, knowledge.js, kits.js e sw.js).
- python tests/browser.test.py: 79 de 79. Popula dados com o app da v0.5 (inclusive um planejamento), troca para a v0.5.1 na mesma origem e verifica: atualização do service worker e da versão exibida; IndexedDB e planejamento preservados; nenhuma página abre com formulário; formulários abrem com foco e fecham ao cancelar; uso da largura total em 1600 px; cartões em várias colunas; Novo projeto, Novo modelo, Nova experiência; filtro por situação; Catálogo geral (28 cartões, tabela, pesquisa, adicionar com cadastro preenchido sem salvar, duplicado recusado); regressões completas de ranking, análise, planejador, edição, replanejamento, simulação e backup; Ferramentas carregando o kit DOCX v0.5 (33 arquivos); tema; cache 0.5.1; uso offline; 360 px sem rolagem horizontal em sete páginas; barra inferior fixa no celular; ausência de erros de console.
- Conferência visual por capturas de tela em 1500 px (claro e escuro) e 390 px.

Não executado, depende do navegador do usuário: Brave no PC e no Android, Edge, GitHub Pages em HTTPS, instalação real da PWA, toque em telas físicas, comportamento real do agendamento de atualização do service worker, avaliação subjetiva do visual e testes de acessibilidade com leitor de tela.

## v0.6
Núcleo: 30/30 aprovados. Em Chromium automatizado, 1200 e 390 px: entrada (pontual, vaga e projeto), correção manual, conversão, plano preservado, backup e limpeza. Teste de atualização na mesma origem: v0.5.1 para v0.6, IndexedDB intacto e nova entrada funcionando offline. Não testado: Brave físico PC/Android, GitHub Pages e instalação real da PWA.

## v0.6.1
30/30 no núcleo. Chromium em 1200, 390 e 320 px: dois pedidos de revisão do Word de 20 páginas viram demanda pontual; texto incompleto indica esclarecimento; navegação, volta e preservação do rascunho, conversão, backup e plano preservado. Limpeza validada em 1200 e 390 px. Atualização de v0.6 para v0.6.1 na mesma origem e entrada offline validadas. Brave e GitHub Pages não testados.

## v0.6.2
30/30 testes do núcleo. Chromium em 1200, 390 e 320 px: demandas e projetos recentes coexistem; Ver todos abre Projetos e Abrir planejamento carrega o plano existente. Atualização de v0.6.1 preservou dados e entrada offline. Brave e GitHub Pages não testados.

## v0.6.3
Núcleo 30/30. Chromium 1200, 390 e 320 px: duas etapas, revisão gramatical, pedidos vagos/incompletos salvos com Usar sugestão, ordem dos campos, retorno com rascunho, confirmação antes de editar outro projeto, trocar aba, filtrar ou cancelar; backup preservado. Limpeza em 1200 e 390 px. Atualização de v0.6.2 mantém IndexedDB e planos; entrada funciona offline. Não testado em Brave ou GitHub Pages.

## v0.7
30/30 testes do núcleo, mais workplan.test.mjs (PGN e Stockfish, dependências, edição, fases, legado e escopo insuficiente). Chromium em 1200, 390 e 320 px: planejador sem ranking, bloqueio de ciclo, edição, ordem na fase, descarte, confirmação e persistência, além de regressão de entrada e backup. Limpeza em 1200 e 390 px. Atualização de v0.6.3 na mesma origem preservou o plano original e a entrada abriu offline. Não testado em Brave ou GitHub Pages.

## Validação da v0.9
Núcleo 30/30 e planejador, mais evidence.test.mjs (rastreio, variantes exatas, ausência, comparabilidade). Chromium a 1200, 390 e 320 px: catálogo, fontes, medições, filtro, comparação e persistência offline; regressões de acesso, entrada, planejador e limpeza. A atualização da v0.8.1 preservou o banco e o plano. Brave e GitHub Pages não testados.

## Validação da v0.9.1
Núcleo 30/30, planejador e evidências. Chromium a 1200, 390 e 320 px: cartões compactos, expansão individual e geral, filtro (1 fonte primária, 27 não verificados, tabela com 201 linhas intacta), seções recolhidas, comparação, regressões de acesso, entrada, planejador e limpeza. A atualização da v0.9 preservou banco e plano. Brave e GitHub Pages não testados.

## Validação da v0.9.2
Núcleo 30/30 (hash do knowledge.json atualizado), planejador e evidências (nenhuma ficha cita fonte secundária; 26 completas, 2 parciais). Chromium a 1200, 390 e 320 px: catálogo com 58 cartões, filtro 28 fonte primária e 30 não verificados, 375 linhas, comparação e regressões de acesso, entrada, planejador e limpeza. A atualização da v0.9.1 preservou banco e plano. Brave e GitHub Pages não testados.

## Validação da v0.9.3
Núcleo 30/30, planejador, evidências (354 medições, 86 benchmarks, 27 fichas completas) e `fichas.test.py` (10 grupos). Chromium a 1200, 390 e 320 px: catálogo, cartões do Opus (saídas estruturadas e uso de computador), Muse Wonder Full (nível max) e GPT-6.3 Astra (divergência), comparador e regressões de acesso, entrada, planejador e limpeza. Atualização da v0.9.2 preservou banco e plano. Brave e GitHub Pages não testados.

## Validação da v0.9.4
Núcleo 30/30, planejador, evidências (354 medições, 87 benchmarks) e `fichas.test.py`. Chromium a 1200, 390 e 320 px: grupos por empresa, ordem Fable, Opus 5.5, Opus 5.6, Sonnet e Haiku na Anthropic, cartão expandido ocupando a largura do grupo, preços em US$, até 12 grupos de tipo de trabalho e Android Bench com 3 variantes, mais as regressões de acesso, entrada, planejador e limpeza. A atualização da v0.9.3 preservou banco e plano. Brave e GitHub Pages não testados.

## Validação da v0.10
Núcleo 30/30, planejador, evidências e `prompts.test.mjs` (11 grupos: contexto, dependências diretas, aviso de resultado ausente, arquivos, ambiente, acesso removido, plano antigo, tamanho, exportação). Chromium a 1200, 390 e 320 px, em `run.test.py`: IA por etapa, resultado e arquivos salvos, prompt da etapa de Stockfish com o resultado do PGN e sem o da etapa de interface, cópia para a área de transferência, kit ZIP só com os arquivos da etapa (arquivo de outra etapa e `.env` ficam fora), DOCX encapsulado com manifesto, rascunho protegido, exportação em Markdown, backup e restauração, acesso removido. Regressões de acesso, entrada, planejador, evidências e limpeza. A atualização da v0.9.4 preservou banco e plano. Brave e GitHub Pages não testados.

## Validação da v0.10.1
`tests/safety.test.py` reproduz o defeito (uma janela antiga apaga o projeto novo ao trocar o tema) e passa na v0.10.1; rodado contra a v0.10, falha. Cenários: atualização automática entre janelas; janela que não pode atualizar é bloqueada, baixa o que tem e recarrega; janela de código anterior que grava direto no banco é detectada; formulário em digitação não é apagado; cópias antes de excluir, limpar e importar; restaurar é reversível; no máximo oito cópias; cópia ao abrir; dados sem revisão. Núcleo 30/30, planejador, prompts, evidências e regressões de acesso, entrada, execução por etapa e limpeza em Chromium. O teste de atualização agora espera o cache e a versão exatos. Brave e GitHub Pages não testados.

## Validação da v0.10.2
Núcleo 30/30. Novos testes em Node: `phases.test.mjs` (fases, situação da fase, etapas preenchidas na replanejação e cálculo de perdas), `plan-md.test.mjs` (ida e volta em Markdown, plano escrito à mão, erros, protocolo de fechamento e leitura de ARQUIVOS FINAIS) e `kit-update.test.mjs` (kit anterior + arquivos novos com o JSZip real, kit adulterado, DOCX textual, arquivos vazios). Em Chromium a 1200, 390 e 320 px: `planner.test.py` (visão enxuta, cores, tela cheia, fases, replanejação que preserva etapa preenchida, remoção com confirmação, exportação e importação) e `run.test.py` (tela cheia, prompt recolhido e editável, resumo com ARQUIVOS FINAIS, kit e atualização de kit em cadeia). O teste de kit achou um defeito de nomes de atributo, corrigido. Regressões de segurança dos dados, acesso, entrada, evidências, limpeza e atualização da v0.10.1. Brave e GitHub Pages não testados.

## Validação da v0.10.3
Núcleo 30/30 e os testes em Node. `plan-md.test.mjs` agora inclui o texto exato do teste do usuário, sem quebras de linha, e seis variações (hífen, espaços, nome com espaço, negrito colado, observação depois, entre seções), além dos casos antigos. `kit-update.test.mjs` cobre o kit anterior listado como entrada. Chromium a 1200, 390 e 320 px, em `run.test.py`: seletor de situação acima dos botões e sem o botão removido, resumo sem quebras preenchendo a lista, prompt com bloco de código, Pendente em âmbar, kit anexado, marcadores dos arquivos novos e kit anterior não copiado para dentro do kit novo. O teste achou o defeito da lista de arquivos novos vazia, corrigido. Regressões de planejamento, segurança dos dados, acesso, entrada, evidências, limpeza e atualização da v0.10.2. Brave e GitHub Pages não testados.

## Validação da v1.0
Núcleo 30/30. Em Node: `recommend.test.mjs` (22 grupos: elegibilidade, células por benchmark e esforço, ordem, divergência, empate, evidência indireta e geral, única opção, ferramentas como aviso, tipo escolhido, continuidade e todos os tipos com os dados reais), `file-match.test.mjs` (nomes exatos, equivalentes, prováveis, versões diferentes e o caso real do teste do usuário) e `kit-update.test.mjs` ampliado (nomes diferentes, arquivos novos sempre entram, renomear na lista). Em Chromium a 1200 e 390 px, `rec.test.py`: Início (sem aba Demandas, Reavaliar, sem Criar projeto, Análise só onde faz sentido, caixa não clicável), Não iniciado, sugestão com dados reais, trocar e guardar o tipo de trabalho, usar a IA sugerida, visão do plano, acesso que perde a cota e kit com nomes diferentes. O teste achou dois defeitos meus, corrigidos: reavaliar herdava o tipo antigo e a evidência geral aparecia como “evidência forte”. Regressões de planejamento (cores, Não iniciado), execução e kit, segurança dos dados, acesso, entrada, evidências, limpeza e atualização da v0.10.3. Brave e GitHub Pages não testados.

## Validação da v1.0.1
Novo em Node: `fit.test.mjs` (12 grupos: dificuldade, margens por escala, custo, cota baixa e desconhecida, preço ausente, empate, evidência divergente e única opção, e os preços e a escolha com os dados reais). Novo em Chromium a 1200 e 390 px: `fit-ui.test.py` (análise só pela demanda e fora do menu, projetos sem Análise, sugestão repetida na execução sem escolher sozinha, Voltar às sugestões do plano, dificuldade lida, trocada e guardada, e cota baixa deixando o acesso por último). Regressões completas e atualização da v1.0. Brave e GitHub Pages não testados.

## Validação da v1.1
Novo em Node: `tools.test.mjs` (nota só para a ferramenta declarada, motivo quando falta, mais de uma ferramenta no mesmo modelo, famílias, avisos suaves da ficha, rótulos e dados reais com Claude Code, Codex e Antigravity) e `evidence.test.mjs` ampliado (11 fichas, superfícies, 61 notas de ferramenta, Android Bench com ferramenta, famílias, avisos de mantenedor, efeitos e comparação que recusa ferramentas diferentes). Em Chromium a 1200 e 390 px: `tools-ui.test.py` (campo e backup antigo e com tipo errado, sugestão com e sem ferramenta, ferramenta no prompt e a Análise na base nova com escopo, tipo, dificuldade, prévia, sem gravar e sem IAs cadastradas) e `evidence-ui.test.py` (seção de ferramentas e coluna). Verificado por script que a base anterior não mudou além do Android Bench. Regressões completas e atualização da v1.0.1. Brave e GitHub Pages não testados.

## Validação da v1.2
Node 24: 12 arquivos de teste aprovados (core 30/30, evidence, file-match, fit, kit-update, phases, plan-md, prompts, recommend, tools, v12, workplan). Chromium 1228 headless (Playwright), em 1200, 390 e 320 px conforme cada teste: plan-summary (novo), rec, fit-ui, tools-ui, planner, run, safety, evidence-ui, access, intake, reset, fichas e upgrade (v1.1 para v1.2 na mesma origem, dados preservados e uso offline). Testes ajustados às regras novas: recommend (esforços na mesma célula), fit (o Helium deixa de ser suficiente sem confronto direto com o Astra), prompts (âncora), rec e tools-ui (texto do tipo de trabalho), fit-ui (manchete), planner (espera o fim da rolagem antes de medir as colunas). Brave e GitHub Pages não testados.

## Validação da v1.2.1
Node: 12 arquivos aprovados (v12.test.mjs cobre a continuidade com e sem resumo). Chromium: rec, fit-ui, plan-summary e upgrade (v1.2 para v1.2.1) aprovados. Brave e GitHub Pages não testados.

## Validação da v1.2.2
Node: 12 arquivos aprovados; recommend, fit e v12 ajustados (divergência agora traz sugestão com motivo; toda etapa real tem IA). Chromium: plan-summary (com aplicação em lote), rec, fit-ui, tools-ui, planner, run e upgrade (v1.2.1 para v1.2.2) aprovados. Brave e GitHub Pages não testados.

## Validação da v1.3
Node: 13 arquivos aprovados, incluindo o novo `v13.test.mjs` (8 grupos: plano inicial de uma etapa, escopo sempre complexo, plano do resumo da etapa 1, posição da reavaliação e reavaliação em aberto sem duplicar, prompt da reavaliação, plano do resumo da reavaliação preservando o feito e herdando por título, pedido de fechamento editável, hash). Chromium a 1200 e 390 px: `plan-summary.test.py` reescrito para o fluxo novo (uma etapa ao planejar, sem Adicionar etapa, pedido de fechamento acima do resumo e editável, situação automática, coluna única, Agora não e Abrir o plano do resumo, confirmação de Não iniciado, Reavaliação do plano de ponta a ponta). Testes de plano com várias etapas (planner, run, rec, fit-ui, tools-ui) semeiam o plano antigo com `tests/legacy_plan.py`; planner usa a importação de .md no lugar de Propor replanejamento; run e fit-ui ajustados à situação automática e à confirmação; tools-ui à Análise sem prévia genérica. Regressões: access, intake, reset, safety, evidence-ui, fichas e upgrade (v1.2.2 para v1.3, dados preservados e uso offline). Brave e GitHub Pages não testados.
