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

test('configurable CSV mappings use selected carry and signed side, never total',async()=>{
 const {readMonitorExport,mapMonitorExport}=await import('../app/61f9e9de0a/launch-monitor-import.js');
 const table=readMonitorExport('"Club","Carry (yd)","Side (yd)","Total","Notes"\n7i,151,-2,173,"wind, calm"\n7 Iron,160,3,178,');
 const mapping={club:0,carry:1,lateral:2,units:'yards'};
 const rows=mapMonitorExport(table,mapping,['7 Iron']);
 assert.deepEqual(rows.map(row=>row.measurement.carryYards),[151,160]);
 assert.equal(rows[0].measurement.lateralYards,-2);
 assert.throws(()=>mapMonitorExport(table,{...mapping,carry:3},['7 Iron']),/measured carry/);
 assert.throws(()=>mapMonitorExport(table,{...mapping,units:''},['7 Iron']),/units/);
 assert.equal(mapMonitorExport(table,{...mapping,units:'meters'},['7 Iron'])[0].measurement.carryYards,151/.9144);
});
test('measured club profiles expose medians and guarded sample size labels',async()=>{
 const {measuredClubProfile}=await import('../app/61f9e9de0a/measured-shot-dispersion.js');
 const rows=[146,151,165].map((carryYards,i)=>({club:'7 Iron',measurement:{source:'launch-monitor',carryYards,lateralYards:[-7,-4,8][i]}}));
 assert.deepEqual(measuredClubProfile([...rows,{club:'7 Iron',yards:200}],'7 Iron'),{
  carryMiddleHalf:[148.5,158],lateralMiddleHalf:[-5.5,2],count:3,typicalCarry:151,typicalLateral:-4,sample:'small sample'
 });
});

test('correction retains import identity and deletion removes the measurement from dispersion',async()=>{
 const {reviseImportedMeasurement}=await import('../app/61f9e9de0a/launch-monitor-import.js');
 const batch=await launchMonitorBatch(parseLaunchMonitorCsv(header+'7 Iron,150,-2',['7 Iron']));
 const id={batch:batch[0].launchMonitorBatch,row:0};
 const updated=reviseImportedMeasurement(batch,id,{carryYards:154,lateralYards:3});
 assert.equal(updated[0].measurement.carryYards,154);
 assert.equal(mergeLaunchMonitorBatch(updated,batch).count,0);
 assert.throws(()=>reviseImportedMeasurement(batch,id,{carryYards:0,lateralYards:3}),/valid measured/);
 assert.deepEqual(reviseImportedMeasurement(updated,id,null),[]);
});

test('target selection uses measured median, excludes simulation and preserves sparse-club estimates',async()=>{
 const {buildCaddyClubBaseline,formatCaddyClubBaseline}=await import('../app/61f9e9de0a/caddy-club-baseline.js');
 const bag=[{name:'7 Iron',manualCarry:185},{name:'8 Iron',manualCarry:150}];
 const shots=[151,152,153,154,200].map(carryYards=>({club:'7 Iron',measurement:{source:'launch-monitor',carryYards,lateralYards:6}}));
 shots.push({club:'7 Iron',measurement:{source:'ghost',carryYards:200,lateralYards:-10}});
 const choice=buildCaddyClubBaseline(bag,154,shots);
 assert.equal(choice.choices[0].name,'7 Iron');
 assert.equal(choice.choices[0].carry,153);
 assert.match(formatCaddyClubBaseline(choice),/middle half 152–154 yd, 6 yd right/);
 assert.match(formatCaddyClubBaseline(choice),/8 Iron 150 yd saved carry/);
 assert.equal(buildCaddyClubBaseline(bag,154,shots.slice(0,4)).choices[0].name,'8 Iron');
 assert.equal(buildCaddyClubBaseline(bag,null,shots),null);
});

test('explicitly mapped RPM is retained and absent rows remain absent',async()=>{
 const {readMonitorExport,mapMonitorExport}=await import('../app/61f9e9de0a/launch-monitor-import.js');
 const table=readMonitorExport('Club,Carry,Side,Backspin RPM,Spin Axis\n7i,160,-4,6400,0\n7i,165,3,,2');
 const mapping={club:0,carry:1,lateral:2,spin:3,units:'yards'};
 const rows=mapMonitorExport(table,mapping,['7 iron']);
 assert.equal(rows[0].lab.spin,6400);
 assert.equal(rows[1].lab,undefined);
 assert.throws(()=>mapMonitorExport(table,{...mapping,spin:4},['7 iron']),/backspin/);
 assert.throws(()=>mapMonitorExport(table,{...mapping,spin:1},['7 iron']),/separate/);
});
