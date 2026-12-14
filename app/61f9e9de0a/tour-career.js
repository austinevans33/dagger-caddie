import {courseKey,normalizeTee,readDifficulty} from './simulator-ratings.js';
import {professionalRoster} from './tour-roster.js';
import {reviewScorecardMetrics} from './tour-scorecard-import.js';

export const TOUR_KEY = 'dcc_solo_tour_v1';
export const calendar = [
 ['founders','Founders Open',2], ['sandhills','Sandhills Classic',2],
 ['heritage','Heritage Championship',4,'Major'], ['blackwood','Blackwood Invitational',2],
 ['coastal','Coastal Open',2], ['sovereign','Sovereign Championship',4,'Major'],
 ['iron','Iron Crown',4,'Major'], ['president','President’s Cup',0,'Team competition'],
 ['dagger','Dagger Championship',4,'Major'], ['crown','Crown Final',4,'Season finale']
].map(([id,name,rounds,tier='Championship'])=>({id,name,rounds,tier}));

// Regular play starts in January. July and September are open for
// practice and catch-up. November hosts the Crown Final.
const openingMonths={founders:1,sandhills:2,heritage:3,blackwood:4,coastal:5,
 sovereign:6,iron:8,dagger:10,crown:11};
export function championshipOpening(year,id){
 const month=openingMonths[id];
 return year>=2027&&month?year+'-'+String(month).padStart(2,'0')+'-01':null;
}
export function championshipAvailable(year,id,now=Date.now()){
 const opening=championshipOpening(year,id);
 return !opening||now>=Date.parse(opening);
}

// Existing solo events use 59 fictional starters and one member. The reserve
// remains available to future formats without changing historical fields or cuts.
export const field = Array.from({length:59},(_,index)=>{
 const id='pro-'+(index+1);
 return {...professionalRoster[id],baseline:68+Math.floor(index/8),fictional:true};
});

function draw(key){
 let hash=2166136261;
 for(const char of key)hash=Math.imul(hash^char.charCodeAt(0),16777619);
 return (hash>>>0)%11;
}
export function proScore(event,pro,round){
 return event.fictionalRounds?.[pro.id]?.[round-1]??(pro.baseline+draw([event.season,event.eventId,event.division,pro.id,round].join('|'))-5);
}

export function loadTour(storage) {
 const raw=storage.getItem(TOUR_KEY);
 if(!raw)return {version:1,careerId:null,events:[]};
 const career=JSON.parse(raw);
 if(career?.version!==1||!Array.isArray(career.events))throw Error('Tour data has an unsupported format. Your saved data has been retained.');
 return career;
}

export function parseScores(value){
 const tokens=String(value).trim().split(/[\s,]+/);
 if(tokens.length!==18||tokens.some(n=>!/^\d{1,2}$/.test(n)||Number(n)<1||Number(n)>20))
  throw Error('Enter exactly 18 hole scores, each from 1 to 20.');
 return tokens.map(Number);
}

export function leaderboard(event,rounds){
 if(rounds===undefined){
  rounds=event.cards.length;
  if(rounds===2&&event.rounds>2&&leaderboard(event,2).some(row=>row.id==='member'&&row.cut))
   rounds=event.rounds;
 }
 if(!rounds)return [];
 const cut=rounds>2?new Set(leaderboard(event,2).filter(row=>!row.cut).map(row=>row.id)):null;
 const competitors=[{id:'member',name:event.member},...field];
 const totals=competitors.map(player=>{
  const played=cut&&!cut.has(player.id)?2:rounds;
  const scores=Array.from({length:played},(_,i)=>player.fictional?proScore(event,player,i+1):event.cards[i].total);
  return {...player,scores,total:scores.reduce((a,b)=>a+b,0),cut:!!cut&&!cut.has(player.id)};
 }).sort((a,b)=>Number(a.cut)-Number(b.cut)||a.total-b.total||a.id.localeCompare(b.id));
 const cutAt=rounds===2&&event.rounds>2?totals[29].total:Infinity;
 let rank=0;
 return totals.map((row,i)=>{
  if(i===0||row.cut!==totals[i-1].cut||row.total!==totals[i-1].total)rank=i+1;
  return {...row,rank,cut:row.cut||row.total>cutAt};
 });
}

export function status(event){
 if(event.cards.length===2&&event.rounds>2&&leaderboard(event).find(row=>row.id==='member').cut)return 'Missed cut';
 return event.cards.length===event.rounds?'Complete':'In progress';
}

export function crownQualification(events) {
 if(events.some(event=>event.eventId==='crown'))return {eligible:true,reason:'Your Crown Final entry is locked.'};
 const complete=events.filter(event=>event.eventId!=='crown'&&status(event)==='Complete');
 const wonMajor=complete.some(event=>event.tier==='Major'&&leaderboard(event).some(row=>row.id==='member'&&row.rank===1&&!row.cut));
 if(wonMajor)return {eligible:true,reason:'Qualified with a major victory this season.'};
 if(complete.length>=3)return {eligible:true,reason:'Qualified after three completed championship finishes.'};
 return {eligible:false,reason:'Crown Final entry requires a major victory or three completed championship finishes.'};
}

function readRoundInput(input,division){
 const {date,putting,mulligans}=input;
 const course=input.course.trim(),tee=input.tee.trim();
 const simulatorRules=division==='simulator'?String(input.simulatorRules??'').trim():'';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
  new Date(date).toISOString().slice(0,10)!==date||!course||!tee)
  throw Error('Enter the course, tees and round date.');
 if(!['manual','auto','gimme','other'].includes(putting)||!['none','allowed'].includes(mulligans)||
  (division==='outdoor'&&putting!=='manual'))
  throw Error('Confirm the putting method and mulligan rules. Outdoor rounds require manual putting.');
 if(division==='simulator'&&(!simulatorRules||simulatorRules.length>120))
  throw Error('Confirm the simulator and putting settings so subsequent rounds use the same conditions.');
 const scores=String(input.scores??'').trim()?parseScores(input.scores):null;
 const enteredTotal=String(input.total??'').trim();
 const total=scores?scores.reduce((sum,score)=>sum+score,0):Number(enteredTotal);
 if((!scores||enteredTotal)&&(!/^\d{2,3}$/.test(enteredTotal)||Number(enteredTotal)!==total||total<18||total>360))
  throw Error(scores?'Gross score must match the hole scores.':'Enter an 18-hole gross score from 18 to 360.');
 const metrics=reviewScorecardMetrics(input.metrics??'');
 const settings={course,tee,putting,mulligans,simulatorRules};
 const device=division==='simulator'&&['garmin-r10','full-swing-pro-2','other'].includes(input.device)?input.device:undefined;
 const signature=JSON.stringify([division,course.toLowerCase(),tee.toLowerCase(),date,scores??total]);
 const difficulty=division==='simulator'?readDifficulty(input):{};
 const card={date,...(device?{device}:{}),...(Object.keys(difficulty).length?{difficulty:{...difficulty,updatedAt:new Date().toISOString()}}:{}),...(scores?{scores}:{}),total,signature,...(metrics.length?{metrics}:{})};
 return {settings,card};
}

function duplicateRound(settings,card,record,other){
 return courseKey(settings.course)===courseKey(record.course)&&
  normalizeTee(settings.tee)===normalizeTee(record.tee)&&card.date===other.date&&card.total===other.total&&
  (!other.scores||!card.scores||JSON.stringify(other.scores)===JSON.stringify(card.scores));
}

function rememberSetup(career,settings,card){
 const {putting,mulligans,simulatorRules}=settings;
 const setup={putting,mulligans,simulatorRules,...(card.device?{device:card.device}:{})};
 const previous=career.preferences?.simulator?.setups??[];
 const existing=previous.filter(item=>item.device!==setup.device||item.simulatorRules!==setup.simulatorRules||
  item.putting!==setup.putting||item.mulligans!==setup.mulligans);
 career.preferences={...career.preferences,simulator:{...setup,setups:[setup,...existing].slice(0,8)}};
}

export function simulatorScorecards(career){
 const local=[...(career.practiceRounds??[]).map(round=>({...round,source:'Simulator Round'})),
  ...career.events.filter(event=>event.division==='simulator').flatMap(event=>event.cards.map(card=>({
   ...card,course:event.course,tee:event.tee,putting:event.putting,mulligans:event.mulligans,
   simulatorRules:card.simulatorRules??event.simulatorRules,source:event.name
  })))];
 for(const card of career.sharedRounds??[]){
  if(!local.some(other=>duplicateRound(card,card,other,other)))local.push(card);
 }
 return local;
}

export function recordSharedScorecards(storage,uid,event,{link=false}={}){
 const career=loadTour(storage);
 if(!uid||(!link&&career.sharedMemberUid!==uid))return false;
 if(career.sharedMemberUid&&career.sharedMemberUid!==uid)
  throw Error('This device’s Tour career is linked to another Dagger account.');
 const previous=career.sharedRounds??[];
 const rounds=event.cards.map(saved=>{
  const id=event.id+'|'+saved.round;
  const play={course:event.course,tee:event.tees,date:saved.date,putting:event.putting,mulligans:event.mulligans,
   simulatorRules:saved.platform??event.platform,device:saved.device,par:saved.par,total:saved.gross,
   scores:saved.scores?.join(' ')??''};
  const {settings,card}=readRoundInput(play,'simulator');
  const old=previous.find(row=>row.id===id);
  if(old&&JSON.stringify({...old.difficulty,updatedAt:undefined})===JSON.stringify({...card.difficulty,updatedAt:undefined}))
   card.difficulty=old.difficulty;
  return {...settings,...card,id,eventId:event.id,source:event.name+' · Shared Tour'};
 });
 const merged=[...previous.filter(round=>round.eventId!==event.id),...rounds];
 if(!link&&JSON.stringify(previous)===JSON.stringify(merged))return true;
 career.sharedMemberUid=uid;
 career.sharedRounds=merged;
 career.careerId??=globalThis.crypto.randomUUID();
 storage.setItem(TOUR_KEY,JSON.stringify(career));
 return true;
}

export function saveSimulatorRound(storage,input){
 const career=loadTour(storage);
 const {settings,card}=readRoundInput(input,'simulator');
 const rounds=career.practiceRounds??[];
 const previous=rounds.find(round=>round.id===input.practiceId);
 if(input.practiceId&&(!previous||input.expectedCard!==JSON.stringify(previous)))
  throw Error('This saved round changed. Reopen its scorecard to make a correction.');
 if(rounds.some(other=>other.id!==previous?.id&&duplicateRound(settings,card,other,other))||
  career.events.some(event=>event.division==='simulator'&&event.cards.some(other=>duplicateRound(settings,card,event,other))))
  throw Error('That scorecard is already recorded.');
 const record={...settings,...card,id:previous?.id??globalThis.crypto.randomUUID()};
 if(previous){
  const {corrections,...oldCard}=previous;
  record.corrections=[...(corrections??[]),oldCard];
 }
 career.careerId??=globalThis.crypto.randomUUID();
 career.practiceRounds=previous?rounds.map(round=>round.id===previous.id?record:round):[...rounds,record];
 rememberSetup(career,settings,card);
 storage.setItem(TOUR_KEY,JSON.stringify(career));
 return record;
}

export function saveTourRound(storage,input){
 const career=loadTour(storage);
 const definition=calendar.find(item=>item.id===input.eventId);
 const {season,division}=input;
 const member=career.events[0]?.member??input.member.trim();
 if(!definition?.rounds||!Number.isInteger(season)||season<2000||season>9999||
  !['simulator','outdoor'].includes(division)||!member)
  throw Error('Choose an event and provide the season and golfer.');
 const {settings,card}=readRoundInput(input,division);
 const {date,total,scores=null,metrics=[]}=card;
 const {course,tee,putting,mulligans,simulatorRules}=settings;
 const eventKey=[season,division,input.eventId].join('|');
 let event=career.events.find(item=>item.key===eventKey);
 if(!event&&!championshipAvailable(season,input.eventId))
  throw Error('This championship opens on '+championshipOpening(season,input.eventId)+'.');
 if(input.eventId==='crown'&&!event){
  const eligibility=crownQualification(career.events.filter(item=>item.season===season&&item.division===division));
  if(!eligibility.eligible)throw Error(eligibility.reason);
 }
 const correction=input.correct===true;
 const opens=championshipOpening(season,input.eventId);
 if(!event&&opens&&date<opens)throw Error('Only rounds played after the championship opens can count.');
 const previous=event?.cards.at(-1);
 if(correction&&!previous)throw Error('There is no confirmed round to correct.');
 if(event&&!correction&&status(event)!=='In progress')throw Error('This championship has concluded for this division.');
 if(event&&Object.keys(settings).some(key=>key!=='simulatorRules'&&(event[key]??'')!==settings[key]))
  throw Error('Course, tees and competition conditions are locked for this championship.');
 if(event&&event.simulatorRules!==simulatorRules&&input.layoutConfirmed!==true)
  throw Error('Course, tees and competition conditions are locked for this championship.');
 if(correction&&input.expectedRound!==undefined&&
  (input.expectedRound!==event.cards.length||input.expectedSignature!==previous.signature||
   (input.expectedCard!==undefined&&input.expectedCard!==JSON.stringify(previous))))
  throw Error('This saved round changed. Reopen its scorecard to make a correction.');
 const settingsDevice=card.device;
 const sameDetails=card=>JSON.stringify(card.scores??null)===JSON.stringify(scores);
 const duplicate=career.events.some(item=>item.division===division&&
  (division==='simulator'?courseKey(item.course)===courseKey(course)&&normalizeTee(item.tee)===normalizeTee(tee):
   item.course.toLowerCase()===course.toLowerCase()&&item.tee.toLowerCase()===tee.toLowerCase())&&item.cards.some(card=>card.date===date&&card.total===total&&
  (card===previous&&correction
   ?sameDetails(card)&&card.device===settingsDevice&&
    (card.simulatorRules??item.simulatorRules)===simulatorRules&&JSON.stringify(card.metrics??[])===JSON.stringify(metrics)&&
    JSON.stringify({...card.difficulty,updatedAt:undefined})===JSON.stringify({...readDifficulty(input),updatedAt:undefined})
   :!card.scores||!scores||sameDetails(card))));
 if(duplicate||(division==='simulator'&&(career.practiceRounds??[]).some(round=>duplicateRound(settings,card,round,round))))throw Error('That scorecard is already recorded.');
 const preceding=event?.cards[correction?event.cards.length-2:event.cards.length-1];
 if(preceding&&date<preceding.date)throw Error('Round dates must follow play order.');
 if(!event){
  event={key:eventKey,season,division,eventId:definition.id,name:definition.name,rounds:definition.rounds,
   tier:definition.tier,member,...settings,cards:[],corrections:[]};
  event.fictionalRounds=Object.fromEntries(field.map(pro=>[pro.id,
   Array.from({length:definition.rounds},(_,i)=>proScore(event,pro,i+1))]));
  career.events.push(event);
 }
 if(division==='simulator'&&simulatorRules!==event.simulatorRules)card.simulatorRules=simulatorRules;
 if(correction){
  event.corrections.push({round:event.cards.length,previous,recordedAt:new Date().toISOString()});
  event.cards[event.cards.length-1]=card;
 } else event.cards.push(card);
 career.careerId??=globalThis.crypto.randomUUID();
 if(division==='simulator')rememberSetup(career,settings,card);
 else career.preferences={...career.preferences,[division]:{putting,mulligans,simulatorRules}};
 storage.setItem(TOUR_KEY,JSON.stringify(career));
 return event;
}

export function seasonStandings(events){
 const points=new Map();
 for(const event of events.filter(e=>status(e)!=='In progress')){
  const weight=event.tier==='Major'||event.tier==='Season finale'?2:1;
  for(const row of leaderboard(event).filter(r=>!r.cut)){
   const current=points.get(row.id)??{id:row.id,name:row.name,points:0,wins:0,earnings:0};
   current.points+=Math.max(61-row.rank,0)*weight;
   current.earnings+=Math.max(61-row.rank,0)*500*weight;
   current.wins+=row.rank===1?1:0;
   points.set(row.id,current);
  }
 }
 return [...points.values()].sort((a,b)=>b.points-a.points||b.wins-a.wins||a.id.localeCompare(b.id));
}
