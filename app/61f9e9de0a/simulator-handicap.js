import {simulatorScorecards} from './tour-career.js';
import {difficultyKey,referenceDifficulty} from './simulator-ratings.js';

export const simulatorMethodVersion=1;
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
 if(card.putting!==conditions?.putting)
  return {reason:'Different putting conditions'};
 if((card.holes??18)!==18||!Number.isInteger(card.total)||card.total<18||card.total>360)
  return {reason:'Requires a completed 18-hole gross score'};
 if(!verifiedTee||!['simulator','published','member','standard'].includes(verifiedTee.method)||
  !Number.isFinite(verifiedTee.rating)||verifiedTee.rating<40||verifiedTee.rating>100||
  !Number.isInteger(verifiedTee.slope)||verifiedTee.slope<55||verifiedTee.slope>155)
  return {reason:'Course par or rating and slope unavailable'};
 return {value:tenth((card.total-verifiedTee.rating)*113/verifiedTee.slope),reference:verifiedTee};
}

export function simulatorIndexHistory(cards,lookupTee,conditions){
 const keys=new Set(),eligible=[],history=[],excluded=[];
 const sorted=[...cards].sort((a,b)=>a.date.localeCompare(b.date));
 for(const card of sorted){
  const key=card.signature??card.id;
  if(!key||keys.has(key))continue;
  keys.add(key);
  const differential=simulatorDifferential(card,lookupTee(card),conditions);
  if(differential.reason){
   excluded.push({key,date:card.date,reason:differential.reason});
   continue;
  }
  eligible.push({key,date:card.date,differential:differential.value,reference:differential.reference,version:simulatorMethodVersion,card});
  const recent=eligible.slice(-20);
  const [,count,adjustment]=recent.length>=3?initial.find(([cap])=>recent.length<=cap):[];
  if(count){
   const selected=recent.map(row=>row.differential).sort((a,b)=>a-b).slice(0,count);
   history.push({key,date:card.date,index:tenth(selected.reduce((a,b)=>a+b,0)/count+adjustment)});
  }
 }
 return {index:history.at(-1)?.index??null,history,eligible,excluded};
}

// Keep automatic, manual and gimme putting separate. Different simulator
// platforms can contribute to the same recreational index under that policy.
export function careerSimulatorHandicap(career){
 const cards=simulatorScorecards(career);
 const remembered=new Map();
 for(const card of cards){
  const d=card.difficulty;
  if(!d||(!d.par&&d.rating===undefined))continue;
  const key=difficultyKey(card);
  const time=d.updatedAt??card.date;
  const previous=remembered.get(key);
  if(!previous||time>=previous.time)remembered.set(key,{...previous,...d,time});
 }
 const preferred=career.preferences?.simulator?.putting;
 const putting=['auto','gimme','manual'].includes(preferred)?preferred:
  [...cards].reverse().find(card=>['auto','gimme','manual'].includes(card.putting))?.putting??'auto';
 const result=simulatorIndexHistory(cards,card=>referenceDifficulty(card,remembered.get(difficultyKey(card))),{putting});
 return {...result,putting,provisional:result.index!==null&&result.eligible.length<20};
}

export function formatSimulatorHandicap(index){
 return index===null?'—':index<0?'+'+Math.abs(index).toFixed(1):index.toFixed(1);
}
