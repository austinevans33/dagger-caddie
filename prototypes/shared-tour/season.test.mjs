import test from 'node:test';
import assert from 'node:assert/strict';
import {sharedSeasonStandings} from './season.mjs';

test('shared season tables use finalized distinct editions and keep circuits separate',()=>{
 const chosen={season:2026,circuit:'challenger'};
 const edition={event:{id:'founders',state:'final',...chosen},standings:[{final:true,rows:[
  {memberId:'member-1',name:'Member',eligible:true,place:1},
  {memberId:'pro:pro-1',name:'Alden Ashcombe',fictional:true,eligible:true,place:2},
  {memberId:'member-2',name:'Incomplete',eligible:false,place:3}
 ]}]};
 const other={...edition,event:{...edition.event,id:'sim',circuit:'simulator'}};
 const pending={...edition,event:{...edition.event,id:'pending',state:'open'}};
 const rows=sharedSeasonStandings([edition,structuredClone(edition),other,pending],chosen);
 assert.deepEqual(rows.map(row=>[row.memberId,row.points,row.victories,row.completedEvents,row.rank]),
  [['member-1',60,1,1,1],['pro:pro-1',59,0,1,2]]);
 assert.throws(()=>sharedSeasonStandings([edition,{...edition,standings:[]}],chosen),/Conflicting/);
});
