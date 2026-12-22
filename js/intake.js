// Sugestão local de fluxo: não consulta modelos, categorias técnicas ou rankings.
export const kinds={auto:'Usar sugestão',task:'Demanda pontual',project:'Projeto',clarify:'Precisa esclarecer'};
export function suggestIntake(text){
  const s=String(text??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  const words=s.match(/[a-z0-9]+/g)||[];
  if(!words.length)return null;
  const build=/\b(criar|desenvolver|construir|montar|implementar|fazer|crie|desenvolva|quero|preciso)\b/.test(s);
  const product=/\b(app|aplicativo|pwa|site|pagina|portal|sistema|plataforma|painel|dashboard|automacao)\b/.test(s);
  const multi=/\b(etapas|fases|integrar|integracao|publicar|implantar|testar|hospedar)\b/.test(s);
  const task=/\b(consolidar|consolide|corrigir|corrija|resumir|resuma|traduzir|traduza|revisar|revise|comparar|compare|calcular|calcule|extrair|converta|converter|formatar|format(e|ar)|classificar|analisar|analise|reescreva|reescrever|remover|adicionar|adicione|listar|organizar|gerar|atualizar)\b/.test(s);
  const vague=/^(por favor )?(oi|ola|ajuda|me ajude|pode me ajudar|preciso de ajuda|quero ajuda|((eu )?(preciso|quero) )?(melhorar|ajustar|revisar|corrigir) (o |a |meu |minha |um |uma )?(projeto|app|aplicativo|site|pagina|planilha|texto|documento))\s*[.!?]*\s*$/.test(s.trim());
  if(vague)return {kind:'clarify',message:'O que você quer mudar e qual resultado espera receber?'};
  if((build&&product&&(!task||/\b(criar|desenvolver|construir|montar|implementar|fazer|crie|desenvolva)\b/.test(s))&&words.length>=6)||(build&&multi&&words.length>=8))return {kind:'project',message:'O pedido descreve um trabalho que pode ser dividido em etapas.'};
  if(task&&words.length>=3)return {kind:'task',message:'O pedido aponta para uma entrega pontual, mesmo que dê trabalho.'};
  return {kind:'clarify',message:'Qual é a entrega esperada? Diga o que precisa ser feito e, se houver, quais materiais usar.'};
}
