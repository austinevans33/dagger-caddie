import test from 'node:test';
import assert from 'node:assert/strict';
import {bagGapping,compareEquipment,filterPerformanceRows,measuredPerformanceRows,measurementDate,performanceSession,performanceTrends,summarizePerformance} from '../app/61f9e9de0a/performance-analytics.js';

const shot=(carry,equipment,lab={})=>({club:'7 iron',date:'2026-12-07T12:00:00Z',
 measurement:{source:'launch-monitor',carryYards:carry,lateralYards:-2},
 lab:{equipment,...lab}});

test('equipment comparison preserves different builds and excludes unmeasured entries',()=>{
 const rows=measuredPerformanceRows([shot(140,'Set A'),shot(160,'Set A',{spin:6800}),shot(169,'Set B'),
  {club:'7 iron',yards:190},{...shot(185,'Set B'),measurement:{source:'simulation',carryYards:185,lateralYards:0}}]);
 const [a,b]=compareEquipment(rows,'7 iron','Set A','Set B');
 assert.equal(a.carry.median,150);
 assert.equal(a.spin.median,6800);
 assert.equal(b.carry.median,169);
 assert.equal(b.spin,null);
 assert.equal(compareEquipment(rows,'7 iron','Set A','Set A'),null);
});

test('performance filters use explicit session dates, inclusive limits and opt-in representative shots',()=>{
 const rows=measuredPerformanceRows([shot(132,'Set A'),shot(159,'Set A',{date:'2026-12-02',marked:true})]);
 assert.equal(summarizePerformance(rows).carry.count,2);
 assert.equal(filterPerformanceRows(rows,{from:'2026-12-02',to:'2026-12-02',marked:true})[0].measurement.carryYards,159);
 assert.equal(filterPerformanceRows(rows,{to:'2026-12-01'}).length,0);
 assert.equal(measurementDate(shot(140,'Set A',{date:'2026-02-31'})),'');
 assert.throws(()=>filterPerformanceRows(rows,{from:'2026-12-08',to:'2026-12-01'}),/Start date/);
});

test('carry gaps and overlapping ranges require samples from both clubs',()=>{
 const a=[150,160,170].map(n=>shot(n,'A'));
 const b=[155,157,159].map(n=>({...shot(n,'A'),club:'8 iron'}));
 const c={...shot(100,'A'),club:'PW'};
 const [,second,third]=bagGapping(measuredPerformanceRows([...a,...b,c]));
 assert.equal(second.gap,3);
 assert.equal(second.overlap,true);
 assert.equal(third.gap,null);
});

test('editing a shot in an unnamed import preserves its session and keeps separate batches distinct',()=>{
 const imported=(batch,lab)=>({
  ...shot(165,'Set A'),launchMonitorBatch:batch,lab
 });
 const older=imported('1234567890abcdef',undefined);
 const selected=imported('1234567890abcdef',{marked:true,spin:6700,session:'  '});
 const other=imported('0987654321abcdef',{spin:6600});
 const rows=measuredPerformanceRows([older,selected,other]);
 const session=performanceSession(older);
 assert.equal(session,'2026-12-07 · Import 12345678');
 assert.equal(performanceSession(selected),session);
 assert.deepEqual(filterPerformanceRows(rows,{session}).map(({shot})=>shot),[older,selected]);
 assert.deepEqual(filterPerformanceRows(rows,{session,marked:true}).map(({shot})=>shot),[selected]);
 assert.equal(performanceSession({...selected,lab:{session:'Range check'}}),'2026-12-07 · Range check');
});


test('measured launch and spin trends use dated included shots and ignore missing readings',()=>{
 const rows=measuredPerformanceRows([
  shot(150,'A',{date:'2026-12-06',launch:18,spin:6200}),
  shot(160,'A',{date:'2026-12-06',launch:16}),
  shot(190,'A',{date:'2026-12-07',launch:30,excluded:true}),
  shot(170,'A')
 ]);
 const sample=filterPerformanceRows(rows);
 assert.equal(summarizePerformance(sample).carry.mean,160);
 assert.equal(summarizePerformance(sample).launch.mean,17);
 assert.equal(summarizePerformance(sample).spin.count,1);
 assert.deepEqual(performanceTrends(sample).map(row=>[row.date,row.launch?.mean]),[
  ['2026-12-06',17],['2026-12-07',undefined]
 ]);
});
