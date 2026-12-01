import test from 'node:test';
import assert from 'node:assert/strict';
import {recordTreasuryEvent,treasurySummary} from '../app/61f9e9de0a/trip-treasury.js';

test('local collections retain partial payments, corrections and duplicate receipts across recovery',()=>{
 const terms={id:'a',obligation:'buy-in:p0',type:'terms',kind:'commitment',status:'confirmed',from:'p0',to:'club',cents:1500,note:'Trip collection'};
 let trip=recordTreasuryEvent({players:[{id:'p0'}]},terms);
 const receipt={id:'b',obligation:terms.obligation,type:'payment',cents:500,note:'Cash received'};
 trip=recordTreasuryEvent(trip,receipt);
 assert.equal(recordTreasuryEvent(trip,receipt),trip);
 assert.throws(()=>recordTreasuryEvent(trip,{...terms,id:'c',status:'withdrawn'}));
 trip=recordTreasuryEvent(trip,{...terms,id:'c',cents:1000,note:'Correct amount'});
 assert.deepEqual(treasurySummary(JSON.parse(JSON.stringify(trip))).balances,{club:500,p0:-500});
 trip=recordTreasuryEvent(trip,{...receipt,id:'d'});
 assert.equal(treasurySummary(trip).obligations[0].status,'paid');
 assert.equal(trip.treasury.length,4);
});

test('offline settlement nets three obligations across players and excludes disputed amounts',async()=>{
 const {treasurySettlement}=await import('../app/61f9e9de0a/trip-treasury.js');
 let trip={players:['p2','p0','p1'].map(id=>({id}))};
 for(const [from,to,cents,status] of [['p0','p1',900,'confirmed'],['p1','p2',650,'confirmed'],['p2','p0',100,'confirmed'],['p0','club',300,'disputed']]){
  const id=from+'-'+to;
  trip=recordTreasuryEvent(trip,{type:'terms',id,obligation:id,from,to,cents,status,kind:'expense',note:'Cart share'});
 }
 const expected=[{from:'p0',to:'p1',cents:250},{from:'p0',to:'p2',cents:550}];
 assert.deepEqual(treasurySettlement(trip),expected);
 assert.deepEqual(treasurySettlement(JSON.parse(JSON.stringify(trip))),expected);
});
