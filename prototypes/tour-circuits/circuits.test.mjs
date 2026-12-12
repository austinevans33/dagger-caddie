import test from 'node:test';
import assert from 'node:assert/strict';
import {circuits,profileField,lockEdition,initialProgression,earnedPromotion,decidePromotion,canEnterCircuit,projectCareerLegacy} from './circuits.mjs';
import {outdoorSource,linkOutdoorResult} from './live-round.mjs';
import {field} from '../../app/61f9e9de0a/tour-career.js';

const roster=profileField(field);
const conditions={courseId:'test-course',teeId:'blue',par:72,courseRating:72.4,slope:128,
 setup:'standard',wind:1,putting:'manual',mulligans:false};
const options={id:'test-edition',season:2026,rounds:2,conditions,field:roster};
const mean=edition=>{
 const values=Object.values(edition.fictionalResults).flat();
 return values.reduce((a,b)=>a+b,0)/values.length;
};

test('four circuits retain identities and model potential separately from average gross',()=>{
 assert.deepEqual(Object.values(circuits).map(circuit=>circuit.baseline),[0,10,5,0]);
 const challenger=lockEdition({...options,circuit:'challenger'});
 const championship=lockEdition({...options,circuit:'championship'});
 const premier=lockEdition({...options,circuit:'premier'});
 const sim=lockEdition({...options,circuit:'simulator',conditions:{...conditions,platform:'TrackMan',putting:'auto'}});
 assert.ok(mean(challenger)>mean(championship)&&mean(championship)>mean(premier));
 assert.ok(mean(sim)>72&&mean(sim)<80);
 assert.ok(new Set(Object.values(challenger.fictionalResults).flat()).size>=10);
 assert.deepEqual(Object.keys(challenger.fictionalResults),field.map(player=>player.id));
 assert.deepEqual(lockEdition({...options,circuit:'challenger'}),challenger);
 const difficult=lockEdition({...options,circuit:'challenger',conditions:{...conditions,courseRating:76,setup:'demanding',wind:3}});
 assert.ok(mean(difficult)>mean(challenger)+4);
 assert.throws(()=>lockEdition({...options,circuit:'challenger',conditions:{...conditions,slope:null}}),/Lock a verified/);
 assert.throws(()=>{challenger.fictionalResults[roster[0].id][0]=1;},TypeError);
});

test('promotion uses finalized same-circuit evidence and preserves a deferred offer',()=>{
 const fresh=initialProgression();
 const win={editionId:'one',rank:1,season:2026,circuit:'challenger',final:true,kind:'championship'};
 const evidence={events:[win,{...win}, {...win,editionId:'x',circuit:'simulator'}, {...win,editionId:'y',final:false}],standings:[]};
 assert.equal(earnedPromotion(fresh,evidence,2026),null);
 const qualified={...evidence,events:[...evidence.events,{...win,editionId:'two'}]};
 const deferred=decidePromotion(fresh,qualified,2026,'defer');
 assert.equal(deferred.outdoorCircuit,'challenger');
 assert.deepEqual(decidePromotion(deferred,qualified,2026,'defer'),deferred);
 const promoted=decidePromotion(deferred,qualified,2026,'accept');
 assert.equal(promoted.outdoorCircuit,'championship');
 assert.equal(promoted.decisions.length,2);
 assert.equal(earnedPromotion(promoted,{events:[],standings:[{circuit:'championship',season:2026,
  rank:5,completedEvents:3,final:true}]},2026).to,'premier');
 assert.equal(earnedPromotion(promoted,{events:[{circuit:'championship',season:2026,
  rank:3,fieldSize:12,final:true,kind:'qualifier'}],standings:[]},2026).to,'premier');
});

test('one completed source round can be linked only once and never rewritten',()=>{
 const edition=lockEdition({...options,circuit:'challenger'});
 const selectedAt=10;
 const identity='test-course|blue|10';
 const record={selectedAt,card:{identity,length:18,scores:Array(18).fill(4)},selection:{
  course:{providerCourseId:'test-course',holeCount:18},tee:{providerTeeId:'blue'}}};
 const original=structuredClone(record);
 assert.equal(outdoorSource(record).gross,72);
 const linked=linkOutdoorResult([],edition,record);
 assert.deepEqual(linked,[{editionId:'test-edition',circuit:'challenger',round:1,sourceId:identity,gross:72}]);
 assert.deepEqual(record,original);
 assert.throws(()=>linkOutdoorResult(linked,edition,record),/already counts/);
 assert.equal(outdoorSource({...record,card:{...record.card,length:9}}),null);
 assert.equal(outdoorSource({...record,card:{...record.card,scores:Array(18).fill(null)}}),null);
});

test('one career retains entire prior circuit records when its entry circuit advances',()=>{
 const progress={outdoorCircuit:'championship',decisions:[]};
 assert.equal(canEnterCircuit(progress,'challenger'),false);
 assert.equal(canEnterCircuit(progress,'challenger',{alreadyEntered:true}),true);
 assert.equal(canEnterCircuit(progress,'championship'),true);
 assert.equal(canEnterCircuit(progress,'simulator'),true);
 const win={editionId:'final',season:2026,circuit:'challenger',final:true,rank:1,major:true};
 const legacy=projectCareerLegacy([win,{...win},{...win,circuit:'simulator',rank:2,major:false}]);
 assert.equal(legacy.victories,1);
 assert.equal(legacy.majors,1);
 assert.equal(legacy.circuits.challenger.seasons[2026].points,120);
 assert.equal(legacy.circuits.simulator.seasons[2026].points,59);
 assert.equal(legacy.editions.length,2);
});
