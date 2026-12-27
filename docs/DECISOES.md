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

## v1.0
**Recomendação.** (1) Elegibilidade antes de evidência. (2) Uma célula de comparação é um benchmark, uma versão e um esforço de raciocínio; só vale com duas ou mais das suas IAs. Esforço “não informado” compara com “não informado” e a tela avisa. (3) Resultado: forte = lidera todos os resultados em dois ou mais benchmarks; moderada = lidera mais da metade, ou lidera todos mas a evidência é indireta ou as diferenças são menores que 2%; limitada = um só benchmark; divergente = ninguém lidera a maioria, ou há empate de vitórias e de posição média. O limite de 2% é uma regra prática porque as fontes não publicam margem de erro; ele é dito na tela. (4) Evidência só do tipo de trabalho vizinho é marcada como indireta e rebaixada um nível. Evidência geral, quando o tipo não tem benchmark, nunca vira sugestão: a resposta fica sem evidência suficiente e a geral aparece como referência. (5) Medições relatadas pelo próprio provedor, custo, tempo, velocidade e latência nunca ranqueiam. (6) Ferramentas cadastradas são aviso, nunca filtro: o campo é texto livre. (7) Dois acessos à mesma variante são um candidato; o melhor acesso vem primeiro. (8) O app não escolhe por você: o botão Usar grava a IA na etapa. (9) O modo de raciocínio cadastrado no acesso ainda não é usado para escolher a célula.
**Estado.** O valor guardado continua `Pendente`; o rótulo é Não iniciado. Trocar o valor invalidaria planos e backups e janelas com código anterior.
**Nomes de arquivo.** Mesmo nome = ignorando só a caixa. Equivalente = sem acentos, caixa e separadores, e sem um “_0” final de versão. Provável = mesma extensão, mesmos números de versão, letras parecidas e um vencedor claro. Versões diferentes e extensões diferentes nunca casam. O kit mantém o nome do arquivo anexado; o registro só muda quando a pessoa pede.
**Kit.** O kit anterior é lido, não copiado. Arquivos novos sempre entram. A lista (entradas mais arquivos gerados) filtra o kit anterior.

## v1.0.1
**Potência × necessidade × cota.** A sugestão não é a IA mais forte: é a mais barata que é suficiente. O custo é o preço de saída por milhão de tokens publicado pelo fornecedor (`outputPriceUsd`, gerado por `tests/build_costs.py` a partir das fichas de fonte oficial; 5 variantes ficam sem preço). Ele aproxima o consumo de cota, mas **não é o custo da sua assinatura**: uma assinatura de chat limita por mensagens e o app não conhece esse limite. Por isso o acesso com cota baixa ou desconhecida também pesa na ordem.
**Dificuldade.** Leitura por palavras do título e do objetivo (não da entrega), com a palavra difícil vencendo a leve e “intermediária” como padrão. É uma heurística e a tela diz como leu; a pessoa pode sobrescrever.
**Margens.** 12, 6 e 1,5 pontos para escalas de 0 a 100; 120, 60 e 15 para escalas de Elo (nota a partir de 500). São escolhas práticas, sem base estatística: as fontes não publicam margem de erro. Podem ser ajustadas em `TOLERANCE` (js/recommend.js).
**Suficiente.** Aparecer em pelo menos metade dos resultados da comparação e ficar dentro da margem em 2 de cada 3 dos que aparece.
**Onde não se aplica.** Evidência divergente, única opção e sem evidência continuam como antes: não há “mais forte” claro para comparar custo.
**Análise.** A página Análise (por demanda) usa o motor antigo, baseado em `ranking.json`, e pode discordar da sugestão por etapa, que usa `evidence.json`. A página avisa isso. Unificar os dois fica como pendência.

## v1.1
**Ferramenta no acesso.** A ferramenta é um campo do acesso, não do modelo, porque a mesma IA pode ser usada em ferramentas diferentes. É uma lista fechada (as 11 ferramentas pesquisadas, mais as superfícies Antigravity SDK e Devin CLI), com “Nenhuma ou outra”. Uma lista fechada permite casar com os placares sem adivinhar nomes. Quem usa uma ferramenta que não está na lista deixa em branco.
**Regra de ouro.** Uma nota medida dentro de uma ferramenta só vale para um acesso que declara essa ferramenta. O app não presume a ferramenta, nem herda notas entre superfícies (Devin CLI não é Devin Desktop; Antigravity SDK não é Antigravity).
**Famílias de benchmarks.** `family` agrupa benchmarks que compartilham tarefas. A evidência “forte” exige pelo menos duas famílias; uma família só, mesmo com vários benchmarks, é “limitada”. Os votos de cada célula continuam contando, e a tela avisa.
**Avisos da ficha são suaves.** A lista de modelos de uma ferramenta pode estar cortada ou desatualizada; por isso “não lista este modelo” é só um aviso e nunca tira a IA da análise. Listas marcadas como parciais (GitHub Copilot) e ferramentas sem lista confirmada (Codex, Devin Desktop, Zed, JetBrains Air) não geram aviso.
**Análise.** Um único motor: a análise da demanda chama o mesmo `recommend` da etapa, com um passo fictício montado a partir do pedido. Se o pedido for um projeto de várias etapas, a prévia usa o mesmo gerador de plano do planejamento. A análise não grava e não tem botões Usar.
**Do que não foi usado da pesquisa:** veja `docs/PESQUISA_FERRAMENTAS_2026-12-26.md`.

## v1.2
**Quem planeja.** O aplicativo não entende texto. O plano específico vem da IA que a pessoa já usa na etapa de escopo, no fechamento dessa etapa; o aplicativo só confere (listas fechadas, dependências, ciclos) e compara com o plano atual. O molde por palavras continua como rascunho inicial. Não há passo novo: é o mesmo copiar e colar das outras etapas.
**Suficiente = confronto direto.** Substitui a regra da v1.0.1 ("dentro da margem do líder de cada resultado"). Uma IA só é suficiente se, nos resultados em que aparece junto com a mais forte, fica dentro da margem em pelo menos 2 de cada 3, com no mínimo 2 desses resultados. Sem confronto direto, ela não é comparada. As margens (12, 6 e 1,5 pontos; 120, 60 e 15 de Elo) não mudaram.
**Esforço.** Substitui a regra da v1.0 ("uma célula é um benchmark, uma versão e um esforço"). A fonte publica todos os esforços na mesma tabela, então a comparação é por benchmark e versão. Quando o acesso informa o esforço e a fonte o mediu, vale essa nota; senão, vale a melhor nota publicada da variante, e a tela diz qual esforço entrou. O campo Modo de raciocínio continua texto livre; palavras como alto, máximo, xhigh são reconhecidas.
**Tipo de trabalho.** Só o título e o objetivo (ou o tipo definido na etapa, por você ou pelo plano). Entradas e entrega repetem as etapas vizinhas e contaminavam a leitura.
**Ordem.** Vitórias primeiro, depois a taxa de vitórias, depois a posição média.
**Escolha entre as suficientes.** Cota do acesso (disponibilidade e o campo Cota), continuidade com a etapa anterior, entregas registradas pela pessoa, preço de saída por token, distância da mais forte. Em etapa complexa a cota não pesa. O preço vem por último porque, numa assinatura, ele não mede o limite real.
**Cota ordinal.** Folgada, Normal ou Escassa, sem número: o aplicativo não conhece o limite da assinatura e não inventa um.
**Onde roda.** Só "Agente no repositório" filtra, e só quando algum acesso informa ferramenta de código; os outros valores informam.
**Opinião da IA planejadora.** É uma fonte a mais, com rótulo próprio; nunca entra na contagem de vitórias nem muda a sugestão. A tela diz se a evidência confirma, contradiz ou não tem como avaliar.
**Âncora.** O prompt continua levando só as dependências diretas, mais o resumo das etapas âncora entre os ancestrais. Isso mantém o prompt curto e garante que escopo e arquitetura cheguem à implementação e ao teste.
**Substituídas.** v1.0 (2) e (9); v1.0.1 "Suficiente"; v1.0 "(5) a experiência desempata" passa a valer, antes do preço. A cor do Não iniciado é azul e a de Em andamento é amarela desde a v1.0 (a nota da v0.10.3 sobre "Pendente amarelo" ficou antiga).

## v1.2.1
**Continuidade.** Substitui a v1.2: a continuidade só pesa quando a etapa anterior é dependência direta, tem IA escolhida e ainda não tem resumo final. Com o resumo salvo, trocar de IA não custa contexto, e manter a mesma IA só por hábito prenderia o plano à primeira escolha.

## v1.2.2
**Líder por confronto direto.** Substitui "lidera mais da metade dos resultados": quem vence cada uma das outras no confronto direto (maioria dos resultados em que as duas aparecem) é a líder, com evidência moderada (forte se lidera todos). Divergência só existe quando ninguém vence todas.
**O app sempre sugere.** Substitui "evidência divergente ou geral nunca vira sugestão". Sem líder, a ordem é: IA indicada pelo plano; mais vitórias em confronto direto entre as que disputam (ou na evidência geral, quando não há placar do tipo); cota, continuidade e experiência; ordem de Meus modelos. O rótulo da evidência não muda, e a tela diz de onde veio a sugestão. Motivo: um aplicativo de escolher IA que responde "não sei" na maioria das etapas não cumpre a função; a incerteza vai no rótulo, não na ausência de resposta.
**Exigência de confronto proporcional.** Mínimo de 2 confrontos com a mais forte, mas nunca mais do que os resultados em que ela própria aparece.
**Etapa de planejamento = complexa**, salvo dificuldade escolhida.
**Aplicar em lote** só preenche etapas abertas sem IA ou com IA sem cota/sem acesso; nunca troca uma escolha sua que está disponível.

## v1.3
**O app não inventa etapas.** O plano genérico por palavras-chave saiu do fluxo: o primeiro plano é só a etapa de escopo, e as etapas vêm da IA que conversou com você. Motivo: o plano genérico era pior que o do chat e servia só para ser descartado.
**Replanejar = repetir o escopo no ponto atual.** Adicionar etapa à mão e o replanejamento genérico saíram; Editar etapa e Excluir etapa continuam para ajustes pontuais.
**O que já foi feito nunca é tocado pelo plano do resumo.** A IA devolve só as etapas que faltam; as não iniciadas do plano anterior são substituídas, e a tela lista quais saem antes de aplicar.
**Etapa de escopo é sempre complexa**, inclusive sobre a dificuldade escrita no plano, porque decide a qualidade de todas as outras.
