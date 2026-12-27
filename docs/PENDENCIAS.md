## Para a v0.9: auditoria do catálogo e dos benchmarks
- Conferir raciocínio, ferramentas e limitações por variante e plataforma. Na revisão do usuário, só Gemini Helium tinha dados nesses campos; os demais apareciam como A confirmar. Não presumir capacidades para preencher lacunas.
- Revisar a cobertura por variante. O usuário observou que a tabela tinha só alguns modelos e uma única métrica, Artificial Analysis Intelligence Index 5.1, apesar de cinco fontes listadas. Identificar o que cada fonte documenta, quais medições são comparáveis e o que não foi medido.

# Pendências
- Testar no Edge/Chrome e celular: CRUD, recarga, backup, instalação, offline.
- Revisão independente Opus e refinamento Sonnet quando disponíveis.
- Auditar fontes primárias e benchmarks do relatório Gemini antes de publicar valores.
- Definir motor de análise sem impor trabalho manual permanente.
- Verificar formato interno do kit Dificult e compatibilidade com plataformas na v0.8.
- Sincronização, autenticação e backend somente após necessidade concreta.

v0.2: testar importação Android sem filtro e por texto; auditar candidatos e benchmarks. Kits na v0.3. Testar upload do DOCX encapsulado no Copilot.

v0.3: testar no Brave PC/Android, seleção por pedido, ZIP, DOCX e arquivos binários. Guardar origem opcional e integração com etapas ficam para gerenciamento. Auditoria de benchmarks ainda pendente.

v0.4: pesquisa e dados usam proxies parciais; ampliar benchmarks específicos e evidência de plataformas/assinaturas. Filtros de ferramentas ainda dependem de confirmação manual. Testar navegador e revisar classificação com prompts reais.

v0.5: testar no Brave/Edge/Chrome do PC e no Brave Android (a validação automatizada usou Chromium headless em Linux): fluxo Projetos, Planejar, edição, replanejamento, backup, instalação PWA e offline. Revisar com prompts reais a classificação e as etapas geradas (heurística por palavras-chave; sem IA semântica). Coletar benchmarks específicos para mobile, imagem, vídeo e integração (hoje sem métrica ou com métrica indireta). Ampliar modelos de etapas por domínio. Exportar o planejamento como texto/Markdown e gerar prompts por etapa (v0.6). Itens em aberto das versões anteriores continuam: auditoria de fontes do relatório Gemini, revisão independente (Opus) e refinamento visual (Sonnet), formato do kit Dificult e filtros rígidos de ferramentas com dados estruturados. Observação: a fase de etapa marca paralelismo só entre etapas do mesmo nível de dependência.

v0.5.1, ressalvas funcionais registradas pelo usuário após publicar a v0.5 (nenhuma tratada na 0.5.1): (1) mostrar a cobertura por categoria, por exemplo "1 de 5 modelos com medição"; (2) só declarar recomendação principal com pelo menos 2 modelos medidos na categoria, senão usar a próxima categoria com cobertura ou informar evidência insuficiente; (3) trocar "sem benchmark" por "sem medição nesta categoria"; (4) aceitar correspondência de benchmark só por nome exato (hoje GPT-6.2 recebe a nota de GPT-6.2 Sol por família); (5) mostrar status de benchmark e posição em Meus modelos; (6) eliminar o texto duplicado entre nome e descrição do projeto na análise; (7) melhorar a classificação: "página" como frontend e domínios como xadrez, Stockfish e arquivos PGN; (8) cadastrar GPT-6.2 no catálogo geral e decidir sobre cotas gratuitas de outras IAs (sugestão: disponibilidade Desconhecida com o limite em Limitações). Testar a 0.5.1 no Brave PC e Android: barra inferior, formulários recolhidos, instalação da PWA e atualização do service worker.

## Após v0.6
Brave PC e Android: instalar ou atualizar, testar planilha, xadrez, pedido vago e limpeza com backup; exportar antes de limpar. Para v0.7 em diante, seguir CRONOGRAMA.md, que substitui prioridades antigas.

## Após v0.6.1
Confirmar o novo fluxo em Brave no PC e no Android. A sugestão segue heurística e corrigível; o ranking experimental não mudou.

## Após v0.6.3
Teste de aceite no Brave PC/Android. Depois, seguir para v0.7. Alterações na análise experimental foram limitadas à navegação e à retirada do atalho de criação fora do Início.

## Após v0.7
Testar no Brave do PC e Android e em GitHub Pages. Ajustar etapas sugeridas para casos reais não reconhecidos pelas regras locais. Não antecipar catálogo v0.8, evidências ou recomendação por etapa.

## Após v0.9
- Conferir no Brave a tela de Catálogo geral e a tabela de medições no celular.
- Capacidades, ferramentas e limitações de 27 variantes seguem sem fonte primária; preencher só com fonte registrada.
- SWE-bench e HELM estão documentados, mas sem medição das variantes do catálogo.
- Adicionar ao catálogo variantes que os placares já listam e o catálogo não tem, como Claude Opus 5.6.
- Antes da v1.0, migrar o ranking experimental para evidence.json e retirar a duplicação com ranking.json.

## Após v0.9.1
- Aguardando a pesquisa do prompt docs/PROMPT_PESQUISA_HELIUM.md: fichas das 28 variantes, modelos que faltam no catálogo, equivalências de nome, medições das 9 variantes sem nota, conferência do LiveBench 2.0 e benchmarks por tipo de tarefa.
- Incorporar o resultado a data/knowledge.json e data/evidence.json mantendo origem, versão e data. Atualizar tests/build_evidence.py.
- Decidir se HELM continua como fonte se não houver medições de variantes do catálogo.

## Após v0.9.2
- Fichas dos 30 modelos novos; ferramentas dos modelos Claude por matriz oficial; notas completas de Android Bench e AA-LCR; revisar a data do OCB.
- Decidir se o HELM sai das fontes (manutenção desde 01/06/2026).
- Revisão de texto segue sem benchmark público para as variantes do catálogo.
- Testar no Brave (PC e Android) o catálogo com 58 cartões e a tabela de 375 linhas.

## Após v0.9.3
- Apresentação: o cartão do catálogo com a ficha completa chega a mais de 2.000 px de altura (Claude Sonnet 5.5), e os preços saem como 'Entrada: 2.0' sem a moeda ao lado. Agrupar por seção e formatar os preços.
- A coluna 'Terminal-Bench 4.0' da Amazon está gravada com o id 'terminal-bench-2-1'; conferir o nome.
- Android Bench e AA-LCR: só 4 notas; o restante depende de outra leitura das páginas.
- 7 itens de ficha técnica ficam em `pesquisa/quarentena.json` por fonte secundária (Amazon Ergo, Kimi K3.1 Pro e GPT-6.2 Sol).

## Após v0.9.4
- Resolvido: altura dos cartões, preços sem moeda, id do Terminal-Bench, 0 variantes no Android Bench e GDP.pdf, 50 grupos de tipo de trabalho.
- Os cartões dos 30 modelos novos seguem sem ficha técnica; as notas do Android Bench e do AA-LCR são poucas.
- Testar no Brave (PC e Android) os grupos por empresa e o cartão em largura total.

## Após v0.10
- Testar no Brave (PC e Android): copiar o prompt (a área de transferência depende do navegador), escolher arquivos e baixar o kit.
- Ajuste fino de navegabilidade e visual, combinado com o usuário: cartões do catálogo e painel da etapa.
- Os 30 modelos novos do catálogo seguem sem ficha técnica; Android Bench e AA-LCR têm poucas notas.
- v1.0: o tipo de trabalho de cada etapa e a ligação com os benchmarks (`taskCategories` e `benchmarkIds` em `data/evidence.json`).

## v0.10.2: ajustes pedidos pelo usuário após testar a v0.10 (25/12/2026), ainda não feitos
Tela de execução e edição
- Executar e Editar etapa abrem em tela inteira (não no topo da página); só se volta às etapas ao Salvar ou Fechar.
- O seletor de situação fica acima dos botões.
- O prompt vem recolhido; um botão Editar prompt libera a edição manual (sem digitação livre por padrão).
- O campo Resultado vira o resumo final da etapa. O prompt inicial pede esse resumo como encerramento, e a etapa pode levar muitas mensagens. Botão Copiar pedido de fechamento.
- O prompt pede, no fechamento, uma seção com o nome exato, com extensão, dos arquivos FINAIS (não as versões intermediárias); o app preenche a lista de arquivos gerados a partir dela.
Cartões e fases
- Cada situação tem uma cor; os cartões usam a cor da situação.
- Visão inicial enxuta: fases lado a lado, com mini cartões (um abaixo do outro na mesma fase), só com nome e a cor da situação. Clicar abre a fase numa linha única abaixo, com o cartão completo (sem botão de visão simplificada).
- Subir e Descer viram Fase anterior e Fase seguinte; quando indisponível, o tooltip diz o motivo.
- O traço à esquerda da fase usa a cor da situação das suas etapas (ex.: uma concluída e outra em andamento: cor de em andamento).
Replanejamento e importação
- Hoje, substituir o plano apaga resultado, IA, arquivos e situação das etapas atuais. Corrigir: a etapa já preenchida permanece, com mensagem em vermelho, no mesmo modelo de mudança de dados do plano.
- Importar plano em .md: abre a tela de replanejamento com o plano importado como o replanejado, para comparar. O .md exportado precisa ser reimportável.
Kit
- Depois que a etapa sai de Pendente, o card em visão completa ganha um único botão de kit, depois do Executar. Abre um popup com a escolha de arquivos, o formato, a caixa de arquivos de outras etapas, e as listas dos arquivos de entrada e dos gerados.
- O formato padrão do kit é o DOCX encapsulado, não ZIP.
Observações do teste do usuário: os dois arquivos marcados como gerados estavam vazios (`{}` e um DOCX sem conteúdo); o popup do kit deve avisar de arquivo vazio. O resultado registrado apareceu sem quebras de linha; verificar se foi ao colar ou ao salvar.

## Após v0.10.2
- Resolvidos desta lista: execução e edição em tela inteira, situação acima dos botões, prompt recolhido e editável, resumo final com ARQUIVOS FINAIS, cores por situação, visão enxuta por fases, Fase anterior e Fase seguinte, replanejação sem perder etapas preenchidas, importar plano em Markdown, botão e janela do kit, DOCX encapsulado como padrão, aviso de arquivo vazio e atualização de kit.
- O resultado registrado sem quebras de linha, visto no teste do usuário, não se reproduz no aplicativo: o texto colado é salvo e reaberto com as quebras. Provavelmente o texto já vinha sem elas da cópia feita na tela da IA. O teste cobre isso.
- Testar no Brave (PC e Android): janelas `<dialog>`, escolha de arquivos, download do kit e cópia para a área de transferência.
- Ajuste fino de navegabilidade e visual, combinado com o usuário: catálogo e esta tela.
- v1.0: recomendação por etapa.

## Após v0.10.3
- Resolvidos: leitura da lista de arquivos finais em texto sem quebras, seletor de situação na execução, remoção do Salvar e marcar como concluída, Pendente amarelo, kit anexado e marcadores dos arquivos novos.
- Não verificado: o texto exato que cada IA devolve. O prompt pede um bloco de código, mas uma IA pode ignorar o formato. O leitor tolera isso e a tela avisa quando não acha a seção.
- Testar no Brave (PC e Android): janelas `<dialog>`, escolha de arquivos, cópia para a área de transferência e o texto colado de uma resposta real.
- Ajuste fino de navegabilidade e visual (catálogo e planejamento), combinado com o usuário.
- v1.0: recomendação por etapa.

## Após v1.0
- **Pedido do usuário, não feito:** cartões sempre com a mesma altura (Meus modelos, Catálogo e Projetos). O usuário fará com o agente de frontend, depois da 1.0.
- **Pedido do usuário, não feito:** banco de dados depois da 1.0 (veja CRONOGRAMA.md). Decisão necessária antes de começar.
- **Pergunta do usuário (Antigravity, Codex, Claude Code): resposta e pesquisa.** Cabe, mas como uma camada à parte: essas ferramentas executam modelos, e o mesmo modelo rende diferente conforme a ferramenta. Não inventei dados sobre elas. Prompt de pesquisa pronto em `Prompt-pesquisa-helium-v6-ferramentas-de-codigo.md`.
- **Análise do projeto como um todo:** o botão Análise nos cartões de projeto abre a análise experimental antiga, feita com ranking.json. Com a sugestão por etapa, ela pode virar a visualização Sugestões de IA do plano. Decidir se a análise experimental ainda faz sentido.
- **Modo de raciocínio do acesso:** o campo existe em Meus modelos e ainda não escolhe a célula de comparação.
- **Ferramentas do acesso:** texto livre, usado só como aviso. Um cadastro estruturado permitiria filtrar.
- **Cobertura de dados:** poucos benchmarks medem tipos como revisão de texto, documentos longos, imagem e vídeo. Nesses casos a resposta é sem evidência suficiente. A cobertura só melhora com mais medições no catalogo.
- **Aviso de versão nova:** corrigido para comparar versões, mas o gatilho exato que o usuário viu não foi reproduzido. Se voltar a aparecer fora de hora, mande o print.
- Testar no Brave (PC e Android): janelas `<dialog>`, escolha de arquivos, download do kit, cópia para a área de transferência e a sugestão com as suas IAs reais.

## Após v1.0.1
- **Unificar a Análise da demanda com a sugestão por etapa:** hoje são dois motores (ranking.json e evidence.json) e podem discordar.
- **Cota de verdade:** o app não conhece os limites da sua assinatura. Cadastrar um limite por acesso (mensagens por período, por exemplo) permitiria poupar cota de forma mais precisa que o preço por token.
- **Preço ausente:** Gemini Titanium, Gemini 3.8 Flash, gemini-decision-2, Muse Wonder Full e Amazon Ergo ficam sem preço no catálogo.
- **Margens e palavras de dificuldade** são heurísticas; vale revisá-las com o uso real.

## Após v1.1
- **Limpeza do motor antigo:** `ranking.js`, `data/ranking.json`, `recommend` do `analyzer.js` e `recommendStep`, `recommendPlan`, `replan` e `diffSnapshot` do `planner.js` não são usados por nenhuma tela. Os 30 testes de núcleo ainda os cobrem. Remover exige decidir o que fazer com esses testes e com a trava de hash dos dados.
- **Ferramenta e plano:** o plano de cada ferramenta (Free, Pro, Max) decide se a IA está incluída e quanto de cota há (por exemplo, o Free do Claude não inclui o Claude Code). Ainda não há campo de plano estruturado: o plano do acesso é texto livre. Estruturar permitiria avisar e filtrar.
- **Custo e cota por ferramenta:** a sugestão usa o preço de saída do modelo por token. Ferramentas cobram por assinatura, créditos ou janelas de 5 h; o AA Coding Agent Index e o Android Bench trazem custo por tarefa. Usar isso exige decidir como comparar custos de naturezas diferentes.
- **Campos da modelagem do Helium ainda não criados:** modo de seleção do modelo pela ferramenta (Auto, Copilot Fusion, Orchestrator), plano e se o gratuito inclui o agente, esforço por acesso (hoje texto livre) e suporte a agentes externos.
- **Modelos que os placares medem e o catálogo não tem:** GPT-6.1 Sol, GPT-6 Sol, Gemini 3.7 Flash, Claude Opus 5 e 4.8, SWE-2 (Devin) e outros. Entrariam como novos modelos, com ficha, numa pesquisa própria.
- **Lacunas da pesquisa** (41 itens, em `pesquisa/ferramentas/nao_encontrado.json`): faltam a data de várias páginas, a lista de modelos do Codex, do Devin Desktop, do Zed e do JetBrains Air, e as notas numéricas de 3 comparações. As 5 ferramentas sem medição (Cline, Kiro, Zed, JetBrains Air, Devin Desktop) aparecem sem nota, e isso não significa desempenho ruim.
- **Dados de ferramenta envelhecem rápido** (planos, nomes, fim de serviço do Cline em 15/01/2027): a ficha mostra a data de consulta; vale reconsultar.
- **Pedido do usuário, não feito:** cartões com a mesma altura (agente de frontend) e banco de dados.
- Testar no Brave (PC e Android) a nova seção e o campo Ferramenta.

## Após v1.2
- **Testar no Brave (PC e Android)** o fluxo do plano no resumo: colar um resumo real de cada IA que você usa e conferir se a seção PLANO DO PROJETO é lida. Se uma IA mudar o formato, mande o texto.
- **Planos antigos:** a etapa de escopo de planos criados antes da v1.2 não vem marcada para gerar o plano. Marque a caixa na tela Executar dela.
- **Da auditoria, não feitos nesta versão:** retenção das cópias automáticas (8 exclusões seguidas apagam a cópia da abertura); `isSecret` só por nome (não pega `.git/`, `.npmrc`, `local.properties`, chaves dentro de arquivos); versão nas URLs dos módulos ou troca do cache só com todos os arquivos da mesma versão (possível causa do aviso de versão fora de hora no GitHub Pages); limite por entrada antes de descompactar no JSZip; aviso quando a base de evidências passar de 60 dias.
- **Motor antigo:** continua a pendência da v1.1 (ranking.js, ranking.json e funções legadas do planner.js e do analyzer.js).
- **Cobertura dos benchmarks:** com o confronto direto, a mais forte aparece em mais etapas, e várias etapas ficam sem outra IA suficiente. Isso é falta de medições em que as suas IAs aparecem juntas, não defeito da regra.
- **Banco de dados:** opinião registrada na auditoria (começar por exportação automática para uma pasta sincronizada; Supabase quando precisar de PC e celular juntos). Decisão pendente.
- Pedido do usuário ainda não feito: ajuste fino de visual com o agente de frontend.

## Após v1.2.2
Ideias da auditoria para as próximas versões, em ordem de retorno:
- **Registrar a experiência no fechamento da etapa.** Ao marcar uma etapa como concluída, perguntar "a IA entregou? sim, parcial, não" e gravar em Experiências. Hoje o critério de experiência quase não tem dados porque registrar é um passo à parte.
- **Cota esgotada até uma data.** Ao marcar Cota esgotada, informar quando volta; o acesso volta a Disponível sozinho e o botão de aplicar em lote deixa de trocar à toa.
- **Modelos que os placares medem e o catálogo não tem** (GPT-6.1 Sol e outros): se a sua IA é uma delas, o app só a sugere pelo plano ou no desempate. Vale uma pesquisa própria.
- **Itens de segurança de dados da auditoria** continuam (cópias automáticas, isSecret, versão no service worker).

## Após v1.3
- **Teste real do fluxo novo** com o Budgex: escopo, aplicar o plano, fazer uma ou duas etapas e usar Reavaliação do plano. Conferir se a IA devolve só as etapas que faltam e se os títulos repetidos casam.
- **Dependência de etapa em andamento na reavaliação.** O plano devolvido só referencia etapas por número da própria lista; uma etapa nova não consegue depender de uma etapa em andamento fora dela. Hoje ela começa depois da reavaliação.
- **Importar plano (.md)** ainda usa as duas colunas e a regra antiga de mesclagem. Decidir se continua necessário agora que o plano vem do resumo.
- As ideias da auditoria de 1.2.2 continuam (experiência no fechamento, cota esgotada até uma data, modelos fora do catálogo).
