import test from 'node:test';
import assert from 'node:assert/strict';
import {careerSnapshotService} from './snapshots.mjs';

test('one authenticated career survives replay, concurrent updates and recovery',async()=>{
 const users=new Map();
 let queue=Promise.resolve();
 const store={
  read:async uid=>users.get(uid),
  transact(uid,operation){
   const run=queue.then(()=>operation({read:async()=>users.get(uid),write:async value=>users.set(uid,value)}));
   queue=run.catch(()=>{});
   return run;
  }
 };
 const service=careerSnapshotService({store,readCareer:JSON.parse,clock:()=>123});
 const send=(uid,data)=>service({auth:uid?{uid}:null,data});
 const save=(score,expectedRevision,mutationId,careerId='career-1')=>({action:'save',
  raw:JSON.stringify({careerId,score}),expectedRevision,mutationId});
 const first=save(72,0,'first-device-request-01');
 assert.equal((await send(null,first)).reason,'member-sign-in-required');
 assert.equal((await send('golfer',first)).snapshot.revision,1);
 const [a,b]=await Promise.all([
  send('golfer',save(71,1,'first-device-request-02')),
  send('golfer',save(70,1,'other-device-request-01'))
 ]);
 assert.equal(a.ok,true);
 assert.equal(b.reason,'revision-conflict');
 assert.equal((await send('golfer',first)).snapshot.revision,2);
 assert.equal((await send('golfer',save(69,2,'unrelated-career-request','career-2'))).reason,'different-career');
 assert.equal(JSON.parse((await send('golfer',{action:'read'})).current.raw).score,71);
 assert.equal((await send('other',{action:'read'})).current,null);
});
