# Testes manuais
1. Criar demanda, recarregar e converter em projeto; editar estado e excluir.
2. Cadastrar modelo, editar ferramenta e limite, alterar disponibilidade e recarregar.
3. Registrar experiência, excluir modelo e conferir que a experiência mantém snapshot.
4. Alternar tema; recarregar; testar em tela estreita.
5. Exportar backup, alterar registro, importar e confirmar restauração; rejeitar JSON inválido.
6. Em HTTPS, instalar PWA; após primeiro carregamento completo, testar recarga offline.
7. Inserir texto com tags HTML e verificar que é mostrado literalmente.
8. Verificar que ferramentas futuras estão marcadas como planejamento.

v0.2: conferir dados antigos; buscar Helium, filtrar evidências, adicionar modelo ao catálogo pessoal; importar backup por arquivo e texto no Android; verificar versão após fechar e reabrir PWA.

v0.3: carregar ZIP completo, selecionar por texto, gerar DOCX, reimportar e gerar ZIP; comparar bytes. Testar kit Dificult, binário em modo textual, caminhos duplicados, filtro de evidência e dados antigos.

v0.3.1: selecionar ZIP com nome de download alterado e pedir orquestrador_v0.1.zip; esperar 21 arquivos. Pedir index.html, js/app.js e js/storage.js; esperar 3. Pedir pasta docs; esperar 6. Testar pacote de versão diferente e lista vazia.

v0.4: analisar HTML/CSS, pesquisa, Excel, projeto complexo e texto sem sinais; mudar categoria e escopo; alterar cota e verificar Disponíveis agora; testar demanda salva; conferir fontes e dados antigos.

v0.5: (1) Em Projetos, conferir Analisar e Planejar em cada cartão; Analisar abre a análise com o texto do projeto sem digitar. (2) Analisar a demanda das figurinhas de WhatsApp: esperar mobile, imagens, vídeo, integração e múltiplas etapas; recomendação automática sem escolher categoria; categoria individual dentro de Análise detalhada. (3) Analisar "Preciso melhorar meu projeto": esperar perguntas, sem recomendação; complementar e reanalisar. (4) Na categoria geral, conferir nas três abas: empate em 4º (Opus, Carbon, Helium), Opus antes de Helium, numeração própria da aba, posição geral e posição no catálogo. (5) Planejar o projeto: conferir fases, dependências, paralelismo, modelo, justificativa e alternativas; recarregar e conferir que o plano persiste. (6) Editar etapa, adicionar, excluir, reordenar, mudar situação e escolher modelo; tentar criar dependência circular e esperar recusa. (7) Marcar um modelo como Cota esgotada em Meus modelos, abrir o planejamento, ver o aviso e aplicar Replanejar; usar Simular indisponibilidade. (8) Editar o projeto e conferir que o planejamento permanece. (9) Exportar backup, importar por texto e conferir planos; importar backup antigo sem plano. (10) Instalar a PWA, atualizar a partir da v0.4 (fechar e reabrir), testar offline e tela estreita no celular. (11) Ferramentas: carregar o kit v0.5 e gerar ZIP e DOCX encapsulado.

v0.5.1: (1) Entrar em Início, Projetos, Meus modelos (Modelos e Experiências) e Catálogo geral: nenhum formulário deve aparecer aberto. (2) Clicar em Nova demanda, Novo projeto, Novo modelo e Nova experiência: o formulário abre com foco no primeiro campo; Cancelar fecha. (3) Redimensionar a janela e conferir que o conteúdo usa toda a largura e que os cartões mudam de colunas; no celular, conferir a barra inferior e a ausência de rolagem horizontal. (4) Projetos: filtros por situação, barra de progresso, Planejar e Abrir planejamento. (5) Catálogo geral: pesquisar, filtrar por evidência, Adicionar aos meus modelos abre o cadastro com o nome preenchido sem salvar; repetir o mesmo modelo na mesma plataforma é recusado. (6) Planejamento: etapas da mesma fase lado a lado e justificativa recolhida. (7) Configurações: Verificar atualização, Recarregar página, colar backup recolhido. (8) Tema escuro em todas as páginas. (9) Publicar e conferir que a nova versão aparece em até dois recarregamentos.

## v0.6
Execute intake.test.py e reset.test.py com a URL servida localmente; upgrade.test.py recebe a pasta original v0.5.1 e a pasta atual. O browser.test.py legado é da v0.5.1. Use CHROMIUM_PATH para apontar para o executável Chromium se necessário.

## v0.6.1
Além dos testes da v0.6, intake.test.py cobre os três exemplos dos prints e o retorno à escolha de tipo. upgrade.test.py recebe a pasta da v0.6 como base.

## v0.6.2
intake.test.py verifica os cartões de projetos recentes e seus atalhos no Início. upgrade.test.py usa a v0.6.1 como base.

## v0.6.3
intake.test.py verifica as duas etapas e as confirmações de descarte. upgrade.test.py usa a v0.6.2 como base.

## v0.7
Execute node tests/workplan.test.mjs além de node tests/core.test.mjs. Para Playwright, sirva a pasta e rode python tests/planner.test.py URL. Intake e reset validam regressões; upgrade.test.py usa as raízes da v0.6.3 e v0.7.

## v0.9
Execute node tests/evidence.test.mjs e python tests/evidence-ui.test.py URL. build_evidence.py recria data/evidence.json.

## v0.9.1
evidence-ui.test.py cobre o catálogo compacto e o filtro. upgrade.test.py usa a v0.9 como base.

## v0.9.2
build_evidence_092.py aplica a pesquisa sobre a base da v0.9.1. Os testes de evidências e de interface passam a esperar os novos totais.

## v0.9.3
`python tests/fichas.test.py` não precisa de navegador. `tests/build_evidence_092.py` agora lê `tests/fichas_lib.py`.

## v0.9.4
`evidence-ui.test.py` cobre o agrupamento por empresa, a ordem e a largura do cartão expandido.

## v0.10
`node tests/prompts.test.mjs` e `python tests/run.test.py URL`.

## v0.10.1
`python tests/safety.test.py URL` (usa duas páginas no mesmo perfil).

## v0.10.2
`node tests/phases.test.mjs`, `node tests/plan-md.test.mjs`, `node tests/kit-update.test.mjs`. Rode os testes de navegador em grupos de até três ao mesmo tempo: oito navegadores juntos fazem o ambiente estourar o tempo.

## v1.0
`node tests/recommend.test.mjs`, `node tests/file-match.test.mjs` e `python tests/rec.test.py URL`.

## v1.0.1
`node tests/fit.test.mjs`, `python tests/fit-ui.test.py URL`. `python tests/build_costs.py` recria o campo `outputPriceUsd`.

## v1.1
`node tests/tools.test.mjs`, `python tests/tools-ui.test.py URL`. `python tests/build_tools.py` aplica a pesquisa de ferramentas (uma vez) e gera `js/tools-list.js`.

## v1.2
`node tests/v12.test.mjs` e `python tests/plan-summary.test.py URL`. Os testes de navegador aceitam `CHROMIUM_PATH`. Rode-os em grupos de até três.

## v1.3
Execute `node tests/v13.test.mjs` além dos demais. `tests/legacy_plan.py` não é um teste: semeia um plano de várias etapas para os testes de interface antigos. `upgrade.test.py` usa a v1.2.2 como base.
