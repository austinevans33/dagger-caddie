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
