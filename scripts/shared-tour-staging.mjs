import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';

const project='dagger-country-club-staging';
const config=await readFile(new URL('../playtest/firebase-config.js',import.meta.url),'utf8');
assert.equal(config.match(/projectId:\s*"([^"]+)"/)?.[1],project);
const apiKey=config.match(/apiKey:\s*"([^"]+)"/)?.[1];
assert.ok(apiKey);
const endpoint=`https://us-central1-${project}.cloudfunctions.net/sharedTour`;
const firestore=`https://firestore.googleapis.com/v1/projects/${project}/databases/(default)/documents`;
const accounts=['DIRECTOR','GUEST','OUTSIDER'];

async function send(url,body,token,method='POST'){
 const response=await fetch(url,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),
  ...(token?{Authorization:'Bearer '+token}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const data=await response.json().catch(()=>null);
 return {status:response.status,data};
}
async function signIn(account){
 const email=process.env['SHARED_TOUR_'+account+'_EMAIL'];
 const password=process.env['SHARED_TOUR_'+account+'_PASSWORD'];
 if(!email||!password)throw Error('Missing staging test account environment values for '+account);
 const {status,data}=await send('https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key='+apiKey,{email,password,returnSecureToken:true});
 assert.equal(status,200,'Staging account sign-in failed for '+account);
 assert.ok(data.idToken&&data.localId);
 return {token:data.idToken,uid:data.localId};
}
const unauth=await send(endpoint,{data:{action:'list'}});
assert.equal(unauth.status,401,'Staging callable must exist and reject unauthenticated requests');
const [director,guest,outsider]=await Promise.all(accounts.map(signIn));
assert.equal(new Set([director.uid,guest.uid,outsider.uid]).size,3,'Distinct Dagger staging accounts required');
async function command(account,action,data={},expected=200){
 const result=await send(endpoint,{data:{action,...data}},account.token);
 assert.equal(result.status,expected,`${action} returned ${result.data?.error?.status??result.status}`);
 return result.data?.result;
}

const start=Date.now();
const windows=[start+65000,start+135000];
const setup={course:'Pebble Beach',tees:'Blue',platform:'TrackMan',putting:'auto',mulligans:'none'};
const {id:eventId}=await command(director,'create',{...setup,name:'First Contact Staging '+start,displayName:'Director',windows,timeZone:'UTC',mutationId:randomUUID()});
await command(outsider,'read',{eventId},404);
const {invite}=await command(director,'invite',{eventId});
await command(guest,'join',{eventId,invite,displayName:'Guest'});
await command(outsider,'join',{eventId,invite,displayName:'Outsider'},404);
const direct=firestore+'/sharedTourEvents/'+eventId;
for(const account of [director,guest,outsider]){
 assert.equal((await send(direct,null,account.token,'GET')).status,403);
 assert.equal((await send(direct,{fields:{state:{stringValue:'final'}}},account.token,'PATCH')).status,403);
}
const round={...setup,eventId,confirmed:true,round:1,date:new Date().toISOString().slice(0,10),gross:72,expectedRevision:0,mutationId:randomUUID()};
const responses=await Promise.all([command(guest,'submit',round),command(guest,'submit',round)]);
assert.deepEqual(responses.map(result=>result.revision),[1,1]);
const corrected=await command(guest,'correct',{...round,gross:71,reason:'Staging score verification',expectedRevision:1,mutationId:randomUUID()});
assert.equal(corrected.cards[0].gross,71);
await command(director,'submit',{...round,gross:74,mutationId:randomUUID()});
const [boardA,boardB]=await Promise.all([command(director,'read',{eventId}),command(guest,'read',{eventId})]);
assert.deepEqual(boardA.standings,boardB.standings);
assert.equal(boardA.standings[0].rows.filter(row=>row.fictional).length,59);
const resumed=await signIn('GUEST');
assert.equal((await command(resumed,'read',{eventId})).cards[0].gross,71);
assert.ok((await command(resumed,'list')).events.some(event=>event.id===eventId));

await wait(Math.max(0,windows[0]-Date.now()+1500));
await command(resumed,'submit',{...round,date:new Date().toISOString().slice(0,10),round:2,expectedRevision:2,mutationId:randomUUID()});
await command(director,'withdraw',{eventId});
await wait(Math.max(0,windows[1]-Date.now()+1500));
const final=await command(resumed,'read',{eventId});
assert.equal(final.state,'final');
assert.equal(final.membership.find(member=>member.memberId===final.memberId).status,'Complete');
assert.ok(final.membership.some(member=>member.status==='Withdrawn'));
assert.deepEqual(final.standings,(await command(director,'read',{eventId})).standings);
assert.ok(final.seasonStandings.length);
console.log('Live Shared Tour staging accepted membership isolation, concurrent retry, correction, recovery and final results. Event '+eventId);
