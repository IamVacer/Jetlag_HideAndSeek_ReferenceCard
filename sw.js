/* Keeps the app working with a weak or missing signal.
   After changing any file run: node tools/version.js  (it stamps VERSION, which is how phones notice an update). */
const VERSION='fbbb20fe2e';
const FILES=['./','app.css','app.js','geo.js','game.js','track.js','rules.js','help.js','vendor/leaflet.js','vendor/leaflet.css','data/regions.json','data/areas.json','data/subzones.json','data/stations.json','data/lines.json','data/places.json','data/borders.json'];
const APP='jl-app-'+VERSION,MAP='jl-map-1',MAX=1200;
self.addEventListener('install',e=>e.waitUntil(caches.open(APP).then(c=>c.addAll(FILES.map(f=>new Request(f,{cache:'reload'}))))));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k.startsWith('jl-app-')&&k!==APP).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{if(e.data==='update')self.skipWaiting()});
let noCors=new Set();
/* map tiles and fonts: kept once seen */
async function kept(req,host){
  const c=await caches.open(MAP),hit=await c.match(req.url);if(hit)return hit;
  if(!noCors.has(host))try{
    const r=await fetch(req.url,{mode:'cors',credentials:'omit'});
    if(r.ok){c.put(req.url,r.clone()).then(async()=>{const k=await c.keys();if(k.length>MAX)await Promise.all(k.slice(0,100).map(x=>c.delete(x)))}).catch(()=>{})}
    return r;
  }catch{if(navigator.onLine)noCors.add(host)}
  return fetch(req);
}
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET')return;
  if(u.origin===location.origin){
    if(e.request.mode==='navigate')return e.respondWith(caches.open(APP).then(c=>c.match('./')).then(r=>r||fetch(e.request)));
    return e.respondWith(caches.open(APP).then(c=>c.match(e.request,{ignoreSearch:true})).then(r=>r||fetch(e.request)));
  }
  if(['www.onemap.gov.sg','fonts.googleapis.com','fonts.gstatic.com'].includes(u.host))e.respondWith(kept(e.request,u.host));
});
