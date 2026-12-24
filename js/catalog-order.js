// Grouping and ordering rules for the catalog. Nothing here invents a ranking: the order inside a company is
// (1) the model family declared by its name, (2) the LiveBench 2.0 overall score when the variant has one, (3) the version number.
const PROV={'Mistral':'Mistral AI','Moonshot AI (Kimi)':'Moonshot','Alibaba (Qwen)':'Alibaba'};
export const providerOf=m=>PROV[m.provider]||m.provider||'Outros';
// 1 = small or light family, 2 = default, 3 = flagship family. Opus above Sonnet above Haiku; Pro above Flash; Flash above Flash-Lite and Mini.
export const tierOf=name=>{const n=String(name).toLowerCase();if(/lite|nano|mini|small|haiku/.test(n))return 1;if(/opus|fable|\bpro\b|large|\bmax\b|full|ultra/.test(n))return 3;return 2};
const version=name=>{const m=String(name).match(/(\d+(?:\.\d+)*)/);return m?m[1].split('.').map(Number):[0]};
const cmpVersion=(a,b)=>{for(let i=0;i<Math.max(a.length,b.length);i++){const d=(b[i]??-1)-(a[i]??-1);if(d)return d}return 0};
export function orderModels(list,nameOf,scoreOf){
  return [...list].sort((a,b)=>{
    const na=nameOf(a),nb=nameOf(b),ta=tierOf(na),tb=tierOf(nb);if(ta!==tb)return tb-ta;
    const sa=scoreOf(na),sb=scoreOf(nb),ha=sa!=null,hb=sb!=null;if(ha!==hb)return ha?-1:1;if(ha&&sa!==sb)return sb-sa;
    return cmpVersion(version(na),version(nb))||na.localeCompare(nb,'pt-BR');
  });
}
