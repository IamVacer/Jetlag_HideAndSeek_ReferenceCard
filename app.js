'use strict';
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const store={get(k,d){try{return JSON.parse(localStorage.getItem('jl-'+k))??d}catch{return d}},set(k,v){try{localStorage.setItem('jl-'+k,JSON.stringify(v))}catch{}}};
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c]);
const LINE={NS:'#d42e12',EW:'#009645',CG:'#009645',NE:'#9900aa',CC:'#b86e00',DT:'#005ec4',TE:'#9d5b25'};

/* ---------- tabs and game size ---------- */
let map;
function fitBar(){document.documentElement.style.setProperty('--bar',$('.top-bar').offsetHeight+'px')}
const VIEWS=['map','q','clues','round'];
function view(v){
  if(!VIEWS.includes(v))v='map';
  VIEWS.forEach(n=>$('#view-'+n).hidden=n!==v);document.body.classList.toggle('map-on',v==='map');
  $$('[data-view]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.view===v));store.set('view',v);fitBar();map?.invalidateSize();if(v!=='map')scrollTo(0,0);
}
function size(s){
  $$('[data-medium]').forEach(e=>e.hidden=s!=='medium');$$('.game-size').forEach(e=>e.textContent=s+' game');
}
$$('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view));
$$('[data-jump]').forEach(b=>b.addEventListener('click',()=>document.getElementById(b.dataset.jump)?.scrollIntoView({block:'start'})));
addEventListener('resize',fitBar);

/* ---------- geometry ---------- */
const at=(p,fc)=>fc.features.find(f=>Geo.area(f)(...Geo.xy(p))>0)?.properties;

/* ---------- GPS: the position stays on this phone ---------- */
const GPS={fix:null,error:'',watch:null,subs:[],
  start(){
    if(!navigator.geolocation){this.error='This browser does not share location.';return this.tell()}
    if(this.watch!==null)navigator.geolocation.clearWatch(this.watch);this.error='';
    this.watch=navigator.geolocation.watchPosition(p=>{this.fix={ll:[+p.coords.longitude.toFixed(5),+p.coords.latitude.toFixed(5)],acc:Math.round(p.coords.accuracy),t:Date.now()};this.error='';this.tell()},
      e=>{this.error=e.code===1?'Location is off. Allow it for this site in your browser settings, then try again.':'No GPS signal yet. Try again in the open.';this.tell()},{enableHighAccuracy:true,maximumAge:5000,timeout:20000});
  },
  tell(){this.subs.forEach(f=>f(this))}};

/* ---------- map ---------- */
async function start(){
  const [regions,areas,subzones,stations,lines,places,borders]=await Promise.all(['regions','areas','subzones','stations','lines','places','borders'].map(n=>fetch(`data/${n}.json`).then(r=>{if(!r.ok)throw Error(n);return r.json()})));
  map=L.map('map',{zoomControl:false,zoomSnap:.25,minZoom:10,maxZoom:18,maxBounds:[[1.05,103.4],[1.6,104.3]]});
  L.tileLayer('https://www.onemap.gov.sg/maps/tiles/Grey/{z}/{x}/{y}.png',{minZoom:10,maxZoom:18,attribution:'<a href="https://www.onemap.gov.sg/">OneMap</a> &copy; contributors | <a href="https://www.sla.gov.sg/">Singapore Land Authority</a> | <a href="https://data.gov.sg/open-data-licence">data.gov.sg</a> URA, LTA | &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'}).addTo(map);
  map.attributionControl.setPrefix(false);
  [['shade',345],['mask',350],['subzones',360],['areas',370],['regions',380],['lines',390],['zones',395],['stations',420]].forEach(([n,z])=>map.createPane(n).style.zIndex=z);
  const central=areas.features.filter(f=>f.properties.r==='Central').map(f=>f.properties.n);
  let play=new Set(store.get('areas',central));
  const label=(cls)=>({permanent:true,direction:'center',className:'lbl '+cls,interactive:false});
  const poly=(fc,pane,style,cls)=>L.geoJSON(fc,{pane,interactive:false,style,onEachFeature:(f,l)=>l.bindTooltip(esc(f.properties.n),label(cls))});
  const layers={
    shade:Track.shade(),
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
      const out=Track.out.has(s.n);
      const ll=[s.ll[1],s.ll[0]];
      L.circleMarker(ll,{pane:'stations',radius:7,out,color:out?'#8b8f99':'#1a1a1a',weight:out?1.5:2.5,fillColor:out?'#b9bcc4':'#fff',fillOpacity:1,bubblingMouseEvents:false}).bindTooltip(esc(s.n),{permanent:true,direction:'right',offset:[7,0],className:'lbl st'+(out?' out':'')}).on('click',()=>showStation(s)).addTo(layers.stations);
      if(!out)L.circle(ll,{pane:'zones',radius:Track.zone(),interactive:false,color:'#e87a2c',weight:1.5,fillOpacity:.12}).addTo(layers.zones);
    }
    $('#count').textContent=`${play.size} areas, ${inPlay.length} stations in play`;labels();
  }
  function labels(){
    const z=map.getZoom(),set=(l,on)=>l.eachLayer(x=>{const e=x.getTooltip()?.getElement();if(e)e.style.display=on?'':'none'});
    set(layers.regions,z<13);set(layers.areas,z>=12&&z<15);set(layers.subzones,z>=15);set(layers.stations,z>=15);
    const r=z<12?4:z<14?6:8;layers.stations.eachLayer(m=>m.setRadius(m.options.out?r-2:r));
  }
  /* layer chips */
  const on={shade:true,...store.get('layers',{areas:true,stations:true,lines:true})};
  $$('[data-layer]').forEach(b=>{const n=b.dataset.layer,apply=()=>{b.setAttribute('aria-pressed',!!on[n]);on[n]?layers[n].addTo(map):layers[n].remove();labels()};
    b.onclick=()=>{on[n]=!on[n];store.set('layers',on);apply()};b.apply=apply});
  /* info panel */
  const hl=L.layerGroup().addTo(map),info=$('#info');
  const divs=(r,a,s)=>`<dl class="divs"><dt>1st: region</dt><dd>${esc(r)}</dd><dt>2nd: planning area</dt><dd>${esc(a)}</dd><dt>3rd: subzone</dt><dd>${esc(s||'Not listed')}</dd></dl>`;
  const show=h=>{$('#info-body').innerHTML=h;info.hidden=false;$('#areas').hidden=true};
  const hide=()=>{info.hidden=true;hl.clearLayers()};
  function showStation(s){
    hl.clearLayers();L.circle([s.ll[1],s.ll[0]],{radius:Track.zone(),interactive:false,color:'#e63329',weight:3,fillOpacity:.15}).addTo(hl);
    show(`<h2>${esc(s.n)}</h2><div class="codes">${s.c.filter(c=>/\d/.test(c)).map(c=>`<b style="background:${LINE[c.slice(0,2)]||'#5b6b5f'}">${c}</b>`).join('')}</div>${divs(s.r,s.a,s.z)}<p class="note">Red circle: the ${Game.km(Track.zone())} hiding zone.</p>${Track.stationExtra(s)}`);
  }
  map.on('click',e=>{
    const p=[+e.latlng.lng.toFixed(5),+e.latlng.lat.toFixed(5)];if(Track.tapped(p))return;const a=at(p,areas);if(!a)return hide();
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
  function save(){store.set('areas',[...play]);Track.world();drawPlay();const y=$('#areas').scrollTop;listAreas();$('#areas').scrollTop=y}
  $('#btn-areas').onclick=()=>{if(Track.locked())return Track.toast('The border is locked while a round runs.');hide();listAreas();$('#areas').hidden=!$('#areas').hidden};
  $('#areas .x').onclick=()=>$('#areas').hidden=true;
  $('#reset-areas').onclick=()=>{play=new Set(central);save();home()};
  const home=()=>{const s=stations.filter(s=>play.has(s.a));map.fitBounds(s.length?L.latLngBounds(s.map(s=>[s.ll[1],s.ll[0]])):L.geoJSON(areas).getBounds(),{paddingTopLeft:[16,64],paddingBottomRight:[16,40]})};
  $('#btn-home').onclick=home;
  const me=L.layerGroup().addTo(map);let first=false;
  $('#btn-gps').onclick=()=>{first=true;GPS.start()};
  GPS.subs.push(({fix,error})=>{
    if(error&&first){first=false;return show(`<h2>Location is off</h2><p class="note">${esc(error)}</p>`)}
    if(!fix)return;const ll=[fix.ll[1],fix.ll[0]];me.clearLayers();
    L.circle(ll,{radius:fix.acc,interactive:false,color:'#005ec4',weight:1,fillOpacity:.12}).addTo(me);
    L.circleMarker(ll,{pane:'stations',radius:9,interactive:false,color:'#fff',weight:3,fillColor:'#005ec4',fillOpacity:1}).addTo(me);
    if(first){first=false;map.setView(ll,15)}
  });
  Track.ready({data:{regions,areas,subzones,stations,places,borders},play:()=>play,setPlay(l){play=new Set(l);store.set('areas',[...play]);Track.world();drawPlay();home()},redraw:drawPlay,hide,areaNames:areas.features.map(f=>f.properties.n)});
  view(store.get('view','map'));home();
  Object.values(layers).forEach(l=>l.addTo(map));drawPlay();$$('[data-layer]').forEach(b=>b.apply());map.on('zoomend',labels);labels();
}
document.fonts?.ready.then(()=>{fitBar();map?.invalidateSize()});
addEventListener('DOMContentLoaded',()=>{size(Track.size());view(store.get('view','map'));start().catch(e=>{console.error(e);$('#map').innerHTML='<p style="padding:80px 20px">The map did not load. Check your signal and reload the page.</p>'});});
