export const circuits = Object.freeze({
 simulator: {name: 'Simulator Tour', baseline: 0, division: 'simulator'},
 challenger: {name: 'Outdoor Challenger Tour', baseline: 10, division: 'outdoor', next: 'championship'},
 championship: {name: 'Outdoor Championship Tour', baseline: 5, division: 'outdoor', next: 'premier'},
 premier: {name: 'Outdoor Premier Tour', baseline: 0, division: 'outdoor'}
});

function sample(key){
 let hash=2166136261;
 for(const char of key)hash=Math.imul(hash^char.charCodeAt(0),16777619);
 hash=Math.imul(hash^(hash>>>16),0x85ebca6b);
 hash=Math.imul(hash^(hash>>>13),0xc2b2ae35);
 return ((hash^(hash>>>16))>>>0)/4294967296;
}

const styles=['precision','power','grinder','balanced'];

// Offsets are relative ability parameters; they never represent a member's index.
export function profileField(roster){
 const n=roster.length;
 if(!n||new Set(roster.map(player=>player.id)).size!==n)
  throw Error('The roster needs unique stable identities.');
 return roster.map((player,index)=>({
  id:player.id, name:player.name,
  abilityOffset:n===1?0:6*(index/(n-1)-0.5),
  spread:2.2+sample(player.id+'|consistency')*1.4,
  style:styles[index%styles.length]
 }));
}

const finiteBetween=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
const parFit=conditions=>finiteBetween(conditions.par,54,90);
export function lockEdition({id,season,circuit,rounds,conditions,field}){
 const spec=circuits[circuit];
 if(typeof id!=='string'||!id||!Object.hasOwn(circuits,circuit)||!spec||!Number.isInteger(season)||
    !Number.isInteger(rounds)||rounds<1||rounds>4||!conditions||
    !['easy','standard','demanding'].includes(conditions.setup)||
    !finiteBetween(conditions.wind,0,3)||!finiteBetween(conditions.courseRating,55,90)||
    !finiteBetween(conditions.slope,55,155)||!parFit(conditions)||
    !conditions.courseId||!conditions.teeId||
    (spec.division==='simulator'&&(!conditions.platform||!conditions.putting))||
    (spec.division==='outdoor'&&conditions.putting!=='manual')||
    typeof conditions.mulligans!=='boolean'||
    !Array.isArray(field)||!field.length||new Set(field.map(player=>player.id)).size!==field.length)
  throw Error('Lock a verified course, tees, competition settings and field before entry.');
 const settings=Object.freeze({...conditions});
 const results=Object.fromEntries(field.map(player=>{
  if(typeof player.id!=='string'||!player.id||!finiteBetween(player.abilityOffset,-12,20)||
     !finiteBetween(player.spread,1,7)||!styles.includes(player.style))throw Error('Invalid fictional field profile.');
  return [player.id,Object.freeze(Array.from({length:rounds},(_,index)=>{
   const key=[id,season,circuit,settings.courseId,settings.teeId,player.id,index].join('|');
   const z=Math.sqrt(-2*Math.log(Math.max(sample(key+'|1'),1e-9)))*Math.cos(2*Math.PI*sample(key+'|2'));
   const setup={easy:-0.6,standard:0,demanding:1.35}[settings.setup];
   const wind=0.75*settings.wind*(player.style==='grinder'?0.7:player.style==='power'?1.1:1);
   const contrast=player.style==='precision'&&settings.setup==='demanding'?-0.35:0;
   // The ability term models better-round potential. Typical gross includes
   // dispersion, course difficulty and event setup independently.
   const typicalDifferential=spec.baseline+player.abilityOffset+0.9*player.spread;
   const gross=settings.courseRating+(typicalDifferential+z*player.spread)*settings.slope/113+setup+wind+contrast;
   return Math.max(18,Math.min(360,Math.round(gross)));
  }))];
 }));
 return Object.freeze({id,season,circuit,rounds,conditions:settings,fictionalResults:Object.freeze(results)});
}

export const initialProgression = () => ({outdoorCircuit:'challenger',decisions:[]});

// Proposed pilot gates. Read only finalized, server- or engine-issued results.
export function earnedPromotion(progress, evidence, season){
 const from=progress.outdoorCircuit;
 if(!['challenger','championship'].includes(from))return null;
 const to=circuits[from].next;
 const current=evidence.events.filter(result=>result.circuit===from&&result.season===season&&result.final===true);
 const wins=new Set(current.filter(result=>result.kind==='championship'&&result.rank===1).map(result=>result.editionId));
 const qualifying=current.filter(result=>result.kind==='qualifier'&&result.rank>=1&&result.rank<=3&&result.fieldSize>=12);
 const standings=evidence.standings.find(result=>result.circuit===from&&result.season===season&&
  result.final===true&&result.rank>=1&&result.rank<=5&&result.completedEvents>=3);
 const basis=wins.size>=2?'championship victories':standings?'season standings':qualifying.length?'qualifying finish':null;
 return basis?{from,to,season,basis}:null;
}

export function decidePromotion(progress,evidence,season,decision){
 const offer=earnedPromotion(progress,evidence,season);
 if(!offer||!['accept','defer'].includes(decision))throw Error('No earned promotion is available.');
 const previous=progress.decisions.at(-1);
 if(previous?.decision==='defer'&&decision==='defer'&&previous.from===offer.from&&previous.season===season)
  return progress;
 return {...progress,outdoorCircuit:decision==='accept'?offer.to:offer.from,
  decisions:[...progress.decisions,{...offer,decision}]};
}

export function canEnterCircuit(progress,circuit,{alreadyEntered=false}={}){
 return Object.hasOwn(circuits,circuit)&&(alreadyEntered||circuit==='simulator'||circuit===progress.outdoorCircuit);
}

export function projectCareerLegacy(results){
 const editions=new Map();
 for(const result of results){
  if(!result.final||!Object.hasOwn(circuits,result.circuit)||!result.editionId||
   !Number.isInteger(result.season)||!Number.isInteger(result.rank)||result.rank<1)continue;
  const key=JSON.stringify([result.season,result.circuit,result.editionId]);
  const existing=editions.get(key);
  if(existing&&(existing.rank!==result.rank||existing.major!==result.major))
   throw Error('Conflicting records for a finalized edition.');
  editions.set(key,{...result});
 }
 const summary=Object.fromEntries(Object.keys(circuits).map(circuit=>[circuit,{victories:0,majors:0,seasons:{}}]));
 for(const event of editions.values()){
  const record=summary[event.circuit];
  const season=record.seasons[event.season]??{points:0,victories:0,events:0};
  season.events++;
  season.points+=Math.max(0,61-event.rank)*(event.major?2:1);
  if(event.rank===1){
   season.victories++;
   record.victories++;
   if(event.major)record.majors++;
  }
  record.seasons[event.season]=season;
 }
 return {
  victories:Object.values(summary).reduce((total,record)=>total+record.victories,0),
  majors:Object.values(summary).reduce((total,record)=>total+record.majors,0),
  circuits:summary,editions:[...editions.values()]
 };
}
