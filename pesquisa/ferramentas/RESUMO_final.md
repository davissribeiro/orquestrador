# Resumo Final da Pesquisa: Ferramentas de Código com Agentes

**Data da consulta:** 26/12/2026  
**Fontes aceitas:** exclusivamente páginas oficiais das ferramentas, documentação oficial, placares públicos oficiais e arXiv (blogs e agregadores de terceiros foram descartados como fonte de fato; coleta feita por trechos de busca, sem abertura integral de HTML/gráficos interativos).

## 1. Conclusão Principal

**Sim, o Orquestrador deve cadastrar a ferramenta ao lado do modelo.** Três motivos sustentam a decisão:

1. **Os placares atuais avaliam o par `modelo + agente/harness`:** benchmarks como AA Coding Agent Index v2.1, Android Bench 2.0, FrontierCode 2.0 e Terminal-Bench 4.0/4.1 não medem o modelo isolado.
2. **A ferramenta altera o resultado:** no SWE-bench Verified, `Claude 4.5 Opus medium` marcou `79,2%` com `live-SWE-agent` vs. `74,4%` com `mini-SWE-agent` (+4,80 p.p.), e `Claude 4 Sonnet` marcou `76,8%` com `EPAM AI/Run Developer Agent` vs. `64,93%` com `mini-SWE-agent v1.0.0` (+11,87 p.p., sem controle explícito de esforço/orçamento). No SWE-bench Pro, `Auggie CLI` autorreportou `51,8%` vs. `45,89% ± 3,60%` da Scale AI. A metodologia `Harness Comparisons` (Artificial Analysis) e o estudo pareado `arXiv:2608.26218` (`Yuj`) reforçam esse efeito.
3. **A ferramenta define elegibilidade, custo e ambiente:** ela determina os modelos acessíveis, o nível de esforço, a cobrança (assinatura, créditos, janela de 5h/semanal ou BYOK) e restrições práticas (ex.: plano Free do Claude não inclui `Claude Code`; `Cline` encerra cobrança direta em `15/01/2027`).

## 2. Pacote Final Entregue (versões válidas)

* **`ferramentas_codigo_1-v2.json` (5 ferramentas):** Google Antigravity (com `Google AI Ultra` a partir de `$99.99/mês` e `acessaInternet: "sim"`), Claude Code, OpenAI Codex (com `Plus US$ 20`, `Pro US$ 100`, `Business US$ 20/usuário/mês` anual e `acessaInternet: "sim"`), GitHub Copilot e Grok Build (ex-Cursor).
* **`ferramentas_codigo_2-v2.json` (6 ferramentas):** Devin Desktop (ex-Windsurf), OpenCode (empresa `Anomaly` e planos `OpenCode Go` `$10`, `Go Plus $40` e `Go Teams $20/membro/mês`), Cline (integração com a Replit até `15/01/2027`), Kiro (`Pro Max $100`, `Power $200` e `acessaInternet: "sim"`), Zed (planos `Personal`, `Pro $10` e `Business $30/assento/mês`) e JetBrains Air.
* **`ferramenta_muda_resultado-v2.json` (7 entradas):** evidências publicadas com método e URLs limpas (sem `?ref=implicator.ai` no Terminal-Bench 2.0).
* **`benchmarks_ferramentas.json` (6 placares, 85 medições):** Artificial Analysis Coding Agent Index v2.1 (18 entradas), Android Bench 2.0 (18), FrontierCode 2.0 (39 de 41 linhas), Terminal-Bench 4.1 (6 com `%`), Terminal-Bench 4.0 (4) e SWE-bench Verified (0 ferramentas da Tarefa 1 nas 68 primeiras linhas).
* **`recomendacao_modelagem-v2.json` (4 itens, todos ≤ 200 palavras):** recomendações de modelagem, campos mínimos, o que exibir vs. o que atrapalha e pendências pré-implementação, já apontando para os arquivos `-v2`.
* **`nao_encontrado.json` (41 itens):** inventário de tudo que não foi confirmado nas páginas oficiais, com os locais verificados.

*Nota:* pode descartar as versões anteriores sem `-v2` (`ferramentas_codigo_1.json`, `ferramentas_codigo_2.json`, `ferramenta_muda_resultado.json`, `recomendacao_modelagem.json`), a duplicata `recomendacao_modelagem_2.json` e `RESUMO_2.md`.

## 3. O que ficou de fora

* **Sem medição oficial nos placares consultados:** `Cline`, `Kiro`, `Zed`, `JetBrains Air` e `Devin Desktop` (para Devin, apenas `Devin CLI` e `Devin Fusion CLI` apareceram medidos — não herdar notas para o Desktop).
* **Recortes não acessados:** gráficos interativos de `Harness Comparisons` (AA v2.1), 4 linhas sem `%` e modelo do rank 1 (`71,2%`) no Terminal-Bench 4.1, `Terminus 2` no Terminal-Bench 2.0, Tabela 3 de `arXiv:2608.26218`, linhas abaixo da 68ª no SWE-bench Verified, `swe-rebench.com` e percentuais de Cursor/Claude Code no post da Augment Code.
* **Fontes de terceiros:** tarifas de API não oficiais do Codex e notas citadas apenas em blogs/agregadores.

## 4. Lacunas remanescentes antes de implementar

* **`ferramentas_codigo_1-v2.json`:** `dataDaFonte` vazia em 4/5 ferramentas (só Grok Build tem); modelos, escolha manual e faixas `Free`/`Go`/`Pro $200`/`$500`/API do Codex; `supported-models` truncado e preços `Business`/`Enterprise` do Copilot; preço de `Google AI Plus` e divergência `docs/models` vs. `pricing?app=antigravity` no Antigravity; `Opus`/`Sonnet 5.6` ausentes no doc do Claude Code.
* **`ferramentas_codigo_2-v2.json`:** `dataDaFonte` vazia em OpenCode e Zed; listas nominais de modelos de Devin Desktop, Zed (Zed-hosted) e JetBrains Air; `acessaInternet` pendente em Devin Desktop e JetBrains Air; razão social literal e modelos open-weight do Free no Kiro; cotas individuais por modelo no `OpenCode Go`; pós-`15/01/2027` do Cline.
* **`ferramenta_muda_resultado-v2.json`:** 3 entradas com notas `null` (`AA Harness Comparisons`, `Terminus 2` no TB 2.0 e `arXiv:2608.26218`); `Android Bench 2.0` não isola a ferramenta (o esforço também mudou).
* **`benchmarks_ferramentas.json`:** `dataDaFonte` vazia em AA v2.1 e Android Bench 2.0; divergência de 1 ponto no TB 4.1 de `Antigravity CLI / Gemini 4 Neon (xhigh)` na AA (`66` vs. `65`).
* **`recomendacao_modelagem-v2.json` e `nao_encontrado.json`:** completos conforme o escopo.