import test from 'node:test';
import assert from 'node:assert/strict';
import {measuredClubDispersion} from '../app/61f9e9de0a/measured-shot-dispersion.js';
import {parseLaunchMonitorCsv,launchMonitorBatch,mergeLaunchMonitorBatch} from '../app/61f9e9de0a/launch-monitor-import.js';

const header='club,carry_yards,lateral_yards\n';
test('signed measurements are imported once without converting a target or drawing into a shot',async()=>{
 const rows=parseLaunchMonitorCsv(header+'7 IRON,150,-2\n7 Iron,150,-2\n7 Iron,152,1',['7 Iron']);
 const batch=await launchMonitorBatch(rows,new Date(0));
 assert.deepEqual(batch.map(row=>row.courseContext),[undefined,undefined,undefined]);
 const original={club:'7 Iron',yards:165,source:'ai-chat'};
 const merged=mergeLaunchMonitorBatch([original],batch);
 assert.equal(merged.count,3);
 assert.equal(merged.shots[0],original);
 assert.deepEqual(measuredClubDispersion(merged.shots,'7 Iron'),{count:3,carry:[150,152],lateral:[-2,1]});
 assert.equal(mergeLaunchMonitorBatch(merged.shots,await launchMonitorBatch(rows,new Date(1))).count,0);
});
test('bad rows reject an entire input without guessing unknown clubs, units or missing lateral',()=>{
 for(const row of ['8 Iron,140,-4','7 Iron,140,','7 Iron,140 m,-4','7 Iron,140,400','7 Iron,140,-4,7'])
  assert.throws(()=>parseLaunchMonitorCsv(header+row,['7 Iron']),/line 2/);
 assert.throws(()=>parseLaunchMonitorCsv('club,target_yards,lateral_yards\n7 Iron,140,0',['7 Iron']),/header/);
});
