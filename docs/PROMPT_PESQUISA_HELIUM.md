# Prompt de pesquisa para o Gemini Helium (Orquestrador v0.9.1)

Copie tudo abaixo da linha e envie ao Helium. Se a resposta ficar longa, peça que ele continue pela próxima parte (A, B, C...), sem resumir.

---

Você vai atuar como pesquisador de dados para um aplicativo que ajuda a escolher qual IA usar em cada etapa de um trabalho. A data de hoje é 23/12/2026. Use busca na web e leia as páginas; não responda de memória.

## Regras que valem para tudo

1. Todo dado precisa de URL e data de consulta. Prefira fonte primária: página oficial do provedor (model card, documentação, página de preços, limites e planos).
2. Não invente e não estime. Se não encontrar, escreva "não encontrado" e diga onde procurou. Isso é uma resposta válida e útil.
3. Não herde dados de outro modelo. Se o dado é do "Modelo X" e eu pedi o "Modelo X Pro", não use. Mesma família, versão anterior ou nome parecido não valem.
4. Separe sempre: (a) número publicado pelo próprio provedor; (b) número medido por terceiro com método público.
5. Anote a versão do benchmark, a data, a configuração (por exemplo, esforço de raciocínio) e se há agente ou ferramenta envolvidos. Notas de versões diferentes não se comparam.
6. Não calcule médias, não converta escalas e não combine benchmarks diferentes.

## Como o aplicativo classifica cada dado do modelo

O aplicativo tem um filtro "Dados do modelo". Hoje ele mostra 1 modelo com fonte primária (Gemini Helium) e 27 como "Não verificado". O objetivo desta pesquisa é mover o máximo possível de modelos para "Fonte primária", com prova, e deixar claro o que não tem como verificar. Classifique cada item assim:

- FATO-PRIM: dado vindo de página oficial do provedor.
- NÃO-VERIF: não achei fonte primária.
- BENCH-PROV: número de benchmark publicado pelo próprio provedor.
- BENCH-IND: número medido por terceiro com método público.
- INF: inferência sua. Evite; se usar, diga por quê.

## Parte A. Ficha de cada variante do catálogo (prioridade 1)

Para cada uma das 28 variantes abaixo, procure na página oficial do provedor:
- Modos ou esforços de raciocínio que existem (por exemplo minimal, low, medium, high, xhigh).
- Ferramentas nativas documentadas (busca, execução de código, leitura de arquivos, imagem, voz, uso de computador etc.).
- Limites documentados (janela de contexto, saída máxima, limites de uso, tamanho de arquivo).
- Onde e em quais planos ela está disponível (aplicativo do provedor, API, Microsoft Copilot e outras plataformas), com a fonte de cada afirmação.
- Se o nome realmente existe como modelo público. Atenção especial a "gemini-decision-2", que parece identificador interno, e a "Muse Wonder" e "Muse Wonder Full".

Variantes: Gemini Helium, Gemini 4 Neon, Gemini 4 Carbon, Gemini 4 Hydrogen, Gemini 4 Argon, Gemini Titanium, Gemini 3.5 Flash-Lite, Gemini 3.8 Flash, gemini-decision-2, GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra, GPT-6 Luna, Claude Fable 5.2, Claude Opus 5.5, Claude Sonnet 5.5, Claude Haiku 5.5, Muse Wonder Full, Muse Wonder, Muse Ember 1.1, DeepSeek V4.1 Flash 1214, Qwen4 Max, Kimi K3.1 Pro, GLM-5.4, MiniMax-M4, Mistral 5 Flash, Grok 4.7, Amazon Ergo.

## Parte B. Modelos que aparecem nos placares mas não estão no catálogo (prioridade 2)

Abra os placares de Arena (https://arena.ai/leaderboard), LiveBench (https://livebench.ai/) e Artificial Analysis (https://artificialanalysis.ai/). Liste todo modelo que aparece nesses placares e não está na lista da Parte A. Em consulta anterior, vi pelo menos Claude Opus 5.6, Claude Sonnet 5.6 e Kimi K3.2 Flash; confirme e procure os demais. Para cada um, confirme na página oficial do provedor que ele existe e diga em quais placares ele aparece.

## Parte C. Nomes que podem ser o mesmo modelo (prioridade 2)

Confirme com fonte se são o mesmo modelo, modelos diferentes ou se não dá para saber:
- Catálogo "Muse Wonder" e "Muse Wonder Full" × LiveBench "Muse Wonder 1.0".
- Catálogo "Mistral 5 Flash" × LiveBench "Mistral 5 Flash (Preview)".
- Catálogo "Amazon Ergo" × LiveBench "Ergo 1.0".

## Parte D. Medições que faltam (prioridade 2)

1. Estas 9 variantes não têm nenhuma medição no aplicativo: Gemini 4 Argon, Gemini Titanium, Gemini 3.5 Flash-Lite, Gemini 3.8 Flash, gemini-decision-2, Muse Wonder Full, Muse Wonder, Mistral 5 Flash, Amazon Ergo. Procure medições delas em Arena, LiveBench, Artificial Analysis, SWE-bench e HELM. Se não houver, diga isso.
2. SWE-bench (https://www.swebench.com/) e HELM (https://crfm.stanford.edu/helm/) estão cadastrados como fontes, mas nenhuma variante do catálogo tem linha neles. Procure linhas de qualquer variante da Parte A e da Parte B, com a variante do benchmark (por exemplo Verified ou Bash Only), o agente ou ambiente usado e a data. Se não houver, diga isso. O HELM está em manutenção desde 01/06/2026; diga se ainda vale como fonte.

## Parte E. Conferência dos valores já cadastrados (prioridade 3)

Eu transcrevi a tabela do LiveBench 2.0 de 16/12/2026. Confira estes valores na página atual e diga se conferem, se mudaram ou se a tabela já é outra (ordem das colunas: geral, agentic, design, coding, browser use, data analysis, research, reasoning):
- Gemini 4 Neon: geral=85.7, agentic=82.6, design=81.7, coding=79.0, browser-use=95.6, data-analysis=85.3, research=94.5, reasoning=89.6
- Claude Fable 5.2: geral=85.1, agentic=82.9, design=86.5, coding=79.2, browser-use=86.9, data-analysis=81.5, research=94.5, reasoning=88.8
- GPT-6.3 Astra: geral=85.0, agentic=74.4, design=84.8, coding=88.6, browser-use=96.6, data-analysis=82.9, research=86.8, reasoning=90.1
- Qwen4 Max: geral=69.3, agentic=46.6, design=79.4, coding=47.1, browser-use=80.7, data-analysis=83.4, research=84.7, reasoning=92.2
- Grok 4.7: geral=64.2, agentic=45.3, design=75.4, coding=50.3, browser-use=49.3, data-analysis=76.9, research=89.5, reasoning=82.7

## Parte F. Quais benchmarks servem para qual tipo de tarefa (prioridade 1)

O aplicativo hoje tem estes benchmarks:
- AA-Briefcase v1.1 (versão 1.1; fonte: Artificial Analysis; tipo de tarefa: Tarefas de trabalho de conhecimento com arquivos)
- AA-Omniscience v1.1 (versão 1.1; fonte: Artificial Analysis; tipo de tarefa: Conhecimento factual e alucinação)
- Agent Arena (versão não registrada; fonte: Arena; tipo de tarefa: Executar tarefas como agente)
- Artificial Analysis Intelligence Index 5.1 (versão 5.1; fonte: Artificial Analysis; tipo de tarefa: Capacidade geral composta)
- Coding Index (versão não registrada; fonte: Arena; tipo de tarefa: Programação em tarefas reais)
- FrontierCode-AA 2.0 (versão 2.0; fonte: Artificial Analysis; tipo de tarefa: Alterações de código em repositórios abertos)
- HLE-Diamond (versão não registrada; fonte: Artificial Analysis; tipo de tarefa: Raciocínio e conhecimento de nível avançado)
- LiveBench 2.0 · Agentic (versão 2.0; fonte: LiveBench; tipo de tarefa: Tarefas longas com ferramentas)
- LiveBench 2.0 · Browser Use (versão 2.0; fonte: LiveBench; tipo de tarefa: Uso de navegador)
- LiveBench 2.0 · Coding (versão 2.0; fonte: LiveBench; tipo de tarefa: Programação)
- LiveBench 2.0 · Data Analysis (versão 2.0; fonte: LiveBench; tipo de tarefa: Análise de dados)
- LiveBench 2.0 · Design (versão 2.0; fonte: LiveBench; tipo de tarefa: Criação de design e interfaces)
- LiveBench 2.0 · Geral (versão 2.0; fonte: LiveBench; tipo de tarefa: Capacidade agentic geral)
- LiveBench 2.0 · Reasoning (versão 2.0; fonte: LiveBench; tipo de tarefa: Raciocínio)
- LiveBench 2.0 · Research (versão 2.0; fonte: LiveBench; tipo de tarefa: Pesquisa)
- Reference-Based Design (versão não registrada; fonte: Arena; tipo de tarefa: Reproduzir um design de referência)
- WebDev Arena (versão não registrada; fonte: Arena; tipo de tarefa: Criar interfaces web a partir de um pedido)
- Work Index (versão não registrada; fonte: Arena; tipo de tarefa: Trabalho de conhecimento e documentos)

Preciso saber qual benchmark é evidência para qual tipo de trabalho. Para cada benchmark acima, e para qualquer outro que você ache relevante, responda com base na metodologia publicada pela própria fonte, não na sua opinião: o que ele mede, em que escala, quais tarefas usa e quais modelos do catálogo foram medidos. Depois, diga quais tipos de tarefa não têm nenhum benchmark independente: aplicativos móveis, geração de imagem, geração de vídeo, integração com ferramentas e serviços (inclusive MCP), manipulação de arquivos (Word, Excel, PDF), documentos longos, revisão de texto. Para cada um desses, indique benchmarks públicos que existam, com versão, escala e quais variantes foram medidas.

## Formato da resposta

Responda por parte (A, B, C, D, E, F). Em cada parte, entregue primeiro uma tabela legível e depois o JSON. Se faltar espaço, termine a parte atual e avise qual é a próxima. No fim, uma lista "não encontrado" com tudo que não achou. O JSON deve seguir este esquema (use apenas os blocos da parte que está respondendo):

```json
{
  "consultadoEm": "2026-12-23",
  "capacidades": [{"variante":"","provedor":"","classificacao":"FATO-PRIM","raciocinio":"","ferramentas":"","limitacoes":"","disponibilidade":[{"plataforma":"","plano":"","fonte":"","url":""}],"fonte":"","url":"","dataDaFonte":"","observacao":""}],
  "modelosNovos": [{"nome":"","provedor":"","apareceEm":[""],"fonteOficial":"","url":"","dataDaFonte":""}],
  "equivalenciasDeNome": [{"nomeNoCatalogo":"","nomeNaFonte":"","mesmoModelo":"sim|não|incerto","evidencia":"","url":""}],
  "medicoes": [{"variante":"","benchmark":"","versao":"","configuracao":"","esforcoDeRaciocinio":"","nota":0,"unidade":"","dataDaMedicao":"","url":"","origem":"terceiro independente|relatado pelo provedor"}],
  "conferenciaLiveBench": [{"variante":"","coluna":"","valorNoApp":0,"valorNaFonte":0,"confere":true}],
  "benchmarksPorTipoDeTarefa": [{"tarefa":"","benchmark":"","versao":"","oQueMede":"","escala":"","fonteDaMetodologia":"","url":"","variantesDoCatalogoMedidas":[""]}],
  "naoEncontrado": [{"item":"","ondeProcurou":""}]
}
```

Campos sem informação devem ficar vazios, nunca preenchidos com palpite.
