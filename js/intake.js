// Sugestão local de fluxo: não consulta modelos, categorias técnicas ou rankings.
export const kinds={auto:'Usar sugestão',task:'Demanda pontual',project:'Projeto',clarify:'Precisa esclarecer'};
export function suggestIntake(text){
  const s=String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const words=s.match(/[a-z0-9]+/g)||[];
  if(!words.length)return null;
  const build=/\b(criar|desenvolver|construir|montar|implementar|fazer|crie|desenvolva|construa|monte|implemente|faca)\s+(?:(?:um|uma|o|a|meu|minha|novo|nova)\s+){0,3}(?:app|aplicativo|pwa|site|pagina|portal|sistema|plataforma|painel|dashboard|automacao)\b/.test(s);
  const multi=/\b(projeto em etapas|projeto em fases|planejar (?:as |todas as )?etapas)\b/.test(s);
  const document=/\b(documento|documentos|word|docx|texto|relatorio|artigo|contrato|redacao|paginas?)\b/.test(s);
  const proofreading=/\b(revisao(?: gramatical| ortografica| textual)?|revisad[oa]s?|revisar|revise|correcao (?:gramatical|ortografica|de erros)|erros? (?:gramaticais|ortograficos)|gramaticalmente|ortograficamente)\b/.test(s);
  const pageCount=/\b\d+\s+paginas?\b/.test(s);
  const task=/\b(consolidar|consolide|corrigir|corrija|resumir|resuma|traduzir|traduza|revisar|revise|comparar|compare|calcular|calcule|extrair|converta|converter|formatar|format(e|ar)|classificar|analisar|analise|reescreva|reescrever|remover|adicionar|adicione|listar|organizar|gerar|atualizar)\b/.test(s);
  const vague=/^(por favor )?(oi|ola|ajuda|me ajude|pode me ajudar|preciso de ajuda|quero ajuda|((eu )?(preciso|quero) )?(melhorar|ajustar|revisar|corrigir) (o |a |meu |minha |um |uma )?(projeto|app|aplicativo|site|pagina|planilha|texto|documento))\s*[.!?]*\s*$/.test(s.trim());
  if(vague)return {kind:'clarify',message:'O que você quer mudar e qual resultado espera receber?'};
  if(/\b(de|do|da|para|com|que|e)\s*[.!?]*\s*$/.test(s))return {kind:'clarify',message:'O pedido parece incompleto. Qual é a finalidade ou a entrega esperada?'};
  if(build||multi)return {kind:'project',message:'O pedido descreve a criação de um produto ou um trabalho dividido em etapas.'};
  if(document&&proofreading)return {kind:'task',message:'O pedido é revisar um material existente e devolver a versão corrigida. O número de páginas não muda o tipo de pedido.'};
  if(pageCount&&!task)return {kind:'clarify',message:'O que a IA deve fazer com esse material: revisar, resumir ou entregar outra coisa?'};
  if(task&&words.length>=3)return {kind:'task',message:'O pedido aponta para uma entrega pontual, mesmo que dê trabalho.'};
  return {kind:'clarify',message:'Qual é a entrega esperada? Diga o que precisa ser feito e, se houver, quais materiais usar.'};
}
