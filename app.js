'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const store={get(k,d){try{return JSON.parse(localStorage.getItem('jl-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('jl-'+k,JSON.stringify(v))}catch{}}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const LINE={NS:'#d42e12',EW:'#009645',CG:'#009645',NE:'#9900aa',CC:'#b86e00',DT:'#005ec4',TE:'#9d5b25'};
const ZONE=500; // hiding zone radius in metres

/* ---------- tabs and game size ---------- */
let map;
function fitBar(){document.documentElement.style.setProperty('--bar',$('.top-bar').offsetHeight+'px')}
function view(v){
  $('#view-map').hidden=v!=='map';$('#view-q').hidden=v!=='q';document.body.classList.toggle('map-on',v==='map');
  $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));store.set('view',v);fitBar();map?.invalidateSize();
}
function size(s){
  $$('[data-size]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.size===s));
  $$('[data-medium]').forEach(e=>e.hidden=s!=='medium');
  $$('.game-size').forEach(e=>e.textContent=s+' game');store.set('size',s);
}
$$('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
$$('[data-size]').forEach(b=>b.onclick=()=>size(b.dataset.size));
$$('[data-jump]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.jump)?.scrollIntoView({block:'start'})));
addEventListener('resize',fitBar);

/* ---------- geometry ---------- */
const inRing=([x,y],r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[d,e]=r[j];if((b>y)!==(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
const polys=g=>g.type==='Polygon'?[g.coordinates]:g.coordinates;
const inside=(p,g)=>polys(g).some(q=>inRing(p,q[0])&&!q.slice(1).some(h=>inRing(p,h)));
const at=(p,fc)=>fc.features.find(f=>inside(p,f.geometry))?.properties;

/* ---------- map ---------- */
async function start(){
  const [regions,areas,subzones,stations,lines]=await Promise.all(['regions','areas','subzones','stations','lines'].map(n=>fetch(`data/${n}.json`).then(r=>{if(!r.ok)throw Error(n);return r.json()})));
  map=L.map('map',{zoomControl:false,zoomSnap:.25,minZoom:10,maxZoom:18,maxBounds:[[1.05,103.4],[1.6,104.3]]});
  L.tileLayer('https://www.onemap.gov.sg/maps/tiles/Grey/{z}/{x}/{y}.png',{minZoom:10,maxZoom:18,attribution:'<a href="https://www.onemap.gov.sg/">OneMap</a> &copy; contributors | <a href="https://www.sla.gov.sg/">Singapore Land Authority</a> | <a href="https://data.gov.sg/open-data-licence">data.gov.sg</a> URA, LTA | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  map.attributionControl.setPrefix(false);
  [['mask',350],['subzones',360],['areas',370],['regions',380],['lines',390],['zones',395],['stations',420]].forEach(([n,z])=>map.createPane(n).style.zIndex=z);
  const central=areas.features.filter(f=>f.properties.r==='Central').map(f=>f.properties.n);
  let play=new Set(store.get('areas',central));
  const label=(cls)=>({permanent:true,direction:'center',className:'lbl '+cls,interactive:false});
  const poly=(fc,pane,style,cls)=>L.geoJSON(fc,{pane,interactive:false,style,onEachFeature:(f,l)=>l.bindTooltip(esc(f.properties.n),label(cls))});
  const layers={
    regions:poly(regions,'regions',{color:'#e63329',weight:4,fill:false},'rg'),
    areas:poly(areas,'areas',{color:'#1f2536',weight:2.2,fill:false},'pa'),
    subzones:poly(subzones,'subzones',{color:'#7e5fa8',weight:1.2,dashArray:'4 3',fill:false},'sz'),
    lines:L.geoJSON(lines,{pane:'lines',interactive:false,style:f=>({color:f.properties.c,weight:4,opacity:.85})}),
    stations:L.layerGroup(),zones:L.layerGroup()
  };
  const mask=L.geoJSON(null,{pane:'mask',interactive:false,style:{stroke:false,fillColor:'#1f2536',fillOpacity:.38}}).addTo(map);
  function drawPlay(){
    mask.clearLayers();mask.addData({type:'FeatureCollection',features:areas.features.filter(f=>!play.has(f.properties.n))});
    layers.stations.clearLayers();layers.zones.clearLayers();
    const inPlay=stations.filter(s=>play.has(s.a));
    for(const s of inPlay){
      const ll=[s.ll[1],s.ll[0]];
      L.circleMarker(ll,{pane:'stations',radius:7,color:'#1a1a1a',weight:2.5,fillColor:'#fff',fillOpacity:1,bubblingMouseEvents:false}).bindTooltip(esc(s.n),{permanent:true,direction:'right',offset:[7,0],className:'lbl st'}).on('click',()=>showStation(s)).addTo(layers.stations);
      L.circle(ll,{pane:'zones',radius:ZONE,interactive:false,color:'#e87a2c',weight:1.5,fillOpacity:.12}).addTo(layers.zones);
    }
    $('#count').textContent=`${play.size} areas, ${inPlay.length} stations in play`;labels();
  }
  function labels(){
    const z=map.getZoom(),set=(l,on)=>l.eachLayer(x=>{const e=x.getTooltip()?.getElement();if(e)e.style.display=on?'':'none'});
    set(layers.regions,z<13);set(layers.areas,z>=12&&z<15);set(layers.subzones,z>=15);set(layers.stations,z>=15);
    const r=z<12?4:z<14?6:8;layers.stations.eachLayer(m=>m.setRadius(r));
  }
  /* layer chips */
  const on=store.get('layers',{areas:true,stations:true,lines:true});
  $$('[data-layer]').forEach(b=>{const n=b.dataset.layer,apply=()=>{b.setAttribute('aria-pressed',!!on[n]);on[n]?layers[n].addTo(map):layers[n].remove();labels()};
    b.onclick=()=>{on[n]=!on[n];store.set('layers',on);apply()};b.apply=apply});
  /* info panel */
  const hl=L.layerGroup().addTo(map),info=$('#info');
  const divs=(r,a,s)=>`<dl class="divs"><dt>1st: region</dt><dd>${esc(r)}</dd><dt>2nd: planning area</dt><dd>${esc(a)}</dd><dt>3rd: subzone</dt><dd>${esc(s||'Not listed')}</dd></dl>`;
  const show=h=>{$('#info-body').innerHTML=h;info.hidden=false;$('#areas').hidden=true};
  const hide=()=>{info.hidden=true;hl.clearLayers()};
  function showStation(s){
    hl.clearLayers();L.circle([s.ll[1],s.ll[0]],{radius:ZONE,interactive:false,color:'#e63329',weight:3,fillOpacity:.15}).addTo(hl);
    show(`<h2>${esc(s.n)}</h2><div class="codes">${s.c.filter(c=>/\d/.test(c)).map(c=>`<b style="background:${LINE[c.slice(0,2)]||'#5b6b5f'}">${c}</b>`).join('')}</div>${divs(s.r,s.a,s.z)}<p class="note">Red circle: 500 m hiding zone.</p>`);
  }
  map.on('click',e=>{
    const p=[e.latlng.lng,e.latlng.lat],a=at(p,areas);if(!a)return hide();
    const z=at(p,subzones);hl.clearLayers();
    const f=subzones.features.find(f=>f.properties===z);if(f)L.geoJSON(f,{interactive:false,style:{color:'#7e5fa8',weight:3,fillOpacity:.18}}).addTo(hl);
    show(`<h2>${esc(z?.n||a.n)}</h2>${divs(a.r,a.n,z?.n)}${play.has(a.n)?'':'<p class="note">Outside the game border.</p>'}`);
  });
  info.querySelector('.x').onclick=hide;
  /* game border */
  const box=$('#area-list');
  function listAreas(){
    box.innerHTML='';
    for(const r of ['Central','East','North','North-East','West']){
      const names=areas.features.filter(f=>f.properties.r===r).map(f=>f.properties.n).sort(),all=names.every(n=>play.has(n));
      const d=document.createElement('div');d.className='reg';const h=document.createElement('button');h.textContent=`${r}: ${all?'remove all':'add all'}`;
      h.onclick=()=>{names.forEach(n=>all?play.delete(n):play.add(n));save()};const w=document.createElement('div');
      names.forEach(n=>{const b=document.createElement('button');b.textContent=n;b.setAttribute('aria-pressed',play.has(n));b.onclick=()=>{play.has(n)?play.delete(n):play.add(n);save()};w.append(b)});
      d.append(h,w);box.append(d);
    }
  }
  function save(){store.set('areas',[...play]);drawPlay();const y=$('#areas').scrollTop;listAreas();$('#areas').scrollTop=y}
  $('#btn-areas').onclick=()=>{hide();listAreas();$('#areas').hidden=!$('#areas').hidden};
  $('#areas .x').onclick=()=>$('#areas').hidden=true;
  $('#reset-areas').onclick=()=>{play=new Set(central);save();home()};
  const home=()=>{const s=stations.filter(s=>play.has(s.a));map.fitBounds(s.length?L.latLngBounds(s.map(s=>[s.ll[1],s.ll[0]])):L.geoJSON(areas).getBounds(),{paddingTopLeft:[16,64],paddingBottomRight:[16,40]})};
  $('#btn-home').onclick=home;
  /* GPS: the position stays on this phone */
  const me=L.layerGroup().addTo(map);let first=true,watch=null;
  $('#btn-gps').onclick=()=>{
    if(!navigator.geolocation)return show('<h2>No GPS here</h2><p class="note">This browser does not share location.</p>');
    first=true;if(watch!==null)navigator.geolocation.clearWatch(watch);
    watch=navigator.geolocation.watchPosition(p=>{
      const ll=[p.coords.latitude,p.coords.longitude];me.clearLayers();
      L.circle(ll,{radius:p.coords.accuracy,interactive:false,color:'#005ec4',weight:1,fillOpacity:.12}).addTo(me);
      L.circleMarker(ll,{pane:'stations',radius:9,interactive:false,color:'#fff',weight:3,fillColor:'#005ec4',fillOpacity:1}).addTo(me);
      if(first){first=false;map.setView(ll,15)}
    },e=>show(`<h2>Location is off</h2><p class="note">${e.code===1?'Allow location for this site in your browser settings, then tap the button again.':'No GPS signal yet. Try again in the open.'}</p>`),{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
  };
  view(store.get('view','map'));home();
  Object.values(layers).forEach(l=>l.addTo(map));drawPlay();$$('[data-layer]').forEach(b=>b.apply());map.on('zoomend',labels);labels();
}
size(store.get('size','small'));view(store.get('view','map'));
document.fonts?.ready.then(()=>{fitBar();map?.invalidateSize()});
start().catch(e=>{console.error(e);$('#map').innerHTML='<p style="padding:80px 20px">The map did not load. Check your signal and reload the page.</p>'});
