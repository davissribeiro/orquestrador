## 1.3
**Sem plano genérico.** Planejar cria só a etapa fixa "Definir escopo, requisitos, critérios de aceite e etapas". As etapas específicas vêm da IA no fechamento dela. A Análise também deixou de mostrar a prévia genérica por etapa.
**Reavaliação do plano** substitui Adicionar etapa e Propor replanejamento. Cria uma etapa de reavaliação depois do que já foi feito e antes de todas as etapas não iniciadas, e abre a tela Executar dela. O prompt leva os resumos de todas as etapas feitas ou em andamento e a lista das não iniciadas. No fechamento, a IA devolve só as etapas que faltam. Se já existe uma etapa de escopo sem resumo, o botão abre essa em vez de criar outra.
**Aplicar o plano do resumo.** Ao salvar uma etapa de escopo ou reavaliação, o plano abre sempre, numa coluna só: as etapas feitas ficam como estão, as não iniciadas são substituídas pelas novas (a tela lista as que saem), e uma etapa nova sem dependência começa depois da etapa de escopo. Uma etapa nova com o mesmo título de uma que saiu herda as anotações, os arquivos de entrada e a IA escolhida. Se a IA repetir uma etapa já feita, ela não é duplicada. "Agora não" deixa o plano guardado: a visão do plano mostra "Abrir o plano do resumo" até ele ser aplicado.
**Tela Executar.**
- A etapa de escopo e a de reavaliação sempre pedem o plano; a caixa para desmarcar saiu. O botão "Salvar e comparar com o plano do resumo" saiu.
- "Copiar pedido de fechamento" fica logo acima do resumo final, com a caixa "Ver ou editar o pedido de fechamento" (Editar pedido, Restaurar pedido automático). O pedido editado é guardado na etapa. Nas etapas de escopo, o pedido automático lembra a IA de incluir o PLANO DO PROJETO.
- Salvar com a situação "Não iniciado" depois de mexer na etapa pede confirmação.
- A situação acompanha o que você faz, até você escolhê-la: copiar o prompt passa para Em andamento, colar um resumo final passa para Concluída. Nada é gravado antes de Salvar.
**Sugestão de IA.**
- A etapa de escopo é sempre tratada como complexa, mesmo que o plano devolvido marque outra dificuldade (no teste Budgex ela aparecia como intermediária e recebia o Sonnet).
- O pedido do plano diz à IA para não se indicar por padrão e reservar as IAs mais fortes para as etapas complexas.
- Em Sugestões de IA do plano, etapas concluídas mostram a IA usada, sem sugestão. A linha "plano sugeriu" não se repete quando a própria sugestão veio do plano.
## 1.2.2
**Toda etapa tem uma IA sugerida.**
- Causa real das "divergências": cada placar mede um conjunto diferente de IAs, então uma IA podia vencer cada uma das outras no confronto direto e ainda assim liderar menos da metade dos resultados. Agora quem vence todas no confronto direto é a líder. Num plano de 9 etapas com Opus, Sonnet, Helium e GPT-6.2 Sol, as etapas sem IA caíram de 5 para 0; em 4 pedidos de teste (34 etapas), de 25 para 0.
- Quando ainda não há líder (placares realmente divididos, ou nenhum placar para o tipo de trabalho), a sugestão vem, nesta ordem: da IA indicada pelo plano para a etapa; de quem vence mais confrontos diretos; da cota, da continuidade e da sua experiência; da ordem de Meus modelos. O rótulo da evidência continua ("Placares divididos", "Sem medição específica") e a tela diz de onde veio a sugestão.
- "Suficiente" não exige mais confrontos diretos do que a própria mais forte tem: se ela aparece em um resultado só, um confronto basta. Antes, a mais forte podia ser escolhida com um resultado e as outras precisavam de dois.
- A etapa que gera o plano é tratada como complexa: a qualidade das outras depende dela.
**Menos cliques.** Em Sugestões de IA do plano, o botão "Usar as sugestões em N etapa(s)" preenche a IA das etapas abertas que não têm uma e troca a das etapas cuja IA ficou sem cota ou sem acesso. Confirmação lista cada troca. Etapas concluídas e escolhas suas com cota não mudam.
**Aviso de IA fora do catálogo** no topo da tabela do plano (por exemplo, GPT-6.1 Sol, que os placares medem e o catálogo ainda não tem).

## 1.2.1
**Continuidade mais estreita.** A regra "manter a IA da etapa anterior" só pesa enquanto a etapa anterior (uma dependência direta) ainda não tem resumo final, porque o contexto está só naquela conversa. Depois que o resumo é salvo, ele vai no prompt e no kit, e a escolha volta ao critério normal (cota, experiência, preço). Etapas da mesma fase nunca puxam umas às outras. A tela explica quando a continuidade foi ignorada.

## 1.2
**Plano específico do projeto, feito na etapa de escopo.**
- A etapa de escopo do plano automático passa a ser a etapa de planejamento e é âncora. Na tela Executar, a caixa "Pedir o plano do projeto no fechamento desta etapa" (marcada nessa etapa, disponível em qualquer outra) acrescenta ao fechamento a seção PLANO DO PROJETO: a IA devolve as etapas do projeto com objetivo, entradas, entrega, dependências, tipo de trabalho, dificuldade, onde roda, se é âncora e qual das suas IAs ela usaria.
- Ao salvar o resumo com um plano novo, o planejamento abre a comparação (a mesma da importação). A etapa de planejamento e as etapas já preenchidas ficam com os dados atuais e ganham os campos do plano que ainda não tinham. Substituir plano aplica. Salvar de novo sem mudar o plano não reabre a comparação; o botão "Salvar e comparar com o plano do resumo" força.
- Enquanto a etapa de planejamento não tem resumo, a visão do plano avisa que as etapas são um rascunho genérico.
- O texto do plano não interfere na leitura de ARQUIVOS FINAIS.
**Sugestão de IA (correções da auditoria).**
- "Suficiente" agora é medido só em confronto direto com a mais forte: em pelo menos 2 de cada 3 resultados em que as duas aparecem, com no mínimo 2. Antes, a comparação era com quem liderava cada resultado, e uma IA podia ser "suficiente" sem nunca ter sido medida junto com a mais forte.
- Uma célula por benchmark e versão. Cada IA entra com o esforço de raciocínio informado no acesso, quando a fonte o mediu, ou com o melhor esforço publicado; a tabela mostra qual. Antes, esforços diferentes viravam células separadas, o que isolava variantes (o Gemini Helium quase só em xhigh, o Claude Fable 5.2 no LiveBench) e criava divergências falsas.
- O tipo de trabalho da etapa vem só do título e do objetivo (ou do tipo definido na etapa). As entradas e a entrega, que repetem o texto das etapas vizinhas, deixaram de contar.
- A ordem das IAs começa pelo número de vitórias. Antes, quem venceu 1 de 1 ficava à frente de quem venceu 3 de 5.
- Entre as IAs suficientes, a ordem é: cota do acesso, continuidade com a etapa anterior, entregas registradas em Experiências e, por último, o preço de saída por token. A manchete diz o motivo.
**Campos novos.**
- Acesso: Cota (Folgada, Normal ou Escassa). Acesso de cota escassa fica por último em etapas simples e intermediárias; a tabela do plano avisa quando ele aparece em mais de 3 etapas.
- Etapa: Onde roda (Chat, Agente no repositório, Pesquisa na web, Arquivos ou documentos longos). Etapa no repositório só aceita acessos com ferramenta de código, quando algum tem; sem nenhum, avisa.
- Etapa: Âncora. O resumo de uma etapa âncora vai para todas as etapas seguintes que dependem dela, mesmo indiretamente, numa seção própria do prompt. Escopo e arquitetura do plano automático são âncoras.
- Etapa: IA sugerida pelo plano. Aparece como "Opinião da IA planejadora", separada da evidência e conferida com ela.
- Editar etapa ganha tipo de trabalho, dificuldade, onde roda, âncora e IA sugerida pelo plano.
- O Markdown do plano exporta e importa tipo de trabalho, dificuldade, onde roda, âncora, gera o plano, IA sugerida e prompt editado. Antes, a ida e volta perdia o tipo, a dificuldade e o prompt editado.
**Dados.** Nenhum dado de evidence.json, knowledge.json ou catalog.json mudou.

## 1.1
**Ferramentas de código (pesquisa do Helium de 26/12/2026).**
- Meus modelos: novo campo opcional **Ferramenta de código** em cada acesso (Claude Code, OpenAI Codex, Google Antigravity e o SDK dele, GitHub Copilot, Grok Build, Devin Desktop e o CLI, OpenCode, Cline, Kiro, Zed, JetBrains Air). A ferramenta aparece no cartão do acesso, nas sugestões e no prompt da etapa. Backups antigos, sem o campo, continuam válidos.
- Catálogo geral: nova seção **Ferramentas de código**, com a ficha de 11 ferramentas (o que é, se você escolhe o modelo, sistemas, planos com limites, acesso a arquivos e internet, avisos como o fim dos planos do Cline em 15/01/2027 e o fato de o plano gratuito do Claude não incluir o Claude Code), o que ainda não foi confirmado em cada uma e a pergunta **A ferramenta muda o resultado?**, com 7 comparações publicadas.
- 61 notas de pares modelo + ferramenta entram nas Medições registradas, com a nova coluna Ferramenta (412 medições, 91 benchmarks, 11 fontes). As 3 notas antigas do Android Bench eram do Codex e agora dizem isso.
- Sugestão de IA: uma nota feita dentro de uma ferramenta só vale para o acesso que declara a mesma ferramenta; nada é presumido. Sem a ferramenta informada, o placar de agentes fica de lado, com o motivo (“Informe em Meus modelos...”). Avisos suaves: a lista de modelos pesquisada da ferramenta não inclui a IA; a ferramenta está encerrando. O aviso de que o placar é mantido por um fabricante (Google no Android Bench, Cognition no FrontierCode) aparece na tabela de resultados.
- Benchmarks que compartilham tarefas formam uma família e contam como uma fonte só no nível de evidência (o AA Coding Agent Index inclui o FrontierCode-AA e o Terminal-Bench).
- Comparar duas variantes recusa notas de ferramentas diferentes.
**Análise da demanda na base nova.**
- A página Análise usa a mesma base e as mesmas regras da sugestão por etapa: lê o pedido, mostra o diagnóstico, sugere a IA (com a dificuldade, o tipo de trabalho, a mais forte, o custo e de onde vem) e, quando o pedido é um projeto de várias etapas, mostra uma prévia por etapa. Não grava nada.
- Escolha entre Minhas IAs e Todo o catálogo; sem IAs cadastradas, usa o catálogo inteiro e avisa.
- O motor antigo (ranking.js) não é mais usado por nenhuma tela. Os dois motores não discordam mais.
**Dados anteriores.** Nada foi alterado: as medições, as fichas e os benchmarks da v1.0.1 são idênticos, exceto as 3 notas do Android Bench.

## 1.0.1
**Sugestão que alinha potência, necessidade e cota.** Antes, a sugestão era sempre a IA mais forte. Agora:
- A etapa ganha uma **dificuldade** (simples, intermediária ou complexa), lida do título e do objetivo e mostrada com o motivo. Você pode trocar na janela de sugestão e guardar na etapa.
- A **mais forte** continua sendo calculada e aparece em uma seção própria. A **sugestão** passa a ser a IA mais barata que chega perto o bastante da mais forte: até 12 pontos (120 de Elo) em etapa simples, 6 (60) em intermediária e 1,5 (15) em complexa, em pelo menos 2 de cada 3 resultados em que aparece. Quem foi medido em poucos resultados não conta como suficiente.
- O custo é o **preço de saída por milhão de tokens** publicado nas páginas oficiais (campo `outputPriceUsd`, 23 variantes). É uma aproximação de quanta cota cada chamada consome. Quem não tem preço no catálogo só é escolhida se nenhuma opção com custo conhecido servir, e a tela diz isso.
- **Cota:** em etapas simples e intermediárias, acessos com cota baixa ficam por último e os de disponibilidade desconhecida ficam depois dos disponíveis. Em etapa complexa a cota não muda a escolha.
- Exemplo real: na etapa de interface, em vez do GPT-6.3 Astra (o mais forte, 5x mais caro por token), a sugestão é o Gemini Helium; nas etapas complexas continua o mais forte.
**Notas do usuário.**
- A Análise saiu do menu (e o grupo Laboratório também): só é acessível pelo botão Análise das demandas. A palavra “experimental” saiu de todo o aplicativo.
- O botão Análise dos projetos saiu (cartões do Início e da aba Projetos). A análise de projeto é só a sugestão por etapa, dentro do planejamento.
- A tela **Executar etapa** repete a sugestão da etapa, com os botões Usar e Ver análise. Usar apenas escolhe a IA na tela; ela só é guardada ao Salvar. Nada é escolhido sozinho.
- Na janela de uma etapa aberta pelas Sugestões de IA do plano, há o botão Voltar às sugestões do plano.
- A tabela do plano mostra a IA sugerida, a mais forte (quando difere) e a dificuldade.
**Defeitos pegos pelos testes e corrigidos.** (1) A palavra “revisão” no texto de entrega (“esboço para revisão”) fazia uma etapa de interface parecer simples: agora só o título e o objetivo contam e “revisão” solta saiu da lista. (2) O botão Voltar ao automático não aparecia quando só a dificuldade estava guardada. (3) A IA sugerida aparecia repetida em Alternativas.

## 1.0
**Sugestão de IA por etapa (o objetivo da 1.0).**
- Cada etapa, na visão completa, mostra uma linha com a evidência e a IA à frente. O botão Sugestão de IA abre a análise: tipo de trabalho, quem lidera, de quais benchmarks, o que não foi medido, as IAs fora da análise e o motivo. Um botão Usar escolhe a IA na etapa. O botão Sugestões de IA do plano mostra uma linha por etapa.
- Regras: só entram as IAs de Meus modelos com variante informada e disponibilidade que permite uso (cota esgotada e sem acesso ficam de fora; cota baixa e desconhecida entram com aviso). Notas de benchmarks diferentes nunca se misturam: só se comparam IAs no mesmo benchmark, na mesma versão e no mesmo esforço de raciocínio. Entram só medições independentes; custo e velocidade nunca ranqueiam. Cada comparação exige pelo menos duas das suas IAs medidas. Não há nota única: a resposta diz em quantos resultados a IA lidera.
- Níveis: forte, moderada, limitada, benchmarks divergentes, sem evidência suficiente, única opção elegível e sem IA elegível. Falta de medição é dita como falta, nunca como desempenho ruim. Quando o tipo de trabalho não tem benchmark (por exemplo, revisão de texto), a resposta é sem evidência suficiente e a evidência geral aparece só como referência.
- O tipo de trabalho é detectado pelo título e pelo objetivo da etapa, e você pode escolher outro e guardá-lo na etapa.
- Notas de programação trazem o aviso de que dependem do agente ou da ferramenta usada.
**Notas do usuário (Anotações para o futuro).**
- Novo pedido: ao continuar, o pedido descrito não é mais um campo de texto clicável; para alterar, use Voltar.
- Cartões de demandas: Editar virou Reavaliar (com o texto “Mude ou complemente sua ideia para reavaliar”); o botão Criar projeto saiu; Reavaliar começa da sugestão nova, não do tipo antigo (corrige um defeito: a demanda herdava o tipo antigo). Análise experimental virou Análise e não aparece para as demandas que precisam de esclarecimento. Os cartões de projetos ganharam Análise ao lado de Abrir planejamento.
- A aba Demandas saiu: as demandas são geridas no Início.
- O aviso de versão nova só aparece quando a versão do service worker é diferente da versão da página aberta.
**Pedidos desta rodada.**
- Pendente passou a se chamar Não iniciado (o valor guardado continua Pendente, para não invalidar planos e backups; o Markdown aceita os dois nomes). As cores de Não iniciado (azul) e Em andamento (amarelo) foram trocadas.
- Kit: nome de arquivo diferente do registrado não é mais erro. O aplicativo compara nomes sem acentos, maiúsculas e separadores, e reconhece “provável mesmo arquivo” (“plano_t_cnico_..._v2_0.md” para “plano_tecnico_..._v2.md”), sem nunca juntar versões diferentes. A janela mostra “parece ser”, mantém o nome do arquivo anexado e oferece Atualizar a lista da etapa com estes nomes. Os arquivos gerados pela etapa passam a contar como esperados no kit. Arquivos novos que você escolhe sempre entram; a lista só filtra os do kit anterior. O marcador vermelho deixou de existir para arquivo novo.

## 0.10.3
- **Preencher a partir do resumo** lia a seção ARQUIVOS FINAIS só quando o título estava sozinho numa linha. Um resumo copiado do chat costuma perder as quebras de linha, e a lista ficava vazia. O leitor agora acha a seção em qualquer ponto do texto, mesmo numa linha só, separa os arquivos pela extensão e aceita nomes com espaço (`log final.txt`), hífen e pasta.
- O prompt de fechamento pede o resumo dentro de um único bloco de código (que preserva as quebras ao copiar) e a seção ARQUIVOS FINAIS com um arquivo por linha, só o nome exato com a extensão, sem marcadores nem descrição. O pedido curto de fechamento repete isso.
- Tela de execução: o seletor de Situação da etapa fica acima dos botões de baixo, e o botão Salvar e marcar como concluída foi removido. A situação é salva junto com o Salvar. (Esse pedido era da v0.10.2 e não foi feito.)
- Pendente passou a amarelo, no mesmo peso visual das outras três cores, nos dois temas.
- Gerador de kit: cada arquivo de entrada mostra de onde vem (kit anexado, anexado, no kit anterior ou falta). Se a etapa lista o próprio kit anterior como entrada, ele conta como kit anexado, não como falta, e não é copiado para dentro do kit novo. Cada arquivo novo escolhido ganha um marcador ao lado do nome (anexado; anexado, substitui o do kit anterior; ou fora da lista de entrada).
- Corrige um defeito introduzido durante esta versão e pego pelo teste de navegador: a lista de arquivos novos ficava vazia porque uma função auxiliar não estava disponível dentro da janela do kit.
- Dados, catálogo, classificador e armazenamento não mudaram.

## 0.10.2
- Planejamento enxuto: as fases ficam lado a lado, cada etapa é um mini cartão só com o nome e a cor da situação. Clicar abre a fase numa única linha abaixo, com os cartões completos. Sem botão de visão simplificada.
- Cores por situação: Pendente (cinza), Em andamento (azul), Concluída (verde), Bloqueada (vermelho). O traço da fase usa a cor do andamento das etapas dela: tudo concluído = Concluída; qualquer bloqueada = Bloqueada; tudo pendente = Pendente; qualquer outra mistura = Em andamento.
- Executar, Editar etapa e Adicionar etapa abrem em tela inteira; só se volta às etapas ao salvar ou fechar. A situação fica acima dos botões.
- Subir e Descer foram substituídos por Fase anterior e Fase seguinte, que mudam as dependências da etapa depois de explicar o que muda. Quando não estão disponíveis, o motivo aparece ao passar o mouse e ao clicar.
- O prompt vem recolhido (com botões Copiar prompt e Copiar pedido de fechamento sempre à vista) e só é editável depois de Editar prompt. Um prompt editado fica guardado, tem aviso e pode ser restaurado.
- O campo de resultado virou o resumo final da etapa. O prompt avisa que a etapa pode levar várias mensagens e pede o encerramento quando você escrever FECHAR ETAPA, num formato fixo que termina com a seção ARQUIVOS FINAIS (nome exato e extensão, só os finais). A lista de arquivos gerados é lida dessa seção; uma lista editada à mão não é sobrescrita.
- Replanejação não perde mais etapas preenchidas (resumo, arquivos, IA, situação ou prompt editado): elas ficam na proposta com um aviso em vermelho, e só saem se você pedir Remover da proposta. A confirmação de substituir lista o que seria perdido.
- Importar plano (.md): abre a tela de replanejação com o plano importado como o replanejado. O Markdown exportado usa blocos entre cercas (~~~) e reimporta sem ambiguidade; um plano escrito à mão ou por uma IA também é aceito, com avisos.
- Kit: botão Kit no cartão depois que a etapa sai de Pendente, em uma janela com as listas de arquivos de entrada e gerados, formato padrão DOCX encapsulado e aviso de arquivo vazio.
- Atualização de kit: envie o kit anterior (ZIP ou DOCX encapsulado) e só os arquivos novos. O kit atualizado tem o prompt da etapa atual, os arquivos do kit anterior que a etapa usa, e os novos substituem os de mesmo nome. Prompts de etapas anteriores saem, a menos que você peça para manter.
- Corrige um defeito da v0.10: qualquer clique no diálogo do kit poderia marcar a página como alterada e travar a navegação.
- Dados, catálogo, classificador e armazenamento não mudaram.

## 0.10.1
- Corrige a perda de dados entre janelas. Antes, uma janela do app aberta com dados antigos apagava o trabalho mais novo ao fazer qualquer coisa, até trocar o tema. Agora cada gravação confere se os dados salvos mudaram desde que a janela os leu e, se mudaram, recusa gravar e mostra o aviso 'Esta janela está desatualizada. Nada foi gravado.', com os botões Recarregar e Baixar o que está nesta janela.
- Janelas abertas se atualizam sozinhas quando outra grava, desde que não haja nada sendo digitado nem a tela do planejamento, de análise ou de ferramentas aberta.
- Cópias automáticas (as últimas oito, neste navegador): antes de excluir, limpar, importar, restaurar ou substituir um plano, e ao abrir o app quando a última tem mais de 10 minutos. Em Configurações > Cópias automáticas: Restaurar (reversivel, pois guarda o estado atual) e Baixar JSON.
- O app pede ao navegador armazenamento persistente, para reduzir o risco de os dados serem descartados.
- Nenhum dado, regra de classificação, planejador ou catálogo mudou.

## 0.10
- Cada etapa tem o botão Executar, que abre o painel da etapa: escolha da IA (de Meus modelos ou outra), prompt pronto para copiar, campo para colar o resultado e lista dos arquivos gerados.
- O prompt monta sozinho o contexto do projeto (pedido original, objetivo, entrega, restrições), o que fazer na etapa, as entradas, o resultado das etapas das quais ela depende diretamente e o que deve ser entregue. Atualiza ao vivo quando você muda a IA ou os arquivos. Avisa quando falta o resultado de uma etapa anterior ou quando o texto é muito longo.
- Se você escolheu um acesso de Meus modelos, o prompt inclui as ferramentas e os limites que você cadastrou nele. Nada é inferido.
- Kit para levar a outra IA (ZIP, DOCX encapsulado ou DOCX textual): entram o prompt e só os arquivos listados como entrada da etapa. Arquivos de outras etapas ficam de fora, a menos que você marque a opção de incluí-los; arquivos que parecem segredos são sempre bloqueados.
- Salvar e marcar como concluída. Exportar o plano em Markdown.
- Substituir o plano num replanejamento avisa quantas etapas têm resultado ou IA registrados, porque eles são perdidos.
- Não há recomendação de IA, ranking nem uso de benchmark: isso fica para a v1.0. Dados (catálogo, evidências, ranking) não mudaram.

## 0.9.4
- Catálogo agrupado por empresa. Dentro de cada empresa a ordem é família (Opus acima de Sonnet, acima de Haiku; Pro acima de Flash e Mini), depois a nota geral do LiveBench 2.0 e depois a versão. Quem não tem nota fica no fim do grupo. Os nomes de empresa foram unificados (Mistral e Mistral AI, Moonshot, Alibaba).
- Ver detalhes abre o cartão em largura total da linha, com a ficha em colunas (raciocínio, ferramentas, limites e preços, onde está disponível). Os outros cartões sobem ou descem.
- Preços e limites legíveis: 'US$ 2,00 por 1 milhão de tokens' e '1.000.000 tokens'.
- Benchmarks por tipo de trabalho: de 50 para 11 grupos, ligados aos benchmarks pelo id. Android Bench (3 variantes) e GDP.pdf (3) deixam de aparecer com 0.
- Terminal-Bench: a nota 46,2 do Amazon Ergo vale só como 'Terminal-Bench 4.0', a versão impressa na tabela da Amazon. A cópia 'Terminal-Bench 2.1' foi removida. Medições: 354; benchmarks: 87.

## 0.9.3
- Corrige a perda de dados das fichas na v0.9.2: o filtro agora trabalha por campo e por frase, e remove só a cláusula de processo (por exemplo, 'não exibido no snippet'), sem apagar o fato que a frase afirma.
- Claude Opus, Sonnet e Haiku 5.5 e Muse Wonder Full recuperam ferramentas, níveis de esforço e limites. Texto das 28 fichas: 64404 → 68861 caracteres.
- Valores herdados de v1 ou v2 e não reconfirmados ficam marcados como 'não reconfirmado nesta rodada'. Cada ficha lista o que ainda não foi confirmado (20 de 28 têm lacunas declaradas).
- Remove 21 medições duplicadas (mesma nota sob dois nomes, duas origens ou sem o esforço de raciocínio). Medições: 375 → 354; benchmarks: 89 → 86. Nenhuma nota foi alterada.
- A divergência do GPT-6.3 Astra (saída de imagem) aparece rotulada como divergência entre fontes oficiais, não como fato.

## 0.9.2
- Pesquisa de 24/12/2026 incorporada: 375 medições (eram 201), 89 benchmarks e 9 fontes.
- Catálogo com 58 modelos: 28 pesquisados (26 fichas completas e 2 parciais, com fonte oficial) e 30 novos apenas com a existência confirmada.
- Cartão do catálogo mostra onde cada modelo está disponível, com plano e fonte, e outros dados oficiais confirmados.
- Nova seção Benchmarks por tipo de trabalho. Resultados relatados pelos provedores ficam separados das medições independentes.

## 0.9.1
- Catálogo geral compacto: cada cartão mostra nome, empresa, plataforma, plano e o botão de cadastro; Ver detalhes abre os dados, e Expandir todos fica ao lado do filtro.
- Fontes auditadas, Medições registradas e Comparar duas variantes começam recolhidas.
- Filtro de evidência corrigido: agora se chama Dados do modelo, mostra só as categorias que existem com a contagem e não esvazia mais a tabela de medições.
- Fontes sem medição de variantes do catálogo vão para o fim da lista, com etiqueta.
- docs/PROMPT_PESQUISA_HELIUM.md: prompt de pesquisa para as lacunas de dados.

## 0.9
- Base de evidências (data/evidence.json): capacidades documentadas, medições e fontes auditadas em registros separados.
- Catálogo geral exibe as 201 medições já existentes (antes só 8 do índice da Artificial Analysis apareciam), com versão, esforço, data, fonte e origem.
- Comparação de duas variantes que bloqueia versões e esforços diferentes e trata ausência de medição como ausência.
- LiveBench 2.0 adicionado para as variantes do catálogo com nome exato na tabela. Ranking e planejador não mudaram.

## 0.8.1
- Atalho para o Catálogo geral no topo de Meus modelos, mesmo com acessos cadastrados.
- Apelido obrigatório e distinto em novos acessos à mesma variante. Os cadastros anteriores não são alterados.

## 0.8
- Acessos pessoais separados do catálogo de referência.
- Vários acessos à mesma variante, com modo, plano, ferramentas e disponibilidade próprios.
- Automático sem variante informada. Preserva os registros existentes e aceita backups antigos.

## 0.7.2
- Ações de etapa disponíveis nas duas visões.
- Fases recolhidas no comparador, com expansão independente por coluna.

## 0.7.1
- Cartões simplificados por padrão, com expansão individual ou global e largura adaptada à fase.
- Comparação editável lado a lado, com marcações de texto ausente ou novo e transferência de anotações.
- O plano salvo só é substituído após confirmação. O Laboratório não mudou.

## 0.7
- Planejamento sem ranking: objetivo, entradas, entrega verificável, situação, anotações e dependências por etapa.
- Fases paralelas e ordem editável dentro da fase; dependências inválidas bloqueadas.
- Replanejamento com prévia e confirmação antes de substituir. Planos existentes não são regenerados na atualização.

## 0.6.3
- Cadastro em duas etapas: descrição, depois sugestão e seleção. Pedido pontual ou pendente é salvo em Demandas; projeto abre a ficha.
- Confirmação antes de descartar alterações. Ficha reordenada, sem botão Novo projeto na página Projetos.
- Análise experimental em Laboratório; classificação e ranking experimentais não foram retrabalhados.

## 0.6.2
- Restaura os quatro projetos mais recentes no Início, abaixo de Demandas registradas. Mantém um só botão Novo pedido.

## 0.6.1
- Início com um único Novo pedido e lista de demandas; aba Demandas acima de Projetos.
- Voltar e mudar tipo mantém o pedido e a ficha em rascunho.
- Sugestão sob demanda; revisão gramatical é pontual e número de páginas não indica projeto.

## 0.6
- Novo pedido com sugestão corrigível e esclarecimento para pedidos vagos.
- Conversão confirmada no formulário com pedido original separado.
- Cadastro sem análise automática e botão de limpeza com confirmação.

## 0.6-dev.1
- Adiciona limpeza confirmada dos cadastros locais, sem alterar tema e catálogo.
- Reorganiza o cronograma até a v1.0.

# 0.1
- Estrutura navegável responsiva, tema claro/escuro, armazenamento IndexedDB.
- Demandas convertíveis em projetos; edição, exclusão e estados de projetos.
- Cadastro e edição de ofertas de modelos, cotas manuais e experiências.
- Backup JSON, manifesto PWA e cache offline.
- Ferramentas futuras sinalizadas sem botões fictícios.

## 0.2
- Catálogo geral separado, pesquisa e filtros, fontes e benchmarks candidatos.
- Importação sem filtro MIME e alternativa por texto.
- Cache atualizado e banco preservado.
- Kits antecipados no cronograma.

## 0.3
- Gerador local ZIP/DOCX encapsulado e textual; extrator de kits Orquestrador e Dificult.
- Seleção por pedido e manual; proteção de caminhos e hashes.
- Filtro de evidências aplicado também aos benchmarks.

## 0.3.1
- Carregamento automático; seleção por pacote, versão, nomes e pastas; mensagens para ambiguidades e ausências.

## 0.4
- Análise local de demandas por categorias, recursos e complexidade.
- Comparação por categoria com benchmarks verificados; três escopos.
- Sem IA semântica, sem pontuações inventadas, sem API.

## 0.5
- Planejador de projetos: divisão automática em etapas, dependências, fases com atividades paralelas, ordenação, modelo recomendado por etapa com justificativa e alternativas conforme disponibilidade e cota.
- Planejamento salvo em project.plan (mesmo banco, schema 1), com edição manual (editar, adicionar, excluir, reordenar, situação, modelo fixo, notas), simulação de indisponibilidade e replanejamento com registro das mudanças.
- Projetos e demandas registradas: botões Analisar e Planejar sem nova digitação.
- Rankings padronizados nas três abas: mesma ordem, numeração própria de cada aba, empates preservados, posição geral separada da posição no catálogo pessoal; modelos sem benchmark ao final e sem número.
- Recomendação automática por categorias identificadas, sem média entre benchmarks; seleção de categoria passou a ser opcional na análise detalhada.
- Classificação ampliada: desenvolvimento mobile, imagens, vídeo, integração com aplicativos e projetos de múltiplas etapas; plural simples reconhecido.
- Demandas ambíguas (por exemplo "Preciso melhorar meu projeto") geram perguntas de esclarecimento, sem recomendação; "projeto" deixou de classificar como planejamento.
- Correção: editar um projeto deixou de apagar campos adicionais; backups validam o plano; cache 0.5 com novos módulos; verificação de atualização do service worker a cada carregamento.
- Filtro Disponíveis agora preservado. Dados de catálogo, conhecimento e benchmarks inalterados.

## 0.5.1
- Layout fluido em largura total (sem limite de 1150 px), cartões em grade que se adaptam à tela; menu lateral fixo com ícones em SVG e grupos Trabalho, Modelos e Sistema; no celular a navegação vira barra inferior.
- Formulários recolhidos: só abrem em Nova demanda, Novo projeto, Novo modelo, Nova experiência ou Editar, com foco no primeiro campo e botão Cancelar. Nada aparece aberto ao entrar nas páginas.
- Início: painel com contadores, demandas e projetos recentes; Planejar como ação principal. O contador de modelos agora conta Disponível e Cota baixa, como o filtro Disponíveis agora.
- Projetos: filtro por situação com contagem, barra de progresso do planejamento, Planejar (ou Abrir planejamento), Analisar, Editar e Excluir; texto do contexto limitado a três linhas no cartão.
- Meus modelos: abas Modelos e Experiências; selo colorido de disponibilidade (com texto); sugestões de plataforma, assinatura e raciocínio a partir do que já foi cadastrado; recusa de modelo repetido na mesma plataforma.
- Catálogo geral: adicionar abre o cadastro em Meus modelos já com o nome, sem salvar antes da confirmação (substitui o prompt e a edição posterior); selo "Nos meus modelos"; evidência com significado ao passar o mouse e nos filtros; benchmarks em tabela; fontes recolhidas; texto "Base 0.2" removido.
- Planejador: etapas da mesma fase lado a lado (paralelismo visível), barra de progresso, justificativa resumida com detalhes recolhidos.
- Analisar: resultados em colunas, comparação por escopo como botões segmentados.
- Ferramentas: passos 1, 2 e 3; removido o cartão "Arquivo de continuidade, previsto para v0.8".
- Configurações: textos atualizados (o app já está publicado), colar backup recolhido, botões Verificar atualização e Recarregar página.
- Status como aviso flutuante que some sozinho (mensagens de erro e de nova versão permanecem até serem dispensadas).
- Service worker: instalação com cache:'reload', rede primeiro com revalidação e cache como reserva offline; cache orquestrador-0.5.1; aviso "Nova versão instalada" quando o app é atualizado. Corrige a versão antiga persistente observada na publicação da v0.5.
- Novo módulo js/views.js (marcação de Início, Projetos, Modelos e Configurações); js/app.js reescrito em formato legível, com a mesma lógica de dados e de backup.
- Regras de classificação, ranking, recomendação, planejamento, dados e esquema do IndexedDB inalterados.
