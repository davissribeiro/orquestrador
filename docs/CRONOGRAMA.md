# Cronograma do Orquestrador

Base: v0.5.1. Mantém PWA local, navegação, backups e dados existentes. A v0.6 está empacotada e validada em Chromium local; aguarda teste em Brave no PC e no Android.

| Versão | Escopo | Critério de aceite |
|---|---|---|
| v0.6 | Entrada e cadastro: demanda pontual, projeto ou pedido vago; classificação corrigível; conversão com texto original, título, objetivo e entrega; Limpar cadastros em Configurações. | Aceitar demanda de planilha, projeto de xadrez PGN e pedido vago; salvar e reabrir sem perder informações; limpar e restaurar backup. |
| v0.7 | Planejamento sem ranking: objetivo, entradas, entrega verificável e dependências por etapa; editar e reordenar; replanejar sem sobrescrever ajustes sem confirmação. | No xadrez, separar leitura do PGN, análise com Stockfish e exibição; impedir dependência circular e preservar edições ao reabrir. |
| v0.8 | Catálogo geral separado de Meus modelos; identificar variante, plataforma, plano, modo, ferramentas e disponibilidade de cada acesso. | Registrar a mesma variante em acessos diferentes; preservar cadastros anteriores sem inventar variante para modo Automático. |
| v0.9 | Base de evidências: capacidades documentadas, benchmarks e experiências em registros distintos; medir por tarefa, variante, fonte, data e condições. | Não transferir notas entre variantes; identificar medições não comparáveis e distinguir ausência de medição de nota baixa. |
| v0.10 | Ferramentas: escolher IA manualmente, gerar prompt por etapa, selecionar entradas e gerar kit de transição ZIP/DOCX. | Usar a saída de uma etapa na próxima sem redigitar contexto nem levar arquivos de outras etapas. |
| v1.0 | Recomendação por etapa: filtrar requisitos e acesso, comparar evidências aplicáveis, justificar escolha, oferecer alternativas ou abster-se. | Validar o percurso da ideia ao prompt; não confundir única opção elegível com melhor IA; não ranquear quando só uma IA foi medida. |

Antes de promover cada versão: testar no Brave PC e Android, validar dados da versão anterior e exportação/importação de backup. A recomendação existente é experimental até a v1.0. Execução automática via API fica fora deste roteiro.

Patch v0.6.1: ajusta a navegação de Demandas, a volta para trocar o tipo e a heurística de revisão. Não substitui a v0.7.

Patch v0.6.2: restaura Projetos recentes no Início.

Patch v0.6.3: finaliza os ajustes de entrada e cadastro solicitados para v0.6. Próxima: v0.7, divisão em etapas.

A v0.6 foi aceita após v0.6.3. A v0.7 foi implementada e aguarda aceite no Brave. O próximo bloco é a v0.8.

v0.9 entregue: base de evidências, auditoria das cinco fontes e comparação com bloqueio de incomparáveis. Próxima: v0.10.

v0.10 entregue: prompt por etapa, escolha manual da IA, resultado por etapa, kit de transição e exportação do plano. Próxima: v1.0, recomendação por etapa com tipo de trabalho, benchmarks, acessos e ferramentas.

**v1.0 entregue** (26/12/2026): recomendação por etapa e as notas do usuário listadas no CHANGELOG.
Próximas, sem data:
- **Ajuste fino de navegabilidade e visual**, com o agente de frontend: cartões com a mesma altura em Meus modelos, Catálogo e Projetos; planejamento; catálogo.
- **Ferramentas de código com agentes** (Antigravity, Codex, Claude Code e semelhantes): depende da pesquisa em Prompt-pesquisa-helium-v6-ferramentas-de-codigo.md. Hoje o app só avisa que a nota de programação depende do agente.
- **Banco de dados**, depois da 1.0, como o usuário pediu: guardar os dados dos projetos e, de documentos, só os kits. Precisa de decisão antes: onde guardar (hoje tudo fica no navegador, sem servidor), quem acessa, login e backup. O app hoje funciona sem servidor, sem API e sem custo.

**v1.0.1 entregue** (26/12/2026): ajustes da sugestão (potência × necessidade × cota) e das notas do usuário. Próximos: resultado da pesquisa de ferramentas de código, banco de dados e ajuste fino de visual.

**v1.1 entregue** (26/12/2026): ferramentas de código (pesquisa do Helium) e análise da demanda na base nova. Próximos: banco de dados (decisão necessária antes) e ajuste fino de visual.

**v1.2 entregue** (26/12/2026): correções da auditoria na sugestão (confronto direto, uma célula por benchmark, tipo só pela própria etapa, ordem por vitórias), plano específico no fechamento da etapa de escopo, cota ordinal, onde roda, âncora, experiência e opinião da IA planejadora. Próximos: teste no Brave com resumos reais, itens de segurança de dados da auditoria, banco de dados e ajuste fino de visual.

**v1.2.1 entregue** (26/12/2026): continuidade só enquanto a etapa anterior não tem resumo final.

**v1.2.2 entregue** (26/12/2026): toda etapa recebe uma IA (líder por confronto direto e desempate explicado), aplicação em lote e aviso de IA fora do catálogo.

**v1.3 entregue** (26/12/2026): primeiro plano só com a etapa de escopo, Reavaliação do plano no ponto atual, plano do resumo em uma coluna preservando o que foi feito, pedido de fechamento editável, confirmação de Não iniciado e situação automática.
