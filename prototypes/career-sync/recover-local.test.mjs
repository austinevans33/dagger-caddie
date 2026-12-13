import assert from 'node:assert/strict';
import test from 'node:test';
import {planCareerSync} from './reconcile.mjs';
import {applyCareerRecovery} from './recover-local.mjs';

test('a delayed recovery cannot overwrite a score entered while it was loading or cross accounts',()=>{
 const raw=JSON.stringify({careerId:'fixture',practiceRounds:[{total:72}]});
 const uid='fixture-member',cloud={careerId:'fixture',revision:1,raw};
 const readCareer=JSON.parse;
 const plan=planCareerSync({uid,localRaw:null,cloud,checkpoint:null,readCareer});
 let local=null,active=uid;
 const storage={getItem:()=>local,setItem:(_,value)=>{local=value;}};
 const request={plan,expectedLocalRaw:null,requestUid:uid,currentUid:()=>active,storage,key:'career',readCareer};
 active='different-member';
 assert.equal(applyCareerRecovery(request).reason,'account-changed');
 active=uid;
 local=JSON.stringify({careerId:'fixture',practiceRounds:[{total:71}]});
 assert.equal(applyCareerRecovery(request).reason,'local-career-changed');
 assert.equal(JSON.parse(local).practiceRounds[0].total,71);
 local=null;
 assert.equal(applyCareerRecovery({...request,storage:{...storage,setItem(){throw Error('quota');}}}).reason,'local-write-failed');
 assert.equal(local,null);
 assert.equal(applyCareerRecovery(request).ok,true);
 assert.equal(local,raw);
});
