## Atualização 0.8.1
Use o ZIP de atualização sobre a v0.8. Em Meus modelos, Escolher no Catálogo geral fica à esquerda de Novo acesso. A partir do segundo acesso à mesma variante, indique um apelido diferente.

## Atualização 0.8
Use o ZIP de atualização sobre a v0.7.2. Em Meus modelos, clique em Novo acesso ou comece pelo Catálogo geral. Cada acesso tem seus próprios campos e pode ter um apelido. Instalações novas começam sem acessos pessoais.

## Atualização 0.7.2
Use o ZIP de atualização sobre a v0.7.1. Clique em uma fase do comparador para ver suas etapas ou use Expandir tudo na coluna desejada. Recolher não descarta edições.

## Atualização 0.7.1
A partir da v0.7, envie somente o ZIP de atualização, mantendo as pastas. No planejamento, use Visão completa para um cartão ou Visão completa em todos. Em Propor replanejamento, edite a proposta e confira as diferenças antes de confirmar.

# Orquestrador v0.1
Aplicação local-first, sem API ou servidor. Para publicar: crie o repositório orquestrador no GitHub; para GitHub Free, use repositório público. Extraia este ZIP e envie seu conteúdo à raiz da branch main. Em Settings > Pages selecione Deploy from a branch, main, / (root), Save. Abra https://davissribeiro.github.io/orquestrador/ após a publicação. Não envie backups pessoais ao repositório.
Teste local: `python -m http.server 8000` na raiz e abra localhost:8000. Não abra index.html diretamente, pois módulos e PWA exigem servidor HTTP/HTTPS.
Dados são locais e separados por origem/navegador; exporte backup antes de trocar de dispositivo ou limpar dados. A importação substitui o estado após confirmação. O catálogo inicial reflete a disponibilidade relatada em 20/12/2026, ajustável pelo usuário.

## Atualização 0.2
Envie o conteúdo do ZIP de alterações à raiz do mesmo repositório, mantendo pastas. Feche e reabra a PWA após publicação. Não limpe dados do navegador. Catálogo geral não é ranking. Para recuperação, use ZIP completo ou DOCX encapsulado sem salvar no Word.

## 0.3
Ferramentas: carregue ZIP, kit ou arquivos avulsos/pasta; selecione pelo pedido ou manualmente; gere DOCX ou ZIP. Não salve kit encapsulado no Word. Não envie segredos. Atualize pelo ZIP de alterações.

## 0.4
Atualize com ZIP de alterações. Na página inicial, analisar sem salvar ou analisar demanda já registrada. Escolha categoria e escopo. Comparações são referências de benchmarks, não garantia no chat. Não limpe dados locais.

## 0.5
Atualize com o ZIP de alterações, mantendo as pastas, e feche e reabra a PWA (o app agora solicita a verificação de atualização a cada carregamento). Não limpe dados locais: os dados da v0.4 são preservados e o banco continua no schema 1.
Projetos: use Analisar ou Planejar diretamente no cartão do projeto; demandas registradas também têm Planejar. O planejamento (etapas, dependências, fases em paralelo, modelo recomendado, justificativa e alternativas) fica salvo dentro do projeto e pode ser editado, reordenado, estendido e replanejado quando a disponibilidade dos modelos mudar. Demandas vagas geram perguntas em vez de recomendação. Tudo é calculado localmente, sem API.
Testes: `node tests/core.test.mjs` (núcleo) e `python tests/browser.test.py` (navegador; ver tests/VALIDACAO.md). Os testes não fazem parte do que o navegador carrega.

## 0.5.1
Versão de interface e navegação, sobre a v0.5, sem alterar regras de classificação, ranking ou planejamento, nem os dados (catalog.json, knowledge.json e ranking.json idênticos). Atualize com o ZIP de alterações, mantendo as pastas. O primeiro carregamento depois de publicar pode ainda mostrar a versão anterior; recarregue a página uma ou duas vezes (ou use Configurações, Verificar atualização). A partir da 0.5.1 o service worker busca a rede primeiro, então publicações seguintes aparecem no carregamento seguinte com internet.
Principais mudanças: largura total da tela; menu lateral com ícones (barra inferior no celular); formulários só aparecem ao clicar em Nova demanda, Novo projeto, Novo modelo ou Nova experiência; cartões em grade; filtros e progresso nos projetos; Meus modelos com abas Modelos e Experiências; Catálogo geral com tabela de benchmarks e adição em um passo; aviso de status em toast.

## 0.6-dev.1 (prévia para teste)
A prévia adiciona Configurações > Limpar cadastros. Feche outras abas do app e exporte um JSON antes da limpeza se quiser recuperar os dados. O botão exige confirmação e apaga demandas, projetos e planos, modelos pessoais e experiências, mantendo o tema e os dados do catálogo e benchmarks. Não limpa dados de outros aplicativos. Para testar sem afetar o perfil principal, extraia o kit e sirva a pasta em outra origem, por exemplo `python -m http.server 8765 --bind 127.0.0.1`, e abra `http://127.0.0.1:8765`.
Os demais itens da v0.6 e as versões seguintes estão em `docs/CRONOGRAMA.md`.

## 0.6
Em Início, escolha Novo pedido. A sugestão é local e pode ser corrigida em Tipo de pedido. Ao converter uma demanda, ela só sai da lista depois que o projeto for salvo. Em Configurações, exporte JSON antes da limpeza se quiser reverter. Esta versão não refaz planejador nem ranking. Para atualizar sobre v0.5.1 use o ZIP de alterações. Se o repositório ainda estiver na v0.5, use o ZIP completo. Não apague o banco do navegador.

## 0.6.1
Use o ZIP de alterações se estiver na v0.6. O Início tem um único botão Novo pedido; a aba Demandas lista os mesmos registros. A sugestão roda ao clicar em Sugerir tipo ou em Continuar com Usar sugestão. Voltar e mudar tipo preserva o pedido e a ficha neste fluxo.

## 0.6.2
Use o ZIP de alterações sobre v0.6.1. Projetos recentes volta ao Início, com Ver todos e Abrir planejamento.

## 0.6.3
Use o ZIP de alterações sobre v0.6.2. No Início, Novo pedido abre só o campo de descrição. No primeiro Continuar aparece a sugestão; no segundo confirme para salvar em Demandas ou abrir a ficha em Projetos. Pedidos pendentes podem ser gravados com Usar sugestão. Voltar preserva o texto; sair de um cadastro com dados não salvos exige confirmação.

## 0.7
Em Projetos, clique em Planejar para gerar a primeira divisão local; Abrir planejamento mantém o plano salvo. Use Editar etapa para ajustar objetivo, entradas, entrega e dependências e use Subir/Descer para ordenar etapas da mesma fase. Para mudar de fase, altere dependências. Propor replanejamento só exibe uma prévia; Substituir plano exige confirmação e não transfere progresso nem anotações. Se quiser manter ambos, exporte um backup em Configurações antes. Sobre v0.6.3, atualize com o ZIP de alterações.

## 0.9
Use o ZIP de atualização sobre a v0.8.1. Em Catálogo geral há Fontes auditadas, Medições registradas e Comparar duas variantes. Sem medição não é nota baixa. A experiência de uso continua em Meus modelos e não se mistura às medições. Para regenerar o arquivo de evidências, execute python tests/build_evidence.py a partir da raiz.

## 0.9.1
Use o ZIP de atualização sobre a v0.9. Em Catálogo geral, use Ver detalhes em um cartão ou Expandir todos. O filtro Dados do modelo separa Fonte primária de Não verificado. As três seções de baixo abrem ao clicar no título. O prompt para pesquisar as lacunas está em docs/PROMPT_PESQUISA_HELIUM.md.

## 0.9.2
Use o ZIP de atualização sobre a v0.9.1. Em Catálogo geral, Ver detalhes mostra a ficha e onde o modelo está disponível. A seção Benchmarks por tipo de trabalho mostra quais benchmarks medem cada tipo de tarefa. Os JSON da pesquisa estão em pesquisa/ e o relatório em docs/PESQUISA_2026-12-24.md.

## 0.9.3
Use o ZIP de atualização sobre a v0.9.2. As fichas do catálogo ficam completas, e Ver detalhes mostra O que ainda não foi confirmado. Para refazer os dados, rode `python tests/build_evidence_092.py` a partir da raiz sobre a base da v0.9.2; o script não roda duas vezes sobre a mesma base. Os testes do limpador estão em `tests/fichas.test.py`.

## 0.9.4
Use o ZIP de atualização sobre a v0.9.3. O Catálogo geral está agrupado por empresa; clique no nome da empresa para recolher o grupo.

## 0.10
Use o ZIP de atualização sobre a v0.9.4. Em Projetos, abra o planejamento e clique em Executar na etapa. Escolha a IA, copie o prompt, cole na IA e traga o resultado de volta no mesmo painel. Para levar a etapa a outra IA, escolha os arquivos no seu computador e clique em Montar kit. O aplicativo não executa a etapa nem envia nada a servidores.

## 0.10.1
Use o ZIP de atualização sobre a v0.10. **Depois de publicar, feche TODAS as janelas e abas do aplicativo (inclusive o app instalado) e abra uma só vez.** Uma janela aberta com a versão anterior ainda grava sem a proteção. Antes de atualizar, use Exportar JSON em Configurações na janela que tem os dados mais novos.

## 0.10.2
Use o ZIP de atualização sobre a v0.10.1. **Feche todas as janelas e abas do aplicativo antes de abrir a nova versão.** Fluxo de uma etapa: abra a fase, Executar, escolha a IA, Copiar prompt, converse com a IA; quando terminar, envie FECHAR ETAPA (ou use Copiar pedido de fechamento), cole o resumo final no campo e Salvar. Para levar a etapa a outra IA, use Kit; nas etapas seguintes envie o kit anterior e só os arquivos novos.

## 0.10.3
Use o ZIP de atualização sobre a v0.10.2. Feche todas as janelas e abas do aplicativo antes de abrir a nova versão. Etapas já fechadas com a lista de arquivos vazia: abra a etapa, cole o resumo de novo e use Preencher a partir do resumo.

## 1.0
Use o ZIP de atualização sobre a v0.10.3. Feche todas as janelas e abas do aplicativo antes de abrir a nova versão. Para ver a sugestão de IA: cadastre suas IAs em Meus modelos (com a variante exata do catálogo), abra o planejamento, abra uma fase e use Sugestão de IA no cartão da etapa. A sugestão só usa as IAs que você cadastrou.

## 1.0.1
Use o ZIP de atualização sobre a v1.0. Feche todas as janelas e abas do aplicativo antes de abrir a nova versão.

## 1.1
Use o ZIP de atualização sobre a v1.0.1. Feche todas as janelas e abas do aplicativo antes de abrir a nova versão. Para a sugestão usar os placares de agentes de código, edite cada acesso em Meus modelos e escolha a Ferramenta de código com que você usa aquela IA.

## 1.2
Use o ZIP de atualização sobre a v1.1. Feche todas as janelas e abas do aplicativo antes de abrir a nova versão. Para ter um plano específico do projeto: abra o planejamento, Executar na etapa de escopo, use a sua IA mais forte e, ao fechar a etapa, cole o resumo e salve. O aplicativo abre a comparação; confira e use Substituir plano. Em planos criados antes da v1.2, marque na tela Executar a caixa "Pedir o plano do projeto no fechamento desta etapa". Em Meus modelos, informe a Cota de cada acesso (Folgada, Normal ou Escassa) e o Modo de raciocínio que você usa.

## 1.2.1
Use o ZIP de atualização sobre a v1.2. Feche todas as janelas e abas do aplicativo antes de abrir a nova versão.

## 1.2.2
Use o ZIP de atualização sobre a v1.2.1. Feche todas as janelas e abas do aplicativo antes de abrir a nova versão. Em Sugestões de IA do plano, use "Usar as sugestões em N etapa(s)" para preencher as etapas de uma vez.

## 1.3
Use o ZIP de atualização sobre a v1.2.2. Feche todas as janelas e abas do aplicativo antes de abrir a nova versão. Projetos que já têm plano continuam com ele. Para refazer as etapas de um projeto, use Reavaliação do plano.
