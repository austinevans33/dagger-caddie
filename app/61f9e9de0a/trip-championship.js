import {readActiveRound} from './starters-desk-session.js';
import {readSoloCard, soloPlayOrder, summarizeSoloCard} from './solo-scorecard.js';

const KEY='dcc_trip_championship_v1';
const FORMATS=['gross','net','team-gross','team-net'];
const clean=value=>String(value??'').trim();

export function createChampionship({name,format,players,rounds},id){
 name=clean(name);
 if(!name||name.length>80||!FORMATS.includes(format))throw Error('Enter a trip name and format.');
 if(!Array.isArray(players)||players.length<2||players.length>32)throw Error('Add 2 to 32 players.');
 if(!Array.isArray(rounds)||rounds.length<1||rounds.length>12)throw Error('Add 1 to 12 rounds.');
 const roster=players.map(({name,team,allowance},i)=>{
  name=clean(name);team=clean(team);
  if(!name||name.length>50||team.length>50||!Number.isInteger(allowance)||allowance< -10||allowance>54)
   throw Error('Enter player names and whole-number playing handicaps from -10 to 54.');
  if(format.startsWith('team-')&&!team)throw Error('Assign every player a team.');
  return {id:'p'+i,name,team,allowance};
 });
 if(new Set(roster.map(p=>p.name.toLowerCase())).size!==roster.length)throw Error('Player names must be unique.');
 if(format.startsWith('team-')){
  const sizes=new Map();
  for(const player of roster){
   const key=player.team.toLowerCase();
   sizes.set(key,(sizes.get(key)??0)+1);
  }
  if(sizes.size<2||new Set(sizes.values()).size!==1)throw Error('Use two or more equally sized teams for a team total.');
 }
 const itinerary=rounds.map(({date,course,holes,startHole},i)=>{
  date=clean(date);course=clean(course);
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(Date.parse(date))||
     new Date(date).toISOString().slice(0,10)!==date||!course||course.length>100||![9,18].includes(holes))
   throw Error('Every round needs a valid date, course and 9 or 18 holes.');
  if(startHole!==undefined&&(!Number.isInteger(startHole)||startHole<1||startHole>18))
   throw Error('Starting holes must be from 1 to 18.');
  return {id:'r'+i,date,course,holes,...(startHole!==undefined?{startHole}:{})};
 });
 return {id,name,format,players:roster,rounds:itinerary,results:{},bindings:{},archived:false};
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
const slot=(roundId,playerId)=>roundId+':'+playerId;
function getSlot(trip,roundId,playerId){
 const round=trip.rounds.find(row=>row.id===roundId);
 if(trip.archived||!round||!trip.players.some(row=>row.id===playerId))throw Error('Choose an active round and roster player.');
 return round;
}

export function postChampionshipScore(trip,roundId,playerId,gross){
 const round=getSlot(trip,roundId,playerId),key=slot(roundId,playerId);
 if(trip.bindings[key])throw Error('Edit this score on the linked scorecard.');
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
 if(clean(current.active.selection.course.name).toLowerCase()!==round.course.toLowerCase())
  throw Error('The active course must match the itinerary course name.');
 if(summarizeSoloCard(current.card).length!==round.holes)throw Error('Match the scorecard length to the trip round.');
 if(round.startHole!==undefined&&soloPlayOrder(current.card,current.active.selection.course.holeCount)[0]!==round.startHole)
  throw Error('Match the scorecard starting hole to the trip round.');
 if(readChampionships(storage).some(row=>row.id!==trip.id&&Object.values(row.bindings).includes(current.identity)))
  throw Error('This scorecard is already linked to another championship.');
 if(Object.entries(trip.bindings).some(([target,id])=>target!==key&&id===current.identity))
  throw Error('This scorecard is already linked to another player or round.');
 if(trip.bindings[key]&&trip.bindings[key]!==current.identity)throw Error('That slot already has a linked scorecard.');
 if(trip.results[key]?.source==='manual')throw Error('That slot already has a manually posted score.');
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
  if(JSON.stringify(results[key]??null)===JSON.stringify(result))continue;
  if(result)results[key]=result;
  else delete results[key];
  changed=true;
 }
 return changed?{...trip,results}:trip;
}

export function championshipStandings(trip){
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

export function replaceIncompleteCard(trip,roundId,playerId){
 const round=getSlot(trip,roundId,playerId),key=slot(roundId,playerId);
 if(!trip.bindings[key]||trip.results[key]?.holes===round.holes)
  throw Error('Only an incomplete linked card can be replaced.');
 const bindings={...trip.bindings},results={...trip.results};
 delete bindings[key];delete results[key];
 return {...trip,bindings,results};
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
