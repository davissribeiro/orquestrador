# Auditoria das fontes (2026-12-23)

Páginas públicas consultadas para descrever o que cada fonte documenta. Os valores de medição vêm dos arquivos de dados originais (ranking.json e knowledge.json) e da tabela do LiveBench 2.0 de 16/12/2026; nada foi estimado.

- Artificial Analysis: https://artificialanalysis.ai/evaluations/artificial-analysis-intelligence-index?view=methodology e https://artificialanalysis.ai/methodology/intelligence-benchmarking. Índice v5.1 com nove avaliações; não comparável com a v5.0.2.
- Arena: https://arena.ai/leaderboard e https://arena.ai/leaderboard/code/webdev. Ratings estilo Elo por placar, com esforço de raciocínio por linha.
- LiveBench: https://livebench.ai/ e https://github.com/LiveBench/LiveBench. A versão 2.0 mede agentes em sandbox; a versão 1 está congelada.
- SWE-bench: https://www.swebench.com/. Variantes Full, Lite, Verified, Multilingual, Multimodal e Bash Only. As páginas consultadas não traziam linhas para variantes exatas do catálogo; agregadores de terceiros mostram sobretudo notas informadas pelos provedores e não foram usados.
- HELM: https://crfm.stanford.edu/helm/ e https://crfm-helm.readthedocs.io/en/latest/. Projeto em modo de manutenção desde 1º/06/2026; as páginas consultadas não listavam variantes do catálogo.

## Regras de leitura
- A variante é comparada pelo nome exato, ignorando caixa, acentos, espaços e hífens. Uma nota nunca passa de uma variante para outra.
- Ausência de medição não é nota baixa.
- Esforço de raciocínio diferente, ou versão diferente do benchmark, bloqueia a comparação direta.
- Linhas do LiveBench cujo nome na fonte difere do catalogo (Muse Wonder 1.0, Mistral 5 Flash (Preview), Ergo 1.0) ficaram de fora.

## Lacunas conhecidas
- Capacidades, ferramentas e limitações de 27 das 28 variantes continuam sem fonte primária. A tela mostra isso explicitamente.
- Os placares consultados incluem modelos que ainda não estão no catálogo, como Claude Opus 5.6, Claude Sonnet 5.6 e Kimi K3.2 Flash.
