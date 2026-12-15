import {referenceDifficulty} from './simulator-ratings.js';
import {careerSimulatorHandicap,formatSimulatorHandicap} from './simulator-handicap.js';
import {readCareerBackup,restoreCareerBackup} from './tour-career-recovery.js';
import {signatureDock,signatureHero,clubhouseIcon} from './signature-system.js';
import {calendar,championshipAvailable,championshipOpening,crownQualification,leaderboard,loadTour,parseScores,saveSimulatorRound,saveTourRound,simulatorScorecards,seasonStandings,status} from './tour-career.js';

import {clubhouseTour,identities,roster,seasonArchive,tourHistory} from './tour-universe.js';
import {extractScorecard,mergeScorecardImages,readScorecardImage} from './tour-scorecard-import.js';

const byId=name=>document.getElementById('tour-'+name);
const form=byId('form');
const value=name=>byId(name).value;
const set=(name,text)=>{byId(name).textContent=text;};
const fields=['member','date','course','tee','putting','mulligans','simulatorRules','device','scores','metrics','total'];
const difficultyFields=['par','yards','rating','slope','category'];
const difficultyInput=()=>Object.fromEntries(difficultyFields.map(key=>[key,key==='par'?value(key)||value('fallback-par'):value(key)]));
function showDifficulty(){
 const sim=value('division')==='simulator';
 byId('difficulty').hidden=!sim;
 const entered=difficultyInput();
 const difficulty=Object.fromEntries(difficultyFields
  .filter(key=>entered[key]!=='').map(key=>[key,key==='category'?entered[key]:Number(entered[key])]));
 const hasCourse=!!value('course').trim();
 const ref=sim&&hasCourse?referenceDifficulty({course:value('course'),tee:value('tee'),difficulty}):null;
 byId('par-prompt').hidden=!sim||!hasCourse||(!!ref?.par&&!value('fallback-par'))||!!value('par');
 set('difficulty-summary',ref?[
  ref.course,ref.tee,ref.yards?ref.yards+' yd':'',ref.par?'Par '+ref.par:'',
  'Rating '+ref.rating+' / '+ref.slope,{published:'Published outdoor reference',standard:'Standard Dagger Settings',member:'Member-entered',simulator:'Simulator rating'}[ref.method]
 ].filter(Boolean).join(' · '):'Add par to estimate difficulty, or enter a rating and slope.');
}
for(const key of [...difficultyFields,'fallback-par','course','tee'])byId(key).addEventListener('input',showDifficulty);
function useSetup(setup){
 const software=setup?.simulatorRules??'';
 const option=[...byId('platform').options].find(item=>item.value.toLowerCase()===software.toLowerCase());
 byId('platform').value=software?option?.value??'Other':'';
 byId('simulatorRules').value=option?'':software;
 byId('device').value=setup?.device??(software==='Full Swing Pro 2.0'?'full-swing-pro-2':'');
}
function listSetups(career){
 const select=byId('setup');
 const setups=career.preferences?.simulator?.setups??[];
 select.replaceChildren(new Option('Choose a saved setup',''),...setups.map((setup,index)=>new Option(
  [setup.device==='garmin-r10'?'Garmin R10':'',setup.simulatorRules,setup.putting,setup.mulligans==='none'?'No mulligans':'Mulligans used'].filter(Boolean).join(' · '),index)));
 select.onchange=()=>{
  const setup=select.value===''?null:setups[Number(select.value)];
  if(!setup)return;
  useSetup(setup);
  byId('layoutConfirmed').checked=false;
  for(const key of ['putting','mulligans'])if(!byId(key).disabled)byId(key).value=setup[key];
  updateConditions();
 };
}
const selectedSoftware=()=>value('platform')==='Other'?value('simulatorRules').trim()||'Other':value('platform');
let lockedSoftware='';
function restoreDifficulty(card){
 for(const key of difficultyFields)byId(key).value=card.difficulty?.[key]??'';
 showDifficulty();
}
function signHandicap(before,round){
 const career=loadTour(localStorage);
 const next=careerSimulatorHandicap(career);
 const previous=careerSimulatorHandicap(before);
 const signed=next.eligible.find(item=>item.key===round.signature);
 const par=signed?.reference.par;
 const relative=par===undefined?'':round.total===par?' · E':round.total>par?' · +'+(round.total-par):' · '+(round.total-par);
 set('signed-total',round.total+' strokes');
 set('signed-handicap',(signed&&next.index!==null?
  'Simulator HCP '+formatSimulatorHandicap(next.index)+(next.provisional?' · Provisional':'')+
  (previous.index!==null&&previous.index!==next.index?' · Previously '+formatSimulatorHandicap(previous.index):''):
  signed?'Simulator HCP · '+next.eligible.length+' of 3 eligible rounds':'')+relative);
}

let mode='idle';
let editing=null;
const now=new Date();
const route=new URLSearchParams(location.search);
const practice=route.get('mode')==='simulator';
if(!route.has('event')&&!route.has('season')&&!route.has('division')){
 const resume=new URL(clubhouseTour(localStorage,now.getFullYear()).href,location.href);
 for(const [key,setting] of resume.searchParams)route.set(key,setting);
}
let eventId=calendar.find(event=>event.id===route.get('event'))?.id??calendar[0].id;
const routeSeason=Number(route.get('season'));
byId('season').value=Number.isInteger(routeSeason)&&routeSeason>=2000&&routeSeason<=9999?routeSeason:now.getFullYear();
if(!practice&&route.get('division')==='outdoor')byId('division').value='outdoor';
byId('date').value=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);

byId('hero').replaceWith(signatureHero(document,{title:practice?'Simulator Round':'The Dagger Tour',subtitle:practice?'Club Record':'Your professional golf career',
 art:identities.founders.art,base:'./'}));
document.body.append(signatureDock(document,{current:practice?'play':'tour',icon:clubhouseIcon,labLabel:'The Lab'}));

function node(tag,text){
 const el=document.createElement(tag);
 el.textContent=text;
 return el;
}
function table(target,head,rows){
 if(!rows.length){target.replaceChildren(node('p','Standings appear after a confirmed scorecard.'));return;}
 const t=document.createElement('table');
 const h=t.createTHead().insertRow();
 for(const label of head)h.append(node('th',label));
 const body=t.createTBody();
 for(const [index,{member,cells}] of rows.entries()){
  const row=body.insertRow();
  row.hidden=index>=12&&!member;
  if(member)row.className='tour-player';
  for(const cell of cells)row.insertCell().textContent=cell;
 }
 target.replaceChildren(t);
 const extras=[...body.rows].filter(row=>row.hidden);
 if(extras.length){
  const toggle=node('button','Show all '+rows.length+' golfers');
  toggle.type='button';
  toggle.className='tour-table-toggle';
  toggle.setAttribute('aria-expanded','false');
  toggle.onclick=()=>{
   const expanded=toggle.getAttribute('aria-expanded')==='true';
   for(const row of extras)row.hidden=expanded;
   toggle.setAttribute('aria-expanded',String(!expanded));
   toggle.textContent=expanded?'Show all '+rows.length+' golfers':'Show leaders and my place';
  };
  target.append(toggle);
 }
}
const money=value=>'$'+value.toLocaleString('en-US');
function artImage(asset){
 const img=document.createElement('img');
 img.src=new URL(asset,import.meta.url).href;
 img.alt='';
 img.loading='lazy';
 return img;
}
function portrait(art){
 const face=node('span','');
 face.className='tour-portrait';
 face.setAttribute('aria-hidden','true');
 face.style.backgroundImage='url("'+new URL('./tour-art/portraits-'+art.sheet+'.webp',import.meta.url).href+'")';
 face.style.backgroundPosition=(art.column*100/3)+'% '+(art.row*100/3)+'%';
 return face;
}
const destinations=[...document.querySelectorAll('[data-tour-destination]')];
let directoryRecords;
const directoryName=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase();

function renderDirectory(){
 if(!directoryRecords)return;
 const {profiles,careerEvents,standings,rivals}=directoryRecords;
 const careerStandings=new Map(seasonStandings(careerEvents).map(row=>[row.id,row]));
 const ranked=new Map(standings.map(row=>[row.id,
  standings.findIndex(candidate=>candidate.points===row.points&&candidate.wins===row.wins)+1]));
 const id=location.hash.slice(1);
 const selected=Object.hasOwn(roster,id)?roster[id]:null;
 const detail=byId('profile');
 byId('directory').hidden=!!selected;
 detail.hidden=!selected;
 if(selected){
  const pro=selected;
  const record=profiles.get(pro.id);
  const title=node('h3',pro.name);
  title.tabIndex=-1;
  const back=node('a','‹ The Field');
  back.href='#tour-field-title';
  back.className='tour-table-toggle';
  detail.replaceChildren(back,portrait(pro.portrait),title,
   node('small',pro.nationality+' · '+pro.role),node('p',pro.hometown+' · Age '+pro.age),node('p',pro.style+' · '+pro.personality+'.'),
   node('p',pro.bio),node('p','Strength · '+pro.strength),node('p','Weakness · '+pro.weakness),
   node('h4','Career Record'),node('p',record?
    `${record.starts} starts · ${record.wins} wins · ${record.majors} majors · ${money(careerStandings.get(pro.id)?.earnings??0)} in fictional earnings`:
    'Championship results will appear after this golfer completes a start.'));
  if(ranked.has(pro.id))detail.append(node('p','Season Rank · '+ranked.get(pro.id)));
  const results=careerEvents.filter(event=>status(event)!=='In progress')
   .map(event=>({event,result:leaderboard(event).find(row=>row.id===pro.id)}))
   .filter(({result})=>result);
  if(results.length)detail.append(node('h4','Championship History'),...results.map(({event,result})=>
   node('p',`${event.season} · ${event.name} · ${result.cut?'Missed Cut':'Position '+result.rank} · ${result.total} strokes`)));
  if(record?.duels)detail.append(node('h4','Rivalry History'),
   node('p',`${record.duels} close finishes · Your record ${record.memberWins}–${record.duels-record.memberWins-record.ties}–${record.ties} · Last met at ${record.recent.event}`));
  return;
 }
 const query=directoryName(value('field-search').trim());
 const golfers=Object.values(roster).filter(pro=>directoryName([pro.name,pro.nationality,pro.hometown,pro.style,pro.role].join(' ')).includes(query));
 const surname=(a,b)=>a.surname.localeCompare(b.surname);
 const sorts={
  featured:(a,b)=>Number(rivals.some(([id])=>id===b.id))-Number(rivals.some(([id])=>id===a.id)),
  rank:(a,b)=>(ranked.get(a.id)??Infinity)-(ranked.get(b.id)??Infinity)||surname(a,b),
  name:surname,
  wins:(a,b)=>(profiles.get(b.id)?.wins??0)-(profiles.get(a.id)?.wins??0)||surname(a,b)
 };
 golfers.sort(sorts[value('field-sort')]);
 byId('field').replaceChildren(...(golfers.length?golfers.map(pro=>{
  const link=node('a','');
  link.href='#'+pro.id;
  link.className='tour-golfer';
  const info=node('span','');
  const record=profiles.get(pro.id);
  info.append(node('strong',pro.name),node('span',pro.hometown+' · '+pro.style),
   node('small',[pro.role,ranked.has(pro.id)?'Rank '+ranked.get(pro.id):'',
    record?.wins?record.wins+' victories':''].filter(Boolean).join(' · ')));
  link.append(portrait(pro.portrait),info);
  return link;
 }):[node('p','No golfers match that search.')]));
}

function showDestination({focus=false}={}){
 if(practice)return;
 const hash=location.hash.slice(1);
 const profile=Object.hasOwn(roster,hash);
 const dest=profile?'tour-field-title':hash;
 const active=destinations.find(section=>section.dataset.tourDestination===dest);
 for(const section of destinations)section.hidden=section!==active;
 byId('hq-return').hidden=!active;
 byId('rules-link').hidden=!!active;
 document.querySelector('.tour-navigation').hidden=!!active;
 byId('event-title').closest('section').hidden=!!active;
 byId('career-tools').hidden=!!active;
 if(dest==='tour-field-title')renderDirectory();
 if(focus){
  const target=profile?byId('profile').querySelector('h3'):document.getElementById(active?dest:hash||'tour-event-title');
  if(target){target.tabIndex=-1;target.focus();}
  if(hash!=='round'&&hash!=='tour-event-title')window.scrollTo(0,0);
 }
}
byId('field-search').addEventListener('input',renderDirectory);
byId('field-sort').addEventListener('change',renderDirectory);
window.addEventListener('hashchange',()=>showDestination({focus:true}));

function renderPractice(career,hydrate){
 const rounds=career.practiceRounds??[];
 document.querySelector('.tour-navigation').hidden=true;
 byId('rules-link').hidden=true;
 byId('tournament-options').hidden=true;
 byId('season').required=false;
 byId('member').required=false;
 byId('member').closest('label').hidden=true;
 byId('export').hidden=!rounds.length&&!career.events.length;
 byId('restore-label').hidden=!!career.careerId||career.events.length>0;
 byId('card-title').textContent='Simulator History';
 set('card',rounds.length?`${rounds.length} signed simulator ${rounds.length===1?'round':'rounds'}`:'Your signed simulator rounds are saved here.');
 set('event-title','Record a Simulator Round');
 document.getElementById('round').textContent=editing?'Correct Scorecard':'Sign Your Scorecard';
 byId('methods').hidden=mode!=='idle';
 form.hidden=mode!=='manual';
 byId('screenshot-desk').hidden=mode!=='upload';
 byId('signed').hidden=mode!=='signed';
 byId('cancel-entry').textContent='Back to Simulator Round';
 byId('return-central').textContent='Record Another Round';
 const receiptLink=byId('signed').querySelector('[href="#tour-board-title"]');
 if(receiptLink){receiptLink.href='./club-record.html#stats';receiptLink.textContent='View Club Record';}
 if(hydrate){
  const preferences=career.preferences?.simulator??career.events.filter(event=>event.division==='simulator').at(-1);
  byId('putting').value=preferences?.putting??'';
  byId('mulligans').value=preferences?.mulligans??'';
  useSetup(preferences);
  listSetups(career);
  lockedSoftware='';
 }
 const saved=byId('saved-round');
 saved.replaceChildren();
 if(mode==='idle'&&rounds.length){
  const history=node('details','');
  history.append(node('summary','Saved Simulator Rounds'));
  for(const round of [...rounds].reverse()){
   const item=node('button',`${round.date} · ${round.course} · ${round.total}`);
   item.className='tour-table-toggle';
   item.type='button';
   item.onclick=()=>{
    editing={practiceId:round.id,expectedCard:JSON.stringify(round)};
    startEntry('manual');
    for(const key of ['course','tee','date','total','putting','mulligans'])byId(key).value=round[key];
    useSetup(round);
    byId('scores').value=round.scores?.join(' ')??'';
    byId('metrics').value=formatMetrics(round.metrics??[]);
    restoreDifficulty(round);
    updateConditions();
   };
   history.append(item);
  }
  saved.append(history);
 }
 updateConditions();
}

function render({hydrate=false}={}){
 const career=loadTour(localStorage);
 if(practice){renderPractice(career,hydrate);return;}
 const division=value('division'),season=Number(value('season'));
 const events=career.events.filter(e=>e.division===division&&e.season===season);
 const current=events.find(e=>e.eventId===eventId);
 const def=calendar.find(e=>e.id===eventId);
 byId('export').hidden=!career.events.length&&!career.practiceRounds?.length;
 byId('restore-label').hidden=(!!career.careerId||career.events.length>0);
 const careerEvents=career.events.filter(e=>e.division===division);
 const wins=careerEvents.filter(e=>status(e)==='Complete'&&leaderboard(e).some(row=>row.id==='member'&&!row.cut&&row.rank===1));
 set('card',career.events.length?[
  career.events[0].member,
  careerEvents.reduce((n,e)=>n+e.cards.length,0)+' confirmed '+division+' rounds',
  wins.length+' victories',wins.filter(e=>e.tier==='Major').length+' majors'
 ].join(' · '):'Record an 18-hole scorecard to begin your career.');
 set('event-title',def.name);
 set('gazette-title',def.name);
 const identity=identities[eventId];
 byId('broadcast-art').style.setProperty('--tour-event-art',
  'url("'+new URL(identity.art,import.meta.url).href+'")');
 const qualification=crownQualification(events);
 const opens=championshipOpening(season,eventId);
 const upcoming=!current&&!championshipAvailable(season,eventId);
 const locked=eventId==='crown'&&!qualification.eligible;
 byId('screenshot-desk').hidden=division!=='simulator'||locked||!def.rounds;
 form.hidden=!def.rounds;
 byId('round-link').hidden=!def.rounds||locked||upcoming;
 const roundState=current?status(current):!def.rounds?'Team competition':upcoming?'Upcoming':locked?'Qualification required':'Open for entry';
 const previous=career.events.filter(e=>e.eventId===eventId&&e.division===division&&e.season<season&&status(e)!=='In progress')
  .sort((a,b)=>b.season-a.season)[0];
 const defending=previous?leaderboard(previous).filter(row=>!row.cut&&row.rank===1).map(row=>row.name).join(' & '):'';
 set('round-state',roundState+' · '+(current?.cards.length??0)+' / '+def.rounds+' rounds · Gross strokes'+
  (def.rounds===4?' · Top 30 and ties after 36 holes':'')+(defending?' · Defending champion: '+defending:''));
 const rows=current?leaderboard(current):[];
 const player=rows.find(row=>row.id==='member');
 const lead=rows[0];
 set('current-position',player?player.cut?'Missed the Cut':`Position ${player.rank} · ${player.total} Strokes`:'');
 set('entry-eligibility',upcoming?'Opens '+opens+' · Available after opening.':locked?qualification.reason:'');
 document.querySelector('.signature-destination-hero').style.setProperty('--signature-hero-art',`url("${new URL(identity.art,import.meta.url).href}")`);
 if(player){
  const complete=roundState==='Complete';
  const tie=rows.filter(row=>!row.cut&&row.rank===1).length>1;
  const headline=player.cut?player.name+' finished outside the cut at '+player.total+' strokes.':
   player.rank===1?player.name+(complete?(tie?' shares the championship':' wins '+def.name):(tie?' shares the lead':' leads'))+
    ' on '+player.total+' strokes.':
   lead.name+(complete?(tie?' shares the championship':' wins '+def.name):' leads')+' on '+lead.total+
    '. '+player.name+' sits '+(player.total-lead.total)+' strokes back.';
  const milestone=complete&&player.rank===1&&wins.length===1?' The member’s first Tour victory.':'';
  set('gazette',headline+milestone);
 }else set('gazette',identity.setting+' · '+identity.preview);
 let cutStory='';
 if(current?.rounds===4&&current.cards.length<=2){
  const line=leaderboard(current,current.cards.length)[29].total;
  const margin=player.total-line;
  cutStory=(current.cards.length===1?'Projected cut after round one':'36-hole cut')+' · '+line+' strokes. '+
   (margin===0?player.name+' is on the number.':player.name+' is '+Math.abs(margin)+(Math.abs(margin)===1?' stroke ':' strokes ')+(margin>0?'outside.':'inside.'));
 }
 if(current&&roundState==='In progress'&&current.cards.length===def.rounds-1){
  const margin=player.total-lead.total;
  cutStory=margin===0?'Final round · You enter with the lead.':
   'Final round · '+margin+(margin===1?' stroke ':' strokes ')+'to make up.';
 }
 const oldGuard=rows.find(row=>row.id==='pro-1');
 const wildcard=rows.find(row=>row.id==='pro-2');
 set('founders-rivalry',oldGuard&&wildcard?
  `${oldGuard.name} ${oldGuard.total} · ${wildcard.name} ${wildcard.total} · ${oldGuard.total===wildcard.total?'Level on strokes':(oldGuard.total<wildcard.total?oldGuard.name:wildcard.name)+' ahead by '+Math.abs(oldGuard.total-wildcard.total)}`:'');
 set('cut-story',cutStory);
 if(current&&roundState==='In progress'&&current.cards.length===def.rounds-1&&!player.cut){
  const playing=rows.filter(row=>!row.cut);
  const position=playing.findIndex(row=>row.id==='member');
  const partner=playing[position%2===0?position+1:position-1];
  const featured=playing.slice(0,2).map(row=>row.name).join(' and ');
  set('pairing','Final-round featured group · '+featured+
    (partner?' · Your group: '+player.name+' and '+partner.name:' · Your group: '+player.name));
 }else set('pairing','');
 const standings=seasonStandings(events);
 table(byId('standings'),['Golfer','Points','Fictional earnings'],standings.map(row=>({member:row.id==='member',cells:[row.id==='member'?row.name:roster[row.id].abbreviation,row.points,money(row.earnings)]})));
 table(byId('board'),['Place','Golfer','Gross'],rows.map(row=>({member:row.id==='member',cells:[row.cut?'CUT':row.rank,row.abbreviation??row.name,row.total]})));
 const {profiles,editions}=tourHistory(careerEvents);
 const rivals=[...profiles].filter(([,record])=>record.duels>=2)
  .sort((a,b)=>b[1].duels-a[1].duels||b[1].recent.date.localeCompare(a[1].recent.date));
 if(rivals.length){
  const [id,rival]=rivals[0];
  const losses=rival.duels-rival.memberWins-rival.ties;
  set('rivalry','Featured rivalry · '+roster[id].name+' · Your record '+rival.memberWins+'–'+losses+'–'+rival.ties+
   ' in finishes separated by two strokes or fewer. Last met at '+rival.recent.event+'.');
 }else set('rivalry','');
 directoryRecords={profiles,careerEvents,standings,rivals};
 renderDirectory();
 byId('archive').replaceChildren(...(editions.length?seasonArchive(editions).map(item=>{
  const detail=node('details','');
  detail.append(node('summary',item.year+' · '+item.eventCount+' concluded events'),
   ...item.leaders.map(row=>node('p',row.name+' · '+row.points+' season points · '+row.wins+' victories')));
  return detail;
 }):[node('p','Completed editions appear here by season.')]));
 const soloEvents=calendar.filter(item=>item.rounds).length;
 const concluded=events.filter(event=>status(event)!=='In progress').length;
 set('qualification',qualification.reason);
 set('season-progress',season+' '+division+' season · '+concluded+' of '+soloEvents+' solo events concluded');
 const seasonLeaders=standings.filter(row=>row.points===standings[0]?.points&&row.wins===standings[0]?.wins);
 set('awards',concluded===soloEvents&&seasonLeaders.length?
  'Season points '+(seasonLeaders.length===1?'champion':'co-champions')+' · '+seasonLeaders.map(row=>row.name).join(' & '):'');
 byId('trophies').replaceChildren(...(wins.length?wins.map(event=>{
  const trophy=node('article','');
  const text=node('div','');
  text.append(node('small',String(event.season)+' · '+event.tier),node('h3',event.name));
  trophy.append(artImage('./tour-art/trophy-'+event.eventId+'.webp'),text);
  return trophy;
 }):[node('p','Win a championship to add a trophy to your collection.')]));

 byId('champions').replaceChildren(...(editions.length?editions.map(({event,winners})=>{
  return node('p',event.season+' '+event.name+' · '+winners.map(row=>row.name).join(' & ')+' · '+winners[0].total+' strokes');
 }):[node('p','Champions will be recorded as tournaments conclude.')]));
 byId('calendar').replaceChildren(...calendar.map(item=>{
  const button=node('button',item.name);
  const entered=events.find(e=>e.eventId===item.id);
  button.type='button';
  const text=node('span',item.name);
  const opening=championshipOpening(season,item.id);
  const access=entered?status(entered):!item.rounds?'Team Format Pending':
   !championshipAvailable(season,item.id)?'Upcoming · '+opening:
   item.id==='crown'&&!qualification.eligible?'Qualification Required':'Available';
  text.append(node('small',access),node('span',identities[item.id].preview));
  button.replaceChildren(artImage(identities[item.id].art),text);
  if(item.id===eventId)button.setAttribute('aria-current','true');
  button.onclick=()=>{if(item.id!==eventId&&mayLeaveEntry()){eventId=item.id;resetEntry();render({hydrate:true});}else if(item.id!==eventId)return; location.hash='tour-event-title';};
  return button;
 }));
 const available=roundState==='In progress'||roundState==='Open for entry';
 byId('methods').hidden=mode!=='idle'||!available;
 form.hidden=mode!=='manual';
 byId('screenshot-desk').hidden=mode!=='upload';
 byId('signed').hidden=mode!=='signed';
 document.getElementById('round').textContent=editing?'Correct Saved Scorecard':mode==='signed'?'':'Sign Your Scorecard';
 const card=current?.cards.at(-1);
 const saved=byId('saved-round');
 saved.replaceChildren();
 if(card&&mode==='idle'){
  const button=node('button','Correct Saved Scorecard');
  button.type='button';
  button.className='tour-table-toggle';
  button.onclick=()=>{
   editing={expectedRound:current.cards.length,expectedSignature:card.signature,expectedCard:JSON.stringify(card)};
   startEntry('manual');
   byId('date').value=card.date;
   byId('total').value=card.total;
   byId('scores').value=card.scores?.join(' ')??'';
   byId('metrics').value=formatMetrics(card.metrics??[]);
   restoreDifficulty(card);
  };
  saved.append(node('p','Saved round '+current.cards.length+' · '+card.date+' · '+card.total+' strokes'),button);
 }
 if(hydrate){
  const preferences=current??career.preferences?.[division]??careerEvents.at(-1);
  for(const key of ['course','tee'])byId(key).value=mode==='idle'?'':current?.[key]??'';
  byId('putting').value=division==='outdoor'?'manual':preferences?.putting??'';
  byId('mulligans').value=preferences?.mulligans??'';
  useSetup(current?{...preferences,simulatorRules:current.cards.at(-1)?.simulatorRules??current.simulatorRules,
   device:current.cards.at(-1)?.device}:preferences);
  listSetups(career);
  byId('member').value=current?.member??career.events[0]?.member??value('member');
 }
 lockedSoftware=current?.simulatorRules??'';
 for(const key of ['course','tee','putting','mulligans'])byId(key).disabled=!!current;
 byId('member').readOnly=!!career.events.length;
 form.querySelector('[type=submit]').disabled=!available&&!editing;
 updateConditions();
}
function updateConditions(){
 showDifficulty();
 const simulator=value('division')==='simulator';
 byId('simulatorRules-label').hidden=!simulator;
 byId('platform').required=simulator;
 byId('device-label').hidden=!simulator;
 byId('setup-label').hidden=!simulator||byId('setup').options.length<2;
 const changed=simulator&&lockedSoftware&&selectedSoftware()!==lockedSoftware;
 byId('layout-label').hidden=!changed;
 byId('layoutConfirmed').required=!!changed;
 byId('custom-label').hidden=!simulator||value('platform')!=='Other';
}
const refreshSoftware=()=>{
 byId('layoutConfirmed').checked=false;
 updateConditions();
};
byId('platform').onchange=refreshSoftware;
byId('simulatorRules').oninput=refreshSoftware;
const context={season:value('season'),division:value('division')};
function mayLeaveEntry(){
 return !['manual','upload'].includes(mode)||confirm('Discard this unsigned scorecard?');
}
for(const key of ['season','division'])byId(key).onchange=()=>{
 if(!mayLeaveEntry()){byId(key).value=context[key];return;}
 context[key]=value(key);
 resetEntry();
 render({hydrate:true});
};
function startEntry(next){
 mode=next;
 byId('date').value=new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10);
 render({hydrate:true});
 if(next==='upload')byId('screenshot-desk').open=true;
 else byId('total').focus({preventScroll:true});
}
byId('export').onclick=()=>{
 const career=loadTour(localStorage);
 if(!career.events.length&&!career.practiceRounds?.length)return;
 const url=URL.createObjectURL(new Blob([JSON.stringify(career,null,2)],{type:'application/json'}));
 const link=node('a','');
 link.href=url;link.download='dagger-tour-career.json';
 document.body.append(link);
 link.click();
 link.remove();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
};
byId('restore').onchange=async event=>{
 try{
  const file=event.target.files[0];
  if(!file)return;
  if(file.size>5*1024*1024)throw Error('Choose a Tour backup under 5 MB.');
  const raw=await file.text();
  const career=readCareerBackup(raw);
  const rounds=career.events.reduce((count,item)=>count+item.cards.length,career.practiceRounds?.length??0);
  if(!confirm('Restore '+rounds+' signed round'+(rounds===1?'':'s')+' into this browser?'))return;
  restoreCareerBackup(localStorage,raw);
  resetEntry();
  render({hydrate:true});
  set('recovery-status','Tour career restored on this device.');
 }catch(error){set('recovery-status',error.message);}
 finally{event.target.value='';}
};
byId('upload-method').onclick=()=>{startEntry('upload');byId('image').click();};
byId('enter-method').onclick=()=>startEntry('manual');
byId('cancel-entry').onclick=()=>{if(mayLeaveEntry()){resetEntry();render({hydrate:true});}};
byId('return-central').onclick=()=>{resetEntry();render({hydrate:true});};
const formatMetrics=metrics=>metrics.map(({label,value})=>label+': '+value).join('\n');
const imageHoles=Array.from({length:18},(_,i)=>{
 const label=node('label',String(i+1));
 const input=document.createElement('input');
 input.inputMode='numeric';
 input.maxLength=2;
 input.setAttribute('aria-label','Screenshot hole '+(i+1)+' strokes');
 label.append(input);
 byId('image-holes').append(label);
 return input;
});
const imageFields=['course','tee','date','metrics'];
let imageUrls=[];
let imageCards=[];
let imageRevision=0;
function clearImage(){
 ++imageRevision;
 for(const url of imageUrls)URL.revokeObjectURL(url);
 imageUrls=[];
 imageCards=[];
 byId('image').value='';
 byId('image').disabled=false;
 byId('image-previews').replaceChildren();
 byId('image-review').hidden=true;
 for(const key of [...imageFields,'total'])byId('image-'+key).value='';
 for(const input of imageHoles)input.value='';
 set('image-nines','');
 set('image-status','');
}
function resetEntry(){
 mode='idle';
 editing=null;
 byId('layoutConfirmed').checked=false;
 for(const key of ['course','tee','date','total','scores','metrics','import','fallback-par',...difficultyFields])byId(key).value='';
 byId('advanced').open=false;
 clearImage();
 set('status','');
}
byId('image-clear').onclick=()=>{if(!imageUrls.length||mayLeaveEntry()){resetEntry();render({hydrate:true});}};
function imageScores(){
 return imageHoles.map(input=>input.value.trim());
}
function updateNines(){
 const strokes=imageScores();
 const sum=nine=>nine.every(score=>/^(?:[1-9]|1\d|20)$/.test(score))?nine.reduce((total,score)=>total+Number(score),0):'—';
 set('image-nines','Front '+sum(strokes.slice(0,9))+' · Back '+sum(strokes.slice(9)));
}
for(const input of imageHoles)input.oninput=updateNines;
byId('image').onchange=async event=>{
 const files=[...event.target.files];
 if(!files.length)return;
 if(files.length+imageUrls.length>4||files.some(file=>!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024)){
  set('image-status','Choose up to four PNG, JPEG or WebP images, each under 12 MB.');
  event.target.value='';
  return;
 }
 const revision=++imageRevision;
 byId('image').disabled=true;
 byId('image-apply').disabled=true;
 byId('image-review').hidden=false;
 try{
  for(const [index,file] of files.entries()){
   if(revision!==imageRevision)return;
   const url=URL.createObjectURL(file);
   imageUrls.push(url);
   const link=node('a','View photo '+imageUrls.length);
   link.href=url;link.target='_blank';link.rel='noopener';
   byId('image-previews').append(link);
   set('image-status','Reading photo '+(index+1)+' of '+files.length+'…');
   try{
    const text=await readScorecardImage(file);
    if(revision!==imageRevision)return;
    imageCards.push(extractScorecard(text));
   }catch{
    if(revision!==imageRevision)return;
   }
  }
  const card=mergeScorecardImages(imageCards);
  for(const key of ['course','tee','date'])byId('image-'+key).value=card[key];
  byId('image-metrics').value=formatMetrics(card.metrics);
  imageHoles.forEach((input,i)=>{input.value=card.scores[i];});
  byId('image-total').value=card.total||(card.scores.every(Boolean)?card.scores.reduce((a,b)=>a+b,0):'');
  updateNines();
  set('image-status',!imageCards.length?'Photo reading is unavailable. You can enter the gross score from the card.':
   card.conflicts.length?'Review conflicting values: '+card.conflicts.join(', ')+'.':'Review your scorecard before signing.');
 }finally{
  if(revision===imageRevision){byId('image').disabled=false;byId('image').value='';byId('image-apply').disabled=false;}
 }
};

byId('image-apply').onclick=()=>{
 try{
  const draft=Object.fromEntries([...imageFields,'total'].map(key=>[key,value('image-'+key).trim()]));
  const strokes=imageScores();
  if(strokes.some(Boolean)&&!strokes.every(Boolean)){
   if(!confirm('Some hole scores are missing. Use only the confirmed gross score?'))return;
  }
  const scores=strokes.every(Boolean)?parseScores(strokes.join(' ')):[];
  const total=scores.length?scores.reduce((a,b)=>a+b,0):Number(draft.total);
  if(!Number.isInteger(total)||total<18||total>360||(draft.total&&total!==Number(draft.total)))
   throw Error('Review the gross score and any entered hole scores.');
  for(const key of ['course','tee']){
   if(!byId(key).disabled)continue;
   if(draft[key]&&draft[key].toLowerCase()!==value(key).toLowerCase())
    throw Error('The screenshot '+key+' differs from this championship.');
   draft[key]=value(key);
  }
  if(!draft.course||!draft.tee||!draft.date)throw Error('Confirm the course, tees and round date.');
  mode='manual';
  render();
  for(const key of imageFields)if(!byId(key).disabled)byId(key).value=draft[key];
  byId('total').value=total;
  byId('scores').value=scores.join(' ');
  const image=mergeScorecardImages(imageCards);
  byId('par').value=image.par;
  byId('yards').value=image.yards;
  showDifficulty();
  set('status','Confirm the playing conditions and sign your scorecard.');
  form.scrollIntoView({block:'start'});
 }catch(error){set('image-status',error.message);}
};

byId('import').onchange=async event=>{
 try {
  const file=event.target.files[0];
  if(!file)return;
  if(file.size>65536)throw Error('Use an 18-row scorecard CSV.');
  const [heading,...lines]=(await file.text()).trim().split(/\r?\n/);
  const entries=lines.map(line=>line.trim().split(',').map(cell=>cell.trim()));
  if(!/^hole,\s*strokes$/i.test(heading)||entries.length!==18||
     entries.some(cells=>cells.length!==2||!/^\d{1,2}$/.test(cells[0]))||
     new Set(entries.map(row=>Number(row[0]))).size!==18||entries.some(row=>Number(row[0])<1||Number(row[0])>18))
   throw Error('Use a CSV with hole,strokes and one row for each of holes 1 to 18.');
  const scores=parseScores(entries.sort((a,b)=>Number(a[0])-Number(b[0])).map(row=>row[1]).join(' '));
  byId('scores').value=scores.join(' ');
  byId('total').value=scores.reduce((a,b)=>a+b,0);
  set('status','Scorecard loaded. Check course, tees, conditions and hole scores before confirming.');
 }catch(error){set('status',error.message);}
 finally{event.target.value='';}
};
form.onsubmit=event=>{
 event.preventDefault();
 try{
  const career=loadTour(localStorage);
  if(practice){
   const before=simulatorScorecards(career);
   const inputs=Object.fromEntries(fields.map(key=>[key,value(key)]));
   inputs.simulatorRules=selectedSoftware();
   const round=saveSimulatorRound(localStorage,{...inputs,...difficultyInput(),...editing});
   resetEntry();
   mode='signed';
   set('signed-championship',round.course+' · '+round.tee+' tees');
   signHandicap(career,round);
   set('signed-position',before.length&&before.every(card=>card.total>round.total)?'New Personal Simulator Best':'');
   set('signed-next','');
   render();
   byId('signed').focus();
   return;
  }
  const season=Number(value('season')),division=value('division');
  const before=career.events.find(item=>item.season===season&&item.division===division&&item.eventId===eventId);
  const previousRank=before&&leaderboard(before).find(row=>row.id==='member').rank;
  const inputs=Object.fromEntries(fields.map(key=>[key,value(key)]));
  if(division==='simulator'){
   inputs.simulatorRules=selectedSoftware();
   inputs.layoutConfirmed=byId('layoutConfirmed').checked;
  }
  const record=saveTourRound(localStorage,{eventId,season,division,...inputs,...difficultyInput(),...editing,correct:!!editing});
  const player=leaderboard(record).find(row=>row.id==='member');
  const card=record.cards.at(-1);
  const round=record.cards.length;
  const state=status(record);
  resetEntry();
  mode='signed';
  set('signed-championship',record.name+' · Round '+round+' · '+record.course+' · '+record.tee+' tees');
  set('signed-total',card.total+' strokes');
  set('signed-handicap','');
  if(division==='simulator')signHandicap(career,card);
  set('signed-position','Place '+player.rank+(previousRank&&previousRank!==player.rank?' · Previously '+previousRank:''));
  set('signed-next',state==='In progress'?'Next up · Round '+(round+1):
   state==='Missed cut'?'Missed the cut · Return to the calendar for your next championship.':
   player.rank===1?'Championship victory · View the final standings.':'Championship complete · View the final standings.');
  render();
  byId('signed').focus();
 }catch(error){set('status',error.message);}
};
try{render({hydrate:true});showDestination();}catch(error){set('status',error.message);byId('methods').hidden=true;}
