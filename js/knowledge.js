let knowledge;
export async function getKnowledge(){if(!knowledge){const r=await fetch('./data/knowledge.json');if(!r.ok)throw Error('Catálogo indisponível');knowledge=await r.json()}return knowledge}
const EVIDENCE={'FATO-PRIM':'Fato de fonte primária','NÃO-VERIF':'Não verificado','BENCH-IND':'Benchmark independente','BENCH-PROV':'Benchmark do provedor','INF':'Inferência'};
// Short labels for the model-data filter. Benchmark categories describe measurements, not catalog records, so they are not offered here.
const LABEL={'FATO-PRIM':'Fonte primária','NÃO-VERIF':'Não verificado'};
const DESCRIPTION={'FATO-PRIM':'Os dados de raciocínio, ferramentas e limites vêm de uma página oficial do provedor.','NÃO-VERIF':'O nome do modelo vem de pesquisa ou de placar, mas os dados ainda não têm fonte primária registrada.'};
import {evidenceMarkup,coverage,variantKey} from './evidence.js';
export function catalogMarkup(k,esc,owned=new Set(),evidence=null){
  const caps=new Map((evidence?.capabilities||[]).map(c=>[variantKey(c.variant),c]));
  const ownedKeys=new Set([...owned].map(variantKey));
  const counts={};for(const m of k.models)counts[m.evidence]=(counts[m.evidence]||0)+1;
  const tag=e=>`<span class="tag" title="${esc(DESCRIPTION[e]||EVIDENCE[e]||e)}">${esc(LABEL[e]||EVIDENCE[e]||e)}</span>`;
  const card=(m,i)=>{
    const c=caps.get(variantKey(m.name)),documented=!!c&&c.status!=='não verificado',cov=evidence?coverage(evidence,m.name):null;
    const av=c?.availability||[],pn=[...new Set(av.map(a=>a.plataforma))],plat=pn.length?pn.slice(0,3).join(', ')+(pn.length>3?` +${pn.length-3}`:''):'Plataformas não verificadas';
    const val=v=>v?esc(v):'Sem fonte primária registrada';
    const measured=c?.measuredReasoning?.length?c.measuredReasoning.join(', '):'';
    const has=ownedKeys.has(variantKey(m.name));
    const li=(t,u)=>`<li>${t}${u?` · <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">fonte</a>`:''}</li>`;
    const gapList=[...Object.values(c?.gaps||{}).flat(),...(c?.declaredGaps||[])].filter(Boolean);
    const gapsHtml=gapList.length?`<details class="gaps"><summary>O que ainda não foi confirmado (${gapList.length})</summary><ul>${gapList.map(g=>`<li>${esc(g)}</li>`).join('')}</ul></details>`:'';
    const extraHtml=(av.length?`<p><strong>Onde está disponível</strong></p><ul>${av.map(a=>li(esc(a.plataforma)+(a.plano?': '+esc(a.plano):''),a.url)).join('')}</ul>`:'')+((c?.extras||[]).filter(x=>!x.divergência).length?`<p><strong>Outros dados confirmados</strong></p><ul>${c.extras.filter(x=>!x.divergência).map(x=>li(`${esc(x.campo)}: ${esc(x.valor)}`,x.url)).join('')}</ul>`:'')+((c?.extras||[]).filter(x=>x.divergência).length?`<p><strong>Divergência entre fontes oficiais</strong></p><ul>${c.extras.filter(x=>x.divergência).map(x=>li(`${esc(x.campo)}: ${esc(x.valor)}`,x.url)).join('')}</ul>`:'')+gapsHtml+((c?.seenIn||[]).length?`<p class="meta">Aparece em: ${esc(c.seenIn.join(', '))}</p>`:'');
    return `<article class="card" data-catalog="${esc([m.name,m.provider,m.platform,m.plan].join(' ').toLowerCase())}" data-evidence="${esc(m.evidence)}"><h2>${esc(m.name)}</h2><p class="meta">${esc(m.provider)} · ${esc(plat)}</p>${has?'<p><span class="tag ok">Nos meus modelos</span></p>':''}<div class="row"><button type="button" class="${has?'':'primary'}" data-action="add-catalog" data-id="${esc(m.id)}">${has?'Cadastrar outro acesso':'Cadastrar acesso'}</button><button type="button" data-cat-toggle="card" aria-expanded="false" aria-controls="cat-detail-${i}">Ver detalhes</button></div><div id="cat-detail-${i}" data-cat-detail hidden><div class="row">${tag(m.evidence)}</div><dl class="facts"><dt>Raciocínio documentado</dt><dd>${val(c?.reasoning)}</dd><dt>Ferramentas</dt><dd>${val(c?.tools)}</dd><dt>Limitações</dt><dd>${val(c?.constraints)}</dd>${measured?`<dt>Esforços com medição</dt><dd>${esc(measured)}</dd>`:''}<dt>Medições</dt><dd>${cov?(cov.measured?`${cov.measured} de ${cov.total} benchmarks`:'Sem medição registrada'):'Indisponível'}</dd></dl>${extraHtml}<p class="meta">${documented?esc(m.notes)+' | ':''}${esc(m.date)} | ${esc(m.source)}</p>${m.url?`<p><a href="${esc(m.url)}" target="_blank" rel="noopener noreferrer">Fonte</a></p>`:''}</div></article>`;
  };
  const options=Object.keys(counts).map(c=>`<option value="${esc(c)}">${esc(LABEL[c]||EVIDENCE[c]||c)} (${counts[c]})</option>`).join('');
  const head=`<div class="page-head"><div><h1>Catálogo geral</h1><p>O catálogo é uma referência, não uma lista do que você tem disponível. Cadastrar acesso abre Meus modelos e preenche apenas a variante. Plataforma, plano, ferramentas e disponibilidade são seus e só são salvos após confirmar.</p></div></div><div class="toolbar"><label>Pesquisar<input id="catalog-search" placeholder="Modelo, provedor ou plataforma"></label><label>Dados do modelo<select id="catalog-filter"><option value="">Todos (${k.models.length})</option>${options}</select></label><div class="toolbar-action"><button type="button" data-cat-toggle="all" aria-expanded="false" aria-controls="catalog-list">Expandir todos</button></div></div><p class="meta">A etiqueta mostra se os dados do modelo têm fonte primária. Notas de benchmark ficam na seção Medições registradas.</p><div id="catalog-list" class="cards">${k.models.map(card).join('')}</div><p id="catalog-empty" hidden>Nenhum modelo nesta categoria.</p>`;
  return head+(evidence?evidenceMarkup(evidence,esc):'<p>Base de evidências indisponível.</p>');
}
export function toggleCatalog(view,button){
  const all=button.dataset.catToggle==='all',cards=[...view.querySelectorAll('[data-catalog]')];
  const set=(card,on)=>{const b=card.querySelector('[data-cat-toggle=card]');b.setAttribute('aria-expanded',String(on));b.textContent=on?'Recolher':'Ver detalhes';card.querySelector('[data-cat-detail]').hidden=!on};
  if(all){const on=button.getAttribute('aria-expanded')!=='true';cards.forEach(c=>set(c,on))}
  else set(button.closest('[data-catalog]'),button.getAttribute('aria-expanded')!=='true');
  const every=cards.filter(c=>!c.hidden).every(c=>c.querySelector('[data-cat-toggle=card]').getAttribute('aria-expanded')==='true')&&cards.some(c=>!c.hidden);
  const toggle=view.querySelector('[data-cat-toggle=all]');toggle.setAttribute('aria-expanded',String(every));toggle.textContent=every?'Recolher todos':'Expandir todos';
}
export function filterCatalog(view){const q=view.querySelector('#catalog-search').value.toLowerCase().trim(),f=view.querySelector('#catalog-filter').value;for(const [key,empty] of [['catalog','catalog-empty'],['bench','bench-empty']]){const items=[...view.querySelectorAll('[data-'+key+']')];const b=view.querySelector('#bench-filter')?.value;items.forEach(x=>x.hidden=!(x.dataset[key].includes(q)&&(key!=='catalog'||!f||x.dataset.evidence===f)&&(key!=='bench'||!b||x.dataset.benchmark===b)));view.querySelector('#'+empty).hidden=items.some(x=>!x.hidden)}}
