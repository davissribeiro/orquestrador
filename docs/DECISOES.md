# Decisões e evidências
20/12/2026: GitHub Pages em vez de Cloudflare inicialmente; dados locais; sem emojis; nenhuma API paga obrigatória. Modelo indisponível não bloqueia projeto. Pesquisa Gemini Helium Alto (Google AI Plus) recuperada manualmente em Pesquisa Gemini.docx: aproveitar taxonomia de seis camadas, classificação de evidência, filtros rígidos e versionamento. Números, preços e pesos não auditados, não alimentar ranking ainda. Execução relatada: falhou em entregar Markdown, limite de ferramenta e travamento de página; conteúdo recuperado em Word, metodologia preliminarmente útil. Não generalizar falha única. Pesquisa original permanece com usuário; não incluída neste repositório público. Opus e Sonnet indisponíveis até amanhã segundo usuário; revisão independente e refinamento visual reprogramados.

v0.2: antecipar kits para v0.3. PWA instalada com Brave no PC e Android; seletor de backup vazio no celular. Remover filtro e permitir colagem. Catálogo geral separado do pessoal; candidatos Gemini não auditados não são evidências de ranking. Kit Dificult inspecionado: arquivos reais sob dificult_kit/ no pacote ZIP do DOCX.

v0.4: auditoria inicial de AA v5.1, Arena WebDev, Reference-Based Design, Agent, Work, Coding e comparação Helium/Sonnet. Fontes e datas em ranking.json. Scores não são comparáveis entre métricas. Não generalizar resultado de API para chat. v0.3.1 aprovada para avançar, testes adicionais na 1.0.

v0.5: (1) Recomendação automática não combina notas: usa a categoria dominante com evidência entre modelos disponíveis e lista as demais separadamente; sem evidência, fallback explícito ao índice geral; categorias sem benchmark (imagem e vídeo) são declaradas sem pontuação. (2) Desempate alfabético é apenas apresentação e é sinalizado como empate; garante a mesma ordem nas três abas. (3) Posição geral é entre todos os modelos com benchmark; posição no catálogo é entre os modelos pessoais; nas Disponíveis agora há também a posição entre os disponíveis. (4) Sinais genéricos (projeto, texto, dados, site, aplicativo, interface) não classificam sozinhos; sem sinal forte o app pergunta. (5) Modelos de disponibilidade Desconhecida entram como opção condicional, nunca como principal; Cota baixa pode ser principal, com aviso e alternativa de cota folgada, sem limites numéricos inventados. (6) Para etapas sem benchmark, o desempate usa disponibilidade e o número de experiências do usuário com entrega efetiva; isso não é pontuação. (7) Replanejar libera escolhas manuais cujo modelo está Cota esgotada, Sem acesso ou em simulação, registrando a mudança; etapas concluídas não são alteradas. (8) O plano é salvo no próprio projeto para preservar o banco; a geração automática de etapas usa modelos de etapas por categoria, sem IA semântica. (9) O service worker passa a chamar update() ao carregar, porque a verificação padrão do navegador pode demorar.

v0.5.1: (1) Reforma visual sem mudar regras: as ressalvas funcionais da v0.5 ficam para a próxima versão, em PENDENCIAS. (2) Formulários em painel dentro da página (não em janela modal), com foco automático e sem fechar por Esc, para não perder texto digitado. (3) Adicionar do catálogo abre o cadastro preenchido em vez de salvar e depois editar; o usuário confirma plataforma, assinatura e disponibilidade em um passo. (4) As siglas de evidência continuam visíveis e ganham o significado por extenso (leitura direta das siglas: fato de fonte primária, não verificado, benchmark independente, benchmark do provedor, inferência). (5) Modelos de Cota baixa contam como disponíveis agora no painel inicial, coerente com o filtro de Disponíveis agora. (6) Rede primeiro no service worker: o app deixa de ficar preso em versões antigas, com custo de uma consulta de revalidação por arquivo quando há internet. (7) Removido o aviso "Arquivo de continuidade previsto para v0.8" da tela Ferramentas por não ser funcionalidade; a v0.8 continua no cronograma.

## v0.6
Cadastro não dispara ranking. Decisão final do tipo de pedido é do usuário. Preservar dados anteriores, exceto quando a limpeza local for explicitamente confirmada.

## v0.9
A identidade da variante é o nome exato normalizado. Ausência de medição e nota baixa são estados diferentes. Benchmark com versão diferente é outro registro. Origem declarada nas linhas: terceiro independente.

## v0.9.1
O filtro de evidência do catálogo atua só nos cartões dos modelos; benchmarks têm filtro próprio. Rótulos legíveis substituem os códigos na tela.

## Desenho previsto para a recomendação da v1.0
Notas de benchmarks diferentes não são convertidas nem correlacionadas. O caminho previsto: (1) cada etapa recebe um tipo de tarefa; (2) uma tabela, com base na metodologia publicada de cada fonte, liga o tipo de tarefa aos benchmarks que são evidência para ele; (3) dentro de cada benchmark, só se ordenam modelos medidos na mesma versão e no mesmo esforço de raciocínio; (4) a indicação exige pelo menos dois candidatos medidos e mostra a concordância ou a divergência entre benchmarks, sem nota única; (5) filtros de acesso e de ferramentas vêm antes, e a experiência do usuário desempata e nunca substitui a medição; (6) sem evidência suficiente, o app diz isso.

## v0.9.2
Benchmarks relatados pelo provedor têm ids próprios e não se comparam com medições independentes. Fichas com apenas parte dos campos ficam como parcial. Modelos que só aparecem em placares entram sem ficha até haver página oficial.

## v0.9.3
Uma frase que mistura um fato e uma nota de processo mantém o fato. Um rótulo sem valor ('X: listado na v2') vira lacuna, não dado. Uma nota de uma mesma medição com esforço desconhecido é a mesma medição que a de esforço conhecido e não conta duas vezes. Na tabela da Amazon, o símbolo † só vale na linha do AutomationBench-AA; a nota de rodapé das outras linhas diz 'sem †'.

## v0.9.4
Quando duas leituras da mesma tabela divergem na versão de um benchmark, vale a mais recente que abriu a página e anotou a versão impressa. Benchmarks sem nenhuma medição não aparecem na lista.

## v0.10
O prompt de uma etapa leva o resultado só das dependências diretas, para não carregar o projeto inteiro a cada etapa. Um acesso removido de Meus modelos aparece como removido no painel e não entra no prompt. Os arquivos não são guardados no IndexedDB, para manter o backup em JSON leve e sem binários; o plano guarda só os nomes. No kit, a lista de entradas da etapa decide o que entra, e o que não está nela só entra se a pessoa pedir.

## v0.10.1
Se os dados salvos diferem do que a janela leu, a janela não grava e não tenta mesclar: não há como saber qual lado está certo. A comparação inclui o JSON salvo, e não só o número da revisão, para também pegar uma janela de versão anterior, que grava sem atualizar o número. Janelas com código anterior abertas continuam sem proteção até serem recarregadas.

## v0.10.2
Etapa preenchida = tem resumo, arquivos, IA, prompt editado ou situação diferente de Pendente. Numa replanejação ela substitui a etapa gerada de mesmo título (sem acento e sem diferença de maiúscula), mantendo o id e os dados, e pega as dependências da proposta; se não há título igual, entra como etapa extra, com as dependências que ainda fazem sentido. Num plano importado, os dados do arquivo vencem quando ele também traz progresso para a etapa, e o aviso diz o que foi substituído. Fase anterior: a etapa deixa de depender das etapas da fase anterior e herda as dependências delas. Fase seguinte: a etapa passa a depender de uma etapa da mesma fase, escolhida pelo usuário; sem outra etapa na fase, não há como mover. No kit, o mesmo filtro vale para o kit anterior e para os arquivos novos: entra o que a etapa lista como entrada, ou tudo se a caixa for marcada; segredos nunca entram. A leitura de ARQUIVOS FINAIS aceita lista com marcadores, numerada ou em crases, e para na primeira linha em branco depois dos arquivos.

## v0.10.3
Sem quebras de linha, um item novo em ARQUIVOS FINAIS só começa em um espaço simples depois de uma descrição em andamento (o trecho anterior já tem “:”). Isso evita partir “log final.txt: x” em “log” e “final.txt”. Quando mesmo assim há ambiguidade, a tela avisa e a lista fica para ser corrigida à mão. O kit anterior é lido, não copiado: se a etapa o lista como entrada, ele satisfaz a entrada e não entra no kit novo. A cor do Pendente é amarela por pedido do usuário; o aviso (--warn) continua âmbar escuro no tema claro e não é usado nas etapas.
