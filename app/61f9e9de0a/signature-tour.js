import {signatureDock,signatureHero,clubhouseIcon} from './signature-system.js';
import {calendar,crownQualification,leaderboard,loadTour,parseScores,saveTourRound,seasonStandings,status} from './tour-career.js';

import {identities,roster,seasonArchive,tourHistory} from './tour-universe.js';
import {extractScorecard,readScorecardImage} from './tour-scorecard-import.js';

const byId=name=>document.getElementById('tour-'+name);
const form=byId('form');
const value=name=>byId(name).value;
const set=(name,text)=>{byId(name).textContent=text;};
const fields=['member','date','course','tee','putting','mulligans','simulatorRules','scores','metrics'];
const route=new URLSearchParams(location.search);
let eventId=calendar.find(event=>event.id===route.get('event'))?.id??calendar[0].id;
const now=new Date();
const routeSeason=Number(route.get('season'));
byId('season').value=Number.isInteger(routeSeason)&&routeSeason>=2000&&routeSeason<=9999?routeSeason:now.getFullYear();
if(route.get('division')==='outdoor')byId('division').value='outdoor';
byId('date').value=new Date(now.getTime()-now.getTimezoneOffset()*60000).toISOString().slice(0,10);

byId('hero').replaceWith(signatureHero(document,{title:'The Dagger Tour',subtitle:'Your professional golf career',
 art:identities.founders.art,base:'./'}));
document.body.append(signatureDock(document,{current:'tour',icon:clubhouseIcon,labLabel:'The Lab'}));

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
function render({hydrate=false}={}){
 const career=loadTour(localStorage);
 const division=value('division'),season=Number(value('season'));
 const events=career.events.filter(e=>e.division===division&&e.season===season);
 byId('simulatorRules-label').hidden=division!=='simulator';
 byId('screenshot-desk').hidden=division!=='simulator';
 byId('simulatorRules').required=division==='simulator';
 const current=events.find(e=>e.eventId===eventId);
 const def=calendar.find(e=>e.id===eventId);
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
 const locked=eventId==='crown'&&!qualification.eligible;
 byId('screenshot-desk').hidden=division!=='simulator'||locked||!def.rounds;
 form.hidden=!def.rounds;
 byId('round-link').hidden=!def.rounds||locked;
 const roundState=current?status(current):!def.rounds?'Team competition':locked?'Qualification required':'Open for entry';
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
 table(byId('standings'),['Golfer','Points','Fictional earnings'],standings.map(row=>({member:row.id==='member',cells:[row.name,row.points,money(row.earnings)]})));
 table(byId('board'),['Place','Golfer','Gross'],rows.map(row=>({member:row.id==='member',cells:[row.cut?'CUT':row.rank,row.name,row.total]})));
 const {profiles,editions}=tourHistory(careerEvents);
 const rivals=[...profiles].filter(([,record])=>record.duels>=2)
  .sort((a,b)=>b[1].duels-a[1].duels||b[1].recent.date.localeCompare(a[1].recent.date));
 if(rivals.length){
  const [id,rival]=rivals[0];
  const losses=rival.duels-rival.memberWins-rival.ties;
  set('rivalry','Featured rivalry · '+roster[id].name+' · Your record '+rival.memberWins+'–'+losses+'–'+rival.ties+
   ' in finishes separated by two strokes or fewer. Last met at '+rival.recent.event+'.');
 }else set('rivalry','');
 byId('field').replaceChildren(...Object.values(roster).map(pro=>{
  const article=node('article','');
  const bio=node('div','');
  const record=profiles.get(pro.id);
  bio.append(node('small',pro.role+' · '+pro.nationality),node('strong',pro.name),
   node('p',pro.personality+' '+pro.style.toLowerCase()+'. Strength: '+pro.strength+'. Weakness: '+pro.weakness+'.'),
   node('p',pro.bio));
  if(record)bio.append(node('p',record.starts+' starts · '+record.wins+' wins · '+record.majors+' majors · '+record.cuts+' missed cuts'));
  if(record?.duels>=2)bio.append(node('p','Rivalry · '+record.duels+' close finishes'));
  article.append(portrait(pro.portrait),bio);
  return article;
 }));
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
  button.append(node('small',entered?status(entered):item.rounds?item.tier:'Team format pending'));
  if(item.id===eventId)button.setAttribute('aria-current','true');
  button.onclick=()=>{eventId=item.id;byId('correct').checked=false;render({hydrate:true});};
  return button;
 }));
 byId('correct-label').hidden=!current;
 if(hydrate){
  for(const key of ['course','tee','putting','mulligans','simulatorRules'])byId(key).value=current?.[key]??'';
  byId('member').value=current?.member??career.events[0]?.member??value('member');
 }
 for(const key of ['course','tee','putting','mulligans','simulatorRules'])byId(key).disabled=!!current;
 byId('member').readOnly=!!career.events.length;
 form.querySelector('[type=submit]').disabled=roundState!=='In progress'&&roundState!=='Open for entry'&&!byId('correct').checked;
}
for(const key of ['season','division'])byId(key).onchange=()=>{byId('correct').checked=false;render({hydrate:true});};
byId('correct').onchange=()=>{
 if(byId('correct').checked){
  const record=loadTour(localStorage).events.find(e=>e.eventId===eventId&&e.season===Number(value('season'))&&e.division===value('division'));
  byId('date').value=record.cards.at(-1).date;
  byId('scores').value=record.cards.at(-1).scores.join(' ');
  byId('metrics').value=formatMetrics(record.cards.at(-1).metrics??[]);
  byId('metrics-panel').open=!!value('metrics');
 }
 render();
};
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
let imageUrl;
let imageRevision=0;

function clearImage(){
 ++imageRevision;
 if(imageUrl)URL.revokeObjectURL(imageUrl);
 imageUrl=null;
 byId('image').value='';
 byId('image-preview').removeAttribute('src');
 byId('image-link').removeAttribute('href');
 byId('image-review').hidden=true;
 set('image-status','');
}

byId('image-clear').onclick=clearImage;
byId('image').onchange=async event=>{
 const file=event.target.files[0];
 if(!file)return;
 clearImage();
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>12*1024*1024){
  set('image-status','Choose a PNG, JPEG or WebP image under 12 MB.');
  return;
 }
 const revision=imageRevision;
 imageUrl=URL.createObjectURL(file);
 byId('image-preview').src=imageUrl;
 byId('image-link').href=imageUrl;
 for(const key of imageFields)byId('image-'+key).value='';
 for(const input of imageHoles)input.value='';
 set('image-text','');
 byId('image-review').hidden=false;
 byId('image-apply').disabled=true;
 set('image-status','Reading screenshot…');
 try{
  const text=await readScorecardImage(file,progress=>{
   if(revision===imageRevision)set('image-status','Reading screenshot · '+progress+'%');
  });
  if(revision!==imageRevision)return;
  const card=extractScorecard(text);
  set('image-text',text||'No text detected.');
  for(const key of ['course','tee','date'])byId('image-'+key).value=card[key];
  byId('image-metrics').value=formatMetrics(card.metrics);
  imageHoles.forEach((input,i)=>{input.value=card.scores[i];});
  set('image-status','Review every value against the screenshot. Fill any missing fields.');
 }catch{
  if(revision===imageRevision)set('image-status','Text recognition is unavailable. Enter the values from the preview.');
 }finally{
  if(revision===imageRevision)byId('image-apply').disabled=false;
 }
};

byId('image-apply').onclick=()=>{
 try{
  const draft=Object.fromEntries(imageFields.map(key=>[key,value('image-'+key).trim()]));
  const scores=parseScores(imageHoles.map(input=>input.value.trim()).join(' '));
  for(const key of ['course','tee']){
   if(!byId(key).disabled)continue;
   if(draft[key]&&draft[key].toLowerCase()!==value(key).toLowerCase())
    throw Error('The screenshot '+key+' differs from the locked championship settings.');
   draft[key]=value(key);
  }
  if(!draft.course||!draft.tee||!draft.date)throw Error('Confirm the screenshot’s course, tees and round date.');
  for(const key of imageFields)if(!byId(key).disabled)byId(key).value=draft[key];
  byId('scores').value=scores.join(' ');
  byId('metrics-panel').open=!!draft.metrics;
  byId('screenshot-desk').open=false;
  set('status','Screenshot values loaded. Confirm the competition settings and scorecard to count this round.');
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
  set('status','Scorecard loaded. Check course, tees, conditions and hole scores before confirming.');
 }catch(error){set('status',error.message);}
 finally{event.target.value='';}
};
form.onsubmit=event=>{
 event.preventDefault();
 try{
  const record=saveTourRound(localStorage,{eventId,season:Number(value('season')),division:value('division'),
   ...Object.fromEntries(fields.map(key=>[key,value(key)])),correct:byId('correct').checked});
  set('status','Confirmed on this device · '+record.name+' · Round '+record.cards.length+' · '+record.cards.at(-1).total+' strokes');
  byId('correct').checked=false;
  byId('scores').value='';
  byId('metrics').value='';
  clearImage();
  render();
 }catch(error){set('status',error.message);}
};
try{render({hydrate:true});}catch(error){set('status',error.message);form.querySelector('[type=submit]').disabled=true;}
