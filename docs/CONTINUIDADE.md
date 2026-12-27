## Base atual: v0.8.1
Ajustes de acesso concluídos. Próximo bloco: v0.9, auditoria da base de evidências. Preserve os acessos antigos sem apelido.

## Base atual: v0.8
O estado local continua no esquema 1; os campos accessMode e accessLabel são opcionais em backups antigos. A variante usa o campo name preexistente; no Automático ela pode ficar vazia. Catálogo de referência e benchmarks permanecem inalterados. A próxima versão é v0.9, base de evidências.

## Base atual: v0.7.2
Últimos ajustes de planejamento: ações visíveis nos dois modos e fases recolhidas nos dois planos do comparador. Próxima etapa após validação: v0.8, catálogo geral separado dos acessos do usuário.

## Base atual: v0.7.1
Preserve o IndexedDB e os planos existentes. O comparador classifica adições e ausências por campo, e anotações por parágrafo, sem análise semântica. A recomendação por etapa segue prevista para v1.0, com acessos da v0.8 e evidências da v0.9. Use o kit ou ZIP completo como base.

# Continuidade v0.5
Base: kit v0.4 (28 arquivos, hashes SHA-256 conferidos). A v0.5 parte exclusivamente dela. Entregue: planejador de projetos (js/planner.js e js/planner-ui.js), rankings padronizados (js/ranking.js), classificação ampliada e pedido de esclarecimentos (js/analyzer.js), botões Analisar e Planejar nos projetos e demandas (js/app.js), plano salvo em project.plan sem mudar o schema 1 do IndexedDB. Correções dos testes da v0.4: ordenação e numeração nas três abas com empates preservados, categoria automática, demanda das figurinhas, demanda ambígua; filtro Disponíveis agora preservado.
Planejamento histórico substituído por docs/CRONOGRAMA.md. Cada versão parte dos moldes do kit da versão anterior, e o lote entrega três arquivos: ZIP de alterações, ZIP completo e kit DOCX. Se kit ou ZIPs de trabalho não existirem mais no ambiente, avisar e pedir que o usuário reenvie, sem recriar do zero.
Preservar: dados do IndexedDB (banco orquestrador-v01, schema 1), GitHub Pages, PWA, processamento local, sem API paga, sem Supabase ou Cloudflare, sem emojis, identidade visual, sem benchmarks ou capacidades inventados.
Retomada: o kit DOCX contém orquestrador_kit/ e kit-manifest.json. Abra como ZIP, extraia apenas orquestrador_kit/ e confira os hashes. Não salvar o kit no Word. Testes: node tests/core.test.mjs e python tests/browser.test.py (ver tests/VALIDACAO.md).

## 0.5.1
Reforma visual e de navegação sobre a v0.5, mais correção do service worker. Base: kit v0.5 com 33 hashes SHA-256 conferidos. Regras, dados e esquema do IndexedDB não mudaram. Arquivos novos: js/views.js. Reescritos: js/app.js (mesma lógica), css/app.css, index.html, sw.js. Alterados: js/analyzer.js (marcação de entrada), js/planner-ui.js (marcação), js/knowledge.js (catálogo), js/kits.js (marcação). As ressalvas funcionais da v0.5 estão em docs/PENDENCIAS.md e são o ponto de partida da próxima versão. Se kit ou ZIPs de trabalho não existirem no ambiente, avisar e pedir que o usuário reenvie, sem recriar do zero.

## 0.6
Entrada e cadastro concluídos a partir da prévia 0.6-dev.1. Mantidos schema 1, dados existentes e análise experimental. Os arquivos de produção devem ser atualizados com o ZIP de alterações sobre a v0.5.1; se a instalação estiver numa versão anterior, use o ZIP completo. Próxima: v0.7, etapas editáveis sem ranking.

## 0.6.1
Base autenticada pelo manifesto da v0.6. Corrige a entrada e reorganiza a navegação sem mudar planejamento, ranking ou schema. Use cronograma existente para v0.7.

## 0.6.2
A seção Projetos recentes volta ao Início, sem alterar os registros existentes. Base: v0.6.1. Próxima versão do cronograma: v0.7.

## 0.6.3
Base: kit v0.6.2 com hashes conferidos. Fluxo de entrada em duas etapas concluído, com guardas de descarte e análise em Laboratório. Schema e dados preservados. A próxima versão do cronograma é v0.7, depois do aceite do usuário.

## 0.7
Parte da v0.6.3 verificada. Planejamento usa buildWorkPlan e não solicita métricas de ranking; Laboratório segue separado. Novos campos inputs e deliverable são opcionais para compatibilidade com schema 1. Um plano antigo não é regravado na abertura; os campos ausentes aparecem como A definir. Replanejamento gera prévia e exige confirmação. Próximo bloco: v0.8, catálogo pessoal e distinção dos acessos.

## Base atual: v0.9
O arquivo data/evidence.json é gerado por tests/build_evidence.py a partir de knowledge.json, ranking.json e das linhas do LiveBench 2.0 coletadas em 23/12/2026. O ranking experimental ainda lê ranking.json; a recomendação por etapa passará a usar a base de evidências na v1.0. Próxima: v0.10, prompts por etapa e kits.

## Base atual: v0.9.1
Ajuste de interface e correção do filtro sobre a v0.9; os dados em data/ não mudaram. O próximo passo de dados é a pesquisa descrita em docs/PROMPT_PESQUISA_HELIUM.md: o resultado deve chegar no esquema JSON do prompt para ser incorporado a evidence.json e ao catálogo. Depois, v0.10.

## Base atual: v0.9.2
data/evidence.json (revision 2) e data/knowledge.json v0.3 vêm da pesquisa de 24/12/2026 via tests/build_evidence_092.py, aplicado sobre a base da v0.9.1. O ranking experimental ainda lê ranking.json. Próxima: v0.10 (prompts por etapa e kits). A recomendação da v1.0 vai usar evidence.json e taskTypes.

## Base atual: v0.9.3
O limpador de fichas fica em `tests/fichas_lib.py` e é usado por `tests/build_evidence_092.py`. Cada campo aninhado vira texto com rótulo em português; frases mistas perdem só a cláusula de processo; valores herdados de v1/v2 recebem o aviso. Os arquivos da pesquisa estão em `pesquisa/`. Próxima: v0.10 (prompts por etapa e kits).

## Base atual: v0.9.4 (fecha a v0.9)
A ordem do catálogo está em `js/catalog-order.js` e não inventa ranking. As categorias de tipo de trabalho e as ligações com os benchmarks são geradas por `tests/build_evidence_092.py` (campos `category` e `benchmarkIds`). Próxima: v0.10, prompts por etapa e kits. A recomendação por etapa continua na v1.0.

## Base atual: v0.10
Campos novos opcionais na etapa do plano (schema 1 inalterado): `aiOther`, `result` (até 50.000 caracteres), `inputFiles` e `outputFiles` (nomes, um por linha). A IA escolhida usa o `modelId` que já existia e aponta para um acesso de Meus modelos. O prompt e a exportação estão em `js/prompts.js` (funções puras, testadas em Node); o painel está em `js/step-run.js`. Arquivos do kit não são guardados no navegador: você os escolhe de novo a cada kit, e o plano guarda só os nomes. Próxima: v1.0, recomendação por etapa.

## Base atual: v0.10.1
O estado continua num único registro (`main`) no IndexedDB `orquestrador-v01`, schema 1. Novas chaves no mesmo store: `rev` (número da gravação) e `snap:<ms>` (cópias). `save(data, {rev, json}, {snapshot})` roda numa transação e lança `StaleError` se `rev` ou o JSON salvo não forem os que a janela viu. Dados sem `rev` (de versões anteriores) valem como revisão 0. Os cadastros existentes não são tocados na atualização. A próxima versão é a v0.10.2 (ajustes de tela, veja PENDENCIAS.md).

## Base atual: v0.10.2
Campo novo opcional na etapa: `promptCustom` (até 60.000 caracteres). `result` agora guarda o resumo final da etapa. Novos módulos: `js/plan-md.js` (exportar e importar o plano em Markdown), `js/plan-merge.js` (preservar etapas preenchidas na replanejação), `js/kit-update.js` (regras do kit atualizado e detecção de arquivo vazio), `js/kit-ui.js` (janela do kit). `js/planner.js` ganhou `hasProgress`, `phaseState`, `phaseMoveInfo`, `moveToPreviousPhase` e `moveToNextPhase`; `moveStep` continua existindo, mas sem botão. Próxima: v1.0 (recomendação por etapa), depois do ajuste fino de navegabilidade e visual combinado.

## Base atual: v0.10.3
`parseFinalFiles` (js/prompts.js) trabalha sobre o texto inteiro: acha o título ARQUIVOS FINAIS, corta na próxima seção (Observação, Pendências, Decisões, Para as próximas etapas) ou na primeira linha em branco depois dos arquivos, divide em itens (por linha; sem quebras, por “nome.ext:” com um limite forte ou fraco) e acha cada nome pela extensão. `inputStatus` (js/kit-update.js) recebe `{kitName, kitPaths, newNames}` e devolve `state` e `label`. `planKit` ganhou `kitName` e devolve `kitListed`. Próxima: a brincadeira de verdade (uso real do fluxo) e, depois, a v1.0.

## Base atual: v1.0
Novos módulos: `js/recommend.js` (recomendação: funções puras, sem DOM), `js/rec-ui.js` (linha, janela e visão do plano) e `js/file-match.js` (comparação de nomes de arquivo). Campo novo opcional na etapa: `taskCategory`. O estado `Pendente` é exibido como Não iniciado por `stateLabel` (js/planner.js). A página Demandas foi removida; `go('demands')` leva ao Início. O `APP_VERSION` (js/app.js), o `VERSION` (sw.js) e o texto da barra lateral (index.html) precisam ser alterados juntos. Próximo: ver docs/CRONOGRAMA.md.

## Base atual: v1.1
Módulos novos: `js/analysis-ui.js` (página de Análise) e `js/tools-list.js` (lista de ferramentas do formulário, GERADA por `tests/build_tools.py`: não edite à mão). `data/evidence.json` ganhou `tools` (fichas), `toolEffects`, `toolsRevision`, medições com `tool`, benchmarks com `family`, `conflictNote` e `measuresTool`. Campo novo opcional no acesso: `tool` (id da ferramenta). O `analyzer.js` mantém `classify`, `labels` e o `recommend` antigo (legado, usado só pelo planejador antigo e pelos testes de núcleo); `ranking.js` e `data/ranking.json` também são legado. Próximo: banco de dados (veja CRONOGRAMA.md).

## Base atual: v1.2
Base: kit v1.1 com os 111 hashes conferidos. Campos novos opcionais (schema 1 inalterado). Etapa: `surface` (chat, repo, web, files), `anchor` ('sim' ou vazio), `planStep` ('sim' ou vazio), `plannerAi` (texto, até 200). Acesso: `quota` (Folgada, Normal, Escassa ou vazio). `js/recommend.js`: `candidatesOf` agrupa por variante e guarda `efforts` e `pressure`; `buildCells` faz uma célula por benchmark; `chooseFit` usa confronto direto (`MIN_H2H = 2`) e a ordem cota, continuidade, experiência, preço; novos `QUOTAS`, `SURFACES`, `surfaceFromText`, `effortOf`, `experienceScore`, `plannerOpinion`, `scarceUse`. `recommend` e `recommendPlan` recebem `experiences`. `js/prompts.js`: `PLAN_HEADING`, `extractPlan`, seção de âncoras e seção do plano no fechamento quando `planStep` = 'sim'; `parseFinalFiles` ignora o texto do plano. `js/plan-md.js` exporta e importa os campos novos e `promptCustom`. `js/plan-merge.js`: a etapa preenchida ganha da proposta os campos de plano que não tinha. `js/planner-ui.js`: depois de salvar uma etapa cujo resumo traz um plano novo, a montagem seguinte lê `data-pl-pending-plan` da raiz anterior e abre a comparação. Próximo: ver PENDENCIAS.md.

## Base atual: v1.2.1
Base: kit v1.2 com os 113 hashes conferidos. Só `js/recommend.js` mudou na lógica (`prevKey` ignora etapa anterior com `result`). Versão em `js/app.js`, `sw.js` e `index.html`.

## Base atual: v1.2.2
Base: kit v1.2.1 com os 113 hashes conferidos. `js/recommend.js`: líder por Condorcet (`h2h`, `winner`), `decide` dá a sugestão quando não há líder (`decidedBy`: plano, confronto ou desempate; `decidedWhy`), `prevKeyOf`, `need` proporcional em `chooseFit`, planStep complexa em `detectComplexity`. `js/rec-ui.js`: `bulkTargets` e botão `rec-apply-all`; aviso de fora do catálogo. `js/planner-ui.js`: aplicação em lote numa gravação só.

## Base atual: v1.3
Base: kit v1.2.2 com os 113 hashes conferidos. Campos novos opcionais na etapa (schema 1 inalterado): `closeCustom` (pedido de fechamento editado, até 5.000) e `planApplied` (hash do PLANO DO PROJETO já aplicado). `js/planner.js`: `SCOPE_TITLE`, `scopePlan` (plano inicial de uma etapa), `addReview` (etapa de reavaliação: depende das folhas do que já começou; toda etapa não iniciada passa a depender dela) e `textHash`. `buildWorkPlan` continua no arquivo só para os testes antigos (`tests/legacy_plan.py`) e não é usado pelo app. `js/plan-merge.js`: `applyScopePlan` (Etapa 1 do plano = a própria etapa; mantém a etapa, seus antecessores e tudo com trabalho real; troca as não iniciadas). `js/prompts.js`: seções "Outras etapas já feitas ou em andamento" e "Etapas ainda não iniciadas" nas etapas `planStep`, texto do plano para reavaliação, `effectiveClose`. `js/step-run.js`: pedido de fechamento editável, sem a caixa planStep, confirmação de Não iniciado, situação automática. `js/planner-ui.js`: botão `review`, `open-summary-plan`, proposta do resumo em uma coluna (`data-pl-single`). `mergeProgress` segue para a importação de .md, que continua com as duas colunas.
