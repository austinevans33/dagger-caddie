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

test('audited net receipts, reversals and penny splits conserve balances through archive and recovery',async()=>{
 const {parseTreasuryAmount,splitTreasuryAmount,treasurySettlement}=await import('../app/61f9e9de0a/trip-treasury.js');
 const {postTreasuryEvents,saveChampionship,readChampionships}=await import('../app/61f9e9de0a/trip-championship.js');
 let data;const storage={getItem:()=>data,setItem:(_,value)=>{data=value;}};
 const trip={id:'cup',players:[{id:'p0'},{id:'p1'},{id:'p2'}],archived:true,champions:['Austin']};
 saveChampionship(storage,trip);
 const shares=splitTreasuryAmount(parseTreasuryAmount('10.01'),['p1','p2','p0']);
 assert.deepEqual(shares.map(s=>s.cents),[334,334,333]);
 assert.throws(()=>parseTreasuryAmount('2.001'));
 const events=shares.slice(1).map(s=>({id:s.id,obligation:'stay:'+s.id,type:'terms',kind:'expense',status:'confirmed',from:s.id,to:'p0',cents:s.cents,note:'Lodging'}));
 let current=postTreasuryEvents(storage,'cup',events);
 const transfers=treasurySettlement(current);
 const receipts=transfers.map((row,i)=>({...row,id:'cash'+i,type:'net-payment',note:'Cash received'}));
 current=postTreasuryEvents(storage,'cup',receipts);
 assert.deepEqual(treasurySettlement(current),[]);
 assert.throws(()=>postTreasuryEvents(storage,'cup',[{...receipts[0],id:'duplicate'}]));
 current=postTreasuryEvents(storage,'cup',[{type:'reverse',id:'undo',receipt:'cash0',note:'Wrong payer'}]);
 assert.deepEqual(treasurySettlement(current),[transfers[0]]);
 assert.deepEqual(readChampionships(storage)[0].champions,['Austin']);
 assert.equal(Object.values(treasurySummary(current).balances).reduce((a,b)=>a+b,0),0);
 assert.throws(()=>postTreasuryEvents(storage,'cup',[{type:'reverse',id:'again',receipt:'cash0',note:'Duplicate'}]));
});
