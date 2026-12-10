import {signatureDock,clubhouseIcon} from './signature-system.js';
import {planTrip,refineTrip,tripCourses,tripCourseAccess} from './trip-architect.js';
import {parseTreasuryAmount,splitTreasuryAmount,treasurySettlement,treasurySummary} from './trip-treasury.js';
import {readActiveRound} from './starters-desk-session.js';
import {postTreasuryEvents,BOUNTY_TYPES,archiveChampionship,bindChampionshipCard,championshipStandings,featuredChampionshipMatch,claimTripBounty,confirmTripBounty,createTripBounty,createChampionship,createNextEdition,matchPlayOrder,postChampionshipHole,postChampionshipScore,readChampionships,replaceIncompleteCard,saveChampionship,seriesHonors,mixedCompetition,syncChampionshipCard} from './trip-championship.js';

export function mountTripChampionship({doc,storage,target}){
 if(!target||doc.getElementById('dcc-trip-championship'))return;
 const panel=doc.createElement('dialog');
 panel.id='dcc-trip-championship';
 panel.setAttribute('aria-label','The Invitational');
 panel.className='signature-invitational';
 const styles=doc.createElement('link');
 styles.rel='stylesheet';
 styles.href=new URL('./signature-invitational.css',import.meta.url).href;
 doc.head.append(styles);
 panel.innerHTML=`
 <header class="invite-hero">
  <div class="invite-brand"><img src="./dcc-brand-transparent.png" width="412" height="160" alt="Dagger Country Club — As It Lies"><img class="invite-seal" src="./dcc-approved-seal.png" width="490" height="424" alt="Dagger Country Club circular seal"></div>
  <h2>The Invitational</h2><small>Golf travel &amp; championships</small>
 </header>
 <div class="invite-tabs" role="group" aria-label="Invitational views">
  <button type="button" data-trip-tab="architect">✧ Trip Architect</button><button type="button" data-trip-tab="trips">My Trips</button><button type="button" data-trip-tab="hq">Tournaments</button><button type="button" data-trip-tab="history">History</button>
 </div>
 <div data-trip-view="architect">
 <section class="invite-panel trip-architect">
  <div class="invite-kicker">✧ Trip Architect</div><h3>Where do you want to play?</h3>
  <p>Describe your trip to compare course and itinerary options.</p>
  <label>Describe your golf trip<textarea id="dcc-trip-brief" rows="3" placeholder="Four days around Pinehurst for eight players, three rounds, $500 per person for golf"></textarea></label>
  <button id="dcc-trip-plan" type="button" class="trip-primary">Find itinerary options</button>
 </section>
 <div id="dcc-trip-options"></div>
 <div id="dcc-trip-refinement" class="invite-panel" hidden>
  <label>Refine this itinerary<input id="dcc-trip-adjust" maxlength="300" placeholder="Avoid resort stays or set golf to $450"></label>
  <button id="dcc-trip-refine" type="button">Update options</button>
 </div>
 </div>
 <div data-trip-view="trips" hidden>
 <label>Current trip or past championship <select id="dcc-trip-select"></select></label>
 <button type="button" id="dcc-trip-open-hq" class="trip-primary" hidden>Open Championship HQ</button>
 <details><summary>Plan a championship</summary>
 <form id="dcc-trip-create">
  <label>Championship name <input name="name" placeholder="Championship name" required maxlength="80"></label>
  <label>Format <select name="format"><option value="gross">Individual gross</option><option value="net">Individual net</option><option value="team-gross">Team gross</option><option value="team-net">Team net</option><option value="match">Head-to-head match play</option><option value="mixed">Mixed team and individual points</option></select></label>
  <p id="dcc-trip-points-help" hidden>Enter two equal teams. The first player on each team faces the first on the other team, and so on. Each pairing awards one point for a win or half for a tie. Most outright wins breaks a points tie, then honors are shared. Choose gross, net or match for each round.</p>
  <h3>Players</h3><div id="dcc-trip-players"></div>
  <button type="button" id="dcc-trip-add-player">Add player</button>
  <h3>Itinerary</h3><div id="dcc-trip-rounds"></div>
  <button type="button" id="dcc-trip-add-round">Add round</button>
  <button type="button" id="dcc-trip-current-course" class="btn-secondary">Add current course</button>
  <button type="submit" class="trip-primary">Create trip</button>
 </form></details>
 </div>
 <div data-trip-view="hq" hidden>
 <p class="invite-panel" id="dcc-trip-empty-hq">Create a championship in My Trips to open Championship HQ.</p>
 <section id="dcc-trip-hq" hidden aria-label="Tournament HQ">
  <header class="invite-panel"><div class="invite-kicker">Championship HQ</div><h3>Tournament HQ</h3><div id="dcc-trip-title" class="invite-title"></div><p id="dcc-trip-meta"></p></header>
  <div class="invite-grid">
   <section id="dcc-trip-team-card" class="invite-panel" hidden><div class="invite-kicker">Team standings</div><ol id="dcc-trip-team-ranks" aria-label="Team points"></ol></section>
   <section class="invite-panel"><div class="invite-kicker">Match momentum</div><p id="dcc-trip-momentum-note"></p><svg id="dcc-trip-momentum" viewBox="0 0 150 56" role="img" hidden></svg></section>
  </div>
  <section class="invite-panel"><div id="dcc-trip-leaderboard-label" class="invite-kicker">Individual leaderboard</div><ol id="dcc-trip-ranks" aria-label="Championship standings"></ol></section>
  <section id="dcc-trip-feature" class="invite-panel invite-feature" hidden><div><div class="invite-kicker">Featured match</div><h3 id="dcc-trip-feature-title"></h3><p id="dcc-trip-feature-state"></p></div><button type="button" id="dcc-trip-view-match" aria-expanded="false" aria-controls="dcc-trip-feature-holes">View match</button><ol id="dcc-trip-feature-holes" hidden></ol></section>
  <p id="dcc-trip-honors" hidden></p><button type="button" id="dcc-trip-next" class="btn-secondary" hidden>Start next edition</button>
  <details><summary>Championship itinerary</summary><ul id="dcc-trip-itinerary"></ul></details>
  <details id="dcc-trip-score-tools" open><summary>Round and scoring</summary><form id="dcc-trip-scoring">
   <label>Round <select name="round"></select></label>
   <label>Player <select name="player"></select></label>
   <button type="button" id="dcc-trip-link" class="btn-secondary">Link my scorecard</button>
   <button type="button" id="dcc-trip-unlink" class="btn-secondary" hidden>Replace incomplete link</button>
   <label id="dcc-trip-gross">Completed gross for another player <input name="gross" type="number" min="9" max="270" required></label>
   <fieldset id="dcc-trip-match" hidden disabled>
    <legend>Match-play score</legend>
    <label>Physical hole <select name="hole"></select></label>
    <label>Strokes <input name="strokes" type="number" min="1" max="15" required></label>
   </fieldset>
   <button type="submit" class="btn-secondary">Post score</button>
   <button type="button" id="dcc-trip-archive" class="btn-secondary">Archive championship</button>
  </form></details>
  <div class="invite-grid invite-resources">
  <details id="dcc-trip-bounty"><summary>Bounty Board</summary>
   <ul id="dcc-trip-bounty-list"></ul><ul id="dcc-trip-all-heart" aria-label="Completed All Heart challenges"></ul>
   <form id="dcc-trip-bounty-create">
    <label>Challenge <input name="title" maxlength="80" required></label>
    <label>Type <select name="kind"></select></label>
    <label>Eligible player <select name="player"></select></label>
    <label>Round <select name="round"></select></label>
    <label>Physical hole <input name="hole" type="number" min="1" max="18" required></label>
    <label>Completion criteria <input name="criteria" maxlength="200"></label>
    <button type="submit">Add bounty</button>
   </form>
  </details>
  <details><summary>Club Treasury</summary>
   <p id="dcc-trip-treasury-balances"></p><ul id="dcc-trip-treasury-settlement"></ul>
   <form id="dcc-trip-treasury-form">
    <label>Entry <select name="kind"><option value="commitment">Commitment</option><option value="purse">Prize allocation</option><option value="expense-split">Expense split across roster</option><option value="expense">Individual expense</option><option value="side-bet">Side bet</option><option value="bounty">Confirmed bounty award</option></select></label>
    <select aria-label="Confirmed bounty" name="bounty" hidden></select>
    <label>Owed by <select name="from"></select></label><label>Payable to <select name="to"></select></label>
    <label>Dollars <input name="amount" inputmode="decimal" required></label>
    <label>Description <input name="note" maxlength="120" required></label><button type="submit">Record entry</button>
   </form>
   <ul id="dcc-trip-treasury-entries"></ul><details><summary>Payment history and corrections</summary><ol id="dcc-trip-treasury-audit"></ol></details>
  </details>
  </div>
  <details id="dcc-trip-history" hidden><summary>Honors Board</summary>
   <ul id="dcc-trip-editions" aria-label="Past champions"></ul>
   <ol id="dcc-trip-lifetime" aria-label="Lifetime standings"></ol>
  </details>
 </section>
 </div>
 <div data-trip-view="history" hidden><section class="invite-panel"><h3>Championship history</h3><ul id="dcc-trip-history-list"></ul><p id="dcc-trip-history-empty">Completed editions appear here.</p></section></div>
 <div class="invite-footer"><p role="status" id="dcc-trip-status"></p><button type="button" id="dcc-trip-close">Back to Clubhouse</button></div>`;
 const $=id=>panel.querySelector('#dcc-trip-'+id);
 const scoreForm=$('scoring'),roundSelect=scoreForm.elements.round,playerSelect=scoreForm.elements.player;
 const picker=$('select'),status=$('status'),bountyForm=$('bounty-create');
 function showView(view){
  for(const button of panel.querySelectorAll('[data-trip-tab]'))button.setAttribute('aria-pressed',String(button.dataset.tripTab===view));
  for(const section of panel.querySelectorAll('[data-trip-view]'))section.hidden=section.dataset.tripView!==view;
  panel.scrollTop=0;
 }
 for(const button of panel.querySelectorAll('[data-trip-tab]'))
  button.onclick=()=>showView(button.dataset.tripTab);
 $('open-hq').onclick=()=>showView('hq');
 $('view-match').onclick=()=>{
  const holes=$('feature-holes');
  holes.hidden=!holes.hidden;
  $('view-match').setAttribute('aria-expanded',String(!holes.hidden));
 };
 function showFeaturedMatch(trip,round){
  const match=featuredChampionshipMatch(trip,round),chart=$('momentum');
  $('feature').hidden=!match;
  chart.toggleAttribute('hidden',!match);
  chart.replaceChildren();
  $('momentum-note').textContent=match?'Match lead by recorded hole':
   (round?.format??trip.format)==='match'?'Momentum appears after both players post the first hole.':'Available for match-play rounds.';
  if(!match)return;
  const {first,second,holes,lead,remaining,complete}=match;
  const name=lead>0?first.name:second.name;
  $('feature-title').textContent=first.name+' vs. '+second.name;
  $('feature-state').textContent=lead===0?(complete?'Match halved':'All square · '+remaining+' to play'):
   complete?(remaining?name+' won '+Math.abs(lead)+' & '+remaining:name+' won '+Math.abs(lead)+' up'):
    name+' '+Math.abs(lead)+' up · '+remaining+' to play';
  const result=({hole,change})=>'Hole '+hole+' · '+(change>0?first.name+' won':change<0?second.name+' won':'Halved');
  $('feature-holes').replaceChildren(...holes.map(row=>textItem(result(row))));
  chart.setAttribute('aria-label',holes.map(result).join('; '));
  const scale=Math.max(2,...holes.map(row=>Math.abs(row.lead)));
  const step=130/Math.max(6,holes.length);
  const svg=(tag,attrs)=>{
   const node=doc.createElementNS('http://www.w3.org/2000/svg',tag);
   for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
   return node;
  };
  const points=holes.map((row,index)=>[10+(index+1)*step,28-row.lead*20/scale]);
  chart.append(svg('line',{x1:10,y1:28,x2:140,y2:28,class:'invite-axis'}),
   svg('polyline',{points:['10,28',...points.map(point=>point.join(','))].join(' '),class:'invite-lead'}));
  points.forEach(([cx,cy],i)=>chart.append(svg('circle',{cx,cy,r:2.5,'data-hole':holes[i].hole,
   class:holes[i].change>0?'invite-win':holes[i].change<0?'invite-loss':'invite-half'})));
 }
 let selected='',previousEdition=null;
 const option=(value,label)=>{const node=doc.createElement('option');node.value=value;node.textContent=label;return node;};
 const textItem=text=>{const li=doc.createElement('li');li.textContent=text;return li;};
 function fill(select,options,remember){
  select.replaceChildren(...options);
  if(remember&&[...select.options].some(item=>item.value===remember))select.value=remember;
 }
 fill(bountyForm.elements.kind,Object.entries(BOUNTY_TYPES).map(([id,label])=>option(id,label)));
 function renderTreasury(trip){
  const form=$('treasury-form'),fields=form.elements;
  const names=new Map([['club','Club purse'],...trip.players.map(p=>[p.id,p.name])]);
  const accounts=[...names].map(([id,name])=>option(id,name));
  fill(fields.from,accounts,fields.from.value);
  fill(fields.to,[...names].map(([id,name])=>option(id,name)),fields.to.value||trip.players[0].id);
  const {obligations,balances}=treasurySummary(trip);
  const money=cents=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'}).format(cents/100);
  function action(label,fn){
   const b=doc.createElement('button');b.type='button';b.textContent=label;
   b.addEventListener('click',()=>run(fn));return b;
  }
  const post=event=>postTreasuryEvents(storage,trip.id,[{...event,id:crypto.randomUUID()}]);
  const askAmount=(label,cents)=>{
   const value=doc.defaultView.prompt(label,(cents/100).toFixed(2));
   return value===null?null:parseTreasuryAmount(value);
  };
  $('treasury-balances').textContent=Object.entries(balances).filter(([,v])=>v).map(([id,v])=>
   names.get(id)+(v<0?' owes ':' receives ')+money(Math.abs(v))).join(' · ')||'All square';
  $('treasury-settlement').replaceChildren(...treasurySettlement(trip).map(row=>{
   const item=textItem(names.get(row.from)+' pays '+names.get(row.to)+' '+money(row.cents));
   item.append(' ',action('Record payment',()=>{
    const cents=askAmount('Amount actually paid',row.cents);
    if(cents!==null)post({...row,cents,type:'net-payment',note:'Offline settlement received'});
   }));return item;
  }));
  const netting=trip.treasury?.some(row=>row.type==='net-payment'&&!trip.treasury.some(rev=>rev.receipt===row.id));
  $('treasury-entries').replaceChildren(...obligations.map(row=>{
   const item=textItem(row.note+' · '+names.get(row.from)+' → '+names.get(row.to)+' · '+money(row.cents)+' · '+row.status);
   const change=(status,cents,note)=>post({type:'terms',obligation:row.obligation,from:row.from,to:row.to,kind:row.kind,status,cents,note});
   if(row.status==='pending'||row.status==='disputed')item.append(' ',action('Confirm',()=>change('confirmed',row.cents,row.note)));
   if(row.status==='confirmed'&&!netting)item.append(' ',action('Record collection',()=>{
    const cents=askAmount('Amount actually received',row.cents-row.paid);
    if(cents!==null)post({type:'payment',obligation:row.obligation,cents,note:row.note});
   }));
   item.append(' ',action('Correct amount',()=>{
    const cents=askAmount('Correct total obligation',row.cents);
    if(cents===null)return;
    const note=doc.defaultView.prompt('Reason for correction');
    if(note!==null)change(row.status==='paid'?'confirmed':row.status,cents,note);
   }));
   if(!row.paid&&row.status!=='withdrawn')for(const status of ['disputed','withdrawn']){
    item.append(' ',action(status==='disputed'?'Dispute':'Withdraw',()=>{
     const note=doc.defaultView.prompt('Reason');if(note!==null)change(status,row.cents,note);
    }));
   }
   return item;
  }));
  const events=trip.treasury??[];
  $('treasury-audit').replaceChildren(...events.map(row=>{
   const original=events.find(e=>e.id===row.receipt);
   const entry=original??row,terms=events.find(e=>e.type==='terms'&&e.obligation===entry.obligation);
   const item=textItem([row.type,names.get(entry.from??terms?.from),names.get(entry.to??terms?.to),money(entry.cents),row.status,row.note].filter(Boolean).join(' · '));
   if(['payment','net-payment'].includes(row.type)&&!events.some(e=>e.receipt===row.id))item.append(' ',action('Reverse receipt',()=>{
    const note=doc.defaultView.prompt('Reason for reversing this receipt');
    if(note!==null)post({type:'reverse',receipt:row.id,note});
   }));
   return item;
  }));
  fields.kind.onchange=()=>{
   const kind=fields.kind.value;
   fields.bounty.hidden=kind!=='bounty';
   fields.from.closest('label').hidden=['expense-split','bounty','purse'].includes(kind);
   fields.to.closest('label').hidden=['bounty','commitment'].includes(kind);
   if(kind==='purse')fields.from.value='club';
   if(kind==='commitment'&&fields.from.value==='club')fields.from.value=trip.players[0].id;
   if(kind==='commitment')fields.to.value='club';
  };
  fill(fields.bounty,(trip.bounties??[]).filter(row=>row.claim?.confirmed).map(row=>option(row.id,row.title)),fields.bounty.value);
  fields.kind.onchange();
  form.onsubmit=e=>{
   e.preventDefault();run(()=>{
    const cents=parseTreasuryAmount(fields.amount.value),kind=fields.kind.value;
    const from=fields.from.value,to=fields.to.value,note=fields.note.value.trim();
    const group=crypto.randomUUID();
    let terms=[{from,to,cents,kind,obligation:group}];
    if(kind==='expense-split'){
     const shares=splitTreasuryAmount(cents,trip.players.map(p=>p.id));
     terms=shares.filter(row=>row.id!==to&&row.cents).map(row=>({from:row.id,to,cents:row.cents,kind:'expense',obligation:group+':'+row.id}));
    }else if(kind==='bounty'){
     const bounty=trip.bounties?.find(row=>row.id===fields.bounty.value&&row.claim?.confirmed);
     if(!bounty)throw Error('Choose a confirmed bounty.');
     const obligation='bounty:'+bounty.id;
     if((active().treasury??[]).some(row=>row.obligation===obligation))throw Error('This bounty already has an award.');
     terms=[{from:'club',to:bounty.playerId,cents,kind,obligation}];
    }
    postTreasuryEvents(storage,trip.id,terms.map(row=>({...row,type:'terms',id:crypto.randomUUID(),note,status:kind==='commitment'?'pending':'confirmed'})));
    fields.amount.value='';fields.note.value='';status.textContent='Treasury updated.';
   });
  };
 }
 function render(){
  const all=readChampionships(storage);
  fill(picker,all.map(trip=>option(trip.id,trip.name+(trip.archived?' · Archived':''))),selected);
  selected=picker.value;
  const trip=all.find(item=>item.id===selected);
  $('hq').hidden=!trip;
  $('empty-hq').hidden=!!trip;
  $('open-hq').hidden=!trip;
  const archive=all.filter(row=>row.archived);
  $('history-empty').hidden=!!archive.length;
  $('history-list').replaceChildren(...archive.map(edition=>{
   const title=doc.createElement('button');title.type='button';
   title.textContent=edition.rounds[0].date.slice(0,4)+' · '+edition.name;
   title.onclick=()=>run(()=>{selected=edition.id;showView('hq');});
   const item=doc.createElement('li');item.append(title);return item;
  }));
  if(!trip)return;
  $('title').textContent=trip.name;
  renderTreasury(trip);
  $('honors').hidden=!trip.archived;
  $('honors').textContent=trip.archived?'Champions · '+(trip.champions??championshipStandings(trip).filter(row=>row.rank===1).map(row=>row.name)).join(', '):'';
  $('next').hidden=!trip.archived;
  const honors=seriesHonors(all,trip);
  $('history').hidden=!honors.editions.length;
  $('editions').replaceChildren(...honors.editions.map(edition=>textItem(
   edition.date.slice(0,4)+' · '+edition.name+' · '+edition.champions.join(', '))));
  $('lifetime').replaceChildren(...honors.lifetime.map(row=>textItem(
   row.name+' · '+row.division+' · '+row.titles+' titles · '+row.editions+' editions · Best finish #'+row.bestFinish)));
  $('itinerary').replaceChildren(...trip.rounds.map(round=>textItem(round.date+' · '+round.course+' · '+round.holes+' holes'+(round.format?' · '+round.format:'')+(round.startHole?' · Start on '+round.startHole:''))));
  $('ranks').replaceChildren(...championshipStandings(trip).map(row=>textItem(
   (row.rank?'#'+row.rank+' · ':'')+row.name+' · '+row.complete+'/'+trip.rounds.length+' rounds'+
   (row.total===null?'': ' · '+row.total+(trip.format==='mixed'?' points':trip.format==='match'?' match points':trip.format.endsWith('net')?' net':' gross'))+' · '+row.holes+' holes posted'
  )));
  $('team-card').hidden=trip.format!=='mixed';
  $('leaderboard-label').textContent=trip.format.startsWith('team-')?'Team leaderboard':'Individual leaderboard';
  $('team-ranks').replaceChildren(...(trip.format==='mixed'?mixedCompetition(trip).teams.map(team=>textItem('#'+team.rank+' · '+team.name+' · '+team.total+' team points')):[]));
  scoreForm.hidden=trip.archived;
  fill(roundSelect,trip.rounds.map(round=>option(round.id,round.date+' · '+round.course)),roundSelect.value);
  fill(playerSelect,trip.players.map(player=>option(player.id,player.name)),playerSelect.value);
  const key=roundSelect.value+':'+playerSelect.value;
  const round=trip.rounds.find(row=>row.id===roundSelect.value);
  $('meta').textContent='Round '+(trip.rounds.indexOf(round)+1)+' of '+trip.rounds.length+' · '+trip.players.length+' players'+(trip.archived?' · Archived':'');
  const match=(round.format??trip.format)==='match';
  showFeaturedMatch(trip,round);
  $('match').hidden=$('match').disabled=!match;
  $('gross').hidden=scoreForm.elements.gross.disabled=match;
  if(match)fill(scoreForm.elements.hole,matchPlayOrder(round).map(hole=>option(hole,'Hole '+hole)),scoreForm.elements.hole.value);
  $('unlink').hidden=!trip.bindings[key]||trip.results[key]?.holes===round?.holes;
  $('all-heart').replaceChildren(...(trip.allHeart??[]).map(record=>{
   const player=trip.players.find(row=>row.id===record.playerId);
   return textItem('All Heart · '+player.name+' · Hole '+record.hole+' · '+record.headline);
  }));
  bountyForm.hidden=trip.archived;
  fill(bountyForm.elements.round,trip.rounds.map(row=>option(row.id,row.date+' · '+row.course)),bountyForm.elements.round.value);
  fill(bountyForm.elements.player,trip.players.map(player=>option(player.id,player.name)),bountyForm.elements.player.value);
  $('bounty-list').replaceChildren(...(trip.bounties??[]).map(bounty=>{
   const player=trip.players.find(row=>row.id===bounty.playerId);
   const round=trip.rounds.find(row=>row.id===bounty.roundId);
   const state=bounty.claim?.confirmed?'Confirmed · '+bounty.claim.evidence:
    bounty.claim?'Awaiting confirmation · '+bounty.claim.evidence:bounty.kind==='birdie'?'Waiting for a linked scorecard birdie':'Open';
   const item=textItem([bounty.title,BOUNTY_TYPES[bounty.kind],player.name,round.date,'Hole '+bounty.hole,
     bounty.criteria,state].filter(Boolean).join(' · '));
   if(trip.archived||bounty.kind==='birdie'||bounty.claim?.confirmed)return item;
   const record=doc.createElement('button');
   record.type='button';record.textContent=bounty.claim?'Confirm result':'Record result';
   record.addEventListener('click',()=>run(()=>{
    if(bounty.claim){
     if(doc.defaultView.confirm('Confirm '+bounty.claim.evidence+' for '+player.name+'?'))
      save(confirmTripBounty(active(),bounty.id));
     return;
    }
    const evidence=doc.defaultView.prompt('Enter the observed result');
    if(evidence!==null)save(claimTripBounty(active(),bounty.id,evidence));
   }));
   item.append(' ',record);
   return item;
  }));
 }
 const run=fn=>{
  try{fn();render();}catch(error){status.textContent=error.message;}
 };
 const active=()=>readChampionships(storage).find(trip=>trip.id===selected);
 const save=trip=>{saveChampionship(storage,trip);selected=trip.id;};
 const catalog=tripCourses();
 const players=$('players'),rounds=$('rounds');
 let brief=null;
 const today=()=>new Date().toLocaleDateString('sv-SE');
 function addCard(target,legend,markup){
  const card=doc.createElement('fieldset');
  card.className='trip-card';
  card.innerHTML='<legend>'+legend+'</legend>'+markup+'<button type="button">Remove</button>';
  card.querySelector('button').onclick=()=>card.remove();
  target.append(card);
  return card;
 }
 function addPlayer(player={}){
  if(players.children.length>=32)throw Error('A championship supports up to 32 players.');
  const card=addCard(players,'Player','<label>Name<input class="trip-name" required maxlength="50"></label><div class="trip-pair"><label>Playing handicap<input class="trip-handicap" type="number" min="-10" max="54" step="1" required></label><label>Team<select class="trip-team"></select></label></div>');
  card.querySelector('.trip-name').value=player.name??'';
  card.querySelector('.trip-handicap').value=player.allowance??0;
  const team=card.querySelector('.trip-team');
  const names=[...new Set(['Blue','Green','Gold','White',player.team].filter(Boolean))];
  team.append(option('','Individual'),...names.map(name=>option(name,name)));
  team.value=player.team??'';
 }
 function addRound(round={}){
  if(rounds.children.length>=12)throw Error('A championship supports up to 12 rounds.');
  const card=addCard(rounds,'Round','<label>Date<input class="trip-date" type="date" required></label><label>Find a course<input type="search" class="trip-search"></label><label>Course<select class="trip-course" required></select></label><label>Tee<select class="trip-tee"></select></label><div class="trip-pair"><label>Format<select class="trip-format"><option value="gross">Gross</option><option value="net">Net</option><option value="match">Match play</option></select></label><label>Starting hole<select class="trip-start"></select></label></div>');
  const find=selector=>card.querySelector(selector);
  const selected=find('.trip-course');
  const local={id:round.courseId??round.course,name:round.course,region:'',holeCount:round.holes??18,tees:[]};
  const entries=round.course&&!catalog.some(row=>row.id===local.id||row.name===local.name)?[...catalog,local]:catalog;
  const initial=entries.find(row=>row.id===round.courseId||row.name===round.course)?.id;
  function refresh(){
   const course=entries.find(row=>row.id===selected.value);
   fill(find('.trip-tee'),[option('','Decide later'),...(course?.tees??[]).map(tee=>option(tee.providerTeeId,tee.name+' · '+tee.totalYards+' yd'))],find('.trip-tee').value);
   fill(find('.trip-start'),Array.from({length:course?.holeCount??18},(_,index)=>option(String(index+1),String(index+1))),find('.trip-start').value);
  }
  function search(remember){
   const query=find('.trip-search').value.trim().toLowerCase();
   const matches=entries.filter(row=>row.id===remember||(row.name+' '+row.region).toLowerCase().includes(query));
   fill(selected,[option('','Choose course'),...matches.map(row=>option(row.id,row.name))],remember);
   refresh();
  }
  card.readRound=()=>{
   const course=entries.find(row=>row.id===selected.value);
   if(!course)throw Error('Choose a course for every round.');
   return {date:find('.trip-date').value,course:course.name,courseId:course.id,teeId:find('.trip-tee').value,holes:course.holeCount,startHole:Number(find('.trip-start').value),format:find('.trip-format').value};
  };
  find('.trip-date').value=round.date??today();
  find('.trip-format').value=round.format??'gross';
  search(initial);
  find('.trip-tee').value=round.teeId??'';
  find('.trip-start').value=String(round.startHole??1);
  selected.onchange=()=>{find('.trip-tee').value='';refresh();};
  find('.trip-search').oninput=()=>search(selected.value);
 }
 $('add-player').onclick=()=>run(()=>addPlayer());
 $('add-round').onclick=()=>run(()=>addRound());
 let currentPlan=null;
 function showOptions(intent){
  currentPlan=intent;
  $('refinement').hidden=false;
  $('options').replaceChildren();
  const summary=doc.createElement('p');
  summary.textContent=intent.group+' players · '+intent.rounds+' rounds · '+intent.duration+' days'+(intent.golfBudget?' · Golf budget $'+intent.golfBudget+' per person':'');
  $('options').append(summary);
  for(const proposal of intent.options){
   const item=doc.createElement('article');
   item.className='invite-panel invite-option';
   const hero=doc.createElement('div');hero.className='invite-option-hero';
   const title=doc.createElement('h3');
   title.textContent=proposal.name;
   const kicker=doc.createElement('div');kicker.className='invite-kicker';kicker.textContent='Itinerary option';
   hero.append(kicker,title);
   const details=doc.createElement('p');
   details.textContent=proposal.reason+'. Green fees and availability are unverified.';
   const list=doc.createElement('ol');
   list.className='trip-course-lineup';
   if(intent.driveLimit)details.textContent+=' The '+intent.driveLimit+'-hour driving limit is unverified.';
   list.append(...proposal.courses.map((course,index)=>{
    const date=intent.datesOfPlay[index];
    const access=tripCourseAccess(course,date);
    const row=doc.createElement('li');
    const day=doc.createElement('span');
    day.textContent=date||'Day '+(index+1);
    const name=doc.createElement('strong');
    name.textContent=course.name;
    const readiness=doc.createElement('small');
    readiness.textContent=access.label+' · '+course.teeCount+' tees · Scorecard and Ghost ready';
    row.append(day,name,readiness);
    if(access.booking){
     const link=doc.createElement('a');
     link.href=access.booking;
     link.textContent='Official tee-time policy';
     link.target='_blank';
     link.rel='noopener';
     row.append(' ',link);
    }
    return row;
   }));
   const choose=doc.createElement('button');
   choose.type='button';choose.textContent='Use itinerary';
   choose.onclick=()=>run(()=>{
    const {options,...requirements}=intent;
    brief=requirements;previousEdition=null;
    const form=$('create');
    form.closest('details').open=true;
    form.elements.name.value=intent.place+' Invitational';
    form.elements.format.value='gross';
    $('points-help').hidden=true;
    players.replaceChildren();rounds.replaceChildren();
    for(let i=0;i<intent.group;i++)addPlayer({name:'Player '+(i+1)});
    proposal.courses.forEach((course,index)=>{
     const date=intent.start?new Date(Date.parse(intent.start)+86400000*index).toISOString().slice(0,10):'';
     addRound({course:course.name,courseId:course.id,date});
    });
    showView('trips');
    form.elements.name.focus();
   });
   const content=doc.createElement('div');content.className='invite-option-content';
   content.append(details,list,choose);
   item.append(hero,content);
   $('options').append(item);
  }
 }
 $('plan').onclick=()=>run(()=>showOptions(planTrip($('brief').value,catalog)));
 $('refine').onclick=()=>run(()=>{
  showOptions(refineTrip(currentPlan,$('adjust').value,catalog));
  $('adjust').value='';
 });
 $('current-course').addEventListener('click',()=>run(()=>{
  const current=readActiveRound(storage)?.selection;
  if(!current)throw Error('Pick a course in Starter’s Desk first.');
  addRound({course:current.course.name,courseId:current.course.providerCourseId,holes:current.course.holeCount,teeId:current.tee.providerTeeId});
 }));
 addPlayer();addPlayer();
 $('next').addEventListener('click',()=>run(()=>{
  previousEdition=active();
  const form=$('create'),fields=form.elements;
  form.closest('details').open=true;
  fields.name.value=previousEdition.name;
  fields.format.value=previousEdition.format;
  $('points-help').hidden=previousEdition.format!=='mixed';
  brief=null;
  players.replaceChildren();rounds.replaceChildren();
  previousEdition.players.forEach(addPlayer);
  showView('trips');
  $('add-round').focus();
  status.textContent='Roster and format copied. Add the new itinerary.';
 }));
 $('create').elements.format.addEventListener('change',event=>{$('points-help').hidden=event.target.value!=='mixed';});
 $('create').addEventListener('submit',event=>{
  event.preventDefault();
  run(()=>{
   const fields=event.currentTarget.elements;
   const config={
    name:fields.name.value,format:fields.format.value,
    players:[...players.children].map(card=>({name:card.querySelector('.trip-name').value,allowance:Number(card.querySelector('.trip-handicap').value),team:card.querySelector('.trip-team').value})),
    rounds:[...rounds.children].map(card=>card.readRound()),brief
   };
   const id=crypto.randomUUID();
   save(previousEdition?createNextEdition(previousEdition,config,id):createChampionship(config,id));
   previousEdition=null;brief=null;
   status.textContent='Championship saved on this device.';
   showView('hq');
  });
 });
 bountyForm.addEventListener('submit',event=>{
  event.preventDefault();
  run(()=>{
   const {title,kind,player,round,hole,criteria}=bountyForm.elements;
   const trip=createTripBounty(active(),{id:crypto.randomUUID(),title:title.value,kind:kind.value,
    playerId:player.value,roundId:round.value,hole:Number(hole.value),criteria:criteria.value});
   save(syncChampionshipCard(storage,trip));
   title.value='';criteria.value='';hole.value='';
   status.textContent='Bounty added.';
  });
 });
 picker.addEventListener('change',()=>run(()=>{selected=picker.value;previousEdition=null;status.textContent='';}));
 roundSelect.addEventListener('change',()=>run(()=>{}));
 playerSelect.addEventListener('change',()=>run(()=>{}));
 $('link').addEventListener('click',()=>run(()=>{
  save(bindChampionshipCard(storage,active(),roundSelect.value,playerSelect.value));
  status.textContent='Linked. Keep scoring on your ordinary scorecard.';
 }));
 $('unlink').addEventListener('click',()=>run(()=>{
  if(!doc.defaultView.confirm('Replace this incomplete scorecard link and clear its trip scores?'))return;
  save(replaceIncompleteCard(active(),roundSelect.value,playerSelect.value));
  status.textContent='Incomplete link removed.';
 }));
 scoreForm.addEventListener('submit',event=>{
  event.preventDefault();
  run(()=>{
   const trip=active(),roundId=roundSelect.value,playerId=playerSelect.value;
   const {gross,hole,strokes}=scoreForm.elements;
   const round=trip.rounds.find(row=>row.id===roundId);
   save((round.format??trip.format)==='match'?postChampionshipHole(trip,roundId,playerId,Number(hole.value),Number(strokes.value)):
    postChampionshipScore(trip,roundId,playerId,Number(gross.value)));
   strokes.value='';
   scoreForm.elements.gross.value='';
   status.textContent='Score posted.';
  });
 });
 $('archive').addEventListener('click',()=>run(()=>{
  const archive=archiveChampionship(active());
  if(!doc.defaultView.confirm('Archive this completed championship?'))return;
  save(archive);
  status.textContent='Championship added to trip history.';
 }));
 function synchronize(){
  run(()=>{
   for(const trip of readChampionships(storage)){
    const updated=syncChampionshipCard(storage,trip);
    if(updated!==trip)saveChampionship(storage,updated);
   }
  });
 }
 doc.addEventListener('dcc:solo-hole-change',synchronize);
 const open=doc.createElement('button');
 open.id='dcc-trip-open';open.type='button';open.className='dcc-home-course';
 open.innerHTML='<span><strong>The Invitational</strong></span><span aria-hidden="true">›</span>';
 open.addEventListener('click',()=>{
  synchronize();
  showView(picker.value?'hq':'architect');
  panel.showModal();
 });
 $('close').addEventListener('click',()=>panel.close());
 const homeControl=position=>()=>{
  panel.close();
  doc.querySelectorAll('body > .signature-dock > *')[position]?.click();
 };
 panel.append(signatureDock(doc,{current:'trip',icon:clubhouseIcon,labLabel:'The Lab',actions:{
  clubhouse:homeControl(0),play:homeControl(1),trip:()=>showView('architect'),more:homeControl(4)
 }}));
 target.insertAdjacentElement('beforebegin',open);
 doc.body.append(panel);
 synchronize();
}
