const VERSION='1.2.2';
const CACHE='orquestrador-'+VERSION;
const FILES=['./','./index.html','./css/app.css','./js/app.js','./js/intake.js','./js/views.js','./js/storage.js','./data/catalog.json','./data/knowledge.json','./js/knowledge.js','./js/evidence.js','./js/catalog-order.js','./js/prompts.js','./js/step-run.js','./js/plan-md.js','./js/plan-merge.js','./js/kit-update.js','./js/kit-ui.js','./js/file-match.js','./js/analysis-ui.js','./js/tools-list.js','./js/recommend.js','./js/rec-ui.js','./data/evidence.json','./js/kits.js','./js/analyzer.js','./js/ranking.js','./js/planner.js','./js/planner-ui.js','./data/ranking.json','./vendor/jszip.min.js','./manifest.webmanifest','./assets/icon.svg','./assets/icon-192.png','./assets/icon-512.png'];
// Instalação: baixa tudo da rede, ignorando o cache HTTP (o GitHub Pages guarda arquivos por cerca de 10 minutos).
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('orquestrador-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Rede primeiro, com revalidação, e cache como reserva offline: uma publicação nova aparece no próximo carregamento com internet.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(res=>{
    if(res.ok){const copy=res.clone();caches.open(CACHE).then(c=>c.put(e.request,copy))}
    return res;
  }).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))));
});
// A page asks which version this worker belongs to, so it only announces an update when its own code is older.
self.addEventListener('message',e=>{if(e.data&&e.data.type==='version'&&e.ports&&e.ports[0])e.ports[0].postMessage({version:VERSION})});
