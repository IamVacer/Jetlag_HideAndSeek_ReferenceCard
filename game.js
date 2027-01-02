'use strict';
/* The game's questions, clues, costs, clock and links. No page code here, so tests/run.js can check it in Node. */
const Game=(()=>{
  const G=typeof Geo!=='undefined'?Geo:require('./geo.js');

  /* ---------- questions, in the order they stand on the card ---------- */
  const CATS={matching:{n:'Matching',c:'--matching',draw:[3,1],yes:['yes','no']},measuring:{n:'Measuring',c:'--measuring',draw:[3,1],yes:['closer','further']},
    thermometer:{n:'Thermometer',c:'--thermometer',draw:[2,1],yes:['hotter','colder']},radar:{n:'Radar',c:'--radar',draw:[2,1],yes:['yes','no']},
    tentacles:{n:'Tentacles',c:'--tentacles',draw:[4,2],yes:[]},photos:{n:'Photos',c:'--photos',draw:[1,1],yes:['sent','cannot']}};
  const PLACE={airport:'airport',mountain:'mountain',park:'park',amusement:'amusement park',zoo:'zoo',aquarium:'aquarium',golf:'golf course',museum:'museum',movie:'cinema',hospital:'hospital',library:'library',consulate:'foreign consulate',rail:'MRT or LRT station'};
  const POI=['amusement','zoo','aquarium','golf','museum','movie','hospital','library','consulate'];
  const EDGE={region:'region border',area:'planning area border',coast:'coastline',intl:'international border'};
  const NONE={'m-street':'street or path','m-landmass':'landmass','s-sea':'sea level','s-water':'body of water','s-hst':'high speed train line'};
  const Q={},ORDER={};
  const add=(cat,list)=>{ORDER[cat]=list.map(([id,kind,x,medium])=>{Q[id]={id,cat,kind,x,medium:!!medium};return id})};
  add('matching',[['m-airport','place','airport'],['m-line','line'],['m-name','name'],['m-street','hand'],['m-div1','div',0],['m-div2','div',1],['m-div3','div',2],['m-mountain','place','mountain'],['m-landmass','hand'],['m-park','place','park'],...POI.map(p=>['m-'+p,'place',p])]);
  add('measuring',[['s-airport','near','airport'],['s-hst','never'],['s-rail','near','rail'],['s-intl','edge','intl'],['s-b1','edge','region'],['s-b2','edge','area'],['s-sea','hand'],['s-water','hand'],['s-coast','edge','coast'],['s-mountain','near','mountain'],['s-park','near','park'],...POI.map(p=>['s-'+p,'near',p])]);
  add('thermometer',[['t-1','thermo',1000],['t-5','thermo',5000],['t-15','thermo',15000,1]]);
  add('radar',[...[500,1000,2000,5000,10000,15000,40000,80000,160000].map(r=>['r-'+r,'radar',r]),['r-x','radar',null]]);
  add('tentacles',['museum','library','movie','hospital'].map(p=>['k-'+p,'tent',p,1]));
  add('photos',Array.from({length:14},(_,i)=>['p-'+(i+1),'photo',i,i>5]));
  const TENT=2000; // tentacles reach, metres
  const DIV=['region','planning area','subzone'];
  const LINES={NS:'North South Line',EW:'East West Line',CG:'Changi Airport branch',NE:'North East Line',CC:'Circle Line',DT:'Downtown Line',TE:'Thomson-East Coast Line',BP:'Bukit Panjang LRT',SE:'Sengkang LRT, east loop',SW:'Sengkang LRT, west loop',PE:'Punggol LRT, east loop',PW:'Punggol LRT, west loop'};
  const HUB={CG:'Tanah Merah',SE:'Sengkang',SW:'Sengkang',PE:'Punggol',PW:'Punggol'};
  const onLine=(s,l)=>HUB[l]===s.n||s.c.some(c=>c.startsWith(l)&&/\d/.test(c));

  const RULES={size:'small',hide:30,ans:5,photo:10,zone:500,loc:'gps',bus:'nobody',off:[]}; // rulebook, small game
  const base=size=>({...RULES,size,hide:size==='medium'?60:30});
  const km=m=>m>=1000?(m/1000).toFixed(m<10000&&m%1000?m%100?2:1:0).replace(/(\.\d)0$/,'$1')+' km':Math.round(m)+' m';

  /* ---------- the map as this game sees it: only what lies inside the border exists ---------- */
  const key=ll=>ll[0].toFixed(5)+','+ll[1].toFixed(5);
  function World(data,play,edits={}){
    const areas=data.areas.features.filter(f=>play.has(f.properties.n)),inPlay=data.stations.filter(s=>play.has(s.a));
    const covers=(x,y,slack=0)=>areas.some(f=>G.area(f)(x,y)>=-slack);
    const lists={rail:inPlay.map(s=>({n:s.n,ll:s.ll,k:key(s.ll)}))},every={},memo=new Map();
    for(const c in data.places){
      const off=new Set(edits.off?.[c]||[]);
      every[c]=[...data.places[c],...(edits.add?.[c]||[])].map(([n,ll])=>({n,ll,k:key(ll)})).filter(p=>covers(...G.xy(p.ll)));
      lists[c]=every[c].filter(p=>!off.has(p.k));
    }
    const edge={};
    const lines=k=>edge[k]||(edge[k]=(()=>{const out=[];for(const l of data.borders[k]){let run=null;for(let i=1;i<l.length;i++){const a=G.xy(l[i-1]),b=G.xy(l[i]);if(k==='intl'||covers((a[0]+b[0])/2,(a[1]+b[1])/2,60)){run?run.push(b):out.push(run=[a,b])}else run=null}}return{near:G.segments(out),any:out.length>0}})());
    const divs=[data.regions,data.areas,data.subzones];
    const divAt=(i,ll)=>{const p=G.xy(ll);let b=null,m=-200;for(const f of divs[i].features){const d=G.area(f)(...p);if(d>m){m=d;b=f}}return b}; // up to 200 m off shore still counts
    const pick=(c,k)=>lists[c].find(p=>p.k===k);

    /* what the seekers' side of a question comes to */
    function mine(e){
      const q=Q[e.q];
      if(q.kind==='place'){const l=lists[q.x],s=e.near&&pick(q.x,e.near),n=s?{it:s,d:G.dist(e.p,s.ll)}:G.nearest(e.p,l);return n?{...n,name:n.it.n}:{none:1}}
      if(q.kind==='near'){const n=G.nearest(e.p,lists[q.x]);return n?{...n,name:n.it.n}:{none:1}}
      if(q.kind==='edge'){const l=lines(q.x);return l.any?{d:l.near(...G.xy(e.p))}:{none:1}}
      if(q.kind==='div'){const f=divAt(q.x,e.p);return f?{it:f,name:f.properties.n}:{lost:1}}
      if(q.kind==='tent'){const l=lists[q.x].filter(p=>G.dist(e.p,p.ll)<=TENT);return l.length?{list:l}:{none:1}}
      if(q.kind==='never')return{none:1};
      return{};
    }
    /* margin for the first answer of the pair: yes, closer or hotter */
    function first(e){
      const q=Q[e.q],m=mine(e);if(m.none||m.lost)return null;
      if(q.kind==='place')return G.closest(m.it,lists[q.x]);
      if(q.kind==='near'){const ps=lists[q.x].map(p=>G.xy(p.ll)),d=m.d;return(x,y)=>{let b=Infinity;for(const p of ps){const h=(p[0]-x)**2+(p[1]-y)**2;if(h<b)b=h}return d-Math.sqrt(b)}}
      if(q.kind==='edge'){const l=lines(q.x).near;return(x,y)=>m.d-l(x,y)}
      if(q.kind==='div')return G.area(m.it);
      if(q.kind==='radar'){const d=G.point(e.p),r=q.x||e.r;return(x,y)=>r-d(x,y)}
      if(q.kind==='thermo'){const a=G.xy(e.p),b=G.xy(e.p2),L=Math.hypot(b[0]-a[0],b[1]-a[1]);return L?(x,y)=>((x-a[0])**2+(y-a[1])**2-(x-b[0])**2-(y-b[1])**2)/(2*L):null}
      return null;
    }
    function tent(e,a){
      const m=mine(e);if(m.none)return null;const d=G.point(e.p),reach=(x,y)=>TENT-d(x,y);
      if(a==='out')return G.neg(reach);const it=m.list.find(p=>p.k===a);return it?G.both([reach,G.closest(it,m.list)]):null;
    }
    /* the part of the map, or the stations, that fit an answered question */
    function clue(e){
      if(e.s!=='done'||!e.a)return null;
      const id=JSON.stringify([e.q,e.a,e.p,e.p2,e.r,e.line,e.st,e.near]);if(memo.has(id))return memo.get(id);
      const q=Q[e.q],yes=e.a===CATS[q.cat].yes[0];let c=null;
      if(q.kind==='line')c={ok:s=>onLine(s,e.line)===yes};
      else if(q.kind==='name')c={ok:s=>(s.n.length===e.st.length)===yes};
      else if(q.kind==='tent'){const f=tent(e,e.a);c=f&&{f}}
      else{const f=first(e);c=f&&{f:yes?f:G.neg(f)}}
      memo.set(id,c);return c;
    }
    /* stations still possible. Each question is tested on its own, because the hider may walk about the zone between answers;
       only once the end game starts must one single spot fit them all. */
    function left(log,rules,gone=[]){
      const cs=log.map(e=>({e,c:clue(e)})).filter(x=>x.c),end=cs.filter(x=>x.c.f&&x.e.end&&x.e.m!=='station'),joint=end.length>1&&G.both(end.map(x=>x.c.f));
      const fits=s=>!gone.includes(s.n)&&cs.every(({e,c})=>{
        if(c.ok)return c.ok(s);
        if(e.m==='station')return c.f(...G.xy(s.ll))>=-1;
        const id=JSON.stringify([e.q,e.a,e.p,e.p2,e.r,e.near,s.n,rules.zone]);if(!memo.has(id))memo.set(id,G.touches(c.f,s.ll,rules.zone,GPS));return memo.get(id);
      })&&(!joint||G.touches(joint,s.ll,rules.zone,GPS));
      return inPlay.filter(fits);
    }
    /* the hider's side: work out the true answer. `at` is where the hider stands, `st` the hider's station */
    function truth(e,at,st){
      const q=Q[e.q],[a,b]=CATS[q.cat].yes,m=mine(e);
      if(m.none)return{a:'null'};
      if(q.kind==='line')return st?{a:onLine(st,e.line)?a:b}:{need:'station'};
      if(q.kind==='name')return st?{a:st.n.length===e.st.length?a:b,note:`${st.n} has ${st.n.length} characters, ${e.st} has ${e.st.length}.`}:{need:'station'};
      if(['hand','photo'].includes(q.kind)||m.lost)return{need:'you'};
      if(!at)return{need:'place'};
      const p=G.xy(at),n=q.kind==='place'||q.kind==='near'?G.nearest(at,lists[q.x]):null;
      if(q.kind==='tent'){
        const r=TENT-G.dist(e.p,at);if(r<0)return{a:'out',by:-r,note:`You are ${km(TENT-r)} from the seekers.`};
        const t=G.nearest(at,m.list);return{a:t.it.k,name:t.it.n,by:Math.min(r,G.closest(t.it,m.list)(...p)),note:`${t.it.n} is ${km(t.d)} from you.`};
      }
      const f=first(e)(...p),out={a:f>=0?a:b,by:Math.abs(f)};
      if(q.kind==='place')out.note=`Your nearest: ${n.it.n}, ${km(n.d)}. Theirs: ${m.name}.${f>=0&&n.it!==m.it?' They stand together, so they count as one.':''}`;
      if(q.kind==='near')out.note=`Yours: ${n.it.n}, ${km(n.d)}. Theirs: ${m.name}, ${km(m.d)}.`;
      if(q.kind==='edge')out.note=`You are ${km(lines(q.x).near(...p))} away. They are ${km(m.d)} away.`;
      if(q.kind==='div')out.note=`You are in ${divAt(q.x,at)?.properties.n||'no '+DIV[q.x]}. They are in ${m.name}.`;
      if(q.kind==='radar')out.note=`You are ${km(G.dist(e.p,at))} apart.`;
      if(q.kind==='thermo')out.note=`They were ${km(G.dist(e.p,at))} away and are now ${km(G.dist(e.p2,at))} away.`;
      return out;
    }
    return{areas,stations:inPlay,lists,every,mine,clue,left,truth,divAt,pick};
  }
  const GPS=25; // metres of GPS error allowed before a station is dropped

  /* ---------- wording: our own short labels ---------- */
  function ask(e,m={}){
    const q=Q[e.q],x=PLACE[q.x];
    switch(q.kind){
      case'place':return`Is your nearest ${x} the same as mine${m.name?` (${m.name})`:''}?`;
      case'line':return`Does my train on the ${LINES[e.line]||'line'} stop at your station?`;
      case'name':return`Is your station's name as long as ${e.st||'mine'}${e.st?` (${e.st.length} characters)`:''}?`;
      case'div':return`Are you in the same ${DIV[q.x]} as me${m.name?` (${m.name})`:''}?`;
      case'near':return`Are you closer to a ${x} than I am${m.d!=null?` (${km(m.d)})`:''}?`;
      case'edge':return`Are you closer to ${q.x==='intl'?'the':'a'} ${EDGE[q.x]} than I am${m.d!=null?` (${km(m.d)})`:''}?`;
      case'never':case'hand':return q.cat==='matching'?`Is your ${NONE[q.id]} the same as mine?`:`Are you closer to ${q.id==='s-sea'?'sea level':'a '+NONE[q.id]} than I am?`;
      case'thermo':return`I moved ${e.p2?km(G.dist(e.p,e.p2)):km(q.x)}. Hotter or colder?`;
      case'radar':return`Are you within ${q.x||e.r?km(q.x||e.r):'a distance I choose'} of me?`;
      case'tent':return`Which ${x} within 2 km of me is nearest to you?`;
      default:return'Send a photo.';
    }
  }
  const WORD={yes:'Yes',no:'No',closer:'Closer',further:'Further',hotter:'Hotter',colder:'Colder',sent:'Photo sent',cannot:'Cannot answer',out:'Not within reach',null:'Null: none on the map'};
  const said=(e,w)=>e.s==='veto'?'Vetoed':e.s==='open'?'Waiting':WORD[e.a]||w?.pick(Q[e.q].x,e.a)?.n||e.an||String(e.a);

  /* ---------- cost and clock ---------- */
  const times=(log,q)=>log.filter(e=>e.q===q).length;
  const limit=(e,rules)=>(Q[e.q].cat==='photos'?rules.photo:rules.ans)*6e4;
  const over=(ps,a,b,now)=>ps.reduce((n,p)=>n+Math.max(0,Math.min(b,p.b??now)-Math.max(a,p.a)),0);
  const stretch=(t,ms,ps=[],now=Date.now())=>{let d=t+ms;for(const p of[...ps].sort((x,y)=>x.a-y.a))if(p.a<d&&(p.b??now)>t)d+=(p.b??now)-Math.max(p.a,t);return d}; // pauses push the end back
  const due=(e,rules,ps=[],now=Date.now())=>stretch(e.t,limit(e,rules),ps,now);

  /* ---------- curses: the card says what it does and for how long; these are short reminders from the rulebook's notes ---------- */
  const CURSES={'Bird Guide':'Keep the bird in frame for the whole video. Try as often as you like.','Bridge Troll':'Every seeker must be under a bridge when asking the next question.','Cairn':'The rocks must be found, not bought.','Distant Cuisine':'The restaurant must name one country or region, not several.','Drained Brain':'The questions picked cannot be asked again at any price. The one just asked cannot be picked.','Egg Partner':'Any crack counts as broken. The egg counts as a seeker for other curses.','Endless Tumble':'The die must land cleanly on one side. A lost die does not count.',"Gambler's Feet":'One six-sided die. Make up for extra steps, unless they were for safety.','Hidden Hangman':'A real five-letter word. If the hider takes over 30 seconds to reply, the curse is cleared.','Impressionable Consumer':'Anything that promotes a product or a place counts as an advert. Public parks do not.','Jammed Door':'Roll two dice at each doorway once you can see it. Doors inside the same building do not count.','Labyrinth':'The maze must be solvable. No internet while drawing it.','Lemon Phylactery':'A real lemon, always touching skin or clothes. Tell the hider at once if it falls.','Luxury Car':'If the exact model or year is unclear, agree on one.','Mediocre Travel Agent':'Any object can be the souvenir. Have it with you when the hider is found.','Overflowing Chalice':'Every answer draws one extra card. The app adds it while this is active.','Ransom Note':'Use letters you find, not ones you print. Short forms such as "2" are fine.','Right Turn':'Street crossings only, not indoors.','Spotty Memory':'Give each category a die number first. In a small game, a 6 means roll again.','Unguided Tourist':'The structure cannot be part of a road, kerb or pavement.','Urban Explorer':'No asking from trains, platforms or station buildings. Questions already asked still get answers.','U-Turn':'The next station is the next one your train stops at.','Water Weight':'Drinks you already had do not count. Tell the hider at once if the liquid is left behind.','Zoologist':'The animal must be wild, and clear in the photo.'};
  /* what each curse card does, in our own words. Checked on 2027-01-02 against two or more published card lists, and the Egg Partner card itself.
     d: what it does, with {0} {1} filled from v by game size [small, medium]; stop: what it stops until done; min: minutes it lasts; bonus + why: minutes the hider can win;
     next: over after that many questions; ok: the button when it is done; cost: its price; noEnd: not in the end game */
  const FX={
    'Bird Guide':{d:'The hider films one bird without a break, up to {0} min. The seekers must film a bird for at least as long before they ask again.',v:[[5,10]],stop:'ask',cost:'Film a bird.'},
    'Bridge Troll':{d:'The seekers must ask their next question from under a bridge.',next:1,cost:'The seekers must be far enough away: the distance is on the card.'},
    'Cairn':{d:'The hider stacks rocks in one go, each touching only one other, each time standing for 5 seconds. The seekers must build a tower just as high before they ask again. If it falls, they start over.',stop:'ask',cost:'Build a rock tower.'},
    'Distant Cuisine':{d:'The hider finds a restaurant in the zone that serves one foreign country\'s food. The seekers must go to one whose country is as far away or further before they ask again.',stop:'ask',cost:'The hider must be at the restaurant.'},
    'Drained Brain':{d:'The hider picks three questions from three different categories. They cannot be asked for the rest of the run.',cost:'Discard the whole hand.'},
    'Egg Partner':{d:'The seekers must get an egg before they ask again. From then on it is part of their team. If it cracks, or anyone is left behind, before the run ends, the hider wins {0} min.',v:[[30,45]],stop:'ask',bonus:[30,45],why:'Egg cracked or left behind',ok:'They have the egg',cost:'Discard two cards.',noEnd:1},
    'Endless Tumble':{d:'The seekers must roll a die at least 30 m in one throw and have it land on 5 or 6 before they ask again. If they hit a person with it, the hider wins {0} min.',v:[[10,20]],stop:'ask',bonus:[10,20],why:'The die hit someone',cost:'Roll a die. On a 5 or 6 the curse does nothing.'},
    "Gambler's Feet":{d:'For {0} min the seekers roll a die before they walk, and may take only that many steps before the next roll.',v:[[20,40]],min:[20,40],cost:'Roll a die. On an even number the curse does nothing.'},
    'Hidden Hangman':{d:'The seekers must win a game of hangman with a five-letter word before they ask or board anything. Seven wrong letters lose it, and they wait 10 min to try again. After {0}, they wait 10 min more and the curse ends.',v:[['1 loss','2 losses']],stop:'both',cost:'Discard two cards.'},
    'Impressionable Consumer':{d:'The seekers must buy a product, or go into a place, that they saw advertised out in the world, not on a phone. The advert must be at least 30 m away from it. Then they may ask again.',stop:'ask',cost:'The seekers\' next question is free: the hider draws no cards for it.'},
    'Jammed Door':{d:'For {0} min the seekers roll two dice before they go through any door into a building, train or other vehicle. Under 7 they cannot go in, and may try that door again after {1} min.',v:[[30,60],[5,10]],min:[30,60],cost:'Discard two cards.'},
    'Labyrinth':{d:'The hider draws a maze in up to {0} min and sends a photo. The seekers must solve it before they ask again.',v:[[10,20]],stop:'ask',ok:'They solved the maze',cost:'Draw a maze.'},
    'Lemon Phylactery':{d:'Each seeker must find a lemon and fix it to their clothes or skin before they ask again. If a lemon stops touching its seeker, the hider wins {0} min.',v:[[30,45]],stop:'ask',bonus:[30,45],why:'A lemon fell off',ok:'The lemons are on',cost:'Discard a power-up.',noEnd:1},
    'Luxury Car':{d:'The hider sends a photo of a car. The seekers must photograph a more expensive one before they ask again.',stop:'ask',ok:'They found a dearer car',cost:'A photo of a car.'},
    'Mediocre Travel Agent':{d:'The hider picks a public place within about 400 m of the seekers, who must not be on transit. They go there, stay {0} min, send three photos and take a souvenir before they ask again. If they lose the souvenir before they find the hider, the hider wins {1} min.',v:[[5,5],[30,45]],stop:'ask',bonus:[30,45],why:'They lost the souvenir',ok:'They had their holiday',cost:'The place must be further from the hider than the seekers are now.'},
    'Overflowing Chalice':{d:'For the next three questions the hider draws one extra card each time, but keeps the usual number. The app adds it.',next:3,cost:'Discard a card.'},
    'Ransom Note':{d:'The seekers\' next question must be made of words and letters cut from printed paper, with at least five words.',next:1,cost:'Make the words "ransom note" the same way, without using the card.'},
    'Right Turn':{d:'For {0} min the seekers may only turn right at street junctions. In a dead end with no right turn for about 300 m they may turn round.',v:[[20,40]],min:[20,40],cost:'Discard a card.'},
    'Spotty Memory':{d:'For the rest of the run one question category is always blocked. The seekers roll a die for it now, and again after each question.',cost:'Discard a time bonus.'},
    'Unguided Tourist':{d:'The hider sends an unzoomed Street View picture of a street within about 150 m of the seekers, with a building or other structure in it. They must find it without the internet, and send a photo, before they ask or use transit.',stop:'both',ok:'They found the spot',cost:'The seekers must be outdoors.'},
    'Urban Explorer':{d:'For the rest of the run the seekers cannot ask while on transit or inside a station.',cost:'Discard two cards.'},
    'U-Turn':{d:'The seekers must get off at the next station, if other transit serves it within {0} min.',v:[[30,30]],ok:'They got off',cost:'Their next station must be further from the hider than they are now.'},
    'Water Weight':{d:'The seekers must get at least 2 litres of drink per seeker before they ask again, and carry it for the rest of the run. If any is lost or left behind, the hider wins {0} min.',v:[[30,30]],stop:'ask',bonus:[30,30],why:'They lost or left the water',ok:'They have the water',cost:'The seekers must be within about 300 m of a body of water.'},
    'Zoologist':{d:'The hider sends a photo of a wild fish, bird, mammal, reptile, amphibian or bug. The seekers must photograph a wild animal of the same kind before they ask again.',stop:'ask',ok:'They found one',cost:'A photo of an animal.'}};
  /* the text for one game size (0 small, 1 medium), or for both */
  const curseText=(n,i)=>FX[n]?.d.replace(/\{(\d)\}( min)?/g,(_,k,u='')=>{const[a,b]=FX[n].v[k];return i!=null?(i?b:a)+u:a===b?a+u:`${a}${u} (small) or ${b}${u} (medium)`});
  const POWERS={'Veto':'Refuse a question. No answer and no cards, but it counts as asked. Tap Play Veto on the question.','Randomize':'Chance picks another unasked question from the same category. Tap Play Randomize on the question.','Move':'Throw away the whole hand, name the old station and go to a new one. Not in the end game.','Discard 1, draw 2':'Throw away one other card, then draw and keep two.','Discard 2, draw 3':'Throw away two other cards, then draw and keep three.','Draw 1, hand size +1':'Draw and keep one card. The hand limit goes up by one for this round.','Duplicate':'Copies any other card in the hand. If it is still held at the end, it can copy a time bonus.'};
  const STOPS={ask:'No questions until it is cleared',ride:'No trains until it is cleared',both:'No questions and no trains until it is cleared'};
  const curseEnd=(c,ps,now)=>c.min?stretch(c.t,c.min*6e4,ps,now):null;
  const cursed=(c,ps,now=Date.now())=>!c.done&&(!c.min||curseEnd(c,ps,now)>now);
  /* "12:24" on a Singapore clock as a moment: today, or just past midnight. Null when it has already gone */
  const DAY=864e5,SGT=288e5;
  const clockTime=(s,now=Date.now())=>{const m=/^(\d\d?):(\d\d)/.exec(s||'');if(!m)return null;let t=Math.floor((now+SGT)/DAY)*DAY-SGT+(m[1]*60+ +m[2])*6e4;if(t<now-6e4&&t+DAY<now+DAY/8)t+=DAY;return t>=now-6e4?Math.max(t,now):null};
  const late=(e,rules,ps,now=Date.now())=>(e.ta??now)>due(e,rules,ps,now);
  function reward(e,rules,ps,extra=0){
    if(e.s==='veto')return'No cards: vetoed.';if(e.s==='done'&&late(e,rules,ps))return'No cards: answered late.';
    const[d,k]=CATS[Q[e.q].cat].draw,n=e.n||1;return`Draw ${d+extra}, keep ${k}${n===1?'':n===2?', then the same again':`, ${n} times over`}.`;
  }
  /* put the clock at `run` at the moment `now`, paused or running. Both phones use this, so they end up the same */
  function setClock(round,log,rules,run,paused,now){
    const r={...round,pauses:round.pauses.map(p=>({...p}))},open=r.pauses.some(p=>p.b==null);
    if(paused&&!open)r.pauses.push({a:now,b:null});if(!paused)r.pauses.forEach(p=>{if(p.b==null)p.b=now});
    r.adj=0;r.adj=run-clock(r,log,rules,now).run;return r;
  }
  const clockMs=s=>{const m=/^\s*(\d{1,2})[:;.](\d{1,2})(?:[:;.](\d{1,2}))?\s*$/.exec(s||'');return m&&+m[2]<60&&+(m[3]||0)<60?(m[1]*3600+m[2]*60+ +(m[3]||0))*1e3:null}; // 2:28:21 or 2:28
  const cleanClock=o=>o&&okT(o.t)&&Number.isFinite(o.clk)&&o.clk>=0&&o.clk<864e5?{clk:o.clk,t:o.t,p:!!o.p}:null;
  /* the hider's clock. Time stands still while paused and while an answer is late */
  function clock(round,log,rules,now=Date.now()){
    if(!round?.t0)return{phase:'setup',run:0,left:rules.hide*6e4};
    const ps=round.pauses||[],end=round.found??now;let at=round.t0+rules.hide*6e4;
    for(const p of[...ps].sort((x,y)=>x.a-y.a))if(p.a<at&&(p.b??end)>round.t0)at+=(p.b??end)-Math.max(p.a,round.t0);
    const open=ps.some(p=>p.b==null);
    if(end<at&&!round.found)return{phase:'hiding',left:at-end,run:0,at,open};
    const cut=ps.map(p=>[p.a,p.b??end]);let waiting=false;
    for(const e of log){const d=due(e,rules,ps,now),t=e.ta??end;if(t>d){cut.push([d,t]);if(e.ta==null)waiting=true}}
    let run=Math.max(0,end-at),c=at;
    for(const[a,b]of cut.map(([a,b])=>[Math.max(a,at),Math.min(b,end)]).filter(([a,b])=>b>a).sort((x,y)=>x[0]-y[0])){const s=Math.max(a,c);if(b>s){run-=b-s;c=b}}
    return{phase:round.found?'found':round.end?'end':'seeking',run:Math.max(0,run+(round.adj||0)),at,open,waiting}; // adj: the clock was set by hand
  }
  const hms=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),m=Math.floor(s/60)%60;return(h?h+':'+String(m).padStart(2,'0'):m)+':'+String(s%60).padStart(2,'0')};

  /* ---------- links between the phones. Everything after # stays off the web server ---------- */
  const enc=o=>btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const dec=s=>JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0))));
  /* the same, squeezed: for a whole clue list */
  const pipe=(bytes,s)=>new Response(new Blob([bytes]).stream().pipeThrough(s)).arrayBuffer().then(b=>new Uint8Array(b));
  const zip=async o=>btoa(String.fromCharCode(...await pipe(new TextEncoder().encode(JSON.stringify(o)),new CompressionStream('deflate-raw')))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const unzip=async s=>JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)),new DecompressionStream('deflate-raw'))));
  const okLL=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>103&&p[0]<104.6&&p[1]>1&&p[1]<1.7;
  const okS=(s,n=80)=>typeof s==='string'&&s.length>0&&s.length<=n;
  const okT=t=>Number.isFinite(t)&&t>1.7e12&&t<5e12;
  const okId=s=>typeof s==='string'&&/^[a-z0-9]{4,16}$/.test(s);
  const need={line:['line'],name:['st'],place:['p'],near:['p'],edge:['p'],div:['p'],radar:['p'],tent:['p'],thermo:['p','p2']};
  /* keeps only the fields we know, or returns null */
  function cleanQ(o){
    if(!o||!okId(o.u)||!Object.hasOwn(Q,o.q)||!okT(o.t))return null;const q=Q[o.q],e={u:o.u,q:o.q,t:o.t,s:'open',n:Math.min(9,Math.max(1,o.n|0)),m:o.m==='station'?'station':'gps'};
    if(okLL(o.p))e.p=o.p;if(okLL(o.p2))e.p2=o.p2;if(Object.hasOwn(LINES,o.line??''))e.line=o.line;if(okS(o.st,40))e.st=o.st;if(okS(o.near,30))e.near=o.near;if(Number.isFinite(o.acc))e.acc=Math.round(o.acc);if(o.end)e.end=1;if(Array.isArray(o.x)){const x=o.x.filter(u=>okId(u)&&u!==o.u).slice(0,5);if(x.length)e.x=x}
    if(q.id==='r-x'){if(!(o.r>=50&&o.r<=2e5))return null;e.r=o.r}
    return(need[q.kind]||[]).every(k=>e[k])?e:null;
  }
  function cleanA(o){
    if(!o||!okId(o.u)||!okT(o.ta)||!['done','veto','random'].includes(o.s))return null;
    if(o.s==='done'&&!(okS(o.a,30)))return null;return{u:o.u,s:o.s,ta:o.ta,...(o.s==='done'&&{a:o.a}),...(okS(o.an)&&{an:o.an})};
  }
  /* a curse, or the hider's Move, from the other phone */
  const mins=v=>Number.isFinite(v)&&v>0&&v<=600?v:undefined;
  function cleanK(o){
    if(!o||!okId(o.u)||!okT(o.t)||!okS(o.n,40))return null;const c={u:o.u,n:o.n,t:o.t},b=Array.isArray(o.b)?[...new Set(o.b.filter(q=>Object.hasOwn(Q,q)))].slice(0,10):[];
    if(mins(o.min))c.min=o.min;if(Object.hasOwn(STOPS,o.stop??''))c.stop=o.stop;if(b.length)c.b=b;if(okT(o.done))c.done=o.done;if(mins(o.bonus))c.bonus=o.bonus;return c;
  }
  const cleanMove=(o,names)=>o&&okT(o.t)&&names.includes(o.mv)?{mv:o.mv,t:o.t,...(mins(o.min)&&{min:o.min})}:null;
  /* a whole clue list, going out or coming in: only fields we know, one entry per question, nothing half answered */
  function cleanLog(l){
    if(!Array.isArray(l))return[];const seen=new Set(),out=[];
    for(const o of l.slice(0,200)){const e=cleanQ(o);if(!e||seen.has(e.u))continue;
      if(o.s!=='open'){const a=cleanA(o);if(!a||a.s==='random'||(a.s==='done'&&Q[e.q].kind!=='tent'&&![...CATS[Q[e.q].cat].yes,'null'].includes(a.a)))continue;Object.assign(e,a)}
      delete e.x;delete e.acc;if(o.old)e.old=1;seen.add(e.u);out.push(e)}
    return out;
  }
  /* rules from the other phone: starts within 10 minutes of each other are the same round, so its pauses and end game stay */
  const joinRound=(r,t0)=>!t0||r.t0===t0?r:r.t0&&!r.found&&Math.abs(r.t0-t0)<6e5?{...r,t0}:{pauses:[],gone:[],t0};
  const pick=(v,l,d)=>l.includes(v)?v:d,num=(v,a,b,d)=>Number.isFinite(v)&&v>=a&&v<=b?v:d;
  function cleanRules(r={}){const d=base(r.size==='medium'?'medium':'small');return{size:d.size,hide:num(r.hide,1,240,d.hide),ans:num(r.ans,1,60,d.ans),photo:num(r.photo,1,60,d.photo),zone:num(r.zone,100,2000,d.zone),loc:pick(r.loc,['gps','station'],d.loc),bus:pick(r.bus,['nobody','hiders','seekers','both'],d.bus),off:Array.isArray(r.off)?[...new Set(r.off.filter(q=>Object.hasOwn(Q,q)))]:[]}}
  /* game code: links carry only this fingerprint, and a phone with a code takes no other game's links */
  const tag=s=>{let h=2166136261;for(const c of String(s).trim().toLowerCase())h=Math.imul(h^c.codePointAt(0),16777619);return(h>>>0).toString(36)};
  const linkFits=(game,g)=>game?g===tag(game)?'ok':'other':g?'need':'ok';
  function cleanSetup(o,names){
    if(!o||!Array.isArray(o.areas))return null;const areas=o.areas.filter(n=>names.includes(n));if(!areas.length)return null;
    const ed={off:{},add:{}};for(const c in PLACE){const f=o.edits?.off?.[c],a=o.edits?.add?.[c];if(Array.isArray(f))ed.off[c]=f.filter(k=>okS(k,30)).slice(0,1000);if(Array.isArray(a))ed.add[c]=a.filter(x=>Array.isArray(x)&&okS(x[0],60)&&okLL(x[1])).slice(0,50)}
    return{rules:cleanRules(o.rules),areas,edits:ed,t0:okT(o.t0)?o.t0:null};
  }
  return{CATS,PLACE,Q,ORDER,DIV,LINES,RULES,TENT,WORD,base,km,World,ask,said,times,limit,due,late,reward,clock,hms,enc,dec,zip,unzip,cleanQ,cleanA,cleanLog,cleanK,cleanMove,setClock,clockMs,cleanClock,CURSES,FX,curseText,POWERS,STOPS,curseEnd,cursed,stretch,clockTime,cleanSetup,cleanRules,onLine,key,over,tag,linkFits,joinRound};
})();
if(typeof module!=='undefined')module.exports=Game;
