// Builds data/borders.json (region borders, planning area borders, coast) from data/areas.json.
// Run: node tools/make-borders.js
const fs=require('fs'),path=require('path'),D=path.join(__dirname,'../data/');
const Geo=require('../geo.js'),areas=JSON.parse(fs.readFileSync(D+'areas.json'));
const m=new Map();
for(const f of areas.features)for(const q of Geo.polys(f.geometry))for(const r of q)for(let i=1;i<r.length;i++){
  const a=r[i-1].join(),b=r[i].join();if(a===b)continue;const k=a<b?a+'|'+b:b+'|'+a;(m.get(k)||m.set(k,[]).get(k)).push(f.properties);
}
const at=(x,y)=>areas.features.find(f=>Geo.area(f)(x,y)>0)?.properties;
const out={region:[],area:[],coast:[]};
for(const[k,ps]of m){
  const s=k.split('|').map(t=>t.split(',').map(Number)),[a,b]=s.map(Geo.xy),L=Math.hypot(b[0]-a[0],b[1]-a[1]),x=(a[0]+b[0])/2,y=(a[1]+b[1])/2,u=-(b[1]-a[1])/L*25,v=(b[0]-a[0])/L*25;
  let p=ps[0],q=ps[1];
  if(!q){p=at(x+u,y+v);q=at(x-u,y-v);if(p&&p===q)continue} // small mismatch between neighbours
  if(p&&q){out.area.push(s);if(p.r!==q.r)out.region.push(s)}else out.coast.push(s);
}
// join segments into longer lines to keep the file small
function join(segs){
  const ends=new Map(),key=p=>p.join(),add=(p,i)=>{const k=key(p);(ends.get(k)||ends.set(k,new Set()).get(k)).add(i)};
  segs.forEach((s,i)=>{add(s[0],i);add(s[1],i)});const used=new Set(),lines=[];
  segs.forEach((s,i)=>{if(used.has(i))return;used.add(i);const l=[s[0],s[1]];
    for(const back of[false,true])for(;;){const p=back?l[0]:l[l.length-1],j=[...ends.get(key(p))].find(j=>!used.has(j));if(j===undefined)break;used.add(j);const n=key(segs[j][0])===key(p)?segs[j][1]:segs[j][0];back?l.unshift(n):l.push(n)}
    lines.push(l)});
  return lines;
}
for(const k in out){const n=out[k].length;out[k]=join(out[k]);console.log(k,n,'segments,',out[k].length,'lines')}
out.intl=JSON.parse(fs.readFileSync(D+'borders.json')).intl; // national border from OpenStreetMap, kept as it is
fs.writeFileSync(D+'borders.json',JSON.stringify(out));
