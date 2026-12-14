import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

const project='demo-dagger-shared-pilot';
assert.equal(process.env.FIREBASE_AUTH_EMULATOR_HOST,'127.0.0.1:9099');
assert.equal(process.env.FIRESTORE_EMULATOR_HOST,'127.0.0.1:8080');
const documents=`http://127.0.0.1:8080/v1/projects/${project}/databases/(default)/documents`;
const callable=`http://127.0.0.1:5001/${project}/us-central1/sharedTourPilot`;
async function call(url,method='POST',data,token){
 const response=await fetch(url,{method,headers:{'Content-Type':'application/json',
  ...(token?{Authorization:'Bearer '+token}:{})},body:data===undefined?undefined:JSON.stringify(data)});
 return {status:response.status,data:await response.json()};
}
async function account(){
 const response=await call('http://127.0.0.1:9099/identitytoolkit.googleapis.com/v1/accounts:signUp?key=local','POST',
  {email:`${randomUUID()}@example.test`,password:randomUUID(),returnSecureToken:true});
 assert.equal(response.status,200);
 return {uid:response.data.localId,token:response.data.idToken};
}
const [director,guest,outsider]=await Promise.all([account(),account(),account()]);
async function invoke(actor,action,options={},status=200){
 const result=await call(callable,'POST',{data:{action,...options}},actor?.token);
 assert.equal(result.status,status,JSON.stringify(result.data));
 return result.data.result;
}
const config=documents+'/sharedTourPilotConfig/control';
async function configure(enabled){
 const result=await call(config,'PATCH',{fields:{enabled:{booleanValue:enabled},memberUids:
  {arrayValue:{values:[director,guest].map(({uid})=>({stringValue:uid}))}}}},'owner');
 assert.equal(result.status,200);
}
await invoke(null,'list',{},401);
await invoke(director,'list',{},403);
await configure(true);
await invoke(outsider,'list',{},403);
const setup={course:'Pebble Beach',tees:'Blue',platform:'TrackMan',putting:'auto',mulligans:'none'};
const {id:eventId}=await invoke(director,'create',{...setup,name:'Pilot fixture',compatibleSoftware:true,displayName:'Director',mutationId:randomUUID(),timeZone:'UTC'});
const {invite}=await invoke(director,'invite',{eventId});
await invoke(outsider,'join',{eventId,invite,displayName:'Outside'},403);
await invoke(guest,'join',{eventId,invite,displayName:'Guest'});
const round={...setup,platform:'Home Tee Hero',device:'garmin-r10',par:72,eventId,confirmed:true,round:1,date:new Date().toISOString().slice(0,10),gross:72,expectedRevision:0,mutationId:randomUUID()};
await Promise.all([invoke(guest,'submit',round),invoke(guest,'submit',round)]);
const saved=await invoke(guest,'read',{eventId});
assert.equal(saved.cards.length,1);
assert.equal(saved.cards[0].gross,72);
assert.equal(saved.cards[0].platform,'Home Tee Hero');
assert.equal(saved.cards[0].device,'garmin-r10');
assert.equal(saved.cards[0].par,72);
for(const actor of [director,guest,outsider]){
 for(const path of [config,documents+'/sharedTourPilotEvents/'+eventId]){
  assert.equal((await call(path,'GET',undefined,actor.token)).status,403);
  assert.equal((await call(path,'PATCH',{fields:{enabled:{booleanValue:true}}},actor.token)).status,403);
 }
}
const original=await call(documents+'/sharedTourEvents/'+eventId,'GET',undefined,'owner');
assert.equal(original.status,404);
await configure(false);
await invoke(director,'read',{eventId},403);
console.log('Pilot emulator passed Firebase authentication, default-off, allowlist, invitations, idempotence, direct Firestore denial and shutdown.');
