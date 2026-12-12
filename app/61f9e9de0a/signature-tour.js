import {readCareerBackup,restoreCareerBackup} from './tour-career-recovery.js';
import {signatureDock,signatureHero,clubhouseIcon} from './signature-system.js';
import {calendar,field,leaderboard,loadTour,parseScores,saveTourRound,seasonStandings,status} from './tour-career.js';

import {extractScorecard,mergeScorecardImages,readScorecardImage} from './tour-scorecard-import.js';

const byId=name=>document.getElementById('tour-'+name);
const form=byId('form');
const value=name=>byId(name).value;
const set=(name,text)=>{byId(name).textContent=text;};
const fields=['member','date','course','tee','putting','mulligans','simulatorRules','scores','metrics','total'];
let mode='idle';
let editing=null;
let eventId=calendar[0].id;
const now=new Date();
byId('season').value=now.getFullYear();
byId('date').value=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);

byId('hero').replaceWith(signatureHero(document,{title:'The Dagger Tour',subtitle:'Your professional golf career',
 art:'./invitational-art/heritage.webp',base:'./'}));
document.body.append(signatureDock(document,{current:'clubhouse',icon:clubhouseIcon,labLabel:'The Lab'}));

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
const programmeArt={
 founders:'invitational-art/heritage.webp',
 sandhills:'invitational-art/course.webp',
 heritage:'clubhouse-art/invitational.webp',
 blackwood:'clubhouse-art/round.webp',
 coastal:'invitational-art/green.webp',
 sovereign:'signature-fairway-1200.webp',
 iron:'clubhouse-art/veteran.webp',
 dagger:'signature-money-clubhouse.webp',
 crown:'record-art/trophy.webp'
};
function render({hydrate=false}={}){
 const career=loadTour(localStorage);
 const division=value('division'),season=Number(value('season'));
 const events=career.events.filter(e=>e.division===division&&e.season===season);
 const current=events.find(e=>e.eventId===eventId);
 const def=calendar.find(e=>e.id===eventId);
 byId('export').hidden=!career.events.length;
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
 byId('broadcast-art').style.setProperty('--tour-event-art',
  'url("'+new URL(programmeArt[eventId],import.meta.url).href+'")');
 const roundState=current?status(current):'Open for entry';
 const previous=career.events.filter(e=>e.eventId===eventId&&e.division===division&&e.season<season&&status(e)!=='In progress')
  .sort((a,b)=>b.season-a.season)[0];
 const defending=previous?leaderboard(previous).filter(row=>!row.cut&&row.rank===1).map(row=>row.name).join(' & '):'';
 set('round-state',roundState+' · '+(current?.cards.length??0)+' / '+def.rounds+' rounds · Gross strokes'+
  (def.rounds===4?' · Top 30 and ties after 36 holes':'')+(defending?' · Defending champion: '+defending:''));
 const rows=current?leaderboard(current):[];
 const player=rows.find(row=>row.id==='member');
 const lead=rows[0];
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
 }else set('gazette',def.tier+' · '+def.rounds+' rounds · 60-player field');
 if(current?.cards.length===def.rounds-1&&!player.cut){
  const playing=rows.filter(row=>!row.cut).reverse();
  const position=playing.findIndex(row=>row.id==='member');
  const partner=playing[position%2===0?position+1:position-1];
  const featured=playing.slice(-2).reverse().map(row=>row.name).join(' and ');
  set('pairing','Final-round featured group · '+featured+
    (partner?' · Your group: '+player.name+' and '+partner.name:' · Your group: '+player.name));
 }else set('pairing','');
 const standings=seasonStandings(events);
 table(byId('standings'),['Golfer','Points','Fictional earnings'],standings.map(row=>({member:row.id==='member',cells:[row.name,row.points,money(row.earnings)]})));
 table(byId('board'),['Place','Golfer','Gross'],rows.map(row=>({member:row.id==='member',cells:[row.cut?'CUT':row.rank,row.name,row.total]})));
 const champions=careerEvents.filter(e=>status(e)!=='In progress');
 const encounters=new Map();
 const results=new Map();
 for(const championship of champions){
  const finish=leaderboard(championship).filter(row=>!row.cut);
  const member=finish.find(row=>row.id==='member');
  for(const row of finish.filter(row=>row.fictional)){
   const record=results.get(row.id)??{starts:0,wins:0,majors:0};
   record.starts++;
   if(row.rank===1){
    record.wins++;
    if(championship.tier==='Major')record.majors++;
   }
   results.set(row.id,record);
   if(member&&Math.abs(member.total-row.total)<=2)encounters.set(row.id,(encounters.get(row.id)??0)+1);
  }
 }
 byId('field').replaceChildren(...field.map(pro=>{
  const article=document.createElement('article');
  const record=results.get(pro.id);
  const close=encounters.get(pro.id);
  article.append(node('strong',pro.name),node('p',pro.nationality+' · '+pro.personality+' '+pro.style.toLowerCase()+
   '. Strength: '+pro.strength+'. Weakness: '+pro.weakness+'.'));
  if(record)article.append(node('p',record.starts+' completed starts · '+record.wins+' wins · '+record.majors+' majors'));
  if(close>=2)article.append(node('p','Rivalry watch · Finished within two strokes of you in '+close+' championships.'));
  return article;
 }));
 const soloEvents=calendar.filter(item=>item.rounds).length;
 const concluded=events.filter(event=>status(event)!=='In progress').length;
 set('season-progress',season+' '+division+' season · '+concluded+' of '+soloEvents+' solo events concluded');
 const seasonLeaders=standings.filter(row=>row.points===standings[0]?.points&&row.wins===standings[0]?.wins);
 set('awards',concluded===soloEvents&&seasonLeaders.length?
  'Season points '+(seasonLeaders.length===1?'champion':'co-champions')+' · '+seasonLeaders.map(row=>row.name).join(' & '):'');
 byId('trophies').replaceChildren(...(wins.length?wins.map(event=>{
  const trophy=node('article','');
  trophy.append(node('small',String(event.season)+' · '+event.tier),node('h3',event.name));
  return trophy;
 }):[node('p','Win a championship to add a trophy to your collection.')]));

 byId('champions').replaceChildren(...(champions.length?champions.map(e=>{
  const finish=leaderboard(e);
  return node('p',e.season+' '+e.name+' · '+finish.filter(r=>r.rank===1).map(r=>r.name).join(' & ')+' · '+finish[0].total+' strokes');
 }):[node('p','Champions will be recorded as tournaments conclude.')]));
 byId('calendar').replaceChildren(...calendar.map(item=>{
  const button=node('button',item.name);
  const entered=events.find(e=>e.eventId===item.id);
  button.type='button';
  button.append(node('small',entered?status(entered):item.rounds?item.tier:'Team format pending'));
  button.disabled=!item.rounds;
  if(item.id===eventId)button.setAttribute('aria-current','true');
  button.onclick=()=>{if(item.id!==eventId&&mayLeaveEntry()){eventId=item.id;resetEntry();render({hydrate:true});}};
  return button;
 }));
 const available=roundState==='In progress'||roundState==='Open for entry';
 byId('methods').hidden=mode!=='idle'||!available;
 form.hidden=mode!=='manual';
 byId('screenshot-desk').hidden=mode!=='upload';
 byId('signed').hidden=mode!=='signed';
 document.getElementById('round').textContent=editing?'Correct saved scorecard':mode==='signed'?'':'Sign your scorecard';
 const card=current?.cards.at(-1);
 const saved=byId('saved-round');
 saved.replaceChildren();
 if(card&&mode==='idle'){
  const button=node('button','Correct saved scorecard');
  button.type='button';
  button.className='tour-table-toggle';
  button.onclick=()=>{
   editing={expectedRound:current.cards.length,expectedSignature:card.signature,expectedCard:JSON.stringify(card)};
   startEntry('manual');
   byId('date').value=card.date;
   byId('total').value=card.total;
   byId('scores').value=card.scores?.join(' ')??'';
   byId('metrics').value=formatMetrics(card.metrics??[]);
  };
  saved.append(node('p','Saved round '+current.cards.length+' · '+card.date+' · '+card.total+' strokes'),button);
 }
 if(hydrate){
  const preferences=current??career.preferences?.[division]??careerEvents.at(-1);
  for(const key of ['course','tee'])byId(key).value=mode==='idle'?'':current?.[key]??'';
  byId('putting').value=division==='outdoor'?'manual':preferences?.putting??'';
  byId('mulligans').value=preferences?.mulligans??'';
  const rules=preferences?.simulatorRules??'';
  const known=[...byId('platform').options].find(option=>option.value.toLowerCase()===rules.toLowerCase());
  byId('platform').value=rules?known?.value??'Other':'';
  byId('simulatorRules').value=known?'':rules;
  byId('member').value=current?.member??career.events[0]?.member??value('member');
 }
 for(const key of ['course','tee','putting','mulligans','platform','simulatorRules'])byId(key).disabled=!!current;
 byId('member').readOnly=!!career.events.length;
 form.querySelector('[type=submit]').disabled=!available&&!editing;
 updateConditions();
}
function updateConditions(){
 const simulator=value('division')==='simulator';
 byId('simulatorRules-label').hidden=!simulator;
 byId('platform').required=simulator;
 byId('custom-label').hidden=!simulator||value('platform')!=='Other';
}
byId('platform').onchange=updateConditions;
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
 if(!career.events.length)return;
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
  const rounds=career.events.reduce((count,item)=>count+item.cards.length,0);
  if(!confirm('Restore '+rounds+' signed Tour round'+(rounds===1?'':'s')+' into this browser?'))return;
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
 for(const key of ['course','tee','date','total','scores','metrics','import'])byId(key).value='';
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
  const season=Number(value('season')),division=value('division');
  const before=career.events.find(item=>item.season===season&&item.division===division&&item.eventId===eventId);
  const previousRank=before&&leaderboard(before).find(row=>row.id==='member').rank;
  const inputs=Object.fromEntries(fields.map(key=>[key,value(key)]));
  if(division==='simulator')inputs.simulatorRules=before?.simulatorRules??
   (value('platform')==='Other'?value('simulatorRules').trim()||'Other':value('platform'));
  const record=saveTourRound(localStorage,{eventId,season,division,...inputs,...editing,correct:!!editing});
  const player=leaderboard(record).find(row=>row.id==='member');
  const card=record.cards.at(-1);
  const round=record.cards.length;
  const state=status(record);
  resetEntry();
  mode='signed';
  set('signed-championship',record.name+' · Round '+round+' · '+record.course+' · '+record.tee+' tees');
  set('signed-total',card.total+' strokes');
  set('signed-position','Place '+player.rank+(previousRank&&previousRank!==player.rank?' · Previously '+previousRank:''));
  set('signed-next',state==='In progress'?'Next up · Round '+(round+1):
   state==='Missed cut'?'Missed the cut · Return to the calendar for your next championship.':
   player.rank===1?'Championship victory · View the final standings.':'Championship complete · View the final standings.');
  render();
  byId('signed').focus();
 }catch(error){set('status',error.message);}
};
try{render({hydrate:true});}catch(error){set('status',error.message);byId('methods').hidden=true;}
