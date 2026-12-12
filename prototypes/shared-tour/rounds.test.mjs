import test from 'node:test';
import assert from 'node:assert/strict';
import {recordRound,projectStandings,finalizeEvent} from './rounds.mjs';

const event={
 state:'open',directorUid:'director',opensAt:10,closesAt:30,rounds:2,
 members:[{uid:'firebase-a',publicId:'a',displayName:'A'},{uid:'firebase-b',publicId:'b',displayName:'B'}],
 flights:[{id:'sim-blue',division:'simulator',setupId:'tpc-blue-sim'},{id:'outdoor-blue',division:'outdoor',setupId:'tpc-blue-outdoor'}]
};
const submit=(uid, patch={}, entry, now=20)=>recordRound({event,uid,now,entry,verifiedSetupId:patch.flightId==='outdoor-blue'?'tpc-blue-outdoor':'tpc-blue-sim',command:{
 id:'round-command-001',flightId:'sim-blue',expectedRevision:0,round:1,scores:Array(18).fill(4),...patch
}});

test('only signed-in members submit, in order, to a locked flight and within the server window',()=>{
 const first=submit('firebase-a').entry;
 assert.equal(submit(null).reason,'not-a-member');
 assert.equal(submit('firebase-b',{},first).reason,'wrong-entry-owner');
 assert.equal(submit('firebase-a',{round:2}).reason,'round-out-of-order');
 assert.equal(submit('firebase-a',{},undefined,30).reason,'event-closed');
 const changed={id:'round-command-002',flightId:'outdoor-blue',expectedRevision:1};
 assert.equal(submit('firebase-a',changed,first).reason,'flight-locked-or-unknown');
 assert.equal(submit('firebase-a',{...changed,expectedRevision:0},first).reason,'stale-revision');
});

test('idempotent retries and corrections keep one result and a private audit',()=>{
 const first=submit('firebase-a').entry;
 assert.equal(submit('firebase-a',{},first,35).replay,true);
 const scores=Array(18).fill(3);
 assert.equal(submit('firebase-a',{scores},first).reason,'command-id-reused');
 const second=submit('firebase-a',{id:'round-command-002',expectedRevision:1,scores},first).entry;
 assert.equal(second.cards.length,1);
 assert.equal(second.history[1].prior.gross,72);
 const outdoor=submit('firebase-b',{flightId:'outdoor-blue'}).entry;
 const [sim,out]=projectStandings(event,[second,outdoor]);
 assert.deepEqual(sim.rows,[{memberId:'a',name:'A',rounds:1,gross:54,place:1,eligible:false}]);
 assert.equal(out.rows[0].memberId,'b');
});


test('finalized flights award common champions only to complete, compatible members',()=>{
 const a=submit('firebase-a').entry;
 const b=submit('firebase-b').entry;
 const complete=submit('firebase-b',{id:'round-command-002',expectedRevision:1,round:2},b).entry;
 const mismatch=recordRound({event,uid:'firebase-a',now:20,verifiedSetupId:'other-course',command:{
  id:'round-command-001',expectedRevision:0,round:1,flightId:'sim-blue',scores:Array(18).fill(4)
 }});
 assert.equal(mismatch.reason,'setup-not-eligible');
 assert.equal(finalizeEvent({event,uid:'firebase-a',now:30,entries:[a,complete]}).reason,'not-the-director');
 assert.equal(finalizeEvent({event,uid:'director',now:29,entries:[a,complete]}).reason,'event-not-ready');
 const result=finalizeEvent({event,uid:'director',now:30,entries:[a,complete]});
 assert.equal(result.event.state,'final');
 assert.deepEqual(result.standings[0].champions,['b']);
 assert.deepEqual(result.standings[1].champions,[]);
});

test('the shared standings reveal only the reached portion of a frozen fictional field',()=>{
 const edition={...event,flights:[{...event.flights[0],
  fictionalField:[{id:'pro-1',name:'Alden Ashcombe',grossRounds:[71,69]}]}]};
 const entries=[submit('firebase-a').entry];
 const live=projectStandings(edition,entries)[0];
 assert.equal(live.rows[0].memberId,'pro:pro-1');
 assert.equal(live.rows[0].gross,71);
 assert.equal(live.rows[0].eligible,false);
 const final=projectStandings({...edition,state:'final'},entries)[0];
 assert.equal(final.rows[0].gross,140);
 assert.equal(final.rows[0].eligible,true);
 assert.equal(final.rows.find(row=>row.memberId!=='pro:pro-1').gross,72);
});
