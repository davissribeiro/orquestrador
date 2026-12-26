let knowledge;
export async function getKnowledge(){if(!knowledge){const r=await fetch('./data/knowledge.json');if(!r.ok)throw Error('Catálogo indisponível');knowledge=await r.json()}return knowledge}
const EVIDENCE={'FATO-PRIM':'Fato de fonte primária','NÃO-VERIF':'Não verificado','BENCH-IND':'Benchmark independente','BENCH-PROV':'Benchmark do provedor','INF':'Inferência'};
// Short labels for the model-data filter. Benchmark categories describe measurements, not catalog records, so they are not offered here.
const LABEL={'FATO-PRIM':'Fonte primária','NÃO-VERIF':'Não verificado'};
const DESCRIPTION={'FATO-PRIM':'Os dados de raciocínio, ferramentas e limites vêm de uma página oficial do provedor.','NÃO-VERIF':'O nome do modelo vem de pesquisa ou de placar, mas os dados ainda não têm fonte primária registrada.'};
import {evidenceMarkup,coverage,variantKey,setToolNames} from './evidence.js';
import {TOOLS} from './tools-list.js';
import {providerOf,orderModels} from './catalog-order.js';
export function catalogMarkup(k,esc,owned=new Set(),evidence=null){
  setToolNames(TOOLS);
  const caps=new Map((evidence?.capabilities||[]).map(c=>[variantKey(c.variant),c]));
  const ownedKeys=new Set([...owned].map(variantKey));
  const counts={};for(const m of k.models)counts[m.evidence]=(counts[m.evidence]||0)+1;
  const tag=e=>`<span class="tag" title="${esc(DESCRIPTION[e]||EVIDENCE[e]||e)}">${esc(LABEL[e]||EVIDENCE[e]||e)}</span>`;
  const scores=new Map();for(const m of evidence?.measurements||[])if(m.benchmarkId==='livebench-2-0-geral'){const key=variantKey(m.variant);scores.set(key,Math.max(scores.get(key)??-1,m.score))}
  const bullets=t=>t?`<ul class="spec">${String(t).split(/(?<=\.)\s+(?=[A-Z\u00c1\u00c9\u00cd\u00d3\u00da\u00c2\u00ca\u00d4\u00c3\u00d50-9])/).filter(Boolean).map(i=>`<li>${esc(i)}</li>`).join('')}</ul>`:'<p class="meta">Sem fonte primária registrada</p>';
  const card=(m,i)=>{
    const c=caps.get(variantKey(m.name)),documented=!!c&&c.status!=='não verificado',cov=evidence?coverage(evidence,m.name):null;
    const av=c?.availability||[],pn=[...new Set(av.map(a=>a.plataforma))],plat=pn.length?pn.slice(0,3).join(', ')+(pn.length>3?` +${pn.length-3}`:''):'Plataformas não verificadas';
    const measured=c?.measuredReasoning?.length?c.measuredReasoning.join(', '):'';
    const has=ownedKeys.has(variantKey(m.name));
    const li=(t,u)=>`<li>${t}${u?` · <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">fonte</a>`:''}</li>`;
    const gapList=[...Object.values(c?.gaps||{}).flat(),...(c?.declaredGaps||[])].filter(Boolean);
    const gapsHtml=gapList.length?`<details class="gaps"><summary>O que ainda não foi confirmado (${gapList.length})</summary><ul>${gapList.map(g=>`<li>${esc(g)}</li>`).join('')}</ul></details>`:'';
    const ex=(c?.extras||[]).filter(x=>!x.divergência),dv=(c?.extras||[]).filter(x=>x.divergência);
    const colAvail=`<section><h3>Onde está disponível</h3>${av.length?`<ul class="spec">${av.map(a=>li(esc(a.plataforma)+(a.plano?': '+esc(a.plano):''),a.url)).join('')}</ul>`:'<p class="meta">Plataformas não verificadas</p>'}</section>`;
    const colExtra=(ex.length?`<section><h3>Outros dados confirmados</h3><ul class="spec">${ex.map(x=>li(`${esc(x.campo)}: ${esc(x.valor)}`,x.url)).join('')}</ul></section>`:'')+(dv.length?`<section><h3>Divergência entre fontes oficiais</h3><ul class="spec">${dv.map(x=>li(`${esc(x.campo)}: ${esc(x.valor)}`,x.url)).join('')}</ul></section>`:'');
    return `<article class="card" data-catalog="${esc([m.name,m.provider,m.platform,m.plan].join(' ').toLowerCase())}" data-evidence="${esc(m.evidence)}"><h2>${esc(m.name)}</h2><p class="meta">${esc(plat)}</p>${has?'<p><span class="tag ok">Nos meus modelos</span></p>':''}<div class="row"><button type="button" class="${has?'':'primary'}" data-action="add-catalog" data-id="${esc(m.id)}">${has?'Cadastrar outro acesso':'Cadastrar acesso'}</button><button type="button" data-cat-toggle="card" aria-expanded="false" aria-controls="cat-detail-${i}">Ver detalhes</button></div><div id="cat-detail-${i}" data-cat-detail hidden><div class="row">${tag(m.evidence)}</div><div class="cat-cols"><section><h3>Raciocínio documentado</h3>${bullets(c?.reasoning)}</section><section><h3>Ferramentas</h3>${bullets(c?.tools)}</section><section><h3>Limitações e preços</h3>${bullets(c?.constraints)}</section>${colAvail}${colExtra}</div><p class="meta">${measured?`Esforços com medição: ${esc(measured)}. `:''}${cov?(cov.measured?`Medições: ${cov.measured} de ${cov.total} benchmarks.`:'Sem medição registrada.'):''}</p>${gapsHtml}${(c?.seenIn||[]).length?`<p class="meta">Aparece em: ${esc(c.seenIn.join(', '))}</p>`:''}<p class="meta">${documented?esc(m.notes)+' | ':''}${esc(m.date)} | ${esc(m.source)}</p>${m.url?`<p><a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Fonte</a></p>`:''}</div></article>`;
  };
  const groups=new Map();k.models.forEach((m,i)=>{const p=providerOf(m);if(!groups.has(p))groups.set(p,[]);groups.get(p).push([m,i])});
  const groupHtml=[...groups].sort((x,y)=>y[1].length-x[1].length||x[0].localeCompare(y[0],'pt-BR')).map(([p,list])=>`<details class="provider-group" data-group open><summary><h2>${esc(p)} <span class="meta">(${list.length})</span></h2></summary><div class="cards cat-grid">${orderModels(list,x=>x[0].name,n=>scores.get(variantKey(n))).map(([m,i])=>card(m,i)).join('')}</div></details>`).join('');
  const options=Object.keys(counts).map(c=>`<option value="${esc(c)}">${esc(LABEL[c]||EVIDENCE[c]||c)} (${counts[c]})</option>`).join('');
  const head=`<div class="page-head"><div><h1>Catálogo geral</h1><p>O catálogo é uma referência, não uma lista do que você tem disponível. Cadastrar acesso abre Meus modelos e preenche apenas a variante. Plataforma, plano, ferramentas e disponibilidade são seus e só são salvos após confirmar.</p></div></div><div class="toolbar"><label>Pesquisar<input id="catalog-search" placeholder="Modelo, provedor ou plataforma"></label><label>Dados do modelo<select id="catalog-filter"><option value="">Todos (${k.models.length})</option>${options}</select></label><div class="toolbar-action"><button type="button" data-cat-toggle="all" aria-expanded="false" aria-controls="catalog-list">Expandir todos</button></div></div><p class="meta">A etiqueta mostra se os dados do modelo têm fonte primária. Notas de benchmark ficam na seção Medições registradas. Dentro de cada empresa, a ordem é família (Opus acima de Sonnet, acima de Haiku; Pro acima de Flash e Mini), depois a nota geral do LiveBench 2.0 e depois a versão. Modelos sem nota ficam no fim do grupo.</p><div id="catalog-list">${groupHtml}</div><p id="catalog-empty" hidden>Nenhum modelo nesta categoria.</p>`;
  return head+(evidence?evidenceMarkup(evidence,esc):'<p>Base de evidências indisponível.</p>');
}
export function toggleCatalog(view,button){
  const all=button.dataset.catToggle==='all',cards=[...view.querySelectorAll('[data-catalog]')];
  const set=(card,on)=>{const b=card.querySelector('[data-cat-toggle=card]');b.setAttribute('aria-expanded',String(on));b.textContent=on?'Recolher':'Ver detalhes';card.querySelector('[data-cat-detail]').hidden=!on;card.classList.toggle('expanded',on)};
  if(all){const on=button.getAttribute('aria-expanded')!=='true';cards.forEach(c=>set(c,on))}
  else set(button.closest('[data-catalog]'),button.getAttribute('aria-expanded')!=='true');
  const every=cards.filter(c=>!c.hidden).every(c=>c.querySelector('[data-cat-toggle=card]').getAttribute('aria-expanded')==='true')&&cards.some(c=>!c.hidden);
  const toggle=view.querySelector('[data-cat-toggle=all]');toggle.setAttribute('aria-expanded',String(every));toggle.textContent=every?'Recolher todos':'Expandir todos';
}
export function filterCatalog(view){const q=view.querySelector('#catalog-search').value.toLowerCase().trim(),f=view.querySelector('#catalog-filter').value;for(const [key,empty] of [['catalog','catalog-empty'],['bench','bench-empty']]){const items=[...view.querySelectorAll('[data-'+key+']')];const b=view.querySelector('#bench-filter')?.value;items.forEach(x=>x.hidden=!(x.dataset[key].includes(q)&&(key!=='catalog'||!f||x.dataset.evidence===f)&&(key!=='bench'||!b||x.dataset.benchmark===b)));view.querySelector('#'+empty).hidden=items.some(x=>!x.hidden)}for(const g of view.querySelectorAll('[data-group]'))g.hidden=![...g.querySelectorAll('[data-catalog]')].some(x=>!x.hidden)}
