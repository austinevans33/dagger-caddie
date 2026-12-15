import {calendar,field,loadTour,TOUR_KEY} from './tour-career.js';

const positiveStrokes=value=>Number.isInteger(value)&&value>=18&&value<=360;
const validDate=value=>typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
 Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;
function validCard(card){
 return card&&validDate(card.date)&&positiveStrokes(card.total)&&typeof card.signature==='string'&&
  (card.scores===undefined||(Array.isArray(card.scores)&&card.scores.length===18&&
   card.scores.every(score=>Number.isInteger(score)&&score>=1&&score<=20)&&
   card.scores.reduce((sum,score)=>sum+score,0)===card.total))&&
  (card.metrics===undefined||(Array.isArray(card.metrics)&&card.metrics.every(metric=>
   typeof metric?.label==='string'&&typeof metric?.value==='string')));
}
export function readCareerBackup(raw){
 const career=loadTour({getItem:()=>raw});
 const keys=new Set(),practiceIds=new Set();
 const practice=career.practiceRounds??[];
 const shared=career.sharedRounds??[];
 const sharedIds=new Set();
 if(typeof career.careerId!=='string'||!career.careerId||(!career.events.length&&!practice.length&&!shared.length)||
   !Array.isArray(shared)||!shared.every(round=>{
    if(!validCard(round)||!career.sharedMemberUid||typeof career.sharedMemberUid!=='string'||
     !['id','eventId','source','course','tee','putting','mulligans','simulatorRules'].every(key=>typeof round[key]==='string'&&round[key])||
     sharedIds.has(round.id))return false;
    sharedIds.add(round.id);
    return true;
   })||
   !Array.isArray(practice)||!practice.every(round=>{
    if(!validCard(round)||typeof round.id!=='string'||practiceIds.has(round.id)||
     !['course','tee','putting','mulligans','simulatorRules'].every(key=>typeof round[key]==='string'&&round[key])||
     (round.corrections!==undefined&&(!Array.isArray(round.corrections)||!round.corrections.every(validCard))))return false;
    practiceIds.add(round.id);
    return true;
   })||
   !career.events.every(event=>{
    const definition=calendar.find(item=>item.id===event?.eventId);
    if(!definition?.rounds||definition.rounds!==event.rounds||!Number.isInteger(event.season)||
      !['simulator','outdoor'].includes(event.division)||typeof event.name!=='string'||
      event.key!==[event.season,event.division,event.eventId].join('|')||keys.has(event.key)||
      !['member','course','tee','putting','mulligans','simulatorRules'].every(key=>typeof event[key]==='string')||
      !Array.isArray(event.cards)||!event.cards.length||event.cards.length>event.rounds||!event.cards.every(validCard)||
      !Array.isArray(event.corrections)||!event.corrections.every(entry=>entry&&Number.isInteger(entry.round)&&
       entry.round>=1&&entry.round<=event.cards.length&&validCard(entry.previous))||
      !field.every(({id})=>Array.isArray(event.fictionalRounds?.[id])&&
       event.fictionalRounds[id].length===event.rounds&&event.fictionalRounds[id].every(positiveStrokes)))return false;
    keys.add(event.key);
    return true;
   }))throw Error('This file is not a complete Dagger Tour career backup.');
 return career;
}
export function restoreCareerBackup(storage,raw){
 const current=storage.getItem(TOUR_KEY);
 if(current!==null&&current!==undefined)
  throw Error('A Tour career already exists in this browser. Its records have been kept.');
 const career=readCareerBackup(raw);
 storage.setItem(TOUR_KEY,raw);
 return career;
}
