import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {field,proScore} from '../app/61f9e9de0a/tour-career.js';
import {sharedTourService} from '../functions/shared-tour/service.mjs';

const roster=JSON.parse(readFileSync(new URL('../functions/shared-tour/field.json',import.meta.url)));
const start=Date.parse('2026-12-14T14:00:00Z');
function fixture(){
 const events=new Map();
 let queue=Promise.resolve();
 let now=start;
 const store={
  listSeries:async id=>[...events.values()].filter(event=>event.seriesId===id),
  list:async uid=>[...events.values()].filter(event=>event.memberUids.includes(uid)),
  transact(id,operation){
   const next=queue.then(()=>operation({read:async()=>structuredClone(events.get(id)),write:event=>events.set(id,structuredClone(event)),readEvent:async eventId=>structuredClone(events.get(eventId)),writeEvent:(eventId,event)=>events.set(eventId,structuredClone(event))}));
   queue=next.catch(()=>{});
   return next;
  }
 };
 const service=sharedTourService({store,roster,clock:()=>now});
 const call=(uid,action,body={},provider='password')=>service({auth:uid?{uid,token:{name:uid,firebase:{sign_in_provider:provider}}}:null,data:{...body,action}});
 return {call,events,setTime:value=>{now=value;}};
}
const setup={course:'Pebble Beach',tees:'Blue',platform:'TrackMan',putting:'auto',mulligans:'none'};
const create={...setup,name:'Monday Championship',mutationId:'create-championship-01',featuredUntil:start+3600000};
const submission={...setup,confirmed:true,round:1,date:'2026-12-14',gross:72,expectedRevision:0,mutationId:'submit-round-one-01'};

test('members share a frozen field, invitations are one-use and only members can recover',async()=>{
 assert.deepEqual(roster,field.map(({id,name,abbreviation,baseline})=>({id,name,abbreviation,baseline})));
 const {call,events}=fixture();
 const event=await call('director','create',create);
 assert.equal((await call('director','create',create)).id,event.id);
 const eventId=event.id;
 await assert.rejects(call(null,'read',{eventId}),{sharedTourCode:'unauthenticated'});
 await assert.rejects(call('guest','read',{eventId},'anonymous'),{sharedTourCode:'unauthenticated'});
 await assert.rejects(call('guest','read',{eventId}),{sharedTourCode:'not-found'});
 const {invite}=await call('director','invite',{eventId});
 const raced=await Promise.allSettled(['guest','other'].map(uid=>call(uid,'join',{eventId,invite})));
 assert.equal(raced.filter(result=>result.status==='fulfilled').length,1);
 assert.equal((await call('guest','list')).events[0].id,eventId);
 assert.deepEqual((await call('other','list')).events,[]);
 await assert.rejects(call('guest','invite',{eventId}),{sharedTourCode:'permission-denied'});
 await call('director','submit',{eventId,...submission});
 const a=await call('director','read',{eventId}),b=await call('guest','read',{eventId});
 assert.deepEqual(a.standings,b.standings);
 assert.equal(a.standings[0].rows.filter(row=>row.fictional).length,59);
 assert.equal(events.get(eventId).flights[0].fictionalField[0].grossRounds[0],proScore({season:2026,eventId,division:'simulator'},field[0],1));
 assert.equal(a.cards.length,1);
 assert.deepEqual(b.cards,[]);
 assert.equal(Object.hasOwn(b,'invitations'),false);
 assert.equal(JSON.stringify(b).includes('directorUid'),false);
});

test('submits once, rejects conflicts and conditions, applies correction, advances and freezes results',async()=>{
 const {call,setTime}=fixture();
 const {id:eventId}=await call('director','create',create);
 await assert.rejects(call('director','submit',{eventId,...submission,course:'Other'}),{sharedTourCode:'invalid-argument'});
 await assert.rejects(call('director','submit',{eventId,...submission,round:2}),{sharedTourCode:'failed-precondition'});
 const command={eventId,...submission};
 const [a,b]=await Promise.all([call('director','submit',command),call('director','submit',command)]);
 assert.equal(a.revision,1);
 assert.deepEqual(a.cards,b.cards);
 await assert.rejects(call('director','submit',{...command,gross:70}),{sharedTourCode:'failed-precondition'});
 await assert.rejects(call('director','submit',{...command,expectedRevision:1,mutationId:'duplicate-card-request'}),{sharedTourCode:'failed-precondition'});
 const corrected=await call('director','correct',{...command,gross:71,reason:'Counted an extra stroke',expectedRevision:1,mutationId:'correct-round-one-01'});
 assert.equal(corrected.cards[0].gross,71);
 assert.equal(corrected.revision,2);
 const {invite}=await call('director','invite',{eventId});
 await call('guest','join',{eventId,invite});
 setTime(start+3600000);
 assert.equal((await call('guest','read',{eventId})).membership.find(member=>member.name==='guest').status,'Not Yet Played');
 const finalCard=await call('director','submit',{...command,round:2,gross:69,expectedRevision:2,mutationId:'submit-round-two-01'});
 assert.equal(finalCard.cards.length,2);
 setTime(start+7200000);
 assert.equal((await call('guest','read',{eventId})).state,'open');
 await call('director','lock-membership',{eventId});
 const final=await call('guest','withdraw',{eventId});
 assert.equal(final.state,'final');
 assert.ok(final.seasonStandings.length);
 assert.ok(final.standings[0].rows.some(row=>!row.fictional&&row.gross===140&&row.eligible));
 const replay=await call('director','submit',{...command,round:2,gross:69,expectedRevision:2,mutationId:'submit-round-two-01'});
 assert.equal(replay.cards.length,2);
 await assert.rejects(call('director','correct',{...command,reason:'Late',expectedRevision:3,mutationId:'late-correction-01'}),{sharedTourCode:'failed-precondition'});
});

test('successor championships retain the group and add finalized results to one common season',async()=>{
 const {call,setTime}=fixture();
 const {id:eventId}=await call('director','create',create);
 const {invite}=await call('director','invite',{eventId});
 await call('guest','join',{eventId,invite});
 await call('director','submit',{eventId,...submission});
 setTime(start+3600000);
 await call('director','submit',{eventId,...submission,round:2,expectedRevision:1,mutationId:'first-event-round-two'});
 setTime(start+7200000);
 const next={...create,previousEvent:eventId,mutationId:'create-championship-02',featuredUntil:start+10800000};
 await assert.rejects(call('guest','create',next),{sharedTourCode:'not-found'});
 const created=await call('director','create',next);
 const guest=await call('guest','read',{eventId:created.id});
 assert.equal(guest.seriesId,eventId);
 assert.equal(guest.seasonStandings.length,0);
 assert.equal((await call('guest','read',{eventId})).state,'open');
 await call('guest','withdraw',{eventId});
 assert.equal((await call('guest','read',{eventId:created.id})).seasonStandings.find(row=>row.name==='director').completedEvents,1);
 await assert.rejects(call('director','create',{...next,mutationId:'create-championship-03'}),{sharedTourCode:'failed-precondition'});
 await assert.rejects(call('director','invite',{eventId:created.id}),{sharedTourCode:'failed-precondition'});
 await call('director','submit',{eventId:created.id,...submission});
 setTime(start+10800000);
 await call('director','submit',{eventId:created.id,...submission,round:2,expectedRevision:1,mutationId:'second-event-round-two'});
 setTime(start+14400000);
 const season=await call('guest','withdraw',{eventId:created.id});
 assert.equal(season.seasonStandings.find(row=>row.name==='director').completedEvents,2);
 assert.deepEqual(season.seasonStandings,(await call('director','read',{eventId:created.id})).seasonStandings);
});

test('featured dates never close championship play, and only the server unlocks future rounds',async()=>{
 const {call,setTime}=fixture();
 const opensAt=start+86400000, featuredUntil=opensAt+86400000;
 const {id:eventId}=await call('director','create',{...create,opensAt,featuredUntil});
 await assert.rejects(call('director','submit',{eventId,...submission,date:'2026-12-15'}),{sharedTourCode:'failed-precondition'});
 setTime(featuredUntil+28*86400000);
 const resumed=await call('director','submit',{eventId,...submission,date:'2027-01-13'});
 assert.equal(resumed.cards[0].gross,72);
 assert.equal(resumed.membership[0].status,'In Progress');
 assert.equal(resumed.state,'open');
});

test('expired invitations and membership locks preserve existing members and score access',async()=>{
 const {call,setTime}=fixture();
 const {id:eventId}=await call('director','create',create);
 const expired=await call('director','invite',{eventId});
 setTime(start+2*86400000);
 await assert.rejects(call('guest','join',{eventId,invite:expired.invite}),{sharedTourCode:'not-found'});
 const claimed=await call('director','invite',{eventId});
 const spare=await call('director','invite',{eventId});
 const joined=await call('guest','join',{eventId,invite:claimed.invite});
 await assert.rejects(call('guest','lock-membership',{eventId}),{sharedTourCode:'permission-denied'});
 await call('director','lock-membership',{eventId});
 await assert.rejects(call('other','join',{eventId,invite:spare.invite}),{sharedTourCode:'failed-precondition'});
 const retry=await call('guest','join',{eventId,invite:claimed.invite});
 assert.equal(retry.memberId,joined.memberId);
 assert.equal(retry.membership.length,2);
 await call('guest','submit',{eventId,...submission,date:'2026-12-16'});
 assert.equal((await call('guest','read',{eventId})).cards[0].gross,72);
});

test('launch monitor changes preserve eligibility and other software requires compatible championship conditions',async()=>{
 const {call}=fixture();
 const closed=await call('director','create',create);
 await assert.rejects(call('director','submit',{...submission,eventId:closed.id,platform:'Home Tee Hero',device:'garmin-r10'}),{sharedTourCode:'invalid-argument'});
 const sameSoftware=await call('director','submit',{...submission,eventId:closed.id,device:'garmin-r10'});
 assert.equal(sameSoftware.cards[0].device,'garmin-r10');
 const open=await call('director','create',{...create,compatibleSoftware:true,mutationId:'portable-championship-create'});
 const command={...submission,eventId:open.id,platform:'Awesome Golf',device:'garmin-r10'};
 await assert.rejects(call('director','submit',{...command,putting:'manual'}),{sharedTourCode:'invalid-argument'});
 const [a,b]=await Promise.all([call('director','submit',command),call('director','submit',command)]);
 assert.deepEqual(a.cards,b.cards);
 assert.equal(a.cards[0].platform,'Awesome Golf');
 assert.equal(a.cards[0].device,'garmin-r10');
 assert.equal(a.cards.length,1);
});
