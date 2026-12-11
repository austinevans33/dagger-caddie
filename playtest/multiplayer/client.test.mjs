import {test} from 'node:test';
import assert from 'node:assert/strict';
import {multiplayerClient} from './client.mjs';

test('uncertain delivery can retry the same consent and operation ID without exposing it to another account',async()=>{
  const user={uid:'tester',getIdToken:async()=> 'mock-token'};
  const auth={currentUser:user};
  const calls=[];
  const client=multiplayerClient({auth,request:async (_,options)=>{
    calls.push(options.body);
    if(calls.length===1) throw new Error('Network disconnected');
    return {ok:true,json:async()=>({result:{status:'accepted'}})};
  }});
  const proposed={action:'accept',expectedRevision:3,termsHash:'same terms'};
  const prepared=client.prepare(proposed);
  await assert.rejects(prepared.confirm(),/disconnected/);
  proposed.termsHash='new terms';
  auth.currentUser={...user,uid:'different user'};
  await assert.rejects(prepared.confirm(),/sign in/i);
  auth.currentUser=user;
  assert.equal((await prepared.confirm()).status,'accepted');
  assert.equal((await prepared.confirm()).status,'accepted');
  assert.equal(calls.length,2);
  assert.equal(calls[0],calls[1]);
  assert.equal(JSON.parse(calls[1]).data.operationId,prepared.operationId);
});
