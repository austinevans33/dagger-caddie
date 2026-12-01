import test from 'node:test';
import assert from 'node:assert/strict';
import {labelMappedGhostLandings} from '../app/61f9e9de0a/ghost-mapped-landings.js';
import {simulateGhostHole} from '../app/61f9e9de0a/house-ghost-trail.js';

const square=(a,b)=>[[a,a],[a,b],[b,b],[b,a]];
test('mapped playback labels simulated surfaces and respects excluded polygon interiors',()=>{
 const shapes=[{type:'fairway',points:square(5,95)},
  {type:'water',points:square(20,80),interiors:[square(45,55)]}];
 const shot=x=>({kind:'simulated',x,y:x,lie:'Fairway / playable'});
 const original=[shot(.3),shot(.5),shot(.99),{...shot(.3),lie:'Holed'},{...shot(.3),kind:'measured'}];
 const result=labelMappedGhostLandings(original,shapes,100,100);
 assert.deepEqual(result.map(row=>row.mappedLanding),['mapped water','mapped fairway',undefined,undefined,undefined]);
 assert(original.every(s=>!s.mappedLanding));
 assert.equal(labelMappedGhostLandings(original,[],100,100),original);
});
test('simulation annotation preserves the original stroke count and scorecard-only playback',()=>{
 const round=simulateGhostHole({holeNumber:18,strokeCount:5,tier:'tenFifteen'});
 const withMap=labelMappedGhostLandings(round.shots,[{type:'green',points:square(0,100)}],100,100);
 assert.equal(withMap.length,5);
 assert.deepEqual(withMap.map(({number,x,y,lie})=>({number,x,y,lie})),
   round.shots.map(({number,x,y,lie})=>({number,x,y,lie})));
 assert.equal(withMap.at(-1).lie,'Holed');
});

test('a mapped bunker can produce a safe recovery without changing the simulated stroke count',async()=>{
 const {planMappedGhostRecovery}=await import('../app/61f9e9de0a/ghost-mapped-landings.js');
 const map=[{type:'bunker',points:square(10,40)},{type:'fairway',points:square(45,80)}];
 const shots=[
  {number:1,club:'Tee club',kind:'simulated',x:.2,y:.2},
  {number:2,club:'Approach club',kind:'simulated',x:.05,y:.05},
  {number:3,club:'Putter',kind:'simulated',x:.5,y:.5,lie:'Holed'},
 ];
 const result=planMappedGhostRecovery(shots,map,100,100,shot=>({...shot,x:.6,y:.6}));
 assert.deepEqual(result.map(shot=>shot.number),[1,2,3]);
 assert.equal(result[1].club,'Recovery shot');
 assert.equal(result[1].mappedLanding,'mapped fairway');
 assert.equal(result[2],shots[2]);
 assert.equal(planMappedGhostRecovery(shots,map,100,100,shot=>shot)[1].club,'Approach club');
 assert.equal(planMappedGhostRecovery(shots,[],100,100,()=>{}),shots);
});

test('practice styles take meaningfully different lines and keep putts and scores intact',async()=>{
  const {styleGhostShot}=await import('../app/61f9e9de0a/ghost-mapped-landings.js');
  const tee={number:1,kind:'simulated',club:'Tee club',lie:'Tee',x:.55,y:.55};
  const approach={...tee,number:2,club:'Approach club'};
  assert(styleGhostShot(tee,'professional').x<tee.x);
  assert(styleGhostShot(tee,'gunslinger').x>tee.x);
  assert(styleGhostShot(tee,'gunslinger').y<tee.y);
  assert.equal(styleGhostShot(tee,'grinder'),tee);
  assert(styleGhostShot(approach,'grinder').x<styleGhostShot(approach,'professional').x);
  assert(styleGhostShot(tee,'veteran').y>tee.y);
  const putt={...approach,club:'Putter'};
  assert.equal(styleGhostShot(putt,'gunslinger'),putt);
});
