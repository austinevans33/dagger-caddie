// Unofficial Dagger index. Uses reported gross and verified simulator tee
// difficulty, with no estimated adjusted gross, PCC or official handicap data.
const initial=[
 [3,1,-2],[4,1,-1],[5,1,0],[6,2,-1],[8,2,0],[11,3,0],
 [14,4,0],[16,5,0],[18,6,0],[19,7,0],[20,8,0]
];
const tenth=value=>Math.round(value*10)/10;
export function simulatorDifferential(card,verifiedTee,conditions){
 if(card.mulligans!=='none')return {reason:'Mulligans used'};
 if(!card.simulatorRules||!card.putting||card.putting==='other')return {reason:'Playing conditions are unconfirmed'};
 if(card.simulatorRules!==conditions?.simulatorRules||card.putting!==conditions.putting)
  return {reason:'Different simulator or putting conditions'};
 if((card.holes??18)!==18||!Number.isInteger(card.total)||card.total<18||card.total>360)
  return {reason:'Requires a completed 18-hole gross score'};
 if(!verifiedTee||verifiedTee.verified!==true||!verifiedTee.source||
  !Number.isFinite(verifiedTee.rating)||verifiedTee.rating<40||verifiedTee.rating>100||
  !Number.isInteger(verifiedTee.slope)||verifiedTee.slope<55||verifiedTee.slope>155)
  return {reason:'Verified simulator tee rating and slope unavailable'};
 return {value:tenth((card.total-verifiedTee.rating)*113/verifiedTee.slope)};
}

export function simulatorIndexHistory(cards,lookupTee,conditions){
 const keys=new Set(),eligible=[],history=[],excluded=[];
 const sorted=[...cards].sort((a,b)=>a.date.localeCompare(b.date));
 for(const card of sorted){
  const key=card.id??card.signature;
  if(!key||keys.has(key))continue;
  keys.add(key);
  const differential=simulatorDifferential(card,lookupTee(card),conditions);
  if(differential.reason){
   excluded.push({key,date:card.date,reason:differential.reason});
   continue;
  }
  eligible.push({key,date:card.date,differential:differential.value});
  const recent=eligible.slice(-20);
  const [,count,adjustment]=recent.length>=3?initial.find(([cap])=>recent.length<=cap):[];
  if(count){
   const selected=recent.map(row=>row.differential).sort((a,b)=>a-b).slice(0,count);
   history.push({key,date:card.date,index:tenth(selected.reduce((a,b)=>a+b,0)/count+adjustment)});
  }
 }
 return {index:history.at(-1)?.index??null,history,eligible,excluded};
}
