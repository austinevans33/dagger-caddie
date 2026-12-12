import test from 'node:test';
import assert from 'node:assert/strict';
import {calendar,field,crownQualification,saveTourRound} from '../app/61f9e9de0a/tour-career.js';
import {identities,roster,seasonArchive,tourHistory} from '../app/61f9e9de0a/tour-universe.js';

test('every established competitor keeps their ID and a distinct stable biography and portrait',()=>{
 const pros=Object.values(roster);
 assert.equal(pros.length,59);
 assert.deepEqual(pros.map(pro=>pro.id),field.map(pro=>pro.id));
 assert.equal(new Set(pros.map(pro=>pro.bio)).size,59);
 assert.equal(new Set(pros.map(pro=>JSON.stringify(pro.portrait))).size,59);
 assert.deepEqual(Object.keys(identities),calendar.map(event=>event.id));
});

const card=(stroke)=>({total:stroke*18,scores:Array(18).fill(stroke),date:'2026-12-06'});
const completed=(id,season=2026)=>({
 eventId:id,season,division:'simulator',member:'Member',name:id,rounds:2,
 cards:[card(3),card(3)]
});

test('Crown Final grants an invitation from earned finishes and preserves existing entries',()=>{
 const wins=['founders','sandhills','coastal'].map(id=>completed(id));
 assert.equal(crownQualification(wins.slice(0,2)).eligible,false);
 assert.equal(crownQualification(wins).eligible,true);
 const major={...completed('heritage'),tier:'Major',rounds:4,cards:[card(3),card(3),card(3),card(3)]};
 assert.equal(crownQualification([major]).eligible,true);
 assert.equal(crownQualification([{...completed('crown'),rounds:4}]).eligible,true);
 const storage={getItem:()=>null,setItem:()=>assert.fail('locked entry may not write')};
 assert.throws(()=>saveTourRound(storage,{eventId:'crown',season:2026,division:'simulator',date:'2026-12-06',
  course:'A',tee:'B',member:'Member',putting:'auto',mulligans:'none',simulatorRules:'Auto',
  scores:Array(18).fill(4).join(' ')}),/Crown Final entry requires/);
});

test('archives preserve champion editions and derive consistent pro starts across seasons',()=>{
 const {profiles,editions}=tourHistory([completed('founders',2025),completed('sandhills')]);
 assert.equal(profiles.get('pro-1').starts,2);
 assert.equal(editions[0].winners[0].id,'member');
 assert.deepEqual(seasonArchive(editions).map(({year,eventCount})=>[year,eventCount]),[[2026,1],[2025,1]]);
});
