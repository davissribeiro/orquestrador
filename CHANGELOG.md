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
