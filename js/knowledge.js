let knowledge;
export async function getKnowledge(){if(!knowledge){const r=await fetch('./data/knowledge.json');if(!r.ok)throw Error('Catálogo indisponível');knowledge=await r.json()}return knowledge}
const EVIDENCE={'FATO-PRIM':'Fato de fonte primária','NÃO-VERIF':'Não verificado','BENCH-IND':'Benchmark independente','BENCH-PROV':'Benchmark do provedor','INF':'Inferência'};
import {evidenceMarkup,coverage,variantKey} from './evidence.js';
export function catalogMarkup(k,esc,owned=new Set(),evidence=null){
  const ev=e=>`<span class="tag" title="${esc(EVIDENCE[e]||e)}">${esc(e)}</span>`;
  const caps=new Map((evidence?.capabilities||[]).map(c=>[variantKey(c.variant),c]));
  const ownedKeys=new Set([...owned].map(variantKey));
  const card=m=>{
    const c=caps.get(variantKey(m.name)),documented=c?.status==='documentado',cov=evidence?coverage(evidence,m.name):null;
    const plat=/confirmar/i.test(m.platform)?'Plataforma não verificada':m.platform,plan=/confirmar/i.test(m.plan)?'Plano não verificado':m.plan;
    const val=(v)=>documented&&v?esc(v):'Sem fonte primária registrada';
    const measured=c?.measuredReasoning?.length?c.measuredReasoning.join(', '):'';
    return `<article class="card" data-catalog="${esc([m.name,m.provider,m.platform,m.plan].join(' ').toLowerCase())}" data-evidence="${esc(m.evidence)}"><div class="row">${ev(m.evidence)}${ownedKeys.has(variantKey(m.name))?'<span class="tag ok">Nos meus modelos</span>':''}</div><h2>${esc(m.name)}</h2><p class="meta">${esc(m.provider)} · ${esc(plat)} · ${esc(plan)}</p><dl class="facts"><dt>Raciocínio documentado</dt><dd>${val(c?.reasoning)}</dd><dt>Ferramentas</dt><dd>${val(c?.tools)}</dd><dt>Limitações</dt><dd>${val(c?.constraints)}</dd>${measured?`<dt>Esforços com medição</dt><dd>${esc(measured)}</dd>`:''}<dt>Medições</dt><dd>${cov?(cov.measured?`${cov.measured} de ${cov.total} benchmarks`:'Sem medição registrada'):'Indisponível'}</dd></dl><p class="meta">${documented?esc(m.notes)+' | ':''}${esc(m.date)} | ${esc(m.source)}</p><div class="row">${m.url?`<a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Fonte</a>`:''}<button type="button" class="${ownedKeys.has(variantKey(m.name))?'':'primary'}" data-action="add-catalog" data-id="${esc(m.id)}">${ownedKeys.has(variantKey(m.name))?'Cadastrar outro acesso':'Cadastrar acesso'}</button></div></article>`;
  };
  const head=`<div class="page-head"><div><h1>Catálogo geral</h1><p>O catálogo é uma referência, não uma lista do que você tem disponível. Cadastrar acesso abre Meus modelos e preenche apenas a variante. Plataforma, plano, ferramentas e disponibilidade são seus e só são salvos após confirmar.</p></div></div><div class="toolbar"><label>Pesquisar<input id="catalog-search" placeholder="Modelo, provedor ou plataforma"></label><label>Evidência<select id="catalog-filter"><option value="">Todas</option>${Object.entries(EVIDENCE).map(([c,t])=>`<option value="${esc(c)}">${esc(c)} (${esc(t.toLowerCase())})</option>`).join('')}</select></label></div><div id="catalog-list" class="cards">${k.models.map(card).join('')}</div><p id="catalog-empty" hidden>Nenhum modelo nesta categoria.</p>`;
  return head+(evidence?evidenceMarkup(evidence,esc):'<p>Base de evidências indisponível.</p>');
}
export function filterCatalog(view){const q=view.querySelector('#catalog-search').value.toLowerCase().trim(),f=view.querySelector('#catalog-filter').value;for(const [key,empty] of [['catalog','catalog-empty'],['bench','bench-empty']]){const items=[...view.querySelectorAll('[data-'+key+']')];const b=view.querySelector('#bench-filter')?.value;items.forEach(x=>x.hidden=!(x.dataset[key].includes(q)&&(!f||x.dataset.evidence===f)&&(key!=='bench'||!b||x.dataset.benchmark===b)));view.querySelector('#'+empty).hidden=items.some(x=>!x.hidden)}}
