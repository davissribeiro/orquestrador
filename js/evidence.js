// Evidence base: documented capabilities, benchmark measurements and audited sources are separate records.
// Matching is always by exact variant name (ignoring case, accents, spaces and hyphens). A score is never
// inherited from another variant, and a missing measurement is never shown as a low score.
let cache;
export async function getEvidence(){if(!cache){const r=await fetch('./data/evidence.json');if(!r.ok)throw Error('Base de evidências indisponível');cache=await r.json()}return cache}
export const cachedEvidence=()=>cache;
export const variantKey=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[\s_-]+/g,'');
const UNKNOWN='não informado', same=(a,b)=>String(a).toLowerCase()===String(b).toLowerCase();
export function measurementsFor(ev,variant,benchmarkId){
  const key=variantKey(variant);
  return ev.measurements.filter(m=>variantKey(m.variant)===key&&(!benchmarkId||m.benchmarkId===benchmarkId));
}
export function coverage(ev,variant){
  const ids=new Set(measurementsFor(ev,variant).map(m=>m.benchmarkId));
  return {measured:ids.size,total:ev.benchmarks.length};
}
export function compareVariants(ev,a,b,benchmarkId){
  const left=measurementsFor(ev,a,benchmarkId), right=measurementsFor(ev,b,benchmarkId);
  const out=(status,message,pairs=[])=>({status,message,left,right,pairs});
  if(variantKey(a)===variantKey(b))return out('mesma','Escolha duas variantes diferentes.');
  if(!left.length&&!right.length)return out('sem-medicao','Nenhuma das duas variantes tem medição neste benchmark. Isso não indica desempenho baixo.');
  if(!left.length||!right.length)return out('lado-sem-medicao',`${left.length?b:a} não tem medição neste benchmark. A comparação não é possível, e a ausência não indica desempenho baixo.`);
  const pairs=left.flatMap(x=>right.filter(y=>same(x.reasoning,y.reasoning)).map(y=>[x,y]));
  const known=pairs.filter(([x])=>!same(x.reasoning,UNKNOWN));
  if(known.length)return out('comparavel','Mesmo benchmark, mesma versão e mesmo esforço de raciocínio.',known);
  if(pairs.length)return out('esforco-nao-informado','Mesmo benchmark e versão, mas a fonte não informa o esforço de raciocínio. Use como comparação parcial.',pairs);
  return out('esforco-diferente','Os esforços de raciocínio medidos são diferentes. As notas não são comparáveis diretamente.');
}
const fmt=m=>`${m.score} ${m.unit}`;
export function compareMarkup(ev,a,b,benchmarkId,esc){
  const bm=ev.benchmarks.find(x=>x.id===benchmarkId),warn=bm?.sourceId==='provedor'?'<p><em>Resultados relatados por cada provedor, sem método comum. Use só como referência.</em></p>':'';
  const r=compareVariants(ev,a,b,benchmarkId), side=(name,rows)=>`<td><strong>${esc(name)}</strong><br>${rows.length?rows.map(m=>`${esc(fmt(m))} · ${esc(m.reasoning)}`).join('<br>'):'Sem medição'}</td>`;
  const pair=r.pairs.length?`<ul>${r.pairs.map(([x,y])=>`<li>${esc(x.reasoning)}: ${esc(a)} ${esc(fmt(x))}; ${esc(b)} ${esc(fmt(y))}</li>`).join('')}</ul>`:'';
  return warn+`<p data-status="${esc(r.status)}"><strong>${esc(r.message)}</strong></p><table><tbody><tr>${side(a,r.left)}${side(b,r.right)}</tr></tbody></table>${pair}`;
}
export function updateCompare(view,esc){
  const ev=cache,box=view.querySelector('#cmp-result');if(!ev||!box)return;
  const [bench,a,b]=['#cmp-bench','#cmp-a','#cmp-b'].map(s=>view.querySelector(s).value);
  box.innerHTML=bench&&a&&b?compareMarkup(ev,a,b,bench,esc):'Escolha um benchmark e duas variantes.';
}
const link=(u,t,esc)=>`<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(t)}</a>`;
export function evidenceMarkup(ev,esc){
  const byId=new Map(ev.benchmarks.map(x=>[x.id,x])), src=new Map(ev.sources.map(x=>[x.id,x]));
  const variants=ev.capabilities.map(c=>c.variant), opts=list=>list.map(([v,t])=>`<option value="${esc(v)}">${esc(t)}</option>`).join('');
  const covered=id=>new Set(ev.measurements.filter(m=>byId.get(m.benchmarkId).sourceId===id).map(m=>variantKey(m.variant))).size;
  const ranked=[...ev.sources].map(x=>({s:x,n:covered(x.id)})).sort((x,y)=>(y.n>0)-(x.n>0));
  const sources=ranked.map(({s,n})=>`<article class="card"><h3>${link(s.url,s.name,esc)}</h3>${n?'':'<p><span class="tag warn">Sem medições de variantes do catálogo</span></p>'}<dl class="facts"><dt>O que documenta</dt><dd>${esc(s.documents)}</dd><dt>Como mede</dt><dd>${esc(s.scoring)}</dd><dt>Comparabilidade</dt><dd>${esc(s.comparability)}</dd><dt>Cobertura</dt><dd>${n?`${n} de ${variants.length} variantes do catálogo`:'Nenhuma variante do catálogo com medição registrada'}</dd></dl><p class="meta">Auditada em ${esc(s.auditedAt)} · ${link(s.evidenceUrl,'Página consultada',esc)}</p></article>`).join('');
  const rows=ev.measurements.map(m=>{const b=byId.get(m.benchmarkId),s=src.get(b.sourceId);
    return `<tr data-bench="${esc([m.variant,b.name,s.name].join(' ').toLowerCase())}" data-benchmark="${esc(b.id)}"><td>${esc(m.variant)}</td><td>${esc(b.name)}</td><td>${esc(b.version)}</td><td>${esc(fmt(m))}</td><td>${esc(m.reasoning)}</td><td>${esc(m.date)}</td><td>${link(m.sourceUrl,s.name,esc)}</td><td>${esc(m.independence)}</td></tr>`}).join('');
  const byTask=new Map();for(const c of ev.taskCategories||[])byTask.set(c,[]);for(const t of ev.taskTypes||[]){const c=t.category||t.task;if(!byTask.has(c))byTask.set(c,[]);byTask.get(c).push(t)}
  const taskCov=t=>{const ids=new Set(t.benchmarkIds?.length?t.benchmarkIds:t.benchmarkId?[t.benchmarkId]:[]);return new Set(ev.measurements.filter(m=>ids.has(m.benchmarkId)).map(m=>variantKey(m.variant))).size};
  const tasks=[...byTask].filter(([,list])=>list.length).map(([task,list])=>`<h3>${esc(task)}</h3><ul>${list.map(t=>`<li><strong>${esc(t.benchmark)}${t.version&&!String(t.benchmark).includes(t.version)?' '+esc(t.version):''}</strong> · ${taskCov(t)?taskCov(t)+' variantes do catálogo com nota':'sem nota das variantes do catálogo'}<br><span class="meta">${esc((t.whatItMeasures||'').slice(0,420))}</span>${t.boardUrl?' '+link(t.boardUrl,'Placar',esc):''}</li>`).join('')}</ul>`).join('');
  const bopts=opts(ev.benchmarks.map(b=>[b.id,`${b.name} (${b.version})`]));
  return `<details class="card section-card" data-section="sources"><summary>Fontes auditadas <span class="meta">(${ev.sources.length})</span></summary><p>Estas fontes documentam coisas diferentes. Uma fonte listada não significa que todas as variantes foram medidas nela.</p><div class="cards">${sources}</div></details>`
    +`<details class="card section-card" data-section="measurements"><summary>Medições registradas <span class="meta">(${ev.measurements.length})</span></summary><p>Cada linha mostra a variante, o benchmark, a versão, o esforço de raciocínio, a data e a fonte. Linhas com versões ou esforços diferentes não devem ser comparadas diretamente.</p><div class="toolbar"><label>Benchmark<select id="bench-filter"><option value="">Todos</option>${bopts}</select></label></div><p id="bench-empty" hidden>Nenhuma medição nesta seleção.</p><div class="table-wrap"><table><thead><tr><th>Variante</th><th>Benchmark</th><th>Versão</th><th>Nota</th><th>Raciocínio</th><th>Data</th><th>Fonte</th><th>Origem</th></tr></thead><tbody>${rows}</tbody></table></div></details>`
    +`<details class="card section-card" data-section="tasks"><summary>Benchmarks por tipo de trabalho <span class="meta">(${[...byTask].filter(([,l])=>l.length).length})</span></summary><p>Cada tipo de trabalho lista os benchmarks públicos que o medem e quantas variantes do catálogo têm nota neles. Benchmarks diferentes não se comparam: servem como evidências separadas.</p>${tasks}</details>`
    +`<details class="card section-card" data-section="compare" data-compare><summary>Comparar duas variantes</summary><p>A comparação usa apenas medições da própria variante e do mesmo benchmark. Sem medição não é nota baixa.</p><div class="form-grid"><label>Benchmark<select id="cmp-bench"><option value="">Selecione</option>${bopts}</select></label><label>Variante A<select id="cmp-a"><option value="">Selecione</option>${opts(variants.map(v=>[v,v]))}</select></label><label>Variante B<select id="cmp-b"><option value="">Selecione</option>${opts(variants.map(v=>[v,v]))}</select></label></div><div id="cmp-result" role="status" aria-live="polite">Escolha um benchmark e duas variantes.</div></details>`;
}
