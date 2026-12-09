import {recordTreasuryEvent} from './trip-treasury.js';
import {readActiveRound} from './starters-desk-session.js';
import {allHeartClubRecord} from './all-heart-journal.js';
import {readCourseScorecard} from './active-course-context.js';
import {readSoloCard, soloPlayOrder, summarizeSoloCard} from './solo-scorecard.js';

const KEY='dcc_trip_championship_v1';
const FORMATS=['gross','net','team-gross','team-net','match','mixed'];
const clean=value=>String(value??'').trim();

export function createChampionship({name,format,players,rounds,brief},id){
 name=clean(name);
 if(!name||name.length>80||!FORMATS.includes(format))throw Error('Enter a trip name and format.');
 if(!Array.isArray(players)||players.length<2||players.length>32)throw Error('Add 2 to 32 players.');
 if(!Array.isArray(rounds)||rounds.length<1||rounds.length>12)throw Error('Add 1 to 12 rounds.');
 const roster=players.map(({name,team,allowance},i)=>{
  name=clean(name);team=clean(team);
  if(!name||name.length>50||team.length>50||!Number.isInteger(allowance)||allowance< -10||allowance>54)
   throw Error('Enter player names and whole-number playing handicaps from -10 to 54.');
  if((format.startsWith('team-')||format==='mixed')&&!team)throw Error('Assign every player a team.');
  return {id:'p'+i,name,team,allowance};
 });
 if(format==='match'&&roster.length!==2)throw Error('Head-to-head match play needs exactly two players.');
 if(new Set(roster.map(p=>p.name.toLowerCase())).size!==roster.length)throw Error('Player names must be unique.');
 if(format.startsWith('team-')||format==='mixed'){
  const sizes=new Map();
  for(const player of roster){
   const key=player.team.toLowerCase();
   sizes.set(key,(sizes.get(key)??0)+1);
  }
  if(format==='mixed'&&sizes.size!==2)throw Error('Mixed points needs two equally sized teams.');
  if(sizes.size<2||new Set(sizes.values()).size!==1)throw Error('Use two or more equally sized teams for a team total.');
 }
 const itinerary=rounds.map(({date,course,courseId,teeId,holes,startHole,format:roundFormat},i)=>{
  date=clean(date);course=clean(course);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
     new Date(date).toISOString().slice(0,10)!==date||!course||course.length>100||![9,18].includes(holes))
   throw Error('Every round needs a valid date, course and 9 or 18 holes.');
  if(startHole!==undefined&&(!Number.isInteger(startHole)||startHole<1||startHole>18))
   throw Error('Starting holes must be from 1 to 18.');
  const round={id:'r'+i,date,course,holes,...(clean(courseId)?{courseId:clean(courseId)}:{}),...(clean(teeId)?{teeId:clean(teeId)}:{}),...(startHole!==undefined?{startHole}:{})};
  if(format==='mixed'){
   round.format=roundFormat||'gross';
   if(!['gross','net','match'].includes(round.format))throw Error('Mixed rounds use gross, net or match.');
  }
  if((round.format??format)==='match')matchPlayOrder(round);
  return round;
 });
 return {id,name,format,players:roster,rounds:itinerary,...(brief?{brief}:{}),results:{},bindings:{},archived:false};
}

export function readChampionships(storage){
 const raw=storage.getItem(KEY);
 if(!raw)return [];
 const stored=JSON.parse(raw);
 if(stored.version!==1||!Array.isArray(stored.trips))throw Error('Trip history could not be restored.');
 return stored.trips;
}
export function saveChampionship(storage,trip){
 const trips=readChampionships(storage);
 const index=trips.findIndex(row=>row.id===trip.id);
 if(index<0)trips.unshift(trip);
 else {
  if(trips[index].archived)throw Error('This championship is archived.');
  trips[index]=trip;
 }
 storage.setItem(KEY,JSON.stringify({version:1,trips}));
 return trip;
}
// Only the financial journal may be updated after the competition is archived.
export function postTreasuryEvents(storage, tripId, events) {
 const trips=readChampionships(storage);
 const index=trips.findIndex(trip=>trip.id===tripId);
 if(index<0)throw Error('Choose a saved championship.');
 trips[index]=events.reduce(recordTreasuryEvent,trips[index]);
 storage.setItem(KEY,JSON.stringify({version:1,trips}));
 return trips[index];
}
const slot=(roundId,playerId)=>roundId+':'+playerId;
function getSlot(trip,roundId,playerId){
 const round=trip.rounds.find(row=>row.id===roundId);
 if(trip.archived||!round||!trip.players.some(row=>row.id===playerId))throw Error('Choose an active round and roster player.');
 return round;
}

export function postChampionshipScore(trip,roundId,playerId,gross){
 const round=getSlot(trip,roundId,playerId),key=slot(roundId,playerId);
 if(trip.bindings[key])throw Error('Edit this score on the linked scorecard.');
 if((round.format??trip.format)==='match')throw Error('Post hole scores for match play.');
 if(!Number.isInteger(gross)||gross<round.holes||gross>round.holes*15)throw Error('Enter a valid completed gross total.');
 return {...trip,results:{...trip.results,[key]:{gross,holes:round.holes,source:'manual'}}};
}

function activeCard(storage){
 const active=readActiveRound(storage),card=readSoloCard(storage);
 if(!active||!card)return null;
 const {course,tee}=active.selection;
 const identity=course.providerCourseId+'|'+tee.providerTeeId+'|'+active.selectedAt;
 return card.identity===identity?{active,card,identity}:null;
}

export function bindChampionshipCard(storage,trip,roundId,playerId){
 const round=getSlot(trip,roundId,playerId),key=slot(roundId,playerId);
 const current=activeCard(storage);
 if(!current)throw Error('Open the ordinary scorecard first.');
 if(round.courseId?current.active.selection.course.providerCourseId!==round.courseId:clean(current.active.selection.course.name).toLowerCase()!==round.course.toLowerCase())
  throw Error('The active course must match the itinerary course name.');
 if(round.teeId&&current.active.selection.tee.providerTeeId!==round.teeId)throw Error('Match the tee selected for this championship round.');
 if(summarizeSoloCard(current.card).length!==round.holes)throw Error('Match the scorecard length to the trip round.');
 if(round.startHole!==undefined&&soloPlayOrder(current.card,current.active.selection.course.holeCount)[0]!==round.startHole)
  throw Error('Match the scorecard starting hole to the trip round.');
 if(readChampionships(storage).some(row=>row.id!==trip.id&&Object.values(row.bindings).includes(current.identity)))
  throw Error('This scorecard is already linked to another championship.');
 if(Object.entries(trip.bindings).some(([target,id])=>target!==key&&id===current.identity))
  throw Error('This scorecard is already linked to another player or round.');
 if(trip.bindings[key]&&trip.bindings[key]!==current.identity)throw Error('That slot already has a linked scorecard.');
 if(trip.results[key]?.source==='manual')throw Error('That slot already has a manually posted score.');
 const order=soloPlayOrder(current.card,current.active.selection.course.holeCount);
 if((round.format??trip.format)==='match'&&JSON.stringify(order)!==JSON.stringify(matchPlayOrder(round)))
  throw Error('Match play scorecards must use the scheduled hole order.');
 return syncChampionshipCard(storage,{...trip,bindings:{...trip.bindings,[key]:current.identity}});
}

export function syncChampionshipCard(storage,trip){
 const current=activeCard(storage);
 if(!current||trip.archived)return trip;
 const results={...trip.results};
 let changed=false;
 for(const [key,identity] of Object.entries(trip.bindings)){
  if(identity!==current.identity)continue;
  const round=trip.rounds.find(row=>row.id===key.split(':')[0]);
  const summary=summarizeSoloCard(current.card);
  const result=summary.length===round?.holes?{gross:summary.total,holes:summary.count,source:'scorecard'}:null;
  if(result&&(round.format??trip.format)==='match'){
   const order=soloPlayOrder(current.card,current.active.selection.course.holeCount);
   if(JSON.stringify(order)!==JSON.stringify(matchPlayOrder(round)))continue;
   result.strokes=Object.fromEntries(order.filter(hole=>Number.isInteger(current.card.scores[hole-1]))
     .map(hole=>[hole,current.card.scores[hole-1]]));
  }
  if(JSON.stringify(results[key]??null)===JSON.stringify(result))continue;
  if(result)results[key]=result;
  else delete results[key];
  changed=true;
 }
 const bounties=syncBirdieBounties(storage,trip,current);
 const allHeart=linkedAllHeartRecords(storage,trip,current.identity);
 return changed||bounties!==trip.bounties||allHeart!==trip.allHeart?{...trip,results,bounties,allHeart}:trip;
}

export function championshipStandings(trip){
 if(trip.format==='mixed')return mixedCompetition(trip).individuals;
 if(trip.format==='match')return matchPlayStandings(trip);
 const groups=new Map(),nets=trip.format.endsWith('net'),teams=trip.format.startsWith('team-');
 for(const player of trip.players){
  const key=teams?player.team.toLowerCase():player.id;
  if(!groups.has(key))groups.set(key,{name:teams?player.team:player.name,players:[]});
  groups.get(key).players.push(player);
 }
 const ranks=[...groups.values()].map(({name,players})=>{
  let total=0,complete=0,holes=0;
  for(const round of trip.rounds){
   const results=players.map(player=>trip.results[slot(round.id,player.id)]);
   holes+=results.reduce((sum,row)=>sum+(row?.holes??0),0);
   if(results.some(row=>row?.holes!==round.holes))continue;
   complete++;
   total+=results.reduce((sum,row,i)=>sum+row.gross-(nets?players[i].allowance:0),0);
  }
  return {name,complete,holes,total:complete?total:null};
 }).sort((a,b)=>b.complete-a.complete||(a.total??0)-(b.total??0)||a.name.localeCompare(b.name));
 return ranks.map(row=>({...row,rank:row.complete?ranks.findIndex(other=>other.complete===row.complete&&other.total===row.total)+1:null}));
}

// Each scheduled pairing offers one point across all three scoring formats.
export function mixedCompetition(trip){
 const teams=new Map();
 for(const player of trip.players){
  const key=player.team.toLowerCase();
  if(!teams.has(key))teams.set(key,{name:player.team,players:[],total:0,wins:0});
  teams.get(key).players.push(player);
 }
 const [first,second]=teams.values();
 const individuals=new Map(trip.players.map(player=>[player.name,
  {name:player.name,holes:0,complete:0,total:0,wins:0}]));
 for(let i=0;i<first.players.length;i++){
  const players=[first.players[i],second.players[i]];
  for(const round of trip.rounds){
   const pairing=championshipStandings({...trip,format:round.format,players,rounds:[round]});
   const decided=pairing.every(row=>row.complete===1);
   const tied=decided&&pairing[0].total===pairing[1].total;
   for(const row of pairing){
    const individual=individuals.get(row.name);
    individual.holes+=row.holes;
    if(!decided)continue;
    const points=tied?0.5:Number(row.rank===1);
    const team=row.name===players[0].name?first:second;
    individual.total+=points;
    team.total+=points;
    individual.complete++;
    if(points===1){individual.wins++;team.wins++;}
   }
  }
 }
 function rank(rows){
  rows.sort((a,b)=>b.total-a.total||b.wins-a.wins||a.name.localeCompare(b.name));
  return rows.map(row=>({...row,rank:rows.findIndex(other=>row.total===other.total&&row.wins===other.wins)+1}));
 }
 return {individuals:rank([...individuals.values()]).map(row=>row.complete?row:{...row,rank:null,total:null}),
  teams:rank([...teams.values()].map(({name,total,wins})=>({name,total,wins})))};
}

export function replaceIncompleteCard(trip,roundId,playerId){
 const round=getSlot(trip,roundId,playerId),key=slot(roundId,playerId);
 if(!trip.bindings[key]||trip.results[key]?.holes===round.holes)
  throw Error('Only an incomplete linked card can be replaced.');
 const bindings={...trip.bindings},results={...trip.results};
 delete bindings[key];delete results[key];
 const bounties=trip.bounties?.map(row=>row.kind==='birdie'&&row.roundId===roundId&&row.playerId===playerId?
  {...row,claim:null}:row);
 return {...trip,bindings,results,bounties};
}

export function archiveChampionship(trip){
 if(trip.archived||championshipStandings(trip).some(row=>row.complete!==trip.rounds.length))
  throw Error('Complete every scheduled round before archiving.');
 const champions=championshipStandings(trip).filter(row=>row.rank===1).map(row=>row.name);
 return {...trip,archived:true,champions};
}

export function createNextEdition(trip,config,id){
 if(!trip.archived)throw Error('Archive this championship before starting the next edition.');
 return {...createChampionship(config,id),seriesId:trip.seriesId??trip.id,previousEditionId:trip.id};
}

export function matchPlayOrder(round){
 const first=round.startHole??1;
 if(round.holes===9&&first===10)return Array.from({length:9},(_,index)=>10+index);
 if(first>round.holes)throw Error('A nine-hole match starts within holes 1 to 9, or on 10 for the back nine.');
 return Array.from({length:round.holes},(_,index)=>(first-1+index)%round.holes+1);
}

export function postChampionshipHole(trip,roundId,playerId,hole,strokes){
 const round=getSlot(trip,roundId,playerId),key=slot(roundId,playerId);
 if((round.format??trip.format)!=='match')throw Error('Choose a match-play championship.');
 if(trip.bindings[key])throw Error('Edit this score on the linked scorecard.');
 if(!matchPlayOrder(round).includes(hole)||!Number.isInteger(strokes)||strokes<1||strokes>15)
  throw Error('Choose a scheduled hole and enter 1 to 15 strokes.');
 const scores={...trip.results[key]?.strokes,[hole]:strokes};
 const all=Object.values(scores);
 return {...trip,results:{...trip.results,[key]:{strokes:scores,holes:all.length,gross:all.reduce((sum,value)=>sum+value,0),source:'manual'}}};
}

function matchTimeline(trip,round,[first,second]){
 const left=trip.results[slot(round.id,first.id)]?.strokes??{};
 const right=trip.results[slot(round.id,second.id)]?.strokes??{};
 const holes=[];
 let lead=0;
 for(const hole of matchPlayOrder(round)){
  const a=left[hole],b=right[hole];
  if(!Number.isInteger(a)||!Number.isInteger(b))break;
  const change=Math.sign(b-a);
  lead+=change;
  holes.push({hole,lead,change});
  if(Math.abs(lead)>round.holes-holes.length)break;
 }
 const remaining=round.holes-holes.length;
 return {first,second,holes,lead,remaining,complete:remaining===0||Math.abs(lead)>remaining};
}

export function featuredChampionshipMatch(trip,round){
 if(!round||(round.format??trip.format)!=='match')return null;
 let pairs;
 if(trip.format==='mixed'){
  const team=trip.players[0].team.toLowerCase();
  const first=trip.players.filter(player=>player.team.toLowerCase()===team);
  const second=trip.players.filter(player=>player.team.toLowerCase()!==team);
  pairs=first.map((player,index)=>[player,second[index]]);
 }else pairs=[trip.players];
 return pairs.map(pair=>matchTimeline(trip,round,pair))
  .filter(match=>match.holes.length)
  .sort((a,b)=>Number(a.complete)-Number(b.complete)||Math.abs(a.lead)-Math.abs(b.lead)||b.holes.length-a.holes.length)[0]??null;
}

function matchPlayStandings(trip){
 const rows=trip.players.map(player=>({name:player.name,complete:0,holes:0,total:0}));
 for(const round of trip.rounds){
  const match=matchTimeline(trip,round,trip.players);
  const {lead,holes}=match;
  for(const row of rows)row.holes+=holes.length;
  if(!match.complete)continue;
  for(const row of rows)row.complete++;
  rows[0].total+=lead>0?1:lead===0?.5:0;
  rows[1].total+=lead<0?1:lead===0?.5:0;
 }
 rows.sort((a,b)=>b.total-a.total||a.name.localeCompare(b.name));
 return rows.map((row,index)=>({...row,total:row.complete?row.total:null,
  rank:row.complete?(rows[0].total===row.total?1:index+1):null}));
}

export const BOUNTY_TYPES=Object.freeze({
 birdie:'Birdie or better',pin:'Closest to the pin',drive:'Longest drive',
 rivalry:'Rivalry',custom:'Custom challenge',
});

export function createTripBounty(trip,{id,kind,title,criteria,roundId,hole,playerId}){
 const round=getSlot(trip,roundId,playerId);
 title=clean(title);criteria=clean(criteria);
 if(!id||!Object.hasOwn(BOUNTY_TYPES,kind)||!title||title.length>80||
    criteria.length>200||kind!=='birdie'&&!criteria)throw Error('Enter a challenge title and clear completion criteria.');
 if(!Number.isInteger(hole)||hole<1||hole>18)throw Error('Choose a physical hole from 1 to 18.');
 const bounties=trip.bounties??[];
 if(bounties.length>=36||bounties.some(row=>row.id===id))throw Error('This championship has too many bounties.');
 return {...trip,bounties:[...bounties,{id,kind,title,criteria,roundId:round.id,hole,playerId,claim:null}]};
}

export function claimTripBounty(trip,id,evidence){
 const bounty=(trip.bounties??[]).find(item=>item.id===id);
 if(trip.archived||!bounty||bounty.kind==='birdie'||bounty.claim?.confirmed)throw Error('This challenge cannot be edited.');
 evidence=clean(evidence);
 if(!evidence||evidence.length>200)throw Error('Enter the observed result to review before confirming.');
 return {...trip,bounties:trip.bounties.map(item=>item.id===id?{...item,claim:{evidence,confirmed:false}}:item)};
}

export function confirmTripBounty(trip,id){
 const bounty=(trip.bounties??[]).find(item=>item.id===id);
 if(trip.archived||!bounty?.claim||bounty.claim.confirmed)throw Error('Record an observed result first.');
 return {...trip,bounties:trip.bounties.map(item=>item.id===id?{...item,claim:{...item.claim,confirmed:true}}:item)};
}

function syncBirdieBounties(storage,trip,{card,active,identity}){
 if(!trip.bounties?.some(row=>row.kind==='birdie'&&trip.bindings[slot(row.roundId,row.playerId)]===identity))return trip.bounties;
 const known=readCourseScorecard(storage,active.selection);
 if(!known)return trip.bounties;
 const {length}=summarizeSoloCard(card);
 const played=new Set(soloPlayOrder(card,active.selection.course.holeCount));
 let changed=false;
 const bounties=trip.bounties.map(row=>{
  if(row.kind!=='birdie'||trip.bindings[slot(row.roundId,row.playerId)]!==identity)return row;
  const round=trip.rounds.find(round=>round.id===row.roundId);
  const par=known?.holes.find(hole=>hole.number===row.hole)?.par;
  const score=card.scores[row.hole-1];
  const eligible=round?.holes===length&&played.has(row.hole);
  const claim=eligible&&Number.isInteger(par)&&Number.isInteger(score)&&score<par?
    {confirmed:true,evidence:'Hole '+row.hole+' · '+score+' strokes on par '+par}:null;
  if(JSON.stringify(claim)===JSON.stringify(row.claim))return row;
  changed=true;
  return {...row,claim};
 });
 return changed?bounties:trip.bounties;
}

function linkedAllHeartRecords(storage,trip,identity){
 const binding=Object.entries(trip.bindings).find(([,id])=>id===identity);
 if(!binding)return trip.allHeart;
 let entries;
 try{entries=allHeartClubRecord(storage).filter(row=>row.roundId===identity);}catch{return trip.allHeart;}
 if(!entries.length)return trip.allHeart;
 const [roundId,playerId]=binding[0].split(':');
 const records=new Map((trip.allHeart??[]).map(row=>[row.id,row]));
 let changed=false;
 for(const {receipt} of entries){
  if(typeof receipt?.id!=='string'||!Number.isInteger(receipt.hole)||typeof receipt.headline!=='string')continue;
  const record={id:receipt.id,hole:receipt.hole,headline:receipt.headline,roundId,playerId};
  if(JSON.stringify(records.get(receipt.id))===JSON.stringify(record))continue;
  records.set(receipt.id,record);
  changed=true;
 }
 return changed?[...records.values()]:trip.allHeart;
}

export function seriesHonors(trips,trip){
 const series=trip.seriesId??trip.id, lifetime=new Map();
 const editions=trips.filter(row=>row.archived&&(row.seriesId??row.id)===series)
  .sort((a,b)=>b.rounds[0].date.localeCompare(a.rounds[0].date)||a.name.localeCompare(b.name))
  .map(row=>{
   const rankings=championshipStandings(row),champions=rankings.filter(rank=>rank.rank===1).map(rank=>rank.name);
   const division=row.format.startsWith('team-')?'Team':'Individual';
   for(const rank of rankings){
    if(!Number.isInteger(rank.rank))continue;
    const key=division+':'+rank.name.toLowerCase();
    const prior=lifetime.get(key)??{division,name:rank.name,editions:0,titles:0,bestFinish:rank.rank};
    lifetime.set(key,{...prior,editions:prior.editions+1,titles:prior.titles+(rank.rank===1?1:0),
     bestFinish:Math.min(prior.bestFinish,rank.rank)});
   }
   return {id:row.id,name:row.name,date:row.rounds[0].date,champions};
  });
 return {editions,lifetime:[...lifetime.values()].sort((a,b)=>a.division.localeCompare(b.division)||
  b.titles-a.titles||a.bestFinish-b.bestFinish||b.editions-a.editions||a.name.localeCompare(b.name))};
}
