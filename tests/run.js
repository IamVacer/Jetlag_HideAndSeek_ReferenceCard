// Checks the clue maths. Run: node tests/run.js
'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert');
const Geo=require('../geo.js'),Game=require('../game.js');
const load=n=>JSON.parse(fs.readFileSync(path.join(__dirname,'../data',n+'.json')));
let n=0;const test=(name,f)=>{f();n++;console.log('ok  '+name)};
const T0=1.8e12,ent=(q,a,x={})=>({u:'test',q,t:T0,s:'done',a,ta:T0+1000,m:'gps',...x});

/* 1. A made-up map, small enough to work out by hand. Coordinates are kilometres from the middle.
   Border: a square from -5 to 5. West half is area W (region Left), east half area E (region Right).
   Stations: A(-3,0) on line NS, B(0.3,0) on NS and EW, C(3,0) on EW, Long Name(3,3) on EW. Museums: M1(-2,0), M2(2,0). One library at (0,4). */
const ll=(x,y)=>[103.82+x*1000/111164.2,1.35+y*1000/111195.1];
const sq=(n,r,x0,x1)=>({type:'Feature',properties:{n,r},geometry:{type:'Polygon',coordinates:[[ll(x0,-5),ll(x1,-5),ll(x1,5),ll(x0,5),ll(x0,-5)]]}});
const areas={features:[sq('W','Left',-5,0),sq('E','Right',0,5)]};
const toy={areas,regions:areas,subzones:areas,
  stations:[['A',-3,0,['NS1'],'W'],['B',.3,0,['NS2','EW1'],'E'],['C',3,0,['EW2'],'E'],['Long Name',3,3,['EW3'],'E']].map(([n,x,y,c,a])=>({n,ll:ll(x,y),c,a})),
  places:{museum:[['M1',ll(-2,0)],['M2',ll(2,0)],['Outside',ll(-7,0)]],library:[['L',ll(0,4)]],zoo:[]},
  borders:{region:[[ll(0,-5),ll(0,5)]],area:[[ll(0,-5),ll(0,5)]],coast:[[ll(-5,-5),ll(5,-5)]]}};
const R=Game.base('medium'),W=Game.World(toy,new Set(['W','E']));
const left=(...log)=>W.left(log,R).map(s=>s.n).join(',');
const all='A,B,C,Long Name';
const truth=(q,p,at,x={})=>W.truth({q,p:p&&ll(...p),...x},ll(...at),toy.stations[0]).a;

test('radar 2 km from (0,0): B is 0.3 km away; zones of A and C start 2.5 km away',()=>{
  assert.equal(left(ent('r-2000','yes',{p:ll(0,0)})),'B');
  assert.equal(left(ent('r-2000','no',{p:ll(0,0)})),'A,C,Long Name'); // all of B's zone is inside 2 km
  assert.equal(left(ent('r-500','no',{p:ll(0,0)})),all); // B's zone reaches past 500 m, so it stays
  assert.equal(truth('r-2000',[0,0],[1.9,0]),'yes');assert.equal(truth('r-2000',[0,0],[2.1,0]),'no')});
test('radar with a chosen distance of 2.6 km touches the zones of A and C',()=>assert.equal(left(ent('r-x','yes',{p:ll(0,0),r:2600})),'A,B,C'));
test('thermometer from (-2,0) to (2,0): the dividing line is x=0; B is at 0.3 so its zone crosses it',()=>{
  const p={p:ll(-2,0),p2:ll(2,0)};
  assert.equal(left(ent('t-1','hotter',p)),'B,C,Long Name');assert.equal(left(ent('t-1','colder',p)),'A,B');
  assert.equal(truth('t-1',[-2,0],[.1,3],{p2:ll(2,0)}),'hotter');assert.equal(truth('t-1',[-2,0],[-.1,3],{p2:ll(2,0)}),'colder')});
test('matching museum, seekers near M2: the dividing line is again x=0',()=>{
  assert.equal(left(ent('m-museum','yes',{p:ll(1,0)})),'B,C,Long Name');assert.equal(left(ent('m-museum','no',{p:ll(1,0)})),'A,B');
  assert.equal(truth('m-museum',[1,0],[-1,2]),'no')});
test('a museum outside the border does not exist; no zoo at all gives a null answer',()=>{
  assert.equal(W.lists.museum.length,2);assert.equal(truth('m-zoo',[0,0],[1,1]),'null');assert.equal(truth('s-hst',[0,0],[1,1]),'null');
  assert.equal(left(ent('m-zoo','null',{p:ll(0,0)})),all)});
test('measuring museum, seekers 1 km from M2: closer means within 1 km of either museum',()=>{
  assert.equal(left(ent('s-museum','closer',{p:ll(1,0)})),'A,C'); // A and C are 1 km from a museum, zones reach in; B is 1.7 km away
  assert.equal(left(ent('s-museum','further',{p:ll(1,0)})),all);
  assert.equal(truth('s-museum',[1,0],[2.5,0]),'closer');assert.equal(truth('s-museum',[1,0],[0,0]),'further')});
test('measuring region border x=0, seekers at x=1: closer means |x| under 1 km',()=>{
  assert.equal(left(ent('s-b1','closer',{p:ll(1,0)})),'B');assert.equal(left(ent('s-b1','further',{p:ll(1,0)})),'A,C,Long Name')});
test('measuring coast y=-5, seekers at y=1: closer means y under 1',()=>{
  assert.equal(left(ent('s-coast','closer',{p:ll(0,1)})),'A,B,C');assert.equal(left(ent('s-coast','further',{p:ll(0,1)})),'Long Name')});
test('measuring rail station, seekers at (0.3,2), 2 km from B: every zone lies within 2 km of a station',()=>{
  assert.equal(left(ent('s-rail','closer',{p:ll(.3,2)})),all);assert.equal(left(ent('s-rail','further',{p:ll(.3,2)})),'')});
test('matching planning area, seekers in E: B is 300 m from the line, so its zone is in both',()=>{
  assert.equal(left(ent('m-div2','yes',{p:ll(2,2)})),'B,C,Long Name');assert.equal(left(ent('m-div2','no',{p:ll(2,2)})),'A,B');
  assert.equal(truth('m-div2',[2,2],[-.1,0]),'no')});
test('station answers test the station point alone, so B drops out where its zone would have saved it',()=>{
  assert.equal(left(ent('m-div2','no',{p:ll(2,2),m:'station'})),'A');assert.equal(left(ent('r-500','no',{p:ll(0,0),m:'station'})),'A,C,Long Name')});
test('transit line and name length are about the station',()=>{
  assert.equal(left(ent('m-line','yes',{line:'EW'})),'B,C,Long Name');assert.equal(left(ent('m-line','no',{line:'EW'})),'A');
  assert.equal(left(ent('m-name','yes',{st:'Long Name'})),'Long Name');assert.equal(left(ent('m-name','no',{st:'Z'})),'Long Name')});
test('tentacles: from (1,0) only M2 is within 2 km',()=>{
  const k=Game.key(ll(2,0));assert.equal(left(ent('k-museum',k,{p:ll(1,0)})),'B,C');assert.equal(left(ent('k-museum','out',{p:ll(1,0)})),'A,C,Long Name');
  assert.equal(truth('k-museum',[1,0],[2.9,0]),k);assert.equal(truth('k-museum',[1,0],[3.1,0]),'out')}); // C at 3 km: its zone lies on both sides
test('two answers that no single spot satisfies: fine while the hider can walk, impossible in the end game',()=>{
  const a=ent('r-500','no',{p:ll(.3,0)}),b=ent('r-500','no',{p:ll(-.1,0)}),c=ent('r-500','no',{p:ll(.7,0)}); // three 500 m circles over B's zone
  const near=ent('r-x','yes',{p:ll(.3,0),r:300}),far=ent('r-x','no',{p:ll(.3,0),r:400});
  assert.match(left(near,far),/B/);assert.doesNotMatch(left({...near,end:1},{...far,end:1}),/B/);assert.ok(a&&b&&c)});
test('vetoed and open questions remove nothing; a station the hider moved from is out',()=>{
  assert.equal(left({...ent('r-2000','yes',{p:ll(0,0)}),s:'veto'}),all);assert.equal(W.left([],R,['B']).length,3)});

/* 2. Clock, costs and cards */
const M=6e4;
test('clock: 30 min hiding, then the run; a pause and a late answer are cut out, overlaps once',()=>{
  const r=Game.base('small'),rd={t0:T0,pauses:[]};
  assert.equal(Game.clock(rd,[],r,T0+10*M).left,20*M);assert.equal(Game.clock(rd,[],r,T0+50*M).run,20*M);
  assert.equal(Game.clock({...rd,pauses:[{a:T0+40*M,b:T0+45*M}]},[],r,T0+50*M).run,15*M);
  const q=ent('r-500','no',{t:T0+35*M,ta:T0+43*M}); // due at 40, answered at 43: 3 min lost
  assert.equal(Game.clock(rd,[q],r,T0+50*M).run,17*M);
  assert.equal(Game.clock(rd,[{...q,ta:undefined,s:'open'}],r,T0+50*M).run,10*M); // still waiting since minute 40
  assert.equal(Game.clock({...rd,pauses:[{a:T0+10*M,b:T0+15*M}]},[],r,T0+50*M).run,15*M); // pausing while hiding moves the start
  assert.equal(Game.clock({...rd,found:T0+60*M},[],r,T0+500*M).run,30*M)});
test('a game pause also stretches the answer time',()=>{
  const r=Game.base('small'),e={...ent('r-500','no'),t:T0,ta:T0+8*M};assert.ok(Game.late(e,r,[]));assert.ok(!Game.late(e,r,[{a:T0+2*M,b:T0+6*M}]))});
test('cards: normal, repeated, chalice, veto and late',()=>{
  const r=Game.base('small'),e=ent('m-park','no',{p:ll(0,0)});
  assert.equal(Game.reward(e,r,[]),'Draw 3, keep 1.');assert.equal(Game.reward({...e,n:2},r,[],1),'Draw 4, keep 1, then the same again.');assert.equal(Game.reward({...e,n:3},r,[]),'Draw 3, keep 1, 3 times over.');
  assert.match(Game.reward({...e,s:'veto'},r,[]),/No cards/);assert.match(Game.reward({...e,ta:T0+6*M},r,[]),/late/)});
test('links: what goes in comes out, junk is refused',()=>{
  const q={u:'ab12cd',q:'r-2000',t:T0,p:[103.85,1.29],n:2,m:'gps'};assert.deepEqual(Game.cleanQ(Game.dec(Game.enc(q))),{...q,s:'open'});
  assert.deepEqual(Game.cleanQ({...q,x:['oldone1','<b>','ab12cd']}).x,['oldone1']);assert.equal(Game.cleanQ({...q,x:[]}).x,undefined);
  assert.equal(Game.cleanQ({...q,p:[0,0]}),null);assert.equal(Game.cleanQ({...q,q:'constructor'}),null);assert.equal(Game.cleanQ({...q,u:'<img>'}),null);
  assert.equal(Game.cleanA({u:'ab12cd',s:'done',ta:T0,a:'x'.repeat(99)}),null);
  assert.deepEqual(Game.cleanSetup({areas:['W','bad'],rules:{hide:-4,bus:'x'}},['W']).rules,Game.RULES)});
test('a whole clue list: survives the trip, and nothing private or broken comes through',()=>{
  const p=[103.85,1.29],log=[{u:'aaaa1',q:'r-2000',t:T0,p,n:1,m:'gps',s:'done',a:'yes',ta:T0+9,acc:12,hand:1,station:'Bishan',at:[103.9,1.3],x:['bbbb2']},{u:'bbbb2',q:'m-park',t:T0,p,n:1,m:'gps',s:'veto',ta:T0+9,old:1},{u:'cccc3',q:'p-1',t:T0,n:1,m:'gps',s:'open'}];
  const out=Game.cleanLog(Game.dec(Game.enc(log)));
  assert.deepEqual(out,[{u:'aaaa1',q:'r-2000',t:T0,p,n:1,m:'gps',s:'done',a:'yes',ta:T0+9},{u:'bbbb2',q:'m-park',t:T0,p,n:1,m:'gps',s:'veto',ta:T0+9,old:1},{u:'cccc3',q:'p-1',t:T0,n:1,m:'gps',s:'open'}]);
  assert.deepEqual(Game.cleanLog(out),out);
  const bad=x=>assert.deepEqual(Game.cleanLog([{...log[0],...x}]),[]);bad({p:undefined});bad({a:'closer'});bad({a:undefined});bad({s:'random'});bad({ta:null});bad({q:'nope'});
  assert.equal(Game.cleanLog([log[0],log[0]]).length,1);assert.deepEqual(Game.cleanLog('x'),[]);assert.deepEqual(Game.cleanLog([null]),[])});
test('curses: time limits stretch with a pause, and links carry only known fields',()=>{
  const c={u:'aaaa1',n:'Bridge Troll',t:T0,min:10};assert.ok(Game.cursed(c,[],T0+9*M));assert.ok(!Game.cursed(c,[],T0+11*M));
  assert.ok(Game.cursed(c,[{a:T0+2*M,b:T0+7*M}],T0+14*M));assert.ok(!Game.cursed(c,[{a:T0+2*M,b:T0+7*M}],T0+16*M));
  assert.ok(Game.cursed({...c,min:undefined},[],T0+999*M));assert.ok(!Game.cursed({...c,min:undefined,done:T0+1},[],T0+2));
  assert.deepEqual(Game.cleanK({...c,stop:'both',b:['m-park','nope'],bonus:5,station:'Bishan'}),{...c,stop:'both',b:['m-park'],bonus:5});
  assert.deepEqual(Game.cleanK({...c,stop:'x',min:-1,bonus:1e9}),{u:'aaaa1',n:'Bridge Troll',t:T0});assert.equal(Game.cleanK({...c,u:'<b>'}),null);
  assert.deepEqual(Game.cleanMove({mv:'A',t:T0,min:20,to:'B'},['A']),{mv:'A',t:T0,min:20});assert.equal(Game.cleanMove({mv:'Z',t:T0},['A']),null);
  assert.equal(Object.keys(Game.CURSES).length,24)});
test('a scheduled answer: the clock time is read in Singapore time and counts from when it is sent',()=>{
  const at=s=>Date.parse(s+'+08:00'),n=at('2027-01-02T12:18:30');
  assert.equal(Game.clockTime('12:24',n),at('2027-01-02T12:24:00'));assert.equal(Game.clockTime('12:18',n),n);assert.equal(Game.clockTime('12:10',n),null);assert.equal(Game.clockTime('',n),null);assert.equal(Game.clockTime('00:01',n),null);
  assert.equal(Game.clockTime('00:03',at('2027-01-02T23:58:00')),at('2027-01-03T00:03:00'));
  const e={...ent('p-1','sent'),t:at('2027-01-02T12:14:20')},r=Game.base('small');assert.ok(!Game.late({...e,ta:at('2027-01-02T12:24:00')},r,[]));assert.ok(Game.late({...e,ta:at('2027-01-02T12:25:00')},r,[]))});
test('long rules: every curse and power-up has a note, and no US units stand alone',()=>{
  const L=new Function(fs.readFileSync(path.join(__dirname,'../rules.js'),'utf8')+';return RULES_LONG')(),all=L.flatMap(([c,x])=>x),notes=L.find(([c])=>c==='Curses: notes for each one')[1].map(x=>x[0]);
  assert.deepEqual(notes,Object.keys(Game.CURSES));
  for(const[n,t]of all){assert.ok(n&&t.length>10,n);if(/\bfeet\b(?! or about)/i.test(t.replace(/Gambler's Feet/g,'')))assert.match(t,/about \d+ m/);assert.doesNotMatch(t,/\bmiles?\b|\binch/i)}});
test('curse cards: all 24 know what they do, in both sizes, with nothing left to fill in',()=>{
  assert.deepEqual(Object.keys(Game.FX).sort(),Object.keys(Game.CURSES).sort());
  for(const[n,f]of Object.entries(Game.FX)){for(const i of[0,1,null]){const t=Game.curseText(n,i);assert.ok(t.length>20&&!/[{}]|undefined/.test(t),n+': '+t)}assert.ok(f.cost,n);assert.ok(!f.stop||Game.STOPS[f.stop],n);assert.equal(!!f.bonus,!!f.why,n);
    for(const k of['min','bonus'])if(f[k])assert.ok(f.v.some(v=>v+''===f[k]+''),n+': the text and the number differ')}
  assert.match(Game.curseText('Egg Partner',0),/wins 30 min/);assert.match(Game.curseText('Egg Partner',1),/wins 45 min/);assert.match(Game.curseText('Egg Partner'),/30 min \(small\) or 45 min \(medium\)/)});
test('setting the clock: both phones land on the same time, forwards, backwards, paused and running',()=>{
  const r=Game.base('small'),a={t0:T0,pauses:[{a:T0+50*M,b:T0+70*M,why:'move'}],gone:['A']},b={t0:T0+3*M,pauses:[{a:T0+55*M,b:null}],gone:[]},at=T0+200*M,want=Game.clockMs('2:28:21'),late=ent('r-500','no',{t:T0+80*M,ta:T0+95*M});
  assert.equal(want,8901e3);assert.equal(Game.clockMs('2;28:21'),want);assert.equal(Game.clockMs('2:28'),888e4);assert.equal(Game.clockMs('abc'),null);assert.equal(Game.clockMs('2:75'),null);
  for(const v of[want,10*M])for(const p of[false,true]){const x=Game.setClock(a,[late],r,v,p,at),y=Game.setClock(b,[],r,v,p,at+5000);
    for(const[z,l,t]of[[x,[late],at],[y,[],at+5000]]){assert.equal(Game.clock(z,l,r,t).run,v);assert.equal(Game.clock(z,l,r,t).open,p);assert.equal(Game.clock(z,l,r,t+9*M).run,p?v:v+9*M)}}
  assert.equal(a.pauses.length,1);assert.deepEqual(Game.setClock(a,[],r,want,false,at).gone,['A']);
  assert.equal(Game.cleanClock({clk:-1,t:T0}),null);assert.deepEqual(Game.cleanClock({clk:5,t:T0,p:1,station:'x'}),{clk:5,t:T0,p:true})});
test('57 questions in a small game, 70 in a medium one',()=>{const q=Object.values(Game.Q);assert.equal(q.filter(x=>!x.medium).length,57);assert.equal(q.length,70)});

test('blocked questions travel with the rules; links from another game are refused',()=>{
  assert.deepEqual(Game.cleanRules({off:['m-park','nope','m-park']}).off,['m-park']);assert.deepEqual(Game.cleanRules({}).off,[]);
  assert.equal(Game.linkFits('Otter',Game.tag(' otter ')),'ok');assert.equal(Game.linkFits('otter',Game.tag('heron')),'other');assert.equal(Game.linkFits('otter',undefined),'other');
  assert.equal(Game.linkFits('',Game.tag('otter')),'need');assert.equal(Game.linkFits('',undefined),'ok')});

test('joining a round: a new start is a new round, a near one keeps pauses and end game',()=>{
  const r={t0:T0,pauses:[{a:T0+1,b:T0+2}],gone:['A'],end:T0+9};
  assert.deepEqual(Game.joinRound(r,T0+5000),{...r,t0:T0+5000});assert.deepEqual(Game.joinRound(r,T0+5*36e5),{pauses:[],gone:[],t0:T0+5*36e5});
  assert.equal(Game.joinRound(r,null),r);assert.equal(Game.joinRound(r,T0),r)});

/* 3. The real map: play thousands of random questions with a hider who really stands somewhere.
   Answers come from a second, plain method (great-circle distance, straight search). The hider's station must never drop out. */
const D=Object.fromEntries(['regions','areas','subzones','stations','places','borders'].map(k=>[k,load(k)]));
const central=new Set(D.areas.features.filter(f=>f.properties.r==='Central').map(f=>f.properties.n)),whole=new Set(D.areas.features.map(f=>f.properties.n)),C=Game.World(D,whole);
const hav=(a,b)=>{const r=Math.PI/180,h=Math.sin((b[1]-a[1])*r/2)**2+Math.cos(a[1]*r)*Math.cos(b[1]*r)*Math.sin((b[0]-a[0])*r/2)**2;return 2*6371008*Math.asin(Math.sqrt(h))};
const inP=(p,f)=>Geo.polys(f.geometry).some(q=>q.reduce((c,r)=>{let k=c;for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[d,e]=r[j];if((b>p[1])!==(e>p[1])&&p[0]<(d-a)*(p[1]-b)/(e-b)+a)k=!k}return k},false));
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
const near=(p,l)=>l.reduce((b,x)=>{const d=hav(p,x.ll);return d<b[1]?[x,d]:b},[null,1/0]);
test('187 stations on the whole island, 87 in the Central Region, 9 airports',()=>{assert.equal(C.stations.length,187);assert.equal(Game.World(D,central).stations.length,87);assert.equal(C.lists.airport.length,9)});
test('distances agree with the great-circle formula to 0.05%',()=>{for(let i=0;i<300;i++){const a=[103.7+rnd()*.3,1.24+rnd()*.2],b=[103.7+rnd()*.3,1.24+rnd()*.2];assert.ok(Math.abs(Geo.dist(a,b)/hav(a,b)-1)<.0005)}});
test('4,000 random questions: the true answer matches a second method and never drops the hider\'s station',()=>{
  const small=Object.values(Game.Q).filter(q=>['place','near','div','thermo','radar','tent','line','name'].includes(q.kind)&&q.id!=='r-x');let close=0,cut=0,done=0,byKind={};
  for(let i=0;i<4000;i++){
    const s=C.stations[Math.floor(rnd()*187)],an=rnd()*2*Math.PI,rr=490*Math.sqrt(rnd()),h=[s.ll[0]+rr*Math.cos(an)/111164.2,s.ll[1]+rr*Math.sin(an)/111195.1];
    const t=C.stations[Math.floor(rnd()*187)].ll,p=[t[0]+(rnd()-.5)*.02,t[1]+(rnd()-.5)*.02],p2=[p[0]+(rnd()-.5)*.05,p[1]+(rnd()-.5)*.05];
    const q=small[i%small.length],e=ent(q.id,'',{p,p2,line:Object.keys(Game.LINES)[i%6],st:near(p,C.lists.rail)[0].n}),r=C.truth(e,h,s);
    if(r.a==='null'){assert.ok(!C.lists[q.x]?.length||q.kind==='tent');continue}if(r.need)continue;
    let a;const l=C.lists[q.x];
    if(q.kind==='place')a=hav(near(p,l)[0].ll,near(h,l)[0].ll)<=40?'yes':'no'; // same building counts as one
    if(q.kind==='near')a=near(h,l)[1]<near(p,l)[1]?'closer':'further';
    if(q.kind==='radar')a=hav(p,h)<=q.x?'yes':'no';
    if(q.kind==='thermo')a=hav(p2,h)<hav(p,h)?'hotter':'colder';
    if(q.kind==='div'){const fs=[D.regions,D.areas,D.subzones][q.x].features;const f=fs.find(f=>inP(p,f)),g=fs.find(f=>inP(h,f));if(!f||!g)continue;a=f===g?'yes':'no'}
    if(q.kind==='tent'){const c=l.filter(x=>hav(p,x.ll)<=2000);a=hav(p,h)>2000?'out':near(h,c)[0]?.k}
    if(q.kind==='line')a=s.c.some(c=>c.startsWith(e.line))||(e.line==='CG'&&s.n==='Tanah Merah')?'yes':'no';
    if(q.kind==='name')a=s.n.length===e.st.length?'yes':'no';
    done++;if(a!==r.a){assert.ok(r.by<45,`${q.id}: ${a} against ${r.a}, ${r.by} m from the line`);close++}
    e.a=r.a;const rest=C.left([e],R);assert.ok(rest.includes(s),`${q.id} dropped ${s.n}`);cut+=187-rest.length;byKind[q.kind]=(byKind[q.kind]||0)+187-rest.length;
  }
  assert.ok(close/done<.02,'too many disagreements: '+close);console.log(`    ${done} answered, ${close} within 45 m of a dividing line, ${(cut/done).toFixed(1)} stations dropped per answer`,JSON.stringify(byKind))});
test('international border: a station by the Causeway is closer than one in town, and the answer shades the map',()=>{
  const st=n=>C.stations.find(s=>s.n===n),wd=st('Woodlands North'),ct=st('City Hall'),e=ent('s-intl','closer',{p:ct.ll}),d=C.mine({...e,p:wd.ll}).d;
  assert.ok(d>200&&d<2500,'Woodlands North to the border: '+d);assert.equal(C.truth(e,wd.ll,wd).a,'closer');assert.equal(C.truth({...e,p:wd.ll},ct.ll,ct).a,'further');
  const l=C.left([e],R);assert.ok(l.includes(wd)&&l.length<187);
  assert.ok(Game.World(D,central).mine(e).d>0)});
test('coast and borders: the nearest point agrees with a plain search over every segment',()=>{
  const seg=(p,l)=>{const q=Geo.xy(p);let b=1/0;for(const s of l)for(let i=1;i<s.length;i++){const a=Geo.xy(s[i-1]),c=Geo.xy(s[i]),dx=c[0]-a[0],dy=c[1]-a[1],t=Math.max(0,Math.min(1,((q[0]-a[0])*dx+(q[1]-a[1])*dy)/(dx*dx+dy*dy||1)));b=Math.min(b,Math.hypot(q[0]-a[0]-t*dx,q[1]-a[1]-t*dy))}return b};
  for(const k of['coast','region','area','intl']){const f=Geo.segments(D.borders[k].map(l=>l.map(Geo.xy)));for(let i=0;i<60;i++){const p=[103.65+rnd()*.35,1.25+rnd()*.2];assert.ok(Math.abs(f(...Geo.xy(p))-seg(p,D.borders[k]))<1e-6)}}});
test('help: every button it explains still exists, and every page button has an explanation',()=>{
  const rd=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8'),help=rd('help.js'),code=rd('track.js'),html=rd('index.html');
  const acts=new Set([...help.matchAll(/data-do=([a-z]+)\]/g)].map(m=>m[1]));
  for(const a of acts)assert.ok(new RegExp(`'${a}'|act\\.${a}\\b`).test(code),'help explains a missing button: '+a);
  for(const m of help.matchAll(/data-layer=([a-z]+)\]/g))assert.ok(html.includes(`data-layer="${m[1]}"`),m[1]);
  const pages=code.slice(code.indexOf('function cluesPage'),code.indexOf('act.role=v'));
  const real=new Set([...code.matchAll(/act\.([a-z]+)=/g)].map(m=>m[1])),used=new Set([...pages.matchAll(/[,(]'([a-z]+)'/g)].map(m=>m[1]).filter(x=>real.has(x)));
  assert.ok(used.size>15);for(const x of used)assert.ok(acts.has(x),'no help for: '+x)});
console.log(`\n${n} checks passed`);
