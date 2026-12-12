import test from 'node:test';
import assert from 'node:assert/strict';
import {recordRound,projectStandings} from './rounds.mjs';

const event={
 state:'open',opensAt:10,closesAt:30,rounds:2,
 members:[{uid:'firebase-a',publicId:'a',displayName:'A'},{uid:'firebase-b',publicId:'b',displayName:'B'}],
 flights:[{id:'sim-blue',division:'simulator'},{id:'outdoor-blue',division:'outdoor'}]
};
const submit=(uid, patch={}, entry, now=20)=>recordRound({event,uid,now,entry,command:{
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
