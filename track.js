'use strict';
/* The game on this phone: questions asked, clues, shading, clock, house rules and links to the other phone.
   Everything is kept in this browser (localStorage). The hider's position and station are never put in a link. */
const Track=(()=>{
  const {CATS,Q,ORDER,PLACE,LINES,km,hms}=Game;
  const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(8)),b=>(b%36).toString(36)).join('');
  const now=()=>Date.now();

  /* ---------- what we remember ---------- */
  const blank=()=>({role:'seek',rules:Game.base(store.get('size','small')),log:[],bans:[],thermo:null,round:{pauses:[],gone:[]},chalice:0,gone:[],edits:{off:{},add:{}},sets:[],runs:[],station:null,curses:[],powers:[],undo:[]});
  const UNDO=['log','gone','bans','thermo','round','chalice','runs','role','station','curses','powers'];
  const read=()=>{const s={...blank(),...store.get('game',{})};s.rules=Game.cleanRules(s.rules);s.round={pauses:[],gone:[],...s.round};return s};
  let S=read(),app=null,W=null,out=new Set(),fits=[];
  function save(f,undoable=true){
    S=read(); // another tab may have changed it
    const before=Object.fromEntries(UNDO.map(k=>[k,S[k]])),copy=JSON.stringify(before);
    f(S);if(undoable&&copy!==JSON.stringify(Object.fromEntries(UNDO.map(k=>[k,S[k]]))))S.undo=[...S.undo,JSON.parse(copy)].slice(-25);
    store.set('game',S);render();
  }
  function undo(){const b=read().undo.at(-1);if(!b)return toast('Nothing to undo.');const go=()=>{save(s=>{Object.assign(s,b);s.undo=s.undo.slice(0,-1)},false);toast('Last change undone.')};b.role!==S.role?unlock('Undoing this also changes sides.',go):go()}
  addEventListener('storage',e=>{if(e.key==='jl-game'||e.key==='jl-border'){S=read();if(e.key==='jl-border'&&app)return location.reload();world();render()}});

  const live=()=>S.log.filter(e=>!e.old),open=()=>live().find(e=>e.s==='open'),running=()=>!!S.round.t0&&!S.round.found;
  const clock=()=>Game.clock(S.round,S.log,S.rules,now()),mode=()=>S.rules.loc==='station'&&!S.round.end?'station':'gps';
  const cost=q=>Game.times(S.log,q)+1;
  const big=()=>S.rules.size==='medium'?1:0,asked=c=>S.log.filter(e=>e.t>c.t),
    spent=c=>{const n=Game.FX[c.n]?.next;return!!n&&asked(c).length>=n},curses=()=>S.curses.filter(c=>Game.cursed(c,S.round.pauses)&&!spent(c)),what=n=>Game.curseText(n,big())||'Follow what the card says.',halt=()=>curses().find(c=>['ask','both'].includes(c.stop)),
    /* the extra card: for the three questions asked after the Chalice was played */
    chalice=e=>S.chalice||S.curses.some(c=>c.n==='Overflowing Chalice'&&(e?e.t>c.t&&(!c.done||e.t<c.done):!c.done)&&asked(c).filter(x=>x.u!==e?.u&&(!e||x.t<e.t)).length<3)?1:0;

  /* ---------- codes: one game code shared by both phones, one player code for this phone's owner ---------- */
  const code=()=>({game:'',player:'',...store.get('code',{})});
  let editing=false,pending=null,typed={}; // typed: codes not saved yet
  function unlock(why,then){
    if(!code().player)return then();
    pending=then;
    sheet(()=>head('Your player code')+`<p>${why}</p><label class="f">Player code <input id="upc" class="secret" maxlength="20" autocomplete="off" autocapitalize="off"></label>${btn('Unlock','unlocked','','main')}${btn('Cancel','close')}${btn('Forgot it?','forgot','','link')}`);
  }

  /* ---------- names, taken from the card itself ---------- */
  const NAMES={};
  ['matching','measuring','thermometer','radar','tentacles','photos'].forEach((c,i)=>{
    $$(`#cat-${i+1} .tile, #cat-${i+1} .photo-card`).forEach((t,j)=>{
      const id=ORDER[c][j];t.dataset.q=id;t.setAttribute('role','button');t.tabIndex=0;
      NAMES[id]=(t.querySelector('.tile-label,.photo-title')?.textContent||'').trim();
      t.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();t.click()}});
    })});
  const name=e=>{const q=Q[e.q];return`${CATS[q.cat].n}: ${q.id==='r-x'&&e.r?km(e.r):q.kind==='line'&&e.line?LINES[e.line]:NAMES[q.id]}`};
  const text=e=>Q[e.q].kind==='photo'?`Send me a photo: ${NAMES[e.q].toLowerCase()}.`:Game.ask(e,W&&e.p?W.mine(e):{});

  /* ---------- small page helpers ---------- */
  let tt;function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,4200)}
  let sheetFn=null;
  function sheet(fn){sheetFn=fn;const b=$('#sheet');b.innerHTML='<button class="x" data-do="close" aria-label="Close">&times;</button>'+fn();b.hidden=$('#veil').hidden=false;b.scrollTop=0}
  const again=()=>{if(!sheetFn||$('#sheet').hidden)return;const b=$('#sheet'),y=b.scrollTop,f=document.activeElement?.id;b.innerHTML='<button class="x" data-do="close" aria-label="Close">&times;</button>'+sheetFn();b.scrollTop=y;if(f)document.getElementById(f)?.focus()};
  const close=()=>{$('#sheet').hidden=$('#veil').hidden=true;sheetFn=null};
  const btn=(label,act,x='',cls='')=>`<button class="b ${cls}" data-do="${act}" data-x="${esc(x)}">${label}</button>`;
  const sel=(id,opts,v)=>`<select id="${id}" data-ch="${id}">${opts.map(([k,l])=>`<option value="${esc(k)}"${k===v?' selected':''}>${esc(l)}</option>`).join('')}</select>`;
  const head=(t,c)=>`<h2 style="--cat-color:var(${c||'--ink'})">${esc(t)}</h2>`;
  const ago=t=>{const s=Math.round((now()-t)/1000);return s<60?s+' s ago':Math.round(s/60)+' min ago'};
  const at=t=>new Date(t).toLocaleTimeString('en-SG',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Singapore'});

  /* ---------- where am I: GPS, or a tap on the map ---------- */
  let spot=null,tap=null; // spot: a place tapped by hand, used until GPS is chosen again
  const here=()=>spot||(GPS.fix?{...GPS.fix,gps:1}:null);
  function whereBox(label='Your position'){
    const h=here();
    return`<div class="where"><b>${label}</b><span>${h?h.gps?`GPS, within ${h.acc} m, ${ago(h.t)}${now()-h.t>45e3?' (old: refresh it)':''}`:'Picked on the map':esc(GPS.error)||'Not set yet'}</span><div class="row">${btn(h?.gps?'Refresh GPS':'Use GPS','gps')}${btn('Pick on map','pick')}</div></div>`;
  }
  const act={};
  act.unlocked=()=>{if($('#upc').value.trim()!==code().player)return toast('That is not the player code for this phone.');const f=pending;pending=null;close();f?.()};
  act.forgot=()=>sheet(()=>head('Remove the codes?')+`<p>This removes both codes from this phone. Your game stays. Set them again under Round.</p>${btn('Remove the codes','uncode','','main')}${btn('Keep them','close')}`);
  act.uncode=()=>{pending=null;typed={};editing=false;store.set('code',{});close();render();toast('Codes removed from this phone.')};
  act.codes=()=>unlock('Enter it to change the codes.',()=>{editing=true;render()});
  act.savecodes=()=>{const game=$('#gc').value.trim(),player=$('#pc').value.trim();if(!game||!player)return toast('Fill in both codes.');document.activeElement?.blur();editing=false;typed={};store.set('code',{game,player});render();toast('Codes saved on this phone.')};
  act.gps=()=>{spot=null;GPS.start();if(GPS.fix&&now()-GPS.fix.t>45e3)GPS.fix=null;again()};
  act.pick=()=>{const f=sheetFn;wait('Tap your position on the map',p=>{spot={ll:p,acc:0,t:now()};sheet(f)})};
  function wait(msg,f){close();view('map');app?.hide();tap=f;toast(msg)}
  const tapped=p=>{if(!tap)return false;const f=tap;tap=null;f(p);return true};

  /* ---------- asking (seekers) ---------- */
  const COAST='<p class="note">Book rule: water that is less than 2 km wide on its way to the sea is not a coastline. The app counts every shore, the Johor Strait included, so agree this first.</p>';
  const qname=q=>`${CATS[Q[q].cat].n}: ${NAMES[q]}`;
  /* time to answer and the hider's cards, with repeats, house rules and the chalice counted in */
  const terms=(q,n)=>`<p class="terms"><b>${Game.limit({q},S.rules)/6e4} min</b> to answer<br>Hider: <b>${Game.reward({q,n,s:'open'},S.rules,[],chalice()).replace(/\.$/,'')}</b></p>`;
  let D=null; // the question being prepared
  function tile(q){
    if(S.role!=='hide'&&S.rules.off.includes(q)&&open()?.q!==q)return sheet(()=>head(qname(q),CATS[Q[q].cat].c)+'<p>The house rules block this question. Change that under Round.</p>');
    if(S.role==='hide'){D={q,hand:1};return sheet(handBody)}
    const o=open();if(o&&o.q!==q)return sheet(()=>head('One at a time')+`<p>${esc(name(o))} is still waiting for its answer.</p>${btn('Go to that question','entry',o.u,'main')}`);
    if(o)return entry(o.u);
    D={q};const k=Q[q].kind;if(k==='radar'&&!Q[q].x)D.r=3000;
    if(!GPS.fix&&!spot&&k!=='photo')navigator.permissions?.query({name:'geolocation'}).then(p=>{if(p.state==='granted')GPS.start()}).catch(()=>{});
    sheet(askBody);
  }
  /* the hider types in a question the seekers asked by voice, when no link arrives */
  const handQ=()=>Game.cleanQ({q:D.q,u:uid(),t:now(),m:mode(),n:cost(D.q),p:D.p,p2:D.p2,r:Q[D.q].x?undefined:D.r,line:D.line,st:D.st,near:D.near,end:S.round.end?1:0});
  function handBody(){
    if(!W)return head('Loading')+'<p>The map is still loading.</p>';
    const q=Q[D.q],k=q.kind,e=handQ(),names=[...W.stations].sort((a,b)=>a.n<b.n?-1:1).map(s=>[s.n,s.n]),m=D.p&&k==='place'?W.mine({q:q.id,p:D.p,near:D.near}):{};
    const spotBox=(key,label)=>{const v=D[key+'n'];return`<label class="f">${label} ${sel('h-'+key,[['',D[key]&&!v?'Picked on the map':'Choose a station'],...names],v||'')}</label>${btn('Or pick it on the map','pickhand',key)}`};
    let h=head(qname(q.id),CATS[q.cat].c)+terms(q.id,cost(q.id))+'<p>You are hiding, so the seekers ask this one. Open their link, or paste it under Clues.</p><p class="note">No link? Talk to them, then fill in what they asked. It is saved on this phone only.</p>';
    if(q.id==='r-x')h+=`<label class="f">Distance in metres <input id="d-r" data-in="d-r" type="number" inputmode="numeric" min="50" max="200000" value="${D.r||''}"></label>`;
    if(k==='line')h+=`<label class="f">The line they are riding ${sel('d-line',[['','Choose'],...Object.entries(LINES)],D.line||'')}</label>`;
    if(k==='name')h+=`<label class="f">Their nearest station ${sel('d-st',[['','Choose'],...names],D.st||'')}</label>`;
    if(k==='thermo')h+=spotBox('p','Where they started')+spotBox('p2','Where they are now');
    else if(['place','near','edge','div','radar','tent'].includes(k))h+=spotBox('p','Where the seekers are');
    if(m.it){const l=W.lists[q.x].map(p=>({...p,d:Geo.dist(D.p,p.ll)})).sort((a,b)=>a.d-b.d).slice(0,8);h+=`<label class="f">Their nearest ${PLACE[q.x]} ${sel('d-near',l.map(p=>[p.k,`${p.n}, ${km(p.d)}`]),m.it.k)}</label>`}
    return h+btn('Next: my answer','handok','','main'+(e?'':' off'));
  }
  act.pickhand=key=>wait('Tap the place on the map',p=>{D[key]=p;D[key+'n']=D.near=null;sheet(handBody)});
  act.handok=()=>{const e=handQ();if(!e)return toast('Fill in the details first.');e.hand=1;incoming(e)};
  const draft=()=>{const h=here(),k=Q[D.q].kind,e={q:D.q};
    const was=D.redo&&S.log.find(x=>x.u===D.redo);
    if(k==='thermo'&&was){e.p=was.p;if(h)e.p2=h.ll}else if(k==='thermo'){if(S.thermo?.q===D.q){e.p=S.thermo.p;if(h)e.p2=h.ll}}else if(h&&k!=='photo')e.p=h.ll;
    if(D.r)e.r=D.r;if(D.near)e.near=D.near;
    if(k==='line'){const n=h&&Geo.nearest(h.ll,W.stations);e.line=D.line||(n&&Object.keys(LINES).find(l=>Game.onLine(n.it,l)))||'NS'}
    if(k==='name')e.st=D.st||(h&&Geo.nearest(h.ll,W.stations)?.it.n);
    return e};
  function askBody(){
    if(!W)return head('Loading')+'<p>The map is still loading.</p>';
    const q=Q[D.q],k=q.kind,e=draft(),m=e.p?W.mine(e):{},was=D.redo&&S.log.find(x=>x.u===D.redo),n=was?was.n||1:cost(q.id),ban=S.bans.includes(q.id);let h=head(`${CATS[q.cat].n}: ${q.id==='r-x'?'choose':NAMES[q.id]}`,CATS[q.cat].c);
    if(S.rules.off.includes(q.id))return h+'<p>The house rules block this question.</p>';
    if(ban)return h+`<p>A curse has banned this question.</p>${btn('Lift the ban','ban',q.id)}`;
    h+=terms(q.id,n);
    if(was)h+=`<p class="warn">This replaces the question you sent at ${at(was.t)}, on both phones. It does not cost extra.</p>`;
    if(clock().phase==='hiding')h+='<p class="warn">The hiding period is still running. Questions start after it.</p>';
    if(S.round.pauses.some(p=>p.b==null))h+='<p class="warn">The clock is paused.</p>';
    h+=curses().map(c=>`<p class="warn"><b>Curse: ${esc(c.n)}.</b> ${c.stop?Game.STOPS[c.stop]+'. ':''}${esc(what(c.n))} ${btn('Open it','cursesee',c.u,'link')}</p>`).join('');
    if(n>1&&!was)h+=`<p class="warn">Asked ${n===2?'once':n-1+' times'} already, so it now costs ${n===2?'double':n===3?'triple':n+' times as much'}.</p>`;
    if(k==='thermo'&&!e.p)return h+`<p>Start here, travel at least ${km(q.x)} in a straight line, then ask.</p>${whereBox()}${btn('Start the thermometer here','thermo',q.id,'main'+(here()?'':' off'))}`;
    if(q.id==='r-x')h+=`<label class="f">Distance in metres <input id="d-r" data-in="d-r" type="number" inputmode="numeric" min="50" max="200000" value="${D.r||''}"></label>`;
    if(k==='line')h+=`<label class="f">The line you are riding ${sel('d-line',Object.entries(LINES),e.line)}</label><p class="note">Ask only while you are on a moving train that stops there.</p>`;
    if(k==='name')h+=`<label class="f">Your nearest station ${sel('d-st',[...W.stations].sort((a,b)=>a.n<b.n?-1:1).map(s=>[s.n,s.n]),e.st)}</label>`;
    let ok=true;
    if(k==='thermo'){
      const d=e.p2?Geo.dist(e.p,e.p2):0;h+=`<p class="big">${km(d)} <small>of ${km(q.x)}</small></p>`;if(d<q.x){h+=`<p class="warn">You need ${km(q.x-d)} more.</p>`;ok=false}
      if(!was)h+=btn('Cancel this thermometer','unthermo');
    }
    if(k==='place'&&m.it){const l=W.lists[q.x].map(p=>({...p,d:Geo.dist(e.p,p.ll)})).sort((a,b)=>a.d-b.d).slice(0,8);
      h+=`<label class="f">Your nearest ${PLACE[q.x]} ${sel('d-near',l.map(p=>[p.k,`${p.n}, ${km(p.d)}`]),m.it.k)}</label><p class="note">Check it against your map app. Wrong list? ${btn('Edit the places','places',q.x,'link')}</p>`}
    if(k==='near'&&m.it)h+=`<p>Your nearest: <b>${esc(m.name)}</b>, ${km(m.d)}. ${PLACE[q.x]&&q.x!=='rail'?btn('Edit the places','places',q.x,'link'):''}</p>`;
    if(k==='edge'&&m.d!=null)h+=`<p>You are <b>${km(m.d)}</b> from the nearest ${q.x==='intl'?'international border (Malaysia or Indonesia)':q.x==='coast'?'coastline':q.x==='area'?'planning area border':'region border'}.</p>`;
    if(q.x==='coast')h+=COAST;
    if(k==='div'&&m.name)h+=`<p>You are in <b>${esc(m.name)}</b>.</p>`;if(m.lost)h+='<p class="warn">You are not inside any area on this map.</p>';
    if(k==='tent'&&m.list)h+=`<p>${m.list.length} within 2 km: ${esc(m.list.map(p=>p.n).join(', '))}. ${btn('Edit the places','places',q.x,'link')}</p>`;
    if(m.none)h+=`<p class="warn">${k==='tent'?'None within 2 km of you':'None inside the game border'}, so the answer will be null. It still counts as asked and the hider still draws.</p>`;
    if(k==='hand')h+='<p class="note">The app has no map data for this one. Agree the answer yourselves; it is noted without shading.</p>';
    if(k==='radar'&&e.p&&(q.x||e.r)>Math.max(...W.stations.map(s=>Geo.dist(e.p,s.ll)))+S.rules.zone)h+='<p class="warn">Always yes here: every hiding zone is closer than that.</p>';
    if(k==='photo'){const c=$(`[data-q="${q.id}"]`);h+=[...c.querySelectorAll('.rule')].map(r=>`<p class="note">${r.innerHTML}</p>`).join('')}
    else h+=whereBox();
    const pos=k==='photo'||here();
    h+=`<div class="ask">${esc(text(e))}</div>${btn('Send to the hider','ask','send','main'+(pos&&ok&&!halt()?'':' off'))}${btn('Already asked another way','ask','say',pos&&ok&&!halt()?'':'off')}`;
    if(!pos)h+='<p class="note">Set your position first. The hider gets it with every question.</p>';
    return h+btn('Banned by a curse','ban',q.id,'link')+btn('What do these buttons do?','help','ask','link');
  }
  act.thermo=q=>{const h=here();if(!h)return toast('Set your position first.');save(s=>s.thermo={q,p:h.ll,t:now()});close();view('map');toast('Thermometer started. Tell the hider you have begun.')};
  act.unthermo=()=>{save(s=>s.thermo=null);close()};
  act.ask=how=>{
    const h=here(),k=Q[D.q].kind,e=draft();if(k!=='photo'&&!h)return toast('Set your position first.');
    const re=D.redo,was=re&&S.log.find(x=>x.u===re);if(open()&&open().u!==re)return toast('Another question is still waiting.');
    const n={...e,u:uid(),t:now(),s:'open',m:mode(),n:was?was.n||1:cost(D.q)};if(h&&k!=='photo')n.acc=h.acc;if(S.round.end)n.end=1;if(!n.p)delete n.p;
    save(s=>{if(was){s.log=s.log.filter(x=>x.u!==re);s.gone=[...s.gone,re].slice(-5)}s.log.push(n);if(k==='thermo'&&!was)s.thermo=null});D.redo=null;if(how==='send')send(n);entry(n.u);
  };
  const link=(k,o)=>{const g=code().game;return location.origin+location.pathname+'#'+k+'='+Game.enc(g?{...o,g:Game.tag(g)}:o)};
  /* what the chat shows: the question or answer laid out like a card, so the chat itself is a log */
  const MARK={matching:'⬛',measuring:'🟩',thermometer:'🟨',radar:'🟧',tentacles:'🟪',photos:'🟦'};
  const reply=e=>e.s==='veto'?'Veto':e.s==='random'?'Randomize: ask another':Game.said(e,W);
  function facts(e,changed){
    const ans=e.s!=='open',l=[ans?`Asked ${at(e.t)}, answered ${at(e.ta)}`:`Asked ${at(e.t)}, answer within ${Game.limit(e,S.rules)/6e4} min`];
    if(!ans&&e.n>1)l.push(`Asked ${e.n} times, so it costs ${e.n} times as much`);
    if(ans&&e.s!=='random')l.push(changed?'Answer changed. No new cards.':'Hider: '+Game.reward(e,S.rules,S.round.pauses,chalice(e)));
    return l;
  }
  const card=(e,changed)=>{const ans=e.s!=='open',[when,...more]=facts(e,changed);return[`${MARK[Q[e.q].cat]} ${name(e).toUpperCase()}`,`❓ ${text(e)}`,...(ans?[`➡️ ${reply(e).toUpperCase()}`]:[]),`🕒 ${when}`,...more.map(x=>`🃏 ${x}`),'',ans?'Tap to log the answer:':'Tap to answer:'].join('\n')};
  async function picture(e,changed){
    const X=1080,P=72,c=document.createElement('canvas'),g=c.getContext('2d'),css=v=>getComputedStyle(document.documentElement).getPropertyValue(v).trim(),q=Q[e.q],col=css(CATS[q.cat].c)||'#1f2536',on=['thermometer','photos'].includes(q.cat)?'#1a1a1a':'#fff',B="'Archivo Black','Archivo',sans-serif",I="'Inter',sans-serif";
    const wrap=(s,f)=>{g.font=f;const out=[];let l='';for(const w of s.split(' ')){const n=l?l+' '+w:w;if(l&&g.measureText(n).width>X-2*P-80){out.push(l);l=w}else l=n}return[...out,l]};
    const T=[[wrap(NAMES[e.q]&&name(e).split(': ').slice(1).join(': ').toUpperCase(),'64px '+B),'64px '+B,76,'#1a1a1a'],[wrap(text(e),'500 46px '+I),'500 46px '+I,62,'#1a1a1a']],F=facts(e,changed).flatMap(x=>wrap(x,'500 34px '+I)),A=e.s==='open'?null:wrap(reply(e).toUpperCase(),'84px '+B);
    const H=40+170+T.reduce((n,[l,,h])=>n+l.length*h+34,40)+(A?A.length*96+80:0)+F.length*48+70+40;c.width=X;c.height=H;
    g.fillStyle='#f3f1ee';g.fillRect(0,0,X,H);g.beginPath();g.roundRect(40,40,X-80,H-80,36);g.fillStyle='#fff';g.fill();g.save();g.clip();g.fillStyle=col;g.fillRect(40,40,X-80,170);
    const sym=document.querySelector($(`#cat-${Object.keys(CATS).indexOf(q.cat)+1} .cat-icon use`)?.getAttribute('href')||'#none');let tx=P;
    if(sym)try{const im=new Image();im.src='data:image/svg+xml,'+encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="110" height="110" viewBox="${sym.getAttribute('viewBox')||'0 0 24 24'}" style="color:${on}" ${[...document.querySelector('.cat-icon svg').attributes].filter(a=>/^(fill|stroke)/.test(a.name)).map(a=>`${a.name}="${a.value}"`).join(' ')} fill="currentColor">${sym.innerHTML}</svg>`);await im.decode();g.drawImage(im,P,70,110,110);tx=P+140}catch{}
    g.restore();g.textBaseline='alphabetic';g.fillStyle=on;g.font='58px '+B;g.fillText(CATS[q.cat].n.toUpperCase(),tx,146);
    let y=250;for(const[l,f,h,k]of T){g.font=f;g.fillStyle=k;for(const s of l){y+=h*.8;g.fillText(s,P+8,y);y+=h*.2}y+=34}
    if(A){g.fillStyle=col;g.beginPath();g.roundRect(P,y,X-2*P,A.length*96+40,24);g.fill();g.fillStyle=on;g.font='84px '+B;g.textAlign='center';for(const s of A){y+=96;g.fillText(s,X/2,y)}g.textAlign='left';y+=80}
    g.font='500 34px '+I;g.fillStyle='#555';for(const s of F){y+=40;g.fillText(s,P+8,y);y+=8}
    const b=await new Promise(r=>c.toBlob(r,'image/png'));return new File([b],'hide-and-seek.png',{type:'image/png'});
  }
  async function share(msg,url,pic){
    const t=msg+'\n'+url;
    if(pic&&store.get('msg','text')==='pic')try{const files=[await picture(...pic)];if(navigator.canShare?.({files}))return await navigator.share({files,text:t})}catch(e){if(e.name==='AbortError')return}
    try{if(navigator.share)return await navigator.share({text:t})}catch(e){if(e.name==='AbortError')return}
    try{await navigator.clipboard.writeText(t);toast('Copied. Paste it into your chat.')}
    catch{sheet(()=>head('Copy this')+`<p>Copy it into your chat.</p><textarea readonly rows="7">${esc(t)}</textarea>`)}
  }
  function send(e){const{u,q,t,p,p2,r,line,st,near,acc,n,m,end}=e;share(card(e),link('q',{u,q,t,p,p2,r,line,st,near,acc,n,m,end,...(S.gone.length&&{x:S.gone})}),[e])}
  const sendAnswer=(e,changed)=>{const{u,s,ta,a,an}=e;return share(card(e,changed),link('a',{u,s,ta,...(s==='done'&&{a}),...(an&&{an})}),[e,changed])};
  act.redo=u=>{const e=S.log.find(e=>e.u===u),o=open();if(!e)return;if(o&&o.u!==u)return toast('Another question is still waiting. Finish that one first.');D={q:e.q,redo:u};if(e.r)D.r=e.r;sheet(askBody)};
  act.resend=u=>{const e=S.log.find(e=>e.u===u);if(e)send(e)};

  /* one question: waiting, or answered and open to correction */
  function entry(u){
    if(!S.log.some(e=>e.u===u))return close();
    sheet(()=>{
      const e=S.log.find(e=>e.u===u);if(!e||!W)return'<p>Gone.</p>';const q=Q[e.q],c=CATS[q.cat],m=e.p?W.mine(e):{};let h=head(name(e),c.c)+`<div class="ask">${esc(text(e))}</div>`;
      if(S.role==='hide'&&e.s==='open')return h+`<p>Asked at ${at(e.t)}. Not answered on this phone.</p>${btn('Answer it','reanswer',u,'main')}${btn('Remove this question','drop',u,'link')}${btn('What do these buttons do?','help','answer','link')}`;
      if(S.role==='hide')h+=`<p>You answered: <b>${esc(Game.said(e,W))}</b></p>${btn('Change my answer','reanswer',u,'main')}${e.hand?'':btn('Send the answer again','resendans',u)}`;
      else if(e.s==='open')h+=`<p>Asked at ${at(e.t)}. <b data-tick="due" data-u="${u}"></b></p>`;else h+=`<p>Answer: <b>${esc(Game.said(e,W))}</b>. ${esc(Game.reward(e,S.rules,S.round.pauses,chalice(e)))}</p>`;
      h+=`<p class="note">${e.s==='open'?'What did the hider say?':'Wrong, and you have talked about it? Tap the right answer. It changes this phone only.'}</p><div class="row wrap">`;
      const mark=a=>e.s==='done'&&e.a===a?'on':'';
      if(q.kind==='tent')h+=(m.list||[]).map(p=>btn(esc(p.n),'answer',u+'|'+p.k,mark(p.k))).join('')+btn('Not within reach','answer',u+'|out',mark('out'));
      else h+=c.yes.map(a=>btn(Game.WORD[a],'answer',u+'|'+a,'yn '+mark(a))).join('');
      h+=btn('Null: none on the map','answer',u+'|null',mark('null'))+btn('Vetoed','answer',u+'|veto',e.s==='veto'?'on':'');
      if(e.s==='open'&&S.role!=='hide')h+=btn('Randomized','random',u);
      h+='</div>';
      if(S.role!=='hide'&&!e.old)h+=`<p class="note">Sent the wrong thing?</p>${btn(e.s==='open'?'Send the link again':'Ask the hider to answer again','resend',u)}${btn('Change the question and ask again','redo',u)}`;
      return h+btn(e.s==='open'?'Asked by mistake: take it back':'Remove this question','drop',u,'link')+btn('What do these buttons do?','help',S.role==='hide'?'answer':'ask','link');
    });
  }
  act.entry=entry;
  act.answer=x=>{const[u,a]=x.split('|');close();save(s=>{const e=s.log.find(e=>e.u===u);if(!e)return;e.ta??=now();delete e.an;if(a==='veto'){e.s='veto';delete e.a}else{e.s='done';e.a=a}});after(u)};
  function after(u,lead=''){const e=S.log.find(e=>e.u===u);if(!e)return;const c=W?.clue(e);toast(`${lead}${Game.said(e,W)}. ${c?`${fits.length} of ${W.stations.length} stations left.`:'Noted. It rules nothing out.'}`)}
  act.drop=u=>{close();save(s=>{s.log=s.log.filter(e=>e.u!==u);if(s.role!=='hide')s.gone=[...s.gone,u].slice(-5)});toast('Removed. Undo is under Clues.')};
  act.ban=q=>{close();save(s=>s.bans=s.bans.includes(q)?s.bans.filter(x=>x!==q):[...s.bans,q])};
  /* the hider's Randomize card: this question goes back unasked, chance picks another from its category */
  act.random=u=>{
    const e=S.log.find(e=>e.u===u);if(!e)return;const l=ORDER[Q[e.q].cat].filter(q=>q!==e.q&&q!=='r-x'&&(S.rules.size==='medium'||!Q[q].medium)&&!S.bans.includes(q)&&!S.rules.off.includes(q)&&!Game.times(S.log,q));
    save(s=>{s.log=s.log.filter(x=>x.u!==u);s.powers.push({n:'Randomize',t:now()})});if(!l.length){close();return toast('No unasked question left in that category.')}
    const q=l[crypto.getRandomValues(new Uint32Array(1))[0]%l.length];tile(q);toast(`Chance picked ${NAMES[q]}. Ask it now.`);
  };

  /* ---------- answering (hider) ---------- */
  let I=null; // the question that came in
  function incoming(e){
    const gone=e.x&&S.log.filter(x=>e.x.includes(x.u));if(gone?.length){save(s=>s.log=s.log.filter(x=>!e.x.includes(x.u)));e.swap=1}
    I=e;if(!e.p||!here())navigator.permissions?.query({name:'geolocation'}).then(p=>{if(p.state==='granted')GPS.start()}).catch(()=>{});
    sheet(answerBody);
  }
  const myStation=()=>W?.stations.find(s=>s.n===S.station);
  function answerBody(){
    if(!W)return head('Loading')+'<p>The map is still loading.</p>';
    const e=I,q=Q[e.q],c=CATS[q.cat],st=myStation(),byStation=e.m==='station',h0=byStation?st&&{ll:st.ll,acc:0}:here();
    let h=head(name(e),c.c)+`<div class="ask">${esc(text(e))}</div><p>Asked at ${at(e.t)}. <b data-tick="in"></b>${e.p?` ${btn('See the seekers on the map','see','','link')}`:''}</p>${terms(e.q,e.n)}`;
    if(e.swap)h+='<p class="warn">The seekers took back a question you had answered. If you drew cards for it, do not draw again for this one.</p>';
    if(S.rules.off.includes(q.id))h+='<p class="warn">Your house rules block this question. You can ignore it.</p>';
    if(e.n>1)h+=`<p class="note">Asked ${e.n} times now, so you draw ${e.n} times.</p>`;
    const done=S.log.find(x=>x.u===e.u&&x.s!=='open');if(done)h+=`<p class="warn">You already answered: ${esc(Game.said(done,W))}. Answering again replaces it.</p>`;
    const t=W.truth(e,h0?.ll,st),kinds=['line','name'].includes(q.kind);
    if(q.x==='coast')h+=COAST;
    if(byStation||kinds)h+=`<div class="where"><b>Your station</b><span>${st?esc(st.n):'Not chosen yet'}</span><div class="row">${btn(st?'Change it':'Choose it','station')}</div></div>`;
    if(!byStation&&!kinds&&!['hand','photo','never'].includes(q.kind)){h+=whereBox();if(st&&h0&&Geo.dist(h0.ll,st.ll)>S.rules.zone+GPSLACK)h+=`<p class="warn">You are ${km(Geo.dist(h0.ll,st.ll))} from ${esc(st.n)}, outside your hiding zone.</p>`}
    if(t.a){h+=`<p class="big">${esc(t.name||Game.WORD[t.a])}</p>${t.note?`<p>${esc(t.note)}</p>`:''}`;if(t.by<Math.max(GPSLACK,h0?.acc||0)&&!byStation)h+=`<p class="warn">Close call: only ${km(t.by)} from the dividing line, and GPS can be off by that much. Check it in your map app.</p>`}
    else h+=`<p class="note">${t.need==='you'?'Work this one out yourself, then tap the answer.':t.need==='station'?'Choose your station to get the answer.':'Set your position to get the answer.'}</p>`;
    if(!e.hand){const last=Math.floor(Game.due(e,S.rules,S.round.pauses)/6e4)*6e4,hm=t=>new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Singapore'});
      h+=`<div class="where"><b>When will you send it?</b><span>${e.sendAt?`${at(e.sendAt)}. Schedule it for then in your chat.${e.sendAt>Game.due(e,S.rules,S.round.pauses)?' That is late: no cards, and your clock stops.':''}`:'Now'}</span><div class="row">${e.sendAt?btn('Send now instead','sendat',''):last>now()?btn(`Last minute: ${at(last)}`,'sendat',hm(last)):''}<label class="f">Or a time <input id="an-at" data-ch="an-at" type="time" value="${e.sendAt?hm(e.sendAt):''}"></label></div></div>`}
    h+='<div class="row wrap">';const mk=(a,l)=>btn(t.a===a?(e.hand?'Save: ':'Send: ')+l:l,'reply',a,t.a===a?'main':'');
    if(q.kind==='tent'){const l=(W.mine(e).list||[]);h+=[...l.map(p=>[p.k,esc(p.n)]),['out','Not within reach']].sort((a,b)=>(b[0]===t.a)-(a[0]===t.a)).map(([a,l])=>mk(a,l)).join('')}
    else h+=[...c.yes].sort((a,b)=>(b===t.a)-(a===t.a)).map(a=>mk(a,Game.WORD[a])).join('');
    if(t.a==='null'||q.kind==='hand'||q.kind==='never')h+=mk('null','Null: none on the map');
    return h+btn('Play Veto','reply','veto')+(e.hand?'':btn('Play Randomize','reply','random'))+`</div><p class="note">${e.hand?'Nothing is sent. Tell the seekers the answer yourself.':'Your position stays on this phone. Only the answer is sent.'}</p>`+btn('What do these buttons do?','help','answer','link');
  }
  act.sendat=v=>{const t=v?Game.clockTime(v):null;if(v&&!t)toast('That time has already passed.');I.sendAt=t||undefined;again()};
  const GPSLACK=25;
  act.see=()=>{const e=I;close();view('map');map.setView([(e.p2||e.p)[1],(e.p2||e.p)[0]],15);seek.clearLayers();[e.p,e.p2].filter(Boolean).forEach((p,i)=>L.circleMarker([p[1],p[0]],{pane:'stations',radius:10,color:'#fff',weight:3,fillColor:'#e63329',fillOpacity:1}).bindTooltip(e.p2?i?'End':'Start':'Seekers',{permanent:true,direction:'top',className:'lbl sk'}).on('click',()=>sheet(answerBody)).addTo(seek));toast('Tap the red dot to go back to the question.')};
  act.reply=a=>{
    const e=I,prev=S.log.find(x=>x.u===e.u),s=a==='veto'||a==='random'?a:'done',ta=e.sendAt>now()?e.sendAt:prev?.ta<=now()?prev.ta:now(),place=s==='done'&&Q[e.q].kind==='tent'&&W.pick(Q[e.q].x,a)?.n,ans={u:e.u,s,ta,...(s==='done'&&{a}),...(place&&{an:place})};
    save(st=>{st.log=st.log.filter(x=>x.u!==e.u);if(s!=='random')st.log.push({...e,...ans});else st.powers.push({n:'Randomize',t:ta});if(e.end&&!st.round.end&&st.round.t0)st.round.end=e.t});
    const done={...e,...ans};close();if(!e.hand)sendAnswer(done,prev?.s==='done');
    if(s!=='random')setTimeout(()=>sheet(()=>head('Your cards',CATS[Q[e.q].cat].c)+`<p class="big">${prev?.s==='done'?'Answer changed. No new cards.':esc(Game.reward(done,S.rules,S.round.pauses,chalice(done)))}</p>${e.swap?'<p class="note">Skip this if you drew cards for the question they took back.</p>':''}${e.sendAt>now()?`<p>In your chat, schedule the message for <b>${at(e.sendAt)}</b>. It already says you answered then.</p>`:''}${e.hand?`<p>Tell the seekers: <b>${s==='veto'?'Veto':esc(Game.said(done,W))}</b>.</p>`:btn('Send the answer again','again','','main')}${btn('Close','close')}`),50);
    act.again=()=>sendAnswer(done,prev?.s==='done');
  };
  act.reanswer=u=>{const e=S.log.find(x=>x.u===u);if(!e)return;const{a,an,ta,s,x,swap,sendAt,...q}=e;if(ta>now())q.sendAt=ta;incoming(q)};
  act.resendans=u=>{const e=S.log.find(x=>x.u===u);if(e)sendAnswer(e)};
  act.station=()=>{const back=sheetFn;sheet(()=>head('Your hiding station')+`<p class="note">It stays on this phone.</p><label class="f">Station ${sel('my-st',[['','Choose'],...[...W.stations].sort((a,b)=>a.n<b.n?-1:1).map(s=>[s.n,s.n])],S.station||'')}</label>${btn('Done','stdone','','main')}`);act.stdone=()=>back?sheet(back):close()};
  act.hidehere=n=>{save(s=>s.station=n);app.hide();toast(n+' is your station. It stays on this phone.')};
  const stationExtra=s=>S.role==='hide'?S.station===s.n?'<p class="note"><b>Your hiding station.</b></p>':btn('Hide here','hidehere',s.n,'main'):out.has(s.n)?'<p class="note"><b>Ruled out by the clues.</b></p>':'';

  /* ---------- links coming in ---------- */
  function take(raw){
    const z=/#z=([\w-]{8,60000})/.exec(String(raw));if(z)return Game.unzip(z[1]).catch(()=>null).then(o=>opened(['','c'],o));
    const m=/[#?&]?([qasck])=([\w-]{8,60000})/.exec(String(raw).slice(String(raw).lastIndexOf('#')));let o=null;if(m)try{o=Game.dec(m[2])}catch{}
    return opened(m,o);
  }
  function opened(m,o){
    if(!o)return toast('That is not a link from this game.');
    const fit=Game.linkFits(code().game,o.g);
    if(fit!=='ok')return sheet(()=>head(fit==='need'?'Enter the game code first':'Not from this game')+`<p>${fit==='need'?'This link is from a game with a game code. Enter the same code under Round, then open the link again.':'This link does not carry your game code. Check both phones have the same one under Round, then send it again.'}</p>${btn('Open Round','view','round','main')}${btn('Close','close')}`);
    if(m[1]==='q'){const e=Game.cleanQ(o);if(!e)return toast('That question link is damaged. Ask for it again.');
      if(S.log.some(x=>x.u===e.u&&x.s==='open')&&S.role==='seek')return entry(e.u);
      if(S.role==='hide')return incoming(e);
      return sheet(()=>head('A question for the hider')+`<p>This phone is set to seeking. Are you the hider?</p>${btn('Yes, I am hiding','iam','hide','main')}${btn('No, I am seeking','close')}`),act.iam=()=>unlock('Enter it to switch this phone to hiding.',()=>{save(s=>s.role='hide');incoming(e)})}
    if(m[1]==='a'){const a=Game.cleanA(o),e=a&&S.log.find(x=>x.u===a.u);if(!a)return toast('That answer link is damaged. Ask for it again.');
      if(!e)return sheet(()=>head('Answer not matched')+'<p>This phone has no question that fits this answer. Open it in the browser you asked from, or tap the question under Clues and enter the answer by hand.</p>');
      if(a.s==='random')return act.random(a.u);
      if(a.s==='done'&&Q[e.q].kind!=='tent'&&![...CATS[Q[e.q].cat].yes,'null'].includes(a.a))return toast('That answer does not fit the question.');
      const was=e.s==='open'?'':Game.said(e,W),is=Game.said({...e,...a},W);
      close();save(s=>Object.assign(s.log.find(x=>x.u===a.u),{s:a.s,ta:a.ta},a.a?{a:a.a}:{},a.an?{an:a.an}:{}));view('map');return after(a.u,was&&was!==is?`Changed from ${was} to `:'')}
    if(m[1]==='c')return takeList(o);
    if(m[1]==='k')return takeCurse(o);
    const s=Game.cleanSetup(o,app.areaNames);if(!s)return toast('That rules link is damaged. Ask for it again.');
    sheet(()=>head('Rules from the other phone')+`<ul class="plain">${ruleLines(s.rules).map(l=>`<li>${l}</li>`).join('')}<li>Border: ${s.areas.length} planning areas</li>${s.t0?`<li>Round started at ${at(s.t0)}</li>`:''}</ul>${btn('Use these rules','usethem','','main')}${btn('Keep mine','close')}`);
    act.usethem=()=>{close();save(x=>{x.rules=s.rules;x.edits=s.edits;x.round=Game.joinRound(x.round,s.t0);if(s.t0){const n=x.log.length;x.log=x.log.filter(e=>e.t>=s.t0);if(x.log.length<n)x.bans=[];if(x.thermo?.t<s.t0)x.thermo=null}});store.set('size',s.rules.size);app.setPlay(s.areas);toast('Both phones now use the same rules.')};
  }
  /* the whole clue list from the other phone, for when the two have drifted apart */
  function takeList(o){
    if(!W)return toast('The map is still loading. Try again in a moment.');
    const l=Game.cleanLog(o.log);if(!l.length)return toast('That clue list is damaged. Ask for it again.');
    const bad=o.log.length-l.length,both=(a,b,ok)=>[...new Set([...a,...(Array.isArray(b)?b:[]).filter(ok)])],gone=both(S.round.gone,o.gone,n=>W.stations.some(s=>s.n===n)),bans=()=>both(S.bans,o.bans,q=>Object.hasOwn(Q,q)); // bans and old stations of both phones are kept
    /* the hider's list never holds the question still waiting here, so that one stays */
    const wait=()=>S.role==='seek'&&!l.some(e=>e.s==='open')?S.log.filter(e=>e.s==='open'&&!l.some(x=>x.u===e.u)):[];
    const line=(log,g)=>`${log.length} asked, ${W.left(log.filter(e=>!e.old),S.rules,g).length} stations left`;
    sheet(()=>head('Clues from the other phone')+`<ul class="plain"><li>Theirs: <b>${line(l,gone)}</b>${o.t>0?`, sent at ${at(o.t)}`:''}</li><li>Yours now: <b>${line(S.log,S.round.gone)}</b></li></ul>${o.t<S.round.t0-6e5?'<p class="warn">This list is from before this round started.</p>':''}${bad?`<p class="warn">${bad} of their questions could not be read and will be missing.</p>`:''}${wait().length?'<p class="note">Your waiting question stays.</p>':''}<p>Their list replaces yours. Undo is under Clues.</p>${btn('Use their clues','uselist','','main')}${btn('Keep mine','close')}`);
    act.uselist=()=>{close();save(s=>{s.log=[...l,...wait()];s.bans=bans();s.round.gone=gone});view('clues');toast(`Clues replaced. ${fits.length} of ${W.stations.length} stations left.`)};
  }
  /* packed small, because Telegram cuts a message at 4,096 characters */
  act.sendlist=async()=>{const log=Game.cleanLog(S.log).map(e=>{for(const k of['p','p2'])if(e[k])e[k]=e[k].map(v=>+v.toFixed(6));return e});if(!log.length)return toast('There are no clues to send yet.');share(`Hide and seek: all ${log.length} clues. Open this to replace the clues on your phone.`,await listLink({t:now(),log,bans:S.bans,gone:S.round.gone}))};
  const listLink=async o=>{const g=code().game;if(g)o.g=Game.tag(g);try{return location.origin+location.pathname+'#z='+await Game.zip(o)}catch{return link('c',o)}};
  act.clearclues=()=>sheet(()=>head('Clear all clues?')+`<p>This removes every question and answer from this phone, so the map is clear again. The clock, the rules and the other phone do not change.</p><p class="note">Questions then count as never asked here. Undo is under Clues.</p>${btn('Clear them','clearok','','main')}${btn('Keep them','close')}`);
  act.clearok=()=>{close();save(s=>{s.log=[];s.bans=[];s.thermo=null});toast('Clues cleared on this phone.')};
  /* ---------- curses, and the hider's Move: one phone logs it and tells the other ---------- */
  let C=null; // the curse being logged
  const ticks=(c,l,on,ch)=>`<p class="lab">${CATS[c].n}</p><div class="ticks">${l.map(q=>`<label><input type="checkbox" data-ch="${ch}" data-k="${q}"${on.includes(q)?' checked':''}> <span>${esc(NAMES[q])}</span></label>`).join('')}</div>`;
  const curseBody=()=>{
    const two=C.stop&&curses().some(c=>c.stop);
    let h=head('Log a curse')+`<label class="f">Which curse ${sel('cu-n',[['','Choose'],...Object.keys(Game.CURSES).map(n=>[n,n]),['Our own curse','Our own curse']],C.n)}</label>`;
    if(!C.n)return h;
    const fx=Game.FX[C.n],late=fx?.noEnd&&clock().phase==='end';
    if(fx)h+=`<p>${esc(what(C.n))}</p><p class="terms"><b>Price:</b> ${esc(fx.cost)}${C.stop?`<br><b>${Game.STOPS[C.stop]}</b>`:''}${C.min?`<br>Lasts <b>${C.min} min</b>`:''}</p>`;
    if(Game.CURSES[C.n])h+=`<p class="note">${esc(Game.CURSES[C.n])}</p>`;
    if(late)h+='<p class="warn">This curse cannot be played in the end game.</p>';
    if(C.n==='Drained Brain')return h+`<p>Tick the three questions, each from a different category. <b>${C.b.length} ticked.</b></p>`+Object.keys(ORDER).map(c=>{const l=inSize(c).filter(q=>!S.bans.includes(q));return l.length?ticks(c,l,C.b,'cu-b'):''}).join('')+btn('Log it and tell the other phone','cursego','','main'+(C.b.length?'':' off'));
    if(!fx||C.edit)h+=`<label class="f num"><span>Time limit, if the card has one</span><input id="cu-min" data-ch="cu-min" type="number" inputmode="numeric" min="1" max="600" value="${C.min||''}"> min</label><label class="f">Until it is cleared, the seekers ${sel('cu-stop',[['','may ask and ride'],['ask','may not ask questions'],['ride','may not take trains'],['both','may not ask or take trains']],C.stop)}</label>`;
    if(two)h+='<p class="warn">Another curse already stops questions or trains. Only one of those may be active at a time.</p>';
    return h+btn('Log it and tell the other phone','cursego','','main'+(late?' off':''))+(fx&&!C.edit?btn('My card says something else','curseedit','','link'):'');
  };
  act.curseedit=()=>{C.edit=1;again()};
  const pickCurse=n=>{const fx=Game.FX[n];C={n,stop:fx?.stop||'',min:fx?.min?.[big()]||'',b:[]}};
  /* power-ups played: vetoes and moves are already in the game, the rest are noted */
  const played=()=>[...S.powers,...S.log.filter(e=>e.s==='veto').map(e=>({n:'Veto',t:e.ta,x:name(e)})),...S.round.pauses.filter(p=>p.why==='move').map(p=>({n:'Move',t:p.a}))].sort((a,b)=>b.t-a.t);
  const item=(n,txt,tag,cls,doit,x)=>`<li><button data-do="${doit}" data-x="${esc(x)}"><span>${esc(n)}<small>${esc(txt)}</small></span><b class="${cls}">${tag}</b></button></li>`;
  const cardsBody=()=>{
    const on=curses(),pw=played(),times=n=>n>1?`Played ×${n}`:n?'Played':'';
    return head('Curses and power-ups')+`<p class="note">Tap one to log it or read more. If your card says something else, the card decides.</p><p class="lab">Power-ups</p><ol class="log">${Object.entries(Game.POWERS).map(([n,t])=>item(n,t,times(pw.filter(p=>p.n===n).length),'','power',n)).join('')}</ol><p class="lab">Curses</p><ol class="log">${Object.keys(Game.CURSES).map(n=>{const t=what(n);const all=S.curses.filter(c=>c.n===n),a=on.find(c=>c.n===n);return item(n,t,a?'Active':times(all.length),a?'open':'',a?'cursesee':'curse',a?a.u:n)}).join('')}</ol>`};
  act.cards=()=>sheet(cardsBody);
  act.power=n=>sheet(()=>{const hand=!['Veto','Randomize','Move'].includes(n),l=played().filter(p=>p.n===n),c=clock();
    return head(n)+`<p>${esc(Game.POWERS[n])}</p>${l.map(p=>`<p class="note">Played at ${at(p.t)}${p.x?`, on ${esc(p.x)}`:''}.</p>`).join('')}${hand&&S.role==='hide'&&running()?btn('I played this card','powerlog',n,'main')+'<p class="note">Noted on this phone only. The seekers do not need to know.</p>':''}${n==='Move'&&c.phase==='seeking'&&!c.open?btn('Play Move','move','','main'):''}${hand&&l.length?btn('Remove the last one','powerdrop',n,'link'):''}${btn('Back to the list','cards')}`});
  act.powerlog=n=>{save(s=>s.powers.push({n,t:now()}));act.cards();toast(n+': noted.')};
  act.powerdrop=n=>{save(s=>{const i=s.powers.findLastIndex(p=>p.n===n);if(i>=0)s.powers.splice(i,1)});act.cards()};
  act.curse=n=>{if(!running())return toast('Start the round first.');pickCurse(n||'');sheet(curseBody)};
  const setCurse=c=>save(s=>{s.curses=[...s.curses.filter(x=>x.u!==c.u),c];if(c.b)s.bans=[...new Set([...s.bans,...c.b])]});
  const tellCurse=c=>share([`🟥 CURSE: ${c.n.toUpperCase()}${c.bonus?'':c.done?' IS DONE':''}`,...(c.done||c.bonus?[]:[c.b?`Banned: ${c.b.map(qname).join('; ')}`:what(c.n)].filter(Boolean)),...(c.stop&&!c.done&&!c.bonus?[`⛔ ${Game.STOPS[c.stop]}`]:[]),`🕒 ${c.bonus?at(now()):c.done?`Done at ${at(c.done)}`:`Played ${at(c.t)}${c.min?`, lasts ${c.min} min`:''}`}`,...(c.bonus?[`🎁 Hider wins ${c.bonus} min`]:[]),'','Tap to log it:'].join('\n'),link('k',c));
  act.cursego=()=>{const c=Game.cleanK({u:uid(),t:now(),n:C.n,min:+C.min||undefined,stop:C.stop,b:C.n==='Drained Brain'?C.b:[]});if(!c)return toast('Choose the curse first.');if(c.b)c.done=c.t;close();setCurse(c);toast(c.b?'Those questions are banned on this phone.':'Curse logged.');tellCurse(c.b?{...c,done:undefined}:c)};
  act.cursesee=u=>sheet(()=>{const c=S.curses.find(c=>c.u===u);if(!c)return'<p>Gone.</p>';const on=curses().some(x=>x.u===u),fx=Game.FX[c.n],win=fx?.bonus?.[big()];
    return head(c.n)+`<p>Played at ${at(c.t)}. <b>${c.b?'Questions banned':on?c.min?`<span data-tick="curse" data-u="${u}"></span>`:'Active until cleared':'Over'}</b></p><p>${esc(what(c.n))}</p>${Game.CURSES[c.n]?`<p class="note">${esc(Game.CURSES[c.n])}</p>`:''}${c.b?`<p>${c.b.map(qname).map(esc).join('; ')}. Lift one under Clues.</p>`:''}${c.stop&&on?`<p class="warn">${Game.STOPS[c.stop]}.</p>`:''}${c.b?'':fx?`${on?btn((fx.ok||(fx.stop?'They have done it':'It is over'))+': tell the other phone','cursedone',u,'main'):''}${win?c.bonus?`<p class="big">Hider won ${c.bonus} min</p>${btn('Take the minutes back','cursebonus',u+'|0','link')}`:btn(`${fx.why}: hider wins ${win} min`,'cursebonus',u+'|'+win):''}`:`<label class="f num"><span>Minutes the hider won, if any</span><input id="cu-bonus" type="number" inputmode="numeric" min="0" max="600" value="${c.bonus||''}"> min</label>${btn(c.done?'Save the minutes':'It is over: tell the other phone','cursedone',u,'main')}`}${c.done?'':btn('Send it again','cursesend',u)}${btn('Logged by mistake: remove it','cursedrop',u,'link')}`});
  act.cursedone=u=>{const c={...S.curses.find(c=>c.u===u)},i=$('#cu-bonus'),b=+i?.value;c.done??=now();if(i){delete c.bonus;if(b>0&&b<=600)c.bonus=b}close();setCurse(c);toast(c.stop?'Done. They may go on.':'Curse over.');tellCurse(c)};
  /* minutes the card promises, for example when the egg cracks, long after the questions are open again */
  act.cursebonus=x=>{const[u,b]=x.split('|'),c={...S.curses.find(c=>c.u===u)};if(+b)c.bonus=+b;else delete c.bonus;close();setCurse(c);toast(+b?`The hider wins ${b} min. It is added at the end.`:'Minutes taken back on this phone.');if(+b)tellCurse(c)};
  act.cursesend=u=>tellCurse(S.curses.find(c=>c.u===u));
  act.cursedrop=u=>{close();save(s=>{const c=s.curses.find(c=>c.u===u);if(c?.b)s.bans=s.bans.filter(q=>!c.b.includes(q));s.curses=s.curses.filter(c=>c.u!==u)});toast('Removed on this phone. Undo is under Clues.')};
  const moveNow=(n,t,min)=>save(s=>{s.log.forEach(e=>e.old=1);if(!s.round.gone.includes(n))s.round.gone.push(n);if(!s.round.pauses.some(p=>p.b==null))s.round.pauses.push({a:t,b:null,why:'move',...(min&&{min})});s.station=null;s.thermo=null});
  function takeCurse(o){
    if(!W)return toast('The map is still loading. Try again in a moment.');
    if(!running())return sheet(()=>head('No round is running')+'<p>Start the round on this phone first, or open the rules link from the other phone. Then open this link again.</p>');
    if('clk' in o){const v=Game.cleanClock(o);if(!v)return toast('That clock link is damaged. Ask for it again.');
      if(v.t<S.round.t0)return toast('That clock is from an earlier round.');
      const then=()=>v.p?v.clk:v.clk+Math.max(0,now()-v.t);
      act.clocktake=()=>{close();save(s=>s.round=Game.setClock(s.round,s.log,s.rules,then(),v.p,now()));view('round');toast('Both clocks now match.')};
      return sheet(()=>head('Set this clock?')+`<p>The other phone shows <b>${hms(then())}</b>${v.p?', paused':', running'}. This one shows ${hms(clock().run)}.</p>${btn('Match the other phone','clocktake','','main')}${btn('Keep mine','close')}`)}
    if(o.mv){const v=Game.cleanMove(o,W.stations.map(s=>s.n));if(!v)return toast('That link is damaged. Ask for it again.');
      if(v.t<S.round.t0-6e5)return toast('That Move is from an earlier round.');
      if(S.round.gone.includes(v.mv))return toast('This Move is already logged here.');
      if(S.round.pauses.some(p=>p.b==null))return sheet(()=>head('The clock is paused')+'<p>Tap Carry on under Round, then open this link again.</p>');
      if(open())return sheet(()=>head('One question is still open')+`<p>Log its answer or take it back. Then open this link again.</p>${btn('Go to that question','entry',open().u,'main')}`);
      act.movetake=()=>{close();moveNow(v.mv,v.t,v.min);toast('Shading cleared. The old station is out.')};
      return sheet(()=>head('The hider plays Move')+`<p>Old station: <b>${esc(v.mv)}</b>. Stay where you are and ask nothing${v.min?` for ${v.min} min`:' until the move is over'}. The clock is stopped.</p><p class="note">The shading clears, because the old answers no longer help.</p>${btn('Log the Move','movetake','','main')}${btn('Not now','close')}`)}
    const c=Game.cleanK(o);if(!c)return toast('That curse link is damaged. Ask for it again.');
    if(c.t<S.round.t0-6e5)return toast('That curse is from an earlier round.');
    if(c.b)c.done=c.t;setCurse(c);view('round');act.cursesee(c.u);toast(c.b?'Those questions are now banned here too.':c.bonus?`The hider wins ${c.bonus} min.`:c.done?'Done. You may go on.':'Curse logged.');
  }
  act.addhand=()=>{view('q');toast(S.role==='hide'?'Tap the question the seekers asked.':'Tap the question, set where you asked from, then tap "Already asked another way".')};
  function hash(){if(!app||!/^#[qasczk]=/.test(location.hash))return;const h=location.hash;history.replaceState(null,'',location.pathname+location.search);take(h)}
  addEventListener('hashchange',hash);
  act.paste=async()=>{let t=$('#paste')?.value.trim();if(!t)try{t=await navigator.clipboard.readText()}catch{}t?take(t):toast('Paste the link into the box first.')};

  /* ---------- clues page ---------- */
  function cluesPage(){
    const l=[...live()].reverse(),old=S.log.filter(e=>e.old),n=W?.stations.length||0;
    let h=`<section class="category"><div class="cat-title">${S.role==='hide'?'What the seekers know':'Stations left'}</div><p class="big">${W?fits.length:'…'} <small>of ${n}</small></p>`;
    if(W&&!fits.length)h+='<p class="warn">Nothing fits every answer. One of them is probably wrong: tap it to correct it.</p>';
    else if(W&&fits.length<=24)h+=`<p class="names">${fits.map(s=>esc(s.n)).join(' · ')}</p>`;
    h+=`<div class="row">${btn('Undo','undo','',S.undo.length?'':'off')}${btn('See the map','view','map')}</div></section>`;
    h+=`<section class="category"><label class="cat-title" for="paste">Link from the other phone</label><p class="note">Tapping it in your chat is enough. If it opens somewhere else, paste it here.</p><input id="paste" placeholder="Paste the link" autocomplete="off">${btn('Open it','paste')}</section>`;
    h+=`<section class="category"><div class="cat-title">Asked</div>${l.length?`<ol class="log">${l.map(row).join('')}</ol>`:'<p class="note">Nothing yet. Tap a question on the Questions page.</p>'}</section>`;
    h+=`<section class="category"><div class="cat-title">Fix the clues</div><p class="note">Link gone wrong? Talk to each other, then put it right here. To change one answer, tap it in the list above.</p><div class="row wrap">${btn('Add a question by hand','addhand')}${btn('Send all my clues','sendlist','',S.log.length?'':'off')}${btn('Clear all clues','clearclues','',S.log.length?'':'off')}</div><p class="note">"Send all my clues" makes the other phone match this one.</p></section>`;
    if(old.length)h+=`<section class="category"><div class="cat-title">Before the move</div><p class="note">These no longer shade the map, but they still count as asked.</p><ol class="log">${[...old].reverse().map(row).join('')}</ol></section>`;
    if(S.bans.length)h+=`<section class="category"><div class="cat-title">Banned</div><div class="row wrap">${S.bans.map(q=>btn(`${esc(CATS[Q[q].cat].n)}: ${esc(NAMES[q])}`,'ban',q)).join('')}</div><p class="note">Tap one to lift its ban.</p></section>`;
    return h;
  }
  const row=e=>`<li><button data-do="entry" data-x="${e.u}" style="--cat-color:var(${CATS[Q[e.q].cat].c})"><span>${esc(name(e))}${e.n>1?` <i>×${e.n}</i>`:''}<small>${at(e.t)}${e.s!=='open'&&Game.late(e,S.rules,S.round.pauses)?', answered late':''}</small></span><b class="${e.s}">${esc(Game.said(e,W))}</b></button></li>`;
  act.undo=undo;act.view=v=>{close();view(v)};act.close=close;

  /* ---------- round page ---------- */
  const ruleLines=r=>{const b=Game.base(r.size),f=(k,t)=>t+(r[k]!==b[k]?' <em>house rule</em>':'');return[`${r.size==='small'?'Small':'Medium'} game`,f('hide',`${r.hide} min to hide`),f('ans',`${r.ans} min to answer`),f('photo',`${r.photo} min for photos`),f('zone',`${km(r.zone)} hiding zone`),f('loc',r.loc==='gps'?'Answers from where the hider stands':'Answers from the hider\'s station until the end game'),f('bus',`Buses: ${r.bus}`),...(r.off.length?[`Blocked: ${r.off.map(qname).map(esc).join('; ')} <em>house rule</em>`]:[])]};
  function roundPage(){
    const c=clock(),r=S.rules,run=running(),lock=run?' disabled':'',seg=(id,opts,v,l='')=>`<div class="opts" role="group">${opts.map(([k,t])=>`<button data-do="${id}" data-x="${k}" aria-pressed="${k===v}"${l}>${t}</button>`).join('')}</div>`;
    const k=code();
    let h=`<section class="category"><div class="cat-title">Codes</div>`;
    h+=!editing&&k.game?`<p>Game code: <b>${esc(k.game)}</b>. Your player code is set: switching sides asks for it.</p>${btn('Change the codes','codes')}`
      :`<label class="f">Game code, the same on both phones <input id="gc" maxlength="20" autocomplete="off" autocapitalize="off" value="${esc(typed.gc??k.game)}"></label><label class="f">Your player code, only you know it <input id="pc" class="secret" maxlength="20" autocomplete="off" autocapitalize="off" value="${esc(typed.pc??k.player)}"></label>${btn('Save the codes','savecodes','','main')}`;
    h+=`</section><section class="category"><div class="cat-title">This phone is</div>${seg('role',[['seek','Seeking'],['hide','Hiding']],S.role)}`;
    if(S.role==='hide')h+=`<p>Your station: <b>${esc(S.station||'not chosen')}</b></p>${btn(S.station?'Change it':'Choose it','station')}`;
    h+=`</section><section class="category"><div class="cat-title">${{setup:'Round clock',hiding:'Hiding period',seeking:'Hidden for',end:'End game',found:'Found'}[c.phase]}</div><p class="big" data-tick="clock"></p>`;
    if(c.phase==='setup')h+=`<p class="note">Start it on both phones, or start it here and send the rules.</p>${btn('Start the hiding period','start','','main')}`;
    else if(!S.round.found){
      const p=S.round.pauses.find(p=>p.b==null);
      h+=`<p class="note" data-tick="why"></p><div class="row wrap">${p?btn(p.why==='move'?'The move is over':'Carry on','resume','','main'):btn('Pause','pause')}${c.phase==='hiding'?btn('Started 1 min earlier','shift','-1')+btn('Started 1 min later','shift','1'):''}${c.phase==='seeking'&&!p?btn('End game has begun','endgame')+btn('Hider plays Move','move'):''}${c.phase==='end'&&!p?btn('Not the end game yet','endgame'):''}</div>${c.phase!=='hiding'?btn('Set both clocks','setclock')+btn('Found the hider','found','','main'):btn('Cancel this round','cancel','','link')}`;
    }
    if(run)h+='<p class="note">Pause, end game and Found do not travel by link: tap them on both phones. Move and curses send a link.</p>';
    h+=`<div class="row"><label class="f check"><input type="checkbox" data-ch="chalice" ${S.chalice?'checked':''}> Overflowing Chalice: one extra card on every draw</label></div></section>`;
    {const on=new Set(curses().map(c=>c.u)),all=[...S.curses.map(c=>({t:c.t,h:`<li><button data-do="cursesee" data-x="${c.u}"><span>${esc(c.n)}<small>Curse, ${at(c.t)}${c.bonus?`, hider won ${c.bonus} min`:''}</small></span><b class="${on.has(c.u)?'open':''}">${c.b?'Banned':on.has(c.u)?c.min?`<span data-tick="curse" data-u="${c.u}"></span>`:'Active':'Over'}</b></button></li>`})),...played().map(p=>({t:p.t,h:`<li><button data-do="power" data-x="${esc(p.n)}"><span>${esc(p.n)}<small>Power-up, ${at(p.t)}${p.x?`, on ${esc(p.x)}`:''}</small></span><b>Played</b></button></li>`}))].sort((a,b)=>b.t-a.t);
      h+=`<section class="category"><div class="cat-title">Curses and power-ups</div>${all.length?`<ol class="log">${all.map(x=>x.h).join('')}</ol>`:'<p class="note">None played yet.</p>'}<div class="row wrap">${btn('See the full list','cards')}${run?btn('Log a curse','curse'):''}</div><p class="note">Curses and Move send a link to the other phone. Veto and Randomize are on the question itself.</p></section>`}
    if(S.runs.length){const best=S.runs.reduce((a,b)=>b.run+b.bonus*6e4>a.run+a.bonus*6e4?b:a);h+=`<section class="category"><div class="cat-title">Runs</div><ol class="log">${S.runs.map((x,i)=>`<li><button data-do="run" data-x="${i}"><span>${esc(x.n)}<small>${hms(x.run)} hidden, ${x.bonus} min in cards</small></span><b class="${x===best?'done':''}">${hms(x.run+x.bonus*6e4)}</b></button></li>`).join('')}</ol><p class="note">The longest single run wins. Runs are never added up.</p></section>`}
    h+=`<section class="category"><div class="cat-title">House rules</div>${run?'<p class="note">Locked while a round runs.</p>':''}${seg('size',[['small','Small'],['medium','Medium']],r.size,lock)}`;
    const b=Game.base(r.size),num=(k,l,u)=>`<label class="f num"><span>${l}${r[k]!==b[k]?' <em>house rule</em>':''}</span><input type="number" inputmode="numeric" data-ch="rule" data-k="${k}" value="${r[k]}"${lock}> ${u}</label>`;
    h+=num('hide','Hiding period','min')+num('ans','Time to answer','min')+num('photo','Time for photos','min')+num('zone','Hiding zone','m');
    h+=`<p class="lab">Location answers are about${r.loc!==b.loc?' <em>house rule</em>':''}</p>${seg('loc',[['gps','Where the hider stands'],['station','The station, until the end game']],r.loc,lock)}<p class="lab">Who may take buses${r.bus!==b.bus?' <em>house rule</em>':''}</p>${seg('bus',[['nobody','Nobody'],['hiders','Hiders'],['seekers','Seekers'],['both','Both']],r.bus,lock)}`;
    h+=`<p class="lab">Blocked questions${r.off.length?' <em>house rule</em>':''}</p>${btn(r.off.length?`${r.off.length} blocked`:'Block questions','blocks')}`;
    if(!run)h+=`<div class="row wrap">${btn('Back to the rulebook','rulebook')}${btn('Save as a set','saveset')}</div>`;
    if(S.sets.length)h+=`<p class="lab">Saved sets</p><div class="row wrap">${S.sets.map((s,i)=>btn(esc(s.n),'useset',i,run?'off':'')).join('')}</div>`;
    h+=`<p class="lab">Messages from this phone</p>${seg('msg',[['text','Text card'],['pic','Picture card']],store.get('msg','text'))}<p class="note">Both show the question or answer in the chat. Try the picture once first: the link must appear under it.</p>`;
    h+=`<p class="lab">Same rules on both phones</p>${btn('Send the rules to the other phone','sendrules','','main')}<p class="note">Sends the rules, the border, the place lists and the round's start time.</p></section>`;
    h+=`<section class="category"><div class="cat-title">Places that count</div><p class="note">From OpenStreetMap, so it can differ from your map app. Untick what does not count before you start.</p><div class="row wrap">${Object.keys(PLACE).filter(c=>c!=='rail').map(c=>btn(`${PLACE[c][0].toUpperCase()+PLACE[c].slice(1)} <i>${W?W.lists[c].length:''}</i>`,'places',c)).join('')}</div></section>`;
    return h;
  }
  act.role=v=>{if(v!==S.role)unlock(`Enter it to switch this phone to ${v==='hide'?'hiding':'seeking'}.`,()=>save(s=>s.role=v))};
  act.msg=v=>{store.set('msg',v);render()};
  act.start=()=>{const n=S.log.length;save(s=>Object.assign(s,{log:[],bans:[],thermo:null,chalice:0,round:{t0:now(),pauses:[],gone:[]},curses:[],powers:[]}));toast('The hiding period has started.'+(n?' Earlier questions are cleared; Undo is under Clues.':''))};
  act.shift=m=>save(s=>s.round.t0+=+m*6e4);
  act.setclock=()=>{const shown=hms(clock().run);sheet(()=>head('Set both clocks')+`<label class="f">Hidden for, as h:mm:ss <input id="ck" inputmode="text" autocomplete="off" value="${shown.split(':').length<3?'0:'+shown:shown}"></label><p class="note">Leave it as it is to send this phone's clock. The link also makes the other phone ${clock().open?'pause, like this one':'run, like this one'}.</p>${btn('Set it and tell the other phone','clockgo',shown,'main')}`)};
  act.clockgo=shown=>{
    const typed=$('#ck').value.trim(),same=typed===(shown.split(':').length<3?'0:'+shown:shown),ms=same?clock().run:Game.clockMs(typed);if(ms==null)return toast('Write it as 2:28:21.');
    const t=now(),p=clock().open;close();save(s=>s.round=Game.setClock(s.round,s.log,s.rules,ms,p,t));toast('Clock set to '+hms(ms)+'.');
    share([`⏱️ SET THE CLOCK: ${hms(ms)}${p?', PAUSED':''}`,`🕒 Sent ${at(t)}`,'','Tap to match this phone:'].join('\n'),link('k',{clk:ms,t,p:p?1:0}));
  };
  act.pause=()=>save(s=>s.round.pauses.push({a:now(),b:null}));
  act.resume=()=>save(s=>s.round.pauses.forEach(p=>p.b??=now()));
  act.endgame=()=>save(s=>{s.round.end?delete s.round.end:s.round.end=now()});
  act.cancel=()=>{save(s=>{s.round={pauses:[],gone:[]};s.curses=[];s.powers=[]});toast('Round cancelled. Undo is under Clues.')};
  act.move=()=>{if(open())return toast('Answer the open question first.');sheet(()=>head('Hider plays Move')+`<p>The hider throws away every card and names the old station. The clock stops and the seekers stay where they are until the move is over.</p><label class="f">Old station ${sel('mv',[...W.stations].sort((a,b)=>a.n<b.n?-1:1).map(s=>[s.n,s.n]),S.station||fits[0]?.n)}</label><label class="f num"><span>Time on the card</span><input id="mv-min" type="number" inputmode="numeric" min="1" max="600"> min</label><p class="note">With a time, both phones carry on by themselves when it ends. Without one, tap "The move is over" on both.</p>${btn('Start the move and tell the other phone','moved','','main')}`)};
  act.moved=()=>{const n=$('#mv').value,v=+$('#mv-min').value,min=v>0&&v<=600?v:undefined,t=now();close();moveNow(n,t,min);toast('Shading cleared. The old station is out.');share([`🟥 THE HIDER PLAYS MOVE`,`🚉 Old station: ${n}`,`🕒 ${at(t)}${min?`, ${min} min to move`:''}`,'⛔ Seekers: stay put and ask nothing','','Tap to log it:'].join('\n'),link('k',{mv:n,t,min}))};
  const won=()=>S.curses.reduce((n,c)=>n+(c.bonus||0),0);
  act.found=()=>{const t=now();sheet(()=>head('Found')+`<p class="big">${hms(Game.clock({...S.round,found:t},S.log,S.rules,t).run)}</p><label class="f">Who was hiding <input id="fn" maxlength="30" value="Run ${S.runs.length+1}"></label><label class="f num"><span>Time bonus cards in hand</span><input id="fb" type="number" inputmode="numeric" min="0" value="${won()}"> min</label>${won()?`<p class="note">Starts at ${won()} min, won from curses. Add the cards in hand to it.</p>`:''}${btn('Save the run','keep',t,'main')}<p class="note">The question list clears for the next round, and this phone swaps sides.</p>`)};
  act.keep=t=>{const n=$('#fn').value.trim()||'Run',b=Math.max(0,+$('#fb').value||0);close();save(s=>{s.runs.push({n,run:Game.clock({...s.round,found:+t},s.log,s.rules,+t).run,bonus:b});Object.assign(s,{log:[],bans:[],thermo:null,chalice:0,round:{pauses:[],gone:[]},curses:[],powers:[],station:null,role:s.role==='hide'?'seek':'hide'})});toast('Run saved. Undo is under Clues.')};
  act.run=i=>sheet(()=>{const x=S.runs[i];return x?head(x.n)+`<label class="f">Name <input id="rn" maxlength="30" value="${esc(x.n)}"></label><label class="f num"><span>Time bonus cards</span><input id="rb" type="number" inputmode="numeric" min="0" value="${x.bonus}"> min</label>${btn('Save','runsave',i,'main')}${btn('Remove this run','rundrop',i,'link')}`:''});
  act.runsave=i=>{const n=$('#rn').value.trim(),b=Math.max(0,+$('#rb').value||0);close();save(s=>{s.runs[i]={...s.runs[i],n:n||s.runs[i].n,bonus:b}})};
  act.rundrop=i=>{close();save(s=>s.runs.splice(+i,1))};
  const rule=f=>{if(running())return toast('The rules are locked while a round runs.');save(s=>{f(s);s.rules=Game.cleanRules(s.rules)});store.set('size',S.rules.size);world();app?.redraw()};
  act.size=v=>rule(s=>s.rules={...s.rules,size:v,hide:s.rules.hide===Game.base(s.rules.size).hide?Game.base(v).hide:s.rules.hide});
  act.loc=v=>rule(s=>s.rules.loc=v);act.bus=v=>rule(s=>s.rules.bus=v);
  const inSize=c=>ORDER[c].filter(q=>S.rules.size==='medium'||!Q[q].medium);
  act.blocks=()=>sheet(()=>{const off=S.rules.off,lock=running();return head('Block questions')+`<p class="note">${lock?'Locked while a round runs.':'A ticked question cannot be asked. Send the rules afterwards so both phones match.'}</p>`+Object.keys(ORDER).map(c=>{const l=inSize(c);return l.length?`<p class="lab">${CATS[c].n}</p>${lock?'':btn(l.every(q=>off.includes(q))?'Allow all':'Block all','blockcat',c,'link')}<div class="ticks">${l.map(q=>`<label><input type="checkbox" data-ch="block" data-k="${q}"${off.includes(q)?' checked':''}${lock?' disabled':''}> <span>${esc(NAMES[q])}</span></label>`).join('')}</div>`:''}).join('')+btn('Done','close','','main')});
  act.blockcat=c=>{const l=inSize(c),all=l.every(q=>S.rules.off.includes(q));rule(s=>s.rules.off=all?s.rules.off.filter(q=>!l.includes(q)):[...s.rules.off,...l]);again()};
  act.rulebook=()=>rule(s=>s.rules=Game.base(s.rules.size));
  act.saveset=()=>sheet(()=>head('Save these rules')+`<label class="f">Name <input id="sn" maxlength="30" value="Our rules"></label>${btn('Save','setsave','','main')}`);
  act.setsave=()=>{const n=$('#sn').value.trim()||'Our rules';close();save(s=>s.sets=[...s.sets.filter(x=>x.n!==n),{n,rules:s.rules}].slice(-8))};
  act.useset=i=>sheet(()=>{const s=S.sets[i];return s?head(s.n)+`<ul class="plain">${ruleLines(Game.cleanRules(s.rules)).map(l=>`<li>${l}</li>`).join('')}</ul>${btn('Use this set','setuse',i,'main')}${btn('Delete this set','setdrop',i,'link')}`:''});
  act.setuse=i=>{close();rule(s=>s.rules=Game.cleanRules(s.sets[i].rules))};act.setdrop=i=>{close();save(s=>s.sets.splice(+i,1))};
  act.sendrules=()=>share('Hide and seek: open this so both phones use the same rules.',link('s',{rules:S.rules,areas:[...app.play()],edits:S.edits,t0:running()?S.round.t0:undefined}));

  /* ---------- place lists ---------- */
  act.places=c=>{const back=sheetFn&&D?askBody:null;act.back=()=>back?sheet(back):close();const h=here();
    sheet(()=>head(PLACE[c])+`<p class="note">Inside the border only. Send the rules again after a change, so both phones match.</p><div class="ticks">${(W?.every[c]||[]).map(p=>({...p,d:h?Geo.dist(h.ll,p.ll):0})).sort((a,b)=>a.d-b.d||(a.n<b.n?-1:1)).map(p=>`<label><input type="checkbox" data-ch="tick" data-k="${esc(p.k)}" data-c="${c}" ${S.edits.off[c]?.includes(p.k)?'':'checked'}> <span>${esc(p.n)}${h?` <small>${km(p.d)}</small>`:''}</span></label>`).join('')||'<p>None inside the border.</p>'}</div><label class="f">Missing one? Name it <input id="pn" maxlength="60"></label>${btn('Then tap it on the map','addplace',c)}${btn('Done','back','','main')}`)};
  act.addplace=c=>{const n=$('#pn').value.trim();if(!n)return toast('Type its name first.');const b=act.back;wait(`Tap ${n} on the map`,p=>{save(s=>{(s.edits.add[c]??=[]).push([n,p])},false);world();render();act.places(c);act.back=b;toast(W.every[c].some(x=>x.k===Game.key(p))?n+' added.':n+' is outside the border, so it does not count.')})};

  /* ---------- drawing ---------- */
  let seek=null;
  function world(){if(app)W=Game.World(app.data,new Set(app.play()),S.edits)}
  let drawn='';
  function render(){
    if(W){fits=W.left(live(),S.rules,S.round.gone);const ok=new Set(fits.map(s=>s.n));out=new Set(W.stations.filter(s=>!ok.has(s.n)).map(s=>s.n));T.out=out;
      const sig=JSON.stringify([live().filter(e=>e.s==='done').map(e=>[e.q,e.a,e.p,e.p2,e.r,e.near,e.line,e.st]),S.edits,[...out],S.rules.zone,[...app.play()]]);if(sig!==drawn){drawn=sig;app.redraw();shadeLayer?.redraw()}}
    size(S.rules.size);
    $$('[data-q]').forEach(t=>{const q=t.dataset.q,es=S.log.filter(e=>e.q===q),l=es.at(-1),ban=S.bans.includes(q);t.classList.toggle('asked',!!l&&l.s!=='open');t.classList.toggle('wait',l?.s==='open');const off=S.rules.off.includes(q);t.classList.toggle('ban',ban||off);
      let b=t.querySelector('.tag');if(!b){b=document.createElement('span');b.className='tag';t.append(b)}
      b.textContent=off?'Blocked':ban?'Banned':!l?'':l.s==='open'?'Waiting':l.s==='veto'?'Vetoed':(Q[q].cat==='photos'?'Asked':Q[q].kind==='tent'?'Asked':l.a==='null'?'Null':Game.said(l,W))+(es.length>1?' ×'+es.length:'')});
    const v=(id,f)=>{const e=$(id),a=document.activeElement;if(e.contains(a)&&a.matches('input:not([type=checkbox])')&&a.value)return;e.innerHTML=f()};
    v('#clues',cluesPage);v('#round',roundPage);
    const b=$('#left'),n=live().length;b.hidden=!W;b.innerHTML=W?`<b>${fits.length}</b> of ${W.stations.length} stations left${n?`, ${n} asked`:''}`:'';
    tick();
  }
  function tick(){
    const mv=S.round.pauses.find(p=>p.b==null&&p.why==='move'&&p.min);if(mv&&now()>=mv.a+mv.min*6e4&&running()){save(s=>s.round.pauses.forEach(p=>{if(p.b==null)p.b=p.a+p.min*6e4}),false);toast('The move is over. The seekers may carry on.');return}
    const c=clock(),o=open(),n=now(),left=d=>d>0?hms(d)+' left':'late by '+hms(-d)+', clock stopped';let t='',time='';
    if(o)t=`${name(o)}, ${left(Game.due(o,S.rules,S.round.pauses,n)-n)}`;
    else if(S.thermo){const h=here();t=`Thermometer ${km(Q[S.thermo.q].x)}: ${h?km(Geo.dist(S.thermo.p,h.ll))+' from the start':'turn on GPS'}`}
    if(!t&&!c.open&&running()){const b=curses().find(x=>x.stop)||curses()[0];if(b){const e=Game.curseEnd(b,S.round.pauses,n);t=`Curse: ${b.n}${e?', '+hms(e-n):''}${halt()===b?', no questions':''}`}}
    if(c.phase!=='setup'){time=c.phase==='hiding'?hms(c.left):hms(c.run);t=t||(c.open?S.round.pauses.find(p=>p.b==null)?.why==='move'?'The hider is moving'+(mv?', '+hms(mv.a+mv.min*6e4-n)+' left':''):'Paused':{hiding:'Hiding period',seeking:'Hidden for',end:'End game',found:'Found'}[c.phase])}
    const s=$('#strip'),was=s.hidden;s.hidden=!t;$('#strip-text').textContent=t;$('#strip-time').textContent=time;s.classList.toggle('hot',!!o&&Game.late(o,S.rules,S.round.pauses,n));if(was!==s.hidden)fitBar();
    if(c.phase!==lastPhase){if(lastPhase==='hiding'&&c.phase==='seeking'){toast('Hiding period over. The seekers may start.');navigator.vibrate?.([300,150,300])}lastPhase=c.phase;if(!$('#view-round').hidden)$('#round').innerHTML=roundPage()}
    $$('[data-tick]').forEach(e=>{const k=e.dataset.tick;let v='';
      if(k==='curse'){const x=S.curses.find(x=>x.u===e.dataset.u),z=x&&Game.curseEnd(x,S.round.pauses,n);v=z>n?hms(z-n)+' left':'Time is up'}
      if(k==='clock')v=c.phase==='setup'?S.rules.hide+':00':c.phase==='hiding'?hms(c.left):hms(c.run);
      if(k==='why')v=c.waiting?'Stopped: an answer is late.':c.open?'Paused.':c.phase==='hiding'?'Until the seekers may start.':'';
      const q=k==='due'?S.log.find(x=>x.u===e.dataset.u):k==='in'?I:null;if(q)v=left(Game.due(q,S.rules,S.round.pauses,n)-n);
      if(e.textContent!==v)e.textContent=v});
  }
  let lastPhase=clock().phase;
  setInterval(()=>{if(!document.hidden)tick()},1000);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){render();again()}});

  /* shading: dark where an answer cannot be true. Big squares are filled at once; only the edge is worked out finely */
  let shadeLayer=null;
  function shade(){
    const Layer=L.GridLayer.extend({createTile(co){
      const c=document.createElement('canvas'),N=512,g=c.getContext('2d');c.width=c.height=N;
      const fs=W?live().map(e=>W.clue(e)).filter(x=>x?.f).map(x=>x.f):[];if(!fs.length)return c;
      const f=Geo.both(fs),a=map.unproject([co.x*256,co.y*256],co.z),b=map.unproject([co.x*256+256,co.y*256+256],co.z),[x0,y0]=Geo.xy([a.lng,a.lat]),[x1,y1]=Geo.xy([b.lng,b.lat]),k=(x1-x0)/N,ky=(y1-y0)/N;g.fillStyle='#1f2536';
      const go=(x,y,s)=>{const m=f(x0+(x+s/2)*k,y0+(y+s/2)*ky),r=s*k*.75;if(m>=r)return;if(m<-r||(s<=2&&m<0))return g.fillRect(x,y,s,s);if(s<=2)return;const h=s/2;go(x,y,h);go(x+h,y,h);go(x,y+h,h);go(x+h,y+h,h)};
      go(0,0,N);return c;
    }});
    return shadeLayer=new Layer({pane:'shade',minZoom:10,maxZoom:18,updateWhenZooming:false,keepBuffer:1});
  }

  /* ---------- events ---------- */
  document.addEventListener('click',e=>{const b=e.target.closest('[data-do]');if(b){if(b.classList.contains('off'))return toast(S.undo.length||b.dataset.do!=='undo'?'Not yet: see the note above.':'Nothing to undo.');return act[b.dataset.do]?.(b.dataset.x,b)}const t=e.target.closest('[data-q]');if(t)tile(t.dataset.q)});
  const putHand=(k,v)=>{D[k]=W.stations.find(s=>s.n===v)?.ll;D[k+'n']=v;D.near=null};
  const CH={'an-at':v=>act.sendat(v),'cu-n':v=>pickCurse(v),'cu-stop':v=>C.stop=v,'cu-min':v=>C.min=v,'cu-b':(v,t)=>C.b=t.checked?[...C.b,t.dataset.k]:C.b.filter(q=>q!==t.dataset.k),'d-line':v=>D.line=v,'d-st':v=>D.st=v,'d-near':v=>D.near=v,'h-p':v=>putHand('p',v),'h-p2':v=>putHand('p2',v),'my-st':v=>save(s=>s.station=v||null),chalice:(v,t)=>save(s=>s.chalice=t.checked?1:0),
    block:(v,t)=>rule(s=>s.rules.off=t.checked?[...s.rules.off,t.dataset.k]:s.rules.off.filter(q=>q!==t.dataset.k)),
    rule:(v,t)=>rule(s=>s.rules[t.dataset.k]=+v),tick:(v,t)=>{const{c,k}=t.dataset;save(s=>{const l=new Set(s.edits.off[c]||[]);t.checked?l.delete(k):l.add(k);s.edits.off[c]=[...l]},false);world();render()}};
  document.addEventListener('change',e=>{const k=e.target.dataset?.ch;if(k){CH[k]?.(e.target.value,e.target);if(!['tick','mv'].includes(k))again()}});
  document.addEventListener('input',e=>{if(['gc','pc'].includes(e.target.id))typed[e.target.id]=e.target.value;if(e.target.dataset?.in==='d-r'){const v=Math.round(+e.target.value);D.r=v>=50&&v<=2e5?v:null;if(D.hand)return $('[data-do=handok]').classList.toggle('off',!handQ());const a=$('.ask');if(a&&D.r)a.textContent=text(draft())}});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  $('#veil').onclick=close;$('#left').onclick=()=>view('clues');
  $('#strip').onclick=()=>{const o=open();o?entry(o.u):S.thermo?(D={q:S.thermo.q},sheet(askBody)):view('round')};
  GPS.subs.push(()=>{if(sheetFn&&[askBody,answerBody].includes(sheetFn)&&!$('#sheet').contains(document.activeElement?.closest('input,select')))again();tick()});

  /* offline copy, and a notice when a newer version is ready */
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').then(r=>{
    const had=!!navigator.serviceWorker.controller,offer=w=>{if(!had||!w)return;const b=$('#update');b.hidden=false;fitBar();b.onclick=()=>{navigator.serviceWorker.addEventListener('controllerchange',()=>location.reload(),{once:true});w.postMessage('update')}};
    offer(r.waiting);r.addEventListener('updatefound',()=>{const w=r.installing;w.addEventListener('statechange',()=>{if(w.state==='installed')offer(w)})});
  }).catch(()=>{});

  const state=()=>({role:S.role,phase:clock().phase,paused:running()&&S.round.pauses.some(p=>p.b==null),open:!!open()});
  const T={ui:{sheet,close,act,btn,head,state,current:()=>$('#sheet').hidden?null:sheetFn},out,shade,toast,world,tapped,stationExtra,zone:()=>S.rules.zone,size:()=>S.rules.size,locked:running,
    ready(a){app=a;seek=L.layerGroup().addTo(map);world();render();if(S.thermo)navigator.permissions?.query({name:'geolocation'}).then(p=>{if(p.state==='granted')GPS.start()}).catch(()=>{});hash();Help.offer()}};
  render();
  return T;
})();
