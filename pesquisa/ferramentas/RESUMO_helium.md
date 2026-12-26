# Resumo da Pesquisa: Ferramentas de Código com Agentes

**Consulta:** 26/12/2026 | **Fontes:** exclusivamente páginas, documentações e placares oficiais mais arXiv (coleta via trechos de busca, sem abertura integral do HTML ou gráficos interativos; blogs e agregadores descartados como fonte de fato).

## O que foi concluído

1. **11 ferramentas mapeadas** (`ferramentas_codigo_1.json` [5] e `ferramentas_codigo_2.json` [6]): Google Antigravity, Claude Code, OpenAI Codex, GitHub Copilot, Grok Build (ex-Cursor), Devin Desktop (ex-Windsurf), OpenCode, Cline (em integração com a Replit; encerrando planos pagos diretos em 15/01/2027), Kiro, Zed e JetBrains Air.
2. **Efeito da ferramenta sobre o resultado** (`ferramenta_muda_resultado.json`, 7 entradas): no SWE-bench Verified, `Claude 4.5 Opus medium` marcou 79,2% com `live-SWE-agent` vs. 74,4% com `mini-SWE-agent` (+4,80 p.p.), e `Claude 4 Sonnet` marcou 76,8% com `EPAM AI/Run Developer Agent` vs. 64,93% com `mini-SWE-agent v1.0.0` (+11,87 p.p., sem esforço/orçamento explícito). No SWE-bench Pro, `Auggie CLI` autorreportou 51,8% vs. 45,89% ± 3,60% na Scale AI. `Harness Comparisons` (Artificial Analysis) e `arXiv:2608.26218` (`Yuj`) documentam comparações controladas, sem notas nos trechos oficiais.
3. **Placares públicos por ferramenta** (`benchmarks_ferramentas.json`, 6 placares, 85 medições): Artificial Analysis Coding Agent Index v2.1 (18; empate em 60 entre `Claude Code / Opus 5.6` a $10,92 e 1,1 h e `Copilot Fusion` a $4,13 e 29,8 min), Android Bench 2.0 (18; Google), FrontierCode 2.0 (39 de 41 linhas; Cognition), Terminal-Bench 4.1 (6 com `%`) e 4.0 (4), e SWE-bench Verified (0 ferramentas da Tarefa 1 nas 68 primeiras linhas).
4. **Recomendação** (`recomendacao_modelagem.json`): cadastrar ferramenta/superfície junto com modelo, modo de seleção (incluindo roteadores automáticos), esforço de raciocínio, plano/cobrança, SO, acesso local/internet, agentes externos, status comercial e fonte — exibindo custo, latência, IC/`±`, `Flag rate` e alertas de conflito de interesse ou falta de medição.
5. **Lacunas** (`nao_encontrado.json`): 41 itens não encontrados e onde foram procurados.

## O que ficou de fora

* **Sem medição oficial nos placares consultados:** Cline, Kiro, Zed, JetBrains Air e Devin Desktop (apenas `Devin CLI` e `Devin Fusion CLI` foram medidos).
* **Recortes inacessíveis:** gráficos interativos `Harness Comparisons` (AA v2.1), 4 linhas sem `%` no Terminal-Bench 4.1, `Terminus 2` no TB 2.0, Tabela 3 de `arXiv:2608.26218`, linhas após a 68ª no SWE-bench Verified, `swe-rebench.com` e `%` de Cursor/Claude Code na Augment Code.
* **Fontes de terceiros:** preços não oficiais do Codex e notas restritas a blogs/agregadores.

## Arquivos incompletos ou pendentes de ajuste

* **`ferramentas_codigo_1.json`:** faltam `dataDaFonte` em 4/5 ferramentas; modelos/preços/internet do Codex; `supported-models` e Business/Enterprise do Copilot; divergência `docs/models` vs. `pricing?app=antigravity`; `Opus`/`Sonnet 5.6` no doc do Claude Code; faltam confirmações tardias (`Google AI Ultra` de `$99.99/mês`; Codex `Plus US$ 20`, `Pro US$ 100`, `Business US$ 20/usuário/mês` anual).
* **`ferramentas_codigo_2.json`:** faltam `dataDaFonte` em OpenCode e Zed; listas de modelos de Devin Desktop, Zed e JetBrains Air; `acessaInternet` em Devin Desktop, Kiro e JetBrains Air; pós-15/01/2027 do Cline; faltam confirmações tardias (`Anomaly`, `OpenCode Go` `$10`/`$40`/`$20`; Kiro `Pro Max $100`/`Power $200` e `network access`; planos `Personal`/`Pro`/`Business` do Zed).
* **`ferramenta_muda_resultado.json`:** 3 entradas com notas `null`; Android Bench 2.0 não isola a ferramenta; URL `tbench.ai` v2.0 inclui `?ref=implicator.ai`.
* **`benchmarks_ferramentas.json`:** sem `dataDaFonte` em AA v2.1 e Android Bench 2.0; divergência TB 4.1 na AA (`66` vs. `65` em `Antigravity CLI / Gemini 4 Neon xhigh`); rank 1 do TB 4.1 sem modelo.
* **`recomendacao_modelagem.json` (duplicado em `recomendacao_modelagem_2.json`):** ambas trazem versão pré-corte com **219 palavras no item 4** (limite: 200) e lacunas já fechadas em `nao_encontrado.json`.
