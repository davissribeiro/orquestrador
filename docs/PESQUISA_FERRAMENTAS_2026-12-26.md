# Pesquisa de ferramentas de código com agentes (26/12/2026), incorporada na v1.1

Fonte: arquivos do Gemini Helium em `pesquisa/ferramentas/`. O script `tests/build_tools.py` aplica tudo sobre a base da v1.0.1 (não roda duas vezes sobre a mesma base). As páginas foram lidas por trechos de busca, sem abertura integral, e isso vale para todos os dados abaixo.

## O que entrou
- **11 fichas de ferramentas** (Google Antigravity, Claude Code, OpenAI Codex, GitHub Copilot, Grok Build, Devin Desktop, OpenCode, Cline, Kiro, Zed e JetBrains Air), vindas dos arquivos `-v2`. Mais duas superfícies sem ficha própria, porque os placares as medem à parte: Google Antigravity SDK e Devin CLI. Notas de uma superfície nunca valem para outra.
- **61 notas de pares modelo + ferramenta**, só de modelos que existem no catálogo: AA Coding Agent Index v2.1 (14), Android Bench 2.0 (16), FrontierCode 2.0 (24), Terminal-Bench 4.1 (5) e 4.0 (2).
- **As 3 notas antigas do Android Bench** (GPT-6.1 Terra, GPT-6.2 Sol e GPT-6 Luna) passam a ter a ferramenta: eram do Codex.
- **7 comparações "a ferramenta muda o resultado?"**, com marcação de quais isolam a ferramenta (só 1 isola), quais têm nota autorrelatada e quais não têm nota publicada.
- **Lacunas por ferramenta** (`nao_encontrado.json`), mostradas em "O que ainda não foi confirmado".

## O que ficou de fora (e por quê)
- `pesquisa/ferramentas/quarentena_ferramentas.json`: 24 linhas de placar. 19 são de modelos que não estão no catálogo (GPT-6.1 Sol, Gemini 3.7 Flash, SWE-2, MAI Code 2.1, Claude Opus 5 e outros); 3 são roteadores ou vários modelos (Copilot Fusion, Opus 5.5 + GPT-6 Luna); 1 é Devin Fusion CLI; 1 não informa o modelo (GitHub Copilot, 71,2% no Terminal-Bench 4.1).
- **Versões antigas** (`ferramentas_codigo_1.json`, `_2.json`, `ferramenta_muda_resultado.json`, `recomendacao_modelagem.json` e a duplicata `_2`): o próprio Helium disse para descartar. Foram usados só os `-v2`.
- **Preços e planos das ferramentas** aparecem na ficha, mas **não entram no cálculo de custo**: a sugestão continua usando o preço de saída por milhão de tokens do modelo, porque o app não conhece o limite da sua assinatura.
- **Campos propostos na modelagem** que ainda não existem em Meus modelos: modo de seleção do modelo pela ferramenta (Auto, Fusion), plano e se o plano gratuito inclui o agente, esforço por acesso (hoje é o texto livre "Modo de raciocínio"), suporte a agentes externos. Ficam como pendência.

## Cuidados que a pesquisa pede
- Notas de benchmarks diferentes nunca se misturam. O índice composto da Artificial Analysis inclui o FrontierCode-AA e o Terminal-Bench: o app conta cada família como uma fonte só.
- O Android Bench é mantido pelo Google e o FrontierCode pela Cognition (que faz o Devin): o aviso aparece na tabela de resultados.
- Terminal-Bench 4.0 e 4.1 não se misturam (os verificadores mudaram).
- A divergência de 1 ponto no Terminal-Bench 4.1 do Antigravity CLI com o Gemini 4 Neon (66 contra 65, entre duas páginas da AA) não afeta a nota usada (índice composto 59 nas duas).
