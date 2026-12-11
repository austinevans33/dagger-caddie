import test from 'node:test';
import assert from 'node:assert/strict';
import {bagGapping,compareEquipment,filterPerformanceRows,measuredPerformanceRows,measurementDate,summarizePerformance} from '../app/61f9e9de0a/performance-analytics.js';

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

test('excluded measurements stay in history and leave Lab and Caddy summaries',async()=>{
 const {measuredClubProfile}=await import('../app/61f9e9de0a/measured-shot-dispersion.js');
 const {performanceTrends}=await import('../app/61f9e9de0a/performance-analytics.js');
 const shots=[shot(150,'A'),shot(170,'A',{date:'2026-12-06',spin:6200}),shot(250,'A',{excluded:true})];
 const rows=measuredPerformanceRows(shots);
 assert.equal(filterPerformanceRows(rows,{includeExcluded:true}).length,3);
 assert.equal(measuredClubProfile(shots,'7 iron').typicalCarry,160);
 assert.deepEqual(performanceTrends(filterPerformanceRows(rows)).map(row=>[row.date,row.carry.median,row.spin?.median]),[
  ['2026-12-06',170,6200],['2026-12-07',150,undefined]
 ]);
});
