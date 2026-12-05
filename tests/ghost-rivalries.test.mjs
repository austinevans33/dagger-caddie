import assert from 'node:assert/strict';
import test from 'node:test';
import {ghostRivalries} from '../app/61f9e9de0a/ghost-partial-archive.js';

test('completed House Ghost archives recover opponent and course records, skip duplicates and unfinished games',()=>{
 const course=JSON.stringify({selection:{course:{provider:'founders',providerCourseId:'rock',name:'The Rock'}}});
 const match=(id,tier,player,count)=>({id,tier,holesPlanned:9,startHole:18,course,
  holes:Array.from({length:count},()=>({par:4,player,ghost:4}))});
 const first=match('one','scratch',4,9),second=match('two','scratch',3,5),third=match('three','scratch',3,5);
 const records=[match('loss','fiveTen',5,5),third,third,match('partial','scratch',5,3),second,first];
 const saved=JSON.stringify(records);
 const [scratch,other]=ghostRivalries(JSON.parse(saved));
 assert.deepEqual(scratch,{tier:'scratch',wins:2,losses:0,halves:1,streak:2,
  courses:[{name:'The Rock',wins:2,losses:0,halves:1}]});
 assert.equal(other.streak,-1);
 assert.equal(JSON.stringify(records),saved);
});
