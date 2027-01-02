'use strict';
/* Help: what to do now, what each button does, a guided tour, and "tap a button to see what it does".
   One list feeds all of them. After renaming a button in track.js or index.html, check its line here. */
const Help=(()=>{
  const {sheet,close,act,btn,head,current,state}=Track.ui;
  const TABS={now:'Right now',rules:'Rules',map:'Map',q:'Questions',ask:'Asking',answer:'Answering',clues:'Clues',round:'Round'};
  /* [selector on the page or null, name on the button, what it does] */
  const LIST={
    /* the rulebook in our own words, metric. Distances were checked against the metric book */
    rules:[
      [null,'The game in short','One player hides near a station. The other looks for them by asking questions. Every answer earns the hider cards. When the hider is found, you swap. The longest single run wins; runs are never added up.'],
      [null,'Before you start','Agree the map, the trains that count, and areas to avoid. Both use the same map app. The hider takes the hider deck, the seeker takes the question book, and each keeps two dice. The seeker shares their live location with the hider.'],
      [null,'Hiding period','30 minutes in a small game, 60 in a medium one. The hider travels on foot or by the agreed transit. Wherever they are when time runs out becomes their hiding zone.'],
      [null,'Hiding zone','A circle of 500 m around one station. The hider may walk anywhere inside it until the end game, and may not leave it.'],
      [null,'Asking','One question at a time. The hider must answer truthfully within 5 minutes, or 10 for a photo. A late answer stops the hider\'s clock and earns no cards. Internet research is fine, but Google Street View is not.'],
      [null,'Asking again','The same question costs double the second time and triple the third. The hider draws and keeps once for each time, not all in one go.'],
      [null,'Nothing on the map','A place outside the game border does not exist. If there is none inside it, the answer is null. It still counts as asked and the hider still draws.'],
      [null,'Measuring distances','Straight line, to the icon on the map and not the edge of the place. On Google Maps a place counts if it has 5 reviews or more, unless you both agree otherwise.'],
      [null,'Cards for each answer','Matching and measuring: draw 3, keep 1. Radar and thermometer: draw 2, keep 1. Tentacles (medium only): draw 4, keep 2. Photos: draw 1. The hand limit is 6 cards.'],
      [null,'Time bonus cards','They only count if they are still in the hider\'s hand when found. Use the value for your game size.'],
      [null,'Veto and Randomize','Veto: no answer and no cards, but the question counts as asked. Randomize: chance picks another unasked question from the same category, and the first one stays unasked.'],
      [null,'Move','The hider throws away their whole hand, names the old station and travels to a new one. The time allowed is on the card. The clock stops, and the seeker stays put and asks nothing. Not allowed in the end game.'],
      [null,'Curses','Pay the cost on the card first. Only one curse at a time may stop the seeker from asking or riding. The seeker says when a curse is cleared.'],
      [null,'End game','It starts when the seeker is inside the hiding zone and off transit. The hider stops where they are and stays there. They may say they cannot answer if a photo would mean moving, and still draw.'],
      [null,'Hiding spot','Open to the public during all game hours, and within 3 m of a path or road on the map app. No homes or toilet stalls; avoid shops, where you could be asked to leave.'],
      [null,'Found','The seeker is within 2 m and has spotted the hider. The clock stops and the time bonus cards in hand are added.'],
      [null,'Next round','Up to 10 minutes to plan. Shuffle all cards back, swap the deck and the question book, and switch location sharing over. Start from the last hiding spot.'],
      [null,'Pausing','Pause whenever safety or comfort needs it. All timers stop, and both start again from the same spots.'],
      [null,'Our differences from the book','Air bases and airfields count as airports. The Johor Strait counts as coastline. Other changes are marked "house rule" under Round.']],
    map:[
      ['#strip','Bar under the tabs','The question waiting for an answer, or the round clock. Tap it to open that question or the clock.'],
      ['[data-layer=shade]','Clue shading','Dark parts of the map are ruled out by the answers so far.'],
      ['[data-layer=regions]','1 Regions','The 5 regions, for the 1st Division questions.'],
      ['[data-layer=areas]','2 Planning areas','The planning areas, for the 2nd Division questions.'],
      ['[data-layer=subzones]','3 Subzones','The subzones, for the 3rd Division question.'],
      ['[data-layer=stations]','Stations','White dots can still be the hider\'s station. Grey dots are ruled out.'],
      ['[data-layer=lines]','Lines','The MRT and LRT lines.'],
      ['[data-layer=zones]','500 m zones','A circle around each station still possible: the area the hider may stand in.'],
      ['#btn-gps','Target','Moves the map to where you are. Nothing is sent to the other phone.'],
      ['#btn-home','Corners','Shows the whole game area again.'],
      ['#btn-areas','Pencil','Changes the game border, one planning area at a time. Locked while a round runs.'],
      ['#left','Stations left','How many stations still fit every answer. Tap it for the list.'],
      ['#map','Tap a station','Shows its name, lines and divisions. Zoom in if the dots are crowded. When you are hiding, this is where you tap "Hide here".']],
    q:[
      ['.quick-nav','Round buttons at the bottom','Jump to a question category.'],
      ['.cat-head','Draw, pick and minutes','The cards the hider draws and keeps for an answer, and the time allowed to answer.'],
      ['[data-q]','A question','Seekers: tap it to ask. A label on it shows the last answer, or Waiting, Vetoed, Banned (by a curse) or Blocked (by your house rules).']],
    ask:[
      [null,'Use GPS / Pick on map','Sets where you are asking from. The hider receives this position with the question.'],
      [null,'Send to the hider','Opens your chat app with a link. The answer clock starts now.'],
      [null,'Already asked another way','Notes the question without sending a link. Use it if you asked by voice or text.'],
      [null,'Start the thermometer here','Marks your start. Travel the distance shown, then open the question again to ask it.'],
      [null,'Send the link again / Ask the hider to answer again','Sends the same question once more. Use it if the link was lost or the answer was wrong. It does not count as a second question.'],
      [null,'Change the question and ask again','Use it if you sent the wrong position or distance. The new question replaces the old one on both phones, at no extra cost.'],
      [null,'Randomized','Tap it when the hider plays Randomize. The app picks another question from the same category.'],
      [null,'Yes, No and the other answers','Enter the answer by hand, or correct a wrong one. It changes this phone only.'],
      [null,'Asked by mistake: take it back','Removes the question, so it does not count as asked. Use it if you picked the wrong question, then ask the right one.'],
      [null,'Banned by a curse','Marks the question as banned for this round. Tap it again under Clues to lift the ban.']],
    answer:[
      [null,'Use GPS / Pick on map','Sets where you stand, so the app can work out the answer. It stays on your phone.'],
      [null,'See the seekers on the map','Shows where they asked from. Tap the red dot to go back.'],
      [null,'When will you send it?','If you will schedule the message, pick that time first. The card and the clock then use the time you send it, not the time you prepared it. "Last minute" is the latest time that still earns cards.'],
      [null,'The red Send button','The answer the app worked out. Check it, tap it, then send the link in your chat.'],
      [null,'The other answers','Tap one of these instead if the app is wrong.'],
      [null,'Change my answer','Under Clues, tap a question you answered. Pick the right answer and send the new link; it replaces the old one on both phones.'],
      [null,'Send the answer again','Sends the same answer once more, if the seekers never got it.'],
      [null,'Yes, No and the other answers, under a question you answered','Corrects the answer on this phone only. Nothing is sent. Use it once you have both agreed by talking.'],
      [null,'Next: my answer','No link came? Tap the question on the Questions page, fill in where the seekers are, and the app works out your answer. Tell them yourself.'],
      [null,'Play Veto','You refuse to answer. The question still counts as asked, and you draw no cards.'],
      [null,'Play Randomize','The seekers must ask another question, picked by chance from the same category.'],
      [null,'Close call warning','You are so near the dividing line that GPS could be wrong. Check in your map app first.']],
    clues:[
      ['#clues [data-do=undo]','Undo','Takes back the last change on this phone.'],
      ['#clues [data-do=view]','See the map','Goes to the map with the shading.'],
      ['#paste,#clues [data-do=paste]','Link from the other phone','If tapping a link in your chat opens the wrong browser, copy the link, paste it here and tap "Open it".'],
      ['#clues [data-do=entry]','Asked','Every question so far. Tap one to ask it again, change your answer, or remove it.'],
      ['#clues [data-do=addhand]','Add a question by hand','For a question that was asked or answered by voice. It is noted on this phone only.'],
      ['#clues [data-do=sendlist]','Send all my clues','One link with every question and answer. The other phone can swap its list for this one. Use it when the two phones no longer match. The hider\'s station is never in it.'],
      ['#clues [data-do=clearclues]','Clear all clues','Empties the list on this phone so you can start the clues again. The clock keeps running. Undo brings them back.'],
      ['#clues [data-do=ban]','Banned','Questions banned by a curse. Tap one to lift its ban.']],
    round:[
      ['#gc','Game code','Any word you both agree on. Type the same one on both phones; links from another game are then refused.'],
      ['#pc','Your player code','Only you know it. This phone asks for it before it switches sides.'],
      ['#round [data-do=savecodes],#round [data-do=codes]','Save or change the codes','The codes stay on this phone. They stop accidents; they are not a strong lock.'],
      ['#round [data-do=role]','Seeking / Hiding','Which side this phone is on. It decides what the question screens show.'],
      ['#round [data-do=station]','Your station','The hider\'s station. It is never put in a link.'],
      ['#round [data-do=start]','Start the hiding period','Starts the round clock and clears questions from before. Tap it on both phones, or start here and then send the rules.'],
      ['#round [data-do=shift]','Started 1 min earlier / later','Corrects the start time, so both phones show the same clock.'],
      ['#round [data-do=pause],#round [data-do=resume]','Pause / Carry on','Stops and restarts the clock. Tap it on both phones.'],
      ['#round [data-do=endgame]','End game has begun','Tap it on both phones when the seekers are in the hiding zone and off transit. The hider then stays put.'],
      ['#round [data-do=setclock]','Set both clocks','Type the right time, or leave it, and send the link. The other phone then shows the same time, and is paused or running like this one.'],
      ['#round [data-do=move]','Hider plays Move','Stops the clock, clears the shading and rules out the old station. It sends a link, so the other phone does the same. Type the time on the card and both phones carry on by themselves.'],
      ['#round [data-do=curse]','Log a curse','Pick the curse. The app knows what it does, how long it lasts and what it stops, and the link puts it on the other phone. If it stops questions, asking is locked until you say they have done it.'],
      ['#round [data-do=cards]','See the full list','Every curse and power-up with a short reminder, and which ones are active or already played. Tap one to log it.'],
      ['#round [data-do=power]','A power-up in the list','Shows what it does and when it was played.'],
      ['#round [data-do=cursesee]','A curse in the list','Shows what it does and the time left. Tap it to say they have done it, or that the hider wins minutes, for example when the egg cracks.'],
      ['#round [data-do=found]','Found the hider','Ends the round. Tap it on both phones, add the time bonus cards and save the run. Each phone then swaps sides for the next round.'],
      ['#round [data-do=cancel]','Cancel this round','Clears the clock. Undo is under Clues.'],
      ['#round .f.check','Overflowing Chalice','Tick it while that curse is active: one extra card on every draw.'],
      ['#round [data-do=run]','Runs','Each saved run. The longest single run wins. Tap one to correct it.'],
      ['#round [data-do=size]','Small / Medium','Game size. Medium adds questions and a longer hiding period.'],
      ['#round .f.num','Times and zone','Your own times and zone size. Anything that differs from the rulebook is marked "house rule".'],
      ['#round [data-do=loc]','Location answers are about','Measure from where the hider stands (rulebook), or from their station until the end game.'],
      ['#round [data-do=bus]','Who may take buses','A reminder of what you agreed. The app does not check it.'],
      ['#round [data-do=blocks]','Block questions','Tick the questions nobody may ask in this game.'],
      ['#round [data-do=rulebook]','Back to the rulebook','Removes every house rule.'],
      ['#round [data-do=saveset],#round [data-do=useset]','Saved sets','Keeps these house rules under a name, to use again later.'],
      ['#round [data-do=msg]','Text card / Picture card','How your questions and answers look in the chat. Both carry the link. If the link is missing under a picture, go back to Text card and send it again.'],
      ['#round [data-do=sendrules]','Send the rules to the other phone','One link with the rules, the border, the places and the start time.'],
      ['#round [data-do=places]','Places that count','Untick a place that should not count, or add one that is missing. Then send the rules again.']]};
  const TAB_TIP={map:'The map, its layers and the shading.',q:'Every question you can ask.',clues:'What was asked, and what is left.',round:'Codes, sides, clock and house rules.'};

  /* ---------- what to do now ---------- */
  function now(){
    const s=state(),h=s.role==='hide';
    if(s.paused)return['The clock is paused',['When you both are ready, tap <b>Carry on</b> (or <b>The move is over</b>) under Round, on both phones.']];
    if(s.phase==='setup')return['Before the round',['Under <b>Round</b>, type the same game code on both phones, and your own player code.','Tap <b>Seeking</b> on the seeker\'s phone and <b>Hiding</b> on the hider\'s.','Agree the house rules on one phone. Then tap <b>Start the hiding period</b> there.','On that same phone, tap <b>Send the rules to the other phone</b>. The other player opens the link and taps <b>Use these rules</b>.']];
    if(s.phase==='hiding')return h?['You are hiding',['Travel to your station before the clock runs out.','On the <b>Map</b>, tap the station, then <b>Hide here</b>. It stays on this phone.','Your final spot must be open to the public, and within 3 m of a path or road on your map app.']]:['The hider is on the way',['You can ask once the clock reaches zero.','Look through <b>Questions</b> and plan your first one.']];
    if(h)return s.phase==='end'?['End game: stay where you are',['Open each question link, check the answer and send it.','When they find you, tap <b>Found the hider</b> under Round.']]:['Wait for a question',['Open the link the seekers send you.','Tap <b>Use GPS</b>, check the answer, then tap the red <b>Send</b> button.','Draw the cards the app tells you to.','Is the link opening in the wrong browser? Copy it and paste it under <b>Clues</b>.']];
    if(s.open)return['Waiting for the answer',['Open the link the hider sends back. The map updates by itself.','If they answered by voice, tap the bar under the tabs and enter the answer.','You can ask the next question after this one is answered.']];
    return s.phase==='end'?['End game: find them',['You can still ask questions.','When you spot the hider and are within 2 m, tap <b>Found the hider</b> under Round.']]:['Ask a question',['Open <b>Questions</b> and tap one.','Tap <b>Use GPS</b>, then <b>Send to the hider</b>.','When the answer is in, look at the <b>Map</b>: dark parts are ruled out.','In their zone and off transit? Tap <b>End game has begun</b> under Round, on both phones.']];
  }

  /* ---------- the help page ---------- */
  let tab='now',back=null;
  /* the rules: the short version open, every chapter of the long one folded; a search opens what matches */
  let find='';
  const chapters=[['The short version',LIST.rules.map(([,n,t])=>[n,t])],...RULES_LONG.map(([c,x])=>[c,x.map(([n,t])=>c.startsWith('Curses: notes')&&Game.FX[n]?[n,'The card: '+Game.curseText(n)+'\nPrice: '+Game.FX[n].cost+(Game.FX[n].noEnd?'\nIt cannot be played in the end game.':'')+'\n'+t]:[n,t])])];
  const rules=()=>{
    const w=find.trim().toLowerCase().split(/\s+/).filter(Boolean),l=chapters.slice(w.length?1:0).map(([c,x])=>[c,x.filter(([n,t])=>w.every(k=>(c+' '+n+' '+t).toLowerCase().includes(k)))]).filter(([,x])=>x.length);
    if(w.length)l.sort((a,b)=>b[1].some(([n])=>w.every(k=>n.toLowerCase().includes(k)))-a[1].some(([n])=>w.every(k=>n.toLowerCase().includes(k))));
    return(l.map(([c,x],i)=>`<details class="rules"${w.length||!i?' open':''}><summary>${esc(c)}</summary><dl class="what">${x.map(([n,t])=>`<dt>${esc(n)}</dt><dd>${t.includes('\n')?`<ul>${t.split('\n').map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:esc(t)}</dd>`).join('')}</dl></details>`).join('')||'<p>Nothing found. Try another word.</p>')+'<p class="note">The whole rulebook in our own words, in metric, for small and medium games. Your printed book and cards decide any dispute. <a href="https://www.lifack.ch/docs/quick_start_guide/" target="_blank" rel="noopener">The original text</a> is online, in miles.</p>';
  };
  document.addEventListener('input',e=>{if(e.target.id==='rulefind'){find=e.target.value;$('#rulelist').innerHTML=rules()}});
  const page=()=>{
    let h=head('Help')+`<div class="htabs">${Object.entries(TABS).map(([k,t])=>`<button data-do="helptab" data-x="${k}" aria-pressed="${k===tab}">${t}</button>`).join('')}</div>`;
    if(tab==='now'){const[t,l]=now();h+=`<h3>${t}</h3><ol class="steps">${l.map(x=>`<li>${x}</li>`).join('')}</ol><p class="note">This changes as the round goes on. Pause, end game and Found must be tapped on both phones.</p>`}
    else if(tab==='rules')h+=`<label class="f">Search the rules <input id="rulefind" type="search" placeholder="For example: veto, park, egg" autocomplete="off" value="${esc(find)}"></label><div id="rulelist">${rules()}</div>`;
    else h+=`<dl class="what">${LIST[tab].map(([,n,t])=>`<dt>${n}</dt><dd>${t}</dd>`).join('')}</dl>`;
    if(back)return h+btn('Back','helpback','','main');
    return h+btn('Tap a button to see what it does','point','','main')+`<div class="row">${btn('Seeker tour','tour','seek')}${btn('Hider tour','tour','hide')}</div>`;
  };
  act.help=t=>{const c=current();back=c&&c!==page?c:null;tab=TABS[t]?t:'now';sheet(page)};
  act.helptab=t=>{tab=t;sheet(page)};
  act.helpback=()=>{const b=back;back=null;sheet(b)};

  /* ---------- pointing at things: a ring around the button and a card with the text ---------- */
  const box=document.createElement('div');box.id='guide';box.hidden=true;box.innerHTML='<div id="ring"></div><div id="tip" role="dialog" aria-live="polite" aria-label="Guide"></div>';document.body.append(box);
  const ring=box.firstChild,tip=box.lastChild;let target=null,timer=null,from='map',steps=null,i=0;
  const seen=s=>s&&$$(s).find(e=>e.offsetParent!==null||e.getClientRects().length);
  function place(){
    if(box.hidden)return;const e=target&&(typeof target==='string'?seen(target):target.isConnected&&target),r=e&&e.getBoundingClientRect();
    ring.hidden=!r;box.classList.toggle('dim',!!steps&&!r);
    if(r)Object.assign(ring.style,{left:r.left-5+'px',top:r.top-5+'px',width:r.width+10+'px',height:r.height+10+'px'});
    if(r&&!(r.height>innerHeight*.6)){ // keep the card off the thing it explains
      const hit=()=>{const c=tip.getBoundingClientRect();return r.top-8<c.bottom&&r.bottom+8>c.top};
      if(steps)tip.classList.remove('top');if(hit()){tip.classList.toggle('top');if(hit())tip.classList.toggle('top')}
    }else if(steps)tip.classList.remove('top');
  }
  function begin(){from=VIEWS.find(v=>!$('#view-'+v).hidden)||'map';close();box.hidden=false;document.body.classList.add('guiding');clearInterval(timer);timer=setInterval(place,300)}
  function stop(){const v=from,t=!!steps;box.hidden=true;steps=target=null;box.className='';clearInterval(timer);document.body.classList.remove('guiding');if(t)view(v)}
  const bring=()=>{const e=typeof target==='string'?seen(target):target;if(e&&!e.closest('.top-bar,#view-map'))scrollBy(0,e.getBoundingClientRect().top-$('.top-bar').offsetHeight-50);place()};

  /* tap a button: it is explained, not pressed. The four tabs still work, so every page can be reached */
  const tell=(t,x)=>{tip.innerHTML=`<b>${t}</b><p>${x}</p><div class="row">${btn('Move this box','guideflip')}${btn('Done','guideoff','','main')}</div>`};
  act.guideflip=()=>tip.classList.toggle('top');
  act.point=()=>{begin();steps=null;box.className='point';tip.className='';tell('What does it do?','Tap any button. It is explained here and not pressed. The tabs at the top still change the page.');place()};
  act.guideoff=stop;
  box.addEventListener('click',ev=>{
    if(!box.classList.contains('point')||tip.contains(ev.target))return;
    const e=document.elementsFromPoint(ev.clientX,ev.clientY).find(x=>!box.contains(x));if(!e)return;
    const t=e.closest('[data-view]');if(t){view(t.dataset.view);target=t;tell(t.textContent,TAB_TIP[t.dataset.view]);return place()}
    if(e.closest('#btn-help')){target=e.closest('#btn-help');tell('Help','What to do now, every button explained, and the tours.');return place()}
    for(const l of Object.values(LIST))for(const[s,n,x]of l){const m=s&&e.closest(s);if(m){target=s==='#map'?null:m;tell(n,x);return place()}}
    target=null;tell('Nothing to press there','Tap a button, a question or a label.');place();
  });

  /* the tours: [page, selector, title, text] */
  const START=[
    ['round','#gc,#round [data-do=codes]','Codes first','Agree on one game code and type it on both phones. Your player code is yours alone: this phone asks for it before it switches sides.'],
    ['round','#round .opts','Pick your side','One phone is Seeking, the other is Hiding.'],
    ['round','#round [data-do=size]','House rules','Small or medium, your own times, and questions you want to block. Set them on one phone.'],
    ['round','#round [data-do=start],#round [data-tick=clock]','Start the clock','Starting the hiding period gives the hider time to travel. The rules are locked from then on.'],
    ['round','#round [data-do=sendrules]','Send the rules','One link copies the rules, the border and the start time to the other phone. They tap "Use these rules".']];
  const TOUR={
    seek:[...START,
      ['q','[data-q=r-500]','Ask a question','Tap a question, set your position, then "Send to the hider". It goes as a link in your chat app. One question at a time.'],
      ['clues','#paste','Get the answer','Tap the link the hider sends back. If it opens in the wrong browser, copy it and paste it here.'],
      ['map','#left','See what is left','Each answer darkens the map and lowers this count. Tap it for the list of stations.'],
      ['round','#round [data-do=endgame],#round [data-do=found],#round [data-tick=clock]','Finish the round','During a round, "End game has begun" and "Found the hider" appear here. Pause, end game and Found must be tapped on both phones.']],
    hide:[...START,
      ['map','#map','Choose your station','Once you get there, tap the station on the map, then "Hide here". The seekers never receive it.'],
      ['clues','#paste','Answer a question','Tap the link the seekers send. Tap "Use GPS", check the answer, then tap the red Send button. If the link opens in the wrong browser, paste it here.'],
      ['round','#round [data-do=move],#round [data-tick=clock]','Move and pause','During a round, Pause, "Hider plays Move" and "Log a curse" appear here. Tap Pause on both phones; the other two send a link.']]};
  const END=[null,'#btn-help','Help is always here','Tap ? at any time to see what to do now and what each button does. Your game keeps running.'];
  function step(){
    const[v,s,t,x]=steps[i],last=i===steps.length-1;if(v)view(v);target=s;
    tip.innerHTML=`<small>${i+1} of ${steps.length}</small><b>${t}</b><p>${x}</p><div class="row">${i?btn('Back','tourgo','-1'):btn('Skip','guideoff')}${last?btn('Done','guideoff','','main'):btn('Next','tourgo','1','main')}</div>${i&&!last?btn('Stop the tour','guideoff','','link'):''}`;
    bring();
  }
  act.tour=r=>{begin();steps=[...TOUR[r],END];i=0;step()};
  act.tourgo=d=>{i+=+d;step()};
  addEventListener('resize',place);addEventListener('scroll',place,{passive:true});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!box.hidden)stop()});

  /* offered once per phone, never on top of a link that was just opened */
  function offer(){
    if(store.get('helped',0)||current())return;store.set('helped',1);
    sheet(()=>head('First time here?')+`<p>A one-minute tour shows the buttons you need. You can open it again with the <b>?</b> at the top.</p>${btn('Tour for the seeker','tour','seek','main')}${btn('Tour for the hider','tour','hide','main')}${btn('Not now','close','','link')}`);
  }
  return{offer,LIST,TOUR,now};
})();
